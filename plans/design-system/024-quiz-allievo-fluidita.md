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
  - Fase 3 (19/12/2026):
    - Chiusi i due punti noti: CTA «Inizia» → «Riprendi» in dissolvenza (`Button fadeLabel`, `FadeText` 80+80 ms) e
      lime anche mentre arrivano le schede (prima spenta → accesa); titolo del capitolo senza cache = ossi di titolo
      e riga grigia, poi testo in 200 ms sopra gli ossi (`TitleBlock` con `useReveal`), niente più `' '`.
    - Simulatore iPhone 17 Pro (acceso da me, poi spento; Metro non usato): bundle di produzione (Hermes) puntato a
      staging, esportato da una copia pulita di `HEAD` + i tre file della fase (la modifica temporanea non mia in
      `src/utils/onboarding.ts` è rimasta fuori dal bundle). Da allieva in teoria `sofia.teoria@example.test`
      (staging; l'onboarding disponibilità chiedeva i dati: «Configura in seguito», rinvio scritto su staging).
      Visti: carosello (2° argomento → zoom → indietro: diventa primo, carosello all'inizio, zoom di ritorno sulla
      card), Scheda 1 fino a «Vedi com'è andata» (risultato pieno, niente ossi), «Riprendi» dopo l'uscita da una
      scheda, Simulazione d'esame col push, «Tutti gli argomenti». Su staging restano due sessioni quiz di Sofia
      (Scheda 1 non superata, Scheda 2 in corso del Cap. 1). Il simulatore ora è collegato come Sofia (prima
      era un istruttore).
    - IPA: `.app` dell'IPA del piano 023 (nativo invariato da `b8ec9a8`) con il bundle nuovo, rifirmata
      (profilo development «*», `ent-noaps.plist`), pubblicata su `reglo-prova-ff6db2a2` a percorso nuovo
      (`ota-path.txt`; il vecchio spostato in `ota-old/`, risponde 404). HTTPS 200: index `text/html`,
      manifest `application/xml`, IPA `application/octet-stream` (42,8 MB).
- **In corso**: —
- **Prossimo passo**: piano chiuso in locale. Tiziano installa dal link
  `https://reglo-prova-ff6db2a2.vercel.app/<ota-path.txt>/` e prova. Il progetto Vercel si elimina solo quando lo
  chiedono. Niente push né rilascio senza richiesta.
- **Decisioni**: soluzione (a) del brief: è la più semplice (nessuna animazione nuova, lo zoom di ritorno trova
  la card al suo posto nuovo, primo e in vista); la (b) chiederebbe un'animazione di posizione in una FlatList
  orizzontale (layout animation, vietata da §4.4) e farebbe muovere la Home sotto gli occhi.
  Fase 2: `Cascade still` opzionale (non cambia le altre schermate dell'app); le Home restano con la loro entrata
  approvata (piano 023 M). Risultato letto prima di navigare (§4.3.7: dati da un prefetch avviato al tocco).
- **File toccati**: questo piano; `CLAUDE.md`; `docs/design-system.md`; `docs/features/quiz-theory.md`;
  `src/components/v2/Section.tsx`, `src/components/v2/reveal.tsx`, `src/hooks/queries/useQuiz.ts`,
  `src/screens/SchedaGridScreen.tsx`, `src/screens/AllievoTheoryHomeScreen.tsx`, `src/screens/TopicListScreen.tsx`,
  `src/screens/quiz/SchedePage.tsx`, `src/screens/QuizSessionScreen.tsx`, `src/screens/QuizResultsScreen.tsx`,
  `app/(tabs)/home/quiz-hint.tsx`, `src/components/v2/Button.tsx`.
