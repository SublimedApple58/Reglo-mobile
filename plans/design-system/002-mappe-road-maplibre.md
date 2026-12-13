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
5. **«Informazioni»** (deciso da Hiro 13/12, PRIMA della build nativa) — nella
   tab «Tu» una riga v2 «Informazioni» che apre un foglio semplice: versione
   dell'app e crediti delle mappe («© OpenStreetMap contributors»,
   «OpenFreeMap»), stile righe del Profilo Airbnb. È l'obbligo di licenza.
6. **Doc e chiusura** — DS §1.1.2, `reglo-road.md`, git-flow (modulo nativo,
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
  - Fase 3 (13/12) — punti critici: `RoadVectorMap` ha ora `onPress` sui pin,
    `dashedLines` (GeoJSON + layer linea, nero 50%, 3 pt, tratteggio 2-2) e
    `centerOn` (easeTo col padding dello spazio coperto). Mappa a tutto schermo
    (`RoadHotspotsMapScreen`): la mappa sta in `HotspotsVectorMap` /
    `HotspotsAppleMap` (codice di prima spostato tale e quale) dietro la stessa
    maniglia `fitAll`/`centerOn`; su MapLibre tutti i punti (non solo 12), dischi
    della home (scelto nero 48), area di tocco 52 sul `Marker`, percorsi
    d'esame tratteggiati, nessuna scritta. Dettaglio del punto
    (`RoadHotspotSheet`, mini-mappa zoom 15,5) e «Road di <Nome>»
    (`StudentRoadSheet`, fit sui punti con 32 di margine, minimo ~1,3 km) su
    MapLibre col ripiego. Solo tsc: mai visto a schermo.
- **In corso**: —
- **Prossimo passo**: Fase 4 — le altre mappe di Road (piano/percorso
  d'esame `RoadPlanMap`, tab Road `RoadTabParts`, «Sposta» `app/road/sposta.tsx`,
  `RoadMiniMap`, `RoadAddMarkerScreen`, `LessonSheetParts`, guida in corso
  `app/road/index.tsx` con `RoadLiveCar`/`RoadArrowLayer`/`RoadGuideOverlay`,
  giorno/notte) su `RoadVectorMap` col ripiego react-native-maps.
- **Da verificare a schermo (build nativa)**: tocco sui `Marker` MapLibre
  (se non arriva: aree `Pressable` sopra come nel ripiego Apple); margini della
  copertina; tratteggio dei percorsi.
- **Decisioni**:
  - Worktree a parte: Metro sul simulatore di Tiziano serve `ui-v2-road`, che
    NON deve importare MapLibre (crash del dev client senza il modulo).
  - Tile OpenFreeMap (gratis, senza chiave) per ora; tile nostre su R2 si
    possono mettere dopo cambiando solo `TILES`.
  - Fallback react-native-maps su ogni mappa finché i binari vecchi esistono.
  - Attribuzione OSM/OpenFreeMap obbligatoria: non sulla mappa (pulita come la
    tavola) ma in «Informazioni» dell'app — confermato da Tiziano 13/12; la
    schermata non esisteva: la fa la fase 5 (riga in «Tu» + foglio), deciso da
    Hiro 13/12.
  - Copertina MapLibre: i pin che si accavallano si TOLGONO davvero (MapLibre
    non ha il limite dei figli fissi di react-native-maps), il più segnalato
    sta sopra.
  - Verifica visiva solo a build nativa fatta (nessun simulatore ora).
  - Mappe dei punti critici su MapLibre: nessuna scritta sotto il punto
    scelto (regola delle mappe di Road), il nome resta nella riga evidenziata
    del foglio; il ripiego Apple tiene l'etichetta di prima.
- **File toccati**: src/screens/RoadHotspotsMapScreen.tsx,
  src/screens/RoadHotspotSheet.tsx, src/screens/StudentRoadSheet.tsx, package.json, package-lock.json, app.json,
  src/road/mapStyle.ts, src/road/maplibre.ts,
  src/components/road/RoadVectorMap.tsx, src/components/road/RoadMapParts.tsx,
  app/(tabs)/drive/index.tsx, CLAUDE.md, questo piano.
