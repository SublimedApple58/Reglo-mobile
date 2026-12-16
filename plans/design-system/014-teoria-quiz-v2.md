# 014 — Teoria e Quiz dell'allievo, da zero nel design system v2

Richiesta di Tiziano (16/12/2026, via Hiro, in autonomia: niente approvazioni intermedie, solo commit locali,
MAI push/OTA/prod). Rifare da zero Home teoria (`AllievoTheoryHomeScreen`), Quiz (`QuizHomeScreen`), capitoli,
svolgimento della domanda, risultati e tutto ciò che si apre da lì, ricorsivamente.

Regole date:
- v2 copiato 1:1 da Airbnb (misure col righello, testo 400, semibold solo nei titoli, CTA nera `#222`; lime
  con testo scuro solo nella barra fissa in fondo dell'azione chiave), una sola protagonista per schermata,
  niente pillole/eyebrow, niente card fluttuanti, icone 3D solo dove hanno senso e riusando le esistenti.
- Navigazione zoom/foglio/push motivata (§4.1); ZOOM ovunque ha senso (card capitolo/simulazione → quiz,
  risultato → riepilogo), ritorno dello zoom verificato sul simulatore caso per caso.
- Fluidità prima di tutto: al tocco prima l'animazione, poi il contenuto (non urgente, in dissolvenza); dati in
  cache e prefetch prima del tocco; niente fetch al tocco; skeleton `Cascade`; liste montate; 200–300 ms, niente
  overshoot. Feedback giusto/sbagliato curato con haptic. «Da far venire voglia di fare quiz».
- Scelte dubbie: cercare schermate Airbnb (Experiences, wishlist, recensioni, check-in) e prendere da lì.
- Ogni schermata presentabile: screenshot in `/tmp/hiro-anteprime/teoria-quiz/wip/` + riga `HIRO_SHOT`.
- Alla fine: simulatore acceso con Metro, loggato come allievo con la teoria attiva, app aperta sul Quiz;
  tavole prima|dopo in `/tmp/hiro-anteprime/teoria-quiz/` e riepilogo di cosa provare.

## Fasi

1. Inventario delle funzioni di oggi (nessuna deve sparire) + catture «prima» di ogni schermata.
2. Riferimenti Airbnb e mappa del nuovo flusso (quali schermate, come si apre ognuna, cosa resta dove).
3. Home teoria + Quiz (ingresso): protagonista, capitoli, simulazione, numeri; zoom verso il quiz.
4. Svolgimento della domanda (pratica, simulazione, schede): risposta, feedback con haptic, avanzamento, uscita.
5. Risultati e riepilogo (zoom), errori da ripassare, argomenti/schede/griglia e i loro fogli.
6. Skeleton, prefetch, verifica fluidità e zoom sul simulatore, tavole prima|dopo, docs, stato finale del simulatore.

## Inventario (fase 1) — funzioni che devono restare

Flusso vivo tutto nello stack della Home (tab «Quiz» per l'allievo in TEORIA). La vecchia tab `quiz` è spenta
(`showQuizTab = false`): `QuizHomeScreen`/`QuizChaptersScreen` non si raggiungono.

- **Home teoria**: capsula «Tutti gli argomenti»; fascicolo da completare (GrowIn); protagonista = esame con data
  (countdown → schede d'esame) o «Comincia/Continua a studiare» (ultimo argomento in memoria); tessere
  Simulazione (schede d'esame) ed Esercitazione (30 domande, PRACTICE); promo «Riprendi da qui» e «Ripassa le
  domande che hai sbagliato» (REVIEW, solo con errori); «I tuoi numeri» (% giuste, quiz fatti, argomenti x/26);
  «Da migliorare» (capitoli deboli → capitolo); pull-to-refresh.
- **Argomenti** (`topic-list`): «x di 252 schede completate», numeri, un capitolo per riga con icona, schede fatte,
  % giuste.
- **Capitolo** (`scheda-grid`): numeri (schede, superate, correttezza), griglia schede con stato (Da fare, In corso,
  N errori, Superata); superata → risultati; le altre → avvia/riprende la scheda (SCHEDA); salva l'ultimo argomento.
- **Schede d'esame** (`exam-schede`): «Simula l'esame di teoria, a tempo», stessi numeri e griglia (SCHEDA_ESAME).
- **Domanda** (`quiz-session`): X con conferma nativa (abbandona); timer a scendere (esame, rosso ≤ 60 s, a 0
  chiude) o a salire (scheda); contatore i/N; % giuste dal vivo; serie «di fila» (≥ 3); immagine; risposta con
  gesto o bottoni Vero/Falso; haptic giusto/sbagliato; esito con risposta giusta e spiegazione (modale con HTML);
  esame senza esito, avanti da solo; scheda/esame bocciati al 4° errore («NON IDONEO») → risultati; ripresa
  delle schede dalle risposte già date; fine → risultati.
- **Risultati** (`quiz-results`): esito (Idoneo/Non idoneo, Promosso, Esercitazione completata), punteggio,
  sbagliate/giuste/saltate, durata, risultati per capitolo, risposte errate apribili (immagine + spiegazione,
  «Sbagliato N volte», «N errori ancora da correggere»), Torna alle schede, Nuova simulazione/esercitazione,
  Ripeti errori/Ripassa ancora, Torna alla home.
- **Solo nella vecchia tab** (da recuperare dove ha senso): prontezza all'esame (`readinessScore`), sessioni
  recenti, modalità CHAPTER (domande a caso di un capitolo).
- **Difetti trovati**: chiudere la spiegazione fa anche avanzare la domanda (`stopPropagation` senza `()`);
  «Torna alle schede» dopo una scheda finita porta alla Home (la sessione era un `replace`); nella ripresa la
  domanda dopo non salta quelle già date; niente cache né prefetch (ogni schermata rifà il fetch); «verra» senza
  accento. Catture «prima»: `/tmp/hiro-anteprime/teoria-quiz/prima/`.

## Mappa del nuovo flusso (fase 2)

Riferimento Airbnb: recensione a passi (freccia/X, titolo-domanda grande, scelte a tessera, barra di avanzamento
sottile sopra la CTA «Avanti» in fondo, pagine che scorrono in orizzontale ~250 ms) e pagina finale (titolo al
centro, una card, «Fatto» nero) — `/tmp/hiro-anteprime/notte-1612/1-passi…png`, `8-pagina-finale…png`; esperienze
(card con foto che si apre con lo zoom, barra fissa in fondo con l'azione); wishlist (griglia a 2 colonne).

- **Home Quiz**: capsula e fascicolo come oggi; UNA protagonista = card zoom «Simulazione d'esame» (foto calda con
  l'esame 3D; sotto: data dell'esame/countdown o «30 domande · 20 minuti», prontezza se c'è) → **zoom** sulla
  pagina Schede d'esame. «Continua a studiare»: carosello di card zoom dei capitoli (ultimo argomento per primo) →
  **zoom** sul capitolo. Righe-card «Esercitazione · 30 domande a caso» e «Ripassa gli errori» (solo con errori) →
  push sulla domanda. «I tuoi numeri», «Da migliorare», nuove «Ultime prove» (sessioni recenti) → push risultati.
- **Argomenti**: griglia wishlist a 2 colonne di card zoom (icona del capitolo su fondo caldo) → **zoom** sul capitolo.
- **Capitolo / Schede d'esame** (stessa pagina `ZoomDetail`): copertina, titolo, riga grigia, numeri, griglia schede
  come il calendario di Airbnb: toccare una scheda la SCEGLIE (filo nero), la barra fissa in fondo (lime, azione
  chiave) dice «Inizia la scheda 5» / «Riprendi la scheda 5»; scheda superata → risultati. Nel capitolo anche la
  riga «Domande a caso del capitolo» (CHAPTER, recuperata).
- **Domanda**: push a pagina intera, si apre SUBITO con lo skeleton e la sessione parte dietro (niente attesa sul
  bottone). Testata: X, «3 di 30», a destra timer (esame) / errori (scheda) / % giuste. Immagine su riquadro
  grigio, domanda 22/600, due tessere «Vero» «Falso». Pratica: esito sulle tessere (verde/rosso Airbnb, icona),
  haptic, riga «Giusto · 3 di fila» / «La risposta giusta è Falso», «Perché?» apre la spiegazione in form sheet;
  esame: tessera scelta col filo nero e avanti da solo. Barra sottile + «Avanti» nel footer. Passaggio di domanda:
  scorrimento orizzontale 250 ms senza rimbalzo. Il gesto «trascina per rispondere» sparisce: la funzione
  (rispondere) resta con le tessere, più chiare e da un tocco.
- **Risultati**: pagina finale Airbnb: icona 3D (trofeo / piantina / esame), titolo («Scheda superata», «Non
  superata», «Esercitazione finita»), punteggio, riga grigia (errori · durata); per capitolo; «Le risposte da
  rivedere» (riga → foglio con immagine, risposta giusta, spiegazione); footer: «Fatto» nero + «Ripassa gli errori»
  secondario (o «Nuova esercitazione»). Aperti da una scheda superata o da «Ultime prove» = zoom/push.
- **Dati**: react-query con cache persistita per capitoli, numeri, schede e risultati; la Home precarica schede
  d'esame, argomenti e ultimo capitolo; il capitolo si precarica alla pressione.

## Stato

- **Fatto**: fase 1 (inventario + catture «prima»), fase 2 (mappa del flusso), fase 3 (Home Quiz con la card
  zoom «Simulazione d'esame», carosello e griglia dei capitoli con lo zoom, pagina capitolo/schede d'esame con la
  barra lime in fondo; dati in `useQuiz.ts` con cache persistita e prefetch). Zoom card → schede d'esame
  verificato col video (andata e ritorno col gesto, `/tmp/hiro-anteprime/teoria-quiz/zoom/`).
- Fase 4 fatta: `QuizSessionScreen` riscritta (si apre subito con lo skeleton e avvia la prova dietro; tessere
  Vero/Falso; allenamento con esito verde/rosso + haptic + «Perché?» in form sheet; esame con scelta e «Avanti»,
  tempo in alto; ripresa delle schede; 4° errore = fine; uscita con conferma e niente gesto dal bordo; immagine
  dopo precaricata e decodificata). Corretti: «Perché?» non fa più avanzare; «verrà».
- Fase 5 fatta: `QuizResultsScreen` = pagina finale Airbnb (trofeo/piantina/libri, titolo, perché, numeri,
  per capitolo, «Da rivedere» → foglio con immagine/risposta/spiegazione, «Allenati ancora», «Fatto»; coriandoli
  e haptic se superata). «Fatto» torna alla pagina da cui si è partiti, già aggiornata (invalidazione).
  Aperture: scheda superata e «Le ultime prove» → push (righe/tessere senza un elemento piatto che diventi la
  pagina, §4.1); domanda sbagliata → form sheet.
- Fase 6 fatta: skeleton controllati con forzatura locale (tolta, mai in commit; corretti i margini della Home),
  zoom verificati a video andata e ritorno (card esame, carosello capitolo, griglia argomenti; freccia e
  trascinamento), tavole prima|dopo in `/tmp/hiro-anteprime/teoria-quiz/NN-*.png`, docs aggiornate.
- **In corso**: niente. Piano chiuso in locale (nessun push).
- Coda fatta (16/12/2026): avvio senza logo grigio da solo prima dell'Agenda (`a8e1ade`: la splash nativa resta
  finché l'app è disegnata e sfuma direttamente sull'app; tavola `/tmp/hiro-anteprime/avvio/avvio-prima-dopo.png`);
  codice quiz REG-975 nel Profilo allievo (`97633e7`, sezione «Sala quiz», 3+3, copia al tocco; prod aspetta il
  backend REG-975, senza il campo la riga non compare; tavola `/tmp/hiro-anteprime/codice-quiz/codice-quiz.png`).
- **Prossimo passo**: prova a mano di Tiziano; rilascio solo su sua richiesta.
- **Decisioni**: account di prova SOLO su staging `sofia.teoria@example.test` (password condivisa di staging,
  TEORIA, posto quiz; creato 16/12, pulizia annotata in `~/Developer/reglo/.hiro-backup/`); il gesto di
  trascinamento sparisce (le tessere fanno la stessa cosa); la vecchia tab quiz resta spenta e non si tocca.
- **File toccati**: `src/hooks/queries/useQuiz.ts`, `src/screens/quiz/{quizUi.tsx,quizNav.ts,QuizZoomCard.tsx,
  SchedePage.tsx}`, `AllievoTheoryHomeScreen.tsx`, `TopicListScreen.tsx`, `SchedaGridScreen.tsx`,
  `ExamSchedeListScreen.tsx`.
