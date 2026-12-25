# Road mobile v2 — allineata alla Road web (piano web `reglo/plans/road/012-road-web-v2.md`)

Richiesta di Tiziano del 26/12/2026 (brief `/tmp/hiro-anteprime/road-mobile/brief.md`).
Worktree `reglo-mobile-worktrees/road-v2`, branch `feat/road-mobile-v2` da `origin/master` (b2e8a138).
Riferimento web (solo lettura): `reglo` commit cd7191fe (plastico) e 89eaa959 (camera unica, dettaglio calmo).

## Obiettivo
Sul mobile, per tutti i ruoli che vedono Road (istruttore, titolare, istruttore-titolare, allievo):
1. mappa «plastico» uguale al web (edifici 3D, alberelli, acqua e verdi caldi), tracciati in grafite, lime solo negli accenti piccoli;
2. una sola camera interrompibile, pill/tab con stato locale immediato, riga selezionata che ridisegna solo il suo tracciato, testata ferma e contenuto in dissolvenza;
3. dettaglio guida calmo nel linguaggio v2.

## Fasi
1. **Stile plastico** — `src/road/mapStyle.ts` porta i valori di `road-map-style.ts` (relief per le pagine Road, piatto per mini-mappe e copertine), alberelli e luce; inclinazione 42°/-14° sulle mappe Road grandi. Notte della guida in corso invariata.
2. **Tracciati e accenti** — token unici `ROUTE_INK/SOFT/HALO` (grafite), esame tratteggiato grafite, lime dal token brand solo su posizione attuale, punto/riga selezionati e alone del punto critico (mai a contatto col nero). Stesso linguaggio in RoadMiniMap, RoadPlanMap, RouteCoverArt e nel ripiego react-native-maps.
3. **Camera unica** — un regista nella maniglia di `RoadVectorMap` (una richiesta alla volta, l'ultima vince, devia da dove si trova, raffiche → solo l'ultima); selezione locale immediata nelle pill/righe; linee in due strati (sfondo/primo piano) così una riga accesa non ridisegna le altre; testata ferma e contenuto in dissolvenza 150–200 ms tra una guida e l'altra.
4. **Dettaglio guida calmo** — `road-percorso`, StudentRoadSheet e ciò che si apre da lì: via la StatBox grigia (numeri in tipografia), «Aggiungi» link accanto a «Segnalazioni», pagellino «4 su 5», note di servizio in fondo in piccolo; skeleton con la stessa impalcatura.
5. **Verifica e catture** — typecheck/lint, controllo sul simulatore (backup e ripristino dell'app), catture: mappa a riposo, riga selezionata, dettaglio guida; doc aggiornate.

## Stato
- **Fatto**: ricognizione, worktree, piano. Fase 1: `mapStyle.ts` plastico (relief / flat / notte invariata), alberelli come `fill-pattern` (`assets/road/map/tree-pattern*.png`, registrati con `<Images>`), `RoadVectorMap relief` (inclinazione 42°/-14° tenuta da fit/centerOn/animateCamera, `initial.flat`), `RoadRouteMap relief`/`rise` (il percorso a tutto schermo parte piatto come il disegno e si alza a tessere pronte), rilievo su: percorso a tutto schermo, ripasso, foglio segnalazioni, mappa punti critici, aggiungi/sposta segnalazione, giro interattivo, copertina della tab Road. Miniature SVG coi toni del web.
- **In corso**: —
- **Prossimo passo**: Fase 2 — token tracciati in `RoadRouteVectorMap.useRouteScene`, `RoadPlanMap`, `RoadVectorMap` (tratteggio esame), ripiego `RoadTrack`/`RoadMiniMap` (GHOST/UNDER → ROUTE_SOFT), miniature `RouteThumb`/`PracticeHome`; segnaposti come `road-ui.tsx` del web (partenza bianca con anello grafite, arrivo lime col bordo bianco, sosta bianca, numeri bianchi, ombre calde `rgba(60,44,12,…)`).
- **Decisioni**:
  - Niente build nativa prevista: MapLibre 11.5.2 è già nel binario 2.5.1; edifici 3D, luce, inclinazione e alberelli sono stile/JS → OTA. Se un pezzo chiedesse il nativo lo segnalo prima.
  - Il ripiego react-native-maps (binari senza MapLibre) cambia solo i colori dei tracciati.
  - La guida in corso (`app/road/index.tsx`) resta su react-native-maps (Tiziano 13/12): cambia solo il colore del tracciato.
  - Alberelli = motivo sui parchi (MapLibre RN 11.5.2 non ha `querySourceFeatures`, quindi non si piantano uno a uno come sul web): niente costo JS durante i movimenti.
  - Il rilievo va solo sulle mappe grandi; mini-mappe e copertine restano piatte (le copertine devono coincidere al pixel col disegno `RouteCoverArt`).
  - Di notte niente rilievo.
- **File toccati**: `src/road/mapStyle.ts`, `assets/road/map/tree-pattern{,@2x,@3x}.png`, `src/components/road/{RoadVectorMap,RoadRouteVectorMap,RoadMiniMap,RoadPlanMap,MiniMapBackdrop}.tsx`, `src/screens/{RoadHotspotsMapScreen,RoadAddMarkerScreen}.tsx`, `app/road/sposta.tsx`, `app/(tabs)/home/road-map.tsx`, `app/(tabs)/drive/index.tsx`, `CLAUDE.md`.
