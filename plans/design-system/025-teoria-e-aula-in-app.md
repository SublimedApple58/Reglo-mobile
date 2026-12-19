# Piano 025 — Teoria e Reglo Aula nell'app allievo (sezione Quiz)

Worktree `reglo-mobile-worktrees/ui-v2-maplibre`, branch `feat/ui-v2-maplibre`. Tutto entra nell'unica build nativa
(niente OTA). Solo mobile: il backend lo fa un altro terminale. Contratto (sezione C) e «B2 — cosa deve mettere
l'app» in `~/Developer/reglo/reglo/plans/quiz/010-teoria-e-aula-in-app.md` (su `main`; il worktree
`mobile-teoria-aula` viene rimosso, Hiro 19/12. Se la copia `reglo/` è su un altro ramo:
`git -C ~/Developer/reglo/reglo show origin/main:plans/quiz/010-teoria-e-aula-in-app.md`).

Fonti studiate (web, allora nel worktree `mobile-teoria-aula` allineato a `origin/main` 4595d583):
- teoria: `components/sala-quiz/{Schede,Theory,Quiz,Result}.tsx`, `api.ts`, `lib/autoscuole/quiz-theory-*.ts`,
  `docs/features/{sala-quiz,quiz-theory}.md`, piani quiz 004 e 008;
- Aula: `components/aula-v2/{LiveCode,LivePhone,LiveConsole}.tsx`, `lib/aula/live-*.ts`, `app/api/aula/live/**`,
  `docs/features/reglo-aula.md`, piani 006–009;
- app: `AllievoTheoryHomeScreen`, `TopicListScreen`, `quiz/SchedePage`, `SchedaGridScreen`, `QuizSessionScreen`,
  `QuizResultsScreen`, `quiz-hint`, `docs/design-system.md` §3 e §4.

## Obiettivo

1. **Teoria consultabile in app**: 25 argomenti, 229 temi, ogni tema con la sua lezione di studio (testi, figure,
   segnali, «Ricorda», fonti), il quiz del tema e «Ripassa il tema» dentro le correzioni.
2. **Quiz collettivi di Reglo Aula dall'app**: l'allievo entra con il codice (o il QR) senza scrivere il nome e
   risponde dal telefono mentre il docente guida la classe dal web.

