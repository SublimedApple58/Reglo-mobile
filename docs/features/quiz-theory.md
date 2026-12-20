# Quiz Teoria Patente (Mobile)

Quiz ministeriali per la teoria della patente. Tab "Quiz" condizionale per studenti quando `quizEnabled` è attivo per la company.

## Feature Gate

- Hook: `src/hooks/useQuizEnabled.ts` — chiama `regloApi.getAutoscuolaSettings()`, legge `settings.quizEnabled`
- Tab visibile solo per `isStudent && quizEnabled`
- Pattern identico a `useStudentNotesEnabled`

## Screens

### QuizHomeScreen (`src/screens/QuizHomeScreen.tsx`)
- Due CTA affiancate: "Simulazione" (EXAM, gradient pink) e "Esercitazione" (PRACTICE, outline bianco)
- Stats card: readinessScore, examPassRate, totale esami
- Libreria Argomenti → avvia CHAPTER mode
- CTA "Rivedi Errori" → avvia REVIEW mode
- Sessioni recenti (ultime 5) con label differenziata per mode

### QuizSessionScreen (`src/screens/QuizSessionScreen.tsx`)
- Top bar: progresso, timer (EXAM), badge mode (Simulazione/Esercitazione/In corso)
- Card domanda con immagine opzionale
- Bottoni VERO/FALSO

**Comportamento per mode:**
| | EXAM (Simulazione) | PRACTICE (Esercitazione) | CHAPTER / REVIEW |
|---|---|---|---|
| Feedback | Nessuno, auto-advance dopo 350ms | Immediato (banner + hint) | Immediato (banner + hint) |
| Timer | 20 min | No | No |
| Auto-fail | > 3 errori → overlay "Simulazione terminata" | No | No |
| Score % | Nascosto | Visibile | Visibile |
| Pallini | Neutri (rosa chiaro, no verde/rosso) | Verde/rosso | Verde/rosso |
| Badge header | "Simulazione" (rosso) | "Esercitazione" (verde) | "In corso" (verde) |

### QuizResultsScreen (`src/screens/QuizResultsScreen.tsx`)
- Hero: pass/fail per EXAM, "Esercitazione completata" per PRACTICE (cerchio primary)
- Punteggio e tempo
- Breakdown per capitolo con progress bars
- Lista risposte sbagliate espandibili con hint
- Azioni: "Nuova simulazione" (EXAM) / "Nuova esercitazione" (PRACTICE), ripeti errori, torna alla home

## Pagine della Home TEORIA in v2 (piano 004 fase 5, 14/12/2026) — SUPERATO dal piano 014, sotto
- `TopicListScreen` («Studio per argomento»): `PushPage`, numeri in `StatBox`, un capitolo per `RowCard` (icona del capitolo, «Capitolo N · x/y schede · %»).
- `SchedaGridScreen` (schede di un capitolo) ed `ExamSchedeListScreen` («Schede d'esame»): `PushPage`, `StatBox`, griglia `SchedeTiles` (esportata da `SchedaGridScreen`): riquadri bianchi col filo, numero e stato a parole; superata = grigio pieno con spunta, errori in rosso. Logica di avvio scheda e risultati invariata.
- `QuizSessionScreen` e i risultati restano com'erano (schermo intero).

## Teoria e Quiz v2 (piano `plans/design-system/014-teoria-quiz-v2.md`, 16/12/2026)

Rifatti da zero in design system v2, come Airbnb. Le schermate vivono nello stack della Home allievo
(`app/(tabs)/home/…`): le vecchie `QuizHomeScreen`/`QuizChaptersScreen` restano nascoste, da non estendere.

**Mappa** (apertura motivata, §4.1):
- Home teoria (`AllievoTheoryHomeScreen`, variante **C3** del piano 015, 16/12/2026): niente titolo grande
  (`TabPage` senza `title`, come Viaggi di Airbnb) e MAI la card del fascicolo.
  - **Esame fissato** (`theoryExamAt` di `useStudentPhase`): card protagonista `ExamHero` («Tra N giorni» / «Domani» /
    «Oggi», «Esame di teoria», la data, il calendario 3D `ExamCalendar` coi giorni scritti sopra, «Sei pronto al X%»
    con la barra, bottone nero «Simulazione d'esame» → push delle schede d'esame); poi il carosello.
  - **Esame non fissato**: in cima il carosello «Continua/Comincia a studiare» (ZOOM → capitolo), subito sotto la
    riga-card «Simulazione d'esame · 30 domande · Sei pronto al X%» (push delle schede d'esame).
  - «Allenati»: tessere come i Servizi di Airbnb (Esercitazione, Ripassa gli errori solo se ci sono errori, Tutti
    gli argomenti → push); «I tuoi numeri»; «Da migliorare» e «Le ultime prove» (push).
  - Icone 3D in stile Airbnb (`QUIZ_ART`, capitoli 1–3; §1.6 del design system).
