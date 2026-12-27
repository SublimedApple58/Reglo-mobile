import { Platform } from 'react-native';
import { Stack } from 'expo-router';
import { useTabStackOptions } from '../../../src/components/tabBarSpace';
import { TabSceneInsets } from '../../../src/components/TabSceneInsets';
import { sheetScreenListeners } from '../../../src/utils/sheetHaptics';
import { TALL_SHEET, HUG_SHEET, PAGE_SHEET, SCROLL_SHEET, FORM_SHEET } from '../../../src/utils/sheetPresentation';

// REG-800: su iOS (barra nativa) le pagine a schermo pieno si tengono lo spazio della barra.
// Fondo della tab bianco come le pagine v2: lo spazio della barra (paddingBottom) non fa una fascia.
const STACK_OPTIONS = { headerShown: false, contentStyle: { backgroundColor: '#FFFFFF' } };


/**
 * Un link diretto a un foglio dello stack (es. `notes/<id>`, una notifica)
 * deve aprirlo SOPRA la lista: senza la radice sotto, il form sheet diventa la
 * prima schermata e si apre a tutto schermo, con la X sotto la status bar
 * (Tiziano 12/12/2026).
 */
export const unstable_settings = { initialRouteName: 'index' };
/** Visore dei documenti: iOS push con lo zoom nativo dalla miniatura (piano 004), Android dissolvenza. */
const DOC_VIEWER = Platform.OS === 'ios'
  ? { headerShown: false, gestureEnabled: false, contentStyle: { backgroundColor: '#000000' } }
  : { presentation: 'transparentModal' as const, animation: 'fade' as const, animationDuration: 200, headerShown: false };

