# Booking Flow

## What it does
Student lesson booking: select type/duration → pick date → view available slots → riepilogo → conferma → quadratino STOP → OK (REG-790).

## Key files
- `src/screens/AllievoHomeScreen.tsx` (119KB) — main booking UI
- `app/(tabs)/home/booking-review.tsx` — REG-790: foglio di riepilogo prima di prenotare
- `src/components/LessonReview.tsx` — pezzi dei riepiloghi (orario grande, righe, regole, errore)
- `src/components/BookingSuccessOverlay.tsx` — il quadratino con il video (`BookingSuccessHost` nel layout radice, `closeAndCelebrate`)
- `assets/conferma/stop-ok.mp4` + `stop-ok-primo.png` — video (1,3 s, 60 fps, 504 px, 69 KB) e poster

## Flow
1. `getBookingOptions()` → lesson types, durations per cluster
2. `getAvailableSlots(date, duration)` → available time slots
3. `createBookingRequest(slot)` → book lesson
4. «Continua con le 17:30» (Orari) apre `booking-review`; «Conferma prenotazione» → `onConfirmBooking` → `createBookingRequest`.
5. `matched: true` → `closeAndCelebrate`: `dismissTo('/(tabs)/home')` subito (niente rotellina che gira) e sulla home resta il quadratino STOP → OK sul velo, che poi sparisce; rifiuto (`matched: false` o errore del server) → `confirmError` nel riepilogo, niente quadratino; crediti insufficienti → foglio crediti.

## Riepilogo e conferma (REG-790, Tiziano 25/11/2026 — flusso Airbnb)
- **Riepilogo** (`booking-review`, form sheet adattivo): titolo il giorno, «Oggi/Domani/Tra N giorni», orario grande 46/600, tipo · durata, righe, regole in piccolo, CTA nera «Conferma prenotazione». Istruttore e auto li sceglie il server ALLA conferma (`/available-slots` non li manda): l'istruttore compare solo se scelto o assegnato all'allievo (`isLockedToInstructor`), altrimenti «Il primo istruttore libero»; l'auto non si mostra; la sede solo se l'orario ha `locationName`. Regola di annullo: «senza penale fino a …» solo se l'autoscuola addebita la guida (pagamenti automatici o crediti, come il server per `penaltyCutoffAt`), «contatta l'autoscuola» se l'allievo non può annullare dall'app.
- **Quadratino** (`BookingSuccessOverlay`): card clay bianca 220 pt, raggio 44, ombra clay morbida e diffusa (alone 0/32/64/-14 α.34 + contatto 0/10/22/-8 α.16), velo nero α.22 a tutto schermo (hotfix 25/11: senza velo scuro era «brutto»), video 168 pt (`expo-av`: una volta, muto, poster = primo fotogramma, bianco puro) e una parola 19/600 sotto («Prenotata» / «È tua»). Il foglio si chiude nello stesso istante (Tiziano: niente rotellina sotto); su iOS la card vive in una `FullWindowOverlay`. Entrata morbida (REG-792, Tiziano: prima era «di botto»), al fotogramma dopo il montaggio: velo in dissolvenza 200 ms, card in dissolvenza + scala 0,92 → 1 in 240 ms (`Easing.out(cubic)`); il video parte a 180 ms, a card quasi entrata. Restano fermi sulla spunta 380 ms dopo la fine del video, escono insieme in 200 ms; rete di sicurezza 3,2 s. `ReduceMotion.Never`.
- **Video** `stop-ok.mp4`: dal Veo originale, tagliato l'avvio lento e rimappato con ffmpeg in ease-out (`minterpolate` a 120 fps, poi `setpts` con u = 1,2·(1−(1−t/1,77)^(1/1,6)), `fps=60`, 0,1 s fermo in coda): giri veloci (~2,4×) che rallentano morbidi fino al verde, 1,3 s, 504 px, 69 KB.
- `expo-av` e non `expo-video` perché è già nella build nativa → si rilascia in OTA.
- Non esiste una prenotazione allievo «in attesa dell'autoscuola»: il server crea la guida `scheduled` subito.
- Tolto `BookingCelebration` (overlay con scintille + toast).