- Capitolo (`SchedaGridScreen`) e Simulazione (`ExamSchedeListScreen`): una pagina sola `quiz/SchedePage`
  (copertina che riceve lo zoom, numeri, griglia «Schede» a parole, barra fissa in fondo come la prenotazione di
  Airbnb: «Scheda N» a sinistra, CTA lime «Inizia/Riprendi» a destra, unico uso del lime; l'etichetta cambia in dissolvenza, `Button fadeLabel`, e mentre arrivano le schede la CTA resta lime). Capitolo aperto a freddo senza la lista degli argomenti in cache: ossi del titolo e della riga grigia, poi il testo in 200 ms (`useReveal`). Tessera superata → push dei risultati.
- Domanda (`QuizSessionScreen`, push, niente gesto indietro, X con conferma nativa): si apre subito con lo skeleton e
  avvia la prova dopo la transizione; tessere Vero/Falso. Allenamento: esito subito (colori della sala quiz web, design-system §1.1: giusta lime chiaro + testo lime scuro, sbagliata rosa + testo rosso, senza icone; piccolo
  scossone sull'errore, haptic successo/errore, «N di fila»), «Perché?» → form sheet `quiz-hint`. Esame/scheda
  d'esame: scelta modificabile, «Avanti», tempo in alto (rosso nell'ultimo minuto, a 0 consegna). Scheda di capitolo:
  4° errore = fine. Ripresa dalla prima domanda senza risposta. Passaggio fra domande: solo transform/opacity, immagine
  dopo già decodificata.
- Com'è andata (`QuizResultsScreen`): pagina finale (trofeo/piantina/libri, titolo, perché, `StatBox`, per capitolo,
  «Da rivedere» → form sheet con immagine, risposta giusta e spiegazione, «Allenati ancora», «Fatto» nero; coriandoli
  e haptic se superata). Dalla fine della prova si arriva con `replace`; «Fatto» torna alla pagina di partenza già aggiornata.

