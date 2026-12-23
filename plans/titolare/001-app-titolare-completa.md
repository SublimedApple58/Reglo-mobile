# App titolare completa (notte 23/12/2026)

Obiettivo: nell'app mobile il TITOLARE (e titolare-istruttore) fa tutto, o quasi, quello che fa dalla web
app. Priorità: fluidità > esperienza > design Airbnb (design system v2). Brief: `/tmp/hiro-anteprime/titolare/brief.md`.
Branch `feat/app-titolare` (mobile, worktree `reglo-mobile-worktrees/titolare`); API nuove, se servono, in
`reglo-worktrees/app-titolare` (branch `feat/app-titolare` da `origin/staging`). Solo commit locali.

## Ricognizione: cosa c'è e cosa manca

| Area web | App oggi | Gap | API |
|---|---|---|---|
| Agenda (crea, sposta, annulla, esami, gruppi, blocchi, malattia, fuori orario) | quasi tutto (REG-794) | stampa, note del giorno, guide annullate da sostituire | in gran parte esistenti |
| Impostazioni › Prenotazioni e allievi (Generali, Limiti, Guide, App allievi) | solo «Settimane prenotabili» | TUTTO il resto | `PATCH /settings` (esiste) |
| Impostazioni › Crediti e annullamenti | niente | tutto | `PATCH /settings` |
| Impostazioni › Festività | solo puntini in agenda | festività nazionali on/off, giorni di chiusura | `holidays` + `PATCH /settings` |
| Impostazioni › Promemoria e notifiche | solo minuti prima della guida | promemoria mattina/giorno prima, avvisi e canali, posti liberi | `PATCH /settings` |
| Impostazioni › Tipi di guida (policy) | niente | tutto | `PATCH /settings` |
| Impostazioni › Road, Aspetto, Pagellino, Veicoli, Luoghi | Aspetto/Pagellino/Veicoli/Luoghi sì | Road (giro, partenze anticipate) | `PATCH /settings` |
| Istruttori (elenco, aggiungi, disponibilità, malattia, ferie) | disponibilità «per conto di» e malattia dal menu dell'agenda | elenco istruttori, aggiungi, scheda istruttore | `GET/POST /instructors`, `PATCH /instructors/:id` (esistono) |
| Ore guida del team | niente (solo le proprie) | pagina ore per istruttore e periodo | `GET /instructor-hours` (esiste) |
| Allievi: nuovo allievo, crediti, fase, telefono, istruttore assegnato, blocco prenotazioni, cancellazioni tardive | scheda in lettura + esame/luoghi/gruppi | tutto | **solo server action** → route nuove |
| Comunicato (push a tutti) | niente | foglio «Invia comunicato» | **solo server action** → route nuova |
| Notifiche titolare (cancellazioni) | campanella generica | controllare | `owner-notifications` (esiste) |
| Utenti/inviti, Segretaria, Sala quiz, Abbonamento, Documenti, Assistenza | niente | restano sul web stanotte | solo server action |

## Fasi

1. **Impostazioni dell'autoscuola** — hub «Autoscuola» in Tu con: Prenotazioni (Generali, Limiti, Guide,
   App allievi), Crediti e annullamenti, Festività, Promemoria e notifiche, Tipi di guida, Road. Solo mobile.
2. **Istruttori e ore guida** — elenco istruttori, aggiungi istruttore, scheda istruttore (contatti,
   disponibilità, assenze, malattia/ferie), pagina «Ore guida» del team per periodo. Solo mobile.
3. **Allievi per il titolare** — route nuove nel repo web (wrapper delle server action) + in app: nuovo
   allievo, crediti, fase, telefono, istruttore assegnato, blocco prenotazioni, cancellazioni tardive.
