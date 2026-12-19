# 022 — Sposta guida di gruppo, standard di caricamento dei fogli, «Guide fuori disponibilità»

Segnalazioni di Tiziano del 19/12/2026 (via Hiro), dopo la build Release del piano 021.

## Obiettivo
- (A) Spostare una guida di gruppo funziona, con lo stesso foglio «Sposta guida» delle guide normali.
- (C) Il caricamento del foglio della guida di gruppo (skeleton subito, dati in dissolvenza) diventa lo standard di
  tutti i fogli di dettaglio.
- (D) Il foglio «Guide fuori disponibilità» va in stile Airbnb v2: righe che escono morbide e stato vuoto in
  dissolvenza.

## Fasi
1. (A) Sposta guida di gruppo con `RescheduleLessonSheet`. Regole del gruppo: tutti gli iscritti spostati insieme,
   avviso a loro (lo manda il server), durata modificabile. Prima e dopo con HIRO_SHOT e video a fotogrammi.
1b. (E) Fogli di selezione multipla degli allievi (esame, guida di gruppo e gli altri): la riga scelta resta al suo
   posto e cambia solo la spunta (transizione veloce, haptic leggero). Niente riordino né liste rimontate; elenco
   degli altri fogli dov'era lo stesso riordino.
1d. (I) PRIORITARIA — App allievo, prenotazione: dopo «Cerca» la capsula in alto (giorno + durata) si rimpicciolisce
   bene, poi fa uno scatto e si rimpicciolisce ancora, e resta troppo piccola. Trovare la causa (secondo layout o
   cambio di misura a fine animazione); un solo movimento fino alla misura finale, un po' più grande di oggi, come
   la capsula di Airbnb dopo la ricerca. Verifica a fotogrammi col bundle di produzione: nessun fotogramma fermo né
   secondo salto.
1g. (J) Notifiche, TUTTI i ruoli (Tiziano 19/12): cancellare una notifica funziona malissimo, lo swipe viene preso
   come tocco e apre la notifica. Come lo swipe-to-delete nativo iOS / Airbnb: il gesto orizzontale vince sul tocco
   appena il dito va in orizzontale (soglie e conflitti fra gesti), nessuna apertura accidentale, lo scroll
   verticale non attiva lo swipe; la riga segue il dito sul thread UI, oltre soglia si cancella con haptic, la riga
   esce in dissolvenza e le altre salgono senza salti né rimontaggi della lista. Verifica a fotogrammi col bundle di
   produzione su tutti i ruoli, prima/dopo (HIRO_SHOT o video).
1c. (F) Dettaglio allievo (app istruttore): patente e istruttore dell'allievo, oggi in fondo, integrati nella
   sezione in alto, o dentro la card dell'allievo o subito sotto, in righe discrete v2 (niente pillole né card in
   più). Due anteprime HIRO_SHOT senza scritte di prova; Tiziano sceglie, poi si implementa.
1e. (G) App allievo, conferma della prenotazione: il quadratino di oggi non è v2. PROPOSTA soltanto (come darebbe la
   conferma Airbnb: momento a tutta pagina, foglio o altro), riusando l'animazione di conferma che c'è già. HIRO_SHOT
   della proposta; niente codice fino all'ok di Tiziano.
1f. (H) Home allievo dopo una prenotazione: la guida nuova compare di botto. Elencare tutti i modi in cui la home
   reagisce (prima guida in assoluto, prossima guida che cambia, guida aggiunta alla lista, crediti che scendono,
   card che spariscono, ritorno con o senza cache) e farli entrare tutti morbidi: dissolvenza e spazio che si apre
   senza salti, niente rimontaggi. Prima/dopo con HIRO_SHOT o video.
   **Ordine di lavoro (Tiziano 19/12): (E), (I), (J), (F), (G) proposta, (H), (C), (D).**
2. (C) Pattern unico di caricamento dei fogli di dettaglio, applicato a tutti i fogli che non lo usano, con l'elenco
   dei fogli toccati e i video.
