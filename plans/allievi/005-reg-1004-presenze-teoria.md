# REG-1004 — Presenze alla teoria (mobile)

Web e backend sono in produzione (`reglo` main f615f158, doc `reglo/docs/features/presenze-teoria.md`).
Branch `feat/reg-1004-presenze-teoria` da `origin/master` (680d239e), worktree `reglo-mobile-worktrees/reg-1004`.
Lavoro medio: tutto di fila in una sessione, dopo l'ok al piano.

## Obiettivo
1. Staff: riga «Presenti» nel foglio della lezione teorica → form sheet con ricerca e spunte, PUT dell'elenco intero.
2. Staff: «Lezioni di teoria» nella scheda allievo.
3. Allievo: le lezioni a cui è stato presente.

## Punti
1. API e cache: tipi + `getTheoryAttendance`/`saveTheoryAttendance`/`getStudentTheoryLessons`/`getMyTheoryLessons`; cache per lezione (come la web), prefetch delle teoriche dell'agenda caricata.
2. Riga «Presenti» in `BlockForm` (solo modifica di una teorica).
3. Foglio `home/theory-attendance`.
4. Scheda allievo staff: sezione «Lezioni di teoria · N» + foglio «Mostra tutte».
5. App allievo: Profilo › «Lezioni di teoria» → pagina.
6. Test puri (ordine, sporco), tsc, catture su staging, doc.

## Stato
- Fatto: ricognizione, piano approvato (26/12/2026).
- In corso: punto 1.
- Prossimo passo: tipi e metodi in `regloApi`, poi cache `src/utils/theoryAttendance.ts`.
- Decisioni (Tiziano 26/12/2026):
  - Allievo: riga «Lezioni di teoria» nel Profilo sotto «Le tue guide», pagina spinta.
  - «Presenti» solo in modifica di una teorica, non in creazione.
  - Lezioni dei colleghi per l'istruttore: solo il numero, niente tocco (come il backend).
  - Catture: niente forzatura locale; PUT vere su staging su una lezione degli account di prova, poi elenco rimesso com'era.
  - «Presenti» salva da sé con la PUT (richiesta del brief); il «Salva» della lezione resta per orari e argomento.
- File toccati: nessuno.
