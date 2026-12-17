# Notes

## What it does
Instructor writes notes/ratings on completed lessons. Students view their notes.

## Dove l'allievo legge le note (dal 30/11/2026, fix «note allievo»)
Segnalazione Robatto (30/11): da REG-786/791 (25/11) la tab «Note» dell'allievo non c'è più e la pagina delle note si apre solo dalla card «Come stai andando», che esiste solo con almeno un voto di pagellino. Chi aveva note scritte ma nessun voto non aveva più modo di leggerle (a Robatto 303 allievi su 370).

**Decisione (Tiziano, 30/11): la nota è un DETTAGLIO DELLA GUIDA, non una cosa a parte.** Si legge nel foglio della guida fatta; nessun ingresso separato alle note nella tab Guide, nessun segno o badge nella lista «Fatte».

- **Foglio della guida fatta** (`DoneLessonSheetView` in `StudentDoneLessonSheet.tsx`): sezione «La nota di <istruttore>» (`Section` + `LessonNoteText`), sempre allo stesso posto: dopo l'esito e l'eventuale «Da pagare», prima del pagellino. Compare solo se `studentNotesEnabled === true` e la nota non è vuota. L'interruttore si legge dalla cache delle impostazioni (`useQuery` con `enabled: false` sulla chiave `queryKeys.autoscuolaSettings`): nessuna chiamata al tocco. Il backend manda `notes` anche a interruttore spento: il rispetto dell'interruttore è lato app.
- **Tab Guide** (`StudentGuideScreen.tsx`, rifatta il 30/11 pomeriggio): la card «Come stai andando» apre il foglio `guide/level` (solo le voci del pagellino). La riga di una guida fatta mostra l'inizio della nota fra «» (decisione di Tiziano del pomeriggio, supera «nessun segno nella lista»). La pagina `guide/notes` e `StudentMyNotesScreen` sono state TOLTE: dettagli in `student-tabs.md`.
- **Un solo modo di leggere la nota**: `LessonNoteText` (`src/components/studentLesson/LessonSheetParts.tsx`, 16/23, inchiostro pieno, selezionabile) è usato nel foglio della guida fatta (`DoneLessonSheetView`), l'unico posto dove la nota si legge per intero. Chi aggiunge un altro punto in cui la nota compare usa `LessonNoteText`, non un `Text` suo.

## REG-825 (2/12/2026)
La riga dello storico non ha più la matita: si tocca la riga e si apre il foglio «Guida» (stesso `manage-lesson-details`, con presenza e pagamento che scrivono subito, nota e tipo con «Salva»). Vedi [dettaglio-allievo.md](dettaglio-allievo.md).

