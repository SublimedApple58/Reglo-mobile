import React, { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { groupLessonSheetStore } from '../stores/groupLessonSheetStore';
import { examStudentsStore, type ExamStudentOption } from '../stores/examStudentsStore';
import { optionsPickerPath, optionsPickerStore } from '../stores/optionsPickerStore';
import { dayPickerStore } from '../stores/dayPickerStore';
import { timePickerStore } from '../stores/timePickerStore';
import { regloApi } from '../services/regloApi';
import { Button, Cascade, CascadeItem, FormSheet, ListRow, ListSection, Segmented, SkDetailRows, SkSegmented } from '../components/v2';
import { ab } from '../theme/v2';
import { formatDrivingTime } from '../utils/date';
import { vehicleServesStudent as vehicleServesStudentShared, MOTO_LICENSE_CATEGORIES } from '../utils/license';
import { instructorCanUseVehicle } from '../utils/vehicles';
import { MOTO_LESSON_TYPES, MOTO_LESSON_TYPE_LABELS, MOTO_LESSON_TYPE_HINTS, type MotoLessonType } from '../utils/motoLessonType';
import type { AutoscuolaStudent, AutoscuolaVehicle } from '../types/regloApi';
import { useCachedFetch } from '../hooks/queries/useCachedFetch';

// Capienza libera (1–12): la decidono titolare/istruttore. Per le guide moto i
// partecipanti possono superare le moto in flotta (si va a rotazione).
const CAPACITY_OPTIONS = Array.from({ length: 12 }, (_, i) => ({
  value: String(i + 1),
  label: `${i + 1} ${i === 0 ? 'allievo' : 'allievi'}`,
}));
const DURATIONS = [60, 120, 180, 240].map((m) => ({ value: String(m), label: formatDrivingTime(m) }));

const pad2 = (n: number) => String(n).padStart(2, '0');
const toYMD = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const fromYMD = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const fmtDay = (d: Date) => {
  const s = d.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const fmtTime = (d: Date) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

// License eligibility with the moto hierarchy (shared helper), null vehicle = permissive.
const vehicleServesStudent = (
  v: { licenseCategory?: string | null; transmission?: string | null } | null,
  st: { licenseCategory?: string | null; transmission?: string | null },
) => (v ? vehicleServesStudentShared(v, st) : true);

export const CreateGroupLessonScreen = () => {
  const cachedFetch = useCachedFetch();
  const router = useRouter();
  const data = useSyncExternalStore(groupLessonSheetStore.subscribe, groupLessonSheetStore.get);

  // Primo disegno dalla cache (piano 006): con veicoli e impostazioni già in memoria il foglio parte pieno.
  const [seed] = useState(() => ({ veh: cachedFetch.peekVehicles(), settings: cachedFetch.peekInstructorSettings() }));
  const [loading, setLoading] = useState(!seed.veh || !seed.settings);
  const [vehicles, setVehicles] = useState<AutoscuolaVehicle[]>(() => (seed.veh ?? []).filter((v) => v.status === 'active'));
  const [students, setStudents] = useState<AutoscuolaStudent[]>(
    () => ((seed.settings?.students ?? []) as unknown as AutoscuolaStudent[]),
  );

  const [startAt, setStartAt] = useState<Date>(() => (data ? new Date(data.initialDate) : new Date()));
  const [durationMin, setDurationMin] = useState<number>(180);
  const [capacity, setCapacity] = useState<number>(3);
  const [kind, setKind] = useState<'standard' | 'moto'>('standard');
  // Tipo guida moto (birilli/strada), condiviso da tutta la guida — facoltativo.
  const [motoLessonType, setMotoLessonType] = useState<MotoLessonType | null>(null);
  const [vehicleId, setVehicleId] = useState<string | null>(null);
  // Moto group: the chosen fleet of motos + one shared follow car.
  const [fleetIds, setFleetIds] = useState<string[]>([]);
  const [followVehicleId, setFollowVehicleId] = useState<string | null>(null);
  const [followCarRules, setFollowCarRules] = useState<Record<string, { enabled: boolean }>>(
    () => (seed.settings as { followCarRules?: Record<string, { enabled: boolean }> } | undefined)?.followCarRules ?? {},
  );
  const [instructorId, setInstructorId] = useState<string | null>(() => seed.settings?.instructorId ?? null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [openInvites, setOpenInvites] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [veh, settings] = await Promise.all([
        // Dalla cache se fresca (piano 006): il foglio si apre già pieno.
        cachedFetch.vehicles().catch(() => [] as AutoscuolaVehicle[]),
        cachedFetch.instructorSettings().catch(() => null),
      ]);
      setVehicles(veh.filter((v) => v.status === 'active'));
      if (settings) {
        // Dall'agenda: per chi la crea; nel giorno della scuola (REG-794) per
        // l'istruttore della colonna toccata (resta sceglibile dal titolare).
        setInstructorId((cur) => cur ?? settings.instructorId ?? null);
        setStudents((settings.students ?? []) as unknown as AutoscuolaStudent[]);
        setFollowCarRules(
          (settings as { followCarRules?: Record<string, { enabled: boolean }> }).followCarRules ?? {},
        );
      }
    } catch {
      Alert.alert('Errore', 'Errore nel caricamento dati.');
    } finally {
      setLoading(false);
    }
    // L'elenco completo degli allievi arriva dopo, senza tenere fermo il foglio (serve solo alla scelta).
    const allStudents = await regloApi.getStudents().catch(() => [] as AutoscuolaStudent[]);
    if (allStudents.length) setStudents(allStudents);
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!data) return;
    if (data.presetInstructorId) setInstructorId(data.presetInstructorId);
    // Dall'Agenda arriva il giorno scelto a mezzanotte: l'ora proposta è le 9.
    const start = new Date(data.initialDate);
    if (start.getHours() === 0 && start.getMinutes() === 0) start.setHours(9, 0, 0, 0);
    // Da «Nuovo» arriva adesso: si propone la mezz'ora successiva.
    else if (start.getMinutes() % 30 !== 0 || start.getSeconds() !== 0) {
      start.setMinutes(Math.ceil((start.getMinutes() + 1) / 30) * 30, 0, 0);
      // Di notte niente «02:30» (piano 016 fase 4): prima delle 7 le 9 dello stesso giorno, dalle 20 le 9 del
      // giorno dopo. Solo per «adesso»: un orario toccato in agenda resta quello.
      if (start.getHours() < 7) start.setHours(9, 0, 0, 0);
      else if (start.getHours() >= 20) { start.setDate(start.getDate() + 1); start.setHours(9, 0, 0, 0); }
    }
    setStartAt(start);
    // REG-671: dal fantasma dell'agenda, la durata intera più vicina (1–4 ore).
    const want = data.presetDurationMinutes;
    if (want) setDurationMin(Math.max(60, Math.min(240, Math.round(want / 60) * 60)));
    setSelectedIds([]); setOpenInvites(true); setSaving(false);
  }, [data]);

  const selectedVehicle = useMemo(() => vehicles.find((v) => v.id === vehicleId) ?? null, [vehicles, vehicleId]);

  const isMoto = kind === 'moto';
  const MOTO_CATS = useMemo(() => new Set<string>(MOTO_LICENSE_CATEGORIES), []);
  // Only the instructor's accessible vehicles are pickable (fleet, follow car,
  // and the standard vehicle). Vehicles exclusive to others are not shown.
  const accessibleVehicles = useMemo(
    () => (instructorId ? vehicles.filter((v) => instructorCanUseVehicle(v, instructorId)) : vehicles),
    [vehicles, instructorId],
  );
  const motoVehicles = useMemo(() => accessibleVehicles.filter((v) => v.licenseCategory && MOTO_CATS.has(v.licenseCategory)), [accessibleVehicles, MOTO_CATS]);
  // Standard group = one shared CAR: motos only belong to the moto flow.
  const standardVehicles = useMemo(() => accessibleVehicles.filter((v) => !v.licenseCategory || !MOTO_CATS.has(v.licenseCategory)), [accessibleVehicles, MOTO_CATS]);
  const carVehicles = useMemo(() => accessibleVehicles.filter((v) => v.licenseCategory === 'B'), [accessibleVehicles]);
  const fleet = useMemo(() => vehicles.filter((v) => fleetIds.includes(v.id)), [vehicles, fleetIds]);
  const followVehicle = useMemo(() => vehicles.find((v) => v.id === followVehicleId) ?? null, [vehicles, followVehicleId]);
  const followCarRequired = useMemo(
    () => isMoto && fleet.some((v) => followCarRules[v.licenseCategory ?? '']?.enabled === true),
    [isMoto, fleet, followCarRules],
  );
  // Capienza scelta liberamente per entrambi i tipi (moto: può superare la
  // flotta, i ragazzi si alternano sulle moto disponibili).
  const effectiveCapacity = capacity;

  // Eligible to PRE-ADD: opted-in + license-compatible. Standard = the single
  // vehicle; moto = any moto still in the chosen fleet.
  const eligibleStudents = useMemo(
    () =>
      students.filter((st) => {
        if (!(st.groupLessonsOptIn ?? false)) return false;
        if (isMoto) return fleet.length > 0 && fleet.some((v) => vehicleServesStudent(v, st));
        return vehicleServesStudent(selectedVehicle, st);
      }),
    [students, selectedVehicle, isMoto, fleet],
  );
  const selectedStudents = useMemo(
    () => eligibleStudents.filter((st) => selectedIds.includes(st.id)),
    [eligibleStudents, selectedIds],
  );

  if (!data) return <View style={s.empty} />;

  const openDatePicker = () => {
    dayPickerStore.set({
      selectedDate: toYMD(startAt), markedDates: new Set(), monthsBack: 3, monthsCount: 4,
      allowPast: true, title: 'Giorno della guida',
      onSelect: (ymd) => {
        const picked = fromYMD(ymd);
        setStartAt((prev) => { const n = new Date(prev); n.setFullYear(picked.getFullYear(), picked.getMonth(), picked.getDate()); return n; });
      },
    });
    router.push('/(tabs)/home/select-date');
  };
  const openTimePicker = () => {
    timePickerStore.set({
      selectedTime: startAt,
      onConfirm: (d) => setStartAt((prev) => { const n = new Date(prev); n.setHours(d.getHours(), d.getMinutes(), 0, 0); return n; }),
    });
    router.push('/(tabs)/home/time-picker');
  };
  const openDurationPicker = () => {
    optionsPickerStore.set({
      title: 'Durata', multi: false, look: 'v2', selected: [String(durationMin)], options: DURATIONS,
      onConfirm: (vals) => { if (vals[0]) setDurationMin(Number(vals[0])); },
    });
    router.push(optionsPickerPath());
  };
  const openInstructorPicker = () => {
    const opts = data?.instructorOptions ?? [];
    optionsPickerStore.set({
      title: 'Istruttore', multi: false, look: 'v2', selected: instructorId ? [instructorId] : [],
      options: opts.map((i) => ({ value: i.id, label: i.name })),
      onConfirm: (vals) => { if (vals[0]) setInstructorId(vals[0]); },
    });
    router.push(optionsPickerPath());
  };
  const openCapacityPicker = () => {
    optionsPickerStore.set({
      title: 'Posti', multi: false, look: 'v2', selected: [String(capacity)], options: CAPACITY_OPTIONS,
      onConfirm: (vals) => {
        if (!vals[0]) return;
        const cap = Number(vals[0]);
        setCapacity(cap);
        // Lowering 4 → 3 with 4 pre-selected students: trim the list.
        setSelectedIds((prev) => prev.slice(0, cap));
      },
    });
    router.push(optionsPickerPath());
  };
  const openVehiclePicker = () => {
    optionsPickerStore.set({
      title: 'Veicolo', multi: false, look: 'v2', selected: vehicleId ? [vehicleId] : [],
      options: standardVehicles.map((v) => ({ value: v.id, label: v.name, subtitle: [v.plate, v.licenseCategory].filter(Boolean).join(' · ') || null })),
      onConfirm: (vals) => { setVehicleId(vals[0] ?? null); setSelectedIds([]); },
    });
    router.push(optionsPickerPath());
  };
  const openFleetPicker = () => {
    optionsPickerStore.set({
      title: 'Moto della guida', multi: true, look: 'v2', selected: fleetIds,
      options: motoVehicles.map((v) => ({ value: v.id, label: v.name, subtitle: [v.plate, v.licenseCategory].filter(Boolean).join(' · ') || null })),
      onConfirm: (vals) => {
        setFleetIds(vals);
        // Trim pre-selected students beyond the new fleet size.
        setSelectedIds((prev) => prev.slice(0, vals.length));
      },
    });
    router.push(optionsPickerPath());
  };
  const openFollowCarPicker = () => {
    optionsPickerStore.set({
      title: 'Auto al seguito', multi: false, look: 'v2', selected: followVehicleId ? [followVehicleId] : ['__none__'],
      options: [
        { value: '__none__', label: 'Nessuna', subtitle: null },
        ...carVehicles.map((v) => ({ value: v.id, label: v.name, subtitle: [v.plate, v.licenseCategory].filter(Boolean).join(' · ') || null })),
      ],
      onConfirm: (vals) => setFollowVehicleId(vals[0] && vals[0] !== '__none__' ? vals[0] : null),
    });
    router.push(optionsPickerPath());
  };
  const openMotoLessonType = () => {
    optionsPickerStore.set({
      title: 'Tipo guida moto', multi: false, look: 'v2', selected: motoLessonType ? [motoLessonType] : [],
      options: [
        { value: '__none__', label: 'Non specificato', subtitle: null },
        ...MOTO_LESSON_TYPES.map((t) => ({ value: t, label: MOTO_LESSON_TYPE_LABELS[t], subtitle: MOTO_LESSON_TYPE_HINTS[t] })),
      ],
      onConfirm: (v) => {
        const picked = v[0];
        setMotoLessonType(picked === 'birilli' || picked === 'strada' ? picked : null);
      },
    });
    router.push(optionsPickerPath());
  };
  const openStudentsPicker = () => {
    const options: ExamStudentOption[] = eligibleStudents.map((st) => ({
      value: st.id, label: `${st.firstName} ${st.lastName}`.trim(),
      subtitle: [st.licenseCategory, st.transmission].filter(Boolean).join(' · ') || null,
      isMyCluster: false,
    }));
    examStudentsStore.set({
      selectedIds,
      options,
      onConfirm: (ids) => setSelectedIds(ids.slice(0, effectiveCapacity)),
    });
    router.push('/(tabs)/home/select-exam-students');
  };

  const durationLabel = DURATIONS.find((d) => d.value === String(durationMin))?.label ?? `${durationMin} min`;
  const studentsValue = selectedStudents.length === 0
    ? null
    : selectedStudents.length === 1
      ? `${selectedStudents[0].firstName} ${selectedStudents[0].lastName}`.trim()
      : `${selectedStudents.length}/${effectiveCapacity} allievi`;

  const fleetValue = fleet.length === 0 ? null : `${fleet.length} moto`;
  const motoLessonTypeValue = motoLessonType ? MOTO_LESSON_TYPE_LABELS[motoLessonType] : null;
  // L'auto al seguito è sempre facoltativa alla creazione: se le regole la
  // richiedono, il BE ne assegna una libera alla prima iscrizione.
  const canCreate = isMoto ? fleetIds.length > 0 : !!vehicleId;
  const guard = (fn: () => void) => () => { if (!saving) fn(); };

  const handleCreate = async (opts?: { confirmedPast?: boolean }) => {
    // Una guida di gruppo senza istruttore non deve esistere (regola BE).
    if (!instructorId) {
      Alert.alert('Istruttore', 'La guida di gruppo deve avere un istruttore assegnato.');
      return;
    }
    if (isMoto) {
      if (fleetIds.length === 0) { Alert.alert('Moto', 'Seleziona almeno una moto per la guida di gruppo.'); return; }
    } else if (!vehicleId) {
      Alert.alert('Veicolo', 'Seleziona il veicolo della guida di gruppo.'); return;
    }
    // Guida nel passato: consentita con conferma esplicita (il BE non blocca).
    if (!opts?.confirmedPast && startAt.getTime() < Date.now()) {
      Alert.alert(
        'Guida nel passato',
        `La guida del ${startAt.toLocaleDateString('it-IT', { weekday: 'short', day: '2-digit', month: 'short' })} alle ${fmtTime(startAt)} è già passata. Vuoi crearla comunque?`,
        [
          { text: 'Annulla', style: 'cancel' },
          { text: 'Crea comunque', onPress: () => { void handleCreate({ confirmedPast: true }); } },
        ],
      );
      return;
    }
    setSaving(true);
    try {
      const endsAt = new Date(startAt.getTime() + durationMin * 60 * 1000);
      const res = await regloApi.createGroupLesson({
        startsAt: startAt.toISOString(),
        endsAt: endsAt.toISOString(),
        instructorId: instructorId ?? undefined,
        ...(isMoto
          ? { kind: 'moto' as const, vehicleIds: fleetIds, followVehicleId: followVehicleId ?? undefined, motoLessonType, capacity: effectiveCapacity }
          : { vehicleId, capacity }),
        studentIds: selectedIds,
      });
      // Optionally broadcast an invite for the remaining seats.
      if (openInvites && res.participants < effectiveCapacity) {
        await regloApi.inviteToGroupLesson(res.groupLessonId).catch(() => null);
      }
      await data.onApplied();
      data.onDone('Guida di gruppo creata.');
      router.back();
    } catch (err) {
      Alert.alert('Errore', err instanceof Error ? err.message : 'Errore nella creazione.');
      setSaving(false);
    }
  };

  const studentsLocked = isMoto ? fleetIds.length === 0 : !vehicleId;

  // v2 (fase I, 13/12/2026): titolo centrato accanto alla X come «Nuovo»;
  // tipo nel segmentato v2, poi righe di dettaglio con l'icona che aprono
  // ognuna il suo foglio, «Apri i posti agli inviti» interruttore, CTA nera.
  const lockedSub = isMoto ? 'Prima le moto' : 'Prima il veicolo';
  return (
    <FormSheet
      title="Guida di gruppo"
      onClose={() => { if (!saving) router.back(); }}
      busy={saving}
      testID="create-group-lesson-sheet"
      cta={loading ? null : (
        <Button label="Crea guida di gruppo" busy={saving} disabled={!canCreate} onPress={() => handleCreate()} testID="create-group-lesson-submit" />
      )}
    >
      {/* Skeleton col sistema unico (piano 013): segmentato e righe del modulo alle stesse quote. */}
      <Cascade pending={loading}>
      {loading ? (
        <CascadeItem index={0} bones={<>
          <SkSegmented title={false} />
          <SkDetailRows n={data?.instructorOptions?.length ? 7 : 6} top={ab(12)} />
          <SkDetailRows n={1} lines={1} toggle />
        </>} />
      ) : (
        <>
          <CascadeItem index={0}>
          <View pointerEvents={saving ? 'none' : 'auto'}>
            <Segmented
              options={[
                { value: 'standard', label: 'Auto' },
                { value: 'moto', label: 'Moto' },
              ]}
              value={kind}
              onChange={(k) => { setKind(k as 'standard' | 'moto'); setSelectedIds([]); if (k !== 'moto') setMotoLessonType(null); }}
              testID="create-group-lesson-kind"
            />
          </View>
          </CascadeItem>

          <CascadeItem index={1} style={s.rows}>
          <ListSection flush detail first>
            <ListRow key="giorno" icon="calendar" label="Giorno" subtitle={fmtDay(startAt)} chevron onPress={guard(openDatePicker)} testID="create-group-day" />
            <ListRow key="ora" icon="clock" label="Ora" subtitle={fmtTime(startAt)} chevron onPress={guard(openTimePicker)} testID="create-group-time" />
            <ListRow key="durata" icon="sliders" label="Durata" subtitle={durationLabel} chevron onPress={guard(openDurationPicker)} testID="create-group-duration" />
            {data?.instructorOptions?.length ? (
              <ListRow
                key="istruttore"
                icon="person"
                label="Istruttore"
                subtitle={data.instructorOptions.find((i) => i.id === instructorId)?.name ?? 'Da scegliere'}
                subtitleTodo={!instructorId}
                chevron
                onPress={guard(openInstructorPicker)}
                testID="group-instructor"
              />
            ) : null}
            {!isMoto ? (
              <ListRow
                key="veicolo"
                icon="car"
                label="Veicolo"
                subtitle={selectedVehicle ? `${selectedVehicle.name}${selectedVehicle.licenseCategory ? ` · ${selectedVehicle.licenseCategory}` : ''}` : 'Da scegliere'}
                subtitleTodo={!selectedVehicle}
                chevron
                onPress={guard(openVehiclePicker)}
                testID="create-group-vehicle"
              />
            ) : null}
            {isMoto ? (
              <ListRow
                key="moto"
                icon="moto"
                label="Moto"
                subtitle={fleet.length ? fleet.map((v) => v.name).join(', ') : motoVehicles.length ? 'Da scegliere' : 'Nessuna moto disponibile'}
                subtitleTodo={!fleet.length && motoVehicles.length > 0}
                chevron
                onPress={guard(openFleetPicker)}
                disabled={motoVehicles.length === 0}
                testID="create-group-fleet"
              />
            ) : null}
            {isMoto ? (
              <ListRow
                key="seguito"
                icon="car"
                label="Auto al seguito"
                subtitle={followVehicle ? followVehicle.name : followCarRequired ? 'Alla prima iscrizione' : 'Nessuna'}
                chevron
                onPress={guard(openFollowCarPicker)}
                testID="create-group-follow"
              />
            ) : null}
            {isMoto ? (
              <ListRow key="tipo" icon="flag" label="Tipo guida moto" subtitle={motoLessonTypeValue ?? 'Non specificato'} chevron onPress={guard(openMotoLessonType)} testID="create-group-moto-type" />
            ) : null}
            <ListRow key="posti" icon="people" label="Posti" subtitle={capacity === 1 ? '1 allievo' : `${capacity} allievi`} chevron onPress={guard(openCapacityPicker)} testID="create-group-capacity" />
            <ListRow
              key="allievi"
              icon="personCheck"
              label="Allievi"
              subtitle={studentsValue ?? (studentsLocked ? lockedSub : 'Nessuno')}
              chevron={!studentsLocked}
              onPress={studentsLocked ? undefined : guard(openStudentsPicker)}
              testID="create-group-lesson-students"
            />
            <ListRow
              key="inviti"
              icon="bell"
              label="Apri i posti agli inviti"
              toggle={{ value: openInvites, busy: saving, onChange: setOpenInvites }}
              testID="create-group-invites"
            />
          </ListSection>
          </CascadeItem>
        </>
      )}
      </Cascade>
    </FormSheet>
  );
};

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  rows: { marginTop: ab(12) },
});