## Optimistic update (no flicker)
The just-booked lesson is held in an **optimistic overlay** (`optimisticAppts` state in
`AllievoHomeScreen`), NOT in the React Query cache. The derived `appointments` list merges
the overlay on top of `useAppointments` data. This is deliberate: background refetches (the
focus refetch fired when the booking sheets `router.dismiss(2)`, the 2-min staleTime,
pull-to-refresh) overwrite the cache, so a cache-only optimistic row gets yanked out before
the Neon read path catches up — that caused an "appears → disappears → reappears" ping-pong.
- On confirm: `addOptimisticAppt(provisionalAppt)` (temp `provisional-…` id).
- On `matched: true`: `replaceOptimisticAppt` adopts the **real** `response.appointment`
  (server id + fields, relations preserved) so tap/cancel work immediately, then a single
  delayed `invalidateAllData()` (2.5s) reconciles in the background.
- On error / `matched: false`: `removeOptimisticAppt`.
- Overlay self-prunes when the server list returns the real id, or after a 30s safety expiry.
- `executeCancel` also calls `removeOptimisticAppt` so cancelling an overlay-only lesson hides
  it instantly (self-healing if the cancel fails: `onSettled` refetch restores it).

Note: `handleBookingConfirm` and `handleConfirmFreeChoiceSlot` are currently **dead code**
(defined, never wired) and still use the old `setQueriesData` cache pattern — `onConfirmBooking`
is the only live path.

## Rifiuti ed errori (30/11/2026, `feedback.md`)
- Niente più testo rosso nei fogli. Ricerca orari fallita, rifiuto del server o
  rete: **Avviso** sopra il foglio (`showProblem`), che resta aperto.
- Orario appena preso alla conferma: Avviso, il riepilogo si chiude e negli
  «Orari» quell'orario non c'è più (`booking-slots` segue lo store).
- **Limite settimanale** (`WEEKLY_LIMIT_REACHED`): si rilegge `date-availability`,
  si chiude la pila e si apre il Foglio di notizia «Settimana al completo»; il
  bottone «Scegli un altro giorno» riapre «Prenota» già sul calendario.
- **Prima** della conferma: `date-availability` porta `weeklyLimit` (limite e uso
  per settimana, chiave = lunedì). Nel calendario i giorni delle settimane
  `full` sono spenti e una riga sopra dice perché e da quando si può; nel foglio
  «Prenota», se il giorno scelto cade in una settimana piena, la stessa riga e
  la CTA spenta. Testi in `src/utils/weeklyLimit.ts`.
- Crediti finiti: foglio `credits-needed` (vedi sotto), invariato.
- `getBookingOptions` espone `bookingBlocked` (blocco manuale del titolare o
  auto-block per debito, vedi `../reglo/docs/features/auto-booking-block-debt.md`):
  se `true`, `openBookingFlow` mostra il toast "Le tue prenotazioni sono
  temporaneamente sospese. Contatta la segreteria." e non apre il foglio.
  Backward-compatible: campo assente (backend vecchio) = non bloccato.
- Card «Prenotazioni in pausa» (`PausedCard`) col blocco per debito: numero
  grande + «guide da pagare» da `unpaidLessonCount`. **REG-840**: se
  `unpaidUnit === 'minutes'` il numero grande sono le ore di `unpaidMinutes`
  («3 h», «1 h 30», `formatDrivingTime`) + «da pagare». Backend vecchio (campi
  assenti) = a guide come prima.
- Frase della home sulla settimana (`weekMood`): conta anche le guide già fatte
  («Questa settimana hai 2 guide: una fatta e una mercoledì.»), così il limite
  non sembra inventato.
  Con più di una guida ha le ore accanto al numero (REG-839, 7/12/2026):
  «Questa settimana guidi 3 volte · 4 h 30», «hai 4 guide · 5 h: 2 fatte e 2 da
  fare». Minuti da `startsAt`/`endsAt` delle stesse guide (esami e annullate
  esclusi), calcolati in `AllievoHomeScreen`. Test: `tests/flow/driving-time.test.ts`.

