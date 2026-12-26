# Presenze alle lezioni di teoria (REG-1004)

## Cosa fa
Lo staff segna chi era presente a una lezione teorica scegliendo gli allievi da
un elenco; l'allievo vede le lezioni a cui risulta presente. Niente corsi, niente
«Assente»/«Giustificato», mai obbligatorio, ammesso anche su lezioni future.
Le proposte dal QR del quiz in aula le crea il backend (`source: 'aula_qr'`,
`status: 'proposed'`): l'app le mostra in cima, già spuntate, con la riga
«Dal quiz in aula», e le conferma col «Salva».
Backend e web: `../../reglo/docs/features/presenze-teoria.md` (in prod, main f615f158).

## API (`src/services/regloApi.ts`, tipi in `src/types/regloApi.ts`)
- `getTheoryAttendance(blockId)` → `GET /api/autoscuole/theory-lessons/[blockId]/attendance`
  (`TheoryLessonAttendance`: `lesson`, `rows`, `presentCount`).
- `saveTheoryAttendance(blockId, studentIds)` → `PUT` stessa rotta, body `{ studentIds }`:
  l'elenco INTERO dei presenti (chi manca viene tolto). Titolare su tutte, istruttore sulle sue.
- `getStudentTheoryLessons(studentId)` → `GET /api/autoscuole/students/[id]/theory-attendance` (staff, array).
- `getMyTheoryLessons()` → `GET /api/autoscuole/me/theory-attendance` (allievo, `{ count, lessons }`).

## Dove si vede
1. **Staff, lezione teorica in modifica** (`BlockForm`, rotta `home/theory-lesson`): riga
   «Presenti» sotto «Fine» con «Nessuno» / «N presenti» (+ «· K da confermare» in nero).
   Chevron e tocco solo se `blockSheetStore.canEditAttendance` (titolare/istruttore-titolare
   sempre, istruttore sulle sue). Apre il form sheet `home/theory-attendance`.
2. **Foglio «Presenti»** (`app/(tabs)/home/theory-attendance.tsx`): `FormSheet` con `list`
   (FlatList, righe memo `PickRow` + `Face` + `Checkbox`), ricerca se più di 8 allievi.
   Ordine: proposti, presenti, fase Teoria, altri, patentati, poi nome
   (`buildAttendancePicks` in `src/utils/theoryAttendance.ts`), fissato alla prima
   lettura: al tocco cambia solo la spunta. «Salva (N)» acceso solo se la scelta cambia
   o ci sono proposti (`attendanceNeedsSave`); PUT, cache aggiornata, `useCloseSheet`.
   Allievi da `blockSheetStore.attendanceStudents` (quelli già caricati dall'agenda).
3. **Dettaglio allievo staff** (`StudentNotesDetailScreen`): sezione «Lezioni di teoria · N»
   (prime 3, `TheoryLessonRow` in sola lettura) e «Mostra tutte (N)» → form sheet
   `theory-lessons` (`TheoryLessonsSheet`, registrata negli stack home, notes e road).
4. **Allievo, Profilo**: riga «Lezioni di teoria» → pagina spinta `settings/lezioni-teoria`
   (`MyTheoryLessonsScreen`, `PushPage`, solo il titolo: niente sottotitolo col numero).

## Dati e fluidità
- Query in `src/hooks/queries/useTheoryAttendance.ts`; chiavi `theoryAttendance`,
  `studentTheoryLessons`, `myTheoryLessons` in `queryKeys.ts` (cache persistita).
- L'agenda (`IstruttoreHomeScreen`) prefetcha a interazioni finite le presenze delle
  teoriche dal giorno prima a +9 giorni (max 20): la riga «Presenti» ha già il numero.
- Dopo il salvataggio si invalidano le lezioni degli allievi toccati.
- Il Profilo allievo legge `useMyTheoryLessons` all'apertura: la pagina si apre piena.

## Test
`npm run test:theory` (`tests/theory/attendance.test.ts`): ordine, proposti, presenti
fuori agenda, «Salva», conteggio, riga della lezione.