Priorità: fluidità, poi esperienza, poi design identico ad Airbnb (DS v2 dove Airbnb non ha l'equivalente).

---

## 1. Dove sta la teoria: niente sezioni doppie

Sul web la teoria NON ha una home sua: vive dentro l'argomento, accanto alle schede («Studia | Esercitati»). In app
si fa lo stesso. **Argomento = capitolo**: una sola pagina per argomento, quella che oggi è il capitolo
(`SchedePage`), con dentro sia i temi sia le schede.

| Oggi | Dopo | Perché |
|---|---|---|
| Carosello «Continua/Comincia a studiare» (card argomento → zoom al capitolo) | uguale; riga grigia «Cap. 18 · 9 temi · 2 di 12 schede» | l'argomento è già l'unità di studio: niente secondo carosello «Teoria» |
| «Tutti gli argomenti» (griglia 2 colonne → zoom) | uguale, riga grigia con i temi | idem |
| Pagina capitolo: copertina, numeri, griglia «Schede», «Domande a caso», barra lime «Scheda N · Inizia» | copertina, titolo, numeri, **sezione «Temi»** (carosello di card piatte), poi «Schede», «Domande a caso», barra lime invariata | studiare viene prima delle schede, ma la barra resta l'azione chiave (la prova); i temi sono contenuto da sfogliare |
| — | **Pagina tema** (lezione) | nuova |
| — | **Tutti i temi dell'argomento** (freccia della sezione «Temi») | nuova, solo se i temi non stanno in vista |
| «Perché?» nella domanda e «Da rivedere» nei risultati (form sheet) | + riga «Ripassa il tema · titolo» → foglio con la lezione intera | come la sala quiz web |
| — | **Quiz del tema** (modalità `TOPIC`) | stessa `QuizSessionScreen` e stessi risultati, nuovo `QuizStart` |

Niente tab «Studia | Esercitati» (sul web c'è perché la pagina è larga e ferma). Sul telefono una pagina sola che
scorre, come una scheda annuncio di Airbnb, evita un comando in più e tiene il ritorno dallo zoom identico. Da
confermare con le anteprime: in fase 0 metto accanto anche la variante col segmentato, così si sceglie guardandole.

**Ricerca dei temi** (proposta, da decidere): 229 temi sono tanti. In «Tutti gli argomenti» un campo di ricerca come la
pillola «Dove vuoi andare?» di Airbnb, che apre la ricerca a tutto schermo con i risultati a righe (tema + argomento) →
push del tema. I dati ci sono già (`GET /quiz/teoria` porta tutti i titoli). Se Tiziano non la vuole adesso, resta
fuori senza toccare il resto.

---

## 2. Schermate

### 2.1 Argomento (pagina capitolo rifatta) — pattern Airbnb: **scheda annuncio**
- Copertina col 3D dell'argomento (riceve lo zoom, come oggi), titolo 26/600, riga grigia «Capitolo 18 · 9 temi».
- Numeri (`StatBox`) come oggi.
- **«Temi»**: `SectionHeader` con la freccia (→ tutti i temi) e carosello di **card piatte quadrate** come le
  card di Esplora/Esperienze: miniatura (figura della lezione su fondo `V2.fill`, o il 3D dell'argomento se il tema
  non ha figure), titolo 15/500 su due righe, riga grigia 13 «20 domande» / «8 di 20 fatte». L'ultimo tema aperto
  è il primo visibile (stessa regola del carosello in Home, piano 024: riordino solo a pagina coperta).
- «Schede», «Domande a caso», barra lime: invariati.
- Skeleton: la sezione «Temi» ha ossi della stessa forma (card quadrata + due righe), dentro la stessa `Cascade`.

### 2.2 Tema (lezione di studio) — pattern Airbnb: **dettaglio di un'Esperienza**
Una pagina che scorre in verticale (sul telefono i passi orizzontali del web diventano sezioni):
- **Copertina** quadrata piatta: la figura principale del tema centrata su `V2.fill` (le GIF ministeriali sono
  250 px: mai allargate oltre la loro misura, si centrano nel fondo grigio), oppure il 3D dell'argomento. Stesso
  disegno della miniatura del carosello, così lo zoom regge.
- Titolo 26/600, riga grigia «Argomento 18 · Tema 3 di 9».
- **Sezioni** (una per `heading`, separate dal filo come le sezioni dell'annuncio): titolo di sezione 22/600, testo
  16/400. Il testo prima del primo titolo apre la pagina, senza «Introduzione».
- **Segnali** (`sign` consecutivi): carosello di card piatte come «Dove dormirai» (figura su fondo grigio, nome sotto
  su due righe). Tocco → foglio del segnale.
- **Figure** (`image`): a tutta larghezza su `V2.fill`, raggio 12, didascalia 13 grigia sotto.
- **Ricorda** (ultimo `heading` «Ricorda» + `bullets`): come «Cose da sapere» di Airbnb, righe numerate senza
  riquadro colorato (regola: niente card colorate con barretta).
- **Elenchi** (`bullets` normali): elenco puntato semplice.
- **Formati vecchi** (`rule`, `quizTrap`, `quizRef`): `rule` = testo + riga «Art. 141 CdS» sottolineata che apre
  il foglio Fonti su quella citazione; `quizTrap` = paragrafo «Nei quiz: …»; `quizRef` = testo della domanda +
  «Vero.»/«Falso.» in semibold. Rari, ma vanno tutti disegnati.
- **Fonti**: riga in fondo «Fonti · CdS artt. 151, 153» con la freccia → foglio Fonti.
- **Tema successivo**: card piatta in fondo (miniatura + «Tema successivo» + titolo).
- **Barra fissa in fondo** (pattern prenotazione): a sinistra «20 domande» / «8 di 20 fatte», a destra CTA lime
  «Fai il quiz».
- Figure con `FadeImage` (expo-image, cache su disco, chiave stabile per figura, fondo `V2.fill` come segnaposto,
  dissolvenza 200 ms); le figure del tema si precaricano alla pressione della card.

### 2.3 Foglio del segnale — pattern Airbnb: **foglio di dettaglio adattivo**
Form sheet adattivo con la X nuda: figura grande su `V2.fill`, nome 22/600, spiegazione 16. Nessuna CTA.

### 2.4 Foglio Fonti — pattern Airbnb: **foglio «Regole della casa»**
Form sheet che scorre da sé: titolo «Fonti della lezione», riga «Ogni regola viene da qui, parola per parola.»; per
fonte: titolo 17/600, «Testo in vigore al 3/12/2026» grigio, poi le citazioni (riferimento in semibold, citazione in
corsivo regolare). Avvisi («testo non ufficiale») in fondo, grigi. Aperto da una citazione: scorre fino a quella.

### 2.5 Tutti i temi dell'argomento — pattern Airbnb: **griglia «Mostra tutti»**
Push: titolo, griglia 2 colonne delle stesse card quadrate (zoom al tema). Solo se l'argomento ha più temi di quanti
ne stanno nel carosello; altrimenti la freccia della sezione non c'è.

### 2.6 «Ripassa il tema» — pattern Airbnb: **foglio «Mostra altro» della descrizione**
- Nella domanda: dentro il foglio «Perché?» (`quiz-hint`) una riga «Ripassa il tema · Abbaglianti» con la freccia.
- Nei risultati: dentro il foglio della domanda sbagliata, la stessa riga.
- Apre un **altro form sheet** (da un foglio si apre solo un foglio, §4.1) con la lezione intera in verticale, gli
  stessi blocchi della pagina tema (segnali → foglio del segnale, Fonti → foglio Fonti), senza barra e senza «Fai il
  quiz»: si chiude e si torna alla domanda.

### 2.7 Quiz del tema
Stessa `QuizSessionScreen` (allenamento: esito subito), testata «Quiz del tema», 20 domande. Risultati come oggi, con
«Rifai il quiz del tema» e «Torna al tema» al posto di «Allenati ancora». Nello storico («Le ultime prove») le sessioni
`TOPIC` si chiamano «Quiz del tema · titolo», non più «Ripasso».

### 2.8 Entrare in un quiz in aula — pattern Airbnb: **codice di verifica** (form sheet)
- Due ingressi:
  1. **QR sullo schermo dell'aula** inquadrato con la fotocamera dell'iPhone: il link `https://app.reglo.it/aula-live/CODICE`
     apre direttamente l'app sul quiz (universal link, serve la build nativa e il file del dominio sul web). Senza
     l'app installata resta la pagina web di oggi.
  2. In app, nella Home teoria, tessera «In aula» dentro «Allenati» (3D da scegliere fra quelli del web, §1.6) →
     form sheet «Entra in aula»: riga «Lo vedi sullo schermo dell'aula», un campo da 6 caratteri come il codice di
     Airbnb (maiuscole, spazio dopo il terzo, niente lettere ambigue), CTA nera «Entra» con i tre puntini mentre
     aspetta; errore sotto il campo («Questo codice non c'è o il quiz è chiuso»).
- **Niente nome da scrivere**: l'allievo è già collegato, entra col suo nome (serve al backend, §5).
- Lettore QR dentro l'app: non lo propongo (la fotocamera di sistema lo fa già). Se Tiziano lo vuole: `expo-camera` è
  già nel progetto, si apre a tutto schermo come le mappe (unica eccezione di §4.1).

### 2.9 Quiz in aula (dal vivo) — DS v2, Airbnb non ha l'equivalente
Pagina a tutto schermo spinta sopra le tab (push, niente gesto indietro, X con conferma nativa «Esci dal quiz?»),
schermo sempre acceso (`expo-keep-awake`). Un solo componente che passa da uno stato all'altro **senza cambiare
pagina**: dissolvenza incrociata 200 ms sul thread UI, mai rimontaggi.
- **Attesa** (LOBBY): illustrazione 3D, «Ci sei, Sara», «Il quiz parte quando l'istruttore lo avvia. Guarda lo
  schermo.», «12 in classe» grigio.
- **Una alla volta** (LIVE): testata «Domanda 3 di 20», testo, figura, tessere Vero/Falso identiche alla domanda di
  allenamento. Toccata = tessera col filo nero e «Risposta inviata. Guarda lo schermo.» sotto, le tessere si fermano.
  **Rivelata**: colori della sala quiz (giusta lime chiaro, sbagliata rosa), «Giusta!» / «Sbagliata» / «Non hai
  risposto», haptic. Domanda nuova: stesso passaggio della `QuizSessionScreen` (solo transform/opacità, figura già
  decodificata).
- **Tutte insieme** (EXAM): elenco che scorre di tutte le domande con le tessere, barra in fondo «12 di 30 risposte ·
  puoi cambiarle finché il quiz è aperto». Risposte modificabili.
- **Fine**: pagina finale come «Com'è andata» (piantina/trofeo 3D, «14 di 20», riga «Guarda la classifica sullo
  schermo»); in EXAM sotto la correzione domanda per domanda («Hai risposto Vero · era Falso»), CTA nera «Fatto» →
  torna alla Home Quiz.
- **Chiuso** (codice scaduto o quiz finito prima di entrare): momento «Questo quiz è chiuso» + «Scrivi un altro
  codice» (riapre il foglio).
- Rete: richiesta dello stato ogni 1,5 s solo con l'app in primo piano; app in background o schermo spento → presenza
  «lontano» (`AppState`), al ritorno si riprende dallo stato attuale. Figura: si tiene il primo indirizzo per domanda
  (sul web cambia a ogni richiesta).

---

## 3. Aperture (§4.1: da dove → verso cosa: quale, perché)

| Da dove | Verso cosa | Come | Perché |
|---|---|---|---|
| Card argomento (carosello Home, «Tutti gli argomenti») | Argomento | **zoom** (com'è oggi) | foto 3D piatta che diventa la copertina |
| Card tema (carosello «Temi», griglia «Tutti i temi», «Tema successivo») | Tema | **zoom** sulla miniatura | miniatura piatta = copertina della lezione, stesso disegno; il testo sotto resta e sfuma |
| Freccia «Temi» | Tutti i temi | **push** | pagina lunga, nessun elemento che la anticipi |
| Card segnale (nella lezione) | Foglio del segnale | **form sheet** | dettaglio corto, da guardare e chiudere; zoom scartato perché le card sono tante e piccole in un carosello che scorre: il ritorno su una card spostata è a rischio |
| Riga Fonti / riferimento sotto una regola | Foglio Fonti | **form sheet** | testo di consultazione, si torna dove si era |
| «Fai il quiz» (barra della lezione) | Domanda | **push** (come le schede) | la prova è a tutto schermo, il tocco non aspetta la rete |
| «Perché?» / domanda sbagliata dei risultati → «Ripassa il tema» | Lezione nel foglio | **form sheet su form sheet** | si parte da un foglio: da lì solo un foglio; si torna alla domanda |
| Segnale o Fonti dentro la lezione nel foglio | Foglio del segnale / Fonti | **form sheet** | idem |
| Risultati del quiz del tema → «Torna al tema» | Tema | **pop** fino al tema | il tema è sotto nello stack: niente pagine doppie |
| Ricerca (se approvata) → tema | Tema | **push** | riga senza miniatura grande |
| Tessera «In aula» | Foglio «Entra in aula» | **form sheet** | azione corta: un campo e un bottone |
| «Entra» nel foglio | Quiz in aula | chiude il foglio e poi **push** dalla Home | dal foglio non si può spingere (la rotta finirebbe sotto il foglio); il foglio si chiude sulla risposta del server, poi la pagina entra |
| Universal link dal QR | Quiz in aula | **push** sopra la tab Quiz | entra dritto nella classe |
| Fine quiz in aula → «Fatto» | Home Quiz | **pop** | |

---

## 4. Ruoli

- **Allievo**: tutto il piano, nella sezione Quiz (Home teoria). Visibile come oggi il quiz (fase TEORIA, quiz attivo
  per l'autoscuola). Tessera «In aula» solo se l'autoscuola ha Reglo Aula attiva (flag dal backend); il link del QR
  funziona comunque.
- **Istruttore e titolare**: **niente** in questo piano. Sul web non hanno una pagina «Teoria» (decisione del
  17/12): la teoria la vedono in Aula, dal computer, e il quiz in aula lo avviano dalla console web. Proposta per
  dopo, non ora: dall'app istruttore «Avvia un quiz in aula» sul telefono come telecomando. La riscrittura delle
  lezioni resta solo web.
- Le lezioni riscritte dall'autoscuola (copia del titolare) arrivano all'allievo da sole: le dà il server.

---

## 5. Cosa serve dal backend (da confrontare col contratto 010)

Teoria (gli endpoint esistono già sotto `/api/autoscuole/quiz/teoria/**` e accettano il Bearer dell'app):
1. `GET /api/autoscuole/quiz/teoria`: elenco argomenti → temi (id, slug, titolo, ordine, `questionCount`). Per la
   riga grigia «9 temi» e per la ricerca. Se possibile, anche la miniatura del tema e `progress`, così la ricerca e
   «Tutti gli argomenti» non chiedono 25 pagine.
2. `GET /teoria/:numero`: temi con `progress {attemptedCount, correctCount}` e **`coverUrl` con la sua chiave
   stabile**. Per i temi senza figura (`coverScene`, che sul web è un disegno React) serve **un'immagine** già
   pronta (PNG), oppure `null` e l'app usa il 3D dell'argomento. Da decidere.
3. `GET /teoria/:numero/temi/:slug`: blocchi, `quotes`, `sources`, `prev`/`next`, `position`/`topicCount`,
   `questionCount`, `progress`. Per ogni figura (`image`, `sign`, `quizRef`):
   - indirizzo **assoluto** (oggi le 9 spie arrivano come `/aula/spie/NNN.png`);
   - **chiave stabile** per la cache (es. `r2Key`), perché l'indirizzo firmato cambia a ogni richiesta; meglio
     ancora un indirizzo pubblico che non scade;
   - il **ritaglio** dei margini bianchi (`figure-trim.json`: `[x,y,w,h,W,H]`) o la figura già ritagliata, e se è
     composita (segnale con pannello).
4. `POST /api/autoscuole/quiz/sessions {mode:"TOPIC", topicId}`: stessa risposta delle altre modalità.
5. Risposta a una domanda e risultato della sessione: `theoryTopic {chapterNumber, slug, title}` sulle domande
   (per «Ripassa il tema»), come fa la sala quiz. Confermare che gli endpoint dell'app lo mandano.
6. Statistiche / ultime prove: le sessioni `TOPIC` con `topic {title, chapterNumber, slug}`.
7. (Facoltativo, da decidere) «Letto»: oggi la lettura non si registra da nessuna parte. Senza, la riga sotto il tema
   dice solo le domande fatte.

Aula:
8. **Entrare col proprio account**: `POST /api/aula/live/{code}/join` col Bearer dell'app, senza nome: il server mette
   il nome dell'account (nome + iniziale del cognome) e lega il partecipante all'utente, così niente «Nome già in
   uso» e il rientro funziona senza `rejoinToken` (o lo restituisce e l'app lo conserva per codice).
9. Stato, risposta e presenza (`/state`, `/answer`, `/presence`): vanno bene come sono; servono la forma esatta di
   `LiveSnapshot` e `you`, e le figure con indirizzo assoluto e chiave stabile per domanda.
10. Flag `aulaEnabled` dell'autoscuola visibile all'allievo (in `me` o nelle impostazioni).
11. Universal link: file `apple-app-site-association` (e `assetlinks.json` per Android) su `app.reglo.it` con il
    percorso `/aula-live/*`. L'app aggiunge `associatedDomains`/intent filter nella build nativa.
12. (Facoltativo, da decidere) salvare il risultato del quiz in aula nello storico dell'allievo e/o come presenza.

---

## Fasi

1. **Anteprime** in `/tmp/hiro-anteprime/teoria-app/` (HTML a 390 pt, dati veri della teoria presi dai file del
   repo web): argomento con «Temi» (e la variante col segmentato), tema con tutti i tipi di blocco, foglio segnale,
   foglio Fonti, «Ripassa il tema» da «Perché?», tutti i temi, ricerca (se la si vuole), foglio «Entra in aula» e i
   cinque stati del quiz in aula. Più la pagina capitolo di oggi con le X su ciò che cambia. Stop per l'ok.
2. **Teoria, componenti**: blocchi della lezione, card tema, pagina tema, fogli segnale e Fonti, sezione «Temi» e
   pagina «Tutti i temi», con dati di prova locali (mai collegati alle API, mai in commit se sono forzature).
3. **Teoria, dati** (dopo il contratto): tipi e funzioni in `regloApi`, query con cache persistita e prefetch alla
   pressione, collegamento delle pagine.
4. **Quiz del tema e «Ripassa il tema»**: `QuizStart` `topic`, testata e risultati, righe nei fogli «Perché?» e «Da
   rivedere», storico `TOPIC`.
5. **Aula, schermate**: foglio «Entra in aula», pagina dal vivo con i suoi stati, con stati di prova locali.
6. **Aula, dati e ingresso dal QR**: join col Bearer, stato ogni 1,5 s, presenza con `AppState`, stati d'errore per
   `code`, storico «Quiz in aula» (`mode: "AULA"` in `recentSessions`). Route e storico già in prod e su staging
   (Hiro 19/12); in attesa solo l'universal link (nativo), quando c'è il B2 del backend. In più (Tiziano 19/12):
   scansione del QR dell'Aula dalla sezione Quiz con lo scanner dell'istruttore (`InstructorQrScanner`).
7. **Prova sul simulatore e documenti**: giro da allieva in teoria su staging (anche un quiz in aula aperto dal web
   come docente), documenti `docs/features/quiz-theory.md`, nuovo `docs/features/aula-app.md`, INDEX e impact-map.

## Domande per Tiziano (le risolvono le anteprime della fase 1)

- Temi come sezione della pagina argomento (consigliato) o segmentato «Studia | Schede» come sul web?
- Ricerca dei temi: sì o no?
- Temi senza figura: immagine pronta dal server o il 3D dell'argomento?
- Lettore QR dentro l'app, o basta la fotocamera di sistema?
- Quiz in aula salvato nello storico o presenze: adesso o dopo?

## Stato

- **Fatto**: studio delle schermate web (sala quiz: argomento, lezione a passi, «Ripassa il tema», Fonti; Aula:
  codice, telefono, console) e delle schermate quiz dell'app; questo piano (approvato 19/12).
  Fase 1: 9 tavole a 390 pt con dati veri di staging (Sofia, capitolo 2 e 19, lezione «Curve pericolose», fonti,
  domande d'aula vere), in `/tmp/hiro-anteprime/teoria-app/board-1…9.png` (generatore `gen.py` + `shoot.cjs`, fuori
  dal repo). Varianti affiancate: temi come sezione o segmentato (tavola 1), ricerca sì/no (tavola 5), tema senza
  figura col 3D dell'argomento (tavola 4). Niente anteprime per lettore QR (fotocamera di sistema) e storico Aula
  (dopo), come deciso.
  Fase 2 (19/12): blocchi della lezione (`TheoryBlocks`: testo, elenchi, «Ricorda», regole con rimando alle fonti,
  «Nei quiz», figure, fila dei segnali, domande vere/false), `TheoryFigure` col ritaglio, card tema e griglia
  (`TopicCard`, `TopicGrid`), pagina tema `TheoryTopicScreen` (zoom dalla card, testata che entra al passaggio del
  titolo, Fonti, tema successivo, barra «Quiz del tema»), fogli segnale e Fonti (FormSheet, Fonti col fuoco sulla
  citazione), pagina argomento col selettore «Studia | Schede» (`Segmented` + `StudyPager`: viste montate,
  dissolvenza 180 ms, altezza minima = la più alta), ricerca dei 229 temi in «Tutti gli argomenti» (`TopicSearch`:
  pillola che si espande a tutto schermo sul thread UI, «Da riprendere», risultati in dissolvenza, stato vuoto).
  Dati di prova locali in `src/screens/teoria/sample/` letti da `useTheory.ts` (lezione completa solo per «Curve
  pericolose»). Provato sul simulatore col bundle di produzione; catture in `/tmp/hiro-anteprime/teoria-app/`
  (`argomenti`, `cerca-*`, `capitolo-*`, `lezione`).
  Fase 3 (19/12): dati veri. `regloApi.getTheoryOverview` / `getTheoryChapterBundle` (`/teoria/[n]/completo`) /
  `getTheoryTopic`, tipo `TheoryChapterBundle`; `useTheory.ts` con react-query e cache persistita, chiavi sotto
  `['quiz', company, 'theory' | 'theory-topic', …]` (così `useQuizInvalidate` rilegge i progressi a fine prova).
  Precarichi: elenco completo dalla Home e con quelli del quiz (`topics`/`chapter`); argomento aperto (a zoom finito)
  → bundle con tutte le lezioni, seminate nella cache dei temi; pressione di card tema, risultato della ricerca e
  «Tema successivo» → lezione (se manca) + figure scaldate su disco (`warmPhoto`). «Studia» ha una `Cascade` sua
  (`still`: in cache niente ossi; senza temi ossi della griglia → dissolvenza), pillola di ricerca sempre al suo posto
  (prima entrava spingendo giù la griglia). Via `sample/`. Provato sul simulatore (bundle Release, staging):
  argomento 2 con 13 temi e progressi, lezione «Curve pericolose» già pronta dal bundle, ricerca «abbagl» → lezione
  «Abbaglianti» (argomento 18). Catture `fase3-*` in `/tmp/hiro-anteprime/teoria-app/` e in `.hiro-backup/025/`.
  Fase 4 (19/12): quiz del tema e «Ripassa il tema». `QuizStart` `topic` (`POST /quiz/sessions {mode:"TOPIC",
  topicId}`) da «Fai il quiz» (spento se il tema non ha domande); sopra la domanda «Quiz del tema · titolo». Il
  `theoryTopic` della risposta si tiene per domanda; da sbagliata la lezione si precarica. Riga unica
  `ReviewTopicRow` (stesso disegno del «Perché?»): nel foglio «Perché?», nel foglio «La domanda» dei risultati
  (`wrongAnswers[].theoryTopic`, lezione precaricata all'apertura) e, senza spiegazione, direttamente sotto l'esito.
  Apre `teoria-ripasso` (`TheoryReviewSheet`, form sheet: titolo, blocchi, Fonti; segnali e Fonti in altri fogli).
  Risultati `TOPIC`: «Quiz del tema finito», riga «Quiz del tema · titolo», card «Rifai il quiz del tema» (sostituisce
  la pagina) e «Torna al tema» (pop se il tema è sotto, altrimenti «Apri il tema» che prende il posto della pagina).
  Storico: «Quiz del tema» col titolo del tema nella riga grigia (nel titolo si tagliava). Provato su staging col
  bundle Release (20 domande su «Curve pericolose», fogli impilati, pop al tema coi progressi aggiornati da 3 a 23
  su 103). Catture `fase4-*` in `/tmp/hiro-anteprime/teoria-app/` e `.hiro-backup/025/`.
  Dopo la fase 4 (commit a9b433b): barra di avanzamento del quiz che avanza su «Avanti» (`passedCount`: la risposta
  alla domanda corrente conta solo dopo «Avanti»), tutte le modalità; provata in esercitazione (cattura
  `barra-avanti.png`).
  Fase 5 (19/12): Aula, schermate GIÀ coi dati veri (route in prod e staging). Tessera «In aula» negli «Allenati»
  della Home quiz (solo con `aulaEnabled` dell'autoscuola). Foglio `aula-entra` (FormSheet: riga, campo unico da 6
  con spazio dopo il terzo e cursore sempre in fondo, «Entra» fa il join e il foglio si chiude solo sulla risposta,
  errore sotto il campo per `code`; «Scansiona il QR» se c'è la fotocamera). `aula-qr` = `InstructorQrScanner` così
  com'è (solo `hint` e «`return false` continua a leggere»), stesso parsing dei link (`src/aula/aulaCode.ts`).
  Pagina `aula` (`AulaLiveScreen` + `useAulaLive`): join → stato ogni 1,5 s con `rev` (204 non tocca niente) solo ad
  app attiva, presenza con `AppState`, `NOT_JOINED` → rientra, risposta. Stati: ossi, attesa, domanda (tessere
  `QuizChoice`, estratte dal quiz e condivise), svelata (giusta/sbagliata/non risposto, haptic una volta), tutte
  insieme (EXAM, lista con «X di N risposte»), fine LIVE (trofeo o piantina), correzione EXAM, chiuso, errore. Strati
  visti sempre montati in dissolvenza 200 ms, domanda nuova che scorre (−24 → +24). Provato sul simulatore (Release,
  staging) con stati finti in memoria (mock nel ref `refs/hiro/025-aula-mock-blob`: `git show <ref> >
  src/dev/forzaturaAula.ts` + import FORZATURA in cima a `app/_layout.tsx`, codici LOBBY1, QOPEN3, QRIGHT, QWRONG,
  QNONE, EXAM20, ENDLIV, ENDEXM, FLOW01, CLOSED): nessuna sessione scritta su staging. Catture `fase5-*` in
  `/tmp/hiro-anteprime/teoria-app/` e `.hiro-backup/025/`.
  Fase 6 (19/12): scanner dalla sezione Quiz: la tessera «In aula» apre SUBITO lo scanner (`aula-qr`, lo stesso
  `InstructorQrScanner`, come «Associa istruttore»), «Inserisci il codice a mano» apre il foglio; senza fotocamera nel
  binario, dritti al foglio. Universal link: `app.json` (`ios.associatedDomains` `applinks:app.reglo.it`;
  `android.intentFilters` come il B2), permesso fotocamera «…il QR del tuo istruttore o dell'aula», `ios/`
  rigenerata con `expo prebuild --platform ios --no-install` (diff col backup in `.hiro-backup/025/ios-pre-fase6`:
  solo entitlement e testo del permesso). `+native-intent` → `src/aula/pendingAulaLink.ts` (stesso schema del link
  istruttore: home, poi l'AuthGate in `app/_layout.tsx` apre la pagina dal vivo col codice o il foglio senza, a
  sessione pronta e fuori da onboarding/iscrizione; solo link di `app.reglo.it`). Errori: `aulaErrorCopy` in
  `aulaCode.ts` (titolo, riga, UNA azione: altro codice / Riprova / Apri il fascicolo / Fatto) usata da foglio e pagina:
  404 «Codice scaduto», 410 «Questo quiz è finito», `OTHER_COMPANY` «È di un'altra autoscuola», `APP_BLOCKED` «L'app
  è bloccata» (messaggio del server) → fascicolo, più manutenzione, servizio spento, nome preso, rete. Lezione
  rifiutata: `useTheoryTopic` dà `error`/`retry` (niente tentativi sui 4xx), `LessonError` al posto degli ossi nella
  pagina tema e nel foglio «Ripassa il tema» (400/404 «Questa lezione non c'è più», APP_BLOCKED, «Riprova» solo per
  rete/server; senza tema conosciuto niente barra «Quiz del tema»). Storico: `mode: 'AULA'` nei tipi, «Quiz in aula»
  in elenco (col titolo del tema se c'è), risultato «Quiz in aula finito» con l'icona dell'aula e niente riga doppia.
  Prova VERA su staging (via di Hiro): quiz creato dal web con Playwright headless (sessione salvata del titolare
  `tests/e2e/.auth/owner.json`, script `aula.cjs` nello scratchpad: create / click «Inizia» / «Mostra la risposta» /
  «Termina il quiz»), argomento 2, una alla volta, 10 domande, codice BLKCBE: link `…:///aula-live/BLKCBE` → join
  «Ci sei, Sofia · 1 in classe», domanda vera, risposta, «Giusta!» al reveal, rientro dopo un riavvio, fine «1 di 10»
  con la piantina, sessione `AULA` salvata (1 giusta, 10 totali) e visibile nello storico e nel risultato. Codice
  scaduto e lezione inesistente provati col server vero; `APP_BLOCKED`, `OTHER_COMPANY` e `SESSION_ENDED` con una
  forzatura locale (ref `refs/hiro/025-errori-aula-mock-blob`, codici BLOCK1/ALTRA1/FINE11, MAI in commit).
  HIRO_SHOT in `/tmp/hiro-anteprime/025/` e `.hiro-backup/025/fase6/`.
  Dopo la fase 6 (commit 685f490, Hiro 19/12): gli errori dell'Aula non usano più il telefono con la spunta verde
  (icona del successo). Icone già in uso, campo `art` di `aulaErrorCopy`: clessidra per codice scaduto e quiz finito,
  `barriera-grande` per altra autoscuola, app bloccata e il resto. HIRO_SHOT `/tmp/hiro-anteprime/025/errori-aula.png`
  (copie in `~/Developer/reglo/.hiro-backup/025/fase6-icone/`).
  Fase 7 (19/12): documenti. Nuovo `docs/features/aula-app.md`; `quiz-theory.md` (teoria in app, link all'Aula);
  `docs/INDEX.md`; `docs/impact-map.md` (Quiz Teoria, Associazione istruttore, sezione Reglo Aula); tabella «Un
  concetto = una sola icona» di `docs/design-system.md` (clessidra, barriera, icona dell'Aula).
  Build di prova (19/12, sera): Release locale di PRODUZIONE (`app.reglo.it/api`), compilata con `xcodebuild` senza
  installare, poi installata con `devicectl` sull'iPhone 12 (5937A09E…). Associated Domains attivato a mano sull'App
  ID; il Mac non ha account in Xcode, quindi firma manuale col profilo Development «Reglo mobile dev Aula» (UUID
  5f7c56a0…, scade il 19/12/2027, certificato Apple Development BBF2D478…) solo nella Release del target. Dopo
  l'installazione `project.pbxproj` è tornato com'era (Automatic, copia in `.hiro-backup/025/`). Bundle senza
  «staging» né «FORZATURA»: i 30 file locali di `app/dev` e `src/dev` sono stati parcheggiati in
  `.hiro-backup/025/parcheggio-build/` durante la build e rimessi identici (md5). Entitlement firmato:
  `applinks:app.reglo.it`; AASA di app.reglo.it con appID `9Q22XT467J.com.tiziano.developer.reglo-mobile`.
  Allievo per la prova: tiziano@prova.ig (Autoscuola Reglo, fase Teoria, posto quiz, Aula accesa).
- **In corso**: niente: piano chiuso (7/7).
- **Prossimo passo**: Tiziano prova sull'iPhone 12 il QR dell'Aula aperto dalla fotocamera di sistema e lo scanner
  dentro Quiz → «In aula».
- **Aperto**:
  - L'universal link vero (fotocamera di sistema → app) si prova solo con una build nativa nuova: il binario sul
    simulatore non ha l'entitlement (provato il percorso dello schema dell'app, che passa dallo stesso
    `+native-intent`). Per la build: l'App ID deve avere la capability Associated Domains nel profilo Apple.
  - La scansione vera col QR non è provata: il simulatore non ha la fotocamera.
- **Decisioni (dopo la fase 6)**:
  - Hiro 19/12: le non risposte restano «senza risposta» nell'app (sul web contano come errori): più chiaro per
    l'allievo.
  - Hiro 19/12: sugli errori dell'Aula mai il telefono con la spunta verde; si riusa un'icona esistente (clessidra =
    tempo passato, barriera = ingresso chiuso), niente icone nuove né l'auto con la «L».
- **Decisioni**:
  - Fase 6, confermate da Hiro: trofeo con le sbagliate al massimo al 10%, niente X nella correzione EXAM, tessere 64.
  - Fase 6: «In aula» = scanner prima (stessa esperienza dell'istruttore), il foglio è il ripiego a mano; un errore
    nel foglio resta sotto il campo, dalla pagina (scanner e link) è un momento a tutta pagina con una sola azione.
  - Fase 5: fine LIVE col trofeo se le sbagliate sono al massimo il 10%, altrimenti la piantina (stessa regola
    dell'esito del quiz); nella correzione EXAM niente X (come la tavola 9, si esce con «Fatto»); tessere a 64 come
    nel quiz (la tavola diceva 60: stesso componente, stessa misura); nel foglio, oltre alla tavola 7, il secondario
    «Scansiona il QR» (richiesta di Tiziano); errore del join nel foglio, la pagina parte solo a join riuscito.
  - Hiro 19/12 (durante la fase 5): gli universal link dell'Aula (B2) sono IN PRODUZIONE, `app.reglo.it` serve già
    AASA e assetlinks (sezione «B2 — cosa deve mettere l'app» del piano 010). Da mettere nella build unica (config
    nativa, niente OTA): iOS `expo.ios.associatedDomains: ["applinks:app.reglo.it"]`; Android `expo.android.intentFilters`
    con `VIEW`, `autoVerify: true`, categorie `BROWSABLE` + `DEFAULT`, `https`, host `app.reglo.it`, `path: /aula-live` e
    `pathPrefix` `/aula-live/`, `/en/aula-live/`, `/it/aula-live/`. Codice = ultimo segmento del percorso
    (`/aula-live/ABC123` → `ABC123`); `/aula-live` senza codice apre «Entra in aula»; `cover-render` si ignora; poi
    `POST …/aula/live/{code}/join`. Lo STESSO parsing per lo scanner QR in app (`src/aula/aulaCode.ts`). Il
    collegamento del link (fase 6) va con `+native-intent` e `ios/` rigenerata (CLAUDE.md, `expo prebuild`).
  - Hiro 19/12 (via alla fase 4): per la fase 6 le route dell'Aula (`/api/autoscuole/aula/live/[code]/join|state|
    answer|presence`) e lo storico «Quiz in aula» (`recentSessions` con `mode: "AULA"`) sono GIÀ in prod e su staging
    (sezione C del piano 010): non aspettano il backend. Resta in attesa solo il link diretto dal QR (B2, universal
    link).
  - Tiziano 19/12, CAMBIO per la fase 6 (si fa dopo la modifica della barra del quiz): non più «QR solo con la
    fotocamera di sistema». Nella sezione Quiz serve anche la scansione del QR dell'Aula dall'app, con lo STESSO
    scanner del QR dell'istruttore (`src/components/InstructorQrScanner.tsx`, stesso componente e stessa esperienza,
    niente scanner nuovo). Il QR porta il link pubblico dell'Aula (`…/aula-live/CODICE`): l'app ne estrae il codice e
    chiama `POST /api/autoscuole/aula/live/[code]/join` (contratto 010 §C). Messaggi chiari per 403 `APP_BLOCKED`, 404
    (codice scaduto) e `OTHER_COMPANY`. Restano anche gli universal link (fotocamera del telefono → app): il B2 è in
    pubblicazione, i path esatti e cosa mettere in `associatedDomains`/`intentFilters` li passa Hiro. Se serve un
    formato del QR diverso, dirlo a Hiro.
  - Tiziano 19/12, dopo la fase 4: nel quiz la barra di avanzamento si muove al tocco di «Avanti» (passaggio alla
    domanda dopo), non alla risposta, in tutte le modalità; animazione veloce e morbida sul thread UI. Lo
    `scrollToEnd` dopo la risposta resta com'era.
  - Build di prova (Hiro 19/12, CORRETTO): telefono = iPhone 12 (`devicectl` 5937A09E-4B07-513B-8691-21CEE0716E09,
    UDID hardware per `expo run:ios --device` 00008101-00091C842E0B001E), NON il 16 Pro. Build Release locale di
    PRODUZIONE (app.reglo.it, scelta di Tiziano), prova con un allievo di «Autoscuola Reglo». Installazione diretta
    con `xcrun devicectl device install app --device 5937A09E-… <Reglo.app>`, senza link. Prima `xcrun devicectl list
    devices` deve dirlo «available».
  - Tiziano 19/12 sulle tavole: temi dietro il SELETTORE «Studia | Schede» (segmentato vero col binario grigio,
    trascinabile, indicatore sul thread UI, contenuto in dissolvenza 150–200 ms, viste montate, niente salti
    d'altezza); ricerca dei 229 temi SÌ (barra stile Airbnb, apertura morbida, risultati in dissolvenza, stato
    vuoto curato); lezione, fogli e quiz in Aula approvati. Tavole copiate in `~/Developer/reglo/.hiro-backup/025/`.
  - Niente verifiche a fotogrammi: codice giusto e controllo veloce sul simulatore.
  - Hiro 19/12, CAMBIO: lo storico dell'Aula NON è più rimandato. A fine quiz `/quiz/stats` ha in `recentSessions`
    una voce `mode: "AULA"` (passed null, correctCount, wrongCount, totalQuestions, topic, vuote in skippedCount),
    apribile con `/quiz/sessions/[id]`, etichetta «Quiz in aula», non conta nelle simulazioni d'esame (va nella
    fase 6). Aula: errori per `code` (403 APP_BLOCKED su tutte e quattro le route, OTHER_COMPANY, 404, 401) con
    stati curati; `rev` nello snapshot e 204 se non cambia niente. Universal link (B2) non ancora: codice o QR.
  - Nelle worklet di Reanimated niente funzioni JS normali (`ab()`): calcolate fuori, sennò l'app si chiude
    (SIGABRT sul thread UI, nessun errore JS nel log).
  - Niente home «Teoria» separata: la teoria vive nell'argomento come sul web, senza doppioni.
  - Lezione in verticale a sezioni (non a passi orizzontali): sul telefono scorrere è il gesto nativo e lo zoom resta
    semplice.
  - Quiz in aula senza nome da scrivere: l'allievo è collegato.
  - Fogli da fogli per «Ripassa il tema» (§4.1).
- **File toccati**: questo piano; `src/types/regloApi.ts` (tipi teoria); `src/services/regloApi.ts` (fase 3);
  `src/hooks/queries/{useTheory,useQuiz}.ts`; `src/screens/AllievoTheoryHomeScreen.tsx`; `src/components/theory/*`;
  `src/screens/teoria/*` (`sample/` tolta in fase 3; `TheoryReviewSheet` in fase 4); `src/stores/{theorySheetStore,quizHintStore}.ts`; `src/components/theory/ReviewTopicRow.tsx`; `src/screens/{QuizSessionScreen,QuizResultsScreen,QuizHomeScreen}.tsx`, `src/screens/quiz/quizUi.tsx`; `app/(tabs)/home/{quiz-hint,teoria-ripasso}.tsx`;
  `src/screens/quiz/{QuizZoomCard.tsx,quizNav.ts,SchedePage.tsx}`; `src/screens/{SchedaGridScreen,TopicListScreen}.tsx`;
  `app/(tabs)/home/{_layout,teoria-tema,teoria-segnale,teoria-fonti}.tsx`.
  Fase 5: `app/(tabs)/home/{aula-entra,aula-qr,aula}.tsx`; `src/aula/{aulaCode,useAulaLive}.ts`;
  `src/screens/aula/AulaLiveScreen.tsx`; `src/screens/quiz/QuizChoice.tsx`; `src/stores/aulaStore.ts`;
  `src/utils/hasCameraModule.ts`; `src/components/InstructorQrScanner.tsx`; `src/screens/InstructorLinkScreen.tsx`;
  `assets/web/3d/aula-quiz-classe-3d.png`; tipi e funzioni Aula in `src/{types,services}/regloApi.ts`.
  Fase 6: `app.json`; `app/+native-intent.tsx`; `app/_layout.tsx`; `src/aula/{aulaCode,useAulaLive,pendingAulaLink}.ts`;
  `src/screens/aula/AulaLiveScreen.tsx`; `src/screens/AllievoTheoryHomeScreen.tsx`; `src/hooks/queries/useTheory.ts`;
  `src/screens/teoria/{TheoryTopicScreen,TheoryReviewSheet}.tsx`; `src/screens/{QuizResultsScreen,QuizHomeScreen}.tsx`;
  `src/screens/quiz/quizUi.tsx`; `src/types/regloApi.ts`; `ios/` rigenerata (ignorata da git).