## Luogo dello slot (REG-705e)
Con «Disponibilità per luogo» accesa `AvailableSlot` porta `locationId` + `locationName`
e alla stessa ora possono esserci più slot (uno per luogo). L'identità di uno slot è
`slotKey` / `isSameSlot` (`src/utils/slotLocation.ts`: ora + luogo), non più solo
`startsAt`; ogni `createBookingRequest` (booking-slots, scelta libera, foglio
«Orari disponibili» di `NotificationOverlay`) aggiunge `slotLocationParam(slot)`.
Spenta la funzione la richiesta è identica a prima.

UI (anteprime approvate da Tiziano il 04/11): `slotLocationMode(slots)` decide come
mostrare il luogo. `single` (tutti allo stesso luogo) → il nome va una volta sola
nel sottotitolo, accanto a giorno e durata; `multi` → riga discreta «pin + luogo»
sotto l'orario di ogni slot (in `booking-slots` anche `· Nome` dell'istruttore se
lo slot lo porta) e bottone «Prenota a <luogo>»; `none` → come prima. Vale per
`booking-slots.tsx` e per il foglio «Orari disponibili» di `NotificationOverlay`.

Home allievo (stessa approvazione): niente pillole né chip. Il countdown della
prossima guida è testo semplice; sotto, righe discrete: luogo (nome + indirizzo in
grigio), istruttore `· tipo guida · tipo moto`, oppure «Sostituzione richiesta».
Card piccole bianche (via i colori a rotazione e il badge scambio), con la riga
del luogo. La patente è testo dopo il nome dell'autoscuola, e nell'header
compatto non c'è più il tag «Pratica». «Le tue guide» (`LessonsOverview`): sottotitolo
`<luogo> · <istruttore>` quando la guida ha un luogo.

## API functions used
`getBookingOptions`, `getAvailableSlots`, `getDateAvailability`, `createBookingRequest`, `getAppointments`

## Components used
Screen, BottomSheet, CalendarDrawer, CalendarNavigatorRange, Card, Badge, BookingSuccessOverlay

## Connected features
- **Notifications** — booking success can trigger proposal/confirmation
- **Settings** — booking governance (limits, cutoff, actors) configured in settings
- **Backend** — `docs/features/booking-engine.md` in `../reglo/`

## Intestazione della home (11/11/2026)

In alto a destra solo la campanella (`home-bell`). Tolto il volto dell'allievo: apriva la tab «Altro» (`/(tabs)/more`), nascosta all'allievo, e lasciava la barra senza voce selezionata. Profilo, impostazioni ed «Esci» restano nella tab Profilo (`SettingsScreen`).

## Crediti per prenotare (REG-784, 24/11/2026)

Con «Servono crediti per prenotare» acceso il server blocca l'allievo che non ha crediti per la guida (`LESSON_CREDITS_REQUIRED`, con `lessonCreditsData.title` «Crediti finiti» / «Mancano 30 minuti»).

- **Home allievo** (gerarchia a tre livelli, `student-booking-exceptions.md`): se `bookingOptions.lessonCredits.insufficient` niente prenotazione; senza guide i crediti sono la card grande (`CreditsPrimaryCard`), con la prossima guida scendono a card piccola (`HomeSmallCard`), sotto l'esame a riga dentro la card della guida. Salvadanaio ambra `PiggyCoin` (`src/components/credits/CreditsHero.tsx`): la moneta cade nella fessura all'ingresso (260 + 320 ms, senza rimbalzo, mai spenta da «Riduci movimento»). Con crediti ok «Prenota» mostra il saldo («Hai 4 guide di credito»).
- **Foglio `home/credits-needed`**: si apre dagli errori `LESSON_CREDITS_REQUIRED` di prenotazione (home), posti liberati e ultimo minuto (`router.replace`) e scambi (`push`). Parametri da `lessonCreditsSheetParams` (`src/utils/lessonCreditsError.ts`).
- **Staff** (`BookingForm`): `LESSON_CREDITS_CONFIRM` è un codice confermabile (`confirmLessonCredits`), avviso nativo col titolo del server («Vittoria non ha crediti») e «La guida resterà da pagare.».
- Asset: `assets/vita/salvadanaio-ambra*.png`, `moneta*.png` (`VITA_ART`).

