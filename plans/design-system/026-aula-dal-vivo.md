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
- **In corso**: niente.
- **Prossimo passo**: Tiziano sceglie la direzione (o un misto); poi fase 2.
- **Decisioni**: —
- **File toccati**: questo piano.
