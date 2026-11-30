# Passaguida (ex «Scambi»): cedere e prendere guide fra allievi

## What it does
Un allievo cede una propria guida in programma; un compagno la prende. Non è uno scambio: nessuno riceve niente in cambio. Se nessuno la prende entro un'ora dall'inizio, la guida resta a chi l'ha ceduta.

Il nome «Scambi» è stato sostituito da **«Passaguida»** il 30/11/2026 (feedback di Riccardo: «dal nome non si capisce»; scelta di Tiziano, proposta B «due mensole»). Nel codice restano i nomi `swap*`.

## Access / navigation
- **Tab «Passaguida»** (`app/(tabs)/swaps/`, `StudentSwapsScreen`): solo allievo in pratica con gli scambi accesi (`useSwapEnabled`). Dettagli delle tab in [student-tabs.md](student-tabs.md).
- **Foglio della guida in programma** (`home/lesson-detail`): «Cerca sostituto» / «Revoca richiesta» fanno la stessa cosa della freccia in su (`createSwapOffer` / `cancelSwapOffer`).
- `home/swaps` (`SwapOffersScreen`, vecchia pagina) resta solo per i link vecchi.
- Le notifiche di scambio aprono la tab (`NotificationInboxScreen`, `NotificationOverlay`).

## La schermata: due mensole (`src/screens/StudentSwapsScreen.tsx`)
Nessuna riga di spiegazione: la funzione sta nella forma. **L'anteprima approvata è la fonte di verità** (`proposta-B1`, `proposta-B2`; confronti affiancati anteprima | app in `finale-*-confronto.png`, 30/11/2026): i valori di biglietto, tacche, ombre, cerchi e distanze qui sotto sono quelli dell'anteprima, non i preset clay. Restano veri dell'app solo tab bar, barra di stato e dati.

- **Titolo** «Passaguida» 34/600 fuori dallo scroll, 10 pt sotto la barra di stato (niente `ClayNavBar`: sotto la barra nativa iOS dà agli scroll un margine automatico che si sommerebbe).

- **Sopra, i compagni** (tre cerchi grigi senza nome, come nelle guide di gruppo): le guide cedute dai compagni, la più vicina per prima. Freccia nera in giù = la prendi. Il tocco apre il riepilogo `swaps/swap-detail` («Prendi la guida», quadratino STOP → OK): è una prenotazione vera; crediti insufficienti → `swaps/credits-needed`.
- **Sotto, tu** (cerchio nero con le iniziali): le tue guide in programma. Freccia bianca in su = la cedi (`createSwapOffer`), senza conferma perché si riprende quando si vuole. Le guide che non si possono cedere restano spente con il motivo breve («Esame», «Guida di gruppo»…): regole in `swapBlockReason` (`src/utils/studentLessons.ts`) = quelle del server.
- **Guida ceduta**: sale sulla mensola dei compagni, al primo posto, col bordo nero, le tue iniziali e «Tua fino alle 8:00». Toccarla apre il riepilogo con «Ritira la richiesta» (`cancelSwapOffer`); ritirata, torna sulla tua mensola.
- **Il volo**: nessun aggiornamento ottimistico. La freccia gira finché il server risponde; poi una copia del biglietto (overlay, solo `transform`) prende il bordo nero, aspetta che la lista aggiornata arrivi e vola al primo posto della mensola dei compagni in 300 ms, senza rimbalzo, mentre gli altri biglietti scivolano (`itemLayoutAnimation={HOME_MOVE}`). Il posto d'arrivo resta invisibile finché il volo finisce.
- **Vuoto**: la sagoma tratteggiata di un biglietto con la campanella («Nessuna, per ora») o col volante («Nessuna in programma»).
- **Caricamento**: tre biglietti skeleton per mensola.
- **Biglietto**: 148 × 188 pt, raggio 22, strappo a 74 pt (trattini 3 × 1,5 pt) e due tacche ai lati (incavi pieni `#E7E7E7`, raggio 8, mezzi dentro il biglietto); bordo sottile + ombra `0 12 14 rgba(17,17,17,.13)`; giorno 30/600 + mese 13,5, giorno della settimana 15,5/600, orario e terza riga 14 (istruttore, motivo o «Tua fino alle …»); freccia in un tondo da 40 pt in basso a destra. Biglietto ceduto: bordo nero 1,2 pt anche sulle tacche, le iniziali in un tondo nero da 34 pt. Mensole: testata di 56 pt coi cerchi (compagni 40/34/34, tu 48), 12 pt fra i biglietti. Stessa forma dell'icona della tab. Mensole = `Animated.FlatList` orizzontali con `getItemLayout` e righe `memo`.

## Dati
`useStudentSwaps` (`['swap-offers']`, `['swap-my-offers']`: push di scambio, `notificationEvents.emitDataChanged`, ogni 30 s a tab aperta) + `useAppointments` (oggi → +120 giorni) per le proprie guide. `swapDetailStore` porta l'offerta e le azioni al riepilogo; `swapNoticeStore` riporta alla schermata gli avvisi dei fogli. `swapStore` NON c'entra: è lo «Scambia con…» dell'istruttore.

## API functions used
`getSwapOffers`, `getMySwapOffers`, `respondSwapOffer`, `cancelSwapOffer`, `createSwapOffer`, `getAppointments`

## Key files
- `app/(tabs)/swaps/_layout.tsx`, `index.tsx`, `swap-detail.tsx`, `credits-needed.tsx`
- `src/screens/StudentSwapsScreen.tsx`
- `src/hooks/useStudentSwaps.ts`, `src/stores/swapDetailStore.ts`, `src/stores/swapNoticeStore.ts`
- `app/(tabs)/home/swap-detail.tsx` (riepilogo, `LessonReview`), `app/(tabs)/home/lesson-detail.tsx`
- `src/screens/SwapOffersScreen.tsx` (vecchia pagina)
- `app/(tabs)/_layout.tsx` (titolo della tab)

## Tolti il 30/11/2026
Il foglio «Lascia una guida» (`swaps/leave-lesson`, `LeaveLessonSheet`): si cede dalla mensola. La copertina `assets/vita/scambi-chiavi` e la card protagonista che cambiava con lo stato.

## Da allineare (non fatto)
I nomi nelle altre schermate sono ancora quelli vecchi: «Cerca sostituto», «Revoca richiesta», «Sostituzione richiesta» (home e foglio guida), «Ritira la richiesta» e «Lasciata da un compagno» (riepilogo), i testi delle notifiche.

## Connected features
- **Notifications**: le offerte arrivano via push → `NotificationOverlay`
- **Booking Flow**: una guida presa cambia il programma dell'allievo (`['appointments']` invalidata)
- **Home allievo**: la guida ceduta ha l'orologio e «In attesa di un compagno» (`useStudentSwaps`, stessa cache)
- **Settings**: `swapEnabled` dell'autoscuola
