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
  Fase 2: tracciato grafite `ROUTE_INK` con l'alone `ROUTE_HALO` (larghezza +4) in `useRouteScene` e nel ripiego `RoadTrack`; resto dell'uscita/fantasmi = `ROUTE_SOFT` (con alone su MapLibre); zone = `ROUTE_EXTENT`; tratteggio esame di `RoadVectorMap` = `ROUTE_DASH` 2,8 su alone 6,5, `[2.2, 1.5]` a capi dritti; giro (`RoadPlanMap`) grafite con alone, tappe = disco bianco 26 col numero #222, sede = tondo bianco con anello grafite. Segnaposti come `.road-*` del web, ombre calde `rgba(60,44,12,…)`: partenza bianca 16 con anello grafite e filo bianco, arrivo lime 20 col bordo bianco 4 (centrato: via la goccia nera con la bandierina), sosta = puntino bianco 12 (via il disco nero con la pausa), segnalazione = disco bianco 30 col giudizio come puntino verde/rosso nell'angolo (via il bordo colorato), scelta = disco bianco 46 con l'anello lime 4 (via il disco nero 48). Miniature `RouteThumb` come `RouteTile.tsx` del web (inchiostro 2,6, partenza bianca, arrivo lime). `PracticeHome` non disegna tracciati: niente da cambiare.
  Controllo a schermo fasi 1–2 (26/12, iPhone 17 Pro, Release 2.5.1 col bundle del ramo al posto di `main.jsbundle`, sessione prod in sola lettura; app e dati ripristinati identici, simulatore spento): alberelli, edifici, inclinazione, capi nuovi, segnalazioni col giudizio nell'angolo visti a schermo. Trovato e corretto un difetto della fase 1: la camera nativa iOS scarta gli angoli negativi, quindi la rotazione -14° non arrivava mai (ora 346°). Catture in `/tmp/hiro-anteprime/road-mobile/f2-0{1,2,3}-*.png` (copia in `.hiro-backup/road-v2/catture-fase2/`).
- **In corso**: —
- **Prossimo passo**: Fase 3 (camera unica interrompibile, selezione locale immediata, linee su due livelli, testata ferma). Dentro la fase 3 anche l'inquadratura col rilievo: `fitBounds` calcola l'altezza della camera da piatta e poi inclina, quindi il percorso a tutto schermo resta ~0,4 di zoom più lontano del dovuto (si vede piccolo al centro); va compensato.
- **Visto a schermo, da sapere**: in una guida che torna in sede partenza e arrivo stanno sotto i dischi delle segnalazioni (i capi si disegnano prima): sul web uguale, da decidere se portarli sopra.
- **Rimasti fuori dalla fase 2 (da decidere)**: inchiostro viola dei percorsi d'esame in `ExamSaved` e nella guida in corso (`EXAM_INK` #8B5CF6); punto critico scelto ancora disco nero 48 (`HomeHotspotDisc`), il web usa la pillola lime col bordo bianco.
- **Riferimenti web per le fasi 2–4**: segnaposti e ombre in `reglo` `git show cd7191fe -- components/pages/Autoscuole/road/road-ui.tsx` (RoadMarkerStyles) e `RouteTile.tsx`; camera e linee a due strati in `89eaa959:components/pages/Autoscuole/road/road-stage.ts`; dettaglio calmo in `RoadSessionDetail.tsx` — leggere quello dell'ultimo giro in prod `6549e296` (memoria: «dettagli calmi a 3 livelli»), non solo 89eaa959. La copia locale di `reglo/` è su `staging`: leggere con `git show <sha>:<file>`.
- **Da verificare in fase 5**: alberelli (`fill-pattern`) ed edifici 3D mai visti a schermo; mirino di aggiungi/sposta segnalazione con la mappa inclinata; dissolvenza + «rise» del percorso a tutto schermo.
- **Decisioni**:
  - Niente build nativa prevista: MapLibre 11.5.2 è già nel binario 2.5.1; edifici 3D, luce, inclinazione e alberelli sono stile/JS → OTA. Se un pezzo chiedesse il nativo lo segnalo prima.
  - Il ripiego react-native-maps (binari senza MapLibre) cambia solo i colori dei tracciati.
  - La guida in corso (`app/road/index.tsx`) resta su react-native-maps (Tiziano 13/12): cambia solo il colore del tracciato.
  - Alberelli = motivo sui parchi (MapLibre RN 11.5.2 non ha `querySourceFeatures`, quindi non si piantano uno a uno come sul web): niente costo JS durante i movimenti.
  - Il rilievo va solo sulle mappe grandi; mini-mappe e copertine restano piatte (le copertine devono coincidere al pixel col disegno `RouteCoverArt`).
  - Di notte niente rilievo.
- **File toccati**: `src/road/mapStyle.ts`, `assets/road/map/tree-pattern{,@2x,@3x}.png`, `src/components/road/{RoadVectorMap,RoadRouteVectorMap,RoadMiniMap,RoadPlanMap,RoadMapParts,MiniMapBackdrop}.tsx`, `src/components/studentLesson/RouteThumb.tsx`, `src/screens/{RoadHotspotsMapScreen,RoadAddMarkerScreen}.tsx`, `app/road/sposta.tsx`, `app/(tabs)/home/road-map.tsx`, `app/(tabs)/drive/index.tsx`, `CLAUDE.md`.