4. **Comunicato e notifiche titolare** — route per il comunicato + foglio in app; campanella cancellazioni.
5. **Documentazione, catture e riepilogo** — docs feature + INDEX/impact-map, catture HIRO_SHOT, riepilogo.
6. **Rifinitura** (giro di Hiro sulle catture, 23/12) — fogli nuovi col titolo centrato in testata e senza righe di
   servizio; scheda istruttore = card protagonista alla Airbnb (foto grande, nome, dati veri); Istruttori con header
   nativo a titolo grande e «+» tondo; ripasso di tutte le catture (sottotitoli, CTA doppie, misure).
7. **Gap che restano** (in ordine, quello che si riesce) — a) Agenda: guide annullate da sostituire e note del
   giorno; b) Utenti e inviti (elenco, invito, ruolo; distruttive con conferma); c) Abbonamento in lettura; d)
   Segretaria (stato e impostazioni principali). Route nuove solo nel worktree web.

## Stato

- **Fatto**: ricognizione, piano. **Fase 1** (commit 652b3628 + ef7347fb): sezione «Regole e avvisi» nella
  tab Tu del titolare con 8 pagine (Prenotazioni, Limiti, Guide e app allievi, Tipi di guida, Crediti e
  annullamenti, Promemoria e notifiche, Festività e chiusure, Reglo Road se acceso) e 5 fogli (prenotazione
  dall'app, apertura prenotazioni, chiusura dell'autoscuola, messaggio, tipo di guida). Verificata sul
  simulatore col bundle di produzione su staging (titolare@, nessun salvataggio fatto: solo letture e bozze).
  **Fase 2** (commit «fase 2 piano titolare/001»): in «Autoscuola» le righe «Istruttori» e «Ore di guida del team».
  Istruttori = elenco con volto, sotto malattia/ferie in corso o in arrivo (se no il telefono), non attivi in fondo
  → scheda istruttore (push): Telefono (chiama), Email, Disponibilità e Assenze (la schermata «Disponibilità di …»
  dell'Agenda, ora anche nello stack «Tu» con i suoi fogli), Ore di guida, «Segna un'assenza» Malattia/Ferie (il
  foglio `sick-leave` dell'Agenda). Ore del team: periodo, totale, in/fuori orario, una riga per istruttore → «Ore di
  guida» di quell'istruttore (la pagina esistente accetta ora `instructorId`/`name`/periodo). Rifatta la cattura di
  «Prenotazioni» (senza titolo doppio). Verificato sul simulatore (bundle di produzione, staging, sola lettura).
  **Fase 3**: web (worktree `reglo-worktrees/app-titolare`, commit locale 8fdbe7ba): `GET/PATCH
  /api/autoscuole/students/:id/owner`, `POST /api/autoscuole/company-users`, `POST
  /api/autoscuole/late-cancellations/:id`; `createCompanyUser` riconosce anche il token dell'app. App: «+» in
  Istruttori → foglio «Aggiungi istruttore»; «+» nella tab Allievi (solo titolare) → foglio «Nuovo allievo» (come il
  web: telefono o email, patente, cambio, fase, istruttore autonomo); nel foglio «Impostazioni» dell'allievo la
  sezione «Gestione» (crediti → foglio −/+, fase, istruttore, telefono → foglio, blocco prenotazioni, limite
  settimanale); in Tu › Autoscuola «Cancellazioni tardive» col numero → pagina, tocco = scelta nativa
  Addebita/Non addebitare (Trattieni/Restituisci il credito). Verificato sul simulatore col dev server del worktree
  (porta 3639, DB di staging in sola lettura: nessuna scrittura fatta).
  **Fase 4**: web (commit locale ac042fbd): `POST /api/autoscuole/broadcast` (= `sendBroadcastPush`, con `dryRun`
  che conta e NON invia, più i conteggi per ruolo); nel recupero `GET /notifications` il kind `student_cancellation`
  per il titolare (righe della campanella web, solo con `supports`). App: riga «Invia comunicato» in Tu › Autoscuola
  → foglio (destinatari `Segmented` Tutti/Allievi/Istruttori/Titolari, «Arriva a N persone» dal dry-run precaricato
  dalla tab Tu, titolo 80, messaggio 300, CTA solo a campi pieni, avviso nativo «Inviare il comunicato a N
  persone?»); inbox: «X ha annullato» + data · istruttore, volto dell'allievo, tocco → scheda allievo. Provato col
  dev server 3639 (DB staging): solo dry-run, alla conferma toccato «Annulla», nessun invio (log del server: una
  sola POST, il dry-run). Su staging non ci sono righe `student_cancellation`: la campanella vuota è corretta, la
  riga nuova non è stata vista a schermo.
  **Fase 5**: docs mobile `docs/features/app-titolare.md` (fasi 1–4) + riga in `INDEX.md`, sezione «App del
  titolare» in `impact-map.md`, kind `student_cancellation` in `features/notifications.md`. Catture finali (20, tutte
  senza barra di stato né scritte di prova) in `/tmp/hiro-anteprime/titolare/fase{1..4}-*.png`, copia in
  `~/Developer/reglo/.hiro-backup/titolare-001/`. CLAUDE.md (due note sulle prove: tab Tu del titolare, route web
  nuove senza staging) committato a parte. Dev server 3639 spento, app del simulatore rifatta su staging, simulatore
  spento (Metro non era acceso).
  **Fase 6** (rifinitura): i 10 fogli nuovi hanno il titolo nella testata centrata di `FormSheet` (prop `title`),
  tolte le righe di servizio (comunicato, prenotazione dall'app, apertura, chiusura, telefono; restano solo righe
  che sono dati: «Ne ha X», quando parte un messaggio, e in «Aggiungi istruttore» la nota sulle credenziali,
  spostata sotto la password). Scheda istruttore: titolo «Istruttore» + `ProfileHeroCard` (foto grande, nome,
  assenza in corso o prossima, «N guide in settimana», «N h guidate a <mese>», tocco sui numeri → Ore di guida);
  sotto Contatti, Lavoro, Segna un'assenza. Istruttori: già `PushPage` (titolo grande che collassa) con «+» tondo
  in alto a destra, lasciata così. Ripasso: via le righe «Tocca una guida per decidere…» (Cancellazioni tardive) e
  «Con «+» chiudi…» (chiusure); «Chiudi questi giorni» compare solo a data scelta (prima era un nero spento).
  Catture rifatte: fase2-istruttori, fase2-scheda-istruttore, fase3-aggiungi-istruttore, fase4-comunicato.
  **Fase 7** (gap rimasti; mobile 3cf74715, 3fb92331, e6a7da8e, 68982c4e; web 40a85a18, 46441be4, 1babe953,
  30d4f273): a) Agenda: card «N guide annullate da sostituire» → foglio coi posti liberi → «Assegna sostituto» /
  «Togli dall'agenda» (route nuova `dismiss-cancelled`); nota del giorno dal menu della data, riga sotto la
  striscia. b) «Utenti» in Tu: titolari, istruttori, inviti; foglio d'azione nativo (cambio ruolo, «Rimuovi
  dall'autoscuola» con avviso, «Ritira l'invito»); «+» = «Invita un collaboratore» (ruolo + email); 4 route
  nuove. c) «Abbonamento» in sola lettura (route `plan`), pagamenti e fatture sul web. d) «Segretaria» (route già
  esistenti): linea, da richiamare (tocco → «Chiama»), ultime chiamate; impostazioni sul web (controlli a catena
  sulla linea). Catture: fase7-*. Su staging niente annullate, note, piano né Segretaria: catture di 7a e 7d
  con letture finte (FORZATURA LOCALE, tolta e verificata). Abbonamento catturato com'è («Nessun piano assegnato»).
  Ritocchi dopo le catture (622d9b6b): 24 di respiro fra titolo grande e prima sezione con titolo, come regola in
  `ListSection`/`SettingsGroup`/skeleton (Abbonamento, Segretaria, Promemoria, Reglo Road, Festività, Utenti);
  Abbonamento con icona documento e link a `/it/user/autoscuole?tab=settings&pane=abbonamento`. Il login web perde la
  query nel `callbackUrl` (`middleware.ts`): da sloggati si arriva alle Impostazioni, non al pannello. Non toccato.
  Riordino «come Airbnb» (23/12, feedback di Tiziano): tab Tu del titolare = card + una riga «Impostazioni
  dell'account» → pagina coi gruppi del web (dettagli in `docs/features/app-titolare.md`); Utenti e Ore del team in
  Istruttori, Cancellazioni tardive e comunicato nel «…» degli Allievi. Catture `impostazioni-*.png`.
  Secondo giro (23/12, Tiziano): tab Tu di tutti i ruoli = una lista compatta senza titoli né sottotitoli, filo
  prima di Esci; Impostazioni dell'account = lista piatta, un gruppo per voce → pagina del gruppo; Sala quiz
  (postazioni + collega) con 2 route nel worktree web (commit 5f07d11c). Catture `impostazioni2-*.png`; tab Tu
  dell'istruttore NON catturata (login di istruttore@ non riuscito nel simulatore, vedi riepilogo).
  Terzo giro (23/12, correzioni di Tiziano): via le righe «menu» (tolti `menu`, `ListDivider`, `ListLabel`), tutte le
  liste con le righe standard col filo; card della tab Tu con Ruolo/Email/Cellulare quando non ci sono i numeri; Sala
  quiz rifatta (righe monitor, codice protagonista nel foglio, indirizzo discreto nel foglio). Catture
  `impostazioni3-*.png` col bundle su staging e Sala quiz finta in memoria (FORZATURA LOCALE tolta, mai in commit).
  Quarto giro (23/12): Sala quiz con CTA nera in fondo al posto del +; card della tab Tu con 3 numeri (titolare:
  allievi, in pratica, istruttori; istruttore: ore, guide del mese, allievi seguiti), niente contatti. Catture
  `impostazioni4-*.png`. Nota: `GET /company-users` (Utenti) non è su staging, la card non lo usa.
  Card dell'allievo prima della pratica (23/12, mobile 769d18f3): numeri dei quiz (quiz fatti, % risposte giuste,
  esami superati se ce ne sono) da `useQuizStats`; cattura `profilo-allievo-teoria.png` APPROVATA da Tiziano.
  WEB SU STAGING (23/12): merge di `origin/staging` nel worktree web (nessuna migrazione, in nessuna direzione),
  fix tipi del dry-run del comunicato (eece2948: `sendBroadcastPush` dry-run con la stessa forma dell'invio, sennò
  `AdminUsersPage` non compilava), tsc e lint puliti, push ff `HEAD:staging` = eece2948, Vercel success. Verificato
  dall'app locale su staging: card titolare (34 · 28 · 8), Sala quiz con la route vera, Utenti (company-users).
  WEB IN PROD (23/12, via di Tiziano): branch `release/app-titolare-prod` da origin/main + cherry-pick dei 7 commit
  del piano e di eece2948 (tutti puliti), niente migrazioni né job, tsc + build ok, push ff main cf87ff2e → defcb65a,
  Vercel success, route nuove su app.reglo.it rispondono (400 senza sessione). Staging non toccato. Prova dall'app
  contro prod NON fatta: in prod non c'è un titolare di prova con password (il token temporaneo scriverebbe).
  MOBILE IN PROD (23/12): merge di origin/master (già contenuto, ultimo OTA 696cd554 incluso), solo JS, tsc ok,
  patch applicate; OTA runtime 2.5.1 branch production: iOS group 3234ba1b-1e80-41da-a4b9-2ebce533dd40,
  Android group e7f96986-40ac-4491-8d93-6f0bf54aa3ca (bundle: app.reglo.it/api 1, staging 0). master = ab446bb7.
  Prova su prod in sola lettura con tiziano.difelice@ (titolare-istruttore, Autoscuola Reglo): Agenda con le guide
  annullate, card Tu (0 h · 0 guide · 0 allievi, confermato sul DB), Sala quiz (2 postazioni), Istruttori, Utenti.
