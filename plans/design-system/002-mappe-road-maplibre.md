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
4. **Le altre mappe di Road** — giro (`RoadPlanMap`), percorso di una guida
   finita (`RoadRouteMap`: miniature, riepilogo, «Percorso»), «Sposta»,
   «Aggiungi segnalazione», luogo della guida. La guida in corso NO (resta su
   react-native-maps, Tiziano 13/12).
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
  - Fase 4 (13/12, solo tsc, mai vista a schermo):
    - `RoadVectorMap`: `lines` (`VectorLine`: GeoJSON + bordo sotto, ordine di
      montaggio), `VectorPin`, `onPressMap`, `onUserMove` (gesto del dito),
      `animateCamera`/`pointForCoordinate` come react-native-maps (zoom in
      scala Google, −1 per MapLibre, `G_ZOOM`).
    - `RoadRouteMap` sceglie `RoadRouteVectorMap` (file nuovo) o
      `RoadRouteAppleMap` (quella di prima): una sola modifica per tutti i
      posti che la usano (riepilogo, resoconto, ripasso, «Percorso», fogli
      allievo, esame salvato, card della guida…). Percorso lime col bordo,
      dischi per le segnalazioni, scelta = disco nero 48, soste solo col segno,
      zone senza alone, frecce `RoadArrowLayer` (ora accetta qualunque mappa
      che sappia proiettare).
    - `RoadPlanMap` (giro e miniatura del giro), «Sposta» (`app/road/sposta.tsx`),
      `RoadAddMarkerScreen`, `LessonPlaceCard` (luogo della guida): MapLibre
      col ripiego.
    - Viste dei pin separate dai `Marker` in `RoadMapParts`: `MarkerDiscView`,
      `MarkerDiscSelectedView`, `EndpointView`, `StopGlyph`.
  - Fase 5 (13/12, anteprima approvata da Tiziano, solo tsc): riga
    «Informazioni» (icona a linea nuova `info`) in «Account» prima di «Esci»;
    foglio `app/(tabs)/more/about.tsx` (`FORM_SHEET`, titolo centrato):
    «Versione» / «Reglo x.y.z» e «Mappe» / «© OpenStreetMap contributors ·
    OpenFreeMap», toccabile verso openstreetmap.org/copyright. Tolta la
    scritta della versione in fondo alla tab «Tu» (`AppVersionFooter` resta
    solo nel Profilo dell'allievo). Righe voce + valore a 16/400 con
    `ListSection detail="value"`; DS §2.1 aggiornato (le altre righe di
    dettaglio restano a 600 finché Tiziano non decide).
  - Fase 6 (13/12): doc. DS §1.1.2 (regole delle mappe MapLibre; il pin
    scelto con il nome resta solo sul ripiego Apple), `docs/features/reglo-road.md`
    (nota build + sezione «Mappe su MapLibre» con file, trappole e verifiche
    da fare a schermo), `docs/git-flow.md` (modulo nativo nuovo → runtime
    nuovo alla prossima build locale), `docs/impact-map.md` (riga MapLibre,
    `detail="value"`, `AppVersionFooter` solo nel Profilo allievo),
    `docs/features/settings.md` (riga e foglio «Informazioni»).
- **In corso**: —
- **Prossimo passo**: piano chiuso nel codice. Restano, su ordine di Hiro o
  Tiziano: build nativa locale (alzando `version`/`runtimeVersion`; numero da
  decidere col rilascio) e verifica a schermo della lista qui sotto; scelte
  della fase 4 da confermare con Tiziano a schermo; poi catture, giro Android,
  fast-forward di `feat/ui-v2-design-system` e rimozione dei worktree.
- **Fatto dalla coda (13/12 sera)**:
  1. Home di Road come da proposta di Gabriele: copertina solo mappa, senza
     pin, centrata sulla sede o, se manca, sulla posizione; niente tocco né
     «espandi»; «Mostra sulla mappa» apre la mappa dei punti critici
     (modale a tutto schermo, invariata). Ripiego Apple: stessa logica.
  2. Bottoni in rilievo di Road portati all'`IconButton` v2 piatto (fuori
     dalla guida in corso): campanella della home, X e «inquadra tutti»
     della mappa dei punti critici, X della mappa del percorso a tutto
     schermo (`home/road-map`, anche da Road), X del ripasso, tondo
     «espandi» delle mini-mappe (dettaglio del punto, «Percorso»).
     Lasciati: `RoadHotspotCard` (solo nella guida in corso) e lo zoom delle
     foto (`ZoomDetail`, non è Road).
