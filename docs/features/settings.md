# Settings

## What it does
Role-conditional settings screen + instructor cluster settings.

## Key files
- `src/screens/MoreScreen.tsx` — tab «Tu» of instructor, owner and owner-instructor (piano 008, 11/12/2026): the whole staff profile and settings on one page
- `src/screens/SettingsScreen.tsx` — student Profile only (`renderStudentContent`); see `student-profile.md` (REG-966)
- `src/profile/useStaffSettings.ts` — loads autoscuola/instructor settings for «Tu» and publishes them to `instructorSettingsStore`
- `app/(tabs)/more/about.tsx` — «Informazioni» sheet of «Tu»: app version and map attribution (OSM/OpenFreeMap), rows `ListSection detail` (label 16/400 + grey value)
- `src/profile/useAccountRows.ts` — «Notifiche» and «Elimina account» rows, shared by `SettingsScreen` and `MoreScreen`
- `src/components/MonthHoursCard.tsx` — month card in «Tu» (instructors); week labels = days of the month («1–6», «7–13»…)
- `src/screens/ClusterSettingsScreen.tsx` — instructor cluster config ("Il mio gruppo")
- `app/(tabs)/settings/profile-edit.tsx` — one contact per sheet (`?campo=cellulare|nome`); `app/(tabs)/more/profile-edit.tsx` re-exports it for the staff stack
- `app/(tabs)/home/fascicolo-foto.tsx` — the old «Modifica profilo» sheet, kept only for the fascicolo photo
- `app/(tabs)/more/availability-mode.tsx` — Disponibilità mode formSheet (default/publication, local select → "Salva" persists)
- `app/(tabs)/more/agenda-settings.tsx` — Agenda formSheet (owner: weeks + reminders)
- `src/stores/instructorSettingsStore.ts` — instructor/owner setting values + handlers for those sub-pages

## Design (design-system aligned)

> **Design system v2 (12/12/2026, piano design-system 001 fase 6)**: «Tu» è
> nel pattern «Profilo» di Airbnb: `TabPage` (titolo grande 32), card
> protagonista `ProfileHeroCard` (volto 104 che cambia la foto, nome breve,
> autoscuola; per chi guida a destra «N h guidate a <mese>» e «N guide», tocco
> → `more/instructor-hours`, dove resta il grafico delle settimane: la
> `MonthHoursCard` non è più qui), poi `ListSection`/`ListRow` (righe 17 senza
> card, filo `#EBEBEB`, `Switch` nero). Righe e ordine sotto invariati.
>
> **Design system v2 (12/12/2026, piano design-system/001 fase 6)**: «Tu» è
> `TabPage` + `ProfileHeroCard` (volto 104 col tondino lime della fotocamera (rapporti della card Airbnb, `HERO_FACE`/`HERO_BADGE`, per difetto; ex bottoncino «Modifica»)
> con la fotocamera, nome 25/700, numeri del mese 21/700) + `ListSection`/`ListRow` v2:
> ogni riga ha l'**icona a linea 24** a sinistra (persona, telefono, busta,
> fumetto, calendario, auto, segnaposto, cartellina, tavolozza, orologio,
> campanella, chiave inglese, uscita, cestino), voce 16/400, valore nero se
> compilato e grigio se vuoto («Da aggiungere»), chevron grigio, interruttore
> `Toggle` nero con la spunta. Le sezioni sotto descrivono ordine e funzioni,
> che non sono cambiati.
>
> **Piano 008, fase 4 (11/12/2026) — stato attuale per istruttore/titolare.**
> La pagina «Impostazioni» dello staff (`more/settings`) e il foglio «Modifica
> profilo» non esistono più: tutto sta in **«Tu»** (`MoreScreen`), con lo
> stesso linguaggio del Profilo allievo (`ProfileHero`, `ProfileSection`,
> `ProfileCard`, `ProfileRow`; niente icone nelle righe). Ordine:
> 1. Testata «chi sei» col bollino della fotocamera.
> 2. Solo per chi guida: `MonthHoursCard` (tocco → `more/instructor-hours`).
> 3. **Contatti**: Nome, Cellulare (un campo per foglio, `more/profile-edit?campo=`), Email, Avvisi su WhatsApp.
> 4. **Lavoro** (istruttore) oppure **Autoscuola** (titolare e titolare-istruttore, con «Agenda · N settimane prenotabili» in cima): Veicoli (se attivi), Luoghi guida, Pagellino, Aspetto agenda.
> 5. **Preferenze**: Disponibilità (solo chi guida → `more/availability-mode`), Notifiche.
> 6. **Account**: Modalità manutenzione (solo titolari), «Informazioni» (foglio `more/about`: «Versione» e «Mappe» con l'attribuzione «© OpenStreetMap contributors · OpenFreeMap», toccabile verso openstreetmap.org/copyright; dal 13/12/2026, piano design-system/002 fase 5), «Esci» nero, «Elimina account» rosso. La versione non sta più in fondo alla pagina.
>
> Il paragrafo sotto è storico.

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
