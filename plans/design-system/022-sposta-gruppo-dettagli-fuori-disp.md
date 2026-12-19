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
  - Nota: nel bundle installato col `swap.sh` le icone Ionicons non si disegnano (freccia «indietro» e chevron degli
    orari invisibili): da verificare se è solo il trapianto del bundle; la freccia andrebbe comunque su `BackArrow`.
- **In corso**: niente; fase 1d chiusa.
- **Prossimo passo, al via**: (J) swipe per eliminare le notifiche (tutti i ruoli): trovare il componente della riga
  e i gesti in conflitto (tocco, scroll verticale), video prima col bundle di produzione.
- **Metodo catture**: rotta di prova FORZATURA `app/(tabs)/home/prova-0xx.tsx` (mai in commit, salvata in
  `refs/hiro/…`), aperta con `openLink com.tiziano.developer.reglo-mobile://home/prova-0xx`; semina lo store e fa
  `router.push` del foglio. Video col bundle di produzione installato con `swap.sh` nello scratchpad. Nelle tavole
  niente scritte di prova.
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
  `docs/features/exam-creation.md`, `docs/impact-map.md` (E); `src/screens/booking/BookingSearchPanel.tsx` (I).
- **Prossimo passo preciso (I)**: trovare il componente della capsula giorno + durata del flusso «Prenota una guida»
  dell'allievo (pannello `BookingSearchHost`, non una rotta), leggere come si restringe dopo «Cerca» e cercare la
  seconda variazione di misura (onLayout/setState a fine animazione, testo che cambia, padding diverso fra stati);
  prima video col bundle di produzione (`swap.sh`), poi un solo movimento verso una misura finale un po' più grande
  di oggi (capsula Airbnb dopo la ricerca), poi video dopo e HIRO_SHOT.