export default function HomeLayout() {
  const stackOptions = useTabStackOptions('home', STACK_OPTIONS);
  return (
    <TabSceneInsets>
      <Stack screenListeners={sheetScreenListeners} screenOptions={stackOptions}>
        <Stack.Screen name="index" />
        {/* REG-639 fluidità: Disponibilità e Notifiche dall'orologio e dalla
            campanella dell'Agenda = schermate push (swipe indietro nativo). */}
        <Stack.Screen name="availability" />
        <Stack.Screen name="notifications" />
        {/* REG-862/877: «Il tuo fascicolo» e i link diretti alle voci (schermate push). */}
        <Stack.Screen name="fascicolo/index" />
        <Stack.Screen name="fascicolo/[voce]" />
        {/* Piano 009: «La tua foto» di «Foto e firma» = il passo della foto a tutto schermo. */}
        <Stack.Screen name="fascicolo-foto" options={{ presentation: 'fullScreenModal', headerShown: false }} />
        {/* REG-966: il profilo dell'allievo in attesa (dal volto della home) e il suo «Modifica profilo». */}
        <Stack.Screen name="profilo" />
        <Stack.Screen name="about" options={FORM_SHEET} />
        <Stack.Screen name="profile-edit" options={FORM_SHEET} />
        <Stack.Screen name="profilo-dati" />
        <Stack.Screen name="profilo-documenti" />
        <Stack.Screen name="fascicolo-firma" options={{ presentation: 'fullScreenModal', headerShown: false }} />
        {/* 26/12/2026: «Rifai la firma» e i documenti in più aperti dalla home, col motivo della segreteria. */}
        <Stack.Screen name="fascicolo-firma-passo" options={{ presentation: 'fullScreenModal', headerShown: false }} />
        <Stack.Screen name="fascicolo-altro" options={{ presentation: 'fullScreenModal', headerShown: false }} />
        {/* Piano 018: da 2 richieste in su, i soli passi chiesti in fila con la linea (Tiziano 26/12/2026). */}
        <Stack.Screen name="fascicolo-richieste" options={{ presentation: 'fullScreenModal', headerShown: false, gestureEnabled: false }} />
        {/* REG-853…860: i passi del fascicolo (a tutto schermo, X per uscire) e i loro fogli. */}
        <Stack.Screen name="fascicolo-tessera" options={{ presentation: 'fullScreenModal', headerShown: false }} />
        <Stack.Screen name="fascicolo-luogo" options={FORM_SHEET} />
        <Stack.Screen name="fascicolo-documento" options={{ presentation: 'fullScreenModal', headerShown: false }} />
        <Stack.Screen name="fascicolo-permesso" options={{ presentation: 'fullScreenModal', headerShown: false }} />
        <Stack.Screen name="fascicolo-residenza" options={{ presentation: 'fullScreenModal', headerShown: false }} />
        <Stack.Screen name="fascicolo-foto-firma" options={{ presentation: 'fullScreenModal', headerShown: false }} />
        <Stack.Screen name="fascicolo-certificato" options={{ presentation: 'fullScreenModal', headerShown: false }} />
        <Stack.Screen name="fascicolo-genitore" options={{ presentation: 'fullScreenModal', headerShown: false }} />
        {/* REG-858: contratto e privacy (casella di conferma) e il foglio col testo. */}
        <Stack.Screen name="fascicolo-contratto" options={{ presentation: 'fullScreenModal', headerShown: false }} />
        <Stack.Screen name="fascicolo-contratto-testo" options={FORM_SHEET} />
        {/* m13: il momento finale, a dissolvenza (niente entrata dal basso). */}
        {/* REG-966: visore a tutto schermo dei documenti del profilo (fondo nero, in dissolvenza). */}
        <Stack.Screen name="documento-visore" options={DOC_VIEWER} />
        <Stack.Screen name="fascicolo-fatto" options={{ presentation: 'transparentModal', animation: 'fade', animationDuration: 250, headerShown: false }} />
        <Stack.Screen name="availability-exception" options={FORM_SHEET} />
        <Stack.Screen name="publish-day" options={FORM_SHEET} />
        <Stack.Screen name="credits-needed" options={FORM_SHEET} />
        <Stack.Screen name="news" options={FORM_SHEET} />
        <Stack.Screen name="add-action" options={FORM_SHEET} />
        <Stack.Screen name="select-date" options={FORM_SHEET} />
        {/* REG-671: dall'agenda (fantasma → tipo): «Con chi guidi?» → riepilogo; blocco/teoria. */}
        <Stack.Screen name="quick-student" options={FORM_SHEET} />
        <Stack.Screen name="quick-guide" options={FORM_SHEET} />
        <Stack.Screen name="quick-block" options={FORM_SHEET} />
        {/* Barra del blocco fantasma «Guida ⌄» → «Cosa vuoi creare?» (05/11/2026). */}
        <Stack.Screen name="create-kind" options={FORM_SHEET} />
        {/* Lista della fascia «+N» (settimana e giorno della scuola). */}
        <Stack.Screen name="agenda-slot" options={FORM_SHEET} />
        <Stack.Screen name="exam-manage" options={FORM_SHEET} />
        <Stack.Screen name="exam-students" options={FORM_SHEET} />
        <Stack.Screen name="manage-group-lesson" options={FORM_SHEET} />
        <Stack.Screen name="group-lesson-detail" options={FORM_SHEET} />
        <Stack.Screen name="group-invite" options={FORM_SHEET} />
        <Stack.Screen name="manage-group-lesson-participants" options={FORM_SHEET} />
        {/* Piano 020: il foglio di un ragazzo della guida di gruppo, sopra il roster. */}
        <Stack.Screen name="group-seat" options={FORM_SHEET} />
        {/* REG-639: dettaglio allievo = form sheet alto quanto il contenuto (Tiziano 28/10). */}
        <Stack.Screen name="student-detail" options={FORM_SHEET} />
        <Stack.Screen name="new-booking" options={FORM_SHEET} />
        <Stack.Screen name="block-slot" options={FORM_SHEET} />
        <Stack.Screen name="theory-lesson" options={FORM_SHEET} />
        <Stack.Screen name="theory-attendance" options={FORM_SHEET} />
        <Stack.Screen name="sick-leave" options={FORM_SHEET} />
        <Stack.Screen name="select-date-range" options={FORM_SHEET} />
        <Stack.Screen name="create-exam" options={FORM_SHEET} />
        <Stack.Screen name="create-group-lesson" options={FORM_SHEET} />
        <Stack.Screen name="select-student" options={FORM_SHEET} />
        <Stack.Screen name="select-exam-students" options={FORM_SHEET} />
        {/* REG-640: esaminatori e note dell'esame. */}
        <Stack.Screen name="exam-examiners" options={FORM_SHEET} />
        <Stack.Screen name="exam-notes" options={FORM_SHEET} />
        <Stack.Screen name="out-of-availability" options={FORM_SHEET} />
        {/* Piano titolare/001 fase 7: guide annullate da sostituire e nota del giorno (titolare). */}
        <Stack.Screen name="cancelled-lessons" options={FORM_SHEET} />
        <Stack.Screen name="day-note" options={FORM_SHEET} />
        {/* Piano 023 L: «Guida da decidere», sopra l'elenco. */}
        <Stack.Screen name="out-of-availability-decide" options={FORM_SHEET} />
        <Stack.Screen name="select-options" options={FORM_SHEET} />
        <Stack.Screen name="student-locations" options={FORM_SHEET} />
        {/* Impostazioni allievo: lista corta e statica → hug del contenuto. */}
        <Stack.Screen name="student-settings" options={FORM_SHEET} />
        <Stack.Screen name="student-credits" options={FORM_SHEET} />
        <Stack.Screen name="student-phone" options={FORM_SHEET} />
        {/* Pagamenti guide (REG-450): registro a lunghezza libera (lo storico di un
            allievo arriva a decine di guide) → page sheet con scroll nativo. */}
        {/* REG-802: disponibilità dell'allievo, sola lettura per lo staff. */}
        <Stack.Screen name="student-availability" options={FORM_SHEET} />
        <Stack.Screen name="lesson-history" options={FORM_SHEET} />
        <Stack.Screen name="theory-lessons" options={FORM_SHEET} />
        <Stack.Screen name="student-pagellino" options={FORM_SHEET} />
        {/* REG-637: storico corto e già pronto dal seed → hug nativo, niente scroll. */}
        <Stack.Screen name="select-options-long" options={FORM_SHEET} />
        <Stack.Screen name="follow-car-conflict" options={FORM_SHEET} />
        <Stack.Screen name="follow-car-conflict-long" options={FORM_SHEET} />
        <Stack.Screen name="time-picker" options={FORM_SHEET} />
        <Stack.Screen name="manage-lesson-details" options={FORM_SHEET} />
        <Stack.Screen name="lesson-pagellino" options={FORM_SHEET} />
        <Stack.Screen name="lesson-payment-history" options={FORM_SHEET} />
        <Stack.Screen name="lesson-types" options={FORM_SHEET} />
        <Stack.Screen name="lesson-note" options={FORM_SHEET} />
        <Stack.Screen name="lesson-actions" options={FORM_SHEET} />
        {/* REG-587: "Di chi e' l'imprevisto?" sull'annullamento tardivo. */}
        <Stack.Screen name="cancel-fault" options={FORM_SHEET} />
        <Stack.Screen name="edit-notes" options={FORM_SHEET} />
        <Stack.Screen name="swap-lesson" options={FORM_SHEET} />
        <Stack.Screen name="reschedule-lesson" options={FORM_SHEET} />
        <Stack.Screen name="manage-lesson-instructor" options={FORM_SHEET} />
        {/* REG-585: i colleghi che portano la guida insieme al principale. */}
        <Stack.Screen name="manage-co-instructors" options={FORM_SHEET} />
        <Stack.Screen name="manage-lesson-vehicles" options={FORM_SHEET} />
        <Stack.Screen name="manage-lesson-location" options={FORM_SHEET} />
        <Stack.Screen name="manage-lesson-location-form" options={FORM_SHEET} />
        <Stack.Screen name="lesson-detail" options={FORM_SHEET} />
        {/* Guida fatta da «Le tue ultime guide»: zoom nativo dalla miniatura su iOS, push altrove. */}
        <Stack.Screen name="done-lesson" />
        {/* Prenotazione «solo eccezioni»: posto liberato (offerta) e posti liberi a breve. */}
        <Stack.Screen name="slot-offer" options={FORM_SHEET} />
        <Stack.Screen name="last-minute" options={FORM_SHEET} />
        {/* Prenotazione allievo riallineata a Clay (M8): form sheet ad altezza adattiva. */}
        {/* «Prenota una guida» non è più una rotta: è il pannello sopra le tab (`BookingSearchHost`, piano 005). */}
        <Stack.Screen name="booking-flow" options={FORM_SHEET} />
        <Stack.Screen name="booking-day" options={FORM_SHEET} />
        <Stack.Screen name="booking-slots" options={FORM_SHEET} />
        <Stack.Screen name="booking-review" options={FORM_SHEET} />
        <Stack.Screen name="exam-detail" options={FORM_SHEET} />
        {/* Piano allievi/005: «Il tuo percorso» (allievo) / «Tappe di …» (staff). */}
        <Stack.Screen name="percorso" options={FORM_SHEET} />
        <Stack.Screen name="all-lessons" options={SCROLL_SHEET} />
        {/* Quiz (piano 014): la spiegazione è un form sheet; la domanda non si chiude col gesto (si esce dalla X,
            con la conferma), così un trascinamento dal bordo non butta via la prova. */}
        <Stack.Screen name="quiz-hint" options={FORM_SHEET} />
        {/* Teoria (piano 025): la lezione nasce con lo zoom dalla card del tema; segnale e Fonti sono form sheet. */}
        <Stack.Screen name="teoria-segnale" options={FORM_SHEET} />
        <Stack.Screen name="teoria-fonti" options={FORM_SHEET} />
        {/* «Ripassa il tema»: la lezione in un form sheet aperto da «Perché?» / «La domanda» (foglio da foglio). */}
        <Stack.Screen name="teoria-ripasso" options={FORM_SHEET} />
        {/* Ricerca della teoria (piano 027): una domanda trovata = form sheet di consultazione. */}
        <Stack.Screen name="teoria-domanda" options={FORM_SHEET} />
        <Stack.Screen name="quiz-session" options={{ gestureEnabled: false }} />
        {/* Reglo Aula (piano 025 §3): «Entra in aula» = form sheet; il QR = lo scanner dell'istruttore a tutto
            schermo; il quiz dal vivo = push senza gesto indietro (si esce dalla X, con la conferma). */}
        <Stack.Screen name="aula-entra" options={FORM_SHEET} />
        <Stack.Screen name="aula-qr" options={{ presentation: 'fullScreenModal', headerShown: false }} />
        <Stack.Screen name="aula" options={{ gestureEnabled: false }} />
        <Stack.Screen name="swaps" options={{ headerShown: false }} />
        <Stack.Screen name="group-lesson-invites" options={{ headerShown: false }} />
        <Stack.Screen name="swap-detail" options={FORM_SHEET} />
        {/* REG-638 Reglo Road: invito e informativa = form sheet con CTA in fondo;
            percorso dell'allievo a tutto schermo. */}
        <Stack.Screen name="road-invite" options={FORM_SHEET} />
        <Stack.Screen name="road-privacy" options={FORM_SHEET} />
        <Stack.Screen name="road-group-invite" options={FORM_SHEET} />
        <Stack.Screen name="road-group-surface" options={FORM_SHEET} />
        <Stack.Screen name="road-group-roster" options={FORM_SHEET} />
        <Stack.Screen name="road-map" options={{ presentation: 'fullScreenModal', headerShown: false }} />
        {/* REG-638: «Percorso Road» di una guida (dettaglio guida, storico allievo):
            form sheet che abbraccia il contenuto, niente vuoto sotto (§13.2.1). */}
        <Stack.Screen name="road-percorso" options={FORM_SHEET} />
        <Stack.Screen name="road-segnalazioni" options={FORM_SHEET} />
        {/* REG-832: a guida finita le segnalazioni si correggono e si aggiungono dal «Percorso». */}
        <Stack.Screen name="road-segnalazione" options={FORM_SHEET} />
        <Stack.Screen name="road-tipo" options={FORM_SHEET} />
        <Stack.Screen name="road-sposta" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="road-aggiungi" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="road-aggiungi-tipo" options={FORM_SHEET} />
        <Stack.Screen name="giro" options={FORM_SHEET} />
        {/* REG-663: «Road di <allievo>» dal dettaglio allievo. */}
        <Stack.Screen name="road-allievo" options={FORM_SHEET} />
      </Stack>
    </TabSceneInsets>
  );
}
