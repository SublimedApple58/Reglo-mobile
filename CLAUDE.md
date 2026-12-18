# CLAUDE.md — Reglo Mobile (iOS + Android)

> ## ⚠️ PRIORITÀ ASSOLUTA PER OGNI LAVORO DI FRONTEND (web, Aula, mobile) — Tiziano, 18/12/2026
> In quest'ordine, senza eccezioni, anche nel ritocco più piccolo:
> 1. **FLUIDITÀ.** Smoothness, zoom dove serve, nessuno scatto e nessun fotogramma fermo. Il tocco anima subito sul thread UI e il contenuto arriva dopo, in dissolvenza (150-200 ms). Le viste restano montate e i dati sono prefetchati. Niente skeleton se i dati ci sono già, e la transizione resta intatta anche quando mancano. Mai rimontaggi con key né cascate su tutte le righe al tocco.
> 2. **ESPERIENZA UTENTE.** Chiara, nativa, senza attese e senza passaggi inutili.
> 3. **DESIGN IDENTICO AD AIRBNB.** Si copia 1:1 la schermata Airbnb equivalente quando esiste. Se non esiste, si crea la nostra schermata usando il design system di Airbnb (misure, radius, tipografia, ombre, spazi, transizioni).
> Prima di dire che un lavoro di UI è pronto, registra ogni transizione toccata col bundle di produzione e controlla i fotogrammi. Gli scatti non li deve mai trovare Tiziano.

