import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ActionSheetIOS, Alert, Platform, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Cascade, CascadeItem, IconButton, PushPage, SkRows } from '../../components/v2';
import { ToastNotice } from '../../components/ToastNotice';
import { useCompanyStaff } from '../../hooks/queries/useOwnerStudents';
import { useSession } from '../../context/SessionContext';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { PersonRow } from '../../owner/PersonRow';
import { errorText } from '../../owner/schoolSettings';
import { regloApi } from '../../services/regloApi';
import type { CompanyStaffRow, StaffRole } from '../../types/regloApi';
import { V2, V2_TYPE, ab } from '../../theme/v2';

export const ROLE_LABEL: Record<StaffRole, string> = {
  OWNER: 'Titolare',
  INSTRUCTOR_OWNER: 'Titolare e istruttore',
  INSTRUCTOR: 'Istruttore',
};
const ROLE_ACTION: Record<StaffRole, string> = {
  OWNER: 'Rendi titolare',
  INSTRUCTOR_OWNER: 'Rendi titolare e istruttore',
  INSTRUCTOR: 'Rendi istruttore',
};
const ORDER: StaffRole[] = ['OWNER', 'INSTRUCTOR_OWNER', 'INSTRUCTOR'];

/** Un foglio d'azione nativo: iOS `ActionSheetIOS`, Android `Alert` con gli stessi bottoni. */
function actionSheet(
  title: string,
  message: string | undefined,
  options: { label: string; destructive?: boolean; run: () => void }[],
) {
  if (Platform.OS === 'ios') {
    const destructive = options.findIndex((o) => o.destructive);
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        message,
        options: [...options.map((o) => o.label), 'Annulla'],
        cancelButtonIndex: options.length,
        ...(destructive >= 0 ? { destructiveButtonIndex: destructive } : {}),
      },
      (i) => options[i]?.run(),
    );
  } else {
    Alert.alert(title, message, [
      ...options.map((o) => ({ text: o.label, style: o.destructive ? ('destructive' as const) : ('default' as const), onPress: o.run })),
      { text: 'Annulla', style: 'cancel' as const },
    ]);
  }
}

/**
 * «Utenti» del titolare (piano titolare/001 fase 7) — la pagina Utenti del web per lo staff: titolari, istruttori e
 * inviti in attesa (gli allievi hanno la loro tab). Righe in sola lettura; il «+» tondo in alto apre il foglio «Invita
 * un collaboratore». Tocco su una persona → foglio d'azione nativo col cambio di ruolo e «Rimuovi dall'autoscuola»
 * (rosso, poi un avviso che dice cosa succede); tocco su un invito → «Ritira l'invito». La propria riga non si tocca.
 * Tutto scrive solo con la risposta del server (niente optimistic update), poi la lista si rilegge.
 */
