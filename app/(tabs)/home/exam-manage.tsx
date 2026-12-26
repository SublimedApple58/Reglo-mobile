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
import { Button, Face, FormSheet, InfoPair, ListRow, ListSection } from '../../../src/components/v2';
import { examStudentsSheetStore } from '../../../src/stores/examStudentsSheetStore';
import { lessonActionsStore } from '../../../src/stores/guideSheetsStore';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';
import { V2_FONT } from '../../../src/theme/fonts';
import { useRoadSelector } from '../../../src/road/roadStore';
import { enterRoadExam } from '../../../src/road/roadActions';
import { useCachedFetch } from '../../../src/hooks/queries/useCachedFetch';
import { useBackendKnowsTheoryExam } from '../../../src/hooks/queries/useAutoscuolaSettings';
import { isExamPlaceholder } from '../../../src/utils/weeklyAgenda';
import { examKindOf, examLabel, examTypeFor } from '../../../src/utils/examKind';
import { asExamOutcome, EXAM_OUTCOME_LABELS, examEffectLine, type ExamOutcome } from '../../../src/utils/examOutcome';
import { examVehicleLabel, openExamVehiclePicker } from '../../../src/utils/examVehicle';

const WD = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
const MO = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const pad = (n: number) => String(n).padStart(2, '0');
const fmtDay = (iso: string) => { const d = new Date(iso); return `${WD[d.getDay()]} ${d.getDate()} ${MO[d.getMonth()]}`; };
const fmtTime = (iso: string) => { const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
/** «a tutti e due», «a tutti e tre»…: in lettere fino a dieci. */
const COUNT_WORDS = ['', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci'];
const countWord = (n: number) => COUNT_WORDS[n] ?? String(n);
const studentName = (a: AutoscuolaAppointmentWithRelations) =>
  `${a.student?.firstName ?? ''} ${a.student?.lastName ?? ''}`.trim() || 'Allievo';

export default function ExamManageScreen() {
  const cachedFetch = useCachedFetch();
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
  // REG-1005: «Assente» e auto solo col backend che li conosce (`examKinds`).
  const knowsNewExam = useBackendKnowsTheoryExam();
  // Auto dell'esame di guida: stato locale aggiornato a risposta del BE.
  const [vehicle, setVehicle] = useState<{ id: string; name: string } | null>(() => {
    const a = seed?.appointments.find((x) => x.vehicleId || x.vehicle);
    const id = a?.vehicleId ?? a?.vehicle?.id ?? null;
    return id ? { id, name: a?.vehicle ? examVehicleLabel(a.vehicle) : 'Auto' } : null;
  });

  if (!seed) return <View style={s.empty} />;

  // REG-1005: tipo dell'esame dalle righe (tutte uguali). Teoria = niente Road
  // Exam, esaminatori, colleghi né auto; accompagnatore facoltativo.
  const kind = examKindOf(seed.appointments[0]?.type) ?? 'driving';
  const isTheory = kind === 'theory';

  const onChanged = seed.onChanged;
  const readOnly = seed.readOnly === true;
  const close = () => router.back();
  // Real participants (exclude the studentless empty-exam placeholder).
  const realAppts = appts.filter((a) => !isExamPlaceholder(a));
  // R4: Road Exam il giorno dell'esame, con Road acceso (il server controlla chi può).
  const roadExamToday =
    !isTheory && roadEnabled && !!startsAt && new Date(startsAt).toDateString() === new Date().toDateString() && appts.some((a) => !a.id.startsWith('pending-'));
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

  // REG-1005 (D8): auto dell'esame di guida. Il server dice se è occupata.
  const openVehicle = async () => {
    const list = await cachedFetch.vehicles().catch(() => []);
    openExamVehiclePicker(router, list, vehicle?.id ?? null, async (vehicleId) => {
      if ((vehicleId ?? null) === (vehicle?.id ?? null)) return;
      try {
        await regloApi.updateExamDetails({ appointmentIds: allIds(), vehicleId });
        const v = vehicleId ? list.find((x) => x.id === vehicleId) : null;
        setVehicle(v ? { id: v.id, name: examVehicleLabel(v) } : null);
        onChanged?.();
      } catch (err) {
        Alert.alert('Non è andata', err instanceof Error ? err.message : 'Impossibile salvare l’auto.');
      }
    });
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
    outcome: ExamOutcome | null,
  ) => {
    if (a.id.startsWith('pending-')) return;
    setBusy(true);
    try {
      const res = await regloApi.setExamOutcome(a.id, outcome);
      setAppts((p) => p.map((x) => (x.id === a.id ? { ...x, examOutcome: outcome } : x)));
      onChanged();
      // REG-1005: cosa ha fatto l'esito lo dice il server (`effects`); col
      // backend di prima resta il vecchio `promoted` della guida.
      const effect = examEffectLine(res?.effects);
      if (outcome === 'idoneo' && effect) {
        Alert.alert(isTheory ? 'Teoria superata' : 'Esame superato', `${studentName(a)}: ${effect.charAt(0).toLowerCase()}${effect.slice(1)}`);
      } else if (outcome === 'idoneo' && res?.promoted) {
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
    const current = asExamOutcome(a.examOutcome);
    // «Assente» (REG-1005) solo col backend che lo conosce: quello di prima lo
    // leggerebbe come «togli l'esito».
    const choices: ExamOutcome[] = knowsNewExam ? ['idoneo', 'respinto', 'assente'] : ['idoneo', 'respinto'];
    lessonActionsStore.set({
      title: studentName(a),
      lead: current ? `Esito: ${EXAM_OUTCOME_LABELS[current].toLowerCase()}.` : null,
      actions: [
        ...(started ? choices.filter((c) => c !== current).map((c) => ({ key: c, label: EXAM_OUTCOME_LABELS[c] })) : []),
        ...(current ? [{ key: 'togli', label: 'Togli esito' }] : []),
        { key: 'scheda', label: 'Apri scheda allievo' },
        // Con un esito l'allievo non si toglie (il server rifiuterebbe l'annullamento).
        ...(canRemove && !current ? [{ key: 'rimuovi', label: 'Rimuovi dall’esame', danger: true }] : []),
      ],
      onPick: (key) => {
        if (key === 'idoneo' || key === 'respinto' || key === 'assente') void doOutcome(a, key);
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
      // Dalla cache se fresca: il picker si apre subito, niente rete al tocco (piano 006).
      const settings = await cachedFetch.instructorSettings().catch(() => null);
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
        // REG-1005: un esame di teoria esiste solo sul backend nuovo, che conosce `kind`.
        ...(isTheory ? { kind: 'theory' as const } : { examiners }),
        ...(!isTheory && vehicle && knowsNewExam ? { vehicleId: vehicle.id } : {}),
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
          type: examTypeFor(kind),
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
  const toRecord = started ? realAppts.filter((a) => !asExamOutcome(a.examOutcome)).length : 0;
  // REG-1005 (1.6): un esame con un esito non si annulla (prima si toglie l'esito).
  const hasOutcome = realAppts.some((a) => !!asExamOutcome(a.examOutcome));
  const luck = realAppts.length === 0 || started
    ? null
    : realAppts.length === 1 ? 'In bocca al lupo.' : `In bocca al lupo a tutti e ${countWord(realAppts.length)}.`;
  // Il foglio «Allievi» aperto resta allineato all'esame.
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
      <Text style={s.title} accessibilityRole="header">{examLabel(kind)}</Text>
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

      {isTheory ? (
        // Teoria: niente esaminatori; l'accompagnatore è facoltativo.
        <InfoPair
          style={s.pair}
          left={{ title: 'Accompagnatore', value: seed.instructorName ?? 'Nessuno', empty: !seed.instructorName }}
          right={{ title: 'Allievi', value: realAppts.length ? String(realAppts.length) : 'Nessuno', empty: !realAppts.length }}
        />
      ) : (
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
      )}

      <ListSection flush detail style={s.rows}>
        {(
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
                        <Face userId={a.student?.id ?? a.studentId} name={studentName(a)} size={FACE} />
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
        )}
        {/* Tiziano 13/12: l'esaminatore si cambia in modo evidente, con la
            riga e il chevron come gli altri dati (il riquadro resta toccabile). */}
        {!isTheory && (!readOnly || examiners.length) ? (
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
        {/* REG-1005 (D8): auto facoltativa, solo sull'esame di guida e col backend nuovo. */}
        {!isTheory && ((knowsNewExam && !readOnly) || vehicle) ? (
          <ListRow
            key="auto"
            icon="car"
            label="Auto"
            subtitle={vehicle?.name ?? 'Nessuna'}
            chevron={!readOnly && knowsNewExam}
            onPress={readOnly || !knowsNewExam ? undefined : () => { if (!busy) void openVehicle(); }}
            testID="exam-manage-vehicle"
          />
        ) : null}
        {!isTheory && (!readOnly || coNames) ? (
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
        {!readOnly && !hasOutcome ? (
          <ListRow key="annulla" icon="trash" label="Annulla esame" danger onPress={cancelExam} testID="exam-manage-cancel" />
        ) : null}
      </ListSection>
    </FormSheet>
  );
}

/**
 * Volti degli allievi nella riga «Allievi» (proposta A scelta da Tiziano il
 * 13/12): misura degli ospiti nella prenotazione Airbnb (≈31 pt a 402), con
 * l'anello bianco di 2 che li separa dove si sovrappongono.
 */
const FACE = ab(30);

const s = StyleSheet.create({
  facesRow: { flexDirection: 'row', alignItems: 'center', gap: ab(10), marginTop: ab(6) },
  faces: { flexDirection: 'row' },
  faceRing: { borderRadius: 999, borderWidth: 2, borderColor: V2.bg },
  faceOver: { marginLeft: -ab(8) },
  facesTx: { ...V2_TYPE.callout, flexShrink: 1 },
  empty: { backgroundColor: V2.bg, height: 1 },
  title: { ...V2_TYPE.title },
  sub: { ...V2_TYPE.callout, marginTop: ab(4) },
  state: { ...V2_TYPE.callout, marginTop: ab(12) },
  todo: { fontFamily: V2_FONT.semibold, color: V2.ink },
  pair: { marginTop: ab(24) },
  rows: { marginTop: ab(12) },
});
