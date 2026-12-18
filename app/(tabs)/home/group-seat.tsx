import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';

import { Button, Face, FormSheet, ListRow, ListSection, Segmented } from '../../../src/components/v2';
import { useCloseSheet } from '../../../src/components/SheetScaffold';
import { groupSeatStore } from '../../../src/stores/groupSeatStore';
import { lessonPagellinoStore } from '../../../src/stores/lessonDetailsStore';
import { notesEditorStore } from '../../../src/stores/notesEditorStore';
import { regloApi } from '../../../src/services/regloApi';
import type { AppointmentEvaluation, AutoscuolaAppointmentWithRelations } from '../../../src/types/regloApi';
import type { PresenceValue } from '../../../src/components/PresenceSwitch';
import { firstStudentName } from '../../../src/utils/groupMoto';
import { formatAverage, seatLicenseMeta, summarizeEvaluation } from '../../../src/utils/groupSeat';
import { formatPaymentEventWhen } from '../../../src/utils/paymentHistory';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';

type Draft = { scores: Record<string, number>; legacyNa: Record<string, boolean> };

const draftOf = (data: AppointmentEvaluation | null | undefined): Draft => {
  const rows = data?.scores ?? [];
  return {
    scores: Object.fromEntries(rows.filter((r) => r.score != null && !r.notApplicable).map((r) => [r.itemId, r.score as number])),
    legacyNa: Object.fromEntries(rows.filter((r) => r.notApplicable).map((r) => [r.itemId, true])),
  };
};

const draftKey = (d: Draft) =>
  [
    ...Object.entries(d.scores).map(([id, v]) => `${id}:${v}`),
    ...Object.entries(d.legacyNa).filter(([, v]) => v).map(([id]) => `${id}:na`),
  ]
    .sort()
    .join('|');

