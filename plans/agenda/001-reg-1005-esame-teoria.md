# REG-1005 — Esame di teoria ed esame di guida (mobile)

Backend e web: `reglo-worktrees/reg-1005/plans/agenda/003-reg-1005-esame-teoria-pratica.md` (su staging, non in prod).
Branch `feat/reg-1005-esame-teoria` da `origin/master` 680d239e, worktree `reglo-mobile-worktrees/reg-1005`.

## Obiettivo
L'app riconosce `type: "esame_teoria"` come esame (mai come guida), mostra i due esami con le parole di `examLabel`, crea e gestisce l'esame di teoria, registra «Assente», mostra all'allievo prossimi esami, esiti e foglio rosa, gestisce la push `exam_failed`. Senza rompere niente con il backend di prod, che non conosce `kind`, `vehicleId` e «assente».

## Rischi col backend di prod (ricognizione)
- `POST /exam` di prod usa `z.object` (toglie le chiavi sconosciute): `kind: "theory"` verrebbe **ignorato** e nascerebbe un esame **di guida**.
- `exam-outcome` di prod: un valore che non conosce = «togli l'esito». «Assente» **cancellerebbe** l'esito.
- `vehicleId` su prod viene scartato: innocuo.
- Campi nuovi di `/me`, del registro e `data.examKind` sono tutti facoltativi: se mancano, l'app fa come oggi.
- Quindi «Esame di teoria» in creazione e «Assente» compaiono solo se il backend dice di conoscerli (vedi Decisioni).

## Fasi (un solo giro, senza testimone)
1. **Fondamenta**: `src/utils/examKind.ts` gemello del web (`isAnyExam`, `isDrivingExam`, `examLabel`), ogni `'esame'` letterale sostituito con la domanda giusta (crediti, «Da pagare», «Cedi», conteggio settimanale, presenza, Road, penali, liste guide); tipi in `regloApi.ts`; test di guardia sui letterali.
2. **Agenda staff** (titolare, istruttore-titolare, istruttore): blocco viola con il segno della teoria, «Esame teoria» / «Es. teoria», riga «Senza accompagnatore», tocco che apre la gestione esame (niente esaminatori, auto né Road sulla teoria).
3. **Creazione e gestione**: «Nuovo esame» con «Esame di guida / Esame di teoria» (`ClaySegmented`, solo se c'è la fase Teoria e il backend lo sa), accompagnatore facoltativo sulla teoria, auto facoltativa sulla guida; PATCH con `vehicleId`.
4. **Esito**: Idoneo / Respinto / Assente (Assente solo col backend nuovo), testo dell'effetto da `effects` («Passa in Pratica. Foglio rosa fino al …»); niente «Annulla esame» con un esito.
5. **Allievo**: home Teoria e Pratica con `nextTheoryExam` / `nextDrivingExam` (ripiego su `theoryExamAt` / agenda se mancano), esiti nello storico, riga «Foglio rosa · Fino al …».
6. **Notifiche**: `data.examKind` nei testi di `exam_scheduled` / spostato / annullato; kind nuovo `exam_failed` (overlay + riga inbox + `supports`), tocco che apre il dettaglio dell'esame.
7. **Chiusura**: tsc, test, catture su staging di tutti i ruoli, docs (`features/`, INDEX, impact-map), merge di `origin/master` (REG-1004), commit. Niente OTA senza il via.

## Minimo indispensabile per un'OTA sicura
Fasi 1, 2 (almeno: il blocco teoria non si apre come una guida) e 6 (`exam_failed`). Le Fasi 3-5 possono uscire con la stessa OTA o con una seconda, dopo il web in prod.

## Stato
**Fatto**: Fase 1 (examKind.ts, letterali sostituiti, crediti/«Da pagare»/«Cedi»/conteggi esclusi anche per `esame_teoria`), Fase 2 (agenda: etichette, segno `book` sulla teoria, chiave d'esame separata teoria/guida, esami senza accompagnatore nel giorno della scuola; foglio esame: «Assente», effetti dell'esito, Auto, niente esaminatori/Road/co-istruttori sulla teoria), Fase 6 (notifiche: `exam_failed` in overlay e posta con id `exam_failed_<id>`, `supports=…,exam_failed`, `examKind` nei titoli). Fase 3 avviata: «Nuovo esame» con Segmented guida/teoria, accompagnatore facoltativo, Auto facoltativa. Test `tests/agenda/examKind.test.ts` (con guardia sui confronti a mano), tsc pulito.
**In corso**: niente. Fasi 1–6 fatte, Fase 7 fatta tranne le catture dell'allievo e il merge di REG-1004 (non ancora su master). Catture staff su staging (titolare, dati d'esame finti in sola lettura) in /tmp/hiro-anteprime/reg-1005/; a schermo corrette celle strette, riga senza accompagnatore e spaziatura del selettore.
**Prossimo passo**: quando REG-1004 è su master: `git fetch && git merge origin/master` nel ramo, conflitti, tsc e test; catture dell'allievo (dettaglio esame di teoria, posta) se Hiro le vuole (serve il login di un allievo di staging); poi OTA unica solo col via.
**Decisioni**: il backend nuovo si riconosce da `data.examKinds` di GET settings (contiene `"theory"`), solo dalla GET: le PATCH non lo restituiscono, per questo le scritture in cache delle impostazioni fondono col valore di prima. Senza: niente teoria in creazione, niente «Assente», niente `vehicleId`. OTA UNICA con tutto. Testi delle push = backend (in posta il titolo di `exam_failed` copia quello della push). Tocco su notifica d'esame = dettaglio dall'appuntamento in cache, sennò Home.
**File toccati**: `src/utils/examKind.ts`, `examOutcome.ts`, `examVehicle.ts`, `examNotification.ts`, `lessonPayments.ts`, `weeklyAgenda.ts`, `agendaLook.ts`, `WeeklyAgendaView`, `schoolDay/*`, `exam-manage`, `exam-detail`, `CreateExamScreen`, `IstruttoreHomeScreen`, `AllievoHomeScreen`, `PracticeHome`, `StudentNotesDetailScreen`, `NotificationOverlay`, `NotificationInboxScreen`, `types/*`, `services/regloApi.ts`, `AppearanceSettingsScreen`, altri con `isAnyExam`.
