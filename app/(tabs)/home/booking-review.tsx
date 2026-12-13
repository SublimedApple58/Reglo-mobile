import React, { useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import { bookingFlowStore } from '../../../src/stores/bookingFlowStore';
import { Button, FormSheet, InfoPair, ListRow, ListSection } from '../../../src/components/v2';
import { atWords, hm } from '../../../src/components/LessonReview';
import { durationWords } from '../../../src/utils/studentLessons';
import { ab } from '../../../src/theme/v2';

const WEEK_SHORT = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
const MONTH_SHORT = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
/** «gio 18 dic» */
const shortDay = (d: Date) => `${WEEK_SHORT[d.getDay()]} ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;

const TYPE_LABELS: Record<string, string> = {
  manovre: 'Manovre',
  urbano: 'Urbano',
  extraurbano: 'Extraurbano',
  notturna: 'Notturna',
  autostrada: 'Autostrada',
  parcheggio: 'Parcheggio',
};

/**
 * v2 (13/12/2026, piano 001, anteprima `prenota/50`): titolo «Conferma la
 * guida» al centro, il riquadro Inizio | Fine della guida aperta (`InfoPair`),
 * poi righe di dettaglio con l'icona a linea (Guida · Istruttore · Punto di
 * ritrovo · Annullamento), niente icone 3D né orario gigante; CTA lime nella
 * barra fissa in fondo, tre puntini in attesa.
 *
 * REG-790 — riepilogo della guida scelta, PRIMA di prenotarla (flusso Airbnb,
 * Tiziano 25/11/2026). Si apre da «Orari» con l'orario scelto; «Conferma
 * prenotazione» chiama `onConfirmBooking` dello store (niente optimistic
 * update): al successo il quadratino STOP → OK e si chiude tutta la pila. Se il
 * server dice di no: l'Avviso sopra il foglio se si può riprovare, il Foglio
 * di notizia (a pila chiusa) se il flusso finisce lì (design-system §5.7).
 *
 * Istruttore e auto li sceglie il server alla conferma: qui l'istruttore c'è
 * solo se l'allievo l'ha scelto o è assegnato a lui; l'auto non si mostra.
 */
export default function BookingReviewScreen() {
  const st = useSyncExternalStore(bookingFlowStore.subscribe, bookingFlowStore.get);
  const slot = st?.selectedSlot;
  if (!st || !slot) return <View style={{ height: 1, backgroundColor: '#FFFFFF' }} />;

  const types = st.canSelectLessonType ? st.selectedLessonTypes.map((t) => TYPE_LABELS[t]).filter(Boolean) : [];

  const chosen = st.selectedInstructorId ? st.instructors.find((i) => i.id === st.selectedInstructorId)?.name ?? null : null;
  const instructorName = chosen ?? (st.isLockedToInstructor ? st.assignedInstructorName : null);

  // La riga Istruttore segue l'impostazione dell'autoscuola, come in «Prenota
  // una guida»: c'è se l'allievo ha l'istruttore assegnato o se può sceglierlo
  // (`instructorPreferenceEnabled` → `canSelectInstructor`); altrimenti no.
  const showInstructor = (st.isLockedToInstructor && !!st.assignedInstructorName) || st.canSelectInstructor;
  const start = new Date(slot.startsAt);
  const end = new Date(slot.endsAt);
  const hours = st.penaltyCutoffHours ?? null;
  const cutoff = hours ? new Date(start.getTime() - hours * 3_600_000) : null;
  // La regola dell'annullamento è una riga vera, non più testo piccolo.
  const cancel: { label: string; sub: string } | null = !st.studentCancellationEnabled
    ? { label: 'Annullamento', sub: "Per annullarla contatta l'autoscuola" }
    : cutoff
      ? cutoff.getTime() > Date.now()
        ? { label: 'Annullamento gratuito', sub: `Dall'app fino a ${atWords(cutoff)}` }
        : { label: 'Annullamento', sub: `Mancano meno di ${hours} ore: se la annulli, potrebbe esserti addebitata` }
      : null;

  const busy = st.loading;
  return (
    <FormSheet
      testID="booking-review-sheet"
      title="Conferma la guida"
      busy={busy}
      cta={
        // Lime: CTA principale della barra fissa in fondo che compie l'azione
        // chiave (prenota), criterio Airbnb del design system §1.1.1.
        <Button
          label="Conferma prenotazione"
          variant="brand"
          onPress={() => {
            if (busy) return;
            st.onConfirmBooking();
          }}
          busy={busy}
          testID="booking-review-confirm"
        />
      }
    >
      <InfoPair
        left={{ title: 'Inizio', value: `${shortDay(start)}\n${hm(start)}` }}
        right={{ title: 'Fine', value: `${shortDay(end)}\n${hm(end)}` }}
        testID="booking-review-pair"
      />
      <ListSection detail flush style={s.rows}>
        <ListRow key="type" icon="sliders" label={types[0] ?? 'Guida'} subtitle={durationWords(st.durationMinutes)} />
        {showInstructor ? (
          <ListRow
            key="instr"
            icon="person"
            label="Istruttore"
            subtitle={instructorName ?? 'Il primo libero, lo vedi appena confermi'}
            testID="booking-review-instructor"
          />
        ) : null}
        {slot.locationName ? (
          <ListRow key="loc" icon="pin" label="Punto di ritrovo" subtitle={slot.locationName} />
        ) : null}
        {cancel ? <ListRow key="cancel" icon="shield" label={cancel.label} subtitle={cancel.sub} testID="booking-review-cancel" /> : null}
      </ListSection>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  rows: { marginTop: ab(16) },
});