## Tab «Allievi»: dati dalla cache, niente attese (design system v2, fase 4, 12/12/2026)
- **Dati**: `useStudentsTab` (`src/hooks/queries/useStudentsTab.ts`, chiave `queryKeys.studentsTab(companyId, instructorId)`), React Query nella cache persistita su file (`app/_layout.tsx`). La query fa le stesse chiamate di prima (bootstrap agenda, 500 guide, impostazioni istruttore, pratiche, impostazioni autoscuola, obbligo guide) ma in cache finiscono SOLO i riassunti per allievo: `students` (campi minimi), `info` (guide e obbligo), `steps` (prossima guida, da pagare), `exams`, `remaining`, `weekIds` (chi guida con me questa settimana), `autonomousMode`. Niente guide intere su disco.
- **Quando si aggiorna**: alla riapertura la lista c'è subito dalla cache; si riaggiorna in silenzio a ogni montaggio (`refetchOnMount: 'always'`), al ritorno dell'app in primo piano (`focusManager`) e col trascina-per-aggiornare. La cache si svuota all'uscita dall'account (`queryClient.clear()`).
- **Aspetto (design system v2, 12/12/2026, fase 6; righe, volti della settimana e card SUPERATI dal 17/12, vedi «Tab «Allievi» per tutti i ruoli staff» sotto)**: pattern «Messaggi» di Airbnb per una lista di persone — righe senza card, volto piatto 48 (`Face` v2: foto o iniziali `#222` su grigio), nome 16/400, riga grigia 14/400 («N da pagare» in nero, sempre regolare, da 3 in su; misure Airbnb set 3), filo `#EBEBEB` dal testo, chevron; titolo grande 32, ricerca e «Il mio gruppo» come tondi grigi 40 (`ClayNavBar look="v2"`), «I miei · Tutti» come pill di filtro `FilterPills` (16/12/2026: niente cursore né trascinamento; due `FlatList` sempre montate, una per pill, ognuna col suo scroll; al tocco la nuova entra in dissolvenza 180 ms `FILTER_FADE` sopra la vecchia, che resta piena sotto; le pill sono una copia sola sopra le liste e seguono lo scroll di quella visibile; la barra in alto segue la lista che arriva), card dell'esame come `RowCard` con l'icona 3D. Il campo di ricerca è ancora quello clay.
- **Dettaglio allievo in v2 (12/12/2026, fase 6)**: pattern «Profilo» di Airbnb dentro il `FormSheet` v2. Card protagonista `ProfileHeroCard` (volto `Face`, nome, patente) coi tre numeri obbligo/pagellino/ore al volante (prima tre card con l'icona 3D); esame vicino e Road come `RowCard`; Telefono/Email/Patenti/Disponibilità/Luogo/Impostazioni come righe di dettaglio (`ListSection flush detail`: niente fili, titolo 16/600, descrizione grigia, 44 dalla card al primo titolo, set 4); percorso (REG-458) col `Segmented`; Prossime guide, Pagellino, Da pagare e Storico come sezioni con `LessonHistoryRow` v2 (righe senza fili, data 16/600) e «Mostra tutte (N)» grigio che apre «Tutte le guide» sopra (testata vuota, titolo nel contenuto, cascata); CTA Chiama (tondo grigio) + «Scrivi su WhatsApp» nera. Entrata a cascata unica. Stesse funzioni e tocchi di prima; «Tutte le guide» (`LessonHistorySheet`) è un foglio v2.
- **Prima apertura senza cache**: skeleton v2 con la forma delle righe (cerchio 48 + due barre `Bone`, senza superficie, nello stesso posto). All'arrivo dei dati `useReveal` incrocia skeleton e righe in 200 ms, solo in opacità (le righe moltiplicano la loro opacità per `reveal.progress`). Volti della settimana e card dell'esame entrano con `FadeInView` (200 ms, niente `entering`). Errore senza cache: stato vuoto + toast «Errore nel caricamento».
- **Foto**: i volti passano da `Avatar` → `UserPhotoCircle` → `FadeImage` (expo-image, memoria + disco).

## Tab «Allievi» per tutti i ruoli staff (piano 018 fase 5, 17/12/2026)
Anteprime approvate da Tiziano (`/tmp/hiro-anteprime/titolare/fase5/`). Uguale per titolare, titolare-istruttore e istruttore; l'allievo non ha questa tab.
- **Righe** (pattern Messaggi): volto 48, nome, a destra la prossima guida («ven 18 · 15:00» entro 7 giorni, poi «9 gen · 15:00»), sotto: «Con Marco» quando l'istruttore dell'allievo non è chi guarda (titolare puro: sempre), «Esame il …», «N da pagare» (nero da 3 in su); se non c'è esame né da pagare, le ore («4 h 30 su 6 h di guida», «Nessuna guida fatta», «Nessuna guida ancora», «Obbligo guide completato»). Niente chevron né fili.
- **Una lista sola** (piano 018 fase 5b, Tiziano 17/12/2026): niente sezioni («Guidano (con te) questa settimana» e «Gli altri» tolte: per l'istr.-titolare mostravano allievi «Con Chiara»). Ordine alfabetico, come i contatti. Righe = volto + nome + una riga grigia: niente data/ora della prossima guida a destra (Tiziano 17/12/2026, «non mi piace per niente»; tolta da lista e ricerca, tutti i ruoli).
- **Chi vede chi**: l'istruttore (non titolare) vede solo gli allievi in fase guide (`studentPhase` PRATICA, dal bootstrap dell'agenda → `StudentsTabStudent.phase`): niente patentati, solo teoria o in attesa. Senza fase (cache vecchia) l'allievo resta finché arriva il dato. Titolare e istr.-titolare vedono tutti; il filtro per fase è in attesa della scelta di Tiziano (anteprime in `/tmp/hiro-anteprime/titolare/fase5b/`).
- **«Con …»**: `withOf` di `useStudentsTab` = istruttore assegnato, altrimenti quello della prossima guida, altrimenti dell'ultima; nome proprio dal bootstrap o dalla guida. Anche la card dell'esame aggiunge «· con Marco».
- **Ricerca**: stesse righe, in ordine alfabetico, senza sezioni; «Nessun risultato» solo testo (titolo 18/600 + riga grigia).
- **Stato vuoto**: `EmptyMoment page` con `icons3d-ai/persone` 132, senza CTA. Titolare / titolare-istruttore: «Ancora nessun allievo · Quando iscrivi un allievo alla tua autoscuola, lo trovi qui.»; titolare-istruttore in «I miei» vuoto: «Nessun allievo tuo · Gli allievi della tua autoscuola sono in «Tutti».»; istruttore: «Ancora nessun allievo · Quando l'autoscuola ti assegna un allievo, lo trovi qui.».
- **Testata**: resta `ClayNavBar look="v2"` (stesso aspetto della `TabPage`: titolo grande, tondi grigi 40) perché la ricerca si apre nella barra e le due `FlatList` con le pill non stanno dentro lo `ScrollView` di `TabPage`.
- **Zoom**: no; il dettaglio resta il form sheet `notes/[studentId]` (sopra si aprono altri fogli).

## Key files
- `src/screens/InstructorNotesScreen.tsx` — student list with notes
- `src/hooks/queries/useStudentsTab.ts` — dati della tab (cache persistita, riassunti per allievo)
- `src/screens/StudentNotesDetailScreen.tsx` (19KB) — note detail
- `src/components/StarRating.tsx` — 5-star rating component

## Features
- **Instructor:** student list by cluster, morphing search bar, per-appointment notes, call/WhatsApp links
- **Dettagli guida dallo storico** (2026-07-16): in `StudentNotesDetailScreen` ogni riga guida dello storico è **tappabile** (icona matita) → apre il foglio **`manage-lesson-details`** (Tipo guida + Valutazione + Note) precompilato, `openDetails` seeda **`lessonDetailsStore`** (store DEDICATO del foglio, 2026-08-05: seedare `manageLessonStore` clobberava lo snapshot della `ManageLessonScreen` montata sotto nel flusso home→guida→allievo → crash `menuOptions.length`) con `lesson` + `showRating`/`showEsito`/`isDetailsEditable`/`onSaveDetails`; al salvataggio invia solo i campi cambiati via `updateAppointmentDetails` + `loadData()`. `showRating` = guida effettuata (`checked_in`/`completed`/`no_show`). Lo schermo è raggiungibile da **due stack** (home `student-detail` e notes `[studentId]`): `manage-lesson-details` è ora registrato in ENTRAMBI i `_layout` (`app/(tabs)/notes/manage-lesson-details.tsx` re-esporta quello home) e `openDetails` naviga alla route dello stack corrente via `useSegments()`. L'istruttore può editare solo le proprie guide (guardia BE, messaggio chiaro); l'owner tutte.
- **Student:** nessuna pagina a parte dal 30/11/2026. La nota si legge nel foglio della guida fatta; il livello del pagellino nella card «Come stai andando» e nel foglio `guide/level` (tab Guide).
- Feature-gated: `studentNotesEnabled` delle impostazioni autoscuola (settings query uses `refetchOnMount: 'always'` so the surfaces reflect an owner toggle on app reopen)

## API functions used
`getStudents`, `getAppointments`, `getLatestStudentAppointmentNote`, `updateAppointmentDetails`

## Components used
StarRating, ToastNotice, BlurView (+ reanimated header). No longer uses Screen / Skeleton timeline.

## Connected features
- **Instructor Manage** — notes are part of appointment detail editing