2b. (K) Foglio della guida di gruppo PASSATA (Tiziano 19/12 notte), subito dopo (C): a freddo lo skeleton resta
   troppo, poi il foglio diventa BIANCO per ~mezzo secondo, cambia altezza e solo dopo compare il contenuto. Deve
   aprirsi con l'impalcatura definitiva (skeleton = foglio vero), poi dissolvenza diretta ai dati: niente
   fotogramma bianco, niente cambio di altezza, attesa minima (dati dalla lista / prefetch, niente fetch in serie).
   Cercare lo smontaggio o il secondo stato di caricamento che dà il vuoto bianco. Prima|dopo a freddo.
3. (D) «Guide fuori disponibilità»: analisi, rifacimento, video, HIRO_SHOT.

## Stato
- **Fatto**:
  - (B) via la nota sulle icone Road vecchie del web (`e4d05fd`).
  - Fase 1 (A) `b22008f`. Prima/dopo: `/tmp/hiro-anteprime/prova-iphone-1812/022-A-sposta-gruppo-prima-dopo.png`,
    copia in `.hiro-backup/022/`. **Design APPROVATO da Tiziano (19/12/2026).**
  - Video col bundle di produzione nel simulatore, rotta di prova FORZATURA tolta: due soli buchi, a movimento
    finito, fotogrammi uguali.
  - Fase 1b (E): unico riordino trovato in `select-exam-students.tsx` (selezionati in cima a ogni tocco, più la
    fascia «1 scelto · Togli tutti» che entrava spingendo giù l'elenco), usato da esame nuovo, gestione esame e
    guida di gruppo nuova. Ora ordine fisso (mio gruppo, poi alfabetico), fascia sempre montata («Nessuno scelto»,
    «Togli tutti» in dissolvenza 150 ms), righe memo, haptic leggero. Haptic aggiunto anche alla scelta multipla di
    `OptionsPickerSheetV2`. Gli altri fogli multipli (`OptionsPickerSheetV2`, `manage-co-instructors`,
    `StudentLocationsSheet`) non riordinavano. Prima/dopo: `/tmp/hiro-anteprime/prova-iphone-1812/022-E-selezione-prima-dopo.png`
    (+ video) in `.hiro-backup/022/`. Video col bundle di produzione: buchi solo a movimento finito, fotogrammi uguali.
    Rotta di prova in `refs/hiro/022-E-prova`. **Design APPROVATO da Tiziano (19/12/2026).**
  - Fase 1d (I): causa trovata a fotogrammi. `MorphCapsule` arrivava giusta (54 pt, `CAPSULE_H`), ma la capsula
    vera di `Results` aveva nello stile `flex: 1`: dentro la vista della dissolvenza (colonna) la stirava in altezza
    fino alla riga (44, la X). Al cambio capsula in movimento → capsula vera il testo saliva di ~6 pt e la capsula
    perdeva 10 pt: il secondo scatto. Tolto `flex: 1` (la larghezza la dà già il contenitore): un solo movimento
    fino a 54 pt, poi fermo (fotogrammi a fine corsa uguali, differenza media 0,00004). Prima/dopo:
    `/tmp/hiro-anteprime/prova-iphone-1812/022-I-capsula-prima-dopo.png` + `i-prima.mp4`/`i-dopo.mp4`, copie in
    `.hiro-backup/022/`. Rotta di prova (pannello aperto con dati finti, orari simulati, nessuna scrittura) in
    `refs/hiro/022-I-prova`; serve la riga FORZATURA `fullScreenModal` in `home/_layout.tsx` per coprire le tab.
    **Design APPROVATO da Tiziano (19/12/2026).**
  - Icone Ionicons invisibili nel bundle trapiantato: era SOLO `swap.sh`, non un bug dell'app. Copiava
    `x/assets` in `Reglo.app/assets` → `Reglo.app/assets/assets/node_modules/…/Ionicons.ttf`, un livello sotto
    il posto dove la build vera (`--assets-dest` = radice dell'app) li mette. Corretto (`cp -R x/assets/assets
    Reglo.app/assets`): con lo script nuovo la doppia spunta delle Notifiche (Ionicons) si vede. La freccia
    «indietro» degli orari su `BackArrow` resta un ritocco a parte, non urgente.
  - Fase 1g (J): causa = `Pressable` di React Native dentro lo `ReanimatedSwipeable` di gesture-handler: i due
    sistemi di tocco non si coordinano, lo swipe arrivava anche come tocco e apriva la notifica; inoltre la riga
    si apriva a metà (`friction 2`, soglia 80) restando tagliata al margine con «Elimina». Ora `SwipeToDelete`
    (`src/components/v2`): `Pan` + `Tap` di gesture-handler in gara (orizzontale 10 pt vince e annulla il tocco,
    verticale 10 pt prima = scroll), riga a tutta larghezza che segue il dito sul thread UI, armata oltre il 40 %
    con haptic, esce e il suo spazio si chiude (260 ms, sovrapposto all'uscita) prima di togliere il dato;
    l'ultima riga di un giorno chiude il giorno intero. Vale per tutti i ruoli (stessa `NotificationInboxScreen`).
    Prima/dopo: `/tmp/hiro-anteprime/prova-iphone-1812/022-J-swipe-prima-dopo.png` + `j-prima.mp4`/`j-dopo.mp4`,
    copie in `.hiro-backup/022/`. Rotta di prova (archivio notifiche locale con righe finte, `?svuota=1` lo
    rimette vuoto) in `refs/hiro/022-J-prova`; archivio del simulatore già rimesso vuoto.
    **Design APPROVATO da Tiziano (19/12/2026).**
- **(F) APPROVATA e committata (19/12 notte)**: Tiziano ha bocciato le righe con icona dentro/sotto la card e ha
  approvato sul simulatore la PROPOSTA 2: «Patente · B, cambio manuale» e «Istruttore · Chiara Marino» come righe
  normali (`ListRow` sola lettura, `noChevron`) in cima a «La tua iscrizione»; senza Gestionale la sezione esiste
  solo per queste due. Card coi numeri di prima. Proposta 1 (B/Chiara come numeri della card) solo in cattura.
  Catture: `/tmp/hiro-anteprime/profilo-allievo/`, copie in `.hiro-backup/022/`.
- **Notte 19/12, autonomia** (Hiro): dopo F si fanno G (implementata, non solo proposta), H, C, D; un commit per
  punto, prima|dopo in `/tmp/hiro-anteprime/notte-1912/`; dubbi = strada più ragionevole, annotata qui.
- **19/12 mattina: tutto il lavoro della notte (F, G, H, C, K, D) APPROVATO da Tiziano.** Resta solo la build
  Release sull'iPhone 12 (staging), in attesa che il telefono sia collegato e sbloccato: il primo tentativo non
  ha trovato il telefono in rete.
- **Notte 19/12, fatto** (un commit per punto, solo locali):
  - G `b184ca0`: conferma prenotazione in v2 (card raggio 24, ombra v2, «Prenotata» 18/600 + giorno e ora 14
    grigio); animazione STOP→OK e tempi invariati, nessun passo in più.
  - H `aa54917`: `SmoothSwap` (nuovo, v2) per la card protagonista (momento ↔ card, prossima guida che cambia) e per
    riga singola ↔ fila; «Prossime guide» e suggerimenti sempre montati in `GrowIn`; tessera nuova con `rowEnter`
    e le altre che scivolano (`itemLayoutAnimation`).
  - C `f5bebe2`: standard dei fogli di dettaglio scritto in design-system §4.3 punto 7; ricognizione: quasi tutti
    i fogli lo usano già, sistemata la riga del pagellino del foglio guida istruttore (`GrowIn`).
  - K `57b6efc`: foglio guida di gruppo ISTRUTTORE (`manage-group-lesson`). Causa del bianco: lo skeleton era un
    `CascadeItem` smontato all'arrivo dei dati e sostituito da blocchi nuovi da opacità 0; l'altezza cambiava
    perché le ossa erano quelle di una guida futura (Sposta, Posti, Annulla) e la CTA «Segna le presenze»
    compariva dopo. Ora: blocchi sempre montati, ossa e CTA dalla forma passata dall'Agenda (`hint`), richiesta
    partita al tocco e condivisa, cache in memoria per la riapertura.
  - D `d02b75c`: blocchi che si chiudono sul thread UI (`useCollapse`), filo compreso; l'ultimo chiude il foglio.
    Senza cattura (su staging non ci sono guide fuori disponibilità e non si scrive).
- **Decisioni prese al posto di Tiziano (notte 19/12)**: G resta un riquadro che sparisce da solo (niente
  pagina intera Airbnb: aggiungerebbe un tocco); etichette dei numeri della card restano minuscole; K vale per il
  foglio istruttore (quello dell'allievo era già giusto); D senza cattura.
- **Storico F**: in attesa della scelta di Tiziano. Correzione di Hiro: la (F) è il «Profilo»
  dell'APP ALLIEVO (`SettingsScreen.tsx`), non il foglio dell'istruttore (modifiche lì annullate, niente commit).
  Scoperta: questo ramo ha GIÀ patente e istruttore subito sotto la card (piano 021 fase 7, variante A, `5b82b42`,
  righe `AboutLine` in `GrowIn`, mai viste su un account allievo). Se Tiziano li vede in fondo, probabilmente la
  build del telefono è precedente a `5b82b42`, oppure le righe non compaiono perché manca il dato (categoria in
  `useStudentPhase`, `assignedInstructorName` in `useBookingOptions`) e lui vede solo le righe più in basso.
  Anteprime HTML (stesse misure della tavola 021): `/tmp/hiro-anteprime/prova-iphone-1812/022-F-profilo-allievo.png`
  (A = dentro la card, sotto un filo; B = subito sotto, che è quello già nel codice), copie in `.hiro-backup/022/`.
- **Prossimo passo, al via**: scelta A → spostare le due `AboutLine` dentro `ProfileHeroCard` (striscia sotto un
  filo, testo 14); scelta B → niente codice, solo verifica con un account allievo. Poi (G) solo proposta, (H), (C),
  (D).
- **Metodo (Tiziano 19/12/2026, vale da ora per tutto il piano 022)**: la fluidità resta la priorità, ma si
  ottiene scrivendo il codice giusto (animazioni sul thread UI, niente rimontaggi, pattern fluidi), NON con
  verifiche lunghe. Niente video analizzati a fotogrammi, script di misura o reinstallazioni a ogni correzione:
  un controllo veloce sul simulatore e una cattura prima/dopo (HIRO_SHOT) bastano.
- **Metodo catture**: rotta di prova FORZATURA `app/(tabs)/home/prova-0xx.tsx` (mai in commit, salvata in
  `refs/hiro/…`), aperta con `openLink com.tiziano.developer.reglo-mobile://home/prova-0xx`; semina lo store e fa
  `router.push` del foglio. Bundle di produzione con `swap.sh` (versione corretta nello scratchpad della sessione)
  solo quando serve. Nelle tavole niente scritte di prova.
- **Causa del calendario rotto (A)**: in `manage-group-lesson.tsx` `openSposta` incatena tre fogli (giorno → ora →
  durata), aprendo il successivo dentro la callback del precedente. `select-date` chiama `onSelect` e SUBITO dopo
  `router.back()`: il `back` chiude il foglio dell'ora appena aperto, e la catena si spezza al primo tocco.
  Rimedio (fatto): `RescheduleLessonSheet` generico (`rescheduleStore` con `submit` e `durations` opzionali).
- **Decisioni**: si riusa lo stesso foglio, che riceve un `submit` per il gruppo (`updateGroupLesson`). La durata
  resta una riga del foglio solo per il gruppo, perché il vecchio flusso la permetteva e nessuna funzione deve
  sparire.
- **File toccati**: `src/stores/rescheduleStore.ts`, `src/screens/RescheduleLessonSheet.tsx`,
  `app/(tabs)/home/manage-group-lesson.tsx`, `docs/features/group-lessons.md` (A);
  `app/(tabs)/home/select-exam-students.tsx`, `src/components/OptionsPickerSheetV2.tsx`,
  `docs/features/exam-creation.md`, `docs/impact-map.md` (E); `src/screens/booking/BookingSearchPanel.tsx` (I);
  `src/components/v2/SwipeToDelete.tsx`, `src/components/v2/index.ts`, `src/screens/NotificationInboxScreen.tsx`,
  `docs/features/notifications.md`, `docs/impact-map.md` (J).
