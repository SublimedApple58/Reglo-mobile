# CLAUDE.md — Reglo Mobile (iOS + Android)

> **OBBLIGATORIO prima di ogni lavoro di UI** (schermata, componente, foglio,
> stile, animazione, icona): leggere `docs/design-system.md`, a partire da §0.0
> (regole comuni a tutte le piattaforme Reglo) e §0.13 (regole solo mobile).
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
- Sheets: ONE form sheet for everything — route preset `FORM_SHEET` + `<FormSheet>` component (`src/components/SheetScaffold.tsx`). No handle/grabber; X top-right (design system v2: flat X on a light grey circle — use `FormSheet` from `src/components/v2`, i.e. `look="v2"`; screens not yet migrated still show the clay X), AND it closes by dragging down or tapping outside (REG-639 fluidità, 28/10/2026 — never put back `gestureEnabled: false`). Use `FormSheet` props `busy` (no gesture while saving), `dirty` (native «Vuoi uscire senza salvare?» confirm) and `closeOnGesture` (gesture runs `onClose`). Never build a sheet by hand. See `docs/design-system.md` §13.2 and §V2.5. The old rule «`BottomSheet` with handle, never X» is superseded (REG-639, 28/10/2026).
- Centered `Modal` for quick actions
- **Expo SDK 55** (branch `feat/ui-v2-design-system`, 12/12/2026): `expo-av` is gone — audio with `expo-audio`, video with `expo-video`; native tab icons keep their colours via `NativeTabs.Trigger.Icon renderingMode="original"` (no expo-router patch); maps prop is `showsPointsOfInterests`; `react-native-worklets` pinned to 0.7.4.
- **Fluidità (regola permanente, Tiziano 29/10/2026)** — `docs/design-system.md` §15: il tocco anima prima, il contenuto arriva dopo (`startTransition`/`InteractionManager`) in dissolvenza; varianti montate senza key che rimontano; liste lunghe = `FlatList` + righe memo; niente `MapView` in lista (immagini salvate); niente layout transitions/entrate dal basso, solo dissolvenze 150–200 ms; una sola ombra esterna sui componenti ripetuti; schermate grandi in sezioni memo senza timer; nessun fetch al tocco.
- **Design system v2** (12/12/2026, plan `plans/design-system/001-design-system-v2.md`, `docs/design-system.md` §V2): tokens in `src/theme/v2.ts`, components in `src/components/v2/` (`Button`, `IconButton`, `Segmented`, `SkeletonPulse`/`Bone`, `Card`, `RowCard`, `FormSheet`, `ZoomCard`/`ZoomDetail`, `SectionHeader`/`Carousel`, `V2_NATIVE_HEADER`). **v2 COPIES AIRBNB 1:1** (Tiziano 12/12/2026, design-system §V2.0 with the measured table: «Reglo = Airbnb for driving schools»): same sizes, radii (cards/photos 20, hero 24, thumbs and small buttons 12), 48 capsule CTA, 40 grey round buttons, 24 gutter, carousels of 165×157 / 106×100 flat cards, type scale in **Figtree** (closest free font to Airbnb Cereal; weight via `V2_FONT` family, never `fontWeight`); only exceptions: our colour instead of Airbnb pink and our native liquid-glass tab bar. Measure Airbnb before inventing. **Flat**, no clay volume: white background, soft black **`#222222`** for text and CTAs, lime `#C8F169` only as a fill (never on CTAs, never lime text on white), soft Airbnb-style shadow only on real white cards (tappable row-cards/panels, or the single hero with real content) and on floating elements — never on cards that zoom; NO decorative cards (never a card just to hold an icon or a summary: a summary is a quiet line under the title); warm 3D icons only small as the thumbnail of a `RowCard` or big in a full-page moment (empty state, waiting) — design-system §V2.6 «Profondità, piatto e icone 3D» (Airbnb references). Zoom ONLY from flat cards (§V2.6 point 6): photo/map with radius 20 + text below, no white container, no shadow — `ZoomCard`/`ZoomDetail` (iOS native `Link.AppleZoom` sourced on the photo only, Android Reanimated). White shadowed cards that open a detail use a native push from the right, never zoom. Quick action = native form sheet, tab change = no animation. Zero spinners (persisted cache, silent refresh, real-shape skeletons, `useReveal`/`FadeInView` 200 ms opacity fades; no fetch on press). **Every new or redesigned screen uses v2.** No blue/navy.
- Legacy (being migrated, don't extend): `colors.ts` (`#111111`), `clay.ts` (`CLAY`, `CLAY_SHADOW`, `CLAY_CTA`, design-system §0) and the `Clay*` components stay only on screens not yet migrated; they are removed in phase 6 of the plan. Colour comes ONLY from the few AI-generated 3D icons (`Icon3D`, `src/road/markerArt.ts`, `src/theme/moraleArt.ts`, `assets/icons3d-ai/`) and photos.
- Icons: BEFORE generating a new 3D icon, check whether the web app already has one (`../reglo/public/images/`, table «Icone condivise con la web app» in design-system §0.9): if so use that PNG (copies in `assets/web/`, REG-672).
- Icons: as FEW as possible (none where text and hierarchy suffice). The ones kept are 3D, AI-generated in one style with the prompt in design-system §0.9. Microsoft Fluent 3D emoji are banned and REMOVED from the app (REG-639, 28/10/2026: all `assets/icons/fluent-*.png` deleted) — never add them back. Empty states / milestones use the AI «morale» icons (`MORALE_ART`, `ClayEmpty`); student screens use `assets/icons3d-ai/`. Only the theory-path illustrations in `assets/icons/` (`stat-*`, `cta-*`, `chapters/`…) remain, to be redone when theory is touched. Mono icons only for commands (X, search, chevron, back, +, recenter).
  - Pink `#EC4899` is NOT a UI colour: it survives only as one choice («Rosa») in the agenda colour palette (`src/utils/agendaColors.ts`). Never use it for UI.
  - Yellow `#FACC15` (`colors.accent` / `yellow` scale) stays only as an accent where it is already used: pagellino stars (`StarRating`, `EvaluationSheetScreen`, `EvaluationItemSheet`, notes screens), pagellino bars in `StudentMyNotesScreen`/`StudentNotesDetailScreen`, toggle track and highlights in the legacy unmounted `InstructorManageScreen`, «Programmata» status and day-pill highlight in `IstruttoreHomeScreen`, `NotificationOverlay`, `PhaseCard`, `QuizChaptersScreen` (`yellow` scale), `Button` variant `secondary`. Never on toggles in clay screens (use `ClayToggle`). Don't add new uses.
- Design system reference: `docs/design-system.md` (§V2 first) — read before UI work. It is the ONLY copy (`plans/design-system/DESIGN_SYSTEM.md` just points to it).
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
