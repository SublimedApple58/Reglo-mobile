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
- **In corso**: fase 4.
- **Prossimo passo**: fase 4 — vedi «Note per la fase 4» qui sotto: montare la mappa della copertina solo a zoom
  finito, spegnere l'haptic di MapLibre (patch), poi chiusura elastica + haptic alla soglia.
- **Da rifare**: le due catture PNG della tab Guide (fase 2) cancellate per errore in pulizia: rifarle da allievo.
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
- **File toccati**: `src/screens/NotificationInboxScreen.tsx`, `src/components/v2/PushPage.tsx`,
  `src/components/InboxBellButton.tsx`, `src/components/AppTabBar.tsx`, `docs/features/notifications.md`;
  fase 2: `src/components/v2/Capsules.tsx`, `src/screens/StudentGuideScreen.tsx`, `docs/features/student-tabs.md`,
  `docs/design-system.md`; fase 3: `src/components/studentLesson/RouteThumb.tsx`, `src/components/road/RouteMapFrame.tsx`
  (nuovo), `RouteThumbStatic.tsx` (tolto), `RoadRowsV2.tsx`, `LessonHistoryRow.tsx`, `StudentRoadSheet.tsx`,
  `StudentNotesDetailScreen.tsx`, `StudentDoneLessonSheet.tsx`, `app/(tabs)/home/manage-lesson-details.tsx`,
  `app/(tabs)/home/road-percorso.tsx`, `app/road/riepilogo.tsx`, `app/road/resoconto.tsx`, `GroupSummary.tsx`,
  `ExamSaved.tsx`, doc (design-system, impact-map, reglo-road, dettaglio-allievo).
