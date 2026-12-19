# 024 — App quiz allievo: carosello «Comincia a studiare» e fluidità di ogni schermata

Richiesta di Hiro (Tiziano, 19/12/2026). Priorità: fluidità, UX, identico ad Airbnb. Niente misure a fotogrammi:
codice giusto + un controllo veloce sul simulatore.

## Obiettivo

1. Bug del carosello della Home teoria: toccando il 2° argomento quello schizza al primo posto mentre il dettaglio
   si sta aprendo. Il riordino resta, ma non si deve vedere e lo zoom non deve mai puntare a una card spostata.
2. Ripasso ricorsivo dell'app quiz allievo (Home teoria, Tutti gli argomenti, capitolo, schede d'esame,
   Esercitazione / Ripassa gli errori / domande del capitolo (sessione), Simulazione d'esame e risultati, suggerimento):
   skeleton → dati senza scatti né salti col sistema unico; con cache niente skeleton né cascata; transizioni
   zoom / foglio / push come da §4.1.
3. IPA development (iPhone 12 + 16 Pro) sullo stesso sito Vercel `reglo-prova-ff6db2a2`, link verificato.

## Fasi

1. Carosello: riordino a dettaglio aperto (carosello coperto) e zoom di ritorno coerente.
2. Ripasso skeleton e transizioni di tutte le schermate del quiz allievo.
3. Pulizia disco, controllo sul simulatore, IPA e pubblicazione sul sito Vercel.

## Stato

- **Fatto**:
  - Fase 1: `SchedaGridScreen` salva l'ultimo argomento solo a `transitionEnd` di apertura (prima: al montaggio,
    cioè durante lo zoom); la Home, coperta, riporta il carosello all'inizio senza animazione quando cambia
    l'ultimo argomento (`Carousel listRef`). Typecheck pulito; controllo sul simulatore rimandato alla fase 3
    (un solo giro di simulatore per tutto il piano).
  - Fase 2 (19/12/2026), typecheck pulito, nessuna prova sul simulatore (fase 3):
    - `Cascade still` (nuova prop di `reveal.tsx`): dati in cache al primo disegno = niente ossi né cascata.
      Usata in «Tutti gli argomenti», `SchedePage` (capitolo e Simulazione d'esame) e risultati.
    - Home teoria: `Carousel itemWidth` (lo scatto combacia con le card da 118/200); callback stabili per card del
      carosello e tessere di «Allenati» (memo efficaci); «Da migliorare» precarica il capitolo prima del push.
    - «Tutti gli argomenti»: i numeri senza cache entrano con `GrowIn` (prima comparivano sopra la griglia e la
      spingevano giù); griglia degli ossi in flusso; `onPressIn` stabile.
    - `SchedePage`: `Cascade` su tutta la pagina, il testo della barra in fondo sfuma dagli ossi (prima di botto);
      ossi della griglia quanti le schede (`count`, dalla lista in cache): «Domande a caso» non salta più giù e
      entra coi dati; `onTile`/`onPressIn` stabili (scegliere una scheda non ridisegna la griglia).
    - Domanda (Esercitazione, Ripassa gli errori, capitolo, schede, Simulazione): ossi → domanda col sistema unico
      (prima scambio secco), anche passo «N di 30», tempo/errori e riga in fondo; ossi con la riga «Scheda N» se
      c'è; `onChoose`/`openHint` stabili (il tempo della simulazione ridisegnava la domanda ogni secondo);
      immagini con `FadeImage` (expo-image) e la successiva precaricata nella stessa cache; prova vuota (ripasso
      senza domande) = momento «Niente da ripassare» invece dello skeleton infinito.
    - Fine prova: risultato letto sotto i puntini di «Vedi com'è andata» (max 2,5 s), la pagina entra piena.
      `useQuizPrefetch` ora torna la promessa.
    - Risultati: «Da rivedere» è sempre lo stesso `CascadeItem` (prima due rami: gli ossi sparivano di botto);
      miniature con `FadeImage`; `openWrong` stabile. Foglio «Perché?»: immagine con `FadeImage`.
    - Aperture (§4.1), invariate e confermate: card carosello/argomenti → zoom (foto piatta); «Simulazione
      d'esame» (bottone di `ExamHero` e riga-card) → push (bottone; la miniatura 3D della riga-card non ha le
      proporzioni della copertina); tessere «Allenati», «Da migliorare», «Le ultime prove» → push; scheda
      superata → push dei risultati; «Perché?» e domanda sbagliata → form sheet.
- **In corso**: —
- **Prossimo passo**: fase 3 (aspetta il via di Hiro). Da guardare in particolare sul simulatore: l'apertura
  delle schede d'esame col push (bersaglio `Link.AppleZoomTarget` senza sorgente), lo scatto del carosello, il
  ritorno dallo zoom dopo il riordino, la fine prova (puntini → risultato pieno). Restano noti e non toccati:
  titolo del capitolo `' '` senza cache della lista (caso solo a freddo da link diretto); etichetta
  «Inizia» → «Riprendi» della CTA che cambia senza dissolvenza quando c'è una scheda in corso e i dati arrivano.
  Fase 3: `uptime` e `df -h /`; liberare solo DerivedData vecchi e build intermedie (MAI
  `~/Developer/reglo/.hiro-backup/023/`); un simulatore e un Metro, poi spenti; prova veloce del carosello
  (tocco sul 2° argomento, ritorno) e delle schermate toccate; IPA con lo stesso metodo del piano 023 (profilo
  development «*», entitlements senza push, `codesign`, zip `Payload/`), deploy su `reglo-prova-ff6db2a2` con
  percorso casuale nuovo (`ota-site/` in `.hiro-backup/023/`, `ota-path.txt`), verifica HTTPS 200 e content-type,
  stampa del link.
- **Decisioni**: soluzione (a) del brief: è la più semplice (nessuna animazione nuova, lo zoom di ritorno trova
  la card al suo posto nuovo, primo e in vista); la (b) chiederebbe un'animazione di posizione in una FlatList
  orizzontale (layout animation, vietata da §4.4) e farebbe muovere la Home sotto gli occhi.
  Fase 2: `Cascade still` opzionale (non cambia le altre schermate dell'app); le Home restano con la loro entrata
  approvata (piano 023 M). Risultato letto prima di navigare (§4.3.7: dati da un prefetch avviato al tocco).
- **File toccati**: questo piano; `CLAUDE.md`; `docs/design-system.md`; `docs/features/quiz-theory.md`;
  `src/components/v2/Section.tsx`, `src/components/v2/reveal.tsx`, `src/hooks/queries/useQuiz.ts`,
  `src/screens/SchedaGridScreen.tsx`, `src/screens/AllievoTheoryHomeScreen.tsx`, `src/screens/TopicListScreen.tsx`,
  `src/screens/quiz/SchedePage.tsx`, `src/screens/QuizSessionScreen.tsx`, `src/screens/QuizResultsScreen.tsx`,
  `app/(tabs)/home/quiz-hint.tsx`.