- **In corso**: niente.
- **Prossimo passo**: niente di aperto sul rilascio; restano da provare dal vivo i salvataggi. Ancora da provare davvero: i salvataggi (crediti, fase,
  blocco, utenti, inviti, ruoli, rimozioni, addebiti, comunicato, nota del giorno, togli dall'agenda).
- **Metodo catture**: bundle `expo export:embed` (API staging) + hermesc nella copia della .app 2.5.0 del
  simulatore 2D305CE3 (`/tmp/hiro-anteprime/titolare/flows/rebuild.sh`), tocchi Maestro a punti
  (`flows/go.sh`), login titolare con password incollata dagli appunti del simulatore (`flows/login.sh`).
  Attenzione: in fondo alla tab Tu ci sono «Modalità manutenzione» ed «Esci»: guardare lo schermo prima di
  toccare dopo uno scroll.
- **Decisioni**:
  - Ordine: prima ciò che si fa con API esistenti (impostazioni, istruttori), poi le route nuove.
  - Le impostazioni scrivono SUBITO un campo alla volta come il web (interruttori e scelte), niente «Salva»
    di pagina: è il comportamento del web e di iOS Impostazioni. I numeri si scelgono in un foglio con
    `Segmented`/elenco e si salvano alla scelta. Errore → si torna al valore di prima con un avviso.
    (Eccezione al divieto di optimistic update: il toggle si muove subito, ma il valore vero è quello che
    rimanda il server; su errore torna indietro.)
  - Aperture: hub → sottopagine = push (`PushPage`, liste lunghe senza elemento da far crescere);
    scelta di un valore = form sheet.
  - Restano sul web stanotte: Utenti/inviti, Segretaria, Sala quiz, Abbonamento, Documenti, Assistenza,
    stampa agenda (poco uso dal telefono o API mancanti pesanti).
  - Fase 1: la sezione è «Regole e avvisi» sotto «Autoscuola» (veicoli, luoghi, pagellino, aspetto restano
    lì); la vecchia riga «Agenda» (solo settimane prenotabili) è assorbita da «Prenotazioni».
  - Nei fogli gli interruttori sono `SheetToggle` (= `ListRow` con toggle, testo 400): `ToggleRow` ha il
    titolo a 600 ed è dei filtri.
  - Fogli con più scelte legate (prenotazione dall'app, messaggio, tipo di guida, chiusura) = bozza + un
    «Salva» che compare solo se cambia qualcosa; le righe semplici salvano al tocco.
  - «Festività e chiusure» unisce le festività nazionali e le chiusure dell'autoscuola (API holidays,
    anche periodo dal/al); «Annulla le guide già fissate» spento di default.
  - WhatsApp fra i canali di un messaggio compare solo se il server lo accetta (`whatsappReadyByMessage`).
  - Fase 2: «Aggiungi istruttore» passa alla fase 3: sul web crea l'account (`createCompanyUser`, server action
    senza route); `POST /instructors` esistente vuole un utente già istruttore. La stessa route nuova servirà a
    «Nuovo allievo». Restano sul web: modalità autonoma e codice QR dell'istruttore (pagine lunghe, poco uso da
    telefono). Nessun interruttore «attivo/non attivo»: il web non lo offre.
  - Tutte le aperture della fase 2 sono push (liste e pagine intere); malattia/ferie = form sheet esistente.
  - Autorizzazione di Hiro (23/12): route nuove SOLO nel worktree `reglo-worktrees/app-titolare`, solo commit locali,
    niente staging/prod né migrazioni sul DB dev; prove col dev server di quel worktree su una porta libera, spento a
    fine prove. Niente salvataggi veri delle impostazioni su staging.
  - Fase 3: la «Gestione» dell'allievo sta nel foglio «Impostazioni» già aperto dalla capsula (niente nuovi
    elementi nella scheda); interruttori al tocco, crediti e telefono in un foglio con «Salva»/«Aggiungi N crediti»
    che compare solo con un cambio; il −  non scende sotto zero. «Nuovo allievo» dal «+» della tab Allievi. Prove
    col dev server locale puntato sul DB di staging (stesso token dell'app), solo letture.
- **File toccati**: `src/owner/{schoolSettings.ts,SettingsGroup.tsx,messages.ts,WeekdayPicker.tsx}`,
  `src/screens/owner/School*.tsx` (13 file), `app/(tabs)/more/school-*.tsx` + `select-date.tsx`,
  `app/(tabs)/more/_layout.tsx`, `src/screens/MoreScreen.tsx`, `src/services/regloApi.ts` (createHoliday con
  periodo). Fase 2: `src/owner/{instructors.ts,PersonRow.tsx}`, `src/hooks/queries/useInstructors.ts`,
  `src/screens/owner/{InstructorsScreen,InstructorDetailScreen,TeamHoursScreen}.tsx`,
  `src/screens/InstructorHoursScreen.tsx`, `app/(tabs)/more/{instructors,instructor,team-hours,availability,
  availability-exception,publish-day,sick-leave,select-date-range}.tsx`, `regloApi.getInstructorsOverview` + tipo
  `InstructorsOverview`, `queryKeys` (instructors, instructorsOverview, teamHours). Fase 3:
  `src/owner/{OwnerStudentSection.tsx,credentials.ts}`, `src/hooks/queries/useOwnerStudents.ts`,
  `src/screens/owner/{StudentCreditsSheet,StudentPhoneSheet,StudentAddSheet,InstructorAddSheet,
  LateCancellationsScreen}.tsx`, `src/components/StudentSettingsSheet.tsx`, `src/stores/studentSettingsStore.ts`,
  `src/screens/{StudentNotesDetailScreen,InstructorNotesScreen,MoreScreen}.tsx`, `owner/InstructorsScreen.tsx`,
  rotte `notes/{student-credits,student-phone,student-add}`, `home/{student-credits,student-phone}`,
  `more/{instructor-add,late-cancellations}` + layout; `regloApi` (5 metodi) e tipi. Web: le 3 route + 
  `lib/actions/user.actions.ts` + docs. Fase 4: `src/screens/owner/BroadcastSheet.tsx`, `app/(tabs)/more/broadcast.tsx`
  + layout, `MoreScreen` (riga + precarico), `useOwnerStudents` (`useBroadcastAudience`), `queryKeys`
  (`broadcastAudience`), `regloApi.sendBroadcast` + tipi `Broadcast*`, `types/notifications.ts`
  (`StudentCancellationData`), `NotificationInboxScreen` (titolo, riga, volto, tocco), `getNotifications` (supports).
  Web: `app/api/autoscuole/broadcast/route.ts`, `notifications/route.ts`, `sendBroadcastPush` (dryRun), docs.
  Fase 7: `src/owner/cancelledLessons.ts`, `src/hooks/queries/useOwnerAgendaExtras.ts`,
  `src/stores/cancelledLessonsStore.ts`, `src/screens/owner/{CancelledLessonsSheet,DayNoteSheet,StaffScreen,
  StaffInviteSheet,SubscriptionScreen,VoiceScreen}.tsx`, `src/screens/IstruttoreHomeScreen.tsx`, rotte
  `home/{cancelled-lessons,day-note}`, `more/{staff,staff-invite,subscription,voice}` + layout, `MoreScreen`,
  `useOwnerStudents` (`useCompanyStaff`, `useVoiceOverview`), `queryKeys`, `regloApi` + tipi,
  `apiClient.WEB_BASE_URL`. Web: `appointments/dismiss-cancelled`, `company-users` (GET), `company-users/[userId]`,
  `company-users/invites`, `company-users/invites/[inviteId]`, `plan`; `user.actions.ts`, `invite.actions.ts`, docs.
