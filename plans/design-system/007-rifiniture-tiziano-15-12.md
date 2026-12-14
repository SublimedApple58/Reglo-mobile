# 007 — Rifiniture chieste da Tiziano (14/12/2026 sera)

Worktree `reglo-mobile-worktrees/ui-v2-maplibre`, branch `feat/ui-v2-maplibre`. Solo commit locali: MAI push, OTA o
produzione. Scelte di design nostre, stile v2 (`docs/design-system.md`). Un commit per lavoro, catture in
`/tmp/hiro-anteprime/<lavoro>/` con righe HIRO_SHOT.

## Obiettivo
Cinque lavori chiesti da Tiziano, in quest'ordine, da fare in autonomia mentre è fuori; al ritorno guarda tutto
sul simulatore (lasciato acceso con l'app aperta).

## Fasi
1. **Notifiche lette** — segnare come lette (una o tutte, ovunque nell'app) cambia pallino, sfondo e righe con una
   transizione morbida 200–300 ms senza overshoot; se una riga si sposta, layout animato.
2. **Allievo, tab Guide** — capsule «Fatte · In programma» SOTTO il titolo grande «Guide»; trascinabili come il
   segmentato nativo iOS.
3. **Istruttore, mappe** — miniature e mappe identiche a quelle dell'app allievo (stile, colori, tracciato, marker,
   angoli, misure) riusando gli stessi componenti.
4. **Zoom e ritardi** — UI subito interattiva durante e dopo lo zoom (mappa e dati pesanti dopo, senza bloccare i
   tocchi); via l'haptic al caricamento della mappa; chiusura con resistenza elastica e haptic alla soglia (nativo
   iOS se c'è, altrimenti versione ragionevole o nota).
5. **Splash e loader video** — logo Reglo 3D (incrocio pieno) con macchinine, eventualmente pedoni/semaforo, stile 3D
   Airbnb, generato con Gemini (frame iniziale e finale, poi video start/end frame); splash nativa = primo frame,
   passaggio senza stacco al video che fa da loader; nessun loader che gira. Niente blu.

## Stato
- **Fatto**:
  - Fase 1 (notifiche lette): `NotificationInboxScreen` (titolo/volto animati 240 ms, righe con `LinearTransition` e
    uscita in dissolvenza, «Tutte lette» invece della riga che spariva, bottone che sfuma), `PushPage` (frase sotto il
    titolo che esce e poi entra, mai sovrapposta), badge di `InboxBellButton` e `AppTabBar`. Catture in
    `/tmp/hiro-anteprime/notifiche/`. Le notifiche lette stanno solo nel telefono (SecureStore): nessuna scrittura sul
    server nelle prove; ripristinate «2 da leggere» dopo le catture.
  - Fase 2 (tab Guide allievo): titolo «Guide» sopra, capsule sotto allineate a sinistra, che scorrendo si fermano in
    cima (`StudentGuideScreen`: `Animated.FlatList` + `translateY` dal valore di scroll, dissolvenza sotto la barra di
    stato e sotto le capsule ferme). `Capsules`: cursore scuro unico che scivola sotto il dito (220 ms), ombra su
    strato a parte che segue la capsula sotto il dito, attivazione del trascinamento a 4 pt; vale anche per l'Agenda.
    Catture in `/tmp/hiro-anteprime/guide-allievo/`. Simulatore ora su allievo6.
  - Fase 3 (mappe istruttore): tolta `RouteThumbStatic`; ovunque (tab Road, avvio guida, percorsi d'esame, scheda
    allievo, «Tutte le guide», foglio Road dell'allievo, dettaglio guida) c'è `RouteTile`, la stessa miniatura 64 della
    lista «Fatte» (capi lime, nero `V2.ink`, angoli 12, niente filo); senza percorso `ZoneTile`. Mappe nei fogli:
    `RouteMapFrame` unico (236 a tutta larghezza, «espandi» 36 in basso a destra) nel foglio della guida fatta
    dell'allievo, nel foglio «Percorso» e nei riepiloghi di fine guida (riepilogo, gruppo, resoconto, esame salvato),
    con `ghost={false}` come la pagina dell'allievo. Catture in `/tmp/hiro-anteprime/mappe-istruttore/`.
  - Fase 4 (zoom e ritardi): causa (dal codice) = la mappa MapLibre della copertina si montava durante lo zoom e
    disegna le tessere sul thread principale: fino alla prima inquadratura completa (il momento dell'haptic) tocchi e
    gesti in ritardo; alla chiusura si smontava a transizione finita, proprio quando si tocca un'altra guida. Ora
    `useMapAfterTransition` (nuovo): mappa montata a zoom finito + `requestIdleCallback`, smontata 130 ms dopo l'inizio
    della chiusura, rimontata se il gesto si annulla; usato nella copertina della guida fatta (tab Guide e Home) e
    nella mappa a tutto schermo (che durante lo zoom mostra il disegno su carta). Haptic: è di MapLibre
    (`hapticFeedbackEnabled`, acceso di default) → patch nativa che lo spegne (vale dalla prossima build nativa, non
    in OTA). Chiusura elastica: c'è già, è quella nativa dello zoom di iOS 18 (trascinando giù); haptic alla soglia
    NON fattibile in modo pulito (UIKit non espone la soglia) → nota in design-system. Video in
    `/tmp/hiro-anteprime/zoom/`.
  - Fase 5 (splash e loader video): su Gemini fotogramma iniziale e finale (diorama 3D dell'incrocio-logo, caldo,
    niente blu); Flow oggi non espone più «Frames to Video», quindi Veo nell'app Gemini col solo fotogramma
    iniziale. Tre video (Tiziano: tentativi limitati, fermarsi dopo il terzo): i primi due da scartare (auto che
    compaiono dal nulla, si fondono, pedoni sul prato); il terzo buono fino a 5,7 s (tre auto girano come una
    giostra, due ferme). Usato 0–5,5 s, ritagliato a quadrato 720, bianco portato a 255 (gamma piena), loop chiuso
    con dissolvenza 0,4 s. Splash nativa = primo fotogramma (vale dalla prossima build nativa), `LoadingScreen` =
    poster + video, splash nativa tolta solo a poster caricato (prima passava un lampo bianco). File sorgenti in
    `/tmp/hiro-anteprime/splash/` (`start-1.jpg`, `end-1.jpg`, `veo-scelto-10s.mp4`).
- **In corso**: nessuna fase: piano completo, in attesa delle prove di Tiziano.
- **Prossimo passo**: Tiziano prova sul simulatore; poi build nativa (patch MapLibre, splash nuova).
- **Prompt video migliore** (Veo nell'app Gemini, con `start-1.jpg` allegato), da riusare se serve rifarlo:
  «Use the attached image as the exact first frame. Locked-off camera for the whole video: no camera movement,
  no zoom, no cut. A calm, slow toy traffic scene. Only three cars move: the red car (upper left of the hexagon
  roundabout), the orange car (lower left of the roundabout) and the yellow car (right side of the roundabout).
  They drive slowly around the roundabout ring in the direction they are already facing, all at the same gentle
  speed, always keeping the same large gap between them, like a slow carousel. The amber car on the right outer
  road and the mint car on the lower right outer road stay completely still, waiting at their give-way lines, for
  the whole video. The three pedestrians finish crossing their zebra crossing in the first two seconds and then
  stand still on the far pavement, before any car reaches that crossing. Only these five cars exist: no car ever
  enters from the edges, no new car appears, no car duplicates, merges, disappears or overlaps another car or a
  pedestrian. Cars stay inside their lane on the asphalt. Roads, kerbs, trees, grass, traffic light, lighting and
  the pure white background stay perfectly still and identical to the first frame. Premium 3D toy diorama look,
  no text, no sound.» Lezione: meno cose in movimento e percorsi nominati uno per uno = niente auto inventate.
- **Note per la fase 4 (lette in anticipo)**: lo zoom è quello nativo (`Link.AppleZoom`) e c'è solo nell'app allievo
  (tab Guide → `guide/lesson`, carosello della Home, documenti del profilo). In `CoverRoute`
  (`StudentDoneLessonSheet.tsx`) la `RoadRouteMap` MapLibre si monta SUBITO, durante lo zoom, con opacità 0: la
  creazione della mappa nativa pesa sul thread principale proprio mentre gira la transizione. L'haptic quasi
  certamente è di MapLibre: `MLNMapView.hapticFeedbackEnabled` è acceso di default (stringhe nel binario) e il
  wrapper RN 11.5.2 non lo espone → patch nativa (`MLRNMapView`) che lo spegne.
- **Decisioni**:
  - un piano nuovo (007) invece del 006: il 006 è chiuso con la build della fase 4.
  - Fase 1: non esiste uno «sfondo» delle righe da leggere nel v2 (righe Airbnb senza card né puntini): animati titolo,
    volto, frase e badge. Il badge della tab nativa iOS lo anima il sistema, non si tocca.
  - Fase 2: capsule allineate a sinistra sotto il titolo (come i filtri sotto «Messaggi» di Airbnb), non centrate:
    sotto un titolo a sinistra le capsule centrate sembravano staccate.
  - Fase 3: in «Tutte le guide» la miniatura resta a destra (prima della freccia) ma passa da 44 a 64, la misura
    dell'allievo: spostarla a sinistra avrebbe disallineato le righe senza percorso. La mappa della tab Road (copertina
    con la sede) non ha un equivalente nell'app allievo: non toccata.
  - Fase 4: la mappa a tutto schermo durante lo zoom mostra il percorso disegnato su carta, poi le tessere in
    dissolvenza: un attimo senza strade, in cambio della X che risponde subito (alternativa se non piace: montarla
    subito, con il blocco dei tocchi di prima).
  - Fase 5: il video fa da caricamento senza durata minima (non si fa aspettare nessuno: con la sessione in cache
    si vede poco o niente); il loop serve solo per i caricamenti lunghi. Pedoni e semaforo restano dal fotogramma
    di Gemini; il fotogramma finale non è servito (Veo nell'app accetta solo l'iniziale).
- **File toccati**: `src/screens/NotificationInboxScreen.tsx`, `src/components/v2/PushPage.tsx`,
  `src/components/InboxBellButton.tsx`, `src/components/AppTabBar.tsx`, `docs/features/notifications.md`;
  fase 2: `src/components/v2/Capsules.tsx`, `src/screens/StudentGuideScreen.tsx`, `docs/features/student-tabs.md`,
  `docs/design-system.md`; fase 3: `src/components/studentLesson/RouteThumb.tsx`, `src/components/road/RouteMapFrame.tsx`
  (nuovo), `RouteThumbStatic.tsx` (tolto), `RoadRowsV2.tsx`, `LessonHistoryRow.tsx`, `StudentRoadSheet.tsx`,
  `StudentNotesDetailScreen.tsx`, `StudentDoneLessonSheet.tsx`, `app/(tabs)/home/manage-lesson-details.tsx`,
  `app/(tabs)/home/road-percorso.tsx`, `app/road/riepilogo.tsx`, `app/road/resoconto.tsx`, `GroupSummary.tsx`,
  `ExamSaved.tsx`, doc (design-system, impact-map, reglo-road, dettaglio-allievo); fase 4:
  `src/road/useMapAfterTransition.ts` (nuovo), `StudentDoneLessonSheet.tsx`, `app/(tabs)/home/road-map.tsx`,
  `patches/@maplibre+maplibre-react-native+11.5.2.patch` (nuova), `docs/design-system.md`; fase 5:
  `assets/splash/` (nuovi), `assets/reglo-splash.png` (tolto), `app.json`, `src/screens/LoadingScreen.tsx`,
  `src/utils/splash.ts` (nuovo), `app/_layout.tsx`, `docs/design-system.md`.
