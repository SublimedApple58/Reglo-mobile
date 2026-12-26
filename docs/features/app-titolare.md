# App del titolare completa (piano titolare/001, 23/12/2026)

Nell'app il TITOLARE (anche titolare-istruttore) fa dal telefono quasi tutto quello che fa dalla web app. Piano:
`plans/titolare/001-app-titolare-completa.md`. Branch `feat/app-titolare` (questo repo) + `feat/app-titolare` in
`reglo-worktrees/app-titolare` per le route nuove. Stato: solo commit locali, niente staging né OTA.

Restano sul web: impostazioni della Segretaria, pagamenti e fatture, Sala quiz (tranne postazioni e collegamento,
vedi sotto), Documenti, Assistenza, stampa dell'agenda, modalità autonoma e codice QR dell'istruttore.

## Dove sta (solo titolare)

Tiziano 23/12/2026 (secondo e terzo giro, «come Airbnb»): la tab **Tu** di tutti i ruoli è UNA lista di voci senza
titoli di sezione né sottotitoli, con le righe STANDARD (`ListSection` + `ListRow`: icona a linea, nome, chevron
grigio, filo fra una voce e l'altra; mai righe di altro stile), poi un blocco a parte con Esci ed Elimina account.
Titolare: Impostazioni dell'account, Notifiche, Modalità manutenzione, Informazioni. Istruttore: Il tuo profilo (i
Contatti), Disponibilità, Veicoli (se attivi), Luoghi guida, Pagellino, Aspetto agenda, Notifiche, Informazioni.
Allievo (tab Profilo): le sezioni coi dati (iscrizione, codice quiz, contatti) restano; le voci sotto sono la stessa
lista, poi il blocco Esci / Elimina. Card dell'allievo: in pratica guide fatte e tempo al volante (aprono le Guide);
prima della pratica i numeri dei quiz da `useQuizStats` (stessa cache della Home Teoria): quiz fatti, % di risposte
giuste (dai capitoli), esami superati solo se ne ha fatto uno; a zero quiz niente numeri; il tocco apre la tab Quiz.
Card in cima (`ProfileHeroCard`) come la card host di Airbnb: a destra 3 numeri
con una parola sotto, mai contatti (stanno in «Il tuo profilo»). Istruttore (anche titolare-istruttore): ore e guide
del mese (aprono «Ore di guida») + allievi seguiti (assegnati a lui). Titolare che non guida: allievi, in pratica,
istruttori attivi. Solo cache persistite già usate (`useStudentsTab`, `useInstructorsList`, ore del mese): numero in
arrivo = osso; un dato in errore toglie il suo numero (mai ossi per sempre). «Mesi su Reglo» non c'è: nessuna risposta
porta la data d'iscrizione (servirebbe un campo nuovo).

`more/account-settings` (`AccountSettingsScreen`) è una lista piatta con le righe standard: una voce per gruppo del
web, che apre `more/settings-group?g=…` (`AccountSettingsGroupScreen`) con le voci di quel gruppo. Gruppi, nomi e
ordine come le Impostazioni dell'account del web (`CONFIG_PANE_GROUPS`/`PANE_GROUP_TITLES` di
`reglo/components/pages/Autoscuole/AutoscuoleResourcesPage.tsx`); un gruppo vuoto non compare:

- **Autoscuola**: Il tuo profilo (`more/profile`: i Contatti, `ContactsSection`) · Informazioni aziendali (web) ·
  Sede e luoghi (`locations`).
- **Guide e allievi**: Prenotazioni e allievi (`more/school-students` → Prenotazioni · Limiti · Guide e app allievi ·
  Crediti e annullamenti · Festività e chiusure) · Policy tipi guida (`school-lesson-types`) · Pagellino · Reglo Road
  (se acceso) · Promemoria e notifiche (`more/school-reminders`, righe in `src/owner/messages.ts`; promemoria agli
  allievi: Prima della guida · La mattina · Il giorno prima · Due giorni prima, quest'ultima dal REG-1003, spenta
  di default, ore 19:00, `studentReminderTwoDaysBefore*`).
- **Staff e veicoli**: Istruttori (in cima alla pagina: Utenti · Ore di guida del team) · Veicoli (se attivi) · Aspetto.
- **Servizi**: Segretaria (solo se abilitata; il gruppo sparisce se vuoto).
- **Piano**: Abbonamento · Contratto e fattura (web).

