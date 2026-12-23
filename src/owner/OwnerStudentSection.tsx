import React, { useCallback, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Cascade, CascadeItem, ListRow, ListSection, SkDetailRows } from '../components/v2';
import { useSaveStudentOwner, useStudentOwner } from '../hooks/queries/useOwnerStudents';
import { useStackBase } from '../hooks/useStackBase';
import { optionsPickerStore } from '../stores/optionsPickerStore';
import type { AutoscuolaStudentPhase, StudentOwnerPatch } from '../types/regloApi';
import { ab } from '../theme/v2';
import { errorText, useSchoolSettings } from './schoolSettings';

export const PHASE_LABEL: Record<AutoscuolaStudentPhase, string> = {
  AWAITING: 'In attesa',
  TEORIA: 'Teoria',
  PRATICA: 'Pratica',
  PATENTATO: 'Patentato',
};

const MONTHS_SHORT = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const dayLabel = (ymd: string) => {
  const [, m, d] = ymd.split('-').map(Number);
  return `${d} ${MONTHS_SHORT[m - 1]}`;
};

/**
 * Piano titolare/001 fase 3 — «Gestione» nel foglio «Impostazioni» dell'allievo, solo per il titolare: ciò che sul
 * web sta nella scheda allievo (crediti, fase, istruttore assegnato, telefono, blocco prenotazioni, limite
 * settimanale). Gli interruttori salvano al tocco (come le Impostazioni) e la riga cambia quando risponde il
 * server; crediti e telefono hanno un foglio loro (`student-credits`, `student-phone`); fase e istruttore il
 * selettore a opzioni. Stesse server action del web, via `PATCH /students/:id/owner`.
 */
export function OwnerStudentSection({ studentId }: { studentId: string }) {
  const router = useRouter();
  const stack = useStackBase('notes');
  const q = useStudentOwner(studentId);
  const save = useSaveStudentOwner(studentId);
  const { settings } = useSchoolSettings();
  const [busy, setBusy] = useState<string | null>(null);
  const st = q.data;

  const run = useCallback(
    async (key: string, patch: StudentOwnerPatch) => {
      setBusy(key);
      try {
        await save(patch);
      } catch (err) {
        Alert.alert('Non salvato', errorText(err));
      } finally {
        setBusy(null);
      }
    },
    [save],
  );

  const pick = (title: string, options: Array<{ value: string; label: string; subtitle?: string }>, selected: string, onPick: (v: string) => void) => {
    optionsPickerStore.set({
      title,
      options,
      selected: [selected],
      multi: false,
      look: 'v2',
      onConfirm: (values) => {
        if (values[0] && values[0] !== selected) onPick(values[0]);
      },
    });
    router.push(`/(tabs)/${stack}/select-options` as never);
  };

  const openPhase = () => {
    if (!st) return;
    const theory = st.phasesEnabled.includes('TEORIA');
    const phases: AutoscuolaStudentPhase[] = theory ? ['AWAITING', 'TEORIA', 'PRATICA', 'PATENTATO'] : ['PRATICA', 'PATENTATO'];
    pick(
      'Fase',
      phases.map((p) => ({
        value: p,
        label: PHASE_LABEL[p],
        subtitle: p === 'TEORIA' && !st.hasQuizSeat ? 'Usa una licenza quiz' : undefined,
      })),
      st.studentPhase,
      (v) => {
        const phase = v as AutoscuolaStudentPhase;
        // Il foglio delle opzioni si chiude da solo: l'avviso arriva dopo, a foglio chiuso.
        const go = () => void run('phase', { phase, ...(phase === 'TEORIA' && !st.hasQuizSeat ? { grantSeat: true } : {}) });
        if (phase === 'PATENTATO') {
          setTimeout(() => {
            Alert.alert('Segnare come patentato?', 'Il percorso dell\'allievo si chiude.', [
              { text: 'Annulla', style: 'cancel' },
              { text: 'Segna patentato', onPress: go },
            ]);
          }, 450);
        } else go();
      },
    );
  };

  const openInstructor = () => {
    if (!st) return;
    pick(
      'Istruttore',
      [{ value: '', label: 'Nessuno', subtitle: 'Prenota con tutti gli istruttori' }, ...st.autonomousInstructors.map((i) => ({ value: i.id, label: i.name }))],
      st.assignedInstructorId ?? '',
      (v) => void run('instructor', { assignedInstructorId: v || null }),
    );
  };

  const blockSub = !st
    ? ' '
    : !st.bookingBlocked
      ? 'Può prenotare dall\'app'
      : st.bookingBlockReason === 'unpaid_threshold'
        ? 'Bloccate in automatico: guide da pagare'
        : st.bookingBlockUntil
          ? `Bloccate fino al ${dayLabel(st.bookingBlockUntil)}`
          : 'Bloccate finché non le riapri';

  const instructorName = st?.assignedInstructorId
    ? st.autonomousInstructors.find((i) => i.id === st.assignedInstructorId)?.name ?? 'Assegnato'
    : 'Nessuno';

  return (
    // Una cascata sua: i dati del titolare arrivano dopo quelli del foglio; finché mancano, gli ossi delle righe.
    <Cascade still={!!st} pending={!st}>
    <CascadeItem index={0} bones={<SkDetailRows n={5} title top={ab(24)} />}>
      {st ? (
        <View style={s.wrap}>
          <ListSection flush detail title="Gestione">
            <ListRow
              icon="wallet"
              label="Crediti guida"
              subtitle={st.credits?.label ?? String(st.credits?.available ?? 0)}
              chevron
              onPress={() => router.push({ pathname: `/(tabs)/${stack}/student-credits`, params: { studentId } } as never)}
              testID="owner-student-credits"
            />
            <ListRow icon="flag" label="Fase" subtitle={PHASE_LABEL[st.studentPhase]} chevron onPress={openPhase} disabled={busy === 'phase'} testID="owner-student-phase" />
            {st.autonomousInstructors.length ? (
              <ListRow icon="person" label="Istruttore" subtitle={instructorName} chevron onPress={openInstructor} disabled={busy === 'instructor'} testID="owner-student-instructor" />
            ) : null}
            <ListRow
              icon="phone"
              label="Telefono"
              subtitle={st.phone ?? 'Da aggiungere'}
              chevron
              onPress={() => router.push({ pathname: `/(tabs)/${stack}/student-phone`, params: { studentId, phone: st.phone ?? '' } } as never)}
              testID="owner-student-phone"
            />
            <ListRow
              icon="calendar"
              label="Prenotazioni bloccate"
              subtitle={blockSub}
              toggle={{ value: st.bookingBlocked, busy: busy === 'block', onChange: (v) => void run('block', { bookingBlocked: v, bookingBlockUntil: null }) }}
              testID="owner-student-block"
            />
            {settings?.weeklyBookingLimitEnabled ? (
              <ListRow
                icon="sliders"
                label="Senza limite settimanale"
                subtitle={st.weeklyBookingLimitExempt ? 'Prenota oltre il limite dell\'autoscuola' : 'Segue il limite dell\'autoscuola'}
                toggle={{ value: st.weeklyBookingLimitExempt, busy: busy === 'weekly', onChange: (v) => void run('weekly', { weeklyBookingLimitExempt: v }) }}
                testID="owner-student-weekly"
              />
            ) : null}
          </ListSection>
        </View>
      ) : null}
    </CascadeItem>
    </Cascade>
  );
}

const s = StyleSheet.create({
  wrap: { marginTop: ab(8) },
});