- **Verifica a schermo (13/12, build di sviluppo sul simulatore, staging)**:
  MapLibre si carica davvero (copertina, mappa dei punti critici, mini-mappa
  del dettaglio). Tocco sui `Marker` ok (disco nero + riga evidenziata),
  `centerOn` ok sopra il foglio, tratteggio dei percorsi d'esame ok.
  Corretto: lo stile della tavola 49 A (solo primarie/secondarie) a Torino
  centro lasciava pin e percorsi su strade non disegnate → aggiunte le
  terziarie (come le principali) e le vie minori (bianche sottili, senza
  bordino, da zoom 13). Trappola: Metro avviato con `CI=1` non ricarica
  niente (né hot reload né bundle nuovi al rilancio): avviarlo senza.
- **Ancora da verificare a schermo**: tocco sui `Marker` MapLibre
  (se non arriva: aree `Pressable` sopra come nel ripiego Apple); margini della
  copertina; tratteggio dei percorsi; zoom della scelta nel «Percorso»
  (`FOCUS_ZOOM`) e di «Sposta»/«Aggiungi» (15,5–16,3); frecce del verso sopra
  la mappa MapLibre; ordine delle linee (bordo sotto).
- **Decisioni**:
  - **Righe voce + valore a 16/400** (Tiziano 13/12: «testo 400 quasi
    ovunque, niente etichette in grassetto»): modalità a parte
    (`detail="value"`) per non cambiare le righe di dettaglio già approvate.
  - **Guida in corso resta com'è, Tiziano 13/12**: `app/road/index.tsx`,
    `RoadLiveCar`, `RoadGuideOverlay` e la sua mappa restano su
    react-native-maps, non passano a MapLibre (le modifiche iniziate sono
    state annullate).
  - Mappe MapLibre del percorso: nessuna scritta → la segnalazione scelta è
    il disco nero grande (niente fumetto con l'etichetta), la sosta solo il
    segno; i numeri delle tappe del giro restano (sono quelli della lista).
    Zone solo con la linea rossa (niente alone). «© OpenStreetMap» non in
    vista: va in «Informazioni».
  - `RouteThumb` di `RoadTabParts` non è usata da nessuno (le liste usano le
    miniature SVG): non portata, lasciata com'è.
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
- **File toccati**: src/components/road/RoadRouteVectorMap.tsx,
  src/components/road/RoadMiniMap.tsx, src/components/road/RoadPlanMap.tsx,
  src/components/road/RoadArrowLayer.tsx, app/road/sposta.tsx,
  src/screens/RoadAddMarkerScreen.tsx, src/components/studentLesson/LessonSheetParts.tsx,
  src/screens/RoadHotspotsMapScreen.tsx,
  src/screens/RoadHotspotSheet.tsx, src/screens/StudentRoadSheet.tsx, package.json, package-lock.json, app.json,
  src/road/mapStyle.ts, src/road/maplibre.ts,
  src/components/road/RoadVectorMap.tsx, src/components/road/RoadMapParts.tsx,
  app/(tabs)/drive/index.tsx, CLAUDE.md, questo piano,
  app/(tabs)/more/about.tsx, app/(tabs)/more/_layout.tsx, src/screens/MoreScreen.tsx,
  src/components/v2/List.tsx, src/components/v2/LineIcon.tsx, docs/design-system.md,
  docs/features/reglo-road.md, docs/features/settings.md, docs/git-flow.md, docs/impact-map.md.
