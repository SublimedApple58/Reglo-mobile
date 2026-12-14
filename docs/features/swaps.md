# Passaguida (ex «Scambi»): cedere e prendere guide fra allievi

## What it does
Un allievo cede una propria guida in programma; un compagno la prende. Non è uno scambio: nessuno riceve niente in cambio. Se nessuno la prende entro un'ora dall'inizio, la guida resta a chi l'ha ceduta.

Il nome «Scambi» è stato sostituito da **«Passaguida»** il 30/11/2026 (feedback di Riccardo: «dal nome non si capisce»; scelta di Tiziano, proposta B «due mensole»). Nel codice restano i nomi `swap*`.

## Access / navigation
- **Tab «Passaguida»** (`app/(tabs)/swaps/`, `StudentSwapsScreen`): solo allievo in pratica con gli scambi accesi (`useSwapEnabled`). Dettagli delle tab in [student-tabs.md](student-tabs.md).
- **Foglio della guida in programma** (`home/lesson-detail`): «Cedi la guida» / «Riprendila» (`createSwapOffer` / `cancelSwapOffer`); guida già lasciata: sotto il titolo «In attesa di un compagno» e «Resta tua se nessuno la prende entro le …» (piano 008).
- **Notifiche** (piano 008, `src/utils/openPassaguida.ts`): «… lascia una guida» (`swap_offer`, riga `swap`) apre la tab su «Prendi» col foglio di quella guida (`?view=prendi&offer=<id>&at=…`; se è già stata presa, avviso); «… ha preso la tua guida» (`swap_accepted`, riga `confirmation`) apre Guide «In programma». Vale per la casella Notifiche, il tocco sulla push a app aperta e l'avvio da push.
- `home/swaps`: solo reindirizzo alla tab (i link vecchi); `SwapOffersScreen` è stata tolta (piano 008).
- Le notifiche di scambio aprono la tab (`NotificationInboxScreen`, `NotificationOverlay`).

## La schermata: «Prendi | Cedi» (`src/screens/StudentSwapsScreen.tsx`)
Proposta **A**, scelta da Tiziano il 30/11/2026 (la B «due mensole» era stata implementata per un equivoco ed è stata tolta lo stesso giorno). Nessuna riga di spiegazione: la funzione sta nella forma. **Le anteprime approvate sono la fonte di verità, 1:1** (`/tmp/hiro-anteprime/scambi-allievo/proposta-A1…A6`; confronti affiancati anteprima | app in `finaleA-*-confronto.png`): i valori di biglietto, tacche, ombre, cerchi e distanze sono quelli dell'anteprima, non i preset clay. Restano veri dell'app solo tab bar, barra di stato, bottoni (`ClayButton`), volti (`Avatar`) e dati.

