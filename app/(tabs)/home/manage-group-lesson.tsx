import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import { cachedGroupLesson, fetchGroupLesson, groupLessonManageStore } from '../../../src/stores/groupLessonManageStore';
import { groupLessonParticipantsStore } from '../../../src/stores/groupLessonParticipantsStore';
import { instructorPickerStore } from '../../../src/stores/instructorPickerStore';
import { optionsPickerPath, optionsPickerStore } from '../../../src/stores/optionsPickerStore';
import { rescheduleStore } from '../../../src/stores/rescheduleStore';
import { regloApi } from '../../../src/services/regloApi';
import { Button, Face, Cascade, CascadeItem, FormSheet, InfoPair, ListRow, ListSection, SkDetailRows, SkInfoPair, SkText } from '../../../src/components/v2';
import { useRoadSelector } from '../../../src/road/roadStore';
import * as Haptics from '../../../src/utils/haptics';
import { SHEET_HANDOFF_MS, beginRoadGroupEntry } from '../../../src/road/entryFlow';
import { formatDrivingTime } from '../../../src/utils/date';
import { transmissionLabel, isMotoLicenseCategory } from '../../../src/utils/license';
import { asMotoLessonType, MOTO_LESSON_TYPE_LABELS } from '../../../src/utils/motoLessonType';
import type { GroupLesson } from '../../../src/types/regloApi';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';
import { V2_FONT } from '../../../src/theme/fonts';
import { coInstructorPickerStore } from '../../../src/stores/coInstructorPickerStore';

/** Durate proposte nel foglio «Sposta guida» della guida di gruppo (minuti). */
const DURATIONS = [60, 120, 180, 240];

const durationOf = (startIso: string, endIso: string | null) => {
  if (!endIso) return 180;
  return Math.max(60, Math.round((new Date(endIso).getTime() - new Date(startIso).getTime()) / 60000));
};