> **OBBLIGATORIO prima di ogni lavoro di UI** (schermata, componente, foglio,
> stile, animazione, icona): leggere `docs/design-system.md` (design system v2,
> l'unico riferimento), a partire da §0 (principi: regole comuni a tutte le
> piattaforme Reglo e regole dell'app) e §1 (fondamenta).
> Le regole valgono per tutti, su qualunque Mac e per qualunque agente.

## Commands

```bash
npm start              # Start Expo dev server
npm run ios            # Run on iOS simulator
npm run android        # Run on Android emulator
npx expo start -c      # Start with cache cleared
```

**EAS:** `eas build --profile development|preview|production --platform ios|android`
**OTA:** prima SEMPRE `npx patch-package` (le patch in `patches/`, es. quella delle mappe che nasconde i luoghi, si applicano solo all'install). Poi `eas update --platform ios --branch production --message "..."` then same for `--platform android` separately. **IMPORTANT:** Always use `--branch production` for prod deploys. Never use `--auto` (it targets `master` instead of `production`). Always run `--platform ios` and `--platform android` separately (never `--platform all`).

No test runner or linter configured, except `npm run test:road`: pure Road logic tests in `tests/road/` (node:test via `npx tsx`, no extra dependency).

## Git flow & Staging

Ambienti: **dev** → **staging** (CONDIVISO) → **prod** (`master`). Lavori grossi: **feature branch dedicato su entrambi i repo** (`reglo` + `reglo-mobile`), mai diretto su `master` finché non finito/approvato.

- **Testare contro staging**: `npm run ios:staging` / `android:staging` puntano l'app all'API `staging.reglo.it` (serve `reglo-mobile/.staging-bypass` col Protection Bypass secret). Modifiche solo-JS = hot-reload, niente rebuild nativo.
- Il mobile **non** ha un branch `staging` proprio da deployare: si testa contro il **backend** di staging. Il flusso `ship:staging` (allinea `origin/staging` nel branch → ship) vive lato `reglo` — vedi `../reglo/docs/architecture/git-flow.md`.
- **Rilascio prod** (solo con OK utente): merge → `master`, poi OTA `eas update --platform ios --branch production` **poi** `--platform android` (MAI `--auto`, MAI `--platform all`); native build solo se cambia lo strato nativo → checklist «Rilascio build nativa (store) + OTA dopo» in `docs/git-flow.md` (runtimeVersion, store, force-update floor, recovery).

Dettagli: [docs/git-flow.md](docs/git-flow.md) · staging operativo: `../reglo/docs/STAGING.md`.

## Conventions

- TypeScript strict mode (Expo tsconfig base)
- Screens in `src/screens/`, components in `src/components/`, API in `src/services/`
- `react-native-reanimated` for animations (shared values, useAnimatedStyle, FadeIn/FadeOut, withSpring)
- `Screen` component wraps all screens (SafeArea)
- Sheets: ONE form sheet for everything — route preset `FORM_SHEET` + `<FormSheet>` component (`src/components/SheetScaffold.tsx`). No handle/grabber; v2 measures from Airbnb: 60pt header with centred 16/600 title, X in a 40 grey circle top-right, thin `#EBEBEB` line under the header and over the fixed footer, full-width black CTA 48 high with radius 12 (use `FormSheet` from `src/components/v2`, i.e. `look="v2"`), AND it closes by dragging down or tapping outside (REG-639 fluidità, 28/10/2026 — never put back `gestureEnabled: false`). Use `FormSheet` props `busy` (no gesture while saving), `dirty` (native «Vuoi uscire senza salvare?» confirm) and `closeOnGesture` (gesture runs `onClose`). Never build a sheet by hand. See `docs/design-system.md` §2.6 (also the «foglio d'azione»: left 26/600 title, outline buttons, red outline for destructive). The old rule «`BottomSheet` with handle, never X» is superseded (REG-639, 28/10/2026).
- Quick actions: form sheet or «foglio d'azione» (design-system §2.6), never a hand-made `Modal`
- **Expo SDK 55** (branch `feat/ui-v2-design-system`, 12/12/2026): `expo-av` is gone — audio with `expo-audio`, video with `expo-video`; native tab icons keep their colours via `NativeTabs.Trigger.Icon renderingMode="original"` (no expo-router patch); maps prop is `showsPointsOfInterests`; `react-native-worklets` pinned to 0.7.4.
- **Fluidità (regola permanente, Tiziano 29/10/2026)** — `docs/design-system.md` §4.4: il tocco anima prima, il contenuto arriva dopo (`startTransition`/`InteractionManager`) in dissolvenza; varianti montate senza key che rimontano; liste lunghe = `FlatList` + righe memo; niente `MapView` in lista (immagini salvate); niente layout transitions/entrate dal basso; il caricamento è l'entrata a cascata unica (`Cascade`/`CascadeItem`, §4.2: scala 0,95 → 1 e opacità, 280 ms, 50 ms fra un blocco e l'altro); una sola ombra esterna sui componenti ripetuti; schermate grandi in sezioni memo senza timer; nessun fetch al tocco.
- **Design system v2 = the ONLY design system** (12/12/2026, plan `plans/design-system/001-design-system-v2.md`, `docs/design-system.md`): tokens in `src/theme/v2.ts` + `src/theme/fonts.ts`, components in `src/components/v2/` (`TabPage`, `ListSection`/`ListRow`, `Toggle`, `Button`, `IconButton`, `Segmented`, `FormSheet`, `Face`, `ProfileHeroCard`, `Card`, `RowCard`, `ZoomCard`/`ZoomDetail`, `PhotoLabel`, `SectionHeader`/`Carousel`, `SkeletonPulse`/`Bone`, `Cascade`/`CascadeItem`, `V2_NATIVE_HEADER`). **v2 COPIES AIRBNB 1:1 in style, function first** (§0.2): pick the Airbnb pattern that fits what the user does on that screen (§3: Esplora, Viaggi, Profilo, Messaggi, quick components); no existing function may disappear or need more taps. Measure Airbnb before inventing. Only exceptions: our colour instead of Airbnb pink and our native liquid-glass tab bar. **Type** (§1.2, measured): Figtree, weight via `V2_FONT` family (never `fontWeight`); **400 for all text** (row labels 16, body, values, grey lines 14) — no bold inside rows; **600 for titles** (sheet header 16, section 18, card 18/14, buttons); **700 only** for the tab large title 29.5; the hero card name 25 and numbers are 600, their labels 400, avatar initials 500 (12/12). **Airbnb measures 1:1, never bigger** (§0.2): every size is measured on the Airbnb capture (390 pt wide) and goes through `ab()` in `v2.ts` (scaled to screen width, rounded DOWN); text is matched on word width. Filled values black, empty/placeholder values grey. **Flat**: white background, soft black `#222` for text and CTAs, lime `#C8F169` only as a fill; CTA 48 high, **radius 12** (not a capsule); secondary = grey `#F2F2F2` full-width 40; round grey 40 buttons; 24 gutter; settings/profile rows with 24 line icons, chevron grey, `#EBEBEB` dividers; detail rows (`ListSection detail`, student detail and every detail/sheet) with NO dividers, label 16/400 black (NEVER bold: Tiziano 13/12/2026, «testo 400 quasi ovunque, niente etichette in grassetto») + 16/400 grey value/description, icon on top, 76 pitch; sheet header line only once scrolled, never a title appearing on scroll; content on lime is black `V2.onLime` (#222, confirmed 12/12); `Toggle` black with a check in the knob. Shadows (§1.5) only on real white cards (row-cards, the single hero) and floating elements — never on cards that zoom; NO decorative cards; warm 3D icons only as a `RowCard` thumbnail or big in a full-page moment (§1.6). For EVERY opening decide and justify zoom / sheet / push with the questions of §4.1: zoom on the flat element that grows into the detail (photo, thumbnail, map, numbers; the container stays still), never on a shadowed card; otherwise sheet or push. Quick action = native form sheet, tab change = no animation. Zero spinners (persisted cache, real-shape skeletons, one cascade entrance §4.2; no fetch on press). No blue/navy.
- **Mappe di Road = MapLibre** (dal 13/12/2026, piano `plans/design-system/002-mappe-road-maplibre.md`): mai `import` di `@maplibre/maplibre-react-native` in cima a un file (il pacchetto esige il modulo nativo e senza crasha): solo `import type`, `hasMapLibre()`/`loadMapLibre()` di `src/road/maplibre.ts` e `RoadVectorMap`; ogni mappa tiene il ripiego react-native-maps per i binari vecchi. **Eccezione: la guida in corso** (`app/road/index.tsx`, `RoadLiveCar`, `RoadGuideOverlay`) resta su react-native-maps e non passa a MapLibre (Tiziano 13/12/2026). Stile unico in `src/road/mapStyle.ts` (niente scritte, edifici, viette; niente aloni/heatmap sulle mappe di Road). Nessuna scritta nemmeno sotto i pin o la sede (il nome sta nella lista/foglio); attribuzione OSM/OpenFreeMap mai sulla mappa, solo in «Informazioni» (tab Tu).
- **Capsule a scelta** in cima a una schermata (Agenda «La mia · Tutti», tab Guide allievo «Fatte · In programma»): sempre `Capsules` di `src/components/v2/Capsules.tsx` (trascinabili, haptic); scelta `#383838` col testo bianco, MAI lime; puntino lime `NewDot` solo per «c'è qualcosa di nuovo» (Tiziano, tavola 82, 13/12/2026).
- Legacy (being migrated, don't extend): `colors.ts` (`#111111`), `clay.ts` (`CLAY`, `CLAY_SHADOW`, `CLAY_CTA`) and the `Clay*` components stay only on screens not yet migrated (design-system §5.1: replacement table in §2); never extend them, migrate the screen when you touch it. Colour comes ONLY from the few AI-generated 3D icons (`Icon3D`, `src/road/markerArt.ts`, `src/theme/moraleArt.ts`, `assets/icons3d-ai/`) and photos.
- Icons: BEFORE generating a new 3D icon, check whether the web app already has one (`../reglo/public/images/`, table «Icone condivise con la web app» in design-system §1.6): if so use that PNG (copies in `assets/web/`, REG-672).
- Icons: as FEW as possible (none where text and hierarchy suffice). The ones kept are 3D, AI-generated in one style with the prompt in design-system §1.6. Thin line icons (Ionicons `-outline`, 24, `#222`) are fine on the left of profile/settings rows. Microsoft Fluent 3D emoji are banned and REMOVED from the app (REG-639, 28/10/2026: all `assets/icons/fluent-*.png` deleted) — never add them back. Empty states / milestones use the AI «morale» icons (`MORALE_ART`, `ClayEmpty`); student screens use `assets/icons3d-ai/`. Only the theory-path illustrations in `assets/icons/` (`stat-*`, `cta-*`, `chapters/`…) remain, to be redone when theory is touched. Mono icons only for commands (X, search, chevron, back, +, recenter).
  - Pink `#EC4899` is NOT a UI colour: it survives only as one choice («Rosa») in the agenda colour palette (`src/utils/agendaColors.ts`). Never use it for UI.
  - Yellow `#FACC15` (`colors.accent` / `yellow` scale) stays only as an accent where it is already used: pagellino bars in `StudentMyNotesScreen`/`StudentNotesDetailScreen`, toggle track and highlights in the legacy unmounted `InstructorManageScreen`, «Programmata» status and day-pill highlight in `IstruttoreHomeScreen`, `NotificationOverlay`, `PhaseCard`, `QuizChaptersScreen` (`yellow` scale), `Button` variant `secondary`. Never on toggles in clay screens (use `ClayToggle`). Don't add new uses. Pagellino stars are BLACK `#222` everywhere (Tiziano, like Airbnb; `StarRating` tone `gold` is unused). Native tab bar: active icon = lime fill with `#222` content (12/12/2026).
- Design system reference: `docs/design-system.md` — read before UI work; old section numbers cited in code map to the new ones in its §5.2. It is the ONLY copy (`plans/design-system/DESIGN_SYSTEM.md` just points to it).
- All API responses use `ApiResponse<T> = ApiSuccess<T> | ApiError` — always check `response.success`
- Three roles: STUDENT (allievo), INSTRUCTOR (istruttore), OWNER (titolare). Tabs conditional by role.

## Documentation

All feature and architecture docs are in `docs/`. Read `docs/INDEX.md` to find the relevant feature.

### Action Flows

#### CREATE a new feature
1. Read `docs/INDEX.md` — check if a related feature exists
2. Read `docs/impact-map.md` — identify connections to existing features
3. Read connected feature docs in `docs/features/` — understand interfaces
4. Read `docs/design-system.md` if the feature has UI
5. Implement following existing patterns
6. Create `docs/features/<new-feature>.md`
7. Update `docs/INDEX.md` and `docs/impact-map.md`
8. If backend changes needed, switch to `../reglo/` and follow its action flow

#### MODIFY an existing feature
1. Read `docs/INDEX.md` — find the feature file
2. Read `docs/features/<feature>.md` — understand all files and shared components involved
3. Read `docs/impact-map.md` — find connected features
4. Read each connected feature doc — understand what might break
5. Make the change
6. If a shared component changed: verify ALL screens listed in its "Used by" section
7. If an API type changed: grep for the type name across all screens
8. Update `docs/features/<feature>.md` if behavior changed

#### DELETE / REMOVE a feature
1. Read `docs/features/<feature>.md` — list ALL files involved
2. Read `docs/impact-map.md` — find ALL dependent features
3. Read connected docs — plan dependency removal
4. Remove code, update connected features
5. Delete the feature doc, update INDEX and impact-map

## Agent Instructions

- Read `docs/design-system.md` before any UI changes.
- Test both iOS and Android rendering — tab bars and bottom sheets differ per platform.
- For notification changes, follow the full checklist in `../reglo/docs/features/notifications.md`.
- **Always follow the Action Flows above. Always consult docs/impact-map.md before completing a change.**
