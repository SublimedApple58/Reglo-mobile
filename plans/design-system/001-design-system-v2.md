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
| `V2_SHADOW.float` | 0/1/2 α.06 + 0/4/12 α.08 | solo ciò che galleggia (X sopra la foto, barra fissa) |
| `V2_SHADOW.thumb` | leggera | cursore del segmentato |
| `V2_MOTION` | press 160 · segment 220 · fade 200 · zoomOpen 300 · zoomClose 260 | curva unica `V2_EASE` = bezier(.2,0,0,1), niente overshoot, `ReduceMotion.Never` |
| `V2_TYPE` | largeTitle 32/600 · title 26/600 · headline 19/600 · body 17 · callout 15 · footnote 13/500 | pesi 400–600 |

Regole lime: mai testo lime sul bianco (illeggibile), mai CTA lime, mai più di
2–3 tocchi di lime per schermata. Il giallo `#FACC15` resta dove già c'è (stelle
pagellino) e sparisce col tempo.

Card in lista: **senza ombra e senza bordo** (foto/illustrazione con raggio 16 +
testo sotto, come Airbnb). Card «protagonista» nel dettaglio: fondo `V2.fill`
piatto, una sola per schermata.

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

**Scelta**: adesso lo **zoom fatto da noi** (unico provabile, OTA, iOS = Android,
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
2. **Prefetch al tocco** (`onPressIn` della card → `queryClient.prefetchQuery`):
   i ~100 ms fra pressione e rilascio + i 300 ms dello zoom coprono quasi sempre
   la risposta. Supera la vecchia regola «nessun fetch al tocco» di §15: il
   prefetch non blocca e non ridisegna niente.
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

## Fasi

1. **Fondamenta + demo**: token v2, piano, design-system aggiornato (clay segnato
   come superato), schermata dimostrativa sul simulatore (lista → zoom → dettaglio,
   skeleton, CTA piatte, lime, form sheet). ← questa sessione
2. **Componenti base v2** in `src/components/v2/`, `FormSheet` con la X piatta,
   tab bar e testata nativa con i colori v2.
3. **Zoom come pattern**: `ZoomCard`/`ZoomDetail` riusabili; decisione SDK 55 +
   build nativa per il confronto con `Link.AppleZoom` (scelta di Tiziano).
4. **Zero spinner**: prefetch e skeleton schermata per schermata (48 file).
5. **Migrazione schermate**: istruttore/titolare (agenda, allievi, scheda allievo,
   Road), poi allievo; anteprime prima, con X su ciò che si toglie.
6. **Pulizia**: via `clay.ts`, componenti clay e regole superate dal doc.

## Stato

- **Fatto**: fase 1 — token `src/theme/v2.ts`, piano, §V2 in
  `docs/design-system.md`, demo in `app/dev/` (rotta solo `__DEV__`), FlashList 2.
- **In corso**: —
- **Prossimo passo**: raccogliere il feedback di Tiziano sulla demo (zoom,
  nero #222, lime, form sheet) e applicarlo alla demo; SOLO dopo il suo ok,
  fase 2: `src/components/v2/` a partire da Button, IconButton, Segmented,
  Skeleton presi dalla demo (`src/screens/dev/uiV2/`). Fase 1 committata in
  `240fc75` (12/12/2026).
- **Ancora aperto**: confronto con lo zoom nativo (serve la decisione di
  Tiziano su SDK 55 + build nativa); `plans/design-system/DESIGN_SYSTEM.md` è
  una copia vecchia di ~1600 righe rispetto a `docs/design-system.md` (da
  riallineare o togliere); il `CLAUDE.md` del mobile parla ancora di #111111 e
  clay (da aggiornare quando la v2 è approvata).
- **Simulatore e Metro**: lasciati accesi sulla demo a fine sessione (12/12)
  perché Tiziano la provi; Metro avviato da questo worktree su :8081 con API
  di staging. Spegnerli quando Tiziano ha finito di provarla.
- **Decisioni**:
  - Zoom fatto da noi con Reanimated (gli altri due non sono nel binario; vedi
    «Prova»).
  - Dettaglio come rotta `transparentModal` (non overlay dentro la lista): copre
    la testata nativa e sopra ci si apre il form sheet nativo.
  - Raggio unico 16; lime solo riempimento; card di lista senza ombra.
  - expo-image NON è nel binario 2.5.0: la demo non usa foto (illustrazioni SVG);
    expo-image entra con la prossima build nativa.
  - Testata nativa: `headerLargeTitle` + `headerTransparent` (con `headerStyle`
    opaco il titolo non collassava). FlashList 2 funziona sotto la testata
    nativa; l'intestazione della lista è la prima cella.
  - Nel dettaglio l'offset dello scroll si legge con `useScrollViewOffset`
    (il `useAnimatedScrollHandler` non arriva quando lo ScrollView sta dentro
    `Gesture.Native()`).
  - La card in lista riappare solo allo smontaggio del dettaglio (prima: testo
    sdoppiato per ~300 ms); alla chiusura la card si rimisura (guida spostata).
  - Il layout `app/dev` chiama `LogBox.ignoreAllLogs()` (solo sviluppo) per
    provare la demo senza banner.
- **Nota per chi lavora qui**: su questo Mac non c'è watchman e Metro a volte
  perde modifiche ai file; per verificare, scaricare il bundle GIUSTO
  (`/entry.bundle?platform=ios&dev=true`, l'app parte da `entry.ts`) e
  cercare il codice nuovo; se manca, riavviare Metro con `--clear`.
- **Catture**: `/tmp/hiro-anteprime/ui-v2/` (6 schermate + `zoom-transizione.mp4`).
- **File toccati**: `src/theme/v2.ts`, `src/screens/dev/uiV2/*`, `app/dev/*`,
  `app/_layout.tsx` (AuthGate lascia passare `dev` solo in `__DEV__`),
  `docs/design-system.md`, `package.json` (flash-list).
- **Come aprire la demo**: Metro dal worktree + `xcrun simctl openurl booted
  "com.tiziano.developer.reglo-mobile:///dev/ui-v2"`.
