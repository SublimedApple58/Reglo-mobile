import React, { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, FormSheet, InfoPair, ListRow, ListSection } from '../../../src/components/v2';
import { PersonRow } from '../../../src/components/studentLesson/V2LessonParts';
import { closeAndCelebrate } from '../../../src/components/BookingSuccessOverlay';
import { useSession } from '../../../src/context/SessionContext';
import { useBookingOptions } from '../../../src/hooks/queries/useBookingOptions';
import { swapDetailStore } from '../../../src/stores/swapDetailStore';
import { showNotice } from '../../../src/feedback/notice';
import { ab } from '../../../src/theme/v2';
import { formatDrivingTime } from '../../../src/utils/date';
import { firstName } from '../../../src/components/studentLesson/LessonSheetParts';
import { durationWords, lessonMinutes, lessonTypeWord, longDay } from '../../../src/utils/studentLessons';
import type { AutoscuolaAppointmentWithRelations, MobileBookingOptions } from '../../../src/types/regloApi';

const hm = (iso: string) => {
  const d = new Date(iso);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/**
 * Quanto costa prenderla e quanto resta, solo se l'autoscuola usa i crediti:
 * «Usa 1 guida · Te ne restano 4» (a guide) o «Usa 1 h · Te ne restano 3 h» (a
 * tempo, REG-840). Se non bastano lo dice e basta: il server rifiuta e si apre
 * il foglio dei crediti.
 */
const creditWords = (credits: MobileBookingOptions['lessonCredits'], minutes: number | null) => {
  if (!credits?.required) return null;
  if (credits.unit === 'minutes') {
    const cost = minutes ?? 60;
    const left = credits.available - cost;
    return {
      label: `Usa ${formatDrivingTime(cost)}`,
      sub: left >= 0 ? (left ? `Te ne restano ${formatDrivingTime(left)}` : 'Non te ne restano altri') : `Ne hai ${credits.availableLabel}`,
    };
  }
  const left = credits.available - 1;
  return {
    label: 'Usa 1 guida',
    sub: left >= 0 ? (left ? `Te ne ${left === 1 ? 'resta 1' : `restano ${left}`}` : 'Non te ne restano altre') : `Ne hai ${credits.availableLabel}`,
  };
};

/**
 * Foglio «Prendi la guida» (piano 008, tavola 5 approvata da Tiziano il
 * 15/12/2026: fonte 1:1). Gemello del foglio della guida in programma: in testa
 * il giorno e «Lasciata da Giulia», il riquadro Inizio | Fine, l'istruttore,
 * l'auto, il luogo e, se l'autoscuola usa i crediti, quanto costa; CTA nera
 * «Prendi la guida» nel piede (tre puntini mentre il server risponde).
 * Al successo il foglio si chiude con «È tua»; se l'ha presa prima un altro o il
 * server dice di no, l'avviso compare sopra il foglio e si può riprovare;
 * crediti insufficienti → il foglio si chiude e si apre `credits-needed`.
 * Si apre dalla tab Passaguida (card, riga) e dalle notifiche `swap_offer`.
 */
export default function SwapDetailScreen() {
  const router = useRouter();
  const { user } = useSession();
  // Il seed vale per tutta la vita del foglio.
  const [data] = useState(() => swapDetailStore.get());
  const [busy, setBusy] = useState(false);
  const credits = useBookingOptions(user?.id ?? null).data?.lessonCredits;

  useEffect(() => () => swapDetailStore.clear(), []);

  if (!data) return <FormSheet />;

  const { offer, onAccept } = data;
  const a = offer.appointment;
  const minutes = lessonMinutes(a);
  const typeWord = lessonTypeWord({ type: a.type } as AutoscuolaAppointmentWithRelations);
  const length = durationWords(minutes);
  const who = ['Il tuo istruttore', length ? `${typeWord.toLowerCase()} di ${length}` : null].filter(Boolean).join(' · ');
  const cost = creditWords(credits, minutes);

  const take = async () => {
    if (busy || !onAccept) return;
    setBusy(true);
    const res = await onAccept(offer.id);
    if (res.status === 'taken') {
      void closeAndCelebrate(() => router.back(), 'È tua');
      return;
    }
    setBusy(false);
    if (res.status === 'error') {
      // Si può riprovare (o scegliere un'altra guida): avviso sopra il foglio.
      showNotice(res.message, 'danger');
      return;
    }
    router.back();
    setTimeout(res.after, 350);
  };

  return (
    <FormSheet
      testID="swap-detail-sheet"
      title={longDay(a.startsAt)}
      subtitle={`Lasciata da ${firstName(offer.requestingStudentName) || 'un compagno'}`}
      busy={busy}
      cta={<Button label="Prendi la guida" onPress={take} busy={busy} testID="swap-detail-take" />}
    >
      <InfoPair style={s.pair} left={{ title: 'Inizio', value: hm(a.startsAt) }} right={{ title: 'Fine', value: a.endsAt ? hm(a.endsAt) : '—' }} />
      <PersonRow person={a.instructorName ? ({ id: '', name: a.instructorName } as AutoscuolaAppointmentWithRelations['instructor']) : null} subtitle={who} />
      <ListSection detail flush first style={s.rows}>
        {a.vehicleName ? <ListRow icon="car" label={a.vehicleName} subtitle="L'auto della guida" /> : null}
        {/* Il server manda solo il nome del luogo (niente indirizzo né coordinate): la riga non apre Mappe. */}
        <ListRow icon="pin" label={a.locationName || "Sede dell'autoscuola"} subtitle="Punto di ritrovo" />
        {cost ? <ListRow icon="card" label={cost.label} subtitle={cost.sub} testID="swap-detail-credits" /> : null}
      </ListSection>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  pair: { marginTop: ab(10), marginBottom: ab(6) },
  rows: { marginTop: 0 },
});
