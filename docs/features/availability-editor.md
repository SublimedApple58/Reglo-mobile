# Availability Editor

## What it does
Instructor availability management. The mode (`default` vs `publication`) is chosen in **Settings** (`more/availability-mode`), NOT inside the Disponibilità screen. The shell shows a mode badge **only in publication mode** — default mode reads as the plain screen (no "Modalità predefinita" tag).

## Live tree (Expo Router)
`app/(tabs)/role/` is a stack:
- `role/index.tsx` — role dispatcher (Owner / Instructor / RoleHome)
- `role/availability-exception.tsx` — page-sheet (`presentation: 'modal'`) to add/edit/remove an exception
- `role/time-picker.tsx` — wheel time picker (formSheet, `timePickerStore`)

For instructors, `index` renders `InstructorAvailabilityScreen` (the shell).

**Eccezione «Una volta» a due passi (piano 020 fase 8, Tiziano 18/12/2026, variante B)**: in `availability-exception` il passo 1 è il calendario a tutto foglio (uno o più giorni) con «Avanti», spento senza giorni; il passo 2 ha in testata la data (o «N giorni» con l'elenco sotto) e la freccia `BackArrow` che torna ai giorni, poi «Disponibilità» con «Non disponibile / Disponibile» SENZA scelta iniziale, fasce e luoghi solo con «Disponibile». «Salva» resta spento finché l'eccezione non è completa (giorni, disponibilità scelta, fasce valide), senza righe di servizio. I passi si scambiano con `contentKey` (dissolvenza incrociata). «Ogni settimana» resta a pagina unica come prima («Orari diversi» già scelto); la modifica di un'eccezione parte dal passo 2, senza freccia. Uscire con qualcosa di scelto (giorni o disponibilità; in modifica, un cambio) chiede «Vuoi uscire senza salvare?» (`dirty`); dopo «Salva» o «Rimuovi» il foglio chiude con `useCloseSheet`, senza avviso.

**v2 (fase Agenda-M, 13/12/2026)**: `InstructorAvailabilityScreen` è una `PushPage` (indietro tondo, titolo grande nel contenuto, niente foto della sede né card; `scrollRef` per «Assenze»). `DefaultAvailabilityEditor`: totale «50 h a settimana · 5 giorni», striscia della settimana su binario grigio tenue, sezioni «Ogni settimana» ed «Eccezioni» in righe v2, «Aggiungi eccezione» secondario; via le note di servizio. `PublicationModeEditor`: riga «7–13 dic · Da pubblicare» con frecce `IconButton sm`, «Pubblica settimana» nero, giorni in righe v2 (trascina a sinistra per attivare/riposo come prima). Fogli: `publish-day` (giorno centrato, riga «Disponibile» con interruttore, fasce), `availability-exception` («Una volta | Ogni settimana», giorno della settimana e settimane 2/4/8/12 con `Segmented`, «Rimuovi eccezione» riga rossa, in modifica «Salva» spento finché non cambia niente), `role/time-picker` v2. `RangesEditor` v2 (orari in campi col filo grigio, X nel tondo piccolo) vale anche per `InstructorManageScreen`. `AbsencesSection` (titolare) v2: «Segna malattia» / «Segna ferie» righe con l'icona, periodi in righe v2; un tocco sul periodo chiede conferma con l'avviso nativo, resta anche il trascinamento a sinistra.

**Opened from the Agenda clock (REG-639 fluidità, 28/10/2026)**: the instructor
app has no Disponibilità tab, so the clock (`AvailabilityButton`) pushes
`home/availability` — a real push in the Agenda stack with the native swipe-back
(it used to jump to the hidden `role/` tab, with no gesture). The editors open
their sheets in the CURRENT stack via `useStackBase()` (`src/hooks/useStackBase.ts`):
`home/availability-exception`, `home/publish-day` (re-exports of the `role/` ones)
and `home/time-picker` exist in the Agenda stack too. Add any new Disponibilità
sheet to BOTH stacks.

## Key files
- `src/screens/InstructorAvailabilityScreen.tsx` — shell: collapsible BlurView large-title header ("Disponibilità"), mode badge, immediacy skeleton until the mode resolves, then renders the right editor with `FadeIn`. Pull-to-refresh bumps an `editorKey` to remount + refetch the active editor.
- `src/screens/DefaultAvailabilityEditor.tsx` — **default mode**: "Settimana tipo + Eccezioni".
- `src/screens/PublicationModeEditor.tsx` — **publication mode**: week-by-week.
- `src/components/RangesEditor.tsx` — shared time-range editor (navy clock circle).
- `src/components/MiniCalendar.tsx` — calendar (navy selected/today/dot).
- `src/stores/availabilityExceptionStore.ts` — binds the exception page-sheet to the live instructor context + `onSaved` refresh.

## Default mode — "Orari settimanali + Eccezioni" (Airbnb)
Airbnb-style: a single editorial column, lots of air, full-bleed hairline dividers, **one** Fluent 3D accent in the header and line icons (chevron/+) everywhere else. **Per-weekday hours are supported** end-to-end (full-stack): the backend `AutoscuolaWeeklyAvailability.rangesByDay` map persists a different schedule per day. `getDefaultAvailability` returns `scheduleByDay` (`Record<dayOfWeek, TimeRange[]>`, always present — legacy shared records are projected onto each active day server-side).
- **Orari settimanali**: vertical **7-day list** (Lun→Dom, value 1..6,0). Each row = full day name (left) + right-aligned **soft-shadow white time chips** per range, or muted grey "Non disponibile" + chevron. Tap a row → **`role/publish-day` formSheet** (reused via `publishDayStore`) to toggle that day on/off + edit its ranges (`RangesEditor`); the draft updates the local `schedule` only.
  - **Batch save**: a single dirty-only "Salva orari" (navy, `FadeIn`) appears when `schedule` differs from the last-saved snapshot (`savedRef` key over active days). → `createAvailabilitySlots({ scheduleByDay, startsAt/endsAt from a representative day, weeks })`. One server round-trip (slot regeneration is heavy) instead of per-day auto-save. New instructor (no base) → suggested Lun–Ven 09:00–18:00, reads as dirty.
  - Cache-first via `useDefaultAvailability` (TanStack Query); the editable `schedule` is seeded from the query data unless the user has unsaved edits.
- **Eccezioni**: flat list of upcoming overrides (`getDailyAvailabilityOverrides`, future-only, sorted) — hairline dividers, no card, no Fluent (single-accent rule). Each row: short date (`Lun 9 giu`) + right-aligned **soft-shadow white time chips** per range, or muted grey "Assente" + chevron (no colored dots — no amber/yellow). Tap a row → edit/remove that date. "Aggiungi eccezione" = clean filled light button (no dashed) → page-sheet:
  - *Una volta* → MiniCalendar date → `setDailyAvailabilityOverride(date, ranges|[])`
  - *Ricorrente* → weekday + N settimane → `setRecurringAvailabilityOverride(dayOfWeek, ranges|[], weeksAhead)`
  - Edit existing → same sheet (date locked) + "Rimuovi eccezione" → `deleteDailyAvailabilityOverride`.
  - "Assente tutto il giorno" toggle = empty ranges.

## Publication mode UI (Airbnb-flat — greyscale)
No wrapping card, no colored tags/dots — flat rows + hairline dividers + typographic hierarchy.
- **Week pills**: chunky rounded **filled** pills (horizontal scroll, `WEEK_COUNT` = 8): **published = soft mint** (`#E9F9F0`) + green `checkmark-circle` (`#34C759`); **not published = light grey** (`#F1F2F4`); **selected = navy fill** (white text + white check). One `getPublishedWeeks(from,to)` call.
- **Action bar** (Airbnb footer-style, placed high under the pills): left = status only — `✓ Pubblicata` (green check) + "Visibile agli allievi", or `Da pubblicare` (hollow grey circle) + "Non ancora visibile agli allievi" (no day/hour counts); right = a **compact rounded button** "Pubblica" (navy) / "Ritira" (ghost outline) → `publishWeek` / `unpublishWeek`. No full-width bottom CTA.
- **Day list**: clean flat rows (no card, no per-row control), full-width hairline dividers. Each row: `Lun 1` (dark) + optional grey "Oggi" + right-aligned hours as **soft-shadow white chips** (`11:00–18:00`, one per range, wrap) or "Riposo" (light grey) + chevron. State is read from the row itself — no switch/checkbox cluttering the column.
  - **Swipe left to toggle** the day on/off (custom `Gesture.Pan` + reanimated in `SwipeRow`, built from scratch — not the shared `ReanimatedSwipeable`). Past `SWIPE_THRESHOLD` the release commits: reveals a slate "Riposo" action (disable) or green "Attiva" action (enable). Optimistic via `setDailyAvailabilityOverride`; keeps ranges so re-enabling restores them. The shell root is a `GestureHandlerRootView`.
  - **Tap the row** → **`role/publish-day` formSheet** (`publishDayStore`) to edit the times (`RangesEditor`).
- Pre-fill from last published week. Skeleton day-rows on week change; `FadeIn(220)` on week switch.

### RangesEditor (shared, Airbnb-style)
Each range = two tappable **Inizio / Fine** cards (white, soft shadow — they're CTAs) showing a small uppercase label + large time; tap opens the time picker. `×` removes a range (when >1). "Aggiungi fascia" = a filled light button (subtle border, no dashed). Used by `publish-day` (both publication per-date and default per-weekday) and `availability-exception`.

## Immediacy / loading
Shell + section chrome render instantly; small `SkeletonBlock`s sit where data will land and are replaced with `FadeIn(400)`. No full-screen `SkeletonCard` / centered `ActivityIndicator`.

### Caching — unified on TanStack Query (persisted)
All availability data now flows through TanStack Query (the bespoke `availabilityCache`
service was retired). The shared `fileSystemPersister` in `app/_layout.tsx` persists the
whole query cache to disk (24h), so every surface paints instantly from the last known
state on cold start, then refreshes in the background. Cleared on logout by the existing
`queryClient.clear()`. Keys + 5-min staleTime in `src/hooks/queries/queryKeys.ts`.
- **Mode + weeks** → `useAutoscuolaSettings` (`availabilityWeeks`) + `useInstructorSettings` (`settings.availabilityMode`); the shell renders the right editor instantly.
- **Rail (published weeks)** → `usePublishedWeeks(instructorId, from, to)` → `['published-weeks', …]`; publish/unpublish update it via `queryClient.setQueryData`.
- **Selected week days** → `usePublicationWeek(instructorId, weekStart, { isPublished })` → `['publication-week', …, weekStart]`; the queryFn returns ONLY the overrides saved in that week. **REG-799 (26/11/2026, decisione Tiziano): ogni settimana a sé** — days without an override are «Riposo»; no inheritance/preview from the last published week or the default availability, same rule as web and `publishInstructorWeek` (which now writes missing days as empty overrides). Footnote: «Ogni settimana parte vuota: si pubblicano solo i giorni salvati». Key carries `'v2'` so persisted rows with inherited days are not reused. Edits persist, then invalidate the week (no optimistic writes). Pull-to-refresh invalidates `publication-week`/`published-weeks` before remounting the editor.
- **Default base schedule** → `useDefaultAvailability` → `['default-availability', …]`; saved via `useSaveAvailability` (invalidates it).
- **Eccezioni (overrides)** → `useDailyOverrides` → `['daily-overrides', …]`; the exception sheet's `onSaved` invalidates the key.

### Optimistic day save (publication)
Saving a single day from the `publish-day` sheet is **instant**: local state + cache update synchronously, the `setDailyAvailabilityOverride` call is fire-and-forget (revert + toast on failure). No per-day spinner. Only `publishWeek` / `unpublishWeek` show a loading state.

## Colors (design system)
Navy `#1A1A2E` for active/selection + all CTAs. Pink only as micro-accent (publication "today" dot). No yellow.

## API functions used
`getDefaultAvailability` (returns `scheduleByDay`), `getDailyAvailabilityOverrides`, `setDailyAvailabilityOverride`, `deleteDailyAvailabilityOverride`, `setRecurringAvailabilityOverride`, `createAvailabilitySlots` (accepts `scheduleByDay`), `publishWeek`, `unpublishWeek`, `getPublishedWeeks`.

### Per-weekday base (full-stack)
The default mode persists **different hours per weekday** via the backend `AutoscuolaWeeklyAvailability.rangesByDay` JSON map (see `reglo/docs/features/availability.md` → "Per-weekday base schedule"). Mobile contract: `CreateAvailabilitySlotsInput.scheduleByDay?: Record<number, TimeRange[]>` and `DefaultAvailability.scheduleByDay` in `src/types/regloApi.ts`. Legacy shared records keep working (projected onto each active day).

## Legacy (not mounted)
`src/screens/InstructorManageScreen.tsx` + its exported `AvailabilityEditor` (3-tab Predefinito/Calendario/Ricorrente) are only reachable via the unused React-Navigation `TabNavigator`. The Expo Router app does not use them.

## Connected features
- **Booking Flow** — published/override availability determines bookable slots
- **Settings** — `availabilityMode` toggle lives in `more/availability-mode`

## Luogo della fascia (REG-705c, 2026-11-03)
Con «Disponibilità per luogo» accesa (`settings.availabilityByLocation` + almeno 2
luoghi) ogni fascia ha un luogo (`TimeRange.locationId`, assente = tutti i luoghi).
- `src/hooks/useRangeLocations.ts`: `enabled`, `nameFor`, `rangesText` (riepiloghi
  «08:00–13:00 Sede · 14:30–18:30 …») e `pickLocation` (apre `select-options`,
  scelta singola «Luogo della fascia» con «Tutti i luoghi» in cima, nello stack
  corrente via `useStackBase`).
- `RangesEditor`: props opzionali `locationLabel` + `onPickLocation` → sotto
  «Fascia N» il luogo premibile (troncato). Usati da `role/publish-day`
  (settimana tipo e pubblicazione) e `role/availability-exception`.
- `DefaultAvailabilityEditor`: righe dei giorni ed eccezioni con i nomi dei luoghi;
  nota sotto la lista «Senza luogo, la fascia vale per tutti gli allievi».
- (Il vecchio foglio `role/instructor-availability` del titolare è stato tolto in REG-794: vedi «Per conto di» qui sotto.)
- `select-options` / `select-options-long` registrati anche negli stack `role/` e
  `more/` (prima solo `home/` e `notes/`): senza, «Luogo della fascia» non si
  apriva dalla tab Istruttore.
Spenta la funzione gli editor sono identici a prima.
- REG-724 (05/11): in «A pubblicazione» anche le righe dei giorni mostrano il
  luogo accanto all'orario (`SwipeRow` riceve `formatRanges` =
  `rangeLocations.rangesText`). Verificato sul simulatore contro staging.

## «Per conto di» — la disponibilità di un istruttore curata dal titolare (REG-794, 26/11/2026)

La stessa `InstructorAvailabilityScreen`, con i parametri `instructorId`, `name`,
`phone` e `focus` (`absences`), è «Disponibilità di Sara» per il titolare e il
titolare-istruttore. Sostituisce il foglio `role/instructor-availability`, che
salvava senza `scheduleByDay` e perdeva gli orari per giorno (tolto prima con un
hotfix in prod, 26/11).

- **Dove si apre:**
  - foglio istruttore di Oggi: «Disponibilità» e «Assenze» (`focus=absences`) → `today/availability`;
  - Agenda, settimana di un istruttore: l'orologio tondo in alto a destra (`AvailabilityButton` con `instructor`) → `home/availability`;
  - per sé stessi (titolare-istruttore) l'editor di sempre, senza parametri.
- **Modalità:** letta e cambiata con `instructors/[id]/availability-mode` (B1,
  `useInstructorAvailabilityMode`). Il segmentato nativo «Predefinita · A
  pubblicazione» sta nella card in testa; prima del cambio un avviso nativo.
  «Annulla» rimonta il segmentato (`segKey`), che si era già spostato.
- **Editor:** `DefaultAvailabilityEditor` e `PublicationModeEditor` ricevono
  `forName` (sottotitolo del foglio giorno «Gli orari di Sara per ogni lunedì.»,
  `publishDayStore.subtitle`).
- **Eccezioni (per tutti):** elenco con «Non disponibile» (prima «Assente»), «N in
  programma» in testa, le prime 5 poi «Altre N». Il foglio
  `role/availability-exception` sceglie **più giorni insieme** in «Una volta»
  (`ScrollableMonthsCalendar.selectedDates`), salvati uno per uno con la rotta
  dell'eccezione singola («Salva 3 eccezioni»).
- **Assenze** (`src/components/availability/AbsencesSection.tsx`, solo «per conto
  di»): «Segna malattia» e «Segna ferie» aprono `sick-leave` (con
  `sickLeaveSheetStore.kind`, `vacation` → `instructor-vacation`, niente
  termometro, riga «Periodo» sempre). Sotto i «Periodi registrati»:
  `useInstructorAbsences` legge i blocchi `sick_leave` e `ferie` e
  `utils/absencePeriods` li raggruppa (un blocco per giorno → un periodo).
  Trascinato a sinistra, un periodo chiede conferma e si elimina blocco per blocco
  (`instructor-blocks/[id]`); le guide già annullate restano annullate.
- **Cache:** lasciando la schermata si invalidano `school-availability` e
  `out-of-availability` (Oggi e l'agenda rileggono); malattia, ferie ed
  eliminazioni invalidano `instructor-absences` e `agenda-bootstrap`.
- **Fluidità:** le Assenze si montano dopo l'animazione del push
  (`InteractionManager`), righe dei periodi in memo, nessun fetch al tocco
  (nome e telefono arrivano come parametri).
- Backend: B1+B2 (`fix/reg-794-availability-owner`) devono essere in prod prima
  dell'OTA: senza la rotta della modalità la schermata mostra «Disponibilità non
  caricata».
