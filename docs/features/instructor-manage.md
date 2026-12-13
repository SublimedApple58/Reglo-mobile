# Instructor Manage

> **13/12/2026 (v2, fase Agenda-G)**: il vecchio «Gestisci guida» (`manage-lesson.tsx`, clay) non c'è più. Il blocco dell'Agenda apre il foglio «Guida» unico `manage-lesson-details` con le parti dell'Agenda: vedi [agenda-istruttore.md](agenda-istruttore.md) § «Foglio della guida». Presente/Assente immediati e «Correggi esito» sono diventati il selettore «Presenza» + un solo «Salva» (REG-830). Le righe sotto descrivono la storia.

## What it does
Full appointment management for instructors: create, cancel, reschedule, check-in, no-show, notes, ratings, sick leave.

## Key files
- `src/screens/IstruttoreHomeScreen.tsx` (269KB) — largest screen, instructor hub
- `src/screens/InstructorManageScreen.tsx` (70KB) — detailed management
- `src/screens/InstructorHoursScreen.tsx` — hours reporting
- `src/components/RescheduleAppointmentSheet.tsx` — reschedule UI (modal-in-modal)
- `src/components/WeeklyAgendaView.tsx` — Google-Calendar-style weekly grid (terza vista "Griglia"); horizontal week carousel (paged FlatList), **ghost-block booking** (hold → blocco draft trascinabile con knob durata + CTA “Scegli i dettagli”, vedi `quick-book.md`), mono-navy Variant A. Dedicated event rendering: individual guide = pill colorata per significato (navy = una delle prime 6 guide obbligatorie dell'allievo; ambra soft = guide successive; rosso soft = l'allievo ha l'esame il giorno dopo — flag `mandatoryLesson`/`examNextDay` annotati dal BE in `getAutoscuolaAppointmentsFiltered`); **esami** = collapsed indigo card (per slot, +count); **guide di gruppo** = collapsed teal card (people icon, N/3 seats); **esami senza orario** = chip in the all-day lane above the grid

## Features
- Daily agenda timeline with lesson blocks
- Quick booking suggestion (drag from free slot → appointment proposal)
- Batch confirmation of multiple proposed bookings
- Check-in/no-show status management
- In-progress window detection (15 min before/after)
- Appointment detail editing: lesson types, notes, star ratings
- Change instructor, location, **vehicle**, and **durata** of a lesson from "Gestisci guida" (auto-save on pick). Vehicle row opens the generic `select-options` picker; each vehicle shows an elegant subtitle (license category + assigned instructor). Backend: `updateAppointmentDetails` accepts `vehicleId` (PATCH `/api/autoscuole/appointments/{id}`)
- **Modifica durata** (2026-07-15): riga "Durata" (icona `time-outline`) sotto Luogo, sia futuro che passato. Apre `optionsPicker` (opzioni `[30,45,60,90,120]` min + durata attuale) → `onChangeDuration` → `updateAppointmentDetails(id, { durationMin })` → `refreshAndSyncDrawer`. Start invariato, `endsAt = start + durationMin`; il BE (azione dettagli condivisa) è permissivo sul passato e ricontrolla i conflitti solo se la durata cresce su una guida futura. `durationMin` è nel `manageLessonStore` snapshot; readOnly (titolare) = riga statica.
- Il **nome allievo** nell'hero di "Gestisci guida" è tappabile (chevron) → apre il modal dettaglio allievo (`/(tabs)/home/student-detail`, stesso route dell'exam sheet, stack nativo sopra la sheet)
- **Note + tastiera nel foglio "Dettagli guida"** (`manage-lesson-details`, 2026-07-16): il foglio `fitToContents` diventa troppo alto quando ci sono le stelline (Tipo + Valutazione + Note) e su iOS la tastiera copriva la textarea Note senza modo di chiuderla se non chiudendo il foglio. Fix: (1) **`InputAccessoryView` con pulsante "Fatto"** (iOS) legato alla textarea via `inputAccessoryViewID` → `Keyboard.dismiss()`; (2) al focus della textarea le sezioni **Tipo guida + Valutazione si comprimono** così il foglio si accorcia e la textarea galleggia sopra la tastiera (come il foglio corto `edit-notes`). La compressione è animata in modo fluido: altezza misurata una volta (`onLayout`) + shared value `collapse` con `withTiming` (300ms, `Easing.bezier(0.22,1,0.36,1)`) su height+opacity+translateY; la sezione resta montata (height→0) e il body ha `gap:0` con lo spacing dentro il blocco che collassa, così non resta un gap fantasma. Alla chiusura tastiera/blur le sezioni riappaiono.
- **Fix valori stale dopo il salvataggio** (`saveLessonDetails` in `IstruttoreHomeScreen`, 2026-07-16): dopo `updateAppointmentDetails` si chiamava solo `loadData()` (aggiorna la lista) ma NON `setSheetLesson`, quindi lo snapshot dello store restava vecchio e riaprendo il sotto-foglio "Dettagli" subito dopo il salvataggio si vedevano i valori vecchi (tipo/voto/note) finché non si chiudeva e riapriva l'intero modal guida. Ora usa `refreshAndSyncDrawer(lessonId)` (come tutte le altre azioni) → risincronizza `sheetLesson` + tipi/rating/note → lo store snapshot è fresco.
- **Presente/Assente e «Correggi esito» aspettano il backend a foglio aperto** (REG-798, 2026-11-26): prima `handleStatus` chiudeva «Gestisci guida» e lanciava la PATCH 300 ms dopo; se si riapriva la guida durante PATCH + `loadData` (in prod anche 1–3 s: crediti, saldo, bootstrap paginato) il successo faceva `setSheetLesson(null)` e il foglio riaperto restava congelato sullo snapshot vecchio con Presente/Assente (ritoccando, di nuovo «Stato aggiornato»). Ora `onStatus` restituisce `Promise<boolean>`: spinner sul bottone (`pendingAction`, foglio `busy`), PATCH, `loadData`, poi il foglio si chiude da sé (`router.back()` solo se ancora montato). Stesso schema in `manage-lesson-correct` (spinner sulla riga, poi `dismiss(2)`). Dopo il successo si invalidano in background le altre finestre `agenda-bootstrap` (es. «Oggi» del titolare); l'invito Road parte 350 ms dopo la chiusura.
- **"Di chi è l'imprevisto?" sull'annullamento tardivo (REG-587, 2026-10-01)**: dal menu "Gestisci guida" → *Elimina*, se la guida è **futura, non esame/gruppo, `scheduled|confirmed` e oltre `penaltyCutoffAt`**, si apre il form sheet `app/(tabs)/home/cancel-fault.tsx` (HUG_SHEET, store `cancelFaultStore`, stesso pattern di `manage-lesson-correct`) con due opzioni e **nessuna preselezione**:
  - *Dell'allievo* → `annulAppointment(id, 'student')`: vale la regola del preavviso, l'esito economico lo decide il titolare nella coda "Cancellazioni tardive" (l'istruttore non può decidere addebiti).
  - *Dell'autoscuola* → `annulAppointment(id, 'school')`: **nessuna penale**, credito reso / importo azzerato, e la guida **non entra** nella coda tardive.
  In tutti gli altri casi (guide passate, esami, gruppi, annullamenti nei tempi) resta il **permanent-delete** di prima, invariato. Nota: `annul` passa dallo stesso percorso del web e, a differenza di `/permanent-cancel`, **rilascia gli slot**. Dettagli lato BE in `../../reglo/docs/features/appointments.md`.
- Reposition to find new available slots
- Sick leave creation (blocks availability, cancels appointments)
- Hours tracking: weekly breakdown, working vs outside hours, bar charts

## API functions used (15+)
`getAppointments`, `getAgendaBootstrap`, `createAppointment`, `cancelAppointment`, `annulAppointment` (REG-587), `repositionAppointment`, `rescheduleAppointment`, `updateAppointmentStatus`, `updateAppointmentDetails`, `confirmInstructorBooking`, `confirmInstructorBookingBatch`, `suggestInstructorBooking`, `createInstructorSickLeave`, `getInstructorBlocks`, `createInstructorBlock`, `deleteInstructorBlock`, `getInstructorHours`

## Components used
Screen, Card, Badge, BottomSheet, CalendarDrawer, CalendarNavigatorRange, SearchableSelect, SelectableChip, WeeklyAgendaView, RescheduleAppointmentSheet, StarRating, MiniCalendar, RangesEditor

## Owner / Titolare home (`ownerMode`)
`TitolareHomeScreen` (ruolo `OWNER`, titolare puro senza profilo istruttore) **non è più uno screen a sé**: è un wrapper sottile che rende `<IstruttoreHomeScreen ownerMode />` (stesso pattern del `VehiclesScreen` unificato). Routing in `RoleHomeScreen.tsx`: `OWNER → TitolareHomeScreen`, `INSTRUCTOR*/`→ IstruttoreHomeScreen.

> **26/11/2026 (REG-794 rilascio 2)**: la sola lettura è finita. Il titolare puro agisce come sul web: fogli senza `readOnly`, blocchi tappabili, menu completo. L'audit dei permessi è in REG-795. I punti «Niente azioni» e «Sheet in sola lettura» qui sotto sono storia; resta lo scope «tutti gli istruttori». La tab «Istruttore» non c'è più: vedi [oggi-titolare.md](oggi-titolare.md).

`ownerMode` trasformava la stessa home in **sola lettura + scope "tutti gli istruttori"**:
- **Scope fisso `all`**: `effectiveInstructorId = undefined` → bootstrap/appuntamenti/blocchi caricano le guide di **tutta** la scuola (non di un singolo istruttore). I chip scope sono nascosti.
- **Guard `!instructorId` bypassati** con `&& !ownerMode` (bootstrapParams, `loadData`, render "profilo mancante", `loadOutOfAvailability`); `getInstructorBlocks` **omette** `instructorId` per l'owner.
- **Niente azioni**: FAB nascosto, `canInstructorBook=false` (niente `BookableBand`/quick-book), live card senza check-in.
- **Sheet di gestione in sola lettura**: `manage-lesson-details`, `exam-manage`, `manage-group-lesson` ricevono un flag `readOnly` (via i rispettivi store) → righe statiche, niente CTA di modifica, niente toolbar/azioni distruttive. Rimozione blocchi/malattia disattivata; overlay "in malattia" soppresso (in scope-all non ha senso).
- **Disponibilità personale assente**: niente marker "Inizio/Fine disponibilità" né band "Libero" → l'itinerario è la pura lista cronologica delle guide di tutti gli istruttori.
- **Mantenuto**: banner + sheet "guide fuori disponibilità" (governance del titolare, già presente nella home istruttore). **Rimosso rispetto alla vecchia home titolare**: creazione festivi via long-press (i festivi restano visibili come dot, ma non si creano dalla home).

File store toccati: `manageLessonStore`, `examManageStore`, `groupLessonManageStore` (campo `readOnly?`).

## Connected features
- **Availability Editor** — overlaps in override management
- **Notifications** — appointment changes trigger push
- **Notes** — appointment editing includes notes/ratings
- **Settings** — cluster settings affect behavior