Voci «web» = `openWebSettings(pane)` di `src/owner/webSettings.ts` (apre la voce nel browser). **Sala quiz** (in
Guide e allievi, solo se `GET /api/autoscuole/sala-quiz` dice `available`): `more/sala-quiz` (`SalaQuizScreen`)
mostra SOLO le postazioni collegate (righe standard, icona `monitor`, nome e «Usata oggi · N quiz in 7 giorni»;
nessuna spiegazione in pagina) e la CTA nera «Collega una postazione» nella barra fissa in fondo (`PushPage footer`) apre il foglio `more/sala-quiz-pair` (`SalaQuizPairSheet`): il codice a 6
cifre è il protagonista (48/600, centrato, «Scade tra 14:52» sotto), in fondo una riga di dettaglio discreta «Sul PC
della sala · Apri <dominio>/sala-quiz e scrivi il codice». Crea il codice (`POST /api/autoscuole/sala-quiz/pairing-code`,
15 minuti), rilegge le postazioni ogni 5 s e si chiude quando il PC si collega. Le due route
sono nel worktree web `app-titolare` (non su staging); scollega e schede restano sul web. Aprire il foglio SCRIVE un
codice nel DB: nelle prove non si apre. Fuori dalle impostazioni del web: Utenti e Ore di guida del
team in cima a Istruttori; Cancellazioni tardive (col numero) e Invia comunicato nel menu «…» della tab **Allievi**
(rotte `notes/late-cancellations`, `notes/broadcast`).
**Agenda** (titolare e titolare-istruttore): card «N guide annullate da sostituire» e nota del giorno.
Tab **Allievi**: «…» (vedi sopra) e «+» = «Nuovo allievo». Foglio **Impostazioni** dell'allievo (dalla capsula della
scheda): sezione «Gestione». **Notifiche**: «X ha annullato».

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

## Fase 6 — Rifinitura

Titoli dei fogli nella testata di `FormSheet` (prop `title`), niente righe di servizio; scheda istruttore con
`ProfileHeroCard` (volto, assenza, guide in settimana e ore del mese; il tocco sui numeri apre le ore).

## Fase 7 — Agenda, Utenti, Abbonamento, Segretaria

- **Guide annullate da sostituire** (`IstruttoreHomeScreen`, `useOwnerAgendaExtras`, `src/owner/cancelledLessons.ts`
  = porting di `cancelled-lesson-blocks.ts` del web, solo blocchi futuri): `GrowIn` + `RowCard` sopra l'agenda; il
  foglio `home/cancelled-lessons` elenca i posti liberi per giorno; il tocco apre il foglio d'azione nativo
  «Assegna sostituto» (apre la creazione guida su quell'orario e istruttore) / «Togli dall'agenda» (rosso,
  `POST /appointments/dismiss-cancelled`). Dati: `agenda-bootstrap` da oggi a +28 giorni con `officeNotes=1`.
- **Nota del giorno**: voce del menu della data («Nota del giorno» / «Modifica la nota del giorno»), riga sotto la
  striscia del giorno, foglio `home/day-note` (60 caratteri, `PUT /day-notes`, vuota = la toglie).
- **Utenti** (`more/staff`, `StaffScreen`): Titolari, Istruttori, Inviti in attesa (gli allievi hanno la loro tab).
  Tocco su una persona → foglio d'azione nativo coi due ruoli che non ha e «Rimuovi dall'autoscuola» (rosso, poi
  l'avviso che dice cosa succede); su un invito «Ritira l'invito»; la propria riga non si tocca. «+» = foglio
  `more/staff-invite` (ruolo Istruttore / Titolare / Entrambi + email, CTA solo con un'email valida; Reglo manda
  l'email). Route: `GET /company-users`, `PATCH|DELETE /company-users/:id`, `POST /company-users/invites`,
  `DELETE /company-users/invites/:id`. Niente optimistic update: dopo la risposta si rilegge la lista (e istruttori,
  Agenda).
- **Abbonamento** (`more/subscription`, `SubscriptionScreen`): sola lettura di `GET /plan` (= `getCompanyPlan`):
  rinnovo, fatturazione, posti istruttore, Segretaria, totale, licenze formazione; «Pagamenti e fatture · Sul web»
  apre l'Area personale (`WEB_BASE_URL` di `apiClient.ts`, stesso ambiente dell'API).
- **Segretaria** (`more/voice`, `VoiceScreen`): route web esistenti `GET /voice/overview` e `GET /voice/calls`. Se la
  linea risponde, «Da richiamare» (tocco → «Chiama <numero>») e le ultime 10 chiamate col riassunto. Le impostazioni
  (orari, saluto, trasferimento, prenotazioni al telefono) hanno controlli a catena sulla linea e restano sul web:
  l'ultima riga apre la pagina Segretaria. La riga in Tu c'è solo con `featureEnabled`.

## Prove

Le route nuove non sono su staging: si provano col `next dev` del worktree web puntato sul DB di staging e col bundle
dell'app esportato su `http://localhost:<porta>/api` (CLAUDE.md, «Provare route web nuove dall'app senza staging»).
Solo letture: il comunicato si prova fino all'avviso di conferma («Annulla») o col dry-run. Mai provati davvero i
salvataggi (crediti, fase, blocco, utenti, addebiti, comunicato, nota del giorno, togli dall'agenda, inviti, ruoli,
rimozioni) né il caso titolare-istruttore. Su staging «Autoscuola Reglo» non ha guide annullate, note, piano né
Segretaria: le catture di annullate/nota e Segretaria sono fatte con letture finte (FORZATURA LOCALE, tolta).
