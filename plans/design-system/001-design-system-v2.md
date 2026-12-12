# Design system v2 — piatto, nero morbido, lime, zoom dalla card

Branch `feat/ui-v2-design-system` (worktree `reglo-mobile-worktrees/ui-v2`, nato da
`feat/reg-966-profilo-allievo`). Direzione di Tiziano del 12/12/2026: riferimento
Airbnb, fluidità nativa al massimo.

## Obiettivo

Superare il clay v2 (REG-639) con un design system **piatto**:

1. **Firma = zoom dalla card**: tocco una card, la card si allarga e diventa il
   dettaglio; uscendo si richiude nella card. Pattern unico per aprire un dettaglio.
2. **Zero spinner**: cache subito, prefetch al tocco, skeleton con la forma vera.
3. **Componenti piatti**: niente luci interne né riflessi, ombre appena accennate.
   Il 3D resta solo nelle icone e nelle illustrazioni.
4. **Colori**: nero morbido `#222222` piatto per testi e CTA; **lime** come colore
   tema in pochi punti, mai sulle CTA; niente blu; fondo bianco.
5. **Prestazioni**: animazioni sul thread UI, FlashList dove la lista è lunga.

## Token (`src/theme/v2.ts`)

| Token | Valore | Uso |
|---|---|---|
| `V2.ink` | `#222222` | testo principale, CTA primaria piatta, spunte |
| `V2.ink2` / `ink3` | `#6A6A6A` / `#929292` | secondario / terziario e placeholder |
| `V2.fill` / `fillPressed` | `#F2F2F2` / `#E8E8E8` | binario segmentato, skeleton, bottone secondario |
| `V2.line` | `#EBEBEB` | divisori 0.5 pt, bordo card piatte |
| `V2.lime` | `#C8F169` | SOLO riempimento con contenuto `#222` sopra (barra di avanzamento, punto «adesso», partenza del percorso) |
| `V2.limeSoft` / `limeInk` | `#F1FBD9` / `#3D5A0B` | un dato messo in luce, al massimo una volta per schermata |
| `V2_RADIUS` | **16** | raggio UNICO: card, CTA, campi, foto, segmentato. I tondi sono cerchi |
| `V2_CTA_HEIGHT` | 52 | CTA |
| `V2_SHADOW.card` | 0/0/1 α.04 + 0/6/20 α.09 | card vere: toccabili (guida = mappa + allievo) o l'unica protagonista con contenuto vero — calibrata sui riferimenti Airbnb di Tiziano (12/12) |
| `V2_SHADOW.float` | 0/1/3 α.05 + 0/8/24 α.12 | ciò che sta in primo piano (X sopra la foto, barra fissa) |
| `V2_SHADOW.thumb` | leggera | cursore del segmentato |
| `V2_MOTION` | press 160 · segment 220 · fade 200 · zoomOpen 300 · zoomClose 260 | curva unica `V2_EASE` = bezier(.2,0,0,1), niente overshoot, `ReduceMotion.Never` |
| `V2_TYPE` | largeTitle 32/600 · title 26/600 · headline 19/600 · body 17 · callout 15 · footnote 13/500 | pesi 400–600 |

Regole lime: mai testo lime sul bianco (illeggibile), mai CTA lime, mai più di
2–3 tocchi di lime per schermata. Il giallo `#FACC15` resta dove già c'è (stelle
pagellino) e sparisce col tempo.

Card in lista (toccabili, si allargano nel dettaglio): **bianche con l'ombra
morbida `card`**, mappa/foto in alto e testo dentro (Tiziano 12/12: «ombre
leggere, non sgravate», poi fase 2b). **Niente card decorative**: mai una card
fatta solo per un'icona o un riassunto; il riepilogo è una riga sotto la data.
Icona 3D solo dove dice qualcosa, soprattutto lo stato vuoto a tutta pagina.

## Componenti base (fase 2)

`src/components/v2/`: `PressableScale`, `Button` (primary `#222` piatto ·
secondary `V2.fill` · plain), `IconButton` (cerchio 34, bianco con `float` sopra
le foto, `V2.fill` sul bianco), `Segmented` (binario `fill`, cursore bianco
trascinabile come iOS), `Row`/`List` (divisori 0.5 pt, niente card in rilievo),
`Skeleton` (blocchi `fill` con la forma vera, luccichio lento in opacità),
`SheetHeader` (titolo + X piatta) da portare dentro `FormSheet`, `ZoomCard` +
`ZoomDetail` (transizione). Gli omonimi clay restano finché le schermate non sono
migrate, poi si tolgono.

