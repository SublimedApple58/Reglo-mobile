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
5. **Airbnb 1:1** (cambio di direzione di Tiziano, 12/12): il DS v2 COPIA
   Airbnb (Reglo = «Airbnb per le autoscuole»); eccezioni: colore di brand al
   posto del rosa e la nostra tab bar nativa liquid glass. Misure prese dalle
   schermate di riferimento (3x) → token e componenti v2 1:1, tabella delle
   misure in §V2 con la regola «copia 1:1 di Airbnb», font più vicino a
   Cereal, demo Guide rifatta stile Airbnb (card piccole, niente mappe a tutta
   larghezza; zoom sulle card piatte), catture affiancate ai riferimenti.
   I giri restanti della fase 4 (scheda allievo, guide allievo, altri file)
   si fanno dopo, già nello stile nuovo.
6. **Migrazione schermate**: istruttore/titolare (agenda, allievi, scheda allievo,
   Road), poi allievo; anteprime prima, con X su ciò che si toglie.
7. **Pulizia**: via `clay.ts`, componenti clay e regole superate dal doc.

## Schermata Reglo → pattern Airbnb (regola «la funzione viene prima», Tiziano 12/12/2026)

Stile 1:1 Airbnb, pattern scelto per quello che si fa nella schermata
(design-system §V2.0). Nessuna funzione sparisce o richiede più tocchi.

| Schermata Reglo | Pattern Airbnb | Perché |
|---|---|---|
| Istruttore · Agenda (`IstruttoreHomeScreen`, anche titolare) | componente rapido: la griglia settimanale resta; testata v2 (titolo 32, tondi grigi, `Segmented`), card «Oggi» e avviso come righe-card di Viaggi, «+» bianco che galleggia | è operativa (si crea, si sposta, si segna); la lista del giorno era già stata scartata il 29/10. La demo Guide in stile Esplora non ha una tab istruttore: questione aperta con Tiziano |
| Istruttore · giornata («Oggi» dalla freccia) | Viaggi: timeline con righe-card | è la sequenza di cosa succede oggi, in ordine |
| Guida aperta (dettaglio, presenza, pagamento, pagellino) | Dettaglio Airbnb (foto in alto, titolo 26) + card in evidenza e componenti rapidi | presenza e pagamento sono azioni operative: CTA nera e selettore presenza diretti (regole REG-828/830) |
| Titolare · Oggi (`OwnerTodayScreen`, `TitolareHomeScreen`) | Viaggi: timeline della giornata dell'autoscuola, righe-card | cosa succede oggi fra istruttori e auto |
| Agenda / disponibilità (`InstructorAvailabilityScreen`, `DefaultAvailabilityEditor`) | componente rapido (griglia) nello stile v2 | si segnano fasce in fretta; Airbnb non ha un equivalente |
| Allievi (`InstructorNotesScreen`) | Messaggi di Airbnb: righe semplici con volto, ricerca e segmentato; esame vicino come riga-card | trovare in fretta una persona: una riga per allievo, niente card per riga |
| Scheda allievo | Profilo: card protagonista (nome, guide fatte, ore) + righe | è il profilo di una persona |
| Allievo · Home (`AllievoHomeScreen`) | Viaggi: prossima guida in card protagonista, poi timeline dei passi (guide, esame) | all'allievo serve «cosa mi succede e cosa devo fare» |
| Allievo · Prenota guida (`SlotOfferSheet`, `LastMinuteSheet`) | componente rapido in form sheet v2 (orari come righe, una CTA) | prenotare è un'azione frequente: pochi tocchi |
| Allievo · Le mie guide / storico (`StudentGuideScreen`) | Esplora (card piatte con mappa) per le passate, riga-card per la prossima | consultazione dello storico |
| Quiz / teoria (`QuizHomeScreen`, `QuizChaptersScreen`) | Esplora: capitoli in carosello, card protagonista per «riprendi» | si sceglie cosa studiare |
| Sessione quiz (`QuizSessionScreen`) | componente rapido a tutto schermo | si risponde in fretta, una domanda alla volta |
| Scambi guide (`StudentSwapsScreen`, `SwapOffersScreen`) | Viaggi: righe-card con azione | proposte da guardare e accettare |
| Notifiche (`NotificationInboxScreen`) | Messaggi/Notifiche Airbnb: righe semplici con miniatura | lista cronologica da leggere |
| Fascicolo / documenti (`FascicoloScreen`) | Viaggi: timeline dei passi della pratica, righe-card con icona 3D | è un percorso a passi con «prossimo passo» |
| Tu (`MoreScreen`) | Profilo: card protagonista coi numeri del mese + righe semplici | profilo e impostazioni dello staff |
| Impostazioni, Altro, Veicoli, Luoghi, Aspetto (`SettingsScreen`, `VehiclesScreen`, `LocationsScreen`) | Profilo: righe semplici con chevron, fogli per modificare | impostazioni |
| Road (guida in corso, mappa) | invariata nella funzione; solo token v2 su fogli e bottoni | operativa in auto, la mappa resta protagonista |
| Fogli rapidi (sposta guida, segnalazioni, esito) | form sheet v2 (foglio Viaggio) | azione veloce che non lascia la schermata |

## Stato

