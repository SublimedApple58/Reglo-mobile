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
6. **Chiusura della guida mentre la mappa carica** (14/12 notte, Tiziano sull'iPhone 12) — verifica sul simulatore con
   rete lenta, video, build Release per l'iPhone 12 pronta ma non installata.
7. **Colore brand globale** — tutto il lime da UN token (`BRAND`) con le tinte calcolate; elenco di cosa non si lega.
8. **Caricamento v3** — la macchinina non piace: 2–3 proposte semplici con un po' di lime (mai sul nero), logo nero
   sempre presente, in codice; video in `/tmp/hiro-anteprime/loader-v3/`; NON integrate finché Tiziano non sceglie.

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
  - Fase 5 (splash e caricamento): primo giro col video Veo dell'incrocio-diorama BOCCIATO da Tiziano. Rifatta:
    logo 3D generato su Gemini dal logo vero (immagine, primo tentativo; sagoma coincidente al logo piatto, IoU 0,95
    con la differenza solo nell'ombra di contatto), nero come il logo, bianco portato a 255. Splash nativa = quel
    logo (quadrato 280); `LoadingScreen` = stessa immagine allo stesso pixel (verificato: centro a 1 px dal centro
    schermo), poi in dissolvenza strisce pedonali e una macchinina 3D gialla (`auto-su-giallo` di Road) che gira
    sulla rotonda esagonale, in codice. Via il video e `expo-video` dal caricamento. Anteprime in
    `/tmp/hiro-anteprime/splash-v2/`.
  - Fase 6 (chiusura guida): la build sull'iPhone 12 (598f1d9) è PRIMA del fix 79de611. Sul simulatore, tessere
    rallentate a 3 s (proxy locale): chiusura a 600 ms, 1 s, 1,5 s, 2,5 s, 4 s dall'apertura = immediata (parte nel
    fotogramma dopo), nessun blocco del thread principale oltre ~0,1 s quando la mappa si monta; X e trascinamento
    giù ok, la guida dopo si apre subito. Unico limite: chiudendo entro ~0,4 s dalla fine dello zoom d'apertura la
    chiusura parte ~0,5 s dopo, perché iOS mette in coda il ritorno finché la transizione nativa non è finita (non
    c'entra la mappa: il JS chiama `back` in orario, i fotogrammi scorrono). `transitionEnd` non arriva mai con
    `Link.AppleZoom`: la mappa si monta col ripiego a 900 ms. Video in `/tmp/hiro-anteprime/zoom-chiusura/`. Build
    Release (HEAD 67264a5, staging, senza forzature) compilata per l'iPhone 12 e NON installata: copia in
    `~/Developer/reglo/builds/007-iphone12-67264a5/Reglo.app`.
  - Fase 7 (colore brand): `src/theme/brand.ts` (`BRAND`, `brandTints`, `withAlpha`); in `V2` le voci `brand`,
    `onBrand`, `brandEdge`, `brandSoft` calcolate (identiche ai valori di prima) al posto di `lime`/`onLime`/
    `limeEdge`/`limeSoft`/`limeInk`; badge della tab bar (JS e nativo) e traccia di Road dal token. Provato con un
    arancio: cambia tutto. Fuori dal token: `chapter-06.png`, palette dell'Agenda, colori delle passate, parchi.
  - Fase 8 (caricamento v3, PROPOSTE non integrate): `src/components/loader/LoaderVariants.tsx` (non montato):
    `scia` (tratto lime col bordo bianco che gira sulla rotonda, 1,9 s a giro), `filo` (filo lime 26 su binario
    `#EFEFEF` 76×4, 22 pt sotto il logo, va e viene in 1,5 s), `onda` (due anelli lime che nascono appena fuori dalle
    punte e si allargano svanendo, 1,7 s). Logo fermo, segno lime in dissolvenza dopo 180 ms. Video
    `/tmp/hiro-anteprime/loader-v3/caricamento-{scia,filo,onda}.mp4` (avvio a freddo con una forzatura in
    `app/_layout.tsx`, tolta; in debug prima compare ancora la splash piatta vecchia). La rotta `app/dev/loader-v3.tsx`
    non è raggiungibile dall'app aperta: aprirla dalle tab fa scattare l'assert debug `assertExactlyOneFocusedTab`.
  - Fase 8, giro 2 (14/12 notte, Tiziano: niente logo 3D): le tre proposte rifatte sul logo Reglo 2D PIATTO originale
    (`assets/splash/reglo-splash-2d.png`, identico a `assets/reglo-splash.png` di prima, 600 px a 300 pt). Scia sulla
    linea centrale della rotonda misurata sul logo piatto (apotema 111/600, strada 50/600), tratto brand 7 col bordo
    bianco 4 per lato, 1,6 s a giro; filo 1,4 s andata e ritorno; onda da 9 pt fuori dalle punte, 1,5 s. Dissolvenza
    160 + 420 ms. Video `/tmp/hiro-anteprime/loader-v4/`: il simulatore ha ancora la splash nativa piatta a 300, quindi
    il passaggio è quello vero (differenza media fra splash e caricamento 0,03/255).
    Splash 2D PRONTA ma non attivata: per attivarla in `app.json` → expo-splash-screen `"image":
    "./assets/splash/reglo-splash-2d.png"`, `"imageWidth": 300`; `LoadingScreen` sullo stesso file a 300 (vale dalla
    prossima build nativa).
  - Fase 8, giro 3 (14/12 notte, Tiziano ha scartato scia/filo/onda: «copiamo Airbnb 1:1»): misurato l'avvio di
    Airbnb sull'iPhone di Tiziano (logo 69 × 74 pt su 390, grigio #DDDDDD, centrato, fermo, bianco puro). Pronto e NON
    montato: `assets/splash/reglo-splash-airbnb.png` (logo 2D piatto ritagliato 540 px, grigio #DDDDDD con l'alfa dal
    nero) e `src/screens/LoadingScreenLogo.tsx` (70 × 70 pt, centrato, toglie la splash sull'`onLoad`). Prova sul
    simulatore con la splash nativa vera: ricompilato solo `Assets.car` con il nuovo `SplashScreenLogo` (70/140/210 px)
    e messo nell'app installata, poi rimesso l'originale (backup `~/Developer/reglo/backups/007-splash-simulatore/`).
    Splash e caricamento: stesso riquadro al pixel, differenza media 0,008/255. Video e tavola
    `/tmp/hiro-anteprime/loader-v5/`.
    PER INTEGRARE (dopo l'ok): `app.json` expo-splash-screen `"image": "./assets/splash/reglo-splash-airbnb.png"`,
    `"imageWidth": 70`; in `app/_layout.tsx` `LoadingScreenLogo` al posto di `LoadingScreen`; togliere
    `LoadingScreen` (macchinina), `loaderPath.ts`, `LoaderVariants.tsx`, `reglo-splash.png` 3D e `reglo-splash-2d.png`;
    riscrivere «Avvio dell'app» in design-system; splash nuova solo con la prossima build nativa.
  - Fase 8 CHIUSA (14/12 notte, Tiziano ha APPROVATO l'avvio come Airbnb, barra di stato com'è): integrato.
    `app.json` splash = `assets/splash/reglo-splash-airbnb.png` a 70; `src/screens/LoadingScreen.tsx` = logo grigio
    70 pt fermo (ex `LoadingScreenLogo`); tolti macchinina, `loaderPath.ts`, `LoaderVariants.tsx`, logo 3D
    `reglo-splash.png` e `reglo-splash-2d.png`. In `app/_layout.tsx` il caricamento esce solo dopo un
    `requestIdleCallback` (max 600 ms): senza, fra logo e Home c'erano ~0,35 s di bianco (visto nel video). Verificato
    sul simulatore con la splash nuova messa nell'`Assets.car` dell'app installata (resta lì, coincide col codice):
    splash = caricamento al pixel, poi dissolvenza sull'app, nessun fotogramma vuoto. Splash nuova sul telefono solo
    con la prossima build nativa. «Avvio dell'app» in design-system riscritto.
- **In corso**: nessuna fase: piano 007 completato (8/8).
- **Prossimo passo**: build Release per l'iPhone 12 SOLO quando Tiziano lo dice (ordine del 14/12 notte); è la build che porta anche la splash
  nuova. Quella già
  compilata alle 23:18 (67264a5, prima dell'ordine; copia in `~/Developer/reglo/builds/007-iphone12-67264a5/`) è
  vecchia rispetto a colore brand e caricamento: va rifatta. Comando: togliere le forzature (backup in
  `~/Developer/reglo/backups/007-build-forzature/`), `set -a && . ./.env.development.local && set +a && xcodebuild
  -workspace ios/Reglo.xcworkspace -scheme Reglo -configuration Release -destination 'id=00008101-00091C842E0B001E'
  build`, poi `xcrun devicectl device install app --device 5937A09E-4B07-513B-8691-21CEE0716E09 <Reglo.app>` col
  telefono vicino e sbloccato.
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
  - Fase 5: il caricamento non ha durata minima (non si fa aspettare nessuno: con la sessione in cache si vede poco
    o niente). Macchinina gialla (calda, si stacca dal nero, mai blu), in senso antiorario come nelle rotonde
    italiane; strisce sul lato destro, la macchinina ci passa sopra. Il prompt Veo qui sotto resta solo come nota.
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
  `assets/splash/reglo-splash.png` (nuovo), `assets/reglo-splash.png` (tolto), `src/screens/loaderPath.ts` (nuovo), `app.json`, `src/screens/LoadingScreen.tsx`,
  `src/utils/splash.ts` (nuovo), `app/_layout.tsx`, `docs/design-system.md`; fase 7: `src/theme/brand.ts` (nuovo),
  `src/theme/v2.ts`, `AppTabBar.tsx`, `app/(tabs)/_layout.tsx`, `app/road/index.tsx` e i 19 file che leggevano
  `V2.lime*`, `docs/design-system.md`, `docs/features/reglo-road.md`; fase 8: `src/components/loader/LoaderVariants.tsx`
  (nuovo, non montato).
