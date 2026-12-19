# Piano 026 — Reglo Aula dal vivo: l'esperienza dell'allievo

Worktree `reglo-mobile-worktrees/ui-v2-maplibre`, branch `feat/ui-v2-maplibre`. Solo mobile, solo commit locali.
Segue il piano 025 (Aula in app, chiuso). Feedback di Tiziano dopo la prova sull'iPhone (19/12/2026): il quiz in aula
funziona ma «sembra quasi una webview», è l'esperienza meno wow dell'app.

## Obiettivo
Ripensare il quiz in aula dal vivo per l'allievo: attesa della domanda, domanda, Vero/Falso, conferma, attesa della
successiva, svelata, fine e risultato. Priorità: 1) fluidità (tutto sul thread UI, niente che compare di botto),
2) esperienza nativa e gioiosa (haptic, risposte grandi nel pollice, momenti «dal vivo»), 3) design system v2 come
Airbnb. Coerente col quiz dell'app, ma riconoscibile come momento live.

## Analisi di oggi (`AulaLiveScreen`, catture `.hiro-backup/025/fase5-*`)
Perché sembra una webview:
- La domanda è una pagina di documento: testata «Domanda 3 di 20», testo, figura, due tessere da 64 a metà schermo,
  sotto righe di servizio («Risposta inviata. Guarda lo schermo.», «Giusta!» in testo verde). Il pollice deve salire.
- Dopo il tocco non succede niente di «vivo»: la tessera prende il filo nero e basta, nessuna conferma che si senta.
- I dati live che il server già manda non si usano: `answeredCount` (quanti hanno risposto, in tempo reale),
  `participantCount`, `reveal.counts` (giuste/sbagliate/non risposto della classe), `summary.rows` (punteggi →
  posizione in classifica), `names`.
- Fra una domanda e l'altra solo uno scorrimento di 24 pt: la domanda nuova non «arriva».
- Fine: un'icona, «14 di 20», «Guarda la classifica sullo schermo» e «Fatto». Nessun momento.
- Il contratto NON ha un tempo per domanda (niente scadenza): un conto alla rovescia vero richiede un campo nuovo
  dal backend (es. `question.closesAt`); senza, il «battito» live è il conteggio di chi ha risposto.

## Fasi
1. Analisi e 2 direzioni con anteprime (domanda, risposta data in attesa, risultato finale) → scelta di Tiziano.
2. Struttura della direzione scelta: layout della domanda nel pollice, risposta, attesa con conteggio live.
3. Momenti live: domanda che arriva, risposta registrata, svelata con esito della classe, haptic.
4. Fine e risultato (LIVE ed EXAM), uscita.
5. Prova sul simulatore col bundle di produzione e i mock di stato (ref `refs/hiro/025-aula-mock-blob`), catture.
6. Documenti (`docs/features/aula-app.md`, design system se nasce un componente).