- **Testata** (`src/components/passaguida/PassStage.tsx`, 176 pt; rifatta l'1/12/2026, anteprima `testata-corretta`): tu (cerchio da 64 con la tua foto profilo, altrimenti le iniziali su nero), i compagni (sempre tre cerchi: chi sta offrendo guide, al massimo tre persone diverse, con la foto o le iniziali su pesca / terracotta chiaro / giallo caldo; i posti vuoti sono cerchi color sabbia) e un biglietto piccolo. Il biglietto RESTA dove è arrivato: in «Prendi» appoggiato a te (`NEAR_ME` 0,07), in «Cedi» appoggiato ai compagni (`NEAR_MATES` 0,93), sempre, qualunque sia lo stato; senza una guida da mostrare resta lì, con la matrice in bianco. Sul biglietto c'è il giorno della guida di cui si parla. Foto con `UserPhotoCircle` / `FadeImage` (expo-image dal design system v2: cache memoria + disco, segnaposto, dissolvenza).
- **Animazione**: un solo valore `stageP` (0 = da te, 1 = dai compagni) vive nella schermata e parte AL TOCCO sul thread UI insieme al colore dei titoli: un unico viaggio di 280 ms (`Easing.inOut(cubic)`), senza rimbalzo e senza tornare indietro, mai spento. Dallo stesso valore dipendono la scia (i puntini sfumano dietro al biglietto, non si accendono a gradini) e chi è «acceso»: chi cede si spegne con un velo bianco piatto sopra il cerchio (non l'opacità del cerchio, così le foto restano ferme; l'ombra è uno strato a sé, senza figli, che si attenua insieme) e si stringe del 6%. `setView` arriva solo a volo finito (`runOnJS` nel callback): liste, giorno sul biglietto e CTA cambiano dopo, in dissolvenza (180 ms); durante il volo nessun re-render. Un tocco a metà volo riparte da dove si trova il biglietto. Perché è stata rifatta: prima il biglietto saltava al punto di partenza, volava, si dissolveva e ricompariva altrove, e la scia si accendeva a scatti.
- **Titoli** «Prendi» e «Cedi» 34/600: sono il selettore (come «Fatte / In programma» in Guide), quello spento è `#C4C2BD`, il colore sfuma in 220 ms. Accanto a «Prendi», in apice, quante guide ci sono. Testata e titoli stanno fuori dallo scroll (sotto la barra nativa iOS dà agli scroll un margine automatico che si sommerebbe). Le due liste sono montate tutte e due e si danno il cambio in dissolvenza.
- **Prendi**: le guide cedute dai compagni in ordine di data. La più vicina in un biglietto grande (giorno nella matrice, giorno della settimana, orario, luogo, volto e nome dell'istruttore con il veicolo, auto 3D, CTA «Prendila»); le altre a biglietti piccoli con «Prendi». Il tocco apre il riepilogo `swaps/swap-detail` («Prendi la guida», quadratino STOP → OK): è una prenotazione vera; crediti insufficienti → `swaps/credits-needed`. L'auto del biglietto grande è sempre quella rossa: il server non manda il colore del veicolo delle guide cedute.
- **Cedi**: le tue guide in programma a biglietti piccoli (auto 3D nel colore del veicolo, cerchio vuoto a destra). Si sceglie toccando: bordo nero che segue le tacche, spunta nera, e compare la CTA sopra la tab bar («Cedi sabato 5 alle 9:00», con una sfumatura bianca dietro) → `createSwapOffer`. Le guide che non si possono cedere restano spente con il motivo breve («Esame», «Guida di gruppo»…): regole in `swapBlockReason` (`src/utils/studentLessons.ts`) = quelle del server.
- **Guida ceduta**: un biglietto grande in cima alla vista «Cedi», ruotato di 1,6°, con l'orologio 3D, «Sabato · 9:00», «In attesa di un compagno», «Resta tua fino alle 8:00» e «Riprendila» (`cancelSwapOffer`, senza conferma).
- **Vuoto**: la sagoma tratteggiata del biglietto grande con la campanella e «Nessuna, per ora» (`proposta-A2`); in «Cedi» senza guide, lo stesso disegno col volante e «Nessuna in programma» (non c'era un'anteprima: ricalca A2).
- **Niente compare o sparisce di botto** (condizione di Tiziano per l'approvazione, 30/11): il bordo nero della scelta è uno strato sopra il biglietto che sfuma in 200 ms (le ombre non si animano); la spunta entra sull'incavo in dissolvenza e scala 0,86 → 1; i biglietti entrano ed escono dalle liste in dissolvenza (220 / 150 ms) mentre gli altri scivolano (`itemLayoutAnimation`); biglietto grande, vuoto, guida ceduta, CTA e numero in apice hanno entrata e uscita; le icone 3D (`FadeArt`) sfumano quando l'immagine è pronta; il giorno sul biglietto della testata cambia in dissolvenza. Tutto senza rimbalzo e mai spento da «Riduci movimento».
- **Caricamento**: un biglietto grande e due piccoli in skeleton. Nessun aggiornamento ottimistico: i bottoni girano finché il server risponde.
- **Biglietto** (`src/components/passaguida/PassTicket.tsx`, `TicketShell`): matrice a sinistra, linea di strappo verticale tratteggiata (trattini 1,5 × 3 pt), due tacche sopra e sotto la linea (incavi pieni `#E7E7E7`, mezzi dentro il biglietto), bordo sottile + ombra `0 12 14 rgba(17,17,17,.13)`. Grande: raggio 24, matrice 86, tacche 9, giorno 34/600. Piccolo: raggio 20, matrice 66, alto 76, giorno 22/600. Mini (testata): 78 × 50, raggio 12. Stessa forma dell'icona della tab. Liste = `Animated.FlatList` con righe `memo` e `itemLayoutAnimation`.

## Dati
`useStudentSwaps` (`['swap-offers']`, `['swap-my-offers']`: push di scambio, `notificationEvents.emitDataChanged`, ogni 30 s a tab aperta) + `useAppointments` (oggi → +120 giorni) per le proprie guide. `swapDetailStore` porta l'offerta e le azioni al riepilogo; `swapNoticeStore` riporta alla schermata gli avvisi dei fogli. `swapStore` NON c'entra: è lo «Scambia con…» dell'istruttore.

## API functions used
`getSwapOffers`, `getMySwapOffers`, `respondSwapOffer`, `cancelSwapOffer`, `createSwapOffer`, `getAppointments`

## Key files
- `app/(tabs)/swaps/_layout.tsx`, `index.tsx`, `swap-detail.tsx`, `credits-needed.tsx`
- `src/screens/StudentSwapsScreen.tsx`
- `src/components/passaguida/PassStage.tsx`, `src/components/passaguida/PassTicket.tsx`
- `src/hooks/useStudentSwaps.ts`, `src/stores/swapDetailStore.ts`, `src/stores/swapNoticeStore.ts`
- `app/(tabs)/home/swap-detail.tsx` (riepilogo, `LessonReview`), `app/(tabs)/home/lesson-detail.tsx`
- `app/(tabs)/_layout.tsx` (titolo della tab)

## Tolti il 30/11/2026
Il foglio «Lascia una guida» (`swaps/leave-lesson`, `LeaveLessonSheet`): si cede dalla vista «Cedi». La copertina `assets/vita/scambi-chiavi` e la card protagonista che cambiava con lo stato. La variante B «due mensole» (mai rilasciata).

## Da allineare (non fatto)
- Il colore del veicolo delle guide cedute: servirebbe `vehicleColor` in `getSwapOffers` / `getMySwapOffers` (backend).
- Nomi (piano 008): si cede, non si scambia. Foglio guida e Home già allineati; «Ritira la richiesta» e «Lasciata da un compagno» del riepilogo si rifanno nella fase 5. I testi delle push li scrive il server («Richiesta sostituzione»), da allineare a parte.

## Connected features
- **Notifications**: le offerte arrivano via push → `NotificationOverlay`
- **Booking Flow**: una guida presa cambia il programma dell'allievo (`['appointments']` invalidata)
- **Home allievo**: la guida ceduta ha l'orologio e «In attesa di un compagno» (`useStudentSwaps`, stessa cache)
- **Settings**: `swapEnabled` dell'autoscuola
