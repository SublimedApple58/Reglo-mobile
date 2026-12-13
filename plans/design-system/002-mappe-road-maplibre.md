# 002 — Mappe di Road in MapLibre, stile «pastello» (tavola 49 A)

Ramo `feat/ui-v2-maplibre` (worktree `reglo-mobile-worktrees/ui-v2-maplibre`, nato da
`feat/ui-v2-road` a e0d95a1). Sotto-piano di `001-design-system-v2.md`.

## Obiettivo

Tiziano (13/12/2026, tavola `fase6/49`, scelta **A**): le mappe di Road devono leggersi
come un'illustrazione, non come una pianta. Stile nostro su tile vettoriali
(MapLibre Native + OpenFreeMap): fondo crema piatto `#F6F0E4`, solo strade
primarie e secondarie bianche da 9 con bordino `#EADFCC`, verde `#CFE6B4` e
acqua `#BFE0E4` tenui, niente scritte, edifici, viette, marciapiedi; acque
minuscole (fontane, vasche) filtrate. Pin, «sei qui» e regole di inquadratura
restano quelli v2 (home: stretta sui punti, pin che non si accavallano).

Va con la **build nativa** (nuovo modulo `@maplibre/maplibre-react-native`
11.5.2): niente OTA verso binari che non lo hanno. Ogni mappa ripiega su
react-native-maps se il modulo nativo manca (`hasMapLibre()`), così un OTA
o un dev client vecchio non crasha.

## Fasi

1. **Base** — pacchetto + plugin Expo, stile giorno (e notte per la guida in
   corso) in un file solo, `hasMapLibre()` con caricamento pigro, componente
   base della mappa di Road.
2. **Home di Road** — copertina in MapLibre identica alla tavola 49 A, con
   inquadratura stretta, pin separati, nessuna scritta; fallback Apple col velo.
3. **Mappe dei punti critici** — mappa a tutto schermo, dettaglio del punto,
   foglio «Road di <Nome>».
4. **Le altre mappe di Road** — piano/percorso d'esame, tab Road (miniature
   grandi), «Sposta», mini-mappa, mappa della guida in corso (giorno/notte,
   segue la posizione, tracciato, segnalazioni).
5. **Doc e chiusura** — DS §1.1.2, `reglo-road.md`, git-flow (modulo nativo,
   runtimeVersion), Stato.

## Stato

- **Fatto**:
  - Fase 1 — worktree e ramo; `@maplibre/maplibre-react-native` 11.5.2 +
    `@types/geojson` (esatti) e plugin in `app.json`; `src/road/mapStyle.ts`
    (stile A giorno + notte, strade larghe 9 a zoom 15, acque piccole filtrate
    per classe); `src/road/maplibre.ts` (`hasMapLibre()` via
    `TurboModuleRegistry.get('MLRNMapViewModule')`, `loadMapLibre()` con require
    pigro); `src/components/road/RoadVectorMap.tsx` (Map + Camera + pin come
    `Marker`, inquadratura per punti con margine e minimo 600 m, `fit()` da ref,
    niente logo/attribuzione in vista).
  - Fase 2 (13/12) — copertina della home di Road: `RoadHomeMap` sceglie
    `RoadHomeVectorMap` (MapLibre) se `hasMapLibre()`, altrimenti
    `RoadHomeAppleMap` (quella di prima, col velo). In comune `useCoverFrame`
    (zona del più segnalato entro 4 km, poi sede, poi posizione) e
    `clashingPins` (declutter a 44 pt, ricalcolato a ogni `onRegionDidChange`
    da `bounds`). Pin = `HomeHotspotDisc` e `MeDotView`, estratti da
    `RoadMapParts` (i `Marker` react-native-maps li riusano); sede = solo il
    disco, senza la scritta «Sede» (tavola 49 A: nessuna scritta). Margini
    dell'inquadratura: alto `topInset + 56`, basso `COVER_OVERLAP + 40`, lati 48.
    Solo tsc (pulito; eslint non configurato nel worktree): mai visto a schermo.
- **In corso**: —
- **Prossimo passo**: Fase 3 — mappe dei punti critici (mappa a tutto schermo
  `HOTSPOTS_ROUTE`, dettaglio del punto, foglio «Road di <Nome>») su
  `RoadVectorMap` con ripiego react-native-maps; interattive (`interactive`),
  pin toccabili (serve `onPress` sul `Marker` MapLibre o un `Pressable` nella vista).
- **Da chiedere a Tiziano**: nell'app oggi NON esiste una schermata
  «Informazioni». Attribuzione confermata lì (13/12): va creata (es. riga
  «Informazioni» nella tab Tu → foglio con versione e «© OpenStreetMap ·
  OpenFreeMap»), con anteprima prima. Da fare entro la build nativa.
- **Decisioni**:
  - Worktree a parte: Metro sul simulatore di Tiziano serve `ui-v2-road`, che
    NON deve importare MapLibre (crash del dev client senza il modulo).
  - Tile OpenFreeMap (gratis, senza chiave) per ora; tile nostre su R2 si
    possono mettere dopo cambiando solo `TILES`.
  - Fallback react-native-maps su ogni mappa finché i binari vecchi esistono.
  - Attribuzione OSM/OpenFreeMap obbligatoria: non sulla mappa (pulita come la
    tavola) ma in «Informazioni» dell'app — confermato da Tiziano 13/12.
  - Copertina MapLibre: i pin che si accavallano si TOLGONO davvero (MapLibre
    non ha il limite dei figli fissi di react-native-maps), il più segnalato
    sta sopra.
  - Verifica visiva solo a build nativa fatta (nessun simulatore ora).
- **File toccati**: package.json, package-lock.json, app.json,
  src/road/mapStyle.ts, src/road/maplibre.ts,
  src/components/road/RoadVectorMap.tsx, src/components/road/RoadMapParts.tsx,
  app/(tabs)/drive/index.tsx, CLAUDE.md, questo piano.
