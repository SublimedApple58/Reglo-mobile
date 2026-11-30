# Notes

## What it does
Instructor writes notes/ratings on completed lessons. Students view their notes.

## Dove l'allievo legge le note (dal 30/11/2026, fix «note allievo»)
Segnalazione Robatto (30/11): da REG-786/791 (25/11) la tab «Note» dell'allievo non c'è più e la pagina delle note si apre solo dalla card «Come stai andando», che esiste solo con almeno un voto di pagellino. Chi aveva note scritte ma nessun voto non aveva più modo di leggerle (a Robatto 303 allievi su 370).

**Decisione (Tiziano, 30/11): la nota è un DETTAGLIO DELLA GUIDA, non una cosa a parte.** Si legge nel foglio della guida fatta; nessun ingresso separato alle note nella tab Guide, nessun segno o badge nella lista «Fatte».

- **Foglio della guida fatta** (`DoneLessonSheetView` in `StudentDoneLessonSheet.tsx`): sezione «La nota di <istruttore>» (`HomeSection` + `LessonNoteText`), subito sotto il protagonista (dopo lo stato e l'eventuale «Pagamento»), in TUTTI i rami del foglio (Road, piazzale, da pagare, pagellino, semplice). Compare solo se `studentNotesEnabled === true` e la nota non è vuota. L'interruttore si legge dalla cache delle impostazioni (`useQuery` con `enabled: false` sulla chiave `queryKeys.autoscuolaSettings`): nessuna chiamata al tocco. Il backend manda `notes` anche a interruttore spento: il rispetto dell'interruttore è lato app.
- **Tab Guide** (`StudentGuideScreen.tsx`): invariata. La card «Come stai andando» (solo con il pagellino) apre ancora `/(tabs)/guide/notes`.
- **Un solo modo di leggere la nota**: `LessonNoteText` (`src/components/studentLesson/LessonSheetParts.tsx`, 16/23, inchiostro pieno, selezionabile) è usato sia nel foglio sia nelle card di `StudentMyNotesScreen`. Il foglio della guida fatta ha due ingressi (tab Guide → `guide/lesson`; pagina note → `lesson-detail`) ma una sola vista (`DoneLessonSheetView`): la nota è identica da entrambi. Chi aggiunge un altro punto in cui la nota compare usa `LessonNoteText`, non un `Text` suo.

## Key files
- `src/screens/InstructorNotesScreen.tsx` (17KB) — student list with notes
- `src/screens/StudentMyNotesScreen.tsx` (10KB) — student's notes view
- `src/screens/StudentNotesDetailScreen.tsx` (19KB) — note detail
- `src/components/StarRating.tsx` — 5-star rating component

## Features
- **Instructor:** student list by cluster, morphing search bar, per-appointment notes, call/WhatsApp links
- **Dettagli guida dallo storico** (2026-07-16): in `StudentNotesDetailScreen` ogni riga guida dello storico è **tappabile** (icona matita) → apre il foglio **`manage-lesson-details`** (Tipo guida + Valutazione + Note) precompilato, `openDetails` seeda **`lessonDetailsStore`** (store DEDICATO del foglio, 2026-08-05: seedare `manageLessonStore` clobberava lo snapshot della `ManageLessonScreen` montata sotto nel flusso home→guida→allievo → crash `menuOptions.length`) con `lesson` + `showRating`/`showEsito`/`isDetailsEditable`/`onSaveDetails`; al salvataggio invia solo i campi cambiati via `updateAppointmentDetails` + `loadData()`. `showRating` = guida effettuata (`checked_in`/`completed`/`no_show`). Lo schermo è raggiungibile da **due stack** (home `student-detail` e notes `[studentId]`): `manage-lesson-details` è ora registrato in ENTRAMBI i `_layout` (`app/(tabs)/notes/manage-lesson-details.tsx` re-esporta quello home) e `openDetails` naviga alla route dello stack corrente via `useSegments()`. L'istruttore può editare solo le proprie guide (guardia BE, messaggio chiaro); l'owner tutte.
- **Student:** reverse chronological notes-only view, star ratings display. Dal 25/11/2026 (REG-786) NON è più una tab: è la pagina `guide/notes` della tab Guide, aperta solo dalla card «Come stai andando»; la nota di ogni guida si legge nel dettaglio della guida (vedi sopra).
- Feature-gated: `studentNotesEnabled` delle impostazioni autoscuola (settings query uses `refetchOnMount: 'always'` so the surfaces reflect an owner toggle on app reopen)

## Design (StudentMyNotesScreen)
- Collapsible iOS large-title + sticky **blur header** (no back arrow — it's a tab), off-white `colors.background`, no beige.
- Note cards: white surface, radius 24, concentrated neutral shadow, pink date chip (brand touch), gold `StarRating`, per-type tinted chips (`TYPE_THEME`: manovre/urbano/extraurbano/notturna/autostrada/parcheggio). Exam entries: violet left accent + "Esame" badge.
- **Group-lesson notes** (`type==='group_lesson'`, 2026-06-16): teal sibling of the exam card — teal left accent `#10B981`, teal date chip (`#D1FAE5`/`#0F766E`), "Guida di gruppo" badge (people icon). These are the **per-student notes** the instructor wrote on the group-lesson seat; they arrive through the same `getAppointments` path (no new API), so a participant simply sees them here. See `group-lessons.md`.
- Empty state: Fluent 3D `fluent-memo.png` in a soft white circle.
- No longer wraps in `Screen` / uses the timeline rail; built like `SwapOffersScreen`.

## API functions used
`getStudents`, `getAppointments`, `getLatestStudentAppointmentNote`, `updateAppointmentDetails`

## Components used
StarRating, ToastNotice, BlurView (+ reanimated header). No longer uses Screen / Skeleton timeline.

## Connected features
- **Instructor Manage** — notes are part of appointment detail editing
