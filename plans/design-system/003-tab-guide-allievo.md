# 003 — Tab «Guide» dell'allievo in v2 (tavola 82) e i suoi fogli

Parte del piano 001 (design system v2). Branch/worktree `ui-v2-maplibre`, solo commit locali.

## Obiettivo

La tab «Guide» dell'allievo 1:1 con la tavola 82 approvata da Tiziano il 13/12/2026
(`/tmp/hiro-anteprime/ui-v2/guide-allievo/82-capsule-e-lime.png`): capsule «Fatte |
In programma» in cima (scelta #383838, mai lime), righe con miniatura (B), lime solo
in tre punti: voce attiva della tab bar, giorno della PROSSIMA guida nel cerchio lime,
puntino lime su «Fatte» e sulla guida col pagellino nuovo. Poi i 5 fogli che si
aprono da lì, ricorsivamente, con la scelta motivata zoom / foglio / push.

## Fasi

1. **La tab** — `StudentGuideScreen` in v2: via copertina e clay, capsule trascinabili
   con haptic (estese in `ScopeCapsules`, usate anche dall'Agenda), «Guide» grande,
   card «Come stai andando», riepilogo, mesi, righe 76 con miniatura 64, card data per
   «In programma», puntino «pagellino nuovo» (salvato sul telefono), skeleton della
   stessa forma, dissolvenza fra gli elenchi. Catture finali della tab affiancate
   alla tavola 82.
2. **Tavola dei 5 fogli** — `guide/lesson` (guida fatta), `guide/level` (Come stai
   andando), `lesson-detail` (guida in programma, condiviso con la home),
   `group-lesson-detail` (posto di gruppo, condiviso), `road-map` (mappa a tutto
   schermo) e le loro foglie: oggi con la X su ciò che si toglie/sposta, dopo in v2,
   scelta zoom/foglio/push motivata. Ok di Tiziano.
3. **Codice dei fogli** — dalla tavola approvata, foglie comprese; catture finali
   affiancate in `/tmp/hiro-anteprime/ui-v2/guide-allievo/finale/`; simulatore e
   Metro spenti.
4. **Zoom della guida fatta, iOS** (tavole 91 e 92, approvate 13/12) — dalla lista
   alla guida fatta con lo zoom nativo: con Road la sorgente è la miniatura e si
   allarga nella copertina mappa (sotto la mappa viva c'è il tracciato disegnato,
   la mappa compare dopo l'arrivo e sfuma alla partenza del ritorno); senza Road la
   sorgente è la riga intera e la pagina non ha copertina. Secondo zoom dalla
   copertina alla mappa a tutto schermo (tondo «espandi» o tocco sulla mappa), la
   tab bar scende; si torna con la X o trascinando giù. Typecheck e commit; catture
   vere col via sul simulatore.
5. **Zoom della guida fatta, Android** — lo stesso con lo zoom Reanimated
   (`transparentModal`, come `ZoomDetail`), stessi due capi.

## Stato

- **Fatto**: fase 1 (13/12 sera) — tab in v2, capsule trascinabili condivise con l'Agenda,
  `guideSeenStore`, `RowCard lead`, doc aggiornate. Finali affiancate alla tavola 82 in
  `/tmp/hiro-anteprime/ui-v2/guide-allievo/finale/01-fatte.png`, `02-in-programma.png`,
  `03-caricamento.png` (allievo6 su staging; pagellino, 3 guide future e tracciati finti
  dall'harness locale `app/dev/guide.tsx`, mai in commit).
- **Fatto**: fase 2 — tavola 90 APPROVATA da Tiziano (13/12): `/tmp/hiro-anteprime/ui-v2/guide-allievo/90-fogli-della-tab.png`.
- **Fatto**: fase 3 (13/12 sera) — i 5 fogli 1:1 con la tavola 90: `guide/lesson` è una pagina push
  con la mappa come copertina elastica (fascia bianca in cima quando la copertina esce), `guide/level`,
  `lesson-detail` e `group-lesson-detail` (ora `FORM_SHEET` in tutti e due gli stack) in FormSheet v2,
  `road-map` invariata. Pezzi in `src/components/studentLesson/V2LessonParts.tsx`; doc
  `docs/features/student-lesson-sheets.md`. Finali affiancate in `/tmp/hiro-anteprime/ui-v2/guide-allievo/finale/`
  (01–04 + 05 foglie: pagina scorsa, conferma del ritiro, mappa a tutto schermo).
- **Fatto dopo la fase 3** (13/12 notte, commit locali): rifiniture tavola 90 (cd3e5b7); tessera della
  zona col pin di Airbnb #222 per le guide senza Road, miniature coi capi lime, mappe del percorso nere
  con la V1 dei capi (tondo lime / goccia nera a scacchi) (eff572d). Tavole 91–95 in
  `/tmp/hiro-anteprime/ui-v2/guide-allievo/`. Icona della tab «Guide»: nessuna scelta, ferma.
- **Fatto**: fase 4 (zoom iOS, codice; typecheck pulito, NON ancora provata sul simulatore):
  - lista: `Link` + `Link.AppleZoom` nelle righe di `StudentGuideScreen` (sorgente = miniatura col percorso,
    altrimenti la riga intera con fondo bianco); `openDone(lesson, navigate)` prepara solo il seed su iOS;
  - pagina: `Link.AppleZoomTarget` sulla copertina di `DoneLessonPage`; `CoverRoute` = tracciato disegnato
    (`RouteArt`) sotto la mappa viva, che compare dopo `transitionEnd` (+200 ms) e sfuma a `transitionStart`
    di chiusura / `beforeRemove`; tondo «espandi» sulla copertina;
  - secondo zoom: spazio trasparente sopra la copertina = sorgente, `guide/road-map` push su iOS con la tab
    bar coperta (`useTabBarCover`), modale su Android;
  - pezzi condivisi in `src/components/studentLesson/RouteThumb.tsx` (`routePath`, `RouteArt`, `RouteThumb`, `ZoneTile`);
  - principio header (Tiziano 13/12): a scroll 0 solo i comandi; titolo piccolo e filo entrano insieme quando
    il titolo grande passa sotto la barra. Corretto in `DoneLessonPage` (senza copertina era sempre acceso) e in
    `ClayLargeTitle` (il filo entrava a 8 pt, prima del titolo): vale per tutte le schermate che lo usano.
- **Dati di prova su STAGING per allievo6** (13/12 sera, col via di Tiziano; «Autoscuola Reglo» = demo di staging):
  - script `plans/design-system/003-dati-allievo6.ts` + tracce `003-dati-allievo6-percorsi.json` (strade vere di Milano
    da OSRM). Rilanciarlo è idempotente; **`--remove` toglie tutto e rispegne le note all'allievo** (comando in testa
    al file, da `reglo/`). Ogni guida creata ha `agendaNote = "dati-prova allievo6 (piano 003)"`.
  - `CompanyService.limits.studentNotesEnabled` acceso (era `false`); `roadEnabled` era già `true`, non toccato.
  - Guide fatte con Road (sessione, punti, segnalazioni in cascata):
    - `0a4949e2-5656-40b7-955d-7b7042e62ee4`: sab 22/11, 10:00, 60 min, Marco Bianchi, 17,8 km (Sempione, Jenner, Centrale); senza pagellino;
    - `14300fa3-cf49-4924-938c-28484d42fd38`: gio 27/11, 16:00, 90 min, Chiara Marino, 20,7 km (Città Studi, Forlanini); pagellino;
    - `2955d300-fe6e-46e3-9128-931056bc6335`: gio 4/12, 15:00, 60 min, Marco Bianchi, 17,3 km (Navigli, Porta Romana); pagellino e nota;
    - `0e5a68e9-6cfc-40f6-ac97-cdec9d5d8aa1`: mer 10/12, 17:00, 60 min, Chiara Marino, 15,6 km (San Siro); pagellino e nota.
  - Sessioni Road: `d00c3a75-…`, `cd720e3a-…`, `36cc1c5f-…`, `3d6a7f34-…`.
  - Guide in programma: `4a83bd4f-4681-485c-b2f9-ef9e551d7d6f` (mar 16/12, 10:00, Chiara) e `db153776-284d-41d2-a08c-2a51decb0d98` (ven 19/12, 15:00, Marco).
  - Da sapere:
    - Il puntino «nuovo» vive sul telefono (`guideSeenStore`). La base è stata fissata quando le note erano spente, quindi vuota: all'aggiornamento tutte le guide con pagellino o nota avranno il puntino, finché non si aprono.
    - Le due vecchie guide di `seed-road-hotspots` di allievo6, a Torino: `5f4655a5-df07-4f44-81d8-08f058b1347d` (11/10) e `8d533dce-75c6-4ac2-b871-95856f977a7b` (20/9).
      - Su ok di Tiziano (13/12) il segno «seed-road-hotspots (REG-643)» è passato da `notes`, che l'allievo vede, ad `agendaNote`, che vede solo lo staff.
      - Lo script REG-643 le cerca per `notes`, quindi il suo `--remove` non le trova più: vanno tolte per id.
      - Per rimettere com'era: `notes` = quel testo e `agendaNote` = null.
- **Road senza stacchi + miniature chiare + dissolvenza header** (13/12 notte):
  - copertina della guida fatta = `RouteCoverArt` (stesse linee e pin della mappa, stessa camera `coverCamera`);
    la mappa MapLibre riceve quella camera ed entra in dissolvenza solo a tessere disegnate
    (`onDidFinishRenderingMapFully`) e a zoom finito. Provato: andata e ritorno ×3 senza blocchi.
  - Una volta l'indietro non rispondeva più ai tocchi (anche la mappa grande), dopo molti giri Maestro senza riavvio;
    riavviata l'app non si è ripresentato. Da tenere d'occhio.
  - `MiniMapBackdrop`: mappa inventata semplice (1 principale, 2 sottili, verde, acqua) dietro `RouteThumb` e `RouteThumbStatic`.
  - `HeaderFade` (20 pt bianco→trasparente) sotto le capsule della tab Guide e sotto la fascia di `TabPage`.
- **In corso**: niente.
- **Prossimo passo**: col via sul simulatore, catture vere tutte insieme: tessera in lista, mappe V1 accanto ad
  Airbnb, zoom andata/ritorno (con e senza Road), secondo zoom, header a scroll 0 e scorso. Poi fase 5 (Android).
- **Da verificare in cattura**: che `Link.AppleZoom` dentro la `FlatList` e la sorgente trasparente del secondo
  zoom diano l'effetto atteso; che gli eventi `transitionStart/End` arrivino col gesto di ritorno; il trascinamento
  in giù sulla mappa grande muove la mappa (si chiude con la X o dal bordo).
- **In sospeso (decisioni di Tiziano)**: icona della tab «Guide» (tavole 93-2 e 94: nessuna scelta, NON
  proporne altre finché non lo chiede); dati veri di allievo6 su staging (accendere note/Road dell'autoscuola,
  percorsi, pagellini, guide future): NON toccare senza il suo ok. Sottotitolo righe 14 vs 16 ancora aperto.
- **Simulatore**: è di Tiziano (iPhone 17 Pro, Metro in «Metro Reglo» dal worktree): mai spegnerli né
  riavviarli; catture solo col via. L'app punta a staging grazie a `.env.development.local` (locale, ignorato).
- **Decisioni (fase 3)**: sottotitoli a 16 come `ListRow` (il design system dice 16, la tavola 14): da confermare.
  La guida passata aperta dalla home resta un foglio (`DoneLessonSheetView mode="sheet"`) con la mappa piatta
  in cima. «Cerca sostituto» compare solo quando il server lo permette (`canSwap`).
- **Offerta**: tavola 65 implementata e committata (07be4a1), finali
  `offerta/finale/05-posto-gia-preso-65.png`, `06-tempo-scaduto-65.png`.
- **Catture**: harness locale non committato `app/dev/guide.tsx` (deep link
  `com.tiziano.developer.reglo-mobile:///dev/guide?view=done|upcoming&fresh=1&slow=1`):
  finge impostazioni, 3 guide future, pagellino e tracciati su allievo6 (staging). Per
  entrare come allievo6 (senza telefono) serve di nuovo, solo in locale, `if (role) return
  null; // FORZATURA LOCALE` in `resolveOnboarding` (`src/utils/onboarding.ts`), da togliere
  prima di ogni commit.
- **Decisioni**:
  - Capsule = `Capsules` (ex `ScopeCapsules` dell'Agenda, spostata in `src/components/v2/`),
    rese trascinabili (la capsula sotto il dito si accende, haptic a ogni cambio, scelta
    al rilascio): una sola capsula in tutta l'app.
  - «Pagellino nuovo» = guida fatta con pagellino o nota condivisi che l'allievo non ha
    ancora aperto. Al primo avvio tutto ciò che c'è già conta come visto (niente pioggia
    di puntini). AsyncStorage `guide.seenPagellino.<userId>`.
  - Righe 76 come la tavola (passo delle righe di dettaglio v2), non 80.
  - La tab bar resta quella nativa di oggi (Home · Guide · Profilo): la tavola la disegna
    a 4 voci solo come contesto, non fa parte di questo lavoro.
  - Codice dell'offerta (5be8489) fermo finché Tiziano non sceglie fra tavola 64 e 65.
- **File toccati**: `src/screens/StudentGuideScreen.tsx`, `src/components/v2/Capsules.tsx`
  (da `src/components/agenda/ScopeCapsules.tsx`), `src/components/v2/RowCard.tsx`,
  `src/components/v2/index.ts`, `src/screens/IstruttoreHomeScreen.tsx`,
  `src/stores/guideSeenStore.ts`, `docs/features/student-tabs.md`, fase 4: `src/components/studentLesson/RouteThumb.tsx`,
  `src/screens/StudentDoneLessonSheet.tsx`, `app/(tabs)/guide/_layout.tsx`, `app/(tabs)/guide/road-map.tsx`,
  `src/components/ClayLargeTitle.tsx`, `docs/features/student-lesson-sheets.md`,
  `docs/features/agenda-istruttore.md`, `docs/impact-map.md`.
