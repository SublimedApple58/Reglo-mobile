import React, { useCallback, useRef, useState } from 'react';
import { Alert, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { Cascade, CascadeItem, PushPage, SkRows } from '../../components/v2';
import { ToastNotice } from '../../components/ToastNotice';
import { useStudentsBootstrap } from '../../hooks/queries/useOwnerStudents';
import { useSession } from '../../context/SessionContext';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { regloApi } from '../../services/regloApi';
import { PersonRow } from '../../owner/PersonRow';
import { errorText } from '../../owner/schoolSettings';
import type { LateCancellation, StudentsBootstrapLite } from '../../types/regloApi';
import { V2, V2_TYPE, ab } from '../../theme/v2';

const DAYS = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
const MONTHS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const when = (iso: string) => {
  const d = new Date(iso);
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const before = (minutes: number | null) => {
  if (minutes == null) return null;
  const m = Math.max(0, Math.round(minutes));
  return m < 60 ? `${m} min prima` : `${Math.round(m / 60)} h prima`;
};

/** Riga grigia: cosa è successo, quando e con chi. Il nero resta al nome (è ciò che c'è da decidere). */
const subOf = (it: LateCancellation) => {
  const what = it.kind === 'no_show' ? 'Assente' : ['Annullata', before(it.timeDeltaMinutes)].filter(Boolean).join(' ');
  // Corta, che stia in una riga: «Assente · mar 15 dic, 15:00 · Chiara».
  return [what, when(it.startsAt), it.instructorName?.split(' ')[0] ?? null].filter(Boolean).join(' · ');
};

/**
 * «Cancellazioni tardive» (titolare, piano titolare/001 fase 3): le guide annullate tardi o saltate ancora da
 * decidere, come la lista del web (`GET /students/bootstrap` → `late`). Righe in sola lettura; il tocco apre
 * la scelta nativa con le stesse parole del web: col credito già scalato «Trattieni il credito» / «Restituisci
 * il credito», altrimenti «Addebita» / «Non addebitare». Decisa, la riga esce quando risponde il server.
 */
export function LateCancellationsScreen() {
  const qc = useQueryClient();
  const { activeCompanyId } = useSession();
  const boot = useStudentsBootstrap();
  const items = boot.data?.late ?? [];
  const [pulling, setPulling] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const onPull = useCallback(async () => {
    setPulling(true);
    await boot.refetch().catch(() => {});
    setPulling(false);
  }, [boot]);

  const resolve = useCallback(
    async (it: LateCancellation, action: 'charge' | 'dismiss') => {
      setBusyId(it.id);
      try {
        await regloApi.resolveLateCancellation(it.id, action);
        // Fuori la riga decisa (dopo la risposta del server), poi rilettura in silenzio.
        qc.setQueryData<StudentsBootstrapLite>(queryKeys.studentsBootstrap(activeCompanyId), (d) =>
          d ? { ...d, late: d.late.filter((x) => x.id !== it.id) } : d,
        );
        void qc.invalidateQueries({ queryKey: ['students-bootstrap'] });
        setToast(action === 'charge' ? 'Addebitata' : it.creditApplied ? 'Credito restituito' : 'Non addebitata');
      } catch (err) {
        Alert.alert('Non salvato', errorText(err));
      } finally {
        setBusyId(null);
      }
    },
    [qc, activeCompanyId],
  );

  // Callback stabile per le righe memo: legge elenco e stato dal ref.
  const latest = useRef({ items, busyId, resolve });
  latest.current = { items, busyId, resolve };
  const onOpen = useCallback((id: string) => {
    const { items: list, busyId: busy, resolve: run } = latest.current;
    const it = list.find((x) => x.id === id);
    if (!it || busy) return;
    Alert.alert(it.studentName ?? 'Allievo', subOf(it), [
      { text: it.creditApplied ? 'Trattieni il credito' : 'Addebita', onPress: () => void run(it, 'charge') },
      { text: it.creditApplied ? 'Restituisci il credito' : 'Non addebitare', onPress: () => void run(it, 'dismiss') },
      { text: 'Annulla', style: 'cancel' },
    ]);
  }, []);

  return (
    <PushPage
      title="Cancellazioni tardive"
      testID="owner-late-cancellations"
      scrollProps={{ refreshControl: <RefreshControl refreshing={pulling} onRefresh={() => void onPull()} tintColor={V2.ink3} /> }}
    >
      <ToastNotice message={toast} tone="success" onHide={() => setToast(null)} />
      <Cascade still={!!boot.data} pending={!boot.data}>
        <CascadeItem index={0} bones={<View style={s.top}><SkRows n={4} avatar={48} /></View>}>
          <View style={s.top}>
            {boot.data && !items.length ? <Text style={s.empty}>Niente da decidere: nessuna cancellazione tardiva o assenza in sospeso.</Text> : null}
            {items.length ? <Text style={s.lead}>Tocca una guida per decidere se addebitarla.</Text> : null}
            {items.map((it) => (
              <PersonRow
                key={it.id}
                id={it.id}
                userId={it.studentId}
                name={it.studentName ?? 'Allievo'}
                sub={subOf(it)}
                onOpen={onOpen}
                testID={`late-${it.id}`}
              />
            ))}
          </View>
        </CascadeItem>
      </Cascade>
    </PushPage>
  );
}

const s = StyleSheet.create({
  top: { marginTop: ab(8) },
  lead: { ...V2_TYPE.meta, marginBottom: ab(8) },
  empty: { ...V2_TYPE.callout, marginTop: ab(16) },
});
