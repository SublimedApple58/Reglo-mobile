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
- **In corso**: Fase 3 (+ «Aggiungi istruttore», spostato qui: vedi Decisioni).
- **Prossimo passo**: Fase 3. Worktree web `reglo-worktrees/app-titolare` da `origin/staging` (branch
  `feat/app-titolare`); route nuove: creazione utente (istruttore/allievo, wrapper di `createCompanyUser`) e
  modifiche dell'allievo (crediti, fase, telefono, istruttore assegnato, blocco prenotazioni, cancellazioni tardive:
  leggere le server action usate dalla scheda allievo del web). Poi in app: foglio «Aggiungi istruttore» («+» in
  Istruttori), «Nuovo allievo», e le azioni nella scheda allievo.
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
- **File toccati**: `src/owner/{schoolSettings.ts,SettingsGroup.tsx,messages.ts,WeekdayPicker.tsx}`,
  `src/screens/owner/School*.tsx` (13 file), `app/(tabs)/more/school-*.tsx` + `select-date.tsx`,
  `app/(tabs)/more/_layout.tsx`, `src/screens/MoreScreen.tsx`, `src/services/regloApi.ts` (createHoliday con
  periodo). Fase 2: `src/owner/{instructors.ts,PersonRow.tsx}`, `src/hooks/queries/useInstructors.ts`,
  `src/screens/owner/{InstructorsScreen,InstructorDetailScreen,TeamHoursScreen}.tsx`,
  `src/screens/InstructorHoursScreen.tsx`, `app/(tabs)/more/{instructors,instructor,team-hours,availability,
  availability-exception,publish-day,sick-leave,select-date-range}.tsx`, `regloApi.getInstructorsOverview` + tipo
  `InstructorsOverview`, `queryKeys` (instructors, instructorsOverview, teamHours).