export function StaffScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { activeCompanyId } = useSession();
  const q = useCompanyStaff();
  const [pulling, setPulling] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const busy = useRef(false);

  const groups = useMemo(() => {
    const users = q.data?.users ?? [];
    const active = users.filter((u) => u.status === 'active');
    const byRole = (r: StaffRole[]) => active.filter((u) => r.includes(u.autoscuolaRole));
    return {
      owners: byRole(['OWNER', 'INSTRUCTOR_OWNER']),
      instructors: byRole(['INSTRUCTOR']),
      invites: users.filter((u) => u.status === 'invited'),
    };
  }, [q.data]);

  const run = useCallback(
    async (job: () => Promise<unknown>, done: string) => {
      if (busy.current) return;
      busy.current = true;
      try {
        await job();
        await qc.invalidateQueries({ queryKey: queryKeys.companyStaff(activeCompanyId) });
        // Un ruolo cambiato o una persona tolta cambia anche l'elenco degli istruttori e l'Agenda.
        void qc.invalidateQueries({ queryKey: ['instructors'] });
        void qc.invalidateQueries({ queryKey: ['agenda-bootstrap'] });
        setToast(done);
      } catch (err) {
        Alert.alert('Non salvato', errorText(err));
      } finally {
        busy.current = false;
      }
    },
    [qc, activeCompanyId],
  );

  const me = q.data?.me ?? null;
  const rowsById = useMemo(() => new Map((q.data?.users ?? []).map((u) => [u.id, u])), [q.data]);

  const onOpen = useCallback(
    (id: string) => {
      const u = rowsById.get(id);
      if (!u || id === me) return;
      if (u.status === 'invited') {
        actionSheet(u.email, `Invito come ${ROLE_LABEL[u.autoscuolaRole].toLowerCase()}, non ancora accettato.`, [
          { label: "Ritira l'invito", destructive: true, run: () => void run(() => regloApi.cancelStaffInvite(u.id), 'Invito ritirato') },
        ]);
        return;
      }
      const remove = () =>
        Alert.alert(
          `Rimuovere ${u.name}?`,
          u.autoscuolaRole === 'OWNER'
            ? "Non potrà più entrare nell'autoscuola."
            : "Non potrà più entrare nell'autoscuola e le sue guide future verranno annullate.",
          [
            { text: 'Annulla', style: 'cancel' },
            { text: 'Rimuovi', style: 'destructive', onPress: () => void run(() => regloApi.removeStaff(u.id), 'Rimosso') },
          ],
        );
      actionSheet(u.name, ROLE_LABEL[u.autoscuolaRole], [
        ...ORDER.filter((r) => r !== u.autoscuolaRole).map((r) => ({
          label: ROLE_ACTION[r],
          run: () => void run(() => regloApi.setStaffRole(u.id, r), 'Ruolo cambiato'),
        })),
        { label: "Rimuovi dall'autoscuola", destructive: true, run: remove },
      ]);
    },
    [rowsById, me, run],
  );

  const onPull = () => {
    setPulling(true);
    void q.refetch().finally(() => setPulling(false));
  };

  const subOf = (u: CompanyStaffRow) =>
    u.status === 'invited'
      ? `Invitato come ${ROLE_LABEL[u.autoscuolaRole].toLowerCase()}`
      : u.autoscuolaRole === 'INSTRUCTOR_OWNER'
        ? `Anche istruttore · ${u.email}`
        : u.email;

  const section = (title: string, list: CompanyStaffRow[], first = false) =>
    list.length ? (
      <>
        <Text style={[s.section, first && s.sectionFirst]}>{title}</Text>
        {list.map((u) => (
          <PersonRow
            key={u.id}
            id={u.id}
            userId={u.status === 'invited' ? null : u.id}
            name={u.status === 'invited' ? u.email : u.name}
            sub={subOf(u)}
            value={u.id === me ? 'Tu' : null}
            onOpen={onOpen}
            testID={`staff-${u.id}`}
          />
        ))}
      </>
    ) : null;

  return (
    <PushPage
      title="Utenti"
      testID="owner-staff"
      right={<IconButton icon="add" onPress={() => router.push('/(tabs)/more/staff-invite' as never)} label="Invita un collaboratore" testID="owner-staff-invite" />}
      scrollProps={{ refreshControl: <RefreshControl refreshing={pulling} onRefresh={onPull} tintColor={V2.ink3} /> }}
    >
      <ToastNotice message={toast} tone="success" onHide={() => setToast(null)} />
      <Cascade still={!!q.data} pending={q.isLoading}>
        <CascadeItem index={0} bones={<View style={s.top}><SkRows n={5} avatar={48} /></View>}>
          <View style={s.top}>
            {section('Titolari', groups.owners, true)}
            {section('Istruttori', groups.instructors, !groups.owners.length)}
            {section('Inviti in attesa', groups.invites)}
          </View>
        </CascadeItem>
      </Cascade>
    </PushPage>
  );
}

const s = StyleSheet.create({
  top: { marginTop: ab(8) },
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(32), marginBottom: 4 },
  sectionFirst: { marginTop: ab(16) }, // + `top` 8 = 24 dal titolo grande, come `ListSection`
});