## Transizioni — la grammatica unica

| Cosa | Movimento |
|---|---|
| Aprire un dettaglio | **zoom dalla card** (300 ms apertura, 260 chiusura); ritorno con X, trascinando giù o verso destra (interattivo, segue il dito) |
| Azione rapida | **form sheet nativo** (`FORM_SHEET`), altezza adattiva, niente grabber, X in alto a destra |
| Cambio tab | **nessuna animazione** |
| Contenuto che arriva | dissolvenza 200 ms skeleton → dati, niente entrate dal basso |

### Prova: zoom nativo iOS 18 contro shared transitions Reanimated 4 (12/12/2026)

Prova fatta sul binario installato sul simulatore (Reglo 2.5.0 Debug, l'unico
che si può usare senza build nativa):

- **Zoom nativo iOS 18** (`UIViewController.preferredTransition = .zoom`): in
  expo-router lo espone `Link.AppleZoom`, che arriva con **expo-router 55 / SDK
  55**; noi siamo su expo-router 6.0.23 e react-native-screens 4.16, e nel
  binario (`Reglo.debug.dylib`) non c'è nessun simbolo della transizione zoom.
  → **non provabile** senza aggiornare SDK e rifare la build nativa.
- **Shared element transitions di Reanimated 4**: nella 4.1.6 installata
  `sharedTransitionTag` **non esiste** (con la New Architecture tornano dalla
  4.2 dietro un flag statico, che richiede anch'esso una build nativa).
  → **non provabile** senza build nativa.
- **Zoom fatto da noi con Reanimated 4.1** (quello della demo): la card si
  misura al tocco, il dettaglio è una rotta vera (`transparentModal` senza
  animazione di sistema) che parte dal rettangolo della card e si allarga a tutto
  schermo; dimensioni, raggio, scala dell'illustrazione e dissolvenze girano sul
  thread UI; chiusura interattiva col dito (Gesture Handler). **Gira oggi, solo
  JS, va in OTA, uguale su Android.**

**Scelta (definitiva, Tiziano 12/12: niente zoom nativo né SDK 55)**: lo **zoom fatto da noi** (unico provabile, OTA, iOS = Android,
controllo totale su curva e chiusura interattiva). È incapsulato in
`ZoomCard`/`ZoomDetail`, così quando si farà la build nativa con SDK 55 si
confronta a pari schermata con `Link.AppleZoom` (più «di sistema»: ritorno col
pinch e col bordo, ma solo iOS 18+ e meno controllo sul contenuto) e si tiene il
più fluido. La decisione SDK 55 + build nativa è di Tiziano.

## Dati senza spinner (strategia)

Oggi **48 file** usano `ActivityIndicator` (non 31).

1. **Cache prima di tutto**: React Query con persister su file (c'è già in
   `app/_layout.tsx`): ogni schermata mostra subito l'ultimo dato e aggiorna in
   silenzio (stale-while-revalidate). Niente spinner quando c'è un dato in cache.
2. **Niente fetch al tocco** (decisione 12/12, fase 4: resta la regola di §15;
   il «prefetch al tocco» previsto prima è tolto). I dati si preparano prima:
   cache persistita, aggiornamento in silenzio al ritorno sulla schermata, e
   dove serve un prefetch quando la lista si carica, mai sul tocco.
3. **Ciò che la card sa si vede subito**: il dettaglio parte dai dati della card
   (nome, ora, percorso); solo la parte che manca ha lo skeleton.
4. **Skeleton con la forma vera** (stesse altezze e posizioni del contenuto),
   dissolvenza 200 ms ai dati, mai uno spinner centrato.
5. **Azioni**: il bottone non cambia etichetta; dove serve un'attesa breve resta
   il segno dentro il bottone (regola esistente), mai a pagina intera.
6. Migrazione a gruppi (fase 4): prima le schermate più aperte (agenda, allievi,
   scheda allievo, guide allievo), poi il resto; un elenco dei 48 file nel piano.

## Liste

FlashList 2 (`@shopify/flash-list` 2.0.2, versione di SDK 54, **solo JS**: niente
build nativa) per le liste lunghe (allievi, storico guide, notifiche). Righe memo,
niente mappe in lista (`RouteThumbStatic`/illustrazioni SVG).

## SDK 55 (ricognizione 12/12/2026, fase 3)

Da SDK 54 a **SDK 55** (`expo` 55.0.32; l'ultimo SDK uscito è il 58, ma il 55 è
quello scelto: lì arriva `Link.AppleZoom`).

| Pacchetto | Ora | SDK 55 |
|---|---|---|
| react-native / react | 0.81.5 / 19.1 | **0.83.10 / 19.2** |
| expo-router | 6.0.23 | **55.0.18** (`Link.AppleZoom`, `Link.AppleZoomTarget`, `usePreventZoomTransitionDismissal`; iOS 18+) |
| react-native-screens | 4.16 | 4.23 |
| reanimated / gesture-handler | 4.1.1 / 2.28 | 4.2.1 / 2.30 |
| react-native-maps | 1.20.1 | 1.27.2 (`AIRMap.m` → `AIRMap.mm`) |
| moduli expo-* | 7…31 | tutti 55.x |
| @expo/ui | 0.2.0-beta.9 | 55.0.x |

Cosa comporta:
- **expo-av è tolto da SDK 55**: si passa a `expo-audio` (suoni di Road,
  `src/road/sounds.ts`) e `expo-video` (video di `SignupSchoolScreen` e
  `BookingSuccessOverlay`). Moduli nativi nuovi: solo con la build.
- **Patch**: `expo-router` (icone a colori della tab bar, REG-800) non serve
  più: expo-router 55 ha `renderingMode: 'original'`; `react-native-maps`
  (luoghi di Apple Mappe nascosti, REG-723) va rifatta sulla 1.27 in `AIRMap.mm`.
- `@expo/ui` (solo `SFSymbol.tsx`) passa dalla beta alla 55: API da ricontrollare.
- Modulo locale `modules/document-scanner` (Expo Modules API): da ricompilare.
- Xcode 26.2 va bene; simulatori iOS 18.6 e 26.2 presenti.
- **Disco**: 13 GB liberi (94%): bastano per una build di sviluppo, ma stretti.
- Coorte OTA: con moduli nativi nuovi serve `runtimeVersion` nuovo alla prossima
  build vera (decisione di rilascio, non ora).

## Fasi

1. **Fondamenta + demo**: token v2, piano, design-system aggiornato (clay segnato
   come superato), schermata dimostrativa sul simulatore (lista → zoom → dettaglio,
   skeleton, CTA piatte, lime, form sheet). ← questa sessione
2. **Componenti base v2** in `src/components/v2/`, `FormSheet` con la X piatta,
   tab bar e testata nativa con i colori v2.
3. **Zoom come pattern + SDK 55**: aggiornamento a Expo SDK 55 (build nativa di
   sviluppo locale), `ZoomCard`/`ZoomDetail` riusabili che scelgono da soli:
   iOS = zoom nativo (`Link.AppleZoom`, gesti di sistema), Android = il nostro
   zoom Reanimated. Controllo che il resto dell'app parta con l'SDK 55.
4. **Zero spinner**: prefetch e skeleton schermata per schermata (48 file).
5. **Migrazione schermate**: istruttore/titolare (agenda, allievi, scheda allievo,
   Road), poi allievo; anteprime prima, con X su ciò che si toglie.
6. **Pulizia**: via `clay.ts`, componenti clay e regole superate dal doc.

## Stato

- **Fatto**:
  - fase 1 (`240fc75`, stato in `91c4b50`): token, piano, §V2, demo, FlashList 2.
  - **fase 2** (12/12/2026): correzioni di Tiziano dopo la demo («bellissimo»,
    zoom perfetto) — ombra `V2_SHADOW.card` stile Airbnb (calibrata sui suoi due
    riferimenti; `float` rivista) e icona 3D nella demo (volante esistente,
    `assets/icons3d-ai/volante.png`, nella card protagonista «5 guide» in cima
    alla lista: niente Gemini, c'era già). Componenti in `src/components/v2/`:
    `PressableScale`, `Button` (primary/secondary/plain, `busy` coi puntini),
    `LoadingDots`, `IconButton`, `Segmented`, `SkeletonPulse`/`Bone`, `Card`
    (hero/fill/plain), `FormSheet` (= `FormSheet` di Reglo con `look="v2"`: X
    piatta, titolo #222), `V2_NATIVE_HEADER`. Tab bar: voce accesa #222 (nativa
    e Android). Demo migrata ai componenti (via `parts.tsx`), «Sposta» ora è un
    `FormSheet` v2. Doc: §V2.1 ombre e icona, §V2.5 componenti; CLAUDE.md e
    AGENTS.md del mobile su v2 (#222, clay = legacy); `DESIGN_SYSTEM.md`
    ridotto a rimando (era una copia vecchia).
  - **fase 2b** (12/12/2026, correzione di Tiziano sulle catture della fase 2:
    «non voglio ricominciare a vedere ste card fluttuanti fine a se stesse con
    solo un'icona dentro»): via la card «5 guide» col volante, il riepilogo è
    una riga sotto la data («5 guide · 5 h · fino alle 17:30 · 2 da pagare»);
    l'ombra `card` va sulle card delle guide (bianche, mappa in alto, testo
    dentro; lo zoom parte dal riquadro bianco con l'ombra che si spegne);
    «Domani» senza guide = stato vuoto a tutta pagina col volante («Giornata
    libera»; spostando una guida a domani la card compare). Principio «niente
    card decorative» in `docs/design-system.md` §V2.1, `Card`, `v2.ts`, CLAUDE.md.
  - fase 2b approvata da Tiziano (12/12).
  - **fase 3** (12/12/2026): SDK 55 (`c86be29`: expo-av → expo-audio/expo-video,
    patch mappe rifatta su 1.27.2, patch router sostituita da `renderingMode`,
    `showsPointsOfInterests`, app.json senza newArch/edgeToEdge); build iOS di
    sviluppo LOCALE (`npx expo run:ios`, 0 errori); `ZoomCard`/`ZoomDetail` in
    `src/components/v2/zoom/` (iOS `*.ios.tsx` = `Link.AppleZoom` nativo con
    chiusura trascinando giù e dal bordo, Android = il nostro Reanimated) e demo
    migrata; `RowCard` + §V2.6 «Profondità, piatto e icone 3D» dai riferimenti
    Airbnb di Tiziano, applicata al dettaglio («Prima della guida»: punto
    d'incontro con miniatura del percorso, documenti con icona 3D, suggerimento
    grigio chiudibile «Ritira le chiavi»). Giro di controllo SDK 55: login
    istruttore su staging, Agenda, Road (mappa), Allievi, Tu: tutto parte.
    Catture e video in `/tmp/hiro-anteprime/ui-v2/fase3/`.
  - **correzione fase 3** (12/12, `af97e21`): in `RowCard` l'icona 3D sta
    direttamente sul fondo della card, niente riquadro colorato (via il token
    `fillSoft`); la foto/mappa resta con angoli tondi. Regola in §V2.6, vale
    per tutte le righe-card. Cattura `fase3/4-righe-card-v2.png`. Riga SDK 55
    di CLAUDE.md in commit.
  - fase 3 approvata da Tiziano (12/12).
- **In corso — fase 4 «Zero spinner», primo giro: Agenda e Allievi** (12/12).
  Vincoli di Tiziano: nessuno spinner che aspetta i dati; cache + aggiornamento
  in silenzio; skeleton sobri v2 (bianco, niente grigi pesanti); contenuti in
  dissolvenza 150–250 ms (mai di botto, mai lenti); immagini con expo-image
  (memoria + disco, placeholder); niente fetch al tocco; liste FlatList con
  righe memo; niente layout transitions su contenitori con ombre; mai
  `useReducedMotion`/`reducedMotion="user"`.
  Cosa si fa in questo giro:
  1. `useReveal`/`FadeInView` in `src/components/v2/reveal.tsx`: skeleton →
     contenuto incrociati in 200 ms solo in opacità (niente `entering`).
  2. Allievi: dati in React Query persistito (`useStudentsTab`, solo dati
     compatti, non le 500 guide), skeleton v2 con la forma delle righe,
     righe che entrano in dissolvenza, volti e card esame senza `entering`.
  3. Agenda: settimana e «Giorno della scuola» con skeleton v2 e blocchi che
     entrano in dissolvenza (oggi compaiono di botto: `timelineFadeSV` non è
     collegato a niente). La cache c'era già (idratazione da bootstrap).
  4. `FadeImage` su expo-image (`memory-disk`, `cacheKey` senza la firma
     dell'URL); `expo-image` 55.0.11 dipendenza diretta (è già nel binario).
  Poi: scheda allievo, guide allievo, il resto dei 48 file (giri successivi).
  Fatti (non ancora visti a schermo): punti 1, 2, 3.
  - **Correzione di Tiziano sullo zoom** (12/12, fatta): al ritorno la card
    restava un attimo senza ombra e con gli angoli in basso squadrati. Regola
    nuova in §V2.6 punto 6 (vale per tutto il DS): **zoom solo sulle card
    piatte** (foto/mappa raggio 16 + testo sotto, niente contenitore né ombra);
    le card bianche con ombra toccabili aprono con un **push nativo da destra**.
    `ZoomCard` iOS: sorgente di `Link.AppleZoom` = solo la foto (figlia diretta,
    raggio e ritaglio suoi; stile appiattito, `Slot` non vuole array). Android:
    zoom dal rettangolo della foto, via ombra e testo dentro il dettaglio
    (`cardFooter` tolto). Demo: card Guide piatte, prefetch dei dettagli al
    caricamento della lista (non più al tocco). Video del ritorno su iOS:
    angoli tondi in ogni fotogramma; per ~2 fotogrammi sotto la mappa si vede
    una fascia grigia che si accorcia (il resto del dettaglio dentro lo zoom
    nativo, anche lei con angoli tondi). Android NON provato.
    Catture in `/tmp/hiro-anteprime/ui-v2/fase4/` (1–4).
  - Correzione zoom approvata da Tiziano (12/12; la fascia grigia del ritorno va bene).
  - Punto 4 fatto: `FadeImage` su expo-image (`memory-disk`, `cacheKey` senza
    firma, skeleton v2 come placeholder, 200 ms, niente dissolvenza se in
    memoria; `private` = solo memoria per `DocumentViewer`); `expo-image`
    ~55.0.11 diretta; `clearPhotoDiskCache` svuota anche expo-image. Doc:
    `features/notes.md` (dati della tab Allievi), impact-map, §V2.3, swaps.md.
  - Catture Allievi fatte (`fase4/5-allievi-skeleton.png`, `6-allievi-caricata.png`,
    da cache vuota con un ritardo locale poi tolto). Dal video: il segmentato
    «I miei · Tutti» compariva solo coi dati e spingeva giù la lista → ora la
    modalità autonoma si legge prima dalla cache di `useInstructorSettings`
    (la stessa dell'Agenda). Resta: le righe 3–6 arrivano un istante dopo le
    prime due (seconda passata della FlatList), dentro la dissolvenza.
  - **Fase 4, primo giro (Agenda e Allievi): chiuso.** Restano per giri futuri:
    scheda allievo, guide allievo, gli altri file con `ActivityIndicator`.
- **Prossimo passo**: fase 4b «Airbnb 1:1» (sotto).
- **Da sapere (fase 3)**: durante la prima registrazione è crashato SpringBoard
  del simulatore (stack in `XCTAutomationSupport`, cioè l'automazione di
  Maestro), non l'app: al secondo giro identico tutto regolare. Il tasto Invio
  di Maestro non invia il login: si tocca «Accedi».
- **Per allineare la 2.5.0 (worktree reg-966, NON toccata)**: è sullo SDK 54.
  Servirà: bump a SDK 55 (stessi pacchetti di `c86be29`, react-native-worklets
  fisso a 0.7.4); expo-av → expo-audio (`src/road/sounds.ts`) ed expo-video
  (`BookingSuccessOverlay`, `SignupSchoolScreen`); patch
  `react-native-maps+1.27.2.patch` al posto della 1.20.1; togliere
  `patches/expo-router+6.0.23.patch` e usare `NativeTabs.Trigger.Icon
  renderingMode="original"`; `showsPointsOfInterest` → `showsPointsOfInterests`;
  app.json senza `newArchEnabled`/`edgeToEdgeEnabled`; `runtimeVersion` nuovo e
  build nativa nuova (gli OTA della 2.4.x/2.5.0 non sono compatibili). Più
  semplice: far partire la 2.5.x da questo branch dopo il merge, invece di
  rifare il bump a mano.
- **Ancora aperto**: Android non ancora provato con l'SDK 55 (emulatore mai
  acceso in fase 3: uno alla volta); il video di signup (expo-video) non è
  stato aperto a schermo.
- **Simulatore e Metro**: accesi sulla demo (Metro riavviato con `--clear`
  il 12/12 dopo la fase 2, da questo worktree, API staging). Spegnerli quando
  Tiziano ha finito.
- **Decisioni**:
  - Zoom: **iOS = zoom nativo** (`Link.AppleZoom`, expo-router 55) **,
    Android = il nostro Reanimated**, dietro `ZoomCard`/`ZoomDetail` che
    scelgono per piattaforma (Tiziano 12/12, dopo la fase 2b: ha cambiato idea
    rispetto al NO di poco prima). Si aggiorna a SDK 55 e si rifà la build
    nativa: niente remore sull'OTA.
  - Niente card decorative (solo icona o riassunto): card solo per contenuti
    toccabili o per l'unica protagonista con contenuto vero (Tiziano 12/12).
  - Stato vuoto: volante (`assets/icons3d-ai/volante.png`), non la tazzina
    `MORALE_ART.espresso` (quasi tutta bianca, contro la regola dell'icona viva).
  - Ombre (2b + §V2.6): `card` sulle card vere (card delle guide che si
    aprono a zoom, righe-card con miniatura), `float` su ciò che galleggia; mai
    su righe di lista semplici né su card decorative. Icone 3D solo piccole
    (miniatura di `RowCard`) o grandi (momento a tutta pagina).
  - `FormSheet` v2 = stesso componente con `look="v2"` (non un secondo foglio):
    altezza, gesti, `busy`/`dirty` restano in un posto solo.
  - Dettaglio come rotta `transparentModal` (non overlay dentro la lista): copre
    la testata nativa e sopra ci si apre il form sheet nativo.
  - Raggio unico 16; lime solo riempimento.
  - expo-image NON è nel binario 2.5.0: la demo non usa foto (illustrazioni SVG).
  - Testata nativa: `headerLargeTitle` + `headerTransparent` (`V2_NATIVE_HEADER`).
  - Nel dettaglio l'offset dello scroll si legge con `useScrollViewOffset`.
  - La card in lista riappare solo allo smontaggio del dettaglio.
  - Il layout `app/dev` chiama `LogBox.ignoreAllLogs()` (solo sviluppo).
- **Nota per chi lavora qui**: su questo Mac non c'è watchman e Metro perde
  modifiche ai file (successo anche in fase 2); per verificare, scaricare
  `/entry.bundle?platform=ios&dev=true` (l'app parte da `entry.ts`) e cercare
  il codice nuovo; se manca, riavviare Metro con `--clear`. Con Maestro le
  righe-orario del foglio si toccano a coordinate (`point`), non per testo.
- **Catture**: fase 3 in `/tmp/hiro-anteprime/ui-v2/fase3/` (lista, zoom a metà,
  dettaglio, righe-card, video `zoom-nativo-ios.mp4`); fase 1 in `/tmp/hiro-anteprime/ui-v2/`; fase 2 in
  `/tmp/hiro-anteprime/ui-v2/fase2/` (lista, ombra della card, dettaglio, foglio).
- **File toccati (fase 3)**: `package.json`/lock, `app.json`, `patches/`,
  `app/(tabs)/_layout.tsx`, 10 file di mappe, `src/road/sounds.ts`,
  `BookingSuccessOverlay.tsx`, `SignupSchoolScreen.tsx`, `src/components/v2/zoom/*`
  (nuovi), `src/components/v2/RowCard.tsx` (nuovo), `src/components/v2/index.ts`,
  `src/theme/v2.ts` (`fillSoft`), `src/screens/dev/uiV2/*`, `app/dev/_layout.tsx`,
  `docs/design-system.md` (§V2.2, §V2.5, §V2.6), `CLAUDE.md`.
- **File toccati (fase 2)**: `src/theme/v2.ts`, `src/components/v2/*` (nuovi),
  `src/components/SheetScaffold.tsx` (`look`), `src/components/AppTabBar.tsx`,
  `app/(tabs)/_layout.tsx` (#222), `src/screens/dev/uiV2/*` (via `parts.tsx`),
  `app/dev/_layout.tsx`, `docs/design-system.md`, `docs/architecture/theme.md`,
  `CLAUDE.md`, `AGENTS.md`, `plans/design-system/DESIGN_SYSTEM.md`.
- **Come aprire la demo**: Metro dal worktree + `xcrun simctl openurl booted
  "com.tiziano.developer.reglo-mobile:///dev/ui-v2"`.