- 12/12 sera (2): foglio «Guida» rifatto da zero con la proposta A (prenotazione Airbnb): testa giorno/orario/stato, `InfoPair`, card Road, righe che aprono `lesson-payment-history`, `lesson-pagellino`, `lesson-types`, `lesson-note`, `lesson-actions` → `reschedule-lesson` / `cancel-fault` (v2, anche per l'agenda). Cattura 13 in attesa di ok. Prossimo: `student-availability`, `student-locations`, Road.
- 12/12 sera: Pagellino del dettaglio approvato (con correzioni fatte). Regole dalle valutazioni Airbnb in design-system. Foglio «Guida» (`manage-lesson-details`) e pagellino della guida (`lesson-pagellino`, stesso componente) in v2; storico pagamento nel foglio nuovo `lesson-payment-history`. Prossimo: `student-availability`, `student-locations`, Road (`road-allievo` → `road-percorso` → segnalazioni / aggiungi / mappa). In attesa dell'ok sulla cattura 11.
- 12/12 sera: matita piena con fessura; via i sottotitoli dei fogli; Pagellino del dettaglio = una riga + foglio `student-pagellino` (niente icone sulle voci). In attesa dell'ok (cattura 8), poi ramo guida aperta → pagellino, disponibilità, luoghi, Road.
- 12/12 sera: set di icone a linea `LineIcon` (24, tratto 1,6, stile Airbnb) al posto delle Ionicons nelle righe v2; capsula `SummaryPill` (patente, cambio, gruppo, esame, luogo + matita) sotto la card del dettaglio al posto della riga «Impostazioni»; foglio «Impostazioni» allievo rifatto in v2 (FORM_SHEET, righe di dettaglio con Toggle). Card protagonista alleggerita: nome e numeri 600, etichette 400, iniziali 500. In attesa delle catture 5/6/7.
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
- **Fase 4 «Zero spinner» — CHIUSA** (approvata da Tiziano 12/12: Allievi con cache e skeleton ok). I giri rimasti (scheda allievo, guide allievo, altri file con `ActivityIndicator`) passano nella fase 6, schermata per schermata. Storia del primo giro: Agenda e Allievi (12/12).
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
- **Fase 5 «Airbnb 1:1» — CHIUSA** (12/12, catture del secondo giro approvate
  da Tiziano). `reglo/CLAUDE.md` (contenitore) allineato: testo sotto le foto 13 pt.
  - Misure prese dai riferimenti (`/tmp/hiro-anteprime/ui-v2/riferimenti/`,
    390 pt a 3x) con script sui pixel: tabella in `docs/design-system.md`
    §V2.0 con la regola «copia 1:1 di Airbnb». Raggi 20/24/12, CTA 48 a
    capsula, tondi 40/28 `#F2F2F2`, margine 24, caroselli 165×157 e 106×100
    con 12 fra le card, scala tipografica 32/26/22/18/17/15/13, ombra card
    rimisurata.
  - Font: **Figtree** (confrontato con DM Sans, Plus Jakarta Sans, Nunito
    Sans: il più vicino a Cereal per larghezza e forme), caricato all'avvio
    in `src/theme/fonts.ts` senza bloccare; pacchetto JS, niente nativo.
  - Componenti: `Button` (capsula 48, `size="small"`), `IconButton` (40,
    `size="sm"` 28), `Card` (`hero` 24, `white` 20/8), `RowCard` (20/8,
    miniatura 64 r12), nuovi `SectionHeader`/`Carousel`, `ZoomCard size`
    (+ `ZoomHero` a riempimento).
  - Demo: Guide = Esplora (titolo grande, «Oggi», «Domani» in carosello
    grande, «Da pagare» in carosello piccolo; zoom dalle mappe piatte); la
    freccia di «Oggi» apre la giornata = timeline di Viaggio (`DayScreen`,
    righe-card bianche → push).
  - Catture `fase4/airbnb-1..4-*.png` affiancate (stessa scala, 3x).
  - Decisioni: foto dei caroselli SENZA l'ombra leggera di Airbnb (lo zoom
    nativo la farebbe sparire e ricomparire: correzione di Tiziano su §V2.6
    p. 6); pesi max 600 (Cereal nei titoli sembra più pieno); testo 13 nelle
    card come Airbnb, sotto i 17 pt della vecchia regola «misure di tocco»
    (confermato da Tiziano 12/12; poi pesi portati a 700/600 nel secondo giro).
  - Non fatto: Android non provato; `FormSheet`/`Segmented` non ancora
    rimisurati; schermate vere non toccate (fase 6).
  - **Secondo giro** (richiesta 12/12): (1) affinare l'uguaglianza pixel per
    pixel alla stessa scala (font e peso dei titoli, anche oltre 600 se Cereal
    è più pieno, purché coerente; spaziature, interlinee, ombre, grigi,
    raggi); rimisurare `FormSheet` con la X e `Segmented`. (2) Testo sotto le
    foto a 13 pt come Airbnb: regola in docs. (3) Etichetta sulla foto
    («Amato dagli ospiti») come componente, solo se dice qualcosa di vero e
    utile («Esame vicino»); chip decorativi sempre vietati. Catture in
    `/tmp/hiro-anteprime/ui-v2/fase5/`.
  - Secondo giro FATTO (12/12, 79fc33c): pesi Figtree 700/600/400 e
    spaziatura per token misurati su Cereal; filo dell'ombra alleggerito;
    rientro 4 pt del testo sotto le card grandi; `PhotoLabel` («Esame
    vicino»); `FormSheet` v2 = foglio Viaggio (X 40 a 18/20, titolo 26
    centrato, contenuto a 24); `Segmented` a capsula con etichette 13. Regola
    13 pt, etichette e «la funzione viene prima» in §V2.0; tabella dei pattern
    sopra. Catture in `/tmp/hiro-anteprime/ui-v2/fase5/`.
