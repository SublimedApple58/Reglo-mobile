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
- **In corso**: —
- **Prossimo passo**: fase 2, leggere e sistemare in ordine `TopicListScreen`, `SchedePage` (capitolo ed esame),
  `QuizSessionScreen`, `QuizResultsScreen`, `quiz-hint`, poi rileggere la Home teoria.
- **Decisioni**: soluzione (a) del brief: è la più semplice (nessuna animazione nuova, lo zoom di ritorno trova
  la card al suo posto nuovo, primo e in vista); la (b) chiederebbe un'animazione di posizione in una FlatList
  orizzontale (layout animation, vietata da §4.4) e farebbe muovere la Home sotto gli occhi.
- **File toccati**: questo piano; `src/components/v2/Section.tsx`, `src/screens/SchedaGridScreen.tsx`,
  `src/screens/AllievoTheoryHomeScreen.tsx`.
