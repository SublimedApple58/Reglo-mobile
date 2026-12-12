# Instructor Hours (Ore di guida)

## What it does
Read-only report of an instructor's completed driving hours over a **chosen period** (Airbnb-style selector), reached from "Altro" → Ore di guida (`(tabs)/more/instructor-hours`). Highlights hours worked outside the configured working window.

## Key files
- `src/screens/InstructorHoursScreen.tsx` — the screen (header, period pill, Fluent hero, adaptive bar chart)
- `app/(tabs)/more/hours-period.tsx` — period picker **formSheet**: preset chips (Questa settimana / Questo mese / Ultimi 30 giorni) + a **range calendar** (tap start→end), driven by `hoursPeriodStore`
- `src/stores/hoursPeriodStore.ts` — `{ from, to, onApply }` for the picker
- `src/hooks/queries/useInstructorHours.ts` — cache-first react-query hook (`queryKeys.instructorHours`, 5min), keyed per `{from, to}`

## Data & API (full-stack — range based)
- `regloApi.getInstructorHoursRange({ from, to })` → `InstructorHoursRange[]` (we use `[0]`). ISO `from`/`to` inclusive.
- **Backend** (`reglo`): route `/api/autoscuole/instructor-hours` branches — `from`&`to` → `getInstructorDrivingHoursRange` (range shape); else legacy `weekStart`/`monthStart` (the web dashboard `InstructorHoursDashboard.tsx` still uses the legacy `weekly/monthly`). **Requires the reglo backend deployed/running** with the new action.
- `InstructorHoursRange`: `rangeStart`, `rangeEnd`, `granularity: 'day'|'week'`, `total {totalMinutes, outsideWorkingHoursMinutes, appointmentCount}`, `buckets[]`, `workingHoursStart/End`
- `InstructorHoursBucket`: `key`, `label`, `startDate`, `totalMinutes`, `outsideWorkingHoursMinutes`, `appointmentCount`
- **Granularity**: span ≤ 14 days → daily buckets; longer → Mon–Sun weekly buckets (computed server-side).
- Legacy `InstructorHoursEntry`/`getInstructorHours` types/method are kept (unused by this screen now; the web dashboard uses the legacy endpoint shape).

## Design (v2, 12/12/2026)
- `PushPage` (indietro tondo, titolo «Ore di guida» 26/600 a sinistra); riga di dettaglio «Periodo» → foglio `hours-period` (Radio dei periodi pronti + calendario piatto, «Applica» solo se cambiato).
- Numero grande 56/600 con l'unità, riga grigia «N guide · periodo», `StatBox` «Nei tuoi orari / Fuori orario», grafico a barre piatte `#222`.
- Vuoto: orologio 3D («Nessuna guida nel periodo»). Caricamento a skeleton, cache-first.
- Si apre dai numeri della card profilo di Tu: **zoom** su iOS (`ProfileHeroCard statsHref`), push su Android.
- Il «tira per aggiornare» mostra la rotella solo quando tira l'utente (il ricaricamento in sottofondo all'apertura è muto).

## Connected features
- **Settings / Cluster** — the working-hours window that defines "fuori orario" comes from instructor/company settings.
- **Backend** — `GET /api/autoscuole/instructor-hours`.
