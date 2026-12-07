# REG-839 — Ore di guida accanto al numero di guide

**Fatto (7/12/2026, branch `feat/reg-839-ore-guida`, commit 4d6f7b1, solo mobile):** dove si dice quante guide ora ci sono anche le ore, «4 guide · 5 h». Formato unico `formatDrivingTime` / `withDrivingTime` in `src/utils/date.ts` («45 min», «5 h», «1 h 30», «2 h 05»), gemello di `formatLessonDuration` del web. Test `tests/flow/driving-time.test.ts` (9 verdi), typecheck pulito. Anteprime in `/tmp/hiro-anteprime/reg-839/` con dati finti locali (staging senza guide vicine a oggi).

## Piano approvato

- **Web / backend: saltato.** `getAutoscuolaOverview` lo leggono solo la vecchia `AutoscuoleDashboardPage` (non montata) e `/api/autoscuole/overview`, che l'app dichiara ma non chiama. Decisione di Tiziano: niente codice morto; le ore si calcolano nell'app, che ha già `startsAt`/`endsAt`.
- **«Oggi» del titolare**: protagonista «Oggi 9 guide · 10 h 15, 9 già fatte» (`buildSchoolNow.totalMinutes`); foglio istruttore «2 guide · 2 h 30» (`InstructorToday.lessonMinutes`).
- **Card «Oggi» dell'istruttore** (`AgendaTodayCard`): «Oggi 3 guide · 2 h 45», «Le tue guide: 3 · 2 h 45». La riga sotto resta com'è.
- **Allievo**: frase della settimana (`weekMood`) «Questa settimana guidi 3 volte · 4 h 30. Bel ritmo!» (con « · », scelta di Tiziano; con una guida sola niente ore); «Guide fatte» in `StudentGuideScreen` usa l'helper unico (prima `hoursWords`: «9 h 5» → «9 h 05»).
- Regole: niente pillole né etichette nuove, il dato sta nella riga esistente con la stessa gerarchia; esami e annullate esclusi come nel conteggio, gruppo una volta.

## Rimasto fuori

- KPI backoffice e investitori (per ticket).
- Le righe delle guide fatte dell'allievo dicono la durata con l'altro formato («1 ora e 30», `formatDrivingMinutes`): non toccate, da decidere se allineare.
