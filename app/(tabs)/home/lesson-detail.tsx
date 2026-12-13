import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter, useSegments } from 'expo-router';
import { lessonDetailStore } from '../../../src/stores/lessonDetailStore';
import { MOTO_LESSON_TYPE_HINTS, MOTO_LESSON_TYPE_LABELS } from '../../../src/utils/motoLessonType';
import { Button, FormSheet, InfoPair, ListRow, ListSection } from '../../../src/components/v2';
import { PersonRow, PlaceRow } from '../../../src/components/studentLesson/V2LessonParts';
import { DoneLessonSheetView } from '../../../src/screens/StudentDoneLessonSheet';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';
import { durationWords, lessonMinutes, lessonTypeWord, longDay } from '../../../src/utils/studentLessons';

const hm = (d: Date) => `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;

const dayDiff = (d: Date) => {
  const a = new Date(d);
  a.setHours(0, 0, 0, 0);
  const b = new Date();
  b.setHours(0, 0, 0, 0);
  return Math.round((a.getTime() - b.getTime()) / 86400000);
};

/** «Oggi», «Domani», «Tra 3 giorni». */
const whenWords = (iso: string) => {
  const diff = dayDiff(new Date(iso));
  if (diff <= 0) return 'Oggi';
  if (diff === 1) return 'Domani';
  return `Tra ${diff} giorni`;
};

/** «oggi alle 14:30», «domani alle 9:00», «mercoledì alle 14:30». */
const atWords = (d: Date) => {
  const diff = dayDiff(d);
  const day = diff <= 0 ? 'oggi' : diff === 1 ? 'domani' : d.toLocaleDateString('it-IT', { weekday: 'long' });
  return `${day} alle ${hm(d)}`;
};

/**
 * REG-789 — foglio della guida in programma dell'allievo, direzione B
 * «protagonista» (Tiziano, 25/11/2026; anteprima B1): l'ORA grande, il luogo
 * con la mappa del ritrovo in una card, istruttore e auto a righe, «Cerca
 * sostituto» come CTA e «Annulla guida» come testo. Niente pillola di stato.
 * Una guida già passata (aperta dalle note) usa il foglio delle guide fatte.
 */
export default function LessonDetailScreen() {
  // REG-786: il foglio vive anche nello stack della tab Guide: la mappa si apre lì.
  const segments = useSegments() as string[];
  const stack = segments[1] === 'guide' ? 'guide' : 'home';
  const live = useSyncExternalStore(lessonDetailStore.subscribe, lessonDetailStore.get);
  // Il seed vale per tutta la vita del foglio.
  const [data] = useState(() => live);

  useEffect(() => {
    return () => { lessonDetailStore.clear(); };
  }, []);

  if (!data) return <FormSheet />;

  const { lesson } = data;
  const isFuture = new Date(lesson.startsAt).getTime() > Date.now();
  if (!isFuture) {
    return <DoneLessonSheetView data={{ lesson, manualMode: false, roadVisible: true }} stack={stack} />;
  }
  return <UpcomingLessonSheet data={data} />;
}

function UpcomingLessonSheet({ data }: { data: NonNullable<ReturnType<typeof lessonDetailStore.get>> }) {
  const router = useRouter();
  const { lesson, canSwap, canCancel, vehiclesEnabled, activeSwapOfferId, onSwap, onCancel, onRevokeSwap } = data;
  const hasActiveSwap = !!activeSwapOfferId;
  const start = new Date(lesson.startsAt);
  const end = lesson.endsAt ? new Date(lesson.endsAt) : null;
  const minutes = lessonMinutes(lesson);
  const typeWord = lessonTypeWord(lesson);
  const length = durationWords(minutes);
  const who = ['Il tuo istruttore', typeWord && length ? `${typeWord.toLowerCase()} di ${length}` : length].filter(Boolean).join(' · ');

  // Le azioni chiudono prima il foglio: l'alert/il toast compaiono sulla schermata sotto.
  const after = (fn: () => void) => {
    router.back();
    setTimeout(fn, 350);
  };

  // Annullo: la soglia vera è quella salvata sulla guida (`penaltyCutoffAt`,
  // la stessa che usa il server). Senza (autoscuola senza pagamenti/crediti)
  // non si dice niente.
  const cutoff = lesson.penaltyCutoffAt ? new Date(lesson.penaltyCutoffAt) : null;
  const cancelNote =
    canCancel && cutoff && Number.isFinite(cutoff.getTime())
      ? cutoff.getTime() > Date.now()
        ? `Puoi annullarla senza penale fino a ${atWords(cutoff)}.`
        : 'Se la annulli adesso, potrebbe esserti addebitata lo stesso.'
      : null;
  // Scambio: l'offerta resta aperta fino a un'ora prima della guida, poi la guida resta tua.
  const swapNote = hasActiveSwap
    ? `Hai chiesto un sostituto. Se nessun compagno la prende entro ${atWords(new Date(start.getTime() - 3600000))}, resta tua.`
    : null;

  const showCta = hasActiveSwap || canSwap || canCancel;

  return (
    <FormSheet
      testID="lesson-detail-sheet"
      title={longDay(lesson.startsAt)}
      subtitle={whenWords(lesson.startsAt)}
      cta={
        showCta ? (
          <View style={s.ctas}>
            {hasActiveSwap ? (
              <Button
                variant="secondary"
                label="Revoca richiesta"
                onPress={() => after(() => onRevokeSwap?.(activeSwapOfferId!))}
                testID="lesson-revoke-swap"
              />
            ) : canSwap ? (
              <Button label="Cerca sostituto" onPress={() => after(() => onSwap(lesson.id))} testID="lesson-swap" />
            ) : null}
            {canCancel ? (
              <Button variant="danger" label="Annulla guida" onPress={() => after(() => onCancel(lesson.id))} testID="lesson-cancel" />
            ) : null}
          </View>
        ) : undefined
      }
    >
      {/* Tavola 90: l'orario nel riquadro Inizio | Fine (come «La guida è tua»). */}
      <InfoPair
        style={s.pair}
        left={{ title: 'Inizio', value: `${shortDay(start)}\n${hm(start)}` }}
        right={{ title: 'Fine', value: end ? `${shortDay(end)}\n${hm(end)}` : '—' }}
      />
      {swapNote ? <Text style={s.swapNote}>{swapNote}</Text> : null}

      <PersonRow person={lesson.instructor} subtitle={who} />
      <ListSection detail flush first style={s.rows}>
        {vehiclesEnabled && lesson.vehicle ? (
          <ListRow icon="car" label={lesson.vehicle.name ?? 'Da assegnare'} subtitle="L'auto della guida" />
        ) : null}
        {lesson.motoLessonType ? (
          <ListRow
            icon="flag"
            label={MOTO_LESSON_TYPE_LABELS[lesson.motoLessonType]}
            subtitle={MOTO_LESSON_TYPE_HINTS[lesson.motoLessonType]}
          />
        ) : null}
        <PlaceRow location={lesson.location} />
      </ListSection>

      {cancelNote ? <Text style={s.note}>{cancelNote}</Text> : null}
    </FormSheet>
  );
}

const WEEK_SHORT = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
const MONTH_SHORT = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
/** «ven 18 dic». */
const shortDay = (d: Date) => `${WEEK_SHORT[d.getDay()]} ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;

const s = StyleSheet.create({
  pair: { marginTop: ab(10), marginBottom: ab(6), backgroundColor: V2.bg, borderWidth: 1, borderColor: V2.lineStrong, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14 },
  swapNote: { ...V2_TYPE.body, marginTop: ab(6) },
  rows: { marginTop: 0 },
  note: { ...V2_TYPE.meta, lineHeight: ab(20), marginTop: ab(4), marginBottom: ab(6) },
  ctas: { gap: ab(8) },
});
