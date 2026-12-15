# Passaguida (ex «Scambi»): cedere e prendere guide fra allievi

## What it does
Un allievo cede una propria guida in programma; un compagno la prende. Non è uno scambio: nessuno riceve niente in cambio. Se nessuno la prende entro un'ora dall'inizio, la guida resta a chi l'ha ceduta.

Il nome «Scambi» è stato sostituito da **«Passaguida»** il 30/11/2026 (feedback di Riccardo: «dal nome non si capisce»; scelta di Tiziano, proposta B «due mensole»). Nel codice restano i nomi `swap*`.

## Access / navigation
- **Tab «Passaguida»** (`app/(tabs)/swaps/`, `StudentSwapsScreen`): solo allievo in pratica con gli scambi accesi (`useSwapEnabled`). Dettagli delle tab in [student-tabs.md](student-tabs.md).
- **Foglio della guida in programma** (`home/lesson-detail`): «Cedi la guida» / «Riprendila» (`createSwapOffer` / `cancelSwapOffer`); guida già lasciata: sotto il titolo «In attesa di un compagno» e «Resta tua se nessuno la prende entro le …» (piano 008).
- **Notifiche** (piano 008, `src/utils/openPassaguida.ts`): «… lascia una guida» (`swap_offer`, riga `swap`) apre la tab su «Prendi» col foglio di quella guida (`?view=prendi&offer=<id>&at=…`; se non c'è più, avviso «Questa guida non è più disponibile.»); «… ha preso la tua guida» (`swap_accepted`, riga `confirmation`) apre Guide «In programma». Vale per la casella Notifiche, il tocco sulla push a app aperta e l'avvio da push.
- `home/swaps`: solo reindirizzo alla tab (i link vecchi); `SwapOffersScreen` è stata tolta (piano 008).
- Le notifiche di scambio aprono la tab (`NotificationInboxScreen`, `NotificationOverlay`).

## La schermata: «Prendi · Cedi» (`src/screens/StudentSwapsScreen.tsx`, v2 dal 15/12/2026)
Rifatta nel design system v2 (piano `plans/design-system/008-scambi-allievo-v2.md`, fase 4). **Fonte 1:1: le tavole 1–4 approvate da Tiziano il 15/12** (`/tmp/hiro-anteprime/scambi/anteprima/`, `index.html` coi valori; catture dell'app in `/tmp/hiro-anteprime/scambi/fase4/`). La vecchia versione a biglietti (testata `PassStage`, `PassTicket`, titoli grandi come selettore) è stata tolta.

- **Testa**: titolo grande «Passaguida» (`V2_TYPE.largeTitle`) e sotto le capsule «Prendi · Cedi» (`Capsules`, trascinabili, scelta `#383838`, **senza puntino lime**: il lime non tocca il nero). Le capsule scorrono col titolo e poi restano ferme in cima su una fascia bianca con `HeaderFade`, come la tab Guide. Cambio capsula = il contenuto si dissolve (70 ms) e rientra (130 ms); i due contenuti restano montati.
- **Prendi** (tavola 1): la guida lasciata più vicina è la protagonista (card bianca con ombra, raggio 24, padding 20: data in tessera `DateTile`, «Sabato 19 dicembre», orario · con l'istruttore, auto · luogo, volto e «Lasciata da Giulia», CTA nera «Prendila»); le altre sotto «Altre guide lasciate» a righe-card (`RowCard` con la tessera della data). Il tocco (card, CTA o riga) apre il foglio `swaps/swap-detail`: azione rapida, foglio e non zoom (la sorgente è una card con ombra). Crediti insufficienti → `swaps/credits-needed`.
- **Prendi vuoto** (tavola 2): `EmptyState` col biglietto 3D (`assets/icons3d-ai/biglietto`, 120) «Nessuna guida da prendere» / «Quando un compagno ne lascia una, ti avvisiamo.».
- **Cedi** (tavola 3): riga grigia «Se nessuno la prende entro un'ora dall'inizio, resta tua.», poi le tue guide in programma a righe-card con la casella tonda (`Checkbox round`); la tua prossima guida ha il giorno nel tondo lime (come Guide). Scelta = filo nero 2 attorno alla card (strato a parte in dissolvenza, `RowCard selected`) e spunta; compare la CTA nera sopra la tab bar «Cedi mercoledì 16 alle 10:00» con una sfumatura bianca dietro → `createSwapOffer`. Le guide che non si possono cedere sono spente (`RowCard off`) col motivo («Esame · non si può cedere»): regole in `swapBlockReason` (`src/utils/studentLessons.ts`) = quelle del server.
- **Guida già lasciata** (tavola 4): diventa la protagonista della vista Cedi (card con «In attesa di un compagno», data e orario, «Resta tua se nessuno la prende entro le …», clessidra 3D 64 a destra, «Riprendila» secondario grigio alto 40 → `cancelSwapOffer`, senza conferma); le altre scendono sotto «Altre guide da cedere». Cedi senza guide: `EmptyState` col biglietto, «Nessuna guida da cedere» (non c'era una tavola).
- **Ingressi**: `?view` sceglie la capsula senza dissolvenza, `?offer` apre il foglio di quella guida appena c'è (se non c'è più — presa da un altro, scaduta o nascosta dal server perché l'auto non serve la tua patente, sei in un altro gruppo o a quell'ora hai già una guida — avviso «Questa guida non è più disponibile.»), `?at` fa ripartire l'ingresso (fase 3).
- **Caricamento**: skeleton con la forma vera (protagonista + righe, oppure riga grigia + righe), poi entrata a cascata (`Cascade`). Righe che entrano/escono in dissolvenza con `HOME_MOVE`. Avvisi con `showNotice` (anche quelli dei fogli, via `swapNoticeStore`). Nessun aggiornamento ottimistico: i bottoni mostrano i tre puntini finché il server risponde.

## Il foglio «Prendi la guida» (`app/(tabs)/home/swap-detail.tsx`, v2 dal 15/12/2026)
Tavola 5 del piano 008, 1:1. Form sheet v2 gemello del foglio della guida in programma: titolo «Sabato 19 dicembre», sottotitolo «Lasciata da Giulia»; riquadro Inizio | Fine (`InfoPair`); istruttore (`PersonRow`, «Il tuo istruttore · guida di 1 h»); auto («L'auto della guida»); luogo («Punto di ritrovo»: il server manda solo il nome, niente indirizzo né coordinate, quindi la riga non apre Mappe); se l'autoscuola usa i crediti, «Usa 1 guida · Te ne restano 4» (a tempo: «Usa 1 h · Te ne restano 3 h»; se non bastano: «Ne hai …»), da `useBookingOptions().lessonCredits`. CTA nera «Prendi la guida» nel piede, tre puntini mentre il server risponde. Esiti (`SwapTakeResult`): presa → il foglio si chiude con «È tua» (`closeAndCelebrate`); errore → avviso sopra il foglio, si può riprovare; crediti insufficienti → il foglio si chiude e si apre `credits-needed` (già v2: salvadanaio, «Ho capito»). Tolti il vecchio riepilogo clay (`LessonReview`), «Lasciata da un compagno», la nota sulla scadenza e il ramo `mine` («Ritira la richiesta»): la propria guida lasciata si riprende dalla tab Cedi o dal foglio della guida.

## Dati
`useStudentSwaps` (`['swap-offers']`, `['swap-my-offers']`: push di scambio, `notificationEvents.emitDataChanged`, ogni 30 s a tab aperta) + `useAppointments` (oggi → +120 giorni) per le proprie guide. `swapDetailStore` porta l'offerta e `onAccept` al foglio «Prendi la guida»; `swapNoticeStore` riporta alla schermata gli avvisi dei fogli. `swapStore` NON c'entra: è lo «Scambia con…» dell'istruttore.

## API functions used
`getSwapOffers`, `getMySwapOffers`, `respondSwapOffer`, `cancelSwapOffer`, `createSwapOffer`, `getAppointments`

## Key files
- `app/(tabs)/swaps/_layout.tsx`, `index.tsx`, `swap-detail.tsx`, `credits-needed.tsx`
- `src/screens/StudentSwapsScreen.tsx`
- `src/components/v2/RowCard.tsx` (`trailing`, `selected`, `off`), `Checkbox` (`round`), `EmptyState` (`iconSize`), `src/components/studentLesson/DateTile.tsx`
- `src/hooks/useStudentSwaps.ts`, `src/stores/swapDetailStore.ts`, `src/stores/swapNoticeStore.ts`
- `app/(tabs)/home/swap-detail.tsx` (foglio «Prendi la guida»), `app/(tabs)/home/lesson-detail.tsx`
- `app/(tabs)/_layout.tsx` (titolo della tab)

## Tolti il 30/11/2026
Il foglio «Lascia una guida» (`swaps/leave-lesson`, `LeaveLessonSheet`): si cede dalla vista «Cedi». La copertina `assets/vita/scambi-chiavi` e la card protagonista che cambiava con lo stato. La variante B «due mensole» (mai rilasciata).

## Da allineare (non fatto)
- Nomi (piano 008): si cede, non si scambia. Foglio guida, Home, tab e foglio «Prendi la guida» allineati (fasi 3–5). I testi delle push e i messaggi d'errore li scrive il server («Richiesta sostituzione», «scambio»): elenco nel piano 008, «Dopo il piano», lavoro a parte su `reglo` dopo la fase 6.

## Connected features
- **Notifications**: le offerte arrivano via push → `NotificationOverlay`
- **Booking Flow**: una guida presa cambia il programma dell'allievo (`['appointments']` invalidata)
- **Home allievo**: la guida ceduta ha l'orologio e «In attesa di un compagno» (`useStudentSwaps`, stessa cache)
- **Settings**: `swapEnabled` dell'autoscuola

## Prova vera (piano 008, fase 6, 15/12/2026, staging)
Cessione da allievo6 → riga in casella del compagno → foglio «Prendi la guida» → presa → riga «… ha preso la tua guida» per chi l'ha ceduta: tutto verificato. Il server mostra e lascia prendere la guida solo a chi ha patente/cambio compatibili con l'auto, è nello stesso gruppo (istruttore in modalità autonoma), nel luogo giusto e libero a quell'ora (`getSwapOffers`); la riga e la push `swap_offer` invece arrivano anche agli altri (da sistemare sul server).
