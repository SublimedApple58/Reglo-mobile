import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { groupLessonStudentStore } from '../../../src/stores/groupLessonStudentStore';
import { regloApi } from '../../../src/services/regloApi';
import type { AutoscuolaAppointmentWithRelations, GroupLesson } from '../../../src/types/regloApi';
import { PersonRow, PlaceRow } from '../../../src/components/studentLesson/V2LessonParts';
import { MOTO_LESSON_TYPE_LABELS, MOTO_LESSON_TYPE_HINTS } from '../../../src/utils/motoLessonType';
import { Bone, Button, Cascade, CascadeItem, FormSheet, InfoPair, ListRow, ListSection, SkDetailRows, SkInfoPair } from '../../../src/components/v2';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';
import { longDay } from '../../../src/utils/studentLessons';
import { formatInstructorNames } from '../../../src/utils/coInstructors';

const hm = (iso: string) => {
  const d = new Date(iso);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const dayDiff = (iso: string) => {
  const a = new Date(iso);
  a.setHours(0, 0, 0, 0);
  const b = new Date();
  b.setHours(0, 0, 0, 0);
  return Math.round((a.getTime() - b.getTime()) / 86400000);
};
/** «Oggi», «Domani», «Tra 3 giorni» (come il foglio della guida singola). */
const whenWords = (iso: string) => {
  const diff = dayDiff(iso);
  if (diff <= 0) return 'Oggi';
  if (diff === 1) return 'Domani';
  return `Tra ${diff} giorni`;
};
/** «oggi alle 14:30», «domani alle 9:00», «mercoledì alle 14:30». */
const atWords = (d: Date) => {
  const diff = dayDiff(d.toISOString());
  const day = diff <= 0 ? 'oggi' : diff === 1 ? 'domani' : d.toLocaleDateString('it-IT', { weekday: 'long' });
  return `${day} alle ${hm(d.toISOString())}`;
};

/**
 * Il posto dell'allievo in una guida di gruppo (condiviso fra home e tab
 * Guide). Piano 016 fase 3 (17/12/2026): GEMELLO del foglio della guida
 * singola (`lesson-detail`): titolo = il giorno, sotto «Guida di gruppo ·
 * Domani»; Inizio | Fine; l'istruttore col volto e il telefono (`PersonRow`);
 * i posti come pallini anonimi (nessun nome degli altri allievi: i vuoti si
 * vedono, la pila `GroupDots` no); mezzo, tipo moto, luogo di ritrovo; la riga
 * sulla penale come la singola. «Ritira iscrizione» in rosso a contorno nel
 * piede SOLO prima dell'inizio (B2: dopo il server rifiuta, quindi non si
 * propone), con la conferma nativa. I dati del posto (`seed.seat`) arrivano
 * subito; solo posti e mezzo aspettano il dettaglio di gruppo.
 */
export default function GroupLessonDetailScreen() {
  const router = useRouter();
  const seed = useSyncExternalStore(groupLessonStudentStore.subscribe, groupLessonStudentStore.get);

  const [lesson, setLesson] = useState<GroupLesson | null>(null);
  const [busy, setBusy] = useState(false);
  const groupLessonId = seed?.groupLessonId ?? null;
  const seat = seed?.seat ?? null;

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
  const startsAt = seat?.startsAt ?? lesson?.startsAt ?? null;
  const endsAt = seat?.endsAt ?? lesson?.endsAt ?? null;
  const filled = lesson?.filledSeats ?? 0;
  const capacity = lesson?.capacity ?? 3;
  const started = !!startsAt && new Date(startsAt).getTime() <= Date.now();

  // Moto group: the student never sees the shared lesson vehicle (there is none
  // — it's a fleet). They see THEIR assigned moto + the shared follow car. The
  // self participant is the only one with a non-empty studentId in the
  // student-facing payload (others are anonymised). The specific moto is known
  // only once assigned, so fall back to a friendly "Da assegnare".
  const isMoto = (lesson?.kind ?? (seat?.type === 'moto' ? 'moto' : null)) === 'moto';
  const selfParticipant = lesson?.participants?.find((p) => !!p.studentId) ?? null;
  const motoName = selfParticipant?.vehicleName ?? null;
  const followVehicleName = lesson?.followVehicleName ?? null;

  const vehicleLabel = isMoto ? 'La tua moto' : "L'auto della guida";
  // Nessuna moto assegnata (più iscritti che moto) → si alterna con il gruppo.
  const vehicleValue = isMoto ? motoName ?? 'A rotazione con il gruppo' : lesson?.vehicleName ?? null;
  const showFollowRow = isMoto && !!followVehicleName;

  // L'istruttore: dal posto (volto e telefono); i colleghi che la portano insieme sotto il nome (REG-585).
  const instructor = seat?.instructor ?? (lesson?.instructorName ? { id: lesson.instructorId ?? '', name: lesson.instructorName } : null);
  const colleagues = (lesson?.coInstructors ?? []).map((c) => c.name).filter(Boolean);
  const who = colleagues.length
    ? `Con ${formatInstructorNames(colleagues[0], colleagues.slice(1).map((name) => ({ id: '', name })))}`
    : 'Il tuo istruttore';

  // La soglia della penale: quella salvata sul posto (la stessa del server), sennò le ore dell'autoscuola.
  const cutoff = seat?.penaltyCutoffAt
    ? new Date(seat.penaltyCutoffAt)
    : startsAt && seed.cutoffHours > 0
      ? new Date(new Date(startsAt).getTime() - seed.cutoffHours * 3600000)
      : null;
  const isLate = !!cutoff && Date.now() >= cutoff.getTime();
  const cancelNote =
    !started && cutoff && Number.isFinite(cutoff.getTime())
      ? isLate
        ? 'Se ti ritiri adesso, potrebbe esserti addebitata lo stesso.'
        : `Puoi ritirarti senza penale fino a ${atWords(cutoff)}.`
      : null;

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
        ? 'Se ti ritiri adesso, la guida potrebbe esserti comunque addebitata.'
        : 'Il tuo posto verrà liberato e offerto agli altri allievi.',
      [
        { text: 'Indietro', style: 'cancel' },
        { text: 'Ritira iscrizione', style: 'destructive', onPress: doWithdraw },
      ],
    );
  };

  const kindWord = isMoto ? 'Guida di gruppo moto' : 'Guida di gruppo';
  const subtitle = startsAt ? `${kindWord} · ${started ? 'In corso' : whenWords(startsAt)}` : ' ';

  const seats = (
    <View style={s.dots} accessibilityLabel={`${filled} posti su ${capacity} occupati`}>
      {Array.from({ length: capacity }, (_, i) => (
        <View key={i} style={[s.dot, i < filled ? s.dotOn : s.dotOff]} />
      ))}
    </View>
  );

  const groupRows = (
    <CascadeItem
      index={1}
      bones={
        <View>
          <SkDetailRows n={1} />
          <View style={s.skDots}>
            {Array.from({ length: ready ? capacity : 3 }, (_, i) => <Bone key={i} w={14} h={14} r={7} />)}
          </View>
          <SkDetailRows n={ready ? (isMoto && lesson?.motoLessonType ? 1 : 0) + (vehicleValue ? 1 : 0) + (showFollowRow ? 1 : 0) : 1} />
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
          {isMoto && lesson?.motoLessonType ? (
            <ListRow
              icon="flag"
              label={MOTO_LESSON_TYPE_LABELS[lesson.motoLessonType]}
              subtitle={MOTO_LESSON_TYPE_HINTS[lesson.motoLessonType]}
            />
          ) : null}
          {vehicleValue ? <ListRow icon="car" label={vehicleValue} subtitle={vehicleLabel} /> : null}
          {showFollowRow ? <ListRow icon="car" label={followVehicleName!} subtitle="Auto al seguito" /> : null}
        </ListSection>
      ) : null}
    </CascadeItem>
  );

  return (
    <Cascade pending={!ready}>
      <FormSheet
        testID="group-lesson-sheet"
        title={startsAt ? longDay(startsAt) : kindWord}
        subtitle={subtitle}
        busy={busy}
        cta={
          started ? undefined : (
            <Button
              variant="danger"
              label="Ritira iscrizione"
              onPress={confirmWithdraw}
              disabled={!ready}
              busy={busy}
              testID="group-withdraw"
            />
          )
        }
      >
        {startsAt ? (
          <InfoPair
            style={s.pair}
            // Il giorno è già nel titolo del foglio: qui solo l'ora.
            left={{ title: 'Inizio', value: hm(startsAt) }}
            right={{ title: 'Fine', value: endsAt ? hm(endsAt) : '—' }}
          />
        ) : (
          <CascadeItem index={0} style={s.pair} bones={<SkInfoPair />} />
        )}
        {instructor ? <PersonRow person={instructor as AutoscuolaAppointmentWithRelations['instructor']} subtitle={who} /> : null}
        {groupRows}
        {seat ? (
          <ListSection detail flush first style={s.rows}>
            <PlaceRow location={seat.location} />
          </ListSection>
        ) : null}
        {cancelNote ? <Text style={s.note}>{cancelNote}</Text> : null}
      </FormSheet>
    </Cascade>
  );
}

/** Tavola 90: il riquadro Inizio | Fine bianco col filo, raggio 12. */
const PAIR = { marginTop: ab(10), marginBottom: ab(6) };

const s = StyleSheet.create({
  pair: PAIR,
  rows: { marginTop: 0 },
  note: { ...V2_TYPE.meta, lineHeight: ab(20), marginTop: ab(4), marginBottom: ab(6) },
  // Tavola 90: i pallini sotto la riga, allineati al testo (icona 24 + 16).
  dots: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginLeft: 24 + ab(16), marginTop: -ab(6), marginBottom: ab(10) },
  dot: { width: 14, height: 14, borderRadius: 7 },
  dotOn: { backgroundColor: V2.ink },
  dotOff: { borderWidth: 1.5, borderColor: '#B0B0B0' },
  skDots: { flexDirection: 'row', gap: 6, marginLeft: 24 + ab(16), marginTop: -ab(6), marginBottom: ab(10) },
});