const WD = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
const MO = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const fmtDay = (iso: string) => { const d = new Date(iso); return `${WD[d.getDay()]} ${d.getDate()} ${MO[d.getMonth()]}`; };
const fmtTime = (iso: string) => { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
/** Volti nella riga «Allievi»: la misura degli ospiti Airbnb (come l'esame). */
const FACE = ab(30);


export default function ManageGroupLessonScreen() {
  const router = useRouter();
  const seed = useSyncExternalStore(groupLessonManageStore.subscribe, groupLessonManageStore.get);

  // Piano 022 K: la guida già vista è subito a schermo (cache in memoria); la richiesta l'ha fatta partire l'Agenda
  // al tocco, il primo caricamento la aspetta invece di farne un'altra.
  const [lesson, setLesson] = useState<GroupLesson | null>(() => (seed?.groupLessonId ? cachedGroupLesson(seed.groupLessonId) : null));
  const [busy, setBusy] = useState(false);
  const groupLessonId = seed?.groupLessonId ?? null;
  const roadEligibleGroup = useRoadSelector((st) => st.eligibleGroup);
  const roadPhase = useRoadSelector((st) => st.phase);

  const load = useCallback(
    async (fresh: boolean) => {
      if (!groupLessonId) return;
      try {
        const res = await fetchGroupLesson(groupLessonId, fresh);
        if (res) setLesson(res);
      } catch {
        // keep whatever is on screen
      }
    },
    [groupLessonId],
  );
  const reload = useCallback(() => load(true), [load]);

  // Initial load.
  useEffect(() => {
    void load(false);
  }, [load]);

  // Re-load when returning from a stacked sheet (picker / roster) in case it changed something.
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      reload();
    }, [reload]),
  );

  // Tell the parent when this route is dismissed (popped), then clear the store.
  useEffect(() => {
    return () => {
      groupLessonManageStore.get()?.onClosed?.();
      groupLessonManageStore.clear();
      groupLessonParticipantsStore.clear();
    };
  }, []);

  const run = useCallback(
    async (fn: () => Promise<unknown>) => {
      setBusy(true);
      try {
        await fn();
        seed?.onChanged?.();
        await reload();
        return true;
      } catch (e) {
        Alert.alert('Errore', e instanceof Error ? e.message : 'Operazione non riuscita.');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [reload, seed],
  );

  if (!seed || !groupLessonId) {
    return <View style={s.empty} />;
  }

  const instructors = seed.instructors;
  const vehicles = seed.vehicles;
  const vehiclesEnabled = seed.vehiclesEnabled;
  const readOnly = seed.readOnly === true;

  const filled = lesson?.filledSeats ?? 0;
  const capacity = lesson?.capacity ?? 3;
  const openSeats = lesson?.openSeats ?? Math.max(0, capacity - filled);
  const durationMin = lesson ? durationOf(lesson.startsAt, lesson.endsAt) : 180;
  const vehicleName = lesson?.vehicleName ?? 'Nessun veicolo';
  // REG-585: se la guida e' condivisa si leggono tutti, non solo il primo.
  const isShared = (lesson?.coInstructors?.length ?? 0) > 0;
  // Stato vuoto esplicito: "Nessuno" da solo non dice che si puo' aggiungere.
  const coInstructorsValue = isShared
    ? (lesson?.coInstructors ?? []).map((c) => c.name).join(' + ')
    : 'Nessuno';

  // Moto group: the container has NO single vehicle (fleet + shared follow car).
  // Show/edit the moto fleet and the follow car instead of a single "Veicolo".
  const isMoto = lesson?.kind === 'moto';
  const fleet = lesson?.fleet ?? [];
  const fleetValue = fleet.length
    ? fleet.map((f) => f.name).join(', ')
    : 'Nessuna moto';
  const followCarName = lesson?.followVehicleName ?? 'Nessuna';
  // Picker pools, derived from the instructor-accessible vehicles in the seed.
  const motoVehicles = vehicles.filter((v) => isMotoLicenseCategory(v.licenseCategory));
  const followCars = vehicles.filter((v) => v.licenseCategory === 'B');
  // Standard group vehicle = a CAR (motos live in the moto flow only).
  const standardVehicles = vehicles.filter((v) => !isMotoLicenseCategory(v.licenseCategory));

  // REG-585: assegnare/togliere i colleghi anche dal telefono, stessa azione
  // dei chip nel dialogo web. `run` e' la stessa scorciatoia usata dalle altre
  // modifiche: chiama il BE e ricarica la guida.
  const openCoInstructorPicker = () => {
    if (!lesson) return;
    coInstructorPickerStore.set({
      mainInstructorId: lesson.instructorId ?? null,
      selectedIds: (lesson.coInstructors ?? []).map((c) => c.id),
      // Volutamente NON passa da `run`: quello intercetta l'errore con un
      // Alert, e un Alert sopra il foglio di scelta e' sgradevole. Qui
      // l'eccezione deve risalire, cosi' la riga torna com'era e il messaggio
      // compare dentro il foglio.
      onToggle: async (nextIds) => {
        await regloApi.updateGroupLesson({ groupLessonId, coInstructorIds: nextIds });
        seed?.onChanged?.();
        await reload();
      },
    });
    router.push('/(tabs)/home/manage-co-instructors');
  };

  const openInstructorPicker = () => {
    if (!lesson) return;
    instructorPickerStore.set({
      currentInstructorId: lesson.instructorId ?? null,
      selectedInstructorId: lesson.instructorId ?? null,
      onSelect: (it) => {
        if (it.id === lesson.instructorId) return;
        run(() => regloApi.updateGroupLesson({ groupLessonId, instructorId: it.id }));
      },
    });
    router.push('/(tabs)/home/manage-lesson-instructor');
  };

  const openVehiclePicker = () => {
    if (!lesson) return;
    optionsPickerStore.set({
      title: 'Veicolo',
      multi: false,
      look: 'v2',
      selected: lesson.vehicleId ? [lesson.vehicleId] : [],
      options: standardVehicles.map((v) => {
        const tx = transmissionLabel(v.transmission);
        const instructorName = v.assignedInstructorId
          ? instructors.find((i) => i.id === v.assignedInstructorId)?.name ?? null
          : null;
        const license = [v.licenseCategory, tx || null].filter(Boolean).join(' · ');
        const subtitle =
          [license || null, instructorName].filter(Boolean).join(' · ') || null;
        return {
          value: v.id,
          label: v.name,
          subtitle,
        };
      }),
      onConfirm: (values) => {
        const next = values[0] ?? null;
        if (next === lesson.vehicleId) return;
        run(() => regloApi.updateGroupLesson({ groupLessonId, vehicleId: next }));
      },
    });
    router.push(optionsPickerPath());
  };

  // Moto group: edit the moto fleet. Capacity follows the fleet size (mirror of
  // the create flow). The BE refuses dropping a moto already assigned to a
  // participant, and a capacity below the enrolled count.
  const openFleetPicker = () => {
    if (!lesson) return;
    optionsPickerStore.set({
      title: 'Moto della guida',
      multi: true,
      look: 'v2',
      selected: fleet.map((f) => f.id),
      options: motoVehicles.map((v) => ({
        value: v.id,
        label: v.name,
        subtitle: [v.plate, v.licenseCategory].filter(Boolean).join(' · ') || null,
      })),
      onConfirm: (values) => {
        if (!values.length) {
          Alert.alert('Moto', 'Seleziona almeno una moto per la guida di gruppo.');
          return;
        }
        // La capienza è indipendente dalla flotta (i ragazzi possono alternarsi).
        run(() => regloApi.updateGroupLesson({ groupLessonId, vehicleIds: values }));
      },
    });
    router.push(optionsPickerPath());
  };

  // Moto group: edit the shared follow car (category B). "Nessuna" clears it.
  const openFollowCarPicker = () => {
    if (!lesson) return;
    optionsPickerStore.set({
      title: 'Auto al seguito',
      multi: false,
      look: 'v2',
      selected: lesson.followVehicleId ? [lesson.followVehicleId] : ['__none__'],
      options: [
        { value: '__none__', label: 'Nessuna' },
        ...followCars.map((v) => ({
          value: v.id,
          label: v.name,
          subtitle: [v.plate, transmissionLabel(v.transmission) || null].filter(Boolean).join(' · ') || null,
        })),
      ],
      onConfirm: (values) => {
        const raw = values[0] ?? '__none__';
        const next = raw === '__none__' ? null : raw;
        if (next === (lesson.followVehicleId ?? null)) return;
        run(() => regloApi.updateGroupLesson({ groupLessonId, followVehicleId: next }));
      },
    });
    router.push(optionsPickerPath());
  };

  // Capienza libera (1–12) — auto-save come istruttore/veicolo; il BE rifiuta
  // se inferiore agli iscritti attuali (le opzioni sotto gli iscritti sono
  // marcate come non disponibili).
  const openCapacityPicker = () => {
    if (!lesson) return;
    optionsPickerStore.set({
      title: 'Posti',
      multi: false,
      look: 'v2',
      selected: [String(capacity)],
      // Sotto gli iscritti il server rifiuta: quei numeri non si propongono.
      options: Array.from({ length: 12 }, (_, i) => i + 1)
        .filter((n) => n >= Math.max(1, filled))
        .map((n) => ({ value: String(n), label: `${n} ${n === 1 ? 'allievo' : 'allievi'}` })),
      onConfirm: (values) => {
        const next = Number(values[0] ?? capacity);
        if (!next || next === capacity) return;
        run(() => regloApi.updateGroupLesson({ groupLessonId, capacity: next }));
      },
    });
    router.push(optionsPickerPath());
  };

  const openParticipants = () => {
    if (!lesson) return;
    groupLessonParticipantsStore.set({
      groupLessonId,
      lesson,
      // REG-636 — il titolare in sola lettura apre il roster solo per le moto.
      motoOnly: readOnly,
      onChanged: () => {
        seed.onChanged?.();
        reload();
      },
    });
    router.push('/(tabs)/home/manage-group-lesson-participants');
  };

  /**
   * Sposta (piano 022, Tiziano 19/12/2026): lo STESSO foglio «Sposta guida» delle guide singole
   * (`RescheduleLessonSheet`), con la riga «Durata» e l'avviso agli iscritti. Scrive
   * `updateGroupLesson`, che sposta tutti insieme (posti e iscritti restano, il server li avvisa).
   * Prima era una catena giorno → ora → durata: `select-date` chiudeva col suo `router.back()` il
   * foglio dell'ora appena aperto e lo spostamento non arrivava mai in fondo.
   */
  const openSposta = () => {
    if (!lesson) return;
    const n = lesson.participants?.length ?? lesson.filledSeats ?? 0;
    rescheduleStore.set({
      lesson: { id: lesson.id, startsAt: lesson.startsAt, endsAt: lesson.endsAt },
      durations: DURATIONS,
      note: n === 1 ? 'L’allievo iscritto riceverà un avviso.' : n > 1 ? `I ${n} allievi iscritti riceveranno un avviso.` : undefined,
      submit: (startsAt, endsAt) => regloApi.updateGroupLesson({ groupLessonId, startsAt, endsAt }),
      onSuccess: () => {
        seed?.onChanged?.();
        void reload();
      },
      onError: () => undefined,
    });
    router.push('/(tabs)/home/reschedule-lesson');
  };

  const handleCancel = () => {
    Alert.alert(
      'Annulla guida di gruppo',
      'Tutti i partecipanti verranno avvisati e la guida rimossa. Procedere?',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Sì, annulla',
          style: 'destructive',
          onPress: async () => {
            const ok = await run(() => regloApi.cancelGroupLesson(groupLessonId));
            if (ok) router.back();
          },
        },
      ],
    );
  };

  // Le righe restano premibili (chevron fermo) ma non fanno nulla finché la
  // guida non è caricata o mentre un salvataggio è in corso.
  const guard = (fn: () => void) => () => {
    if (!lesson || busy) return;
    fn();
  };
  const motoType = asMotoLessonType(lesson?.motoLessonType);

  // REG-801: stesso criterio dell'invito (lo decide il server con `/road/state`).
  const roadGroup = roadPhase === 'idle' && roadEligibleGroup?.groupLessonId === groupLessonId ? roadEligibleGroup : null;
  const startRoad = roadGroup
    ? () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
        router.back();
        setTimeout(() => void beginRoadGroupEntry(router, roadGroup), SHEET_HANDOFF_MS);
      }
    : null;

  // Piano 022 K: prima dei dati valgono gli orari e i posti che l'Agenda ha già (`hint`).
  const hint = seed.hint ?? null;
  const startsAtIso = lesson?.startsAt ?? hint?.startsAt ?? null;
  const endsAtIso = lesson ? lesson.endsAt : hint?.endsAt ?? null;
  const started = !!startsAtIso && Date.now() >= new Date(startsAtIso).getTime();
  // Guida finita: «Annulla guida di gruppo» non si propone più (il server la accetterebbe, ma non ha senso).
  const ended = !!endsAtIso && Date.now() >= new Date(endsAtIso).getTime();
  const participants = lesson?.participants ?? [];
  const toMark = !started ? 0 : lesson ? participants.filter((p) => p.attendance === 'pending').length : hint?.toMark ?? 0;
  const motoShape = lesson ? isMoto : hint?.moto === true;
  // Righe dello skeleton = righe del foglio vero (sotto «Allievi», che ha i volti).
  const boneRows =
    (!readOnly && !started ? 1 : 0) +
    (!readOnly ? 1 : 0) +
    (vehiclesEnabled && motoShape ? 2 : 0) +
    (!motoShape && !started ? 1 : 0);
  const timeLabel = lesson ? `${fmtTime(lesson.startsAt)} – ${lesson.endsAt ? fmtTime(lesson.endsAt) : ''}` : '';
  const ro = (fn: () => void) => (readOnly ? undefined : guard(fn));

  /**
   * v2 (fase I, 13/12/2026) — la guida di gruppo come il foglio dell'esame
   * (tavola 38): nome grande a sinistra, giorno · ora · durata, lo stato
   * («Finita · 2 presenze da segnare» in nero), riquadro Istruttore |
   * Veicolo (moto: Istruttore | Moto), la riga «Allievi · 2 di 3» coi volti
   * sovrapposti (tocco = il foglio degli allievi), poi le righe di dettaglio e
   * «Annulla guida di gruppo». «Sposta» = la riga «Giorno e ora». La CTA
   * nera c'è solo per «Entra in Road».
   */
  return (
    <FormSheet
      testID="manage-group-lesson-sheet"
      busy={busy}
      cta={
        startRoad ? (
          <Button label="Entra in Road" onPress={startRoad} disabled={busy} testID="group-lesson-road" />
        ) : toMark > 0 && !readOnly ? (
          // Piano 016 fase 5: guida finita con presenze da segnare = la sola
          // cosa da fare, CTA nera che apre gli allievi. Piano 022 K: c'è dal primo fotogramma (dai posti
          // dell'Agenda), spenta finché la guida non è caricata.
          <Button label="Segna le presenze" onPress={guard(openParticipants)} disabled={busy || !lesson} testID="group-lesson-mark" />
        ) : undefined
      }
    >
      <Text style={s.title} accessibilityRole="header">{isMoto ? 'Guida di gruppo moto' : 'Guida di gruppo'}</Text>
      {/* Skeleton col sistema unico (piano 013): righe sotto il titolo, riquadro e righe alle stesse quote. */}
      <Cascade pending={!lesson}>
      {/* Piano 022 K: i blocchi restano SEMPRE montati (ossi sopra, contenuto quando c'è): smontare lo
          skeleton e montare blocchi nuovi da opacità 0 dava il fotogramma bianco; le righe degli ossi sono
          quelle del foglio vero, passato o futuro (`boneRows`), così l'altezza non cambia. */}
          <CascadeItem
            index={0}
            bones={<>
              <SkText w="64%" line={22} h={13} style={{ marginTop: ab(4) }} />
              <SkText w="40%" line={22} h={13} style={{ marginTop: ab(12) }} />
              <SkInfoPair top={ab(24)} />
            </>}
          >
          {lesson ? (<>
          <Text style={s.sub}>{`${fmtDay(lesson.startsAt)} · ${timeLabel} · ${formatDrivingTime(durationMin)}`}</Text>
          <Text style={s.state}>
            {started ? 'Finita' : 'In programma'}
            {toMark > 0 ? (
              <Text>
                {' · '}
                <Text style={s.todo}>{toMark === 1 ? 'presenza da segnare' : `${toMark} presenze da segnare`}</Text>
              </Text>
            ) : !started && openSeats > 0 ? ` · ${openSeats === 1 ? '1 posto libero' : `${openSeats} posti liberi`}` : null}
          </Text>

          <InfoPair
            style={s.pair}
            left={{
              title: 'Istruttore',
              value: lesson.instructorName ?? 'Da assegnare',
              empty: !lesson.instructorName,
              onPress: readOnly ? null : guard(openInstructorPicker),
              testID: 'group-lesson-instructor',
            }}
            right={
              isMoto
                ? {
                    title: 'Moto',
                    value: fleet.length ? (fleet.length === 1 ? fleet[0].name : `${fleet.length} moto`) : 'Da scegliere',
                    empty: !fleet.length,
                    onPress: readOnly || !vehiclesEnabled ? null : guard(openFleetPicker),
                    testID: 'group-lesson-fleet',
                  }
                : {
                    title: 'Veicolo',
                    value: lesson.vehicleName ?? 'Da assegnare',
                    empty: !lesson.vehicleName,
                    onPress: readOnly || !vehiclesEnabled ? null : guard(openVehiclePicker),
                    testID: 'group-lesson-vehicle',
                  }
            }
          />
          </>) : null}
          </CascadeItem>

          <CascadeItem
            index={1}
            style={s.rows}
            bones={<>
              <SkDetailRows n={1} top={0} subGap={ab(6)} subLine={FACE + 4} />
              {boneRows ? <SkDetailRows n={boneRows} /> : null}
              {!readOnly && !ended ? <SkDetailRows n={1} lines={1} /> : null}
            </>}
          >
          {lesson ? (
          <ListSection flush detail first>
            <ListRow
              key="allievi"
              icon="personCheck"
              label={`Allievi · ${filled} di ${capacity}`}
              subtitle={
                participants.length ? (
                  <View style={s.facesRow}>
                    <View style={s.faces}>
                      {participants.slice(0, 4).map((p, i) => (
                        <View key={p.appointmentId} style={[s.faceRing, i > 0 && s.faceOver]}>
                          <Face userId={p.studentId} name={p.studentName ?? 'Allievo'} size={FACE} />
                        </View>
                      ))}
                    </View>
                    {/* «N presenze da segnare» sta già sotto il titolo: qui solo i volti. */}
                    {participants.length > 4 ? (
                      <Text style={s.facesTx}>+{participants.length - 4}</Text>
                    ) : null}
                  </View>
                ) : 'Nessun allievo'
              }
              chevron={!(readOnly && !isMoto)}
              onPress={readOnly && !isMoto ? undefined : openParticipants}
              testID="group-lesson-participants"
            />
            {/* Giorno e ora stanno già sotto il titolo: la riga è il comando
                «Sposta», e solo finché la guida non è iniziata. */}
            {!readOnly && !started ? (
              <ListRow key="quando" icon="calendar" label="Sposta la guida" subtitle="Giorno, ora e durata per tutti" chevron onPress={guard(openSposta)} testID="group-lesson-move" />
            ) : null}
            {!readOnly || isShared ? (
              <ListRow
                key="colleghi"
                icon="person"
                label="Altri istruttori"
                subtitle={coInstructorsValue}
                chevron={!readOnly}
                onPress={ro(openCoInstructorPicker)}
                testID="group-lesson-co-instructors"
              />
            ) : null}
            {vehiclesEnabled && isMoto ? (
              <ListRow key="seguito" icon="car" label="Auto al seguito" subtitle={followCarName} chevron={!readOnly} onPress={ro(openFollowCarPicker)} testID="group-lesson-follow-car" />
            ) : null}
            {vehiclesEnabled && isMoto && motoType ? (
              <ListRow key="tipo" icon="flag" label="Tipo guida moto" subtitle={MOTO_LESSON_TYPE_LABELS[motoType]} />
            ) : null}
            {isMoto || started ? null : (
              <ListRow key="capienza" icon="people" label="Posti" subtitle={capacity === 1 ? '1 allievo' : `${capacity} allievi`} chevron={!readOnly} onPress={ro(openCapacityPicker)} testID="group-lesson-capacity" />
            )}
            {!readOnly && !ended ? (
              <ListRow key="annulla" icon="trash" label="Annulla guida di gruppo" danger onPress={guard(handleCancel)} testID="group-lesson-cancel" />
            ) : null}
          </ListSection>
          ) : null}
          </CascadeItem>
      </Cascade>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: V2.bg, height: 1 },
  title: { ...V2_TYPE.title },
  sub: { ...V2_TYPE.callout, marginTop: ab(4) },
  state: { ...V2_TYPE.callout, marginTop: ab(12) },
  todo: { fontFamily: V2_FONT.semibold, color: V2.ink },
  pair: { marginTop: ab(24) },
  rows: { marginTop: ab(12) },
  facesRow: { flexDirection: 'row', alignItems: 'center', gap: ab(10), marginTop: ab(6) },
  faces: { flexDirection: 'row' },
  faceRing: { borderRadius: 999, borderWidth: 2, borderColor: V2.bg },
  faceOver: { marginLeft: -ab(8) },
  facesTx: { ...V2_TYPE.callout, flexShrink: 1 },
});
