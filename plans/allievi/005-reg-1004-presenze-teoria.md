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
- Fatto (26/12/2026): tutti i punti, commit df34ff8e; tsc pulito, `npm run test:theory` 6/6.
  Verifica sul simulatore (bundle di produzione su staging, release bundle swap, niente Metro):
  titolare (PUT vera con 3 presenti, riga «3 presenti», riapertura coi presenti in cima),
  scheda allievo staff (titolare e istruttore Chiara: «Lezioni di teoria · 1»), allievo
  (Profilo › «Lezioni di teoria»: «1 lezione»), istruttore-titolare Andrea (riga col chevron,
  ha tolto le spunte e salvato: lezione di nuovo a 0 righe, verificato in SQL).
  Video di push/ritorno della pagina allievo e di apertura del foglio «Presenti»: nessun fermo.
  Simulatore rimesso com'era (app originale + dati) e spento. Catture in /tmp/hiro-anteprime/reg-1004/.
- Ritocco (26/12/2026): via il sottotitolo «N lezioni» dalla pagina allievo; l'ordine del foglio
  «Presenti» (proposti e presenti in cima, fissato all'apertura) c'era già. Catture 02 e 06 rifatte,
  staging di nuovo a 0 righe, simulatore rimesso com'era.
- CHIUSO, in produzione (26/12/2026): design approvato da Tiziano; master `c412f4c1` (fast-forward, push);
  OTA runtime 2.5.1 canale production: iOS gruppo `eb5ce271-b85d-4623-8555-488a7744129b`,
  Android gruppo `642e056a-a227-42bd-baaf-19a2863fdd63`. Bundle con l'API di prod, niente staging.
  Worktree, branch, anteprime e backup del simulatore rimossi.
- In corso: niente.
- Prossimo passo: nessuno.
- Note: istruttore puro non apre le teoriche dei colleghi dall'agenda (vede solo la sua), quindi
  la riga in sola lettura non è raggiungibile da lui; stato «Dal quiz in aula» coperto solo dai test.
- Decisioni (Tiziano 26/12/2026):
  - Allievo: riga «Lezioni di teoria» nel Profilo sotto «Le tue guide», pagina spinta.
  - «Presenti» solo in modifica di una teorica, non in creazione.
  - Lezioni dei colleghi per l'istruttore: solo il numero, niente tocco (come il backend).
  - Catture: niente forzatura locale; PUT vere su staging su una lezione degli account di prova, poi elenco rimesso com'era.
  - «Presenti» salva da sé con la PUT (richiesta del brief); il «Salva» della lezione resta per orari e argomento.
- File toccati: `src/types/regloApi.ts`, `src/services/regloApi.ts`, `src/hooks/queries/{queryKeys,useTheoryAttendance}.ts`,
  `src/utils/theoryAttendance.ts`, `src/stores/blockSheetStore.ts`, `src/screens/IstruttoreHomeScreen.tsx`,
  `src/components/booking/BlockForm.tsx`, `app/(tabs)/home/theory-attendance.tsx`, `src/components/student/TheoryLessonRow.tsx`,
  `src/screens/StudentNotesDetailScreen.tsx`, `src/screens/TheoryLessonsSheet.tsx`, rotte `theory-lessons` (home, notes, road)
  e `settings/lezioni-teoria`, `src/screens/SettingsScreen.tsx`, `src/profile/MyTheoryLessonsScreen.tsx`,
  `tests/theory/attendance.test.ts`, `package.json`, doc `presenze-teoria.md`, `INDEX.md`, `impact-map.md`.
