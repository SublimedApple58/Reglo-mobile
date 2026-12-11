# Settings

## What it does
Role-conditional settings screen + instructor cluster settings.

## Key files
- `src/screens/SettingsScreen.tsx` — all-roles settings (`renderStudentContent` + `renderNonStudentContent`)
- `src/screens/ClusterSettingsScreen.tsx` — instructor cluster config ("Il mio gruppo")
- `app/(tabs)/settings/profile-edit.tsx` — student: one contact per sheet (`?campo=cellulare|nome`). The whole student Profile is in `student-profile.md` (REG-966)
- `app/(tabs)/more/profile-edit.tsx` — profile-edit formSheet (instructor/owner, "Altro" stack; bound to `settingsStore`)
- `app/(tabs)/more/availability-mode.tsx` — Disponibilità mode formSheet (default/publication, local select → "Salva" persists)
- `app/(tabs)/more/agenda-settings.tsx` — Agenda formSheet (owner: weeks + reminders)
- `src/stores/instructorSettingsStore.ts` — publishes instructor/owner setting values + handlers to those sub-pages

## Design (design-system aligned)

> **REG-639 clay (notte 28/10/2026, commit `e1dfa57`) — stato attuale per
> istruttore/titolare.** La tab **«Tu»** (`MoreScreen`, «Altro» per il
> titolare puro): testata «Tu» (da REG-966 `ClayPageHeader` e `ProfileSummaryCard`
> non esistono più: vedi `MoreScreen`), sezione «Gestione» (Panoramica
> istruttori solo per `INSTRUCTOR_OWNER`, Ore di guida, Veicoli, Luoghi guida,
> Pagellino, Aspetto agenda — righe di solo testo, niente icone) e sezione
> «Account» con **Impostazioni** + **«Esci»** (rosso, `ClayTextRow danger`,
> `testID="more-sign-out"`), poi `AppVersionFooter`. **«Esci» è stato spostato
> qui dalle Impostazioni dello staff.** `SettingsScreen.renderNonStudentContent`
> ora ha: testata «Impostazioni» con indietro, sezione «Preferenze»
> (Disponibilità → `more/availability-mode` solo istruttori, Agenda →
> `more/agenda-settings` solo titolari, Notifiche) e sezione «Account» con il
> solo **«Elimina account»**. L'allievo invece tiene «Esci» + «Elimina account»
> nel suo Profilo (`renderStudentContent`). Tutti i fogli di `more/` sono
> `FORM_SHEET` + `<FormSheet>`; i componenti sono in `src/components/clay` +
> `ClayAccountParts`. Il paragrafo sotto è storico dove contraddice questo.

The instructor/owner branch (`renderNonStudentContent`): large title, then directly the settings. **The profile card was MOVED to the "Altro" screen (`MoreScreen`)** to avoid duplication between Altro and Impostazioni — it is no longer rendered here (it still opens `more/profile-edit`, now tapped from the Altro hero card). Every setting is a **normal `menuGroup` row** (icon + label + current-value hint + chevron) that opens a **formSheet sub-page** in the "Altro" stack — Disponibilità → `more/availability-mode`, Agenda (owner) → `more/agenda-settings`, plus Notifiche; then the account group (Esci / Elimina account). No inline control cards. `SelectableChip` is outline navy globally; selection in the sub-pages = navy radio/check; pink reserved for CTAs. Profile fields are published to `settingsStore` for all roles; instructor/owner setting values to `instructorSettingsStore`. **No yellow anywhere**: `SelectableChip` is now **outline navy** globally (`#1A1A2E`), the agenda segmented control is outline navy, and Switch tracks use pink (not `#FACC15`). Pink reserved for CTAs only. The profile fields are published to `settingsStore` for **all roles** (was student-only) so `more/profile-edit` can bind to them.

## Settings by role

**All roles:** account info, password change, notification reminder timing (120/60/30/20/15 min)