/** «Chiara M.»: nella riga Presenza accanto al selettore il nome sta su una riga (come la guida singola). */
function shortName(full: string) {
  const parts = full.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1].charAt(0)}.` : full.trim();
}

/**
 * Piano 020 fase 2 (variante A, Tiziano 18/12/2026) — il foglio di un ragazzo
 * di una guida di gruppo, aperto dal roster «Allievi». Stessa forma del foglio
 * «Guida» della guida singola: nome grande e volto, poi righe di dettaglio con
 * lo stato (Presenza col selettore, Pagellino, Nota, Scheda allievo, Moto nei
 * gruppi moto) e UN «Salva» spento finché non cambi niente (REG-830: niente
 * scrive al tocco; il pagellino e la nota aperti da qui restano in attesa).
 * Il posto si salva con gli endpoint del posto (presenza del gruppo +
 * `updateAppointmentDetails`): MAI `sheet: true` sui posti di gruppo (con una
 * presenza passerebbe dal saldo Stripe). Moto e rimozione restano del roster.
 */
export default function GroupSeatScreen() {
  const router = useRouter();
  const data = useSyncExternalStore(groupSeatStore.subscribe, groupSeatStore.get);
  const p = data?.participant ?? null;

  const savedPresence: PresenceValue | null =
    p?.attendance === 'present' ? 'present' : p?.attendance === 'absent' ? 'absent' : null;
  const [presence, setPresence] = useState<PresenceValue | null>(savedPresence);
  const [notes, setNotes] = useState(p?.notes ?? '');
  const [evaluation, setEvaluation] = useState<AppointmentEvaluation | null>(data?.evaluation ?? null);
  const savedDraft = useMemo(() => draftOf(evaluation), [evaluation]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [closing, close] = useCloseSheet();

  // Il pagellino arriva già letto dal roster; se manca (guida appena iniziata,
  // lettura non finita) lo si legge qui, senza toccare il resto del foglio.
  const appointmentId = p?.appointmentId ?? null;
  const needsEval = !!data?.started && !evaluation;
  useEffect(() => {
    if (!needsEval || !appointmentId) return;
    let alive = true;
    regloApi
      .getAppointmentEvaluation(appointmentId)
      .then((res) => {
        if (alive && res) setEvaluation(res);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [needsEval, appointmentId]);

  useEffect(() => () => groupSeatStore.clear(), []);

  if (!data || !p) return <View style={s.empty} />;

  const { lesson, started } = data;
  const isMoto = lesson.kind === 'moto';
  const first = firstStudentName(p.studentName);
  const notesChanged = notes !== (p.notes ?? '');
  const presenceChanged = started && presence !== savedPresence && presence !== null;
  const evalChanged = !!draft && draftKey(draft) !== draftKey(savedDraft);
  const changed = notesChanged || presenceChanged || evalChanged;
  const dirty = changed && !closing;

  // Pagellino: sui voti in attesa se ci sono, altrimenti su quelli salvati.
  const scale = new Map((evaluation?.items ?? []).map((it) => [it.id, it.scaleMax]));
  const live = draft ?? savedDraft;
  const summary = evaluation
    ? summarizeEvaluation(
        [
          ...Object.entries(live.scores).map(([itemId, score]) => ({ itemId, score })),
          ...Object.keys(live.legacyNa).map((itemId) => ({ itemId, score: null, notApplicable: true })),
        ],
        (id) => scale.get(id),
      )
    : p.evaluation ?? null;
  // La riga resta montata anche con «Assente» (niente salti d'altezza del foglio
  // mentre il selettore scorre): per chi è assente dice che non si compila e non si tocca.
  const absent = presence === 'absent';
  // `summary` null = da compilare; `ratedCount` 0 = compilato con sole voci
  // «non valutabili»; media con una cifra decimale e la virgola (fase 4).
  const pagellinoTodo = !absent && !summary;
  const pagellinoSub = absent
    ? 'Non serve, è assente'
    : !summary
      ? 'Da compilare'
      : summary.ratedCount === 0
        ? 'Nessuna voce valutabile'
        : `${summary.ratedCount} ${summary.ratedCount === 1 ? 'voce valutata' : 'voci valutate'}`;
  const pagellinoAside =
    !absent && summary?.average != null && summary.scaleMax != null
      ? `${formatAverage(summary.average)}/${summary.scaleMax}`
      : null;

  // Chi ha segnato la presenza e quando (REG-830), solo sulla presenza salvata.
  const presenceBy =
    presence === savedPresence && p.outcomeBy?.name && p.outcomeAt
      ? `${shortName(p.outcomeBy.name)} · ${formatPaymentEventWhen(p.outcomeAt).day}`
      : null;
  const presenceSub = presenceBy ?? (presence === 'present' ? 'Presente' : presence === 'absent' ? 'Assente' : 'Da segnare');

  const openPagellino = () => {
    if (saving) return;
    const seat = {
      id: p.appointmentId,
      startsAt: lesson.startsAt,
      endsAt: lesson.endsAt,
      status: presence === 'present' ? 'completed' : 'scheduled',
      type: 'guida',
      types: [],
      notes: null,
      groupLessonId: lesson.id,
      student: null,
      vehicle: null,
    } as unknown as AutoscuolaAppointmentWithRelations;
    lessonPagellinoStore.set({
      lesson: seat,
      isDetailsEditable: true,
      pagellinoOnly: {
        title: `Pagellino di ${first}`,
        subtitle: `${p.studentName ?? 'Allievo'} · guida di gruppo`,
        // REG-830: il foglio «Pagellino» non scrive; con «Fatto» riporta qui i voti.
        draft: draft ?? (evaluation ? savedDraft : undefined),
        onDone: (next) => setDraft({ scores: { ...next.scores }, legacyNa: { ...next.legacyNa } }),
      },
      onSaveDetails: async () => true,
    });
    router.push('/(tabs)/home/lesson-pagellino');
  };

  const openNote = () => {
    if (saving) return;
    notesEditorStore.set({
      title: `Nota per ${first}`,
      placeholder: 'La vede anche nella sua app',
      initial: notes,
      // In attesa: la scrive il «Salva» di questo foglio.
      onSave: async (text) => {
        setNotes(text.trim());
        return true;
      },
    });
    router.push('/(tabs)/home/edit-notes');
  };

  const openStudent = () => {
    if (saving) return;
    router.push({
      pathname: '/(tabs)/home/student-detail',
      params: { studentId: p.studentId, name: p.studentName ?? 'Allievo' },
    } as never);
  };

  const remove = () => {
    if (saving || !data.onRemove) return;
    const onRemove = data.onRemove;
    router.back();
    // L'avviso nativo dopo la chiusura del foglio (se no iOS lo aggancia a un controller che sparisce).
    setTimeout(onRemove, 450);
  };

  const save = async () => {
    if (saving || !changed) return;
    setSaving(true);
    let wrote = false;
    try {
      if (presenceChanged && presence) {
        await regloApi.setGroupLessonSeatOutcome(data.groupLessonId, p.appointmentId, presence);
        wrote = true;
      }
      const input: { notes?: string; evaluations?: Array<{ itemId: string; score: number | null; notApplicable?: boolean }> } = {};
      if (notesChanged) input.notes = notes;
      if (evalChanged && draft && presence !== 'absent') {
        input.evaluations = [
          ...Object.entries(draft.scores).map(([itemId, score]) => ({ itemId, score })),
          ...Object.keys(draft.legacyNa).map((itemId) => ({ itemId, score: null, notApplicable: true })),
        ];
      }
      if (input.notes !== undefined || input.evaluations) {
        await regloApi.updateAppointmentDetails(p.appointmentId, input);
        wrote = true;
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      void data.onChanged();
      // `saving` resta vero fino allo smontaggio; `close()` spegne la guardia e
      // chiude dopo il render (un `router.back()` diretto troverebbe `dirty`
      // ancora vero: «Vuoi uscire senza salvare?» su un posto già salvato).
      close();
    } catch (e) {
      setSaving(false);
      if (wrote) void data.onChanged();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
      Alert.alert('Non salvato', e instanceof Error ? e.message : 'Riprova tra un attimo.');
    }
  };

  return (
    <FormSheet
      testID="group-seat-sheet"
      dirty={dirty}
      busy={saving}
      cta={<Button label="Salva" onPress={() => void save()} disabled={!changed} busy={saving} testID="group-seat-save" />}
    >
      <View style={s.head}>
        <View style={s.headText}>
          <Text style={s.title} accessibilityRole="header" numberOfLines={2}>{p.studentName ?? 'Allievo'}</Text>
          {seatLicenseMeta(false, p) ? <Text style={s.sub}>{seatLicenseMeta(false, p)}</Text> : null}
        </View>
        <Face userId={p.studentId} name={p.studentName ?? 'Allievo'} size={ab(56)} />
      </View>

      <ListSection flush first detail style={s.rows}>
        {started ? (
          <ListRow
            key="presenza"
            icon="personCheck"
            label="Presenza"
            subtitle={presenceSub}
            subtitleTodo={!presence}
            trailing={
              <View style={s.seg}>
                <Segmented
                  options={[
                    { value: 'present', label: 'Presente', testID: 'group-seat-present' },
                    { value: 'absent', label: 'Assente', testID: 'group-seat-absent' },
                  ]}
                  value={presence}
                  onChange={(v) => {
                    if (!saving) setPresence(v as PresenceValue);
                  }}
                  testID="group-seat-presence"
                />
              </View>
            }
          />
        ) : null}
        {started ? (
          <ListRow
            key="pagellino"
            icon="chart"
            label="Pagellino"
            subtitle={pagellinoSub}
            subtitleTodo={pagellinoTodo}
            aside={pagellinoAside}
            chevron={!absent}
            onPress={absent ? undefined : openPagellino}
            testID="group-seat-pagellino"
          />
        ) : null}
        {isMoto && data.onPickMoto ? (
          <ListRow
            key="moto"
            icon="moto"
            label="Moto"
            subtitle={p.vehicleName ?? 'A rotazione'}
            chevron
            onPress={() => {
              if (!saving) data.onPickMoto?.();
            }}
            testID="group-seat-moto"
          />
        ) : null}
        <ListRow
          key="nota"
          icon="pencil"
          label="Nota"
          subtitle={notes.trim() ? notes.trim() : 'Aggiungi una nota'}
          chevron
          onPress={openNote}
          testID="group-seat-note"
        />
        <ListRow
          key="scheda"
          icon="person"
          label="Scheda allievo"
          subtitle="Guide, pagamenti, documenti"
          chevron
          onPress={openStudent}
          testID="group-seat-student"
        />
      </ListSection>

      {!started && data.onRemove ? (
        <Button label="Rimuovi dalla guida" variant="danger" onPress={remove} disabled={saving} style={s.remove} testID="group-seat-remove" />
      ) : null}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: V2.bg, height: 1 },
  // Testa come la guida singola (prenotazione Airbnb): titolo 25/600, riga 16 grigia a 4; volto a destra.
  head: { flexDirection: 'row', alignItems: 'center', gap: ab(16) },
  headText: { flex: 1, minWidth: 0 },
  title: { ...V2_TYPE.title },
  sub: { ...V2_TYPE.callout, marginTop: ab(4) },
  rows: { marginTop: ab(12) },
  seg: { width: ab(164), marginTop: -ab(2) },
  remove: { marginTop: ab(16) },
});
