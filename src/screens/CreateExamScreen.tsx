import React, { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Button, Cascade, CascadeItem, FormSheet, ListRow, ListSection, Segmented, SkDetailRows, SkField, SkSegmented, TextField } from '../components/v2';
import { useDoneAccessory } from '../components/KeyboardDoneAccessory';

import { examSheetStore } from '../stores/examSheetStore';
import { examinersSheetStore } from '../stores/examinersSheetStore';
import { examStudentsStore, type ExamStudentOption } from '../stores/examStudentsStore';
import { dayPickerStore } from '../stores/dayPickerStore';
import { timePickerStore } from '../stores/timePickerStore';
import { optionsPickerPath, optionsPickerStore } from '../stores/optionsPickerStore';
import { regloApi } from '../services/regloApi';
import { ab } from '../theme/v2';
import { formatDrivingTime } from '../utils/date';
import { useCachedFetch } from '../hooks/queries/useCachedFetch';
import { useBackendKnowsTheoryExam } from '../hooks/queries/useAutoscuolaSettings';
import { examLabel, type ExamKind } from '../utils/examKind';
import { examVehicleLabel, openExamVehiclePicker } from '../utils/examVehicle';

const pad2 = (n: number) => String(n).padStart(2, '0');
const toYMD = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const fromYMD = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const fmtDay = (d: Date) => {
  const s = d.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const fmtTime = (d: Date) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

// Exams can run longer than a normal guida — up to 3h (parity with web).
const EXAM_DURATIONS = [30, 45, 60, 90, 120, 150, 180, 210, 240, 270, 300];
const durLabel = formatDrivingTime;

type StudentItem = {
  id: string;
  firstName: string;
  lastName: string;
  clusterLabel: string | null; // "Mio gruppo" | "<istruttore>" | null
  isMyCluster: boolean;
  license: string | null; // categoria patente in preparazione (B, A2, …)
  examReady: boolean; // segnato "pronto per l'esame" (segnale interno)
};

/**
 * «Crea esame» (REG-639 clay): il form sheet unico. Righe di solo testo in una
 * lista clay (niente icone), «Orario da definire» come interruttore, note in
 * un campo clay, CTA nera in fondo. Il riepilogo è il sottotitolo.
 */
export const CreateExamScreen = () => {
  const router = useRouter();
  const data = useSyncExternalStore(examSheetStore.subscribe, examSheetStore.get);

  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [examDate, setExamDate] = useState<Date>(() => (data ? new Date(data.initialDate) : new Date()));
  const [timeSet, setTimeSet] = useState(true);
  const [duration, setDuration] = useState(60);
  const [notes, setNotes] = useState('');
  // REG-640: esaminatori esterni, prima degli allievi.
  const [examiners, setExaminers] = useState<string[]>([]);
  const { accessoryID, accessory } = useDoneAccessory();
  const [saving, setSaving] = useState(false);

  // REG-1005: quale esame. La teoria si propone solo se il backend la conosce
  // (`examKinds`, sennò `kind` verrebbe scartato e nascerebbe un esame di guida)
  // e se l'autoscuola ha allievi in Teoria (la fase Teoria è attiva).
  const knowsNewExam = useBackendKnowsTheoryExam();
  const [kind, setKind] = useState<ExamKind>('driving');
  const [theoryStudents, setTheoryStudents] = useState<StudentItem[]>([]);
  const [instructors, setInstructors] = useState<Array<{ id: string; name: string }>>([]);
  const [myInstructorId, setMyInstructorId] = useState<string | null>(null);
  // Teoria: accompagnatore facoltativo (`undefined` = non ancora scelto → default).
  const [companionId, setCompanionId] = useState<string | null | undefined>(undefined);
  // Guida: auto facoltativa.
  const [vehicle, setVehicle] = useState<{ id: string; name: string } | null>(null);
  const isTheory = kind === 'theory';
  const canChooseKind = knowsNewExam && theoryStudents.length > 0;

  const cachedFetch = useCachedFetch();
  const loadStudents = useCallback(async () => {
    try {
      // Dalla cache se fresca: il foglio si apre già con gli allievi (piano 006).
      // REG-1005: in parallelo gli allievi in Teoria e gli istruttori (accompagnatore della teoria).
      const [settings] = await Promise.all([
        cachedFetch.instructorSettings().catch(() => null),
        regloApi.getStudents().then((all) => {
          setTheoryStudents(
            (all ?? [])
              .filter((st) => st.studentPhase === 'TEORIA')
              .map((st) => ({ id: st.id, firstName: st.firstName ?? '', lastName: st.lastName ?? '', clusterLabel: null, isMyCluster: false, license: st.licenseCategory ?? null, examReady: false })),
          );
        }).catch(() => undefined),
        regloApi.getInstructors().then((list) => {
          setInstructors((list ?? []).filter((i) => (i.status ?? 'active') !== 'inactive').map((i) => ({ id: i.id, name: i.name })));
        }).catch(() => undefined),
      ]);
      setMyInstructorId(settings?.instructorId ?? null);
      if (settings) {
        const myInstructorId = settings.instructorId ?? null;
        const instructorNameById = new Map((settings.autonomousInstructors ?? []).map((i) => [i.id, i.name]));
        setStudents(
          (settings.students ?? []).map((st) => {
            const isMyCluster = Boolean(myInstructorId) && st.assignedInstructorId === myInstructorId;
            let clusterLabel: string | null = null;
            if (isMyCluster) clusterLabel = 'Mio gruppo';
            else if (st.assignedInstructorId) clusterLabel = instructorNameById.get(st.assignedInstructorId) ?? 'Altro gruppo';
            return { id: st.id, firstName: st.firstName ?? '', lastName: st.lastName ?? '', clusterLabel, isMyCluster, license: st.licenseCategory ?? null, examReady: st.examReady ?? false };
          }),
        );
      } else {
        const res = await regloApi.getStudents();
        setStudents(
          res.map((st: Record<string, unknown>) => ({
            id: st.id as string,
            firstName: (st.firstName ?? st.name ?? '') as string,
            lastName: (st.lastName ?? '') as string,
            clusterLabel: null,
            isMyCluster: false,
            license: (st.licenseCategory as string | null | undefined) ?? null,
            examReady: (st.examReady as boolean | undefined) ?? false,
          })),
        );
      }
    } catch {
      Alert.alert('Errore', 'Errore nel caricamento allievi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadStudents(); }, [loadStudents]);

  // Re-seed the default day whenever the sheet is (re)opened.
  useEffect(() => {
    if (!data) return;
    // Dall'Agenda arriva il giorno scelto a mezzanotte: l'ora proposta è le 9.
    const start = new Date(data.initialDate);
    if (start.getHours() === 0 && start.getMinutes() === 0) start.setHours(9, 0, 0, 0);
    setExamDate(start);
    setSelectedIds([]);
    setTimeSet(true);
    // REG-671: dal fantasma dell'agenda la durata è la sua, sulla più vicina consentita.
    const want = data.presetDurationMinutes;
    setDuration(want ? EXAM_DURATIONS.reduce((b, d) => (Math.abs(d - want) < Math.abs(b - want) ? d : b), 60) : 60);
    setNotes('');
    setExaminers([]);
    setKind('driving');
    setCompanionId(undefined);
    setVehicle(null);
    setSaving(false);
  }, [data]);

  // Gli allievi dipendono dal tipo: guida = Pratica (come prima), teoria = Teoria.
  const pool = isTheory ? theoryStudents : students;
  const selectedStudents = useMemo(
    () => pool.filter((st) => selectedIds.includes(st.id)),
    [pool, selectedIds],
  );
  // Teoria: accompagnatore di default = l'istruttore della colonna, oppure chi
  // crea se è un istruttore; il titolare parte da «Nessuno».
  const companion = companionId !== undefined ? companionId : (data?.instructorId ?? myInstructorId ?? null);
  const companionName = companion ? instructors.find((i) => i.id === companion)?.name ?? data?.instructorName ?? 'Istruttore' : null;

  const changeKind = (next: ExamKind) => {
    if (next === kind) return;
    setKind(next);
    // Gli allievi scelti valgono per un tipo solo.
    setSelectedIds([]);
  };

  if (!data) return <View style={s.empty} />;

  const openCompanionPicker = () => {
    optionsPickerStore.set({
      title: 'Accompagnatore',
      hint: "Facoltativo. Senza accompagnatore l'esame non occupa nessuno.",
      multi: false,
      selected: [companion ?? NO_COMPANION],
      options: [{ value: NO_COMPANION, label: 'Nessuno' }, ...instructors.map((i) => ({ value: i.id, label: i.id === myInstructorId ? `${i.name} (tu)` : i.name }))],
      onConfirm: (v) => setCompanionId(!v[0] || v[0] === NO_COMPANION ? null : v[0]),
      look: 'v2',
    });
    router.push(optionsPickerPath());
  };

  const openVehicle = async () => {
    const list = await cachedFetch.vehicles().catch(() => []);
    openExamVehiclePicker(router, list, vehicle?.id ?? null, (id) => {
      const v = id ? list.find((x) => x.id === id) : null;
      setVehicle(v ? { id: v.id, name: examVehicleLabel(v) } : null);
    });
  };

  const openStudentsPicker = () => {
    const options: ExamStudentOption[] = pool
      // Chicca: gli allievi "pronti" salgono in cima al picker.
      .slice()
      .sort((a, b) => Number(b.examReady) - Number(a.examReady))
      .map((st) => ({
        value: st.id,
        label: `${st.firstName} ${st.lastName}`.trim(),
        subtitle: st.clusterLabel,
        isMyCluster: st.isMyCluster,
        license: st.license,
        examReady: st.examReady,
      }));
    examStudentsStore.set({ selectedIds, options, onConfirm: setSelectedIds });
    router.push('/(tabs)/home/select-exam-students');
  };

  const openExaminers = () => {
    examinersSheetStore.set({ examiners, ctaTitle: 'Fatto', onConfirm: setExaminers });
    router.push('/(tabs)/home/exam-examiners');
  };

  const openDatePicker = () => {
    dayPickerStore.set({
      selectedDate: toYMD(examDate), markedDates: new Set(), monthsBack: 0, monthsCount: 4,
      allowPast: false, title: "Data dell'esame",
      onSelect: (ymd) => {
        const picked = fromYMD(ymd);
        setExamDate((prev) => {
          const next = new Date(prev);
          next.setFullYear(picked.getFullYear(), picked.getMonth(), picked.getDate());
          return next;
        });
      },
    });
    router.push('/(tabs)/home/select-date');
  };

  const openTimePicker = () => {
    timePickerStore.set({
      selectedTime: examDate,
      onConfirm: (d) => setExamDate((prev) => {
        const next = new Date(prev);
        next.setHours(d.getHours(), d.getMinutes(), 0, 0);
        return next;
      }),
    });
    router.push('/(tabs)/home/time-picker');
  };

  const openDurationPicker = () => {
    optionsPickerStore.set({
      title: 'Durata esame',
      multi: false,
      selected: [String(duration)],
      options: EXAM_DURATIONS.map((m) => ({ value: String(m), label: durLabel(m) })),
      onConfirm: (v) => setDuration(Number(v[0]) || 60),
      look: 'v2',
    });
    router.push(optionsPickerPath());
  };

  const studentsValue = selectedStudents.length === 0
    ? null
    : selectedStudents.length === 1
      ? `${selectedStudents[0].firstName} ${selectedStudents[0].lastName}`.trim()
      : `${selectedStudents.length} allievi`;

  const guard = (fn: () => void) => () => { if (!saving) fn(); };

  const handleCreate = async () => {
    // Zero students is allowed: the exam is created as an empty slot the
    // instructor fills in later (spesso non si sa subito chi farà l'esame).
    setSaving(true);
    try {
      // REG-1005: `kind` e `vehicleId` solo col backend che li conosce; senza
      // (backend di prima) la richiesta è identica a quella di sempre.
      const extras = isTheory && canChooseKind
        ? { kind: 'theory' as const, ...(companion ? { instructorId: companion } : {}) }
        : {
            examiners,
            ...(data.instructorId ? { instructorId: data.instructorId } : {}),
            ...(knowsNewExam && vehicle ? { vehicleId: vehicle.id } : {}),
          };
      if (timeSet) {
        const endsAt = new Date(examDate); endsAt.setMinutes(endsAt.getMinutes() + duration);
        await regloApi.createExam({
          studentIds: selectedIds,
          startsAt: examDate.toISOString(),
          endsAt: endsAt.toISOString(),
          notes: notes.trim() || undefined,
          ...extras,
        });
      } else {
        const dateOnly = new Date(examDate); dateOnly.setHours(0, 0, 0, 0);
        await regloApi.createExam({
          studentIds: selectedIds,
          startsAt: dateOnly.toISOString(),
          notes: notes.trim() || undefined,
          ...extras,
        });
      }
      data.onDone(isTheory ? 'Esame di teoria creato.' : 'Esame creato.');
      router.back();
    } catch (err) {
      Alert.alert('Errore', err instanceof Error ? err.message : 'Errore nella creazione.');
      setSaving(false);
    }
  };

  /**
   * v2 (fase H, 13/12/2026): titolo centrato accanto alla X come «Nuovo»,
   * righe di dettaglio con l'icona (allievi, giorno, ora, durata, esaminatori)
   * che aprono ognuna il suo foglio, «Orario da definire» come interruttore,
   * la nota in un campo v2, la CTA nera in fondo.
   */
  return (
    <FormSheet
      title="Nuovo esame"
      onClose={() => { if (!saving) router.back(); }}
      busy={saving}
      testID="create-exam-sheet"
      cta={loading ? null : (
        <Button variant="brand" label="Crea esame" busy={saving} onPress={handleCreate} testID="create-exam-submit" />
      )}
    >
      {/* Skeleton col sistema unico (piano 013): le righe del modulo e il campo della nota alle stesse quote. */}
      <Cascade pending={loading}>
      {loading ? (
        <CascadeItem index={0} bones={<>
          {knowsNewExam ? <SkSegmented /> : null}
          <SkDetailRows n={4} />
          <SkDetailRows n={1} lines={1} toggle />
          <SkDetailRows n={1} />
          <SkField top={ab(16)} />
        </>} />
      ) : (
        <>
          <CascadeItem index={0}>
          {/* REG-1005: guida/teoria; solo col backend nuovo e con allievi in Teoria. Le righe sotto restano montate e cambiano solo quelle che differiscono. */}
          {canChooseKind ? (
            <View style={s.kind}>
              <Segmented
                options={[
                  { value: 'driving', label: examLabel('driving'), testID: 'create-exam-kind-driving' },
                  { value: 'theory', label: examLabel('theory'), testID: 'create-exam-kind-theory' },
                ]}
                value={kind}
                onChange={(v) => { if (!saving) changeKind(v); }}
                testID="create-exam-kind"
              />
            </View>
          ) : null}
          <ListSection flush first detail>
            <ListRow
              key="allievi"
              icon="people"
              label="Allievi"
              subtitle={studentsValue ?? 'Nessuno'}
              chevron
              onPress={guard(openStudentsPicker)}
              testID="create-exam-students"
            />
            <ListRow key="giorno" icon="calendar" label="Giorno" subtitle={fmtDay(examDate)} chevron onPress={guard(openDatePicker)} testID="create-exam-day" />
            {timeSet ? <ListRow key="ora" icon="clock" label="Ora" subtitle={fmtTime(examDate)} chevron onPress={guard(openTimePicker)} testID="create-exam-time" /> : null}
            {timeSet ? <ListRow key="durata" icon="sliders" label="Durata" subtitle={durLabel(duration)} chevron onPress={guard(openDurationPicker)} testID="create-exam-duration" /> : null}
            <ListRow
              key="tbd"
              icon="flag"
              label="Orario da definire"
              toggle={{ value: !timeSet, busy: saving, onChange: (v) => setTimeSet(!v) }}
              testID="create-exam-tbd"
            />
            {isTheory ? (
              <ListRow
                key="accompagnatore"
                icon="person"
                label="Accompagnatore"
                subtitle={companionName ?? 'Nessuno'}
                chevron
                onPress={guard(openCompanionPicker)}
                testID="create-exam-companion"
              />
            ) : (
              <ListRow
                key="esaminatori"
                icon="person"
                label="Esaminatori"
                subtitle={examiners.length ? examiners.join(', ') : 'Nessuno'}
                chevron
                onPress={guard(openExaminers)}
                testID="create-exam-examiners"
              />
            )}
            {!isTheory && knowsNewExam ? (
              <ListRow
                key="auto"
                icon="car"
                label="Auto"
                subtitle={vehicle?.name ?? 'Nessuna'}
                chevron
                onPress={guard(() => void openVehicle())}
                testID="create-exam-vehicle"
              />
            ) : null}
          </ListSection>
          </CascadeItem>

          <CascadeItem index={1} style={s.notes}>
            <TextField
              label="Nota"
              value={notes}
              onChangeText={setNotes}
              placeholder="Es. sede, documenti necessari…"
              editable={!saving}
              multiline
              inputAccessoryViewID={accessoryID}
              testID="create-exam-notes"
            />
          </CascadeItem>
          {accessory}
        </>
      )}
      </Cascade>
    </FormSheet>
  );
};

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  notes: { marginTop: ab(16) },
  kind: { marginTop: ab(8), marginBottom: ab(16) },
});

const NO_COMPANION = '__none__';