## v2 (13/12/2026, piano design-system 001)

Ramo intero in v2, anteprima `/tmp/hiro-anteprime/ui-v2/prenota/50-prenota-ramo.png`:
- `home/booking-flow`: `FormSheet` v2, righe `ListRow detail` (Giorno · Tipo di guida · Istruttore · Durata se non segmentata) con icona a linea, `Segmented` v2 per 2–4 durate, CTA nera «Cerca orari». Sottotitolo solo per l'ultimo minuto.
- `home/booking-day` (nuovo, sostituisce il `Modal` `BookingDayCalendar`): foglio sopra il foglio con `MonthsCalendar` (giorni spenti, puntino sui giorni con guida, riga della settimana piena). `calendarOpen` nello store ora apre questa rotta.
- `home/booking-slots`: titolo «Orari liberi», sotto «gio 18 dic · 60 min · sede»; sezioni Mattina/Pomeriggio/Sera con righe `PickRow` (tondo di scelta); vuoto = `EmptyState` v2.
- `home/booking-review`: titolo «Conferma la guida», `InfoPair` Inizio | Fine, righe Guida · Istruttore (solo con istruttore assegnato o `instructorPreferenceEnabled`, come in «Prenota una guida») · Punto di ritrovo · Annullamento (icona `shield`), CTA lime nella barra in fondo.
- Aperture: tutto a fogli in pila (niente zoom: nessuna card piatta; niente push: si resta sulla home).

## Ricerca a tutto schermo come Airbnb (14/12/2026, piano design-system 004 fase 6)

Video di riferimento `/tmp/hiro-anteprime/ui-v2/prenotazione-airbnb/` (ricerca di Airbnb: Dove · Quando · Chi).
- La capsula «Prenota una guida» della Home (`openBookingFlow`) apre il pannello della ricerca sopra le tab
  (`bookingSearch.open()`, dal piano 005 non è più la rotta `home/booking-search`): la capsula diventa la card
  «Quando?», Home velata dietro. Movimento e file in [booking-search.md](booking-search.md).
- Card bianche impilate (raggio 24, margine 12): la domanda attiva è aperta, le altre sono righe riassuntive
  (etichetta grigia a sinistra, valore a destra) che si riaprono al tocco. **Quando?** = calendario
  (`MonthsCalendar` con il nuovo `tone`: giorni con orari liberi di `date-availability` nel tondo lime tenue
  `#EEF9D6` col numero verde scuro, più piccolo del giorno scelto nel tondo nero; spenti e barrati i giorni fuori
  finestra, senza disponibilità, in una settimana piena o oltre l'ultimo minuto). **Cosa?** = tipo di guida
  (più d'uno, almeno uno) + durata (`Segmented` fino a 4, righe oltre). **Con chi?** = istruttore solo se
  l'autoscuola lo lascia scegliere e ce n'è più d'uno quel giorno; istruttore fisso = riga ferma col nome.
- Piede sul fondo grigio: «Ripristina» | «Avanti» nero; all'ultima domanda «Cancella tutto» | «Cerca orari» lime.
- Gli orari arrivano nella STESSA schermata (`inlineResults` + `step: 2` nello store, niente `booking-slots`):
  capsula di riepilogo in alto con freccia (torna alle domande) e X, «18 orari liberi · sede», sezioni
  Mattina / Pomeriggio / Sera. Tocco su un orario = `booking-review` (foglio sopra la ricerca, invariato);
  conferma, quadratino, rifiuti, crediti e limite settimanale come prima (stesse callback di `AllievoHomeScreen`).
- Tolti «±1/±2 giorni» e «Flessibili» del video: il server cerca un giorno alla volta, niente finte funzioni.
- `booking-flow`, `booking-day`, `booking-slots` restano nel codice (non più aperte dalla Home).
- Attenzione in sviluppo: le callback stanno nello store dall'apertura; dopo un Fast Refresh di
  `AllievoHomeScreen` chiudi e riapri la ricerca, altrimenti gira la versione vecchia.