**Student:** disponibilità (giorni + fasce), notifiche. (Nessun pagamento in-app — i metodi di pagamento sono stati rimossi dall'app.)

**Instructor:** autonomous mode, available durations (30/45/60/90/120), rounded hours, availability mode (default/publication)

**Owner:** availability weeks ahead (2/4/6/8/12), booking actors, instructor booking mode, swap enabled, company-wide cutoff, weekly booking limits

## Cluster settings (ClusterSettingsScreen — "Il mio gruppo")
- Booking duration options, cutoff time, weekly limit, weekly absence, restricted time range, booking actor governance, student assignment to cluster.
- **Limite settimanale a guide o a ore (REG-782, 2026-11-24)**: nel form sheet «Limiti e orari» (`app/(tabs)/notes/limits.tsx`).
  - **REG-840 (2026-12-08)**: l'unità non si sceglie più qui (via le righe «In guide» / «In ore»). È «Le guide si contano» dell'autoscuola (web → Prenotazioni e allievi → Generali), che arriva in `companyDefaults.weeklyBookingLimitUnit`. Il foglio mostra solo lo stepper giusto; il cluster non manda più `weeklyBookingLimitUnit` (il backend lo ignorerebbe comunque).
  - In ore lo stepper va a mezz'ore, da 30 minuti a 50 ore (`weeklyBookingLimitMinutes`).
  - Senza valore del gruppo vale quello dell'autoscuola (`companyDefaults.weeklyBookingLimit/Minutes`).
  - L'avviso all'istruttore in `BookingForm` usa `booking-options.weeklyBookingLimit.{unit, limitMinutes, currentMinutes}` e scrive le durate nel formato unico dell'app («1 h 30», «45 min», `formatDrivingMinutes` → `formatDrivingTime`, REG-839) con spazi indivisibili.
  - Le funzioni stanno in `src/utils/weeklyLimit.ts`.
- **Codice di invito**: card sotto il menu (solo se `autonomousMode`, da `getInstructorSettings().inviteCode`) — codice 6 char in monospace grande, tap = copia (usa `Clipboard` da `react-native` core, deprecato ma OTA-safe: `expo-clipboard` NON è nel binario; migrare alla prossima build nativa) + haptic + toast. Un allievo che si registra con quel codice (`SignupScreen` campo "Codice di invito") entra direttamente nel gruppo dell'istruttore (BE: lookup company-first, vedi `reglo/docs/features/instructor-clusters.md`).
- **Design-system aligned**: Switch tracks are **pink** (`#EC4899`, was yellow `#FACC15`); palette `#1A1A2E` (was slate `#1E293B`); `SelectableChip` navy.
- **Migrated off custom drawers**: the 3 `TimePickerDrawer`s → **formSheet route** `app/(tabs)/notes/time-picker.tsx` (shared `timePickerStore`); the students-management `BottomSheet` → **page-sheet route** `app/(tabs)/notes/group-students.tsx` (`groupStudentsStore`). Notes layout got `contentStyle` background + the two route registrations.

## Performance — instant render (non-blocking load)
The screen never blocks on network. `initialLoading` is set `false` as soon as the session-derived UI can render; the network calls that only feed **row hints** run in the **background, in parallel**, gated by a separate loading flag that shows a small `SkeletonBlock` on just that row.
- **Student:** profile card renders immediately; `loadStudentAvailabilityPreset` runs in background, `availabilityLoading` gates only the Disponibilità hint.
- **Instructor/Owner:** profile card renders immediately; `getAutoscuolaSettings` + `getInstructorSettings` run in parallel in the background, `settingsLoading` gates only the Disponibilità mode + Agenda weeks hints. (Previously these were two sequential awaits blocking the whole screen behind a full skeleton.)

## API functions used
`getAutoscuolaSettings`, `getInstructorSettings`, `updateInstructorSettings`, `deleteAccount`

## Components used
Screen, Card, Button, Input, SelectableChip, TimePickerDrawer, BottomSheet

## Connected features
- **Availability Editor** — availabilityMode toggle
- **Booking Flow** — governance settings affect booking
- **Instructor Manage** — cluster config shared with ClusterSettingsScreen

## Elimina account — testo per l'allievo (REG-629)

Per il ruolo allievo l'alert «Elimina account» spiega cosa succede: si cancellano email, telefono, foto e firma; l'autoscuola conserva nome, storico guide e pagamenti per gli obblighi contabili (lato backend: `reglo/docs/features/former-students.md`). Titolari e istruttori vedono il testo di prima.


> **28/10/2026 (REG-638):** «Vista agenda» rimossa. L'agenda di istruttore e titolare ha solo la vista a griglia; la vecchia preferenza salvata (`reglo_agenda_view_mode`) viene cancellata all'apertura delle Impostazioni (`sessionStorage.forgetAgendaViewMode`).

## Profilo › Disponibilità (REG-802)
La riga «Disponibilità» del Profilo allievo apre `StudentAvailabilityScreen` (pagina piena col titolo grande, non più un foglio): stesso editor a fasce dell'onboarding, «Salva» solo con modifiche. Dati da `useMyStudentAvailability`; la vecchia logica mattina/pomeriggio sugli slot settimanali e i campi delle disponibilità in `settingsStore` sono stati tolti. Vedi [onboarding-allievo.md](onboarding-allievo.md).
