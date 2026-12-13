import React, { useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { examManageStore } from '../../../src/stores/examManageStore';
import { timePickerStore } from '../../../src/stores/timePickerStore';
import { examStudentsStore, type ExamStudentOption } from '../../../src/stores/examStudentsStore';
import { regloApi } from '../../../src/services/regloApi';
import { coInstructorPickerStore } from '../../../src/stores/coInstructorPickerStore';
import { examinersSheetStore } from '../../../src/stores/examinersSheetStore';
import { examNotesSheetStore } from '../../../src/stores/examNotesSheetStore';
import type { AutoscuolaAppointmentWithRelations } from '../../../src/types/regloApi';
import { Ionicons } from '@expo/vector-icons';
import { Button, Face, FormSheet, InfoPair, ListRow, ListSection, PickRow } from '../../../src/components/v2';
import { examStudentsSheetStore } from '../../../src/stores/examStudentsSheetStore';
import { lessonActionsStore } from '../../../src/stores/guideSheetsStore';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';
import { V2_FONT } from '../../../src/theme/fonts';
import { useRoadSelector } from '../../../src/road/roadStore';
import { enterRoadExam } from '../../../src/road/roadActions';

const WD = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
const MO = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const pad = (n: number) => String(n).padStart(2, '0');
const fmtDay = (iso: string) => { const d = new Date(iso); return `${WD[d.getDay()]} ${d.getDate()} ${MO[d.getMonth()]}`; };
const fmtTime = (iso: string) => { const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
/** «a tutti e due», «a tutti e tre»…: in lettere fino a dieci. */
const COUNT_WORDS = ['', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci'];
const countWord = (n: number) => COUNT_WORDS[n] ?? String(n);
// Studentless placeholder row for an exam created before its participants are
// known (backend keeps it so the empty slot survives). Never shown as a student.
const isExamPlaceholder = (a: AutoscuolaAppointmentWithRelations) =>
  (a.type ?? '').toLowerCase() === 'esame' && !a.studentId;
const studentName = (a: AutoscuolaAppointmentWithRelations) =>
  `${a.student?.firstName ?? ''} ${a.student?.lastName ?? ''}`.trim() || 'Allievo';

export default function ExamManageScreen() {
  const router = useRouter();
  const seed = useRef(examManageStore.get()).current;

  const [appts, setAppts] = useState<AutoscuolaAppointmentWithRelations[]>(seed?.appointments ?? []);
  const [startsAt, setStartsAt] = useState<string>(seed?.startsAt ?? '');
  const [endsAt, setEndsAt] = useState<string | null>(seed?.endsAt ?? null);
  const [busy, setBusy] = useState(false);
  // REG-585: gli accompagnatori in piu'. Stato locale perche' il foglio non
  // ricarica l'esame dal BE: dopo il salvataggio si aggiorna la riga qui.
  const [coInstructors, setCoInstructors] = useState<Array<{ id: string; name: string }>>(
    seed?.coInstructors ?? [],
  );

  // REG-640: note ed esaminatori, ora modificabili riaprendo l'esame. Stato
  // locale aggiornato a risposta del BE, come gli accompagnatori.
  const [notes, setNotes] = useState<string | null>(seed?.notes ?? null);
  const [examiners, setExaminers] = useState<string[]>(
    () => seed?.appointments.find((a) => a.examiners?.length)?.examiners ?? [],
  );

  useEffect(() => () => { examManageStore.clear(); examStudentsSheetStore.clear(); }, []);
  // Il foglio «Allievi» aperto (proposta A) segue esiti, aggiunte e rimozioni.
  useEffect(() => {
    const cur = examStudentsSheetStore.get();
    if (cur) examStudentsSheetStore.set({ ...cur, appts: appts.filter((a) => !isExamPlaceholder(a)) });
  }, [appts]);
  const roadEnabled = useRoadSelector((st) => st.roadEnabled);
  const [startingExam, setStartingExam] = useState(false);

  if (!seed) return <View style={s.empty} />;

  const onChanged = seed.onChanged;
  const readOnly = seed.readOnly === true;
  const close = () => router.back();
  // Real participants (exclude the studentless empty-exam placeholder).
  const realAppts = appts.filter((a) => !isExamPlaceholder(a));
  // R4: Road Exam il giorno dell'esame, con Road acceso (il server controlla chi può).
  const roadExamToday =
    roadEnabled && !!startsAt && new Date(startsAt).toDateString() === new Date().toDateString() && appts.some((a) => !a.id.startsWith('pending-'));
  const startExamRoad = async () => {
    if (startingExam) return;
    setStartingExam(true);
    const ok = await enterRoadExam(appts.map((a) => a.id).filter((id) => !id.startsWith('pending-')));
    setStartingExam(false);
    if (ok) router.replace('/road');
  };
  const coNames = coInstructors.length ? coInstructors.map((c) => c.name).join(' + ') : null;

  /**
   * REG-585 — aggiungere o togliere un accompagnatore. Le righe di un esame
   * sono una per allievo, quindi si mandano tutte: il collegamento va scritto
   * su ognuna, se no il collega vedrebbe solo una parte dei candidati.
   */
  const openCoInstructorPicker = () => {
    const ids = realAppts.map((a) => a.id);
    if (!ids.length) return;
    coInstructorPickerStore.set({
      mainInstructorId: seed.instructorId ?? null,
      selectedIds: coInstructors.map((c) => c.id),
      subtitle: seed.instructorId
        ? 'Chi accompagna questo esame insieme al principale.'
        : 'Chi accompagna questo esame.',
      onToggle: async (nextIds) => {
        await regloApi.updateExamCoInstructors({ appointmentIds: ids, coInstructorIds: nextIds });
        const all = await regloApi.getInstructors().catch(() => []);
        setCoInstructors(
          nextIds.map((id) => ({ id, name: all.find((i) => i.id === id)?.name ?? 'Istruttore' })),
        );
        onChanged?.();
      },
    });
    router.push('/(tabs)/home/manage-co-instructors');
  };

  // Tutte le righe dell'esame, segnaposto compreso: note ed esaminatori
  // valgono per l'esame, anche quando non ha ancora allievi.
  const allIds = () => appts.map((a) => a.id).filter((id) => !id.startsWith('pending-'));

  const openExaminers = () => {
    examinersSheetStore.set({
      examiners,
      ctaTitle: 'Salva',
      onConfirm: async (names) => {
        await regloApi.updateExamDetails({ appointmentIds: allIds(), examiners: names });
        setExaminers(names);
        onChanged?.();
      },
    });
    router.push('/(tabs)/home/exam-examiners');
  };

  const openNotes = () => {
    examNotesSheetStore.set({
      notes: notes ?? '',
      onConfirm: async (next) => {
        await regloApi.updateExamDetails({ appointmentIds: allIds(), notes: next });
        setNotes(next);
        onChanged?.();
      },
    });
    router.push('/(tabs)/home/exam-notes');
  };

  // ── Modifica / Imposta orario → native time picker route ──
  const openTimePicker = () => {
    const base = endsAt ? new Date(startsAt) : (() => { const d = new Date(startsAt || Date.now()); d.setHours(9, 0, 0, 0); return d; })();
    timePickerStore.set({
      selectedTime: base,
      onConfirm: async (d) => {
        const newStart = new Date(startsAt || Date.now());
        newStart.setHours(d.getHours(), d.getMinutes(), 0, 0);
        const newEnd = new Date(newStart.getTime() + 60 * 60 * 1000);
        try {
          await regloApi.updateExamTime({
            appointmentIds: appts.map((a) => a.id).filter((id) => !id.startsWith('pending-')),
            startsAt: newStart.toISOString(),
            endsAt: newEnd.toISOString(),
          });
          setStartsAt(newStart.toISOString());
          setEndsAt(newEnd.toISOString());
          onChanged();
        } catch {
          Alert.alert('Errore', 'Impossibile aggiornare l’orario.');
        }
      },
    });
    router.push('/(tabs)/home/time-picker');
  };

  // ── Open the student's detail as a modal stacked over this sheet ──
  const openStudent = (a: AutoscuolaAppointmentWithRelations) => {
    if (!a.studentId) return;
    router.push({ pathname: '/(tabs)/home/student-detail', params: { studentId: a.studentId, name: studentName(a) } } as never);
  };

  // ── Remove a student (••• menu) ──
  const doRemove = async (a: AutoscuolaAppointmentWithRelations) => {
    if (a.id.startsWith('pending-')) { setAppts((p) => p.filter((x) => x.id !== a.id)); return; }
    setBusy(true);
    try {
      await regloApi.cancelAppointment(a.id);
      setAppts((p) => p.filter((x) => x.id !== a.id));
      onChanged();
    } catch (err) {
      Alert.alert('Errore', err instanceof Error ? err.message : 'Impossibile rimuovere l’allievo.');
    } finally {
      setBusy(false);
    }
  };

  /**
   * Esito esame dall'app (REG-513).
   *
   * L'istruttore accompagna l'esame e l'esito lo conosce per primo: qui segna
   * solo idoneo o respinto. Il **numero di patente** non si chiede — arriva
   * quasi sempre giorni dopo, e lo inserisce dal web chi ha la tastiera
   * davanti. Ometterlo non cancella quello eventualmente già registrato.
   *
   * Un idoneo porta l'allievo a PATENTATO lato server: da quel momento non
   * compare più nel picker "Seleziona allievo" della prenotazione, che mostra
   * solo la fase PRATICA (REG-499). È reversibile dal web.
   */
  const doOutcome = async (
    a: AutoscuolaAppointmentWithRelations,
    outcome: 'idoneo' | 'respinto' | null,
  ) => {
    if (a.id.startsWith('pending-')) return;
    setBusy(true);
    try {
      const res = await regloApi.setExamOutcome(a.id, outcome);
      setAppts((p) => p.map((x) => (x.id === a.id ? { ...x, examOutcome: outcome } : x)));
      onChanged();
      if (outcome === 'idoneo' && res?.data?.promoted) {
        Alert.alert('Esame superato', `${studentName(a)} è ora patentato.`);
      }
    } catch (err) {
      Alert.alert('Errore', err instanceof Error ? err.message : 'Impossibile registrare l’esito.');
    } finally {
      setBusy(false);
    }
  };

  /**
   * v2: il menu dell'allievo è il foglio d'azione v2 sopra l'esame (come
   * «Altre azioni» della guida): l'esito si sceglie lì in un tocco (prima
   * menu nativo → «Registra esito» → secondo menu). Il tocco sulla riga apre
   * la scheda allievo. L'ultimo iscritto non si rimuove: si annulla l'esame.
   */
  const onStudentMenu = (a: AutoscuolaAppointmentWithRelations) => {
    if (readOnly) { openStudent(a); return; }
    const canRemove = realAppts.length > 1;
    const current = a.examOutcome === 'idoneo' || a.examOutcome === 'respinto' ? a.examOutcome : null;
    lessonActionsStore.set({
      title: studentName(a),
      lead: current ? `Esito: ${current === 'idoneo' ? 'idoneo' : 'respinto'}.` : null,
      actions: [
        ...(started && current !== 'idoneo' ? [{ key: 'idoneo', label: 'Idoneo' }] : []),
        ...(started && current !== 'respinto' ? [{ key: 'respinto', label: 'Respinto' }] : []),
        ...(current ? [{ key: 'togli', label: 'Togli esito' }] : []),
        { key: 'scheda', label: 'Apri scheda allievo' },
        ...(canRemove ? [{ key: 'rimuovi', label: 'Rimuovi dall’esame', danger: true }] : []),
      ],
      onPick: (key) => {
        if (key === 'idoneo' || key === 'respinto') void doOutcome(a, key);
        else if (key === 'togli') void doOutcome(a, null);
        else if (key === 'scheda') openStudent(a);
        else if (key === 'rimuovi') {
          Alert.alert('Rimuovi allievo', `Rimuovere ${studentName(a)} dall’esame?`, [
            { text: 'Annulla', style: 'cancel' },
            { text: 'Rimuovi', style: 'destructive', onPress: () => void doRemove(a) },
          ]);
        }
      },
    });
    router.push('/(tabs)/home/lesson-actions');
  };

  // ── Cancel the whole exam ──
  const cancelExam = () =>
    Alert.alert('Annulla esame', 'Vuoi annullare l’esame per tutti gli allievi?', [
      { text: 'Chiudi', style: 'cancel' },
      {
        text: 'Annulla esame',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await Promise.all(appts.filter((a) => !a.id.startsWith('pending-')).map((a) => regloApi.cancelAppointment(a.id)));
            onChanged();
            close();
          } catch (err) {
            Alert.alert('Errore', err instanceof Error ? err.message : 'Errore.');
            setBusy(false);
          }
        },
      },
    ]);

  // ── Add students (+) → multi-select picker → createExam at the same slot ──
  const openAddStudents = async () => {
    try {
      const settings = await regloApi.getInstructorSettings().catch(() => null);
      const currentIds = new Set(appts.map((a) => a.studentId).filter(Boolean) as string[]);
      let options: ExamStudentOption[] = [];
      if (settings) {
        const myId = settings.instructorId ?? null;
        const nameById = new Map((settings.autonomousInstructors ?? []).map((i) => [i.id, i.name]));
        options = (settings.students ?? [])
          .filter((st) => !currentIds.has(st.id))
          .map((st) => {
            const isMyCluster = Boolean(myId) && st.assignedInstructorId === myId;
            const subtitle = isMyCluster ? 'Mio gruppo' : st.assignedInstructorId ? (nameById.get(st.assignedInstructorId) ?? 'Altro gruppo') : null;
            return { value: st.id, label: `${st.firstName ?? ''} ${st.lastName ?? ''}`.trim(), subtitle, isMyCluster, license: st.licenseCategory ?? null, examReady: st.examReady ?? false };
          });
      } else {
        const res = await regloApi.getStudents();
        options = res
          .map((st: Record<string, unknown>) => ({ value: st.id as string, label: `${(st.firstName ?? st.name ?? '') as string} ${(st.lastName ?? '') as string}`.trim(), subtitle: null, isMyCluster: false, license: (st.licenseCategory as string | null | undefined) ?? null, examReady: (st.examReady as boolean | undefined) ?? false }))
          .filter((o) => !currentIds.has(o.value));
      }
      // Come nel picker di creazione: i "pronti" salgono in cima al picker.
      options.sort((a, b) => Number(Boolean(b.examReady)) - Number(Boolean(a.examReady)));
      examStudentsStore.set({ selectedIds: [], options, onConfirm: (ids) => addStudents(ids, options) });
      router.push('/(tabs)/home/select-exam-students');
    } catch {
      Alert.alert('Errore', 'Impossibile caricare gli allievi.');
    }
  };

  const addStudents = async (ids: string[], options: ExamStudentOption[]) => {
    if (!ids.length) return;
    try {
      await regloApi.createExam({
        studentIds: ids,
        startsAt,
        endsAt: endsAt ?? undefined,
        instructorId: seed.instructorId ?? undefined,
        notes: notes ?? undefined,
        examiners,
      });
      onChanged();
      // Optimistic append so the open sheet reflects the additions immediately.
      const added = ids.map((id) => {
        const label = options.find((o) => o.value === id)?.label ?? '';
        const [firstName, ...rest] = label.split(' ');
        return {
          id: `pending-${id}`,
          studentId: id,
          startsAt,
          endsAt,
          type: 'esame',
          status: 'scheduled',
          student: { firstName: firstName ?? '', lastName: rest.join(' ') },
        } as unknown as AutoscuolaAppointmentWithRelations;
      });
      // Drop the empty-exam placeholder locally: the backend just converted it
      // into the first added student, so the open sheet must not keep showing it.
      setAppts((p) => [...p.filter((a) => !isExamPlaceholder(a)), ...added]);
    } catch (err) {
      Alert.alert('Errore', err instanceof Error ? err.message : 'Impossibile aggiungere gli allievi.');
    }
  };

  const timeLabel = endsAt ? `${fmtTime(startsAt)} – ${fmtTime(endsAt)}` : 'Orario da definire';
  const started = !!endsAt && Date.now() >= new Date(startsAt).getTime();
  const toRecord = started ? realAppts.filter((a) => a.examOutcome !== 'idoneo' && a.examOutcome !== 'respinto').length : 0;
  const luck = realAppts.length === 0 || started
    ? null
    : realAppts.length === 1 ? 'In bocca al lupo.' : `In bocca al lupo a tutti e ${countWord(realAppts.length)}.`;
  const outcomeOf = (a: AutoscuolaAppointmentWithRelations) =>
    a.examOutcome === 'idoneo' ? 'Idoneo' : a.examOutcome === 'respinto' ? 'Respinto' : started ? 'Da registrare' : null;

  // Proposta A: il foglio «Allievi» aperto resta allineato all'esame.
  const studentsSeed = {
    appts: realAppts,
    started,
    readOnly,
    luck: readOnly ? null : luck,
    onPick: onStudentMenu,
    onAdd: () => void openAddStudents(),
  };
  const openStudentsSheet = () => {
    examStudentsSheetStore.set(studentsSeed);
    router.push('/(tabs)/home/exam-students');
  };


  /**
   * v2 (fase H, 13/12/2026) — il foglio dell'esame come il foglio «Guida»
   * (tavola 37) e la prenotazione di Airbnb: il nome grande a sinistra con il
   * giorno e l'ora sotto, lo stato («Finito · esito da registrare» in nero se
   * c'è da fare), il riquadro a due metà Accompagnatore | Esaminatore, gli
   * allievi in righe col volto (tocco = scheda, ••• = esito e rimuovi), poi
   * le righe di dettaglio (orario, colleghi, nota) e «Annulla esame» in
   * fondo. Il giorno dell'esame, con Road acceso, la CTA nera «Avvia Road Exam».
   */
  return (
    <FormSheet
      onClose={close}
      testID="exam-manage-sheet"
      busy={busy}
      cta={
        roadExamToday && !readOnly ? (
          <Button label="Avvia Road Exam" busy={startingExam} onPress={() => void startExamRoad()} testID="exam-road-start" />
        ) : undefined
      }
    >
      <Text style={s.title} accessibilityRole="header">Esame di guida</Text>
      <Text style={s.sub}>{startsAt ? `${fmtDay(startsAt)} · ${timeLabel}` : timeLabel}</Text>
      <Text style={s.state}>
        {started ? 'Finito' : 'In programma'}
        {toRecord > 0 ? (
          <Text>
            {' · '}
            <Text style={s.todo}>{toRecord === 1 ? 'esito da registrare' : `${toRecord} esiti da registrare`}</Text>
          </Text>
        ) : null}
      </Text>

      <InfoPair
        style={s.pair}
        left={{ title: 'Accompagnatore', value: seed.instructorName ?? 'Da assegnare', empty: !seed.instructorName }}
        right={{
          title: examiners.length > 1 ? 'Esaminatori' : 'Esaminatore',
          value: examiners.length ? examiners.join(', ') : readOnly ? 'Nessuno' : 'Da aggiungere',
          empty: !examiners.length,
          onPress: readOnly ? null : () => { if (!busy) openExaminers(); },
          testID: 'exam-manage-examiners',
        }}
      />

      {STUDENTS_LOOK === 'B' ? (
        <>
          {/* Proposta B: righe semplici, l'esito a destra, niente «…». */}
          <Text style={s.sectionB} accessibilityRole="header">Allievi</Text>
          {realAppts.length === 0 ? <Text style={s.none}>Nessun allievo</Text> : null}
          {realAppts.map((a) => {
            const outcome = outcomeOf(a);
            return (
              <PickRow
                key={a.id}
                leading={<Face userId={a.student?.id ?? a.studentId} name={studentName(a)} size={ab(40)} />}
                label={studentName(a)}
                trailing={outcome ? <Text style={[s.outcome, outcome === 'Da registrare' && s.todo]}>{outcome}</Text> : <View />}
                onPress={() => onStudentMenu(a)}
                testID="exam-student"
              />
            );
          })}
          {!readOnly ? (
            <PickRow
              label="Aggiungi allievi"
              leading={<View style={s.plus}><Ionicons name="add" size={22} color={V2.ink} /></View>}
              trailing={<View />}
              onPress={() => void openAddStudents()}
              testID="exam-manage-add-students"
            />
          ) : null}
          {luck && !readOnly ? <Text style={s.luck}>{luck}</Text> : null}
        </>
      ) : null}

      <ListSection flush detail style={STUDENTS_LOOK === 'B' ? s.rows : s.rowsA}>
        {STUDENTS_LOOK === 'A' ? (
          <ListRow
            key="allievi"
            icon="people"
            label={realAppts.length ? `Allievi · ${realAppts.length}` : 'Allievi'}
            subtitle={
              realAppts.length ? (
                <View style={s.facesRow}>
                  <View style={s.faces}>
                    {realAppts.slice(0, 4).map((a, i) => (
                      <View key={a.id} style={[s.faceRing, i > 0 && s.faceOver]}>
                        <Face userId={a.student?.id ?? a.studentId} name={studentName(a)} size={ab(28)} />
                      </View>
                    ))}
                  </View>
                  {toRecord > 0 ? (
                    <Text style={[s.facesTx, s.todo]} numberOfLines={1}>{toRecord === 1 ? '1 esito da registrare' : `${toRecord} esiti da registrare`}</Text>
                  ) : realAppts.length > 4 ? (
                    <Text style={s.facesTx}>+{realAppts.length - 4}</Text>
                  ) : null}
                </View>
              ) : 'Nessun allievo'
            }
            chevron
            onPress={openStudentsSheet}
            testID="exam-manage-students"
          />
        ) : null}
        {/* Tiziano 13/12: l'esaminatore si cambia in modo evidente, con la
            riga e il chevron come gli altri dati (il riquadro resta toccabile). */}
        {!readOnly || examiners.length ? (
          <ListRow
            key="esaminatore"
            icon="person"
            label={examiners.length > 1 ? 'Esaminatori' : 'Esaminatore'}
            subtitle={examiners.length ? examiners.join(', ') : 'Da aggiungere'}
            subtitleTodo={!examiners.length && !readOnly}
            chevron={!readOnly}
            onPress={readOnly ? undefined : () => { if (!busy) openExaminers(); }}
            testID="exam-manage-examiners-row"
          />
        ) : null}
        <ListRow
          key="orario"
          icon="clock"
          label="Orario"
          subtitle={timeLabel}
          chevron={!readOnly}
          onPress={readOnly ? undefined : () => { if (!busy) openTimePicker(); }}
          testID="exam-manage-time"
        />
        {!readOnly || coNames ? (
          <ListRow
            key="colleghi"
            icon="people"
            label="Altri accompagnatori"
            subtitle={coNames ?? 'Nessuno'}
            chevron={!readOnly}
            onPress={readOnly ? undefined : openCoInstructorPicker}
            testID="exam-manage-co-instructors"
          />
        ) : null}
        {!readOnly || notes ? (
          <ListRow
            key="nota"
            icon="pencil"
            label="Nota"
            subtitle={notes ?? 'Aggiungi una nota'}
            chevron={!readOnly}
            onPress={readOnly ? undefined : () => { if (!busy) openNotes(); }}
            testID="exam-manage-notes"
          />
        ) : null}
        {!readOnly ? (
          <ListRow key="annulla" icon="trash" label="Annulla esame" danger onPress={cancelExam} testID="exam-manage-cancel" />
        ) : null}
      </ListSection>
    </FormSheet>
  );
}

/** PROPOSTA (13/12/2026): come mostrare gli allievi — da scegliere fra A e B. */
const STUDENTS_LOOK: 'A' | 'B' = 'A';

const s = StyleSheet.create({
  rowsA: { marginTop: ab(12) },
  facesRow: { flexDirection: 'row', alignItems: 'center', gap: ab(10), marginTop: ab(6) },
  faces: { flexDirection: 'row' },
  faceRing: { borderRadius: 999, borderWidth: 2, borderColor: V2.bg },
  faceOver: { marginLeft: -ab(10) },
  facesTx: { ...V2_TYPE.callout, flexShrink: 1 },
  sectionB: { ...V2_TYPE.sectionTitle, marginTop: ab(32), marginBottom: ab(4) },
  outcome: { ...V2_TYPE.callout },
  plus: { width: ab(40), height: ab(40), borderRadius: ab(20), backgroundColor: V2.fill, alignItems: 'center', justifyContent: 'center' },
  empty: { backgroundColor: V2.bg, height: 1 },
  title: { ...V2_TYPE.title },
  sub: { ...V2_TYPE.callout, marginTop: ab(4) },
  state: { ...V2_TYPE.callout, marginTop: ab(12) },
  todo: { fontFamily: V2_FONT.semibold, color: V2.ink },
  pair: { marginTop: ab(24) },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: ab(32), marginBottom: ab(6) },
  section: { ...V2_TYPE.sectionTitle },
  none: { ...V2_TYPE.callout, paddingVertical: ab(8) },
  luck: { ...V2_TYPE.meta, marginTop: ab(8) },
  rows: { marginTop: ab(20) },
});