**Dati**: `src/hooks/queries/useQuiz.ts` (react-query con cache persistita: capitoli, statistiche, schede, risultato
con `staleTime: Infinity`), prefetch alla pressione delle card (`useQuizPrefetch`), `useQuizInvalidate` a fine prova.
Rotte: `src/screens/quiz/quizNav.ts`. Icone e parole: `src/screens/quiz/quizUi.tsx` (un concetto = un'icona).
Il `correctRate` del server per capitolo è sulle domande di tutto il capitolo: non si usa, la % si calcola dalle schede.

**Caricamenti e fluidità** (piano `plans/design-system/024-quiz-allievo-fluidita.md`, 19/12/2026):
- Carosello della Home: l'ultimo argomento passa primo solo a capitolo aperto del tutto (`transitionEnd` in
  `SchedaGridScreen`); la Home, coperta, riporta il carosello all'inizio senza animazione. Lo scatto (`Carousel
  itemWidth`) combacia con le card vere da 118/200.
- Argomenti, capitolo, Simulazione e risultati: `Cascade still`. Con i dati in cache la pagina entra già piena
  dentro lo zoom o il push, senza ossi né cascata; senza cache, ossi con la forma vera e dissolvenza.
- «Tutti gli argomenti»: i numeri (solo dopo la prima scheda) senza cache entrano con `GrowIn`, mai sopra la
  griglia di botto.
- `SchedePage`: una `Cascade` per tutta la pagina (anche il testo della barra in fondo sfuma dagli ossi); ossi
  della griglia tanti quante le schede del capitolo (dalla lista in cache); «Domande a caso» entra coi dati.
- Domanda: ossi → domanda, testata e riga in fondo col sistema unico; immagini con `FadeImage` (expo-image,
  la successiva precaricata nella stessa cache); callback stabili (il tempo della simulazione non ridisegna
  più la domanda ogni secondo); prova vuota (ripasso senza errori) = momento «Niente da ripassare», mai skeleton
  infinito.
- Fine prova: il risultato si legge sotto i puntini di «Vedi com'è andata» (max 2,5 s) e la pagina entra piena.

## Teoria nell'app (piano `plans/design-system/025-teoria-e-aula-in-app.md`, 19/12/2026)

25 argomenti, 229 temi, ogni tema con la sua lezione, come la sala quiz del web. Niente home «Teoria» separata:
la teoria vive nell'argomento (argomento = capitolo), senza doppioni.

- **Argomento** (`SchedePage`): selettore «Studia | Schede» (`Segmented` trascinabile + `StudyPager`: viste
  montate, dissolvenza 180 ms, altezza minima = la più alta). «Studia» = griglia dei temi (`TopicCard`,
  `TopicGrid`) con la sua `Cascade` (`still`: in cache niente ossi).
- **Tema** (`home/teoria-tema`, `TheoryTopicScreen`, zoom dalla card): testata che entra al passaggio del titolo,
  blocchi della lezione (`TheoryBlocks`: testo, elenchi, «Ricorda», regole con rimando alle fonti, «Nei quiz»,
  figure `TheoryFigure`, fila dei segnali, vero/falso), Fonti, tema successivo, barra «Quiz del tema» (spenta se il
  tema non ha domande). Lezione verticale a sezioni, non a passi.
- Fogli: segnale (`home/teoria-segnale`, `TheorySignSheet`), Fonti (`home/teoria-fonti`, `TheorySourcesSheet`, col
  fuoco sulla citazione), «Ripassa il tema» (`home/teoria-ripasso`, `TheoryReviewSheet`), tutti `FormSheet`
  (fogli da fogli, §4.1).
- **Ricerca della teoria** (piano 027) in «Tutti gli argomenti» (`TopicSearch`): pillola che si espande a tutto
  schermo sul thread UI (`measure` in `runOnUI`, solo transform/opacità, focus e copertura tab bar a fine corsa).
  Cerca **in locale** su argomenti, temi e domande, gruppi Argomenti / Temi / Domande (3 righe, poi «Mostra tutti»).
  - Motore puro `src/features/theorySearch/`: `text.ts` (minuscole, accenti, apostrofi, parole vuote senza «non»,
    radice leggera, distanza), `engine.ts` (indice inverso radice → elementi, errori 1 da 5 lettere e 2 da 9, ultima
    parola come inizio, bonus frase), `theoryIndex.ts` (argomenti e temi dall'elenco `/quiz/teoria`, righe a chiavi
    stabili), `questions.ts` (domande). Test: `npm run test:theory-search`.
  - Domande: pacchetto `GET /api/autoscuole/quiz/ricerca` (`{version, mediaBase, figures, questions, hints}`, tuple)
    scaricato da `src/services/theorySearchPack.ts` su disco (`documentDirectory/theory-search/<company>.json` +
    ETag; poi solo 304), avviato da `prefetchTheoryOverview`; `APP_BLOCKED` lo cancella. Indice a blocchi da 150.
    Si cerca solo nel testo, dalla terza lettera; le domande degli **argomenti trovati** vengono prima delle altre.
    Ossi solo finché il pacchetto non c'è mai stato.
  - Aperture: argomento → push `scheda-grid`; tema → push lezione; domanda → foglio `home/teoria-domanda`
    (`TheoryQuestionSheet`: figura, «Risposta giusta», «Perché», CTA «Studia il tema»).
  - Ricerche recenti (al massimo 5, AsyncStorage) in `src/services/theorySearchRecent.ts`, sopra «Da riprendere»:
    titolo con «Cancella» (svuota tutto) e una X per riga (`forgetSearch`); la riga tolta sfuma e si chiude sul
    thread UI (`useCollapse`), il resto sale senza salti.
  - Chiusura: il pannello torna sul posto della capsula **a riposo** (`restRef`, misurato alla chiusura, fuori dalla
    scala del tocco) e negli ultimi fotogrammi lascia il posto a una copia esatta della capsula: nessuno scatto finale.
- **Quiz del tema**: `QuizStart` `topic` → `POST /quiz/sessions {mode:"TOPIC", topicId}`; sopra la domanda «Quiz
  del tema · titolo»; risultati «Quiz del tema finito», «Rifai il quiz del tema» e «Torna al tema». Nello storico
  il titolo del tema sta nella riga grigia.
- **«Ripassa il tema»**: riga unica `ReviewTopicRow` (stesso disegno del «Perché?») nel foglio «Perché?», nel
  foglio «La domanda» dei risultati (`wrongAnswers[].theoryTopic`) e, senza spiegazione, sotto l'esito. La lezione
  si precarica appena la risposta è sbagliata.
- **Barra di avanzamento** del quiz: avanza su «Avanti» (`passedCount`), in tutte le modalità.
- **Lezione rifiutata**: `useTheoryTopic` dà `error`/`retry` (niente tentativi sui 4xx); `LessonError` al posto
  degli ossi nella pagina tema e nel foglio (400/404 «Questa lezione non c'è più», `APP_BLOCKED`, «Riprova» solo
  per rete/server). Un tema inesistente fa rispondere il server 400 senza `code`, non 404.

**Dati** (`src/hooks/queries/useTheory.ts`, react-query con cache persistita): `regloApi.getTheoryOverview`,
`getTheoryChapterBundle` (`/teoria/[n]/completo`, tutte le lezioni dell'argomento), `getTheoryTopic`; chiavi sotto
`['quiz', company, 'theory' | 'theory-topic', …]`, così `useQuizInvalidate` rilegge i progressi a fine prova.
Precarichi: elenco dalla Home e col quiz; argomento aperto (a zoom finito) → bundle seminato nella cache dei temi;
pressione di card, risultato di ricerca e «Tema successivo» → lezione + figure su disco (`warmPhoto`).

**Reglo Aula** (tessera «In aula» negli «Allenati», pagina dal vivo, errori, storico «Quiz in aula»):
[aula-app.md](aula-app.md).

## Codice quiz per la sala quiz (REG-975, 16/12/2026)

Nel Profilo dell'allievo (`SettingsScreen`, tab «Profilo») la sezione «Sala quiz» mostra la riga «Codice quiz» col
codice personale a gruppi di 3 («C7N QAT»); al tocco si copia (Clipboard di RN, OTA-safe) con haptic e l'avviso
«Codice copiato». Il codice arriva da `GET /api/mobile/me` → `quizCode` (`MePayload.quizCode`), letto con
`useMyQuizCode` (`useQuiz.ts`, chiave `['me', companyId, 'quiz-code']`, cache persistita). La sezione entra con
`GrowIn` e c'è solo se il server manda il codice: allievo col posto quiz e backend con REG-975 (oggi su staging, non
ancora in prod: con il backend di prod la riga semplicemente non compare). Il codice lo usa la pagina web
`/sala-quiz` della web app (`reglo/docs/features/sala-quiz.md`).

## Routing (vecchia tab, nascosta)

```
app/(tabs)/quiz/_layout.tsx  → Stack + QuizProvider
app/(tabs)/quiz/index.tsx    → QuizHomeScreen
app/(tabs)/quiz/session.tsx  → QuizSessionScreen
app/(tabs)/quiz/results.tsx  → QuizResultsScreen
```

## Context

`src/context/QuizContext.tsx` — tiene in memoria le domande della sessione corrente:
- `session`: `{ sessionId, questions[], mode, timeLimitSec, startedAt }`
- `startSession(data)`: salva sessione
- `clearSession()`: pulisce

## Types

In `src/types/regloApi.ts`:
- `QuizSessionMode`, `QuizChapterProgress`, `QuizQuestion`, `QuizQuestionWithAnswer`
- `StartQuizSessionInput`, `StartQuizSessionResult`
- `SubmitQuizAnswerResult`, `QuizSessionResult`, `QuizStudentStats`

## API Functions

In `src/services/regloApi.ts`:
- `getQuizChapters()`, `startQuizSession()`, `submitQuizAnswer()`
- `completeQuizSession()`, `abandonQuizSession()`
- `getQuizSessionResult()`, `getQuizStudentStats()`

## Dependencies

- `react-native-render-html` — rendering hint HTML

## Files

| File | Purpose |
|------|---------|
| `src/hooks/useQuizEnabled.ts` | Feature gate hook |
| `src/context/QuizContext.tsx` | Session state context |
| `src/screens/QuizHomeScreen.tsx` | Home screen |
| `src/screens/QuizSessionScreen.tsx` | Quiz session screen |
| `src/screens/QuizResultsScreen.tsx` | Results screen |
| `app/(tabs)/_layout.tsx` | Quiz tab (conditional) |
| `app/(tabs)/quiz/_layout.tsx` | Stack layout + QuizProvider |
| `app/(tabs)/quiz/index.tsx` | Route → QuizHomeScreen |
| `app/(tabs)/quiz/session.tsx` | Route → QuizSessionScreen |
| `app/(tabs)/quiz/results.tsx` | Route → QuizResultsScreen |
| `src/types/regloApi.ts` | Quiz types |
| `src/services/regloApi.ts` | Quiz API functions |

## Connected Features

- **Reglo Aula** ([aula-app.md](aula-app.md)): tessera «In aula», storico `mode: "AULA"`, `QuizChoice` condivisa
- **Settings**: reads `quizEnabled` from company settings
- **Backend**: all quiz data from `reglo/` API routes
