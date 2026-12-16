import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { groupLessonStudentStore } from '../../../src/stores/groupLessonStudentStore';
import { regloApi } from '../../../src/services/regloApi';
import type { GroupLesson } from '../../../src/types/regloApi';
import { MOTO_LESSON_TYPE_LABELS, MOTO_LESSON_TYPE_HINTS } from '../../../src/utils/motoLessonType';
import { Bone, Button, Cascade, CascadeItem, FormSheet, InfoPair, ListRow, ListSection, SkDetailRows, SkInfoPair } from '../../../src/components/v2';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';
import { longDay } from '../../../src/utils/studentLessons';
import { formatInstructorNames } from '../../../src/utils/coInstructors';

const hm = (iso: string) => {
  const d = new Date(iso);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};
/** «ven 18 dic\n15:00». */
/**
 * Il posto dell'allievo in una guida di gruppo (condiviso fra home e tab
 * Guide). Tavola 90 (13/12/2026): FormSheet v2 ad altezza adattiva (prima
 * `TALL_SHEET` con la X fatta a mano): testata «Guida di gruppo» / giorno,
 * Inizio | Fine, i posti come pallini anonimi (nessun nome degli altri
 * allievi), poi righe di dettaglio; «Ritira iscrizione» in rosso a contorno
 * nel piede, con la conferma nativa.
 */