- **In corso — fase 6 «Migrazione»** (12/12, in PAUSA su richiesta di Tiziano):
  primo gruppo = schermate istruttore.
  - Ricognizione fatta. Le tab istruttore sono Agenda (`IstruttoreHomeScreen`,
    anche titolare con `ownerMode`), Road, Allievi (`InstructorNotesScreen`),
    Tu (`MoreScreen`); l'istruttore NON ha una tab «Guide».
  - **Correzione alla tabella dei pattern**: l'Agenda è una griglia
    settimanale operativa (doc `docs/features/agenda-istruttore.md`: la vista
    a lista del giorno è stata provata e scartata il 29/10). Va quindi come
    «componente rapido»: la griglia resta, si porta a v2 la testata (titolo
    32, tondi grigi 40 per orologio e campanella, `Segmented` «La mia · Tutti»,
    avviso «fuori disponibilità» come riga-card con icona 3D) e il «+».
    L'Esplora della demo Guide non ha una tab istruttore: da riproporre a
    Tiziano. Da correggere nella tabella prima di procedere.
  - Elenco completo delle azioni dell'Agenda da non perdere: header (indietro
    dalla settimana di un istruttore, orologio → disponibilità, campanella →
    notifiche, «La mia/Tutti»), banner fuori disponibilità, giorno e
    settimana, tocco su guida/esame/gruppo/blocco, blocco fantasma per creare,
    «+» con Guida/Blocca/Teorica/Esame/Gruppo/Malattia, richieste dal titolare
    (`ownerAgendaRequestStore`).
  - Componenti nuovi: `TabPage`, `ProfileHeroCard`, `ListSection`/`ListRow`,
    `Face`; `Segmented` con `testID` per voce; `ClayNavBar look="v2"`;
    `AvailabilityButton`/`InboxBellButton look="v2"`.
  - **Primo gruppo FATTO (12/12)**: «Tu» (pattern Profilo, 7303550), testata
    Agenda (componente rapido, 06ed647), Allievi (pattern Messaggi). Tabella
    dei pattern corretta (Agenda, Allievi, Tu). Catture in
    `/tmp/hiro-anteprime/ui-v2/fase6/` (1-tu-profilo, 2-agenda-testata,
    3-allievi-lista). Nessuna funzione tolta: righe di «Tu» identiche; il
    grafico del mese resta in «Ore di guida»; ricerca Allievi provata.
  - Non ancora v2 nel gruppo istruttore: la griglia dell'Agenda (intestazione
    «7 – 12 Dic» e giorni) e il campo di ricerca clay; scheda allievo,
    «Ore di guida», fogli della guida; Road; Android non provato.
  - **Caricamento a cascata** (richiesta di Tiziano 12/12, video Airbnb):
    `Cascade`/`CascadeItem` in `reveal.tsx`, token `V2_MOTION.enter/enterFast`
    e `V2_CASCADE`, regola in design-system §V2.3; usato in Tu, testata
    Agenda e Allievi; da usare in ogni schermata migrata. Animazioni proprie
    delle icone 3D: rimandate (verranno con dei video). Registrazione in
    `/tmp/hiro-anteprime/ui-v2/fase6/4-caricamento-cascata.mp4`.
  - **pulizia design system + set 3** (12/12): `docs/design-system.md`
    riscritto da zero (2950 → ~1140 righe) come unico riferimento v2: §0
    principi, §1 fondamenta (pesi misurati: 400 testo, 600 titoli, 700 nome e
    numeri; CTA raggio 12), §2 componenti, §3 pattern, §4 movimento e
    caricamento, §5 migrazione + tabella dei vecchi rimandi. Via clay, luci
    interne, CTA capsula, vecchie regole di pesi e misure. CLAUDE.md allineato.
    Codice: `V2_TYPE` a tre pesi, `Toggle` nuovo, `ListRow` con icona a linea,
    valore vuoto grigio, `Button` outline/danger/pill e raggio 12, testata e
    piede del foglio con linee fisse, bottoncino «Modifica» sul volto, pesi di
    Allievi e settimana dell'Agenda. Catture in `fase6/` sovrascritte.
  - **misure 1:1** (12/12, `f05b82e`): Allievi approvato. `ab()` in `v2.ts`
    (misure Airbnb a 390 scalate alla larghezza, sempre per difetto) su tipi,
    spazi, bottoni, miniature; card profilo rimisurata col righello (tondino
    lime della foto al posto della pillola); valori delle righe allo stesso
    bordo destro; Agenda: card solo con la guida in corso/prossima (apre la
    guida), corretto lo skeleton che restava acceso con la settimana vuota
    (bug anche in prod). Regola in design-system §0.2.
  - **Tu corretta** (12/12, `b6c9489`): volto, colonna e tondino lime come
    rapporti della card Airbnb (volto 308/1025 della larghezza, tondino 95/308
    del volto), per difetto. Overlay al 50% in `fase6/1b-tu-card-sovrapposta.png`:
    volto e tondino coincidono; «Istruttore» è il nome lungo dell'account di prova.
  - **Dettaglio allievo + «Tutte le guide»** (12/12, `09b6e1b`): pattern Profilo
    (card protagonista coi tre numeri al posto delle tre card, esame e Road come
    righe-card, righe con icona, liste di guide piatte con «Mostra tutte»
    grigio); `LessonHistoryRow` v2 (vale anche per «Tutte le guide");
    `ListSection flush` per i fogli; `Button leading`.
  - **Set 4: righe di dettaglio, testata, lime** (12/12): niente titolo che
    compare scorrendo (tolto `scrollTitle` dal FormSheet); linea sotto la
    testata solo a contenuto scorso (tutti i fogli); righe di dettaglio di
    Airbnb (`ListSection detail`: niente fili, 16/600 + 16 grigio, passo 76,
    44 dalla card) nel dettaglio allievo e in `LessonHistoryRow`; «Tutte le
    guide» con testata vuota, titolo nel contenuto, cascata; X già 1:1 (40,
    margini 16/12). Lime al posto del rosa di Airbnb, contenuto sopra il lime
    nero (`V2.onLime`, scelto da Tiziano fra A bianco e B nero). «Vedi tutte» ancora da
    portare al foglio sopra: `LessonsOverview`, `StudentGuideScreen`,
    `drive/index` (schermate allievo, con la loro migrazione).
- **Agenda: CONGELATA fino alla fine** (Tiziano 12/12: «va meglio ma non
  soddisfa»). Si riprogetta per ultima, con anche una **VISTA GIORNALIERA**
  usabile quanto la settimanale. Esisteva: `src/components/agenda/AgendaDayView.tsx`
  + `AgendaDayStrip.tsx` (aggiunte in `de4124a` REG-639, tolte in `7361d96`) e
  `src/components/DayItinerary.tsx` con «Entra in Road» (tolta in `3692d35`
  REG-638). Da ripensare anche il «+» che galleggia (`FabMenu` → `add-action`).

### Inventario fogli e sottoschermate (12/12/2026) — da fare TUTTI in v2

Stile Airbnb 1:1 dove c'è l'equivalente, altrimenti componenti v2. Nessun
foglio usa ancora `look="v2"` tranne quelli segnati ✅. Solo-allievo esclusi.

**Tu** (`app/(tabs)/more`)
- ✅ `index` (MoreScreen)
- ◐ in attesa dell'ok sulle tavole 24–26 (12/12):
  - ✅ codice `profile-edit` (foglio, nome/cellulare) · `instructor-hours` (push; dai numeri della card: ZOOM su iOS, provato, tavola 23) + `hours-period` (foglio)
  - ✅ codice `availability-mode` (foglio) · `agenda-settings` e `maintenance` (fogli, solo titolare: catture da fare con un titolare)
  - ✅ codice `vehicles` (push) + `vehicle-form` + picker categoria/istruttore v2 + `time-picker` (fogli)
  - ✅ codice `locations` (push) + `location-form` (Apri in Maps / Elimina luogo dentro; via i «⋯»)
  - ✅ codice `evaluation-sheet` (push) + `evaluation-item` · `appearance` (push) + `color-picker`
- `select-options(-long)` in more: nessuno lo apre più (da togliere)
- Nativi: foto profilo, elimina account, notifiche, WhatsApp (restano nativi); gli action sheet di veicoli/luoghi sono stati tolti

**Regola di metodo (Tiziano 12/12/2026): si chiude un RAMO intero.** Quando
si sistema una schermata o un foglio si sistemano anche tutti quelli che si
aprono da lì, ricorsivamente, fino in fondo. Un ramo è ✅ solo se lo sono
tutte le sue foglie. Ordine: si scende in profondità prima di passare al
ramo vicino.

**Allievi** (`app/(tabs)/notes`, le stesse route esistono anche in `home/` via `studentSheetHref`)
- ✅ `index` (lista)
- ✅ `[studentId]` dettaglio allievo (ramo chiuso 12/12, tavole 13–20 approvate; foglio sotto la status bar ✅ tavola 15 approvata 12/12)
  - ✅ `lesson-history` «Tutte le guide» (upcoming / unpaid / past)
    - ✅ `manage-lesson-details` (la stessa foglia sotto)
  - ✅ `manage-lesson-details` la guida aperta (da riga guida, anche in «Tutte le guide»; tavole 13–14 approvate 12/12)
    - ✅ `lesson-pagellino` · ✅ `lesson-payment-history` · ✅ `lesson-types` · ✅ `lesson-note` · ✅ `lesson-actions` → ✅ `reschedule-lesson`, ✅ `cancel-fault`
  - ✅ `student-availability` disponibilità (tavola 16 approvata 12/12)
  - ✅ `student-settings` impostazioni allievo (già v2; freccia sulla riga del luogo; tavola 20)
    - ✅ `select-options` luogo predefinito (`OptionsPickerSheetV2` con `look: 'v2'`; l'Agenda resta legacy finché non si rifà)
    - ✅ `student-locations` luoghi (tavola 16 approvata 12/12)
  - ✅ `road-allievo` Road dell'allievo (tavole 17–19 approvate 12/12; «⋯» tolti, la riga apre la segnalazione)
    - ✅ `road-percorso` percorso di una guida (v2)
      - ✅ `road-segnalazioni` → ✅ `road-segnalazione` (v2, `RoadMarkerSheetV2`) → ✅ `road-tipo` (nuovo foglio) · ✅ `lesson-note` (condiviso) · ✅ `road-sposta`
      - ✅ `road-aggiungi` → ✅ `road-aggiungi-tipo`
      - ✅ `road-map`
      - Navigazione (§4.1, 12/12): tutto parte da fogli → solo altri fogli; le mappe da muovere restano a tutto schermo; lo zoom da un foglio è stato provato e non va (la rotta finisce sotto il foglio).
  - nativi (restano): chiama, WhatsApp, email
- ◐ Modo autonomo: `cluster-settings` (push) — rifatto 12/12 (b7ca16e), tavole 28–29 in attesa
  - ✅ `group-students` · ✅ `time-picker` (= quello v2 di Tu) · ✅ `booking-rules` → ✅ `booking-exceptions` · ✅ `limits` · ✅ `extras`
  - Bozza per foglio + `onSave(patch)`: la pagina cambia solo a salvataggio riuscito. `useCloseSheet` per chiudere un foglio dirty dal codice.

**Agenda** (`app/(tabs)/home`, alla FINE)
- `index` (griglia; da riprogettare con vista giornaliera) · `availability` (push) + `publish-day`, `availability-exception`
- Fogli condivisi: `time-picker` (tre implementazioni diverse in home/more/notes: unificare), `select-date`, `select-date-range`, `select-options`
- `add-action` (il «+»), `new-booking`, `block-slot`, `theory-lesson`, `create-exam`, `create-group-lesson`, `select-exam-students`, `create-kind`, `quick-student`, `quick-guide`, `quick-block`, `select-student`, `follow-car-conflict`, `manage-lesson-location(-form)`, `agenda-slot`
- Guida: `manage-lesson`, `-instructor`, `-vehicles`, `-details`, `lesson-pagellino`, `-correct`, `reschedule-lesson`, `swap-lesson`, `cancel-fault`, `student-detail` (= dettaglio allievo ✅)
- Esame e gruppo: `exam-manage`, `manage-co-instructors`, `exam-examiners`, `exam-notes`, `manage-group-lesson`, `-participants`, `edit-notes`
- Altro: `sick-leave`, `notifications` (push), `out-of-availability`, Road d'ingresso (`giro`, `road-invite`, `road-group-*`, `road-privacy`)
- Codice morto: `NativePageSheet` «N guide contemporanee» in IstruttoreHomeScreen (mai aperto)

- 12/12 sera tardi: tavole 23, 24, 26 APPROVATE da Tiziano; 25 approvata tranne il CALENDARIO (bocciato: rifarlo 1:1 sul «Quando?» di Airbnb, riferimento in `riferimenti/set6-calendario/`, e applicarlo a TUTTI i selettori di data). Catture solo titolare fatte (tavola 27). Ramo «Il mio gruppo» fatto (tavole 28–29).
- 12/12 notte: calendario v2 fatto (`src/components/v2/MonthsCalendar.tsx` + `ChoiceChips`): il «Quando?» di Airbnb misurato a 3x (righe 46, cerchio 42 #222, giorni non sceglibili barrati, fascia continua arrotondata a fine riga, mesi in verticale, L M M G V S D fermi nel `fixedTop`, apertura sul giorno scelto con `useScrollToDay`). Applicato a: `more/hours-period` (capsule Settimana/Mese/30 giorni al posto dei radio), `home/select-date` (+ `today/select-date*`, quindi Prenota/Blocco/Esame/Guida di gruppo/Malattia), `home/select-date-range`, calendario della prenotazione allievo in `home/booking-flow`, `role/availability-exception` (tramite `ScrollableMonthsCalendar`, ora involucro). Restano NATIVI: data di nascita/documenti (registrazione, fascicolo) e data+ora di «Sposta guida» (`RescheduleLessonSheet`). Tavola `fase6/25-calendario-quando.png`.
- 12/12 notte: tavole 25 (calendario), 27, 29 APPROVATE; 28 approvata tranne il rientro delle righe di «Il mio gruppo» (margine doppio: `PushPage` 24 + `ListSection` 24). Regola nel componente: `PageGutterCtx` (in `PushPage` e nei `FormSheet` v2) toglie il margine di `ListSection`, che vale da solo dove il contenitore non lo dà (pagine a schede come Tu). Controllate tutte le pagine e i fogli v2 con righe: il rientro doppio c'era solo in «Il mio gruppo». Tavola `fase6/28-gruppo-margini.png`.
- 12/12 notte: **Agenda avviata** — passi: (A) anteprime settimana + giorno + «+» con l'oggi barrato e tabella delle aperture [FATTO, tavola `fase6/30-agenda-proposta.png`, anteprime HTML in scratchpad `agm/`]; (B) testata + «Giorno · Settimana» + settimana v2 in `WeeklyAgendaView`; (C) vista Giorno (griglia a una colonna, striscia dei giorni); (D) «+» e foglio «Nuovo» + fogli di creazione; (E) fogli di guida/esame/gruppo/blocco rimasti; (F) giorno della scuola del titolare e «La mia · Tutti»; (G) resto (`sick-leave`, `notifications`, `out-of-availability`, `availability` + `publish-day`). Ogni passo: catture affiancate, commit, ok.
- 12/12: tavola 28 (margini) APPROVATA. Regole per i blocchi (Tiziano, corretta in serata): i blocchi usano ESATTAMENTE il colore di «Aspetto agenda», blu compreso (decisione del 29/10); niente modifiche a impostazioni, palette condivisa o web. Il divieto del blu vale solo per la UI che decidiamo noi e per i dati di esempio delle anteprime (tinte calde, tavola 30 già così). Pause senza bordo nero.
- 12/12 notte: scelte di Tiziano sulla tavola 30 — «Nuovo» nero al centro; «La mia · Tutti» il più Airbnb possibile (proposta: schede in alto come «Alloggi · Esperienze · Servizi», misurate su `quando.jpg`: icona 3D 30, scritta 16/600 a 6, sottolineatura 3 larga quanto la scritta a 5, passo 88; icone già nostre: volante = La mia, sede = Tutti); si apre su Settimana; libero bianco, non disponibile grigio chiaro. Poi STOP: nuovo riferimento = CALENDARIO dell'app Airbnb Host (screenshot in arrivo).
- 12/12 notte (2): riferimenti VERI del calendario Airbnb Host scaricati da airbnb.com/resources in `riferimenti/host-calendar/` (giorno Esperienze, mese Alloggi, anno e periodo, «Today · Upcoming»). Proposta rifatta su quelli: tavola `fase6/31-agenda-host.png` (anteprime in scratchpad `agm/gen2.py`). Misure Host: ora 49 pt, blocchi da 61 pt a 18 dal bordo, raggio 8, tinta + bordo dello stesso colore; cerchi 40 grigi in testata; giorno scelto cerchio 28; capsule «Today · Upcoming» alte 40, scelta #383838 con ombra = il nostro «La mia · Tutti» (scelta che sostituisce le schede con icone 3D). Titolo «dicembre ⌄» = cambio vista (come «May ⌄»). Foglio della guida = quello approvato (tavola 13).
- 12/12 notte (3): **tab Road istruttore in v2** (tavola `fase6/32-road-tab.png`, oggi con X / nuovo / Airbnb): `drive/index`, `avvia` → `avvia-allievo` → `avvia-parti` (+ scelta auto), `punti-critici` → `punto-critico`, `appena-finita`, `sede-mancante`, `note` (= `home/edit-notes`); `road-percorso` e ramo segnalazioni erano già ✅; `pagellino` = `manage-lesson-details` ✅; `notifications` resta con l'Agenda. Righe comuni in `src/components/road/RoadRowsV2.tsx`. `appena-finita` non catturato (serve una guida appena chiusa col pagellino vuoto).
- 12/12 notte (4): Road senza frasi di servizio (le info stanno in titoli e righe: «In tutta l'autoscuola», «Guide dei colleghi», riga «Alle … hai …» solo se c'è la guida dopo). **Tavola 31 APPROVATA** da Tiziano (UI Agenda). Colori dei blocchi «morti» → tavola 33 `fase6/33-agenda-colori.png`: stessa tinta scelta dall'autoscuola, resa in OKLCH con luce uguale per tutti (fondo L 0.85 C 0.105, bordo L 0.70 C 0.15, grigi restano grigi), testo #222; più vista dell'istruttore normale (niente «La mia · Tutti»).
- 13/12: **tavola 32 (tab Road) APPROVATA**. Tavola 33 bocciata (colori troppo forti). Tavola 34 `fase6/34-agenda-colori-brillanti.png`: ricetta del blocco esame della web app (`AutoscuoleAgendaPage.tsx`: fondo #F5F0FF, niente bordo, alone viola, titolo violet-700, orario violet-500) applicata a ogni colore in OKLCH: fondo L 0.958 C 0.036, nome L 0.47 C 0.21, orario L 0.535 C 0.19, alone 0 4px 12px nella tinta al 24% + 0 0 3px neutro; grigi restano grigi. Contrasto nome ≥ 5,8, orario ≥ 4,4. Gli esami prendono il viola come sul web (oggi bianchi col bordo nero).
- 13/12: **tavola 34 APPROVATA** (colori «brillanti»). Si parte col codice dell'Agenda. Fasi del ramo Agenda (a fine di ognuna: catture affiancate ad Airbnb, HIRO_SHOT, commit, ok):
  - **A** colori in una sola funzione (`agendaBlockLook` in `agendaColors.ts`) + `docs/features/agenda-block-colors.md`; testata della tavola 31 (capsule «La mia · Tutti» solo per il titolare-istruttore, «mese ⌄», tondi 40), settimana v2 (striscia dei giorni, ore, libero bianco / non disponibile grigio, blocchi brillanti), «Nuovo» nero al centro; vista dell'istruttore normale.
  - **B** vista Giorno (menu del titolo Giorno · Settimana · Oggi), «Tutti» (giorno della scuola) nello stesso stile.
  - **C** «Nuovo» e i fogli di creazione: `add-action`, `new-booking`, `block-slot`, `theory-lesson`, `create-exam`, `select-exam-students`, `create-group-lesson`, `create-kind`, `quick-*`, `select-student`, `follow-car-conflict`, `manage-lesson-location(-form)`, `agenda-slot`.
  - **D** guida (`manage-lesson` già v2: controllo dei fogli figli `-instructor`, `-vehicles`, `swap-lesson`), esame (`exam-manage`, `manage-co-instructors`, `exam-examiners`, `exam-notes`), gruppo (`manage-group-lesson`, `-participants`).
  - **E** malattia (`sick-leave`), disponibilità (`availability` + `publish-day`, `availability-exception`), notifiche (`notifications`), `out-of-availability`, Road d'ingresso.
- 13/12 notte: **fase A ✅** (commit `336ee17` + rifiniture): `agendaBlockLook` unica funzione dei colori, `agendaBlockShadow`; testata della tavola 31 (`ScopeCapsules`, `AgendaTitleMenu` con Settimana/Oggi, tondi 40), settimana v2 (striscia, ore 48/44, non disponibile #F7F7F7, blocchi brillanti raggio 8, pause a righine `StripeFill`, esami senza orario in riga viola), «Nuovo» capsula nera al centro; tolti «Agenda», saluto e `AgendaTodayCard` (la guida in corso si apre dal blocco). Doc riscritte: `agenda-block-colors.md`, `agenda-istruttore.md`, design-system §3.2, impact-map. Tavola `fase6/35-agenda-fase-a.png`. Aperture della fase A: titolo «mese ⌄» → menu ancorato (né foglio né push: cambia solo la vista); «Nuovo» → `add-action` form sheet (scelta rapida); blocco → foglio guida/esame/gruppo come prima (form sheet); orologio/campanella → push come prima (fino alla fase E). «Tutti» ha ancora la vista giorno della scuola vecchia: è la fase B.
- 13/12 notte (2): correzioni di Hiro alla tavola 35. (1) Blocchi quasi tutti azzurri: NON era un bug, l'autoscuola di prova su staging ha il criterio «patente» (letto da `GET /api/autoscuole/settings`: `patente`, nessun override) e gli allievi di esempio sono tutti B (azzurro); catture rifatte forzando in locale il criterio «durata» = colori come la 34. (2) «Nuovo»: tolta la card con cartina e auto rossa con la «L» (solo flotta e veicoli), Guida è una riga col volante 3D (`VITA_ART.volante`), commit `d1689e2`.
- 13/12 notte (3): tavola 35 RIFIUTATA (Nuovo sospeso, manca il Giorno, foglio vecchio). Regola di Hiro: niente rimandi per ciò che si vede in tavola. Fatto subito: (1) «Nuovo» 24 pt sopra la capsula come il «+» fisso di Viaggi di Airbnb (in Esplora non c'è un «Mappa» nelle nostre catture); causa del salto: dentro la scena della tab nativa la safe area in basso vale già 83, `useTabBarOverlap` dava 132 → nuovo `useTabBarTopFromBottom`. (2) Vista Giorno portata dalla fase B: menu del titolo Giorno/Settimana, «La mia» a una colonna (`single`) e «Tutti» a colonne nello stile della tavola 31 (`SchoolDayColumns`/`SchoolDayStrip` v2). (3) Foglio «Nuovo» v2 (FormSheet v2 + `ChoiceRow` come «Dove?», misure `ab()`, sottotitoli di servizio tolti). Commit `9512734`, `2986091`. Tavola 35 rifatta con i confronti alla stessa scala.
- 13/12: tavola 35 APPROVATA da Tiziano.
- 13/12 notte (4), fase Agenda-F «spazio in fondo» ✅ (`ceee215`, tavola fase6/36 prima/dopo): dentro la scena di una tab nativa iOS la safe area in basso vale già 83 (barra compresa; 34 solo al primo disegno, verificato coi log). Chi aggiungeva la barra (useTabBarOverlap 132, spazio delle pagine negli stack, piedi dei fogli) la contava due volte. Fix in un punto: `TabSceneInsets` attorno a ogni stack di tab + inbox (safe area in basso = quella della finestra) e altezze della barra dalla finestra in `tabBarSpace.ts`; `TabPage` chiude a ab(32) sopra la barra; Giorno con +110 come la Settimana per non finire sotto «Nuovo». Catture solo istruttore: l'allievo di prova su staging apre l'onboarding (Home/Guide/Scambi dell'allievo hanno lo stesso fix, non catturati).
- Ramo Agenda, fasi successive (ognuna chiusa con tavola GIÀ FINITA, confronto Airbnb alla stessa scala prima di HIRO_SHOT, nessun rimando):
  - Agenda-G: foglio guida (drawer lezione dal blocco) e tutti i suoi sottofogli. ✅ APPROVATA 13/12 (tavola fase6/37).
  - Agenda-H: Esame (crea dal «Nuovo», foglio esame dal blocco) e sottofogli. ✅ fatta 13/12 (tavola fase6/38), in attesa dell'ok.
  - Agenda-I: Guida di gruppo (crea + foglio dal blocco) e sottofogli. ✅ fatta 13/12 (tavola fase6/39), in attesa dell'ok.
  - Agenda-L: Malattia, Blocca un orario, Lezione teorica, fantasma «Continua» (quick-student/guide/block).
  - Agenda-M: Disponibilità (orologio: push, giorni, editor orari, eccezioni) — oggi ancora clay, con «Pubblica settimana» nero che scorre sotto la testata.
  - Agenda-N: Notifiche (campanella: push, righe, «segna tutte») e la tab Notifiche.
- 13/12 notte (5), fase Agenda-G «foglio della guida» (tavola fase6/37): il blocco apre il foglio «Guida» unico `manage-lesson-details` (lo stesso della scheda allievo, REG-828/830) con `guide.agenda`: riga Allievo (scheda, chiama, WhatsApp), riquadro Istruttore/Veicolo tappabile, Luogo, Durata, il giro + «Avvia con Road» in fondo, Tipo guida moto, «Obbligatoria», Scambia in «Altre azioni». Rifatti v2: `manage-lesson-instructor`, `manage-lesson-location` (+ form = quello del profilo), `manage-lesson-vehicles`, `swap-lesson`, `giro` (`RoadGiroSheet`), Veicolo/Durata col picker v2; nuovi `PickRow` e `InfoPair.onPress`. Tolti `manage-lesson.tsx`, `manage-lesson-correct`, `correctOutcomeStore`. Cambio di comportamento (regola REG-830): Presente/Assente non scrivono più al tocco, vanno col «Salva». `instanceLessonDetailsStore`: ogni foglio aperto tiene la sua copia. Corretto anche un commento `//` dentro il JSX di `more/_layout` (fase F) che dava «Text strings must be rendered within a <Text>». Catture su staging con guide di prova locali (FORZATURA tolta prima del commit), nessun Salva premuto.
- 13/12 notte (6), correzione tavola 37 (Hiro): i fogli di scelta (Istruttore, Veicolo, Veicoli, Luogo, Durata, Il giro, Altre azioni, Scambia con) passano al titolo CENTRATO in riga con la X nel tondo grigio (`FormSheet title`, come «Nuovo» e «Modifica profilo»); vale anche per `OptionsPickerSheetV2` e `LessonActionsSheet` usati dalla scheda allievo. Colori dei blocchi: nessuna regressione, gli allievi di prova senza patente prendevano «Patente non impostata» (grigio-azzurro) e sotto il foglio c'è il velo; ricatturati con B/A (azzurro/rosa brillanti come la tavola 34).
- 13/12 mattina (7), fase Agenda-H «esame» (tavola fase6/38): `exam-manage` come il foglio «Guida»: «Esame di guida» grande a sinistra, giorno · ora, stato («Finito · esito da registrare» in nero), riquadro Accompagnatore | Esaminatore (tocco = Esaminatori), «Allievi · n» con «Aggiungi» secondario, righe col volto (tocco = scheda, ••• = foglio d'azione v2 col nome: Idoneo / Respinto / Togli esito / Rimuovi, prima menu nativo a due passi), righe Orario / Altri accompagnatori / Nota e «Annulla esame» rossa (conferma nativa); CTA nera «Avvia Road Exam» solo il giorno dell'esame (era il riquadro viola). Rifatti v2 col titolo centrato: `create-exam` («Nuovo esame», ora proposta 9:00 se dall'Agenda arriva la mezzanotte), `select-exam-students` («Allievi», casella), `exam-examiners`, `exam-notes` («Nota»), `manage-co-instructors` («Altri istruttori»), `time-picker` («Ora», usato anche da prenotazione/blocchi/gruppi). Blocco esame con testID `agenda-exam-<id>`. Catture con esami di prova locali (FORZATURA tolta), niente salvato né annullato.
- 13/12 (8): tavola 38 APPROVATA con correzione di Tiziano («non ho modo di cambiare l'esaminatore»): riga «Esaminatore» con chevron fra le righe del foglio esame (in nero «Da aggiungere» se manca), il riquadro resta toccabile; tavola fase6/38b.
- 13/12 (9): Tiziano sugli allievi del foglio esame: «troppo traffico». Due proposte nel codice dietro `STUDENTS_LOOK` in `exam-manage.tsx` (tavola fase6/38c): A = riga «Allievi · n» con volti sovrapposti + chevron → foglio `exam-students` (esito a destra, tocco = foglio d'azione: esito solo a esame iniziato, «Apri scheda allievo», rimuovi; «Aggiungi allievi» in fondo); B = righe semplici nel foglio (volto 40, nome, esito a destra, «Aggiungi allievi» ultima riga). In entrambe niente «…»: il tocco sulla riga apre il foglio d'azione.
- 13/12 (10): Tiziano sceglie la A; tolta la B e l'interruttore; volti della riga a ab(30) + anello 2 (ospiti Airbnb ≈31 pt a 402, prima 28). Cattura della riga nuova nella tavola della fase I.
- 13/12 (11), fase Agenda-I «guida di gruppo» (tavola fase6/39): `manage-group-lesson` come il foglio dell'esame: nome grande, giorno · ora · durata, stato («Finita · n presenze da segnare» in nero / «In programma · n posti liberi»), riquadro Istruttore | Veicolo (moto: Istruttore | Moto), riga A «Allievi · 3 di 4» coi volti ab(30) → foglio «Allievi», righe Giorno e ora (= il vecchio «Sposta»: giorno → ora → durata), Altri istruttori, Auto al seguito / Tipo moto (moto), Posti (era Capienza; solo i numeri ≥ iscritti, il server rifiuta gli altri), «Annulla guida di gruppo» rossa; CTA nera solo «Entra in Road». `manage-group-lesson-participants` = foglio «Allievi» centrato: volto 48, patente · nota in grigio, presenza a destra («Da segnare» in nero a guida iniziata), tocco = foglio d'azione (Presente / Assente a guida iniziata, Cambia moto, nota, scheda, Rimuovi dalla guida), «Segna tutti presenti» secondario, «Aggiungi allievo» ultima riga, «Invita allievi idonei» nel footer; via matita, X, segmentato presenza e la riga «Apri n posti liberi…». `CreateGroupLessonScreen` v2 («Guida di gruppo» centrato, segmentato «Auto | Moto», righe con icona, ora proposta alla mezz'ora successiva o alle 9 dalla mezzanotte, «Crea guida di gruppo»). `OptionsPickerSheetV2`: volti (leadingUserId/Initials) e ricerca oltre 8 voci solo per persone; tutti i picker del gruppo `look: 'v2'`, tolte le frasi di servizio (hint della moto, sottotitoli colleghi, «— la vedrà nella sua app»). Blocco gruppo con testID `agenda-group-<id>`. Catture con gruppi ed esame di prova locali (FORZATURA tolta), niente salvato.
- 13/12 (12), correzioni tavola 39 (Hiro): il blocco della guida di gruppo in Agenda (settimana, giorno, giorno della scuola) non ha più il verde fisso: `groupLook` in `utils/agendaLook` gli dà il colore di «Aspetto agenda» del primo posto con la durata della guida intera (stessa ricetta brillante della tavola 34: fondo chiaro nella tinta, nome pieno, niente bordo); il gruppo si riconosce dall'icona e dal conteggio. Catture con un veicolo vero della lista (Fiat Panda scelta nel foglio «Veicolo»).
- 13/12 (13), fase Agenda-L (`6c64c3f`, `8b8639c`): «Cosa vuoi creare?» (`ChoiceRow` con `selected`, volante al posto dell'auto rossa, solo i nomi), «Con chi guidi?» (SearchField, volti 48), «Guida con …» (righe con l'icona), `BlockForm` unico per blocca/teoria/modifica (un campo Motivo/Argomento, Salva spento finché non cambi, «Sblocca l'orario» riga rossa con avviso nativo), Malattia/Ferie v2 (via termometro e frasi, nota breve sopra la CTA).
- 13/12 (14), fase Agenda-M (`97792da` + rifinitura): Disponibilità `PushPage`, editor predefinito e a pubblicazione in righe v2, fogli giorno / eccezione / orario v2, `RangesEditor` v2. L'istruttore di prova su staging è a pubblicazione; le catture delle eccezioni usano forzature locali (mai in commit).
- 13/12 (15), fase Agenda-N (`c94242a`): Notifiche `PushPage` (anche tab allievo/titolare con `noBack`), righe come i messaggi Airbnb.
- Tavola 40 (L+M+N insieme): `/tmp/hiro-anteprime/ui-v2/fase6/40-agenda-LMN.png`. Cattura «Eccezione» rifatta con «Salva» spento.
- 13/12 (16): `AbsencesSection` (titolare, disponibilità di un istruttore) in v2 (`3581da3`): righe con l'icona, periodi senza card, tocco sul periodo = conferma nativa (resta il trascinamento), via la nota. Tavola 40b: `/tmp/hiro-anteprime/ui-v2/fase6/40b-assenze.png`.
- 13/12 (17), tavola 41 (principi per tutta l'app): (1) mai due cose flottanti sovrapposte — «Nuovo» si dissolve (220 ms, `ghostBarShown` sul thread UI in `agenda/ghost.tsx`) mentre c'è la barra della bozza e torna allo stesso modo; `useGhostDraft` avvisa il genitore solo ai cambi della propria istanza (le settimane vicine rimettevano «Nuovo»). (2) `TextField` v2: i margini vanno al riquadro (`containerStyle`), prima finivano nel testo; dopo un segmentato stacco `V2_SECTION_GAP`. (3) Zoom nei passaggi di creazione valutato e scartato (sorgente nella griglia, arrivo in form sheet: il ritorno sarebbe meno fluido).
- 13/12 (18), tavola 41b: la barra della bozza PRENDE IL POSTO della tab bar anche su iOS (prima le stava sopra): `NativeTabs hidden={useTabBarCovered()}` + patch `patches/react-native-screens+4.23.0.patch` (`setTabBarHidden:animated:YES`, scende e sfuma); Android `AppTabBar` scende di tutta l'altezza e sfuma in 230 ms. Barra in fondo a 0 con la safe area. ⚠️ Patch NATIVA: va con la build nativa; con un OTA su una build senza patch la tab bar sparirebbe di scatto (nessun crash). Dev client del simulatore ricompilato in Debug con la patch.
- 13/12 (19), tavola 41c: `Button variant="brand"` (lime, testo #222) SOLO sulla CTA principale di una barra fissa in fondo che compie l'azione chiave (criterio Airbnb, DS §1.1.1); applicato a «Continua» della bozza in Agenda (barra passata ai token V2). Testo sul lime nero/bianco: DA DECIDERE da Tiziano (tavola con A/B), nel codice nero. Neri: 150 sostituzioni #111/#000/colors.primary/CLAY.ink → V2.ink in 29 file v2 (esclusi ombre, premuti, notte Road, fondi mappa, chiave toneMap «In corso», gradiente login).
- 13/12 (20): Tiziano approva la 41c e sceglie il TESTO NERO sul lime (commento `V2.onLime` e DS §1.1.1 aggiornati). Lime applicato anche a «Conferma prenotazione» (`home/booking-review`, ora `Button variant="brand"` v2, unico altro «lime» dell'inventario); non ancora visto a schermo (flusso allievo).
- 13/12 (21): riferimenti di Tiziano sul lime: CTA `brand` con testo nero a peso REGOLARE (`V2_FONT.regular`); `limeSoft` da #F1FBD9 a #E4F8B4 (etichetta tipo «NEWS», testo `limeInk` stesso verde scuro). Regola dei due usi del lime nel DS §1.1.1. Tinta del lime pieno invariata (#C8F169). Cattura `/tmp/hiro-anteprime/ui-v2/lime/1-agenda-bozza-continua.png`; «Conferma prenotazione» non catturabile su staging (allievo@reglo.it senza giorni prenotabili, dati non toccati).
- 13/12 (22): correzione di Tiziano: i riferimenti lime valgono solo per il colore → CTA `brand` torna 16/600 semibold come Airbnb; aggiunta larghezza minima 130 (Airbnb «Avanti»/«Ricerca» misurati a 3x: alta 48, larga 130, raggio ~12, testo 16/600). DS §1.1.1 aggiornato.
- 13/12 (23): larghezza minima 130 estesa alla CTA nera `primary` grande (barre fisse, come «Avanti» di Airbnb); DS §1.1.1.
- **In corso (13/12, scelto da Tiziano)**: tre blocchi di fila, una tavola per blocco, senza aspettare l'ok fra un blocco e l'altro:
  - A. Ripasso ramo Allievi con le regole dopo il 12/12 (peso regolare / semibold solo titoli, valori a destra allineati alle frecce e troncati, CTA min 130, lime solo barre fisse, skeleton + cascata) + lista Allievi in v2 (ClayNavBar/ClayEmpty) → tavola 42.
  - B. Fogli del «+» dell'Agenda (guida, blocco, teorica, esame, gruppo, malattia, scelta allievo) + UN solo selettore dell'orario (oggi home/more/notes) → tavola 43.
  - B2. (aggiunta di Tiziano 13/12) Agenda + intestazione (settimana, giorni, ricerca) il più possibile Airbnb, anche le parti già fatte; dove Airbnb non ha la griglia, il suo uso del colore nei calendari (selezionato, oggi, intervallo, indicatori) → lime in dosi piccole (pieno con nero, chiaro con verde scuro). Tavola con dove e perché → tavola 44.
  - C. «Appena finita» di Road → tavola 45.
  - Android solo quando lo dice Hiro.
  - ✅ A fatto (13/12): skeleton della scheda fuori dalla cascata (foglio bianco 0,7 s), stato della guida senza semibold, stelle del pagellino lime col bordo verde scuro e senza overshoot, percorso lime col bordo verde scuro sulle mappe Road di giorno, «pagellino da compilare» in nero nel Road dell'allievo, `EmptyState` v2 nella lista. Lasciati da confermare: capsula impostazioni e riga-card Road. Tavola 42.
  - ✅ Tavola 42 APPROVATA (13/12); capsula impostazioni e riga-card Road restano come sono.
  - ✅ B fatto (13/12, `d1ee035` + rifinitura): «Nuova guida» del «+» in righe v2 (riga allievo col volto, Quando/Dettagli con l'icona, «Più guide insieme» col `Toggle`, «Togli» link sottolineato), «Con chi guidi?» (`select-student`) v2, cella «+N» (`agenda-slot`) v2, «Auto al seguito occupata» v2, ultimi option picker su `look: 'v2'`. UN solo selettore dell'orario: `src/components/v2/TimePickerSheet.tsx` per home/more/notes/role/today/settings (`exactMinutes` solo in Agenda), «Conferma» spento finché non cambi. Tavola 43.
  - ✅ B2 fatto (13/12, `c7d735a`): studio del colore nei calendari Airbnb (rosa solo su «oggi» e stati vivi; selezione, intervallo e puntini neri) → oggi = tondo lime pieno con cifra #222 16/600, «adesso» = filo `limeInk` + pallino lime col bordo (settimana e giorno della scuola); testata alle misure Airbnb Host (numeri 16, lettere 12). DS §1.1.2 (calendari e mappe). Tavola 44.
  - ✅ C fatto (13/12, `3b7586e`): «Appena finita» come il promemoria di fine soggiorno Airbnb: «Guida finita» centrato + giorno e orario, volto 72 (icona 3D per esame e gruppo) e nome, `StatBox` Distanza/Di guida/Segnalazioni, riga Nota, una sola CTA nera (via «Più tardi», lo fa la X). Tavola 45.
- 13/12 pomeriggio (Road, worktree `reglo-mobile-worktrees/ui-v2-road`, ramo `feat/ui-v2-road`: il simulatore e Metro di ui-v2 li usa Tiziano, niente catture finché non lo dice Hiro). Fatti: guida in corso v2 (f52084d), Segnala (0b1a43c), un solo foglio Segnalazione v2 anche in guida (a7d3ee3), Aspetto + Tipo/Nota scuri di notte (5f05693), «Il gruppo» e «Chi guida adesso?» con `GroupRowV2` (ca0d874). Button, Segmented, TextField, ListRow v2 seguono la notte del foglio (`useSheetNight`). Tavola 46 (home di Road, 2 proposte): Tiziano ha scelto la **A** → implementata (8168b0d), doc in `docs/features/reglo-road.md` e DS §1.1.2.
- 13/12 sera: fatti anche punti critici senza aloni (115bf95), resoconto (7b3d3f0), riepilogo (9d3a124), mappa della home attenuata come Airbnb (Tiziano). Da catturare quando si libera il simulatore: home A affiancata al riferimento Airbnb `airbnb-5.jpg` (Viaggi mappa + foglio).
- 13/12 sera (2): fatti anche ripasso (e6cb9ef), percorsi-esame + notte di ThumbRow (5f3fa85), piazzale-allievo (86a1c26), barra «Torna in Road» (baf4c29), Road Exam in guida (53a866a, il viola dell'esame RESTA: Tiziano), piazzale in guida `YardLive` (4db4f9a), niente aloni nemmeno in «Road di <Nome>» + `HeatHalo` eliminato + mappe dei punti critici attenuate (6afc17e), home di Road con mappa stretta sui punti, pin senza scritte e senza sovrapposizioni, foglio al 56% (0c4c5ff), velo bianco 50% sopra le scritte di Apple Maps (e0d95a1). Tavole: `fase6/47` (home vs Airbnb), `fase6/48` (cartoon, bocciate: troppe strade), `fase6/49` (3 livelli di semplificazione: Tiziano ha scelto la **A**).
- **Mappe cartoon (MapLibre)**: sotto-piano `plans/design-system/002-mappe-road-maplibre.md` nel worktree `reglo-mobile-worktrees/ui-v2-maplibre`, ramo `feat/ui-v2-maplibre` (nato da e0d95a1). Fase 1/5 fatta (c4df3b0). Va con la build nativa (Tiziano: la si fa comunque per la tab bar, in locale, una alla volta, quando lo dice lui).
- 13/12 sera (dopo il blocco del terminale): si lavora in `ui-v2-maplibre` (contiene `feat/ui-v2-road`, Metro gira da qui). Zoom oggi nell'app: solo «Tu» → numeri della card → «Ore di guida» (iOS) e la demo `dev/ui-v2`. Ramo «Prenota una guida» dell'allievo (`booking-flow` → «Quando?» → `booking-slots` → `booking-review`): anteprima `/tmp/hiro-anteprime/ui-v2/prenota/50-prenota-ramo.png` (oggi ricostruito dal codice con le X, dopo in v2; niente zoom né push: pila di fogli), in attesa dell'ok.
- 13/12 sera (2): ramo «Prenota una guida» implementato in v2 (`booking-flow`, nuovo `booking-day`, `booking-slots`, `booking-review`, icona `shield`). Catture prima/dopo `prenota/51…54` in attesa dell'ok di Tiziano. `swap-detail` usa ancora i pezzi clay di `LessonReview`. Prossimo: analisi della schermata successiva (vedi messaggio a Hiro).
- 13/12 sera (3): Prenota approvato («mi piace tanto»); riga Istruttore della Conferma legata a `instructorPreferenceEnabled` (41215ac). Anteprima fogli dell'offerta `offerta/60` e `61` (lime, «No, grazie» sottolineato, campanella tolta) in attesa di ok. Copertina di Road col segnaposto della sede, cattura `road-copertina/70` in attesa di ok.
- 13/12 sera (4): copertina di Road con la sede APPROVATA. Offerta: tavole 62 (Airbnb: solo il traguardo a tutta pagina) e 63 (intoppi nel foglio; «È tua!» a tutta pagina con volante o biglietto, anche al posto del quadratino di «Conferma prenotazione») in attesa di Tiziano: codice dell'offerta FERMO. Analisi della schermata successiva del piano: tab «Guide» dell'allievo (`StudentGuideScreen` e ramo: `guide/lesson` = `StudentDoneLessonSheet`, `guide/level`, `home/lesson-detail`, `guide/group-lesson-detail`, `guide/road-map`, tutti clay). Tavola `/tmp/hiro-anteprime/ui-v2/guide-allievo/80-guide-allievo.png`: proposta A (Fatte come Esplora, card piatte 165×157 col tracciato SVG, tocco = zoom nel dettaglio a pagina) e B (righe con miniatura 64, tocco = push); «In programma» come righe-card in entrambe. In attesa dell'ok, niente codice.
- 13/12 notte (5): Tiziano sulla 63: il momento con l'icona 3D grande è l'OFFERTA («Si è liberato un posto»), col BIGLIETTO; «È tua!» = quadratino (come «Prenotata»), «Conferma prenotazione» resta col quadratino, «Posto già preso» e «Tempo scaduto» come nella 63. Tavola `/tmp/hiro-anteprime/ui-v2/offerta/64-offerta-biglietto.png`: consigliato il foglio ad altezza adattiva col biglietto 132 in alto (come «Novità in Viaggi» di Airbnb) al posto della tutta pagina. In attesa dell'ok; codice dell'offerta ancora fermo.
- 13/12 notte (6): offerta «Si è liberato un posto» IMPLEMENTATA dalla tavola 64 approvata (`SlotOfferSheet` v2: biglietto 3D 132, CTA lime, «No, grazie» sottolineato, chiudere = «No, grazie», «È tua!» = quadratino; `FormSheet footLine={false}` nuovo, solo per i momenti). Catture affiancate all'anteprima in `/tmp/hiro-anteprime/ui-v2/offerta/finale/01…04`. Resta clay «Posti liberi a breve» (`LastMinuteSheet`). Tab «Guide»: Tiziano sceglie la B (righe con miniatura, push) ma chiede il test «è Airbnb?» per «Fatte | In programma»: prossima analisi.
- 13/12 notte (7): test «è Airbnb?» per «Fatte | In programma» (tavola `/tmp/hiro-anteprime/ui-v2/guide-allievo/81-fatte-e-in-programma.png`). I due titoli grandi da toccare non ci sono in Airbnb. Strade credibili: (1) una pagina, due sezioni come Viaggi (prima i prossimi, poi i passati; aiuto Airbnb: «Upcoming trips appear first, followed by past trips»), consigliata; (2) due capsule in cima come Host «Oggi | In arrivo» e la nostra Agenda. Righe B in entrambe. In attesa della scelta, niente codice sulla tab.
- 13/12 notte (8): offerta allineata alla tavola 64 (5be8489: «con Marco, alla Sede principale», sottotitolo e distanze di «Posto già preso», Inizio | Fine grigi in «Tempo scaduto» con `InfoPair muted`); finali ricatturate in `offerta/finale/`. In attesa dell'ok di Tiziano.
- 13/12 notte (9): Tiziano sceglie la STRADA 2 (capsule «Fatte | In programma», righe B). Tavola lime `/tmp/hiro-anteprime/ui-v2/guide-allievo/82-capsule-e-lime.png`: lime solo dove Airbnb mette il rosa: (1) voce attiva della tab bar (c'è già); (2) giorno della PROSSIMA guida nel cerchio lime, una volta; (3) puntino lime su «Fatte» e sulla guida col pagellino nuovo (come il puntino su Messaggi). La capsula scelta resta #383838 come Host «Today | Upcoming» (variante lime solo per confronto). Capsule = ScopeCapsules dell'Agenda, trascinabili con haptic; skeleton della stessa forma. Prossimo passo: ok di Tiziano sulla tavola 82, poi codice della tab Guide.
- 13/12 notte (10): Tiziano approva la tavola 82 (lime nei tre punti, capsula scelta #383838). Ricognizione della tab Guide: `StudentGuideScreen` + 5 fogli (`lesson` = StudentDoneLessonSheet, `level`, `lesson-detail` e `group-lesson-detail` condivisi con la home, `road-map` a tutto schermo). Interrotta per la tavola 65 (`/tmp/hiro-anteprime/ui-v2/offerta/65-intoppi-con-3d.png`): «Posto già preso» e «Tempo scaduto» col 3D (barriera e clessidra già esistenti) accanto a oggi; Airbnb dà le brutte notizie in solo testo. Codice dell'offerta fermo finché Tiziano non sceglie. Prossimo passo: tab Guide 1:1 con la tavola 82, poi i 5 fogli.
- 13/12 notte (11): Tiziano sceglie la tavola 65 (il resto di 5be8489 approvato): «Posto già preso» = barriera 3D, titolo, una riga, CTA nera «Vedi i posti liberi» (un posto: lo apre; più posti: «Posti liberi» con le righe); «Tempo scaduto» = clessidra 3D, titolo, una riga, «Chiudi» nero. Finali in `/tmp/hiro-anteprime/ui-v2/offerta/finale/05-posto-gia-preso-65.png`, `06-tempo-scaduto-65.png`.
- **Prossimo passo** (aggiornato 13/12 notte): ok di Tiziano (1) alle catture finali dell'offerta `/tmp/hiro-anteprime/ui-v2/offerta/finale/` e (2) alla strada 1 o 2 della tab «Guide»; poi implementare il ramo «Guide» intero (tab + i 5 fogli che apre).
- **Guida in corso: NON si tocca per niente** (Tiziano 13/12 sera): né mappa né componenti, quindi `RoadGuideOverlay`, `RoadMotoDial`, `RoadCompass` e `RoadCheckList` NON passano in v2 e sono tolti da questo piano; `app/road/index.tsx`, `RoadLiveCar` e `RoadGuideOverlay` restano anche su react-native-maps. Attenzione: Metro (8081) sul simulatore di Tiziano serve `ui-v2-road` puntato su staging → ogni salvataggio qui va in diretta sul suo simulatore (solo modifiche che compilano; mai importare MapLibre qui). Catture e giro Android solo quando Hiro lo dice; a fine Road: fast-forward di `feat/ui-v2-design-system` con `feat/ui-v2-road` (e poi `feat/ui-v2-maplibre`), `git worktree remove`.
- **Decisioni 13/12**: la maniglia c'è solo sul foglio FISSO sopra la mappa (come Airbnb), i fogli modali restano senza; bottoni della home a raggio 8 come l'anteprima 46 A → **DECISO 13/12 (Tiziano via Hiro): raggio 12 come il `Button` v2, un solo raggio per tutti i bottoni come Airbnb. DA APPLICARE nella home di Road quando si torna su ui-v2-road**; «espandi» della copertina tenuto (nell'anteprima c'era una freccia «posizione», ma la copertina non è interattiva).
