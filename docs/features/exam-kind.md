# Esame di teoria ed esame di guida (REG-1005, 26/12/2026)

Due tipi d'appuntamento d'esame: `esame` (guida, come prima) ed `esame_teoria` (nuovo). Piano: `plans/agenda/001-reg-1005-esame-teoria.md`. Backend: `reglo` `docs/features/exam-kind.md` e piano 003 (sezione «API che cambiano").

## Regola unica
- Ogni confronto col tipo passa da `src/utils/examKind.ts` (`isAnyExam`, `isDrivingExam`, `isTheoryExam`, `examKindOf`, `examLabel`, `examLabelForType`). Mai `type === 'esame'` a mano: lo vieta il test `tests/agenda/examKind.test.ts` (dimenticare la teoria la faceva diventare una guida: crediti, «Da pagare», «Cedi», conteggio settimanale).
- Testi: `full` «Esame di teoria» / «Esame di guida», `cell` «Esame teoria» / «Esame guida», `short` «Es. teoria» / «Es. guida».
- Agenda: stesso viola dell'esame; la teoria porta sempre il segno `book` (`examSign` in `agendaLook.ts`), la guida solo nelle celle strette (`school`). Chiave del blocco `examSlotKey`: teoria e guida allo stesso orario restano due esami.
- Giorno della scuola: gli esami senza accompagnatore (solo teoria) stanno in alto come riga di nota (`unaccompaniedExams`), il tocco apre il foglio dell'esame.

## Backend nuovo o di prima
`backendKnowsTheoryExam(settings)` / `useBackendKnowsTheoryExam()`: vero solo se `data.examKinds` di **GET** `/api/autoscuole/settings` contiene `"theory"` (la PATCH non lo restituisce: chi scrive in cache le impostazioni dopo una PATCH fonde col valore di prima, vedi `AppearanceSettingsScreen`). Senza:
- niente scelta guida/teoria in «Nuovo esame» (il backend di prima scarta `kind` e farebbe un esame di guida);
- niente «Assente» (il backend di prima lo leggerebbe come «togli l'esito»);
- niente `vehicleId`.

## Dove
- `CreateExamScreen`: `Segmented` «Esame di guida · Esame di teoria» (solo col backend nuovo e con allievi in Teoria). Teoria: allievi in fase Teoria, «Accompagnatore» facoltativo (default l'istruttore della colonna o chi crea; «Nessuno»), niente esaminatori. Guida: «Auto» facoltativa (`openExamVehiclePicker`).
- `home/exam-manage`: titolo per tipo, «Assente», effetti dell'esito (`examEffectLine`: «Passa in Pratica. Foglio rosa fino al …»), Auto, niente Road Exam/esaminatori/co-istruttori sulla teoria; con un esito niente «Annulla esame» né «Rimuovi».
- `home/exam-detail` (allievo): titolo per tipo, accompagnatore solo se c'è (teoria), riga «Esito», «Foglio rosa · Fino al …» sulla guida.
- `useStudentPhase`: `nextTheoryExam`, `nextDrivingExam`, `examResults`, `pinkSheetExpiresAt` da `/me`; `theoryExamAt`/`drivingExamAt` preferiscono la data dell'esame in agenda.
- Notifiche: `exam_failed` (vedi [notifications.md](notifications.md)); `examKind` nei dati di `exam_scheduled`, `appointment_rescheduled`, `appointment_cancelled` per dire quale esame.

## Celle strette (verificato a schermo il 26/12)
Sotto i 72 pt di larghezza (settimana a 6–7 colonne) neanche «Es. guida» entra: la guida resta «Esame» come prima, la teoria mostra solo il segno del libro (il viola dice esame, il libro dice teoria). La riga degli esami senza accompagnatore nel giorno della scuola è corta e sempre intera: «Esame teoria · 11:00 · 1 allievo» (che manchi l'accompagnatore lo dice già il fatto che non sta in nessuna colonna).

## Un dato in un posto solo (26/12, Hiro)
Nel foglio dell'esame, guida e teoria uguali: sotto il titolo solo il giorno e lo stato («Finito · 2 esiti da registrare», l'unico punto che conta gli esiti); niente riquadro a due metà; righe Allievi (solo i volti, senza numero), Accompagnatore, Esaminatore (guida), Orario, Auto e Altri accompagnatori (guida), Nota, Annulla esame.
Nella posta le notizie d'esame senza volto (`exam_scheduled`, `exam_failed`, `theory_exam_countdown`, spostato/annullato con `isExam`) hanno l'icona dell'esame (`assets/vita/esame.png`, tondo grigio 48 come il volto).
