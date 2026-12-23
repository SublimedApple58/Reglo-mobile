# App del titolare completa (piano titolare/001, 23/12/2026)

Nell'app il TITOLARE (anche titolare-istruttore) fa dal telefono quasi tutto quello che fa dalla web app. Piano:
`plans/titolare/001-app-titolare-completa.md`. Branch `feat/app-titolare` (questo repo) + `feat/app-titolare` in
`reglo-worktrees/app-titolare` per le route nuove. Stato: solo commit locali, niente staging né OTA.

Restano sul web: utenti e inviti, Segretaria, Sala quiz, Abbonamento, Documenti, Assistenza, stampa dell'agenda,
modalità autonoma e codice QR dell'istruttore.

## Dove sta (tab Tu, solo titolare)

**Autoscuola**: Istruttori · Ore di guida del team · Cancellazioni tardive (col numero) · Invia comunicato ·
Veicoli · Luoghi guida · Pagellino · Aspetto agenda.
**Regole e avvisi**: Prenotazioni · Limiti · Guide e app allievi · Tipi di guida · Crediti e annullamenti ·
Promemoria e notifiche · Festività e chiusure · Reglo Road (se acceso).
Tab **Allievi**: «+» = «Nuovo allievo». Foglio **Impostazioni** dell'allievo (dalla capsula della scheda): sezione
«Gestione». **Notifiche**: «X ha annullato».

## Fase 1 — Regole e avvisi (impostazioni dell'autoscuola)

- Pagine `PushPage` in `app/(tabs)/more/school-*.tsx` → `src/screens/owner/School*Screen.tsx`; logica comune in
  `src/owner/schoolSettings.ts` (lettura/scrittura di `GET/PATCH /settings`, `errorText`), `SettingsGroup.tsx`,
  `messages.ts` (righe dei messaggi e canali), `WeekdayPicker.tsx`.
- Scrittura come il web: un campo alla volta, al tocco (interruttori e scelte). Il toggle si muove subito, il valore
  vero è quello che rimanda il server; su errore torna indietro con un avviso (eccezione voluta al «niente optimistic
  update»). I fogli con più scelte legate (prenotazione dall'app, messaggio, tipo di guida, chiusura) hanno una bozza
  e un «Salva» che compare solo se cambia qualcosa.
- Interruttori nei fogli = `SheetToggle` (testo 400), non `ToggleRow` (titolo 600, dei filtri).
- «Festività e chiusure» unisce festività nazionali e chiusure (API holidays con periodo dal/al:
  `regloApi.createHoliday`); «Annulla le guide già fissate» spento di default.
- WhatsApp fra i canali di un messaggio solo se il server lo accetta (`whatsappReadyByMessage`).

## Fase 2 — Istruttori e ore del team

- `more/instructors` (`InstructorsScreen`): volto, malattia/ferie in corso o in arrivo, altrimenti telefono; non
  attivi in fondo. «+» → `more/instructor-add` (fase 3).
- `more/instructor` (`InstructorDetailScreen`): Telefono, Email, Disponibilità e Assenze (la schermata dell'Agenda,
  anche nello stack Tu con i suoi fogli: `availability`, `availability-exception`, `publish-day`, `sick-leave`,
  `select-date-range`), Ore di guida, «Segna un'assenza» Malattia/Ferie (il foglio `sick-leave` dell'Agenda).
- `more/team-hours` (`TeamHoursScreen`): periodo, totale, in/fuori orario, una riga per istruttore →
  `InstructorHoursScreen` con `instructorId`/`name`/periodo.
- Dati: `useInstructors`, `regloApi.getInstructorsOverview` (`InstructorsOverview`), `queryKeys.instructors`,
  `instructorsOverview`, `teamHours`.

## Fase 3 — Allievi (route nuove del web)

- «Nuovo allievo» (`notes/student-add`, `StudentAddSheet`): come il web, telefono o email (+ password), patente,
  cambio, fase, istruttore autonomo → `POST /api/autoscuole/company-users`.
- «Aggiungi istruttore» (`more/instructor-add`, `InstructorAddSheet`): nome, email, password («Genera una
  password»); Reglo non manda email → stessa route.
- «Gestione» nel foglio Impostazioni dell'allievo (`OwnerStudentSection` in `StudentSettingsSheet`): crediti (foglio
  `student-credits` col −/+, il − non scende sotto zero), fase, istruttore, telefono (foglio `student-phone`), blocco
  prenotazioni, limite settimanale. `GET/PATCH /api/autoscuole/students/:id/owner`, UN campo per richiesta
  (`useStudentOwner`, `queryKeys.studentOwner`).
- «Cancellazioni tardive» (`more/late-cancellations`, `LateCancellationsScreen`): elenco da `GET /students/bootstrap`
  (`useStudentsBootstrap`, non persistito: è grosso), tocco = scelta nativa Addebita / Non addebitare →
  `POST /api/autoscuole/late-cancellations/:id`.

## Fase 4 — Comunicato e campanella

- «Invia comunicato» (`more/broadcast`, `src/screens/owner/BroadcastSheet.tsx`): destinatari `Segmented` (Tutti,
  Allievi, Istruttori, Titolari), «Arriva a N persone», Titolo (80), Messaggio (300). La CTA compare solo a campi
  pieni; prima di inviare l'avviso nativo «Inviare il comunicato a N persone?». `POST /api/autoscuole/broadcast` =
  `sendBroadcastPush` del web. Il numero viene da `useBroadcastAudience` (stessa route con `dryRun: true`: conta e
  NON invia; i conteggi per ruolo arrivano in una richiesta), precaricato dalla tab Tu: nessuna richiesta al tocco.
- Campanella: il kind `student_cancellation` (le righe della campanella web, solo titolare, solo dal recupero, nessuna
  push). `getNotifications` lo dichiara in `supports`. Riga «Mario Rossi ha annullato», sotto `whenLabel` ·
  istruttore, volto dell'allievo; il tocco apre la scheda dell'allievo (la guida non c'è più). Letto/non letto resta
  del telefono.

## Prove

Le route nuove non sono su staging: si provano col `next dev` del worktree web puntato sul DB di staging e col bundle
dell'app esportato su `http://localhost:<porta>/api` (CLAUDE.md, «Provare route web nuove dall'app senza staging»).
Solo letture: il comunicato si prova fino all'avviso di conferma («Annulla») o col dry-run. Mai provati davvero i
salvataggi (crediti, fase, blocco, utenti, addebiti, comunicato) né il caso titolare-istruttore.
