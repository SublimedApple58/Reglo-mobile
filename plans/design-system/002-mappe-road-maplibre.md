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
- **In corso**: —
- **Prossimo passo**: Fase 2 — in `app/(tabs)/drive/index.tsx` la copertina
  (`RoadHomeMap`) usa `RoadVectorMap` se `hasMapLibre()`, altrimenti resta la
  mappa Apple col velo di oggi; stessi pin (`HomeHotspotPin` va reso in versione
  «vista semplice» per il `Marker` MapLibre), stessa inquadratura e declutter
  (con `onRegion`: zoom → pt per grado), `MeDot`, sede.
- **Decisioni**:
  - Worktree a parte: Metro sul simulatore di Tiziano serve `ui-v2-road`, che
    NON deve importare MapLibre (crash del dev client senza il modulo).
  - Tile OpenFreeMap (gratis, senza chiave) per ora; tile nostre su R2 si
    possono mettere dopo cambiando solo `TILES`.
  - Fallback react-native-maps su ogni mappa finché i binari vecchi esistono.
  - Attribuzione OSM/OpenFreeMap obbligatoria: non sulla mappa (pulita come la
    tavola) ma in «Informazioni» dell'app — da confermare con Tiziano.
  - Verifica visiva solo a build nativa fatta (nessun simulatore ora).
- **File toccati**: package.json, package-lock.json, app.json,
  src/road/mapStyle.ts, src/road/maplibre.ts,
  src/components/road/RoadVectorMap.tsx, questo piano.