export default function GroupLessonDetailScreen() {
  const router = useRouter();
  const seed = useSyncExternalStore(groupLessonStudentStore.subscribe, groupLessonStudentStore.get);

  const [lesson, setLesson] = useState<GroupLesson | null>(null);
  const [busy, setBusy] = useState(false);
  const groupLessonId = seed?.groupLessonId ?? null;

  const reload = useCallback(async () => {
    if (!groupLessonId) return;
    try {
      const res = await regloApi.getGroupLesson(groupLessonId);
      setLesson(res ?? null);
    } catch {
      // keep whatever is on screen
    }
  }, [groupLessonId]);

  useEffect(() => {
    reload();
  }, [reload]);

  // Tell the parent when this route is dismissed, then clear the store.
  useEffect(() => {
    return () => {
      groupLessonStudentStore.get()?.onClosed?.();
      groupLessonStudentStore.clear();
    };
  }, []);

  if (!seed || !groupLessonId) {
    return <FormSheet />;
  }

  const ready = !!lesson;
  const filled = lesson?.filledSeats ?? 0;
  const capacity = lesson?.capacity ?? 3;
  // REG-585: se la guida e' condivisa si leggono tutti, non solo il primo.
  const instructorName =
    formatInstructorNames(lesson?.instructorName, lesson?.coInstructors) ?? 'Da assegnare';

  // Moto group: the student never sees the shared lesson vehicle (there is none
  // — it's a fleet). They see THEIR assigned moto + the shared follow car. The
  // self participant is the only one with a non-empty studentId in the
  // student-facing payload (others are anonymised). The specific moto is known
  // only once assigned, so fall back to a friendly "Da assegnare".
  const isMoto = lesson?.kind === 'moto';
  const selfParticipant = lesson?.participants?.find((p) => !!p.studentId) ?? null;
  const motoName = selfParticipant?.vehicleName ?? null;
  const followVehicleName = lesson?.followVehicleName ?? null;

  const vehicleLabel = isMoto ? 'La tua moto' : 'Veicolo';
  // Nessuna moto assegnata (più iscritti che moto) → si alterna con il gruppo.
  const vehicleValue = isMoto ? motoName ?? 'A rotazione con il gruppo' : lesson?.vehicleName ?? null;
  // Show the vehicle row while loading (most lessons have one), always for moto
  // groups, and otherwise only if there's actually a vehicle.
  const showVehicleRow = !ready || isMoto || !!lesson?.vehicleName;
  const showFollowRow = ready && isMoto && !!followVehicleName;

  // Late withdrawal warning (shown only in the confirm dialog): a group-lesson
  // seat is always "da pagare", so a late withdrawal can be charged.
  const isLate =
    !!lesson &&
    seed.cutoffHours > 0 &&
    Date.now() >= new Date(lesson.startsAt).getTime() - seed.cutoffHours * 60 * 60 * 1000;

  const doWithdraw = async () => {
    setBusy(true);
    try {
      const res = await regloApi.withdrawFromGroupLesson(groupLessonId);
      if (res && typeof res === 'object' && 'success' in res && (res as { success: boolean }).success === false) {
        throw new Error((res as { message?: string }).message ?? 'Operazione non riuscita.');
      }
      seed.onChanged?.();
      router.back();
    } catch (e) {
      Alert.alert('Errore', e instanceof Error ? e.message : 'Operazione non riuscita.');
    } finally {
      setBusy(false);
    }
  };

  const confirmWithdraw = () => {
    Alert.alert(
      'Ritirarti dalla guida di gruppo?',
      isLate
        ? `Mancano meno di ${seed.cutoffHours} ${seed.cutoffHours === 1 ? 'ora' : 'ore'} alla guida. Se ti ritiri adesso, la guida potrebbe esserti comunque addebitata.`
        : 'Il tuo posto verrà liberato e offerto agli altri allievi.',
      [
        { text: 'Indietro', style: 'cancel' },
        { text: 'Ritira iscrizione', style: 'destructive', onPress: doWithdraw },
      ],
    );
  };

  // Skeleton col sistema unico (piano 013): riquadro Inizio | Fine e righe alle stesse quote.
  const when = (
    <CascadeItem index={0} style={s.pair} bones={<SkInfoPair />}>
      {lesson ? (
        <InfoPair
          // Il giorno è già nel sottotitolo del foglio: qui solo l'ora.
          left={{ title: 'Inizio', value: hm(lesson.startsAt) }}
          right={{ title: 'Fine', value: lesson.endsAt ? hm(lesson.endsAt) : '—' }}
        />
      ) : null}
    </CascadeItem>
  );

  const seats = (
    <View style={s.dots} accessibilityLabel={`${filled} posti su ${capacity} occupati`}>
      {Array.from({ length: capacity }, (_, i) => (
        <View key={i} style={[s.dot, i < filled ? s.dotOn : s.dotOff]} />
      ))}
    </View>
  );

  return (
    <Cascade pending={!ready}>
    <FormSheet
      testID="group-lesson-sheet"
      title={isMoto ? 'Guida di gruppo moto' : 'Guida di gruppo'}
      subtitle={lesson ? longDay(lesson.startsAt) : ' '}
      busy={busy}
      cta={
        <Button
          variant="danger"
          label="Ritira iscrizione"
          onPress={confirmWithdraw}
          disabled={!ready}
          busy={busy}
          testID="group-withdraw"
        />
      }
    >
      {when}
      <CascadeItem
        index={1}
        bones={
          <View>
            <SkDetailRows n={1} />
            <View style={s.skDots}>
              {Array.from({ length: ready ? capacity : 3 }, (_, i) => <Bone key={i} w={14} h={14} r={7} />)}
            </View>
            <SkDetailRows n={ready ? 1 + (isMoto && lesson?.motoLessonType ? 1 : 0) + (showVehicleRow && vehicleValue ? 1 : 0) + (showFollowRow ? 1 : 0) : 2} />
          </View>
        }
      >
      {ready ? (
          <ListSection detail flush first style={s.rows}>
            <View>
              <ListRow
                icon="people"
                label={`${filled} ${filled === 1 ? 'posto' : 'posti'} su ${capacity} occupati`}
                subtitle="Gli altri allievi non si vedono"
              />
              {seats}
            </View>
            <ListRow icon="person" label={instructorName} subtitle="Istruttore" />
            {isMoto && lesson?.motoLessonType ? (
              <ListRow
                icon="flag"
                label={MOTO_LESSON_TYPE_LABELS[lesson.motoLessonType]}
                subtitle={MOTO_LESSON_TYPE_HINTS[lesson.motoLessonType]}
              />
            ) : null}
            {showVehicleRow && vehicleValue ? <ListRow icon="car" label={vehicleValue} subtitle={vehicleLabel} /> : null}
            {showFollowRow ? <ListRow icon="car" label={followVehicleName!} subtitle="Auto al seguito" /> : null}
          </ListSection>
      ) : null}
      </CascadeItem>
    </FormSheet>
    </Cascade>
  );
}

/** Tavola 90: il riquadro Inizio | Fine bianco col filo, raggio 12. */
const PAIR = { marginTop: ab(10), marginBottom: ab(6) };

const s = StyleSheet.create({
  pair: PAIR,
  rows: { marginTop: 0 },
  // Tavola 90: i pallini sotto la riga, allineati al testo (icona 24 + 16).
  dots: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginLeft: 24 + ab(16), marginTop: -ab(6), marginBottom: ab(10) },
  dot: { width: 14, height: 14, borderRadius: 7 },
  dotOn: { backgroundColor: V2.ink },
  dotOff: { borderWidth: 1.5, borderColor: '#B0B0B0' },
  skDots: { flexDirection: 'row', gap: 6, marginLeft: 24 + ab(16), marginTop: -ab(6), marginBottom: ab(10) },
});