## Stato
- **Fatto**: analisi della schermata attuale (sopra); piano. Fase 1: due direzioni, tre momenti ciascuna, in
  `/tmp/hiro-anteprime/aula-live/` (copie in `~/Developer/reglo/.hiro-backup/026/`, con `oggi.png` = com'è oggi).
  - A «Telecomando» (`board-a-telecomando.png`): il telefono diventa il pulsante. Due tasti grandi (228 pt) nel
    pollice, volti della classe e «9 di 18 hanno già risposto»; al tocco il tasto scelto si allarga a tutto il
    pannello nero «Risposta registrata» e la barra della classe si riempie (lime su grigio); fine con la posizione
    «3°» protagonista, numeri e i primi tre.
  - B «Carta» (`board-b-carta.png`): ogni domanda è una carta del mazzo (una sola card con ombra) che arriva da
    destra; barra a tacche; tasti del quiz a 72; al tocco la carta si gira (3D) e sul retro la tua risposta grande
    con l'anello della classe; fine = carta-risultato «14 di 20 · Sei 3° su 18» e la classifica in lista.
  - Nessuna delle due usa un conto alla rovescia: il contratto non ha un tempo per domanda.
  - Fasi 2–4 (499178f, un commit solo: il telecomando È la struttura, i momenti sono le sue animazioni):
    `AulaLiveScreen` rifatta sulla tavola A — `LiveHead` (barra + «3/20»), domanda e figura, `LiveZone` (volti e
    «N di M hanno già risposto» ↔ conteggio con barra lime), `Key` (tasto → pannello), `StandingHero` (fine LIVE ed
    EXAM), `Podium` (coriandoli + haptic). Tolte «Risposta inviata. Guarda lo schermo.», «Giusta!» in testo,
    «Guarda la classifica sullo schermo.» e la riga sotto il risultato EXAM.
  - Fase 5: provato sul simulatore iPhone 17 Pro col bundle di produzione (export:embed + Hermes nella copia della
    .app, perché l'app installata ha il bundle incorporato) e gli stati finti (`refs/hiro/026-aula-mock-blob`) da
    una rotta temporanea in `(auth)` (FORZATURA LOCALE, tolta). Tocco: animazione continua a 60 fps; giro FLOW01
    completo senza buchi oltre 50 ms. Catture affiancate alla tavola A in `/tmp/hiro-anteprime/aula-live/026-confronto-*.png`
    (copie e catture singole in `.hiro-backup/026/catture/`).
  - Fase 6: `docs/features/aula-app.md` (Telecomando, fine, mock), `docs/impact-map.md` (QuizChoice solo EXAM).
  - Correzioni di Tiziano (19/12/2026, sera): prima di rispondere non si vede quanti hanno risposto (via volti e
    «9 di 18 hanno già risposto»). Provata una fila di volti al posto della barra (ab37417, catture 026b);
    confrontate le due, Tiziano sceglie la BARRA: dopo la risposta e alla svelata «14 di 18 · hanno risposto» con
    la barra lime. Alla svelata il numero viene da `reveal.counts` (il server non manda `answeredCount`).
    Nessun campo nuovo dal backend. Catture in `/tmp/hiro-anteprime/aula-live/026c-domanda-attesa-svelate.png`
    (copie in `.hiro-backup/026/catture-c/`).
  - **Decisione finale** (Tiziano, 19/12/2026, rivista la tavola A): si torna ESATTAMENTE alla tavola A. Prima di
    rispondere i quattro volti piccoli (compagni in ordine alfabetico, niente `answeredNames` né backend) e «9 di 18
    hanno già risposto»; dopo la risposta e alla svelata la barra «14 di 18 · hanno risposto». Unico scarto dal
    codice della tavola (499178f): alla svelata il numero viene da `reveal.counts`. Catture in
    `/tmp/hiro-anteprime/aula-live/026d-domanda-attesa-svelate.png` (copie in `.hiro-backup/026/catture-d/`).
- **In corso**: niente.
  - Tavola 026d APPROVATA da Tiziano (19/12/2026). Build Release 2.5.0 installata sull'iPhone 12 (5937A09E) alle
    23:15: HEAD aa54df8 (contiene 9cda1b4), solo produzione (bundle: 0 staging, 0 FORZATURA), firma manuale
    «Reglo mobile dev Aula» solo per la build e poi rimessa automatica, `applinks:app.reglo.it` nella firma e AASA
    di app.reglo.it con `/aula-live/*`. File di prova parcheggiati e rimessi identici (md5); DerivedData cancellati.
- **Prossimo passo**: Tiziano prova l'Aula sull'iPhone 12.
- **Decisioni**: direzione A «Telecomando», senza conto alla rovescia (Tiziano, 19/12/2026). Senza risposta, alla
  svelata si apre in grigio il tasto giusto («Non hai risposto · Era Vero»). La domanda torna piena alla svelata.
  Trofeo se sei sul podio o le sbagliate sono entro il 10%, sennò piantina. Posizione a pari merito.
- **Note**: la prima prova ha usato un bundle puntato alla produzione e l'app del simulatore (staging) ha perso la
  sessione salvata; l'app originale è stata reinstallata (copia in `.hiro-backup/026/sim-app-orig/`), ma il login
  di staging va rifatto quando serve.
- **File toccati**: `src/screens/aula/AulaLiveScreen.tsx`, `docs/features/aula-app.md`, `docs/impact-map.md`, questo
  piano.
