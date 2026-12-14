# 004 — Profilo e Home allievo in design system v2 (ricorsivo)

Richiesta (Hiro per Tiziano, 13/12/2026 notte): rifare per l'app ALLIEVO, in quest'ordine,
(1) il **Profilo** col pattern Profilo di Airbnb 1:1, poi (2) la **Home** con tutte le
varianti di stato e una scala di priorità; ricorsivamente ogni foglio e schermata che si
apre da lì. Per ogni apertura: ZOOM, FOGLIO o PUSH, col motivo (§4.1 del design system).
Le scelte di design le prendo io seguendo le regole; Tiziano guarda dal vivo sul
simulatore. Fermarsi a fine sezione con l'elenco delle aperture.

Regole fisse (oltre a `docs/design-system.md`): Airbnb 1:1 per misure e stile, chiaro e
arioso; lime mai a contatto col nero (`V2.onLime` verde scuro); niente pillole, eyebrow
né card fluttuanti; card con icona 3D al massimo 2 righe; fogli ad altezza adattiva con X
nel tondo grigio e senza grabber; CTA nere #222 (lime solo nella barra fissa in fondo),
raggio 12, caricamento a tre puntini; skeleton e dissolvenze 200–300 ms senza overshoot,
niente `useReducedMotion`; segmented trascinabili; icone 3D prima dalla web app, poi
Gemini col prompt del DS. Un solo simulatore e un solo Metro (di Tiziano, già accesi).

## Fasi

1. **Profilo allievo** — `SettingsScreen` passa da Clay a v2 come la «Tu» dell'istruttore
   (`TabPage` + `ProfileHeroCard` + `ListSection`/`ListRow` con icone a linea); header che
   collassa (titolo piccolo e filo quando il titolo grande passa sotto la barra). Nessuna
   riga in meno.
2. **Rami del Profilo** — ogni pagina e foglio che si apre dal Profilo, in v2:
   «I tuoi dati», «Documenti» (+ visore, testo del contratto), «Disponibilità» (+ foglio
   del giorno, orario), «Le tue guide», «Scansiona QR», modifica nome/cellulare,
   Notifiche, Esci, Elimina account.
3. **Home allievo: mappa degli stati** — elenco di tutti gli stati possibili (esame
   vicino, prossima guida, crediti finiti, nessuna guida, fascicolo da completare,
   autoscuola senza Road, nuovo iscritto, in attesa…) con la scala di priorità: UNA card
   protagonista che si popola dallo stato, al massimo 1–2 card piccole, il resto righe.
4. **Home allievo: implementazione** della scala e delle varianti, provate sul simulatore
   (dati di prova su staging solo dove già esistono; niente dati nuovi senza ok).
5. **Rami della Home** — ogni foglio e schermata che si apre dalla Home, in v2.
6. **Prenotazione come la ricerca di Airbnb** (video di Tiziano, `/tmp/hiro-anteprime/ui-v2/prenotazione-airbnb/`):
   la capsula si espande in un modale a tutto schermo con card impilate, una per domanda (attiva aperta,
   le altre righe riassuntive), poi gli orari come risultati e il riepilogo di oggi. Regole dell'autoscuola,
   limite settimanale, crediti, istruttori, luoghi e durate restano quelli del server. Proposta in Stato.
7. **Accesso, registrazione e onboarding da zero** in stile Airbnb (login, registrazione col codice
   dell'autoscuola, cellulare obbligatorio e simili), con tutte le funzioni di oggi; la logica del
   fascicolo di reg-966 non si tocca.

## Stato

- **Fatto**:
  - Fase 1: Profilo allievo in v2 (`SettingsScreen`), stesso scheletro della «Tu» (commit 646b037).
  - Fase 2: i rami del Profilo in v2, provati sul simulatore (allievo6, staging):
    - «I tuoi dati» e «Documenti» su `PushPage`; dati = righe col filo, documenti = miniature
      piatte raggio 12, testo a 13; su iOS il tocco apre il visore con lo zoom nativo.
    - «Disponibilità» su `PushPage` con «Salva» nella barra fissa che copre la tab bar; editor
      (`StudentAvailabilityPicker`, `StudentWeekGrid`, `TimeWheel`, `StudentPreciseSheet`) in v2:
      vale anche per registrazione e onboarding che lo usano.
    - «Le tue guide» (`LessonsOverview`, anche `home/all-lessons`) e testo del contratto: `FormSheet` v2.
    - «Scansiona QR»: momenti a tutta pagina v2, scanner con la X tonda e la linea bianca.
    - `PushPage`: header che collassa (titolo piccolo + filo insieme) e `footer`.
    - Cornetta: `phone` a linea nelle righe, `phoneFill` piena nei tondi grigi (scelta di Tiziano 13/12).
    - Volto della card protagonista piatto (`Face`): prima le iniziali erano viola col rilievo clay.
    - Header di `TabPage` controllato anche sulla «Tu» (via rotta locale `app/dev`, poi tolta): coerente.
  - Fase 3: mappa degli stati della Home (sezione «Mappa degli stati» qui sotto) e aperture della Home.
  - Zoom miniatura → visore VERIFICATO (14/12, allievo6 con 2 documenti fac-simile su staging creati con
    `003-dati-allievo6.ts --docs=<cartella>`, tolti da `--remove`). Trovati e corretti due difetti:
    il visore restava NERO (il bersaglio `Link.AppleZoomTarget` avvolgeva la radice `flex: 1` e restava
    senza misura: ora avvolge solo le pagine, con misura esplicita) e la miniatura passava da un
    rettangolo alto (ora `alignmentRect` = riquadro reale dell'immagine nel visore). Resta un lampo di
    ~2 fotogrammi all'avvio dello zoom (rettangolo chiaro): di sistema, accettato.
    Catture: `/tmp/hiro-anteprime/004-fase3/zoom-doc/` (shots, open, close).
- **Fase 4 FATTA (14/12 notte)**, oltre ai punti (a)–(c3) qui sotto:
  - (d) zoom: solo dalle tessere «Le tue ultime guide» (miniatura percorso → copertina mappa della
    guida fatta, rotta `home/done-lesson`); la card protagonista resta foglio (§4.1). Badge notifiche
    verde scuro su lime VERIFICATO: servivano `processColor` del colore testo in react-native-screens
    (JS) e `badgeTextAttributes` sull'item (nativo); patch in `patches/` (build nativa locale fatta).
  - File toccati fase 4: `PracticeHome.tsx`, `homeModel.ts`, `AllievoHomeScreen.tsx`,
    `StudentDoneLessonSheet.tsx`, `app/(tabs)/home/done-lesson.tsx` + `_layout.tsx`,
    `AllievoAwaitingScreen.tsx`, `AllievoTheoryHomeScreen.tsx`, `AllievoLicensedScreen.tsx`,
    `patches/react-native-screens+4.23.0.patch`, `patches/expo-router+55.0.18.patch` (commit ace0a7c, f1da154).
  - (e) AWAITING / TEORIA / PATENTATO con la cornice della Home pratica (`HomeFrame`, `Hero`,
    `PromoCardView`, `homeStyles` esportati da `PracticeHome`): teoria = capsula «Tutti gli argomenti»,
    protagonista esame (con data) o «Continua a studiare», tessere Simulazione/Esercitazione, promo
    riprendi/ripassa, «I tuoi numeri» (`StatBox`), «Da migliorare»; attesa = volto a destra al posto
    della capsula, card «Iscrizione · scuola», fascicolo reg-966 com'era, percorso a righe 56 pt; la
    home calda e il momento «Rifai» di reg-966 NON toccati; patentato = card «Congratulazioni» con la
    chiave 3D ed «Esci dall'app» secondario. Anteprime locali: `app/dev/home?stato=TEORIA|ATTESA|PATENTATO`.
- **Fase 6 FATTA (14/12 notte)**: `home/booking-search` (modale trasparente in dissolvenza, Home sfocata): card
  Quando? (calendario coi giorni liberi lime tenue, `tone` in `MonthsCalendar`) · Cosa? (tipo + durata) · Con chi?
  (solo se scegliibile), piede Ripristina|Avanti → Cancella tutto|Cerca orari lime; orari come risultati nella stessa
  schermata (`inlineResults`), tocco → `booking-review` (foglio, invariato). Provato sul simulatore con allievo6
  fino al riepilogo (senza confermare). Catture `/tmp/hiro-anteprime/004-fase6/`. Doc: `docs/features/booking-flow.md`.
  File: `app/(tabs)/home/booking-search.tsx` (nuovo), `_layout.tsx`, `AllievoHomeScreen.tsx` (apre la ricerca, niente
  push degli orari), `bookingFlowStore.ts` (`inlineResults`), `MonthsCalendar.tsx` (`tone`).
  Aperture: capsula → ricerca = **modale a tutto schermo in dissolvenza** (come Airbnb; non zoom: la capsula non
  diventa un dettaglio); orario → riepilogo = **foglio**; freccia/capsula dei risultati = cambio di contenuto.
- **Fase 7 FATTA (14/12)**: accesso, registrazione e onboarding in v2, scelte di design di Hiro (Tiziano dorme).
  Riferimento Airbnb: «Accedi o registrati» con UN campo telefono/email (il prefisso compare alle prime cifre,
  come il nostro `PhoneField allowEmail`), campi a riquadro con l'etichetta dentro raggruppati (Nome sopra
  Cognome, una cornice sola), «Mostra» dentro il campo password, link sottolineati, riepilogo come
  «Informazioni personali» (etichetta, valore grigio, «Modifica» sottolineato a destra, filo fra le righe).
  Decisioni:
  - Guscio dei passi (`FlowShell`) v2: tondo grigio «indietro» in alto a sinistra, X nera senza tondo a destra;
    piede fisso = barra di avanzamento di Airbnb (host: binario grigio, riempimento nero) come filo del piede,
    CTA nera a tutta larghezza, sotto il secondario come link sottolineato. CTA lime SOLO dove nasce l'account
    («Crea account», «Conferma ed entra»: §1.1.1). Titoli 25/600, sottotitolo 16 grigio.
  - Niente icone 3D nei passi (v2: 3D solo nei momenti a tutta pagina): restano nel benvenuto e nei momenti
    «Rieccoti/Eccoti». Il percorso «caldo» del piano 008 (oggetti grandi con alone ambra, `WarmField`) esce da
    registrazione/primo accesso/onboarding: tutte le autoscuole hanno lo stesso percorso v2. Il fascicolo
    (`DossierStepShell`, reg-966) resta com'è: logica e aspetto non toccati; `warm.tsx` e `motion.ts` non cambiano.
    Il momento con la scena viva (`ResumeMoment`) resta col modulo Gestionale: è il ponte verso il fascicolo.
  - Funzioni del ramo caldo che restano per tutti: «Non lo so ancora» sul cambio, auguri il giorno del compleanno.
  - Benvenuto: logo, tre pagine che scorrono (oggetti 3D senza alone), «Inizia» nero e «Hai già un account?
    Accedi» sottolineato. Uguale su Android (prima Android apriva il modulo di accesso a tutta pagina).
  - Accedi: foglio v2 «Accedi» (pagina spinta su Android) con i due campi in una cornice sola, «Password
    dimenticata?» sottolineato, «oppure» e «Primo accesso col numero» a filo (ora raggiungibile anche da qui).
  Fatto: `FlowShell`/`FlowContext` (`ctaBrand`), `SignupSteps` + `StepParts` (nuovo: `SummaryRow`,
  `WeekSummaryRow`, `RadioRow`, `BelowLink`), `SignupSchoolScreen`, `SignupFlow`, `FirstAccessSteps`,
  `SessionSteps`, `OnboardingExit`, `AuthWelcomeScreen` (anche Android), `LoginScreen` (foglio iOS / pagina
  Android), `PasswordResetScreen`, `CompanySelectScreen`, `RoleBlockedScreen`, `country-picker`; v2 nuovi:
  `TextLink`, `FieldGroup`/`GroupChrome`, `FieldNote`, `SelectField`, `PasswordReveal`; `PhoneField` e
  `CodeBoxes` (`numeric`) in v2. Tolti `WarmField`, `AuthField`, `WarmAvailabilityPicker`, `StudentWeekCard`.
  Gruppi di campi: una cornice sola (`FieldGroup`) invece dei raggi per angolo, che su iOS lasciavano
  sbavature grigie alla giuntura. Verifica: tsc pulito, test flow/availability/dossier/home verdi, catture
  sul simulatore di benvenuto, Accedi, password dimenticata, scelta autoscuola, accesso non abilitato, Primo
  accesso e codice. Da provare a mano al mattino: registrazione fino al riepilogo su staging (codice in
  segreteria dell'autoscuola di prova), Primo accesso, Android.
- **Fase 5 FATTA (14/12, notte, scelte di Hiro)**: rami della Home in v2.
  - `exam-detail`: da `TALL_SHEET` clay (alone viola, icona 3D, card incassata) a `FORM_SHEET` + `FormSheet` v2:
    titolo «Esame di guida», sottotitolo «Tra N giorni», `InfoPair` Giorno · Ora, righe di dettaglio
    (accompagnatore, «Chiama Chiara», auto, luogo con chevron verso le mappe).
  - `credits-needed`: `FormSheet` v2, salvadanaio senza alone, titolo 22/600, «Ho capito» nero v2.
  - `news` (`NewsSheet`): `FormSheet` v2, riga 16 grigia, «Ho capito» v2.
  - `last-minute` (`LastMinuteSheet`): intestazione v2 centrata, `Segmented`, `PickRow`, `PickRowsSkeleton`,
    `EmptyState`, `Button`; `bookingExceptionParts` senza clay (righe Quando/Veicolo/Luogo col filo; tolti
    `CenteredState`, `KvSkeletonList`, `InitialsFace` inutilizzati).
  - `group-lesson-invites`: `PushPage`, blocchi col filo, «Non mi interessa» + «Prendi il posto» affiancati.
  - Teoria: `topic-list` (`RowCard` per capitolo + `StatBox`), `scheda-grid` ed `exam-schede` (`PushPage`,
    `StatBox`, griglia condivisa `SchedeTiles`). `quiz-session`/risultati invariati (schermo intero).
  - Già v2 e non toccati: `lesson-detail`/`done-lesson` (`StudentDoneLessonSheet`), `group-lesson-detail`,
    `slot-offer`, `booking-*`, `notifications`, `profilo`. Fascicolo fuori piano (deciso 14/12).
  Verifica: tsc pulito, test flow/home/availability verdi, catture sul simulatore (esame, crediti, notizia,
  posti liberi, guide di gruppo, argomenti, schede d'esame) con la rotta locale `app/dev/rami.tsx` (mai in commit).
- **Correzioni dopo il giro di Tiziano (14/12, commit 601b90c)**: benvenuto rifatto sul primo avvio vero di Airbnb
  (foglio «Log in or sign up», niente carosello: una CTA lime «Inizia», «oppure», contorni per Accedi e Primo
  accesso); un concetto = un'icona (tabella in `docs/design-system.md` §1.6, volante chiaro bandito). Da decidere con
  Tiziano: la cartellina dell'esame è anche pagellino e contratto (stessa immagine per tre cose).
- **Prossimo passo**: nessuna fase aperta nel piano 004. Da provare a mano: i rami con dati veri su staging
  (allievo6), la griglia di un capitolo con schede vere, Android.
  Storico della richiesta: fase 6 (prenotazione come la ricerca di Airbnb), poi fase 7 (accesso e onboarding);
  la fase 5 (rami della Home) resta dopo. Ordine dato da Hiro (14/12 notte, Tiziano dorme, scelte di
  design le prende Hiro): fase 6 = ricognizione del flusso di oggi, proposta IN BREVE scritta a Hiro,
  poi IMPLEMENTARE senza aspettare l'ok; fase 7 = rifare da zero accesso, registrazione e onboarding
  (schermate obbligatorie come il cellulare comprese) con tutte le funzioni di oggi, senza toccare la
  logica del fascicolo reg-966; dove manca un riferimento cercare online le schermate Airbnb.
  - Fase 6, punto di partenza già raccolto: video `/tmp/hiro-anteprime/ui-v2/prenotazione-airbnb/`
    (fotogrammi f001–f052 a 2 fps, `contact1.jpg`): capsula → modale a tutto schermo con card impilate
    (Dove / Quando / Chi: attiva aperta, le altre righe riassuntive che si riaprono), segmentato
    Date/Flessibili, calendario coi giorni colorati e il giorno scelto nel tondo nero, chip «±1/±2»,
    piede «Ripristina | Avanti» poi «Cancella tutto | Ricerca» (da noi CTA lime in basso), risultati =
    mappa sopra e foglio con la lista. Flusso di oggi in `docs/features/booking-flow.md` (sezione v2):
    rotte `home/booking-flow` (Giorno · Tipo · Istruttore · Durata, «Cerca orari»), `home/booking-day`
    (`MonthsCalendar`), `home/booking-slots` (Mattina/Pomeriggio/Sera), `home/booking-review`
    (conferma, CTA lime) + `BookingSuccessOverlay`; limite settimanale, crediti, `bookingBlocked`,
    luoghi (`slotLocation`), istruttore solo se assegnato/preferenza: restano tutti. Proposta di
    mappatura: Quando = calendario colorato per disponibilità (`date-availability`), Cosa = tipo +
    durata, Con chi = istruttore (se l'autoscuola lo permette), poi orari come «risultati».
    Musiche: misure, animazioni 200–300 ms senza rimbalzo e tipografia 1:1 dal video.
- **Storico fase 4**:
  - (a) FATTO: `src/screens/allievoHome/homeModel.ts`, funzione pura con la scala P1–P8 (input → protagonista,
    card piccola, unico nero, righe e sezioni, umore); 16 prove in `tests/home/homeModel.test.ts` (`npm run test:home`).
  - (b) FATTO (14/12 notte): la Home è il CLONE di Esplora di Airbnb (cattura di Tiziano in
    `/tmp/hiro-anteprime/ui-v2/home/airbnb-esplora-home.jpg`, misurata col righello: capsula 58 a 20 dai
    bordi, card 24 dai bordi raggio 24, titolo 17/600, pila di due foto inclinate, sezione 18/600 con
    freccia tonda, tessere 106×100, card promo 314×115 col bottone GRIGIO). Il modello ora dà `entry`
    (capsula: «Prenota una guida» se si può, altrimenti «Le tue guide»), `primary`, `later` (carosello),
    `promos` (livello 2), `sections` (righe informative). Nessun nero in pagina, come Esplora.
    Chip categoria tolte: per l'allievo non filtrano niente di vero.
  - (c) FATTO: campanella tolta dalla Home; Notifiche = tab anche per l'allievo in pratica
    (Home · Guide · Passaguida · Notifiche · Profilo, max 5; «Notifiche» prima di «Profilo» come
    «Messaggi» in Airbnb), badge lime col testo verde scuro (iOS `badgeTextColor`, Android `AppTabBar`);
    il tocco sulla campanella dell'overlay apre la tab (in attesa e patentato resta `home/notifications`).
  - (c2) FATTO (14/12): fascicolo FUORI dalla scala della Home (flusso unico REG-865, reg-966
    `docs/features/flusso-unico.md`): niente «Completa il tuo fascicolo» con le guide sotto. Non
    approvato = AuthGate (iscrizione/WaitingRoom, mai la Home); con qualcosa da rifare la Home cede il
    posto al momento a tutta pagina «Rifai …» di reg-966 (`WaitingRoom stage="fix"`, riusata, non
    duplicata). File di reg-966 non toccati.
  - (c3) FATTO: «Le tue ultime guide» (i «Visualizzati di recente» di Esplora) con il percorso vero di
    Road (stessa cache e stesso disegno della tab Guide), solo se l'autoscuola ha Road; tocco = pagina
    della guida fatta, freccia = tab Guide su «Fatte». Una sola guida in programma = riga, non tessera
    isolata.
  - Revisione di tutte le 18 varianti: `/tmp/hiro-anteprime/ui-v2/home/varianti/tavola-1…3.png`;
    confronti `confronto-varianti.png`, `confronto-fascicolo.png`.
  - Dati di prova staging (allievo6): `003-dati-home-allievo6.ts` (fascicolo approvato, 5 crediti,
    4 settimane pubblicate per Chiara Marino, che è in modalità «pubblicazione»); `--remove` toglie tutto.
- **Prossimo passo**: (d) zoom dalla card protagonista al dettaglio (§4.1) e riprova del carosello
  «Prossime guide» → dettaglio; (e) AWAITING, TEORIA, PATENTATO con la stessa struttura; (f) catture finali,
  poi commit di fine fase 4.

- **Da riconciliare al merge con reg-966** (`feat/reg-966-profilo-allievo`): `src/screens/enrollment/WaitingRoom.tsx`
  qui ha i due bottoni in v2 (`Button` primario + secondario grigio pieno al posto dei `ClayButton`, richiesta di
  Tiziano 14/12): al merge tenere la versione v2 dei bottoni sopra quella di reg-966.
- **Patch native** (14/12): `patches/react-native-screens+4.23.0.patch` (colore del numero nel badge iOS,
  `badgeTextAttributes`) + `patches/expo-router+55.0.18.patch` (passa `badgeTextColor` nell'aspetto iOS). Vanno
  nella prossima build nativa; senza, il numero resta bianco (niente crash).
- **Da verificare quando capita**: editor della disponibilità dentro registrazione e onboarding;
  indietro del dettaglio guida che a volte non risponde dopo molti giri Maestro.
- **Decisioni**:
  - Profilo allievo = stesso scheletro della «Tu» (§3.1 del DS): coerenza fra ruoli.
  - Pagine del Profilo = `PushPage` come le pagine della «Tu» (Veicoli, Luoghi…), non `TabPage`.
  - Una barra d'azione fissa in fondo prende il posto della tab bar (§4.1): fatto in `PushPage`
    (`useTabBarCover` + `useTabPageReserve` per scendere nello spazio riservato dallo stack).
  - «Le tue guide»: niente glifi colorati né etichetta di stato a destra (pillole mascherate);
    lo stato sta nella riga grigia, solo in «Tutte».
  - QR: icone 3D `scambio`, `festa`, `barriera` già nel set; niente icone nuove.
  - Home allievo = pattern Viaggi; un solo nero per schermata: «Prenota» è nero solo se nessuna card
    protagonista ha già la sua CTA (fascicolo, posto liberato), altrimenti scende a riga.
  - Posto liberato sotto la prossima guida = card piccola (era riga): scade in 15 minuti.
  - Scala della Home in una funzione pura: si provano tutte le varianti con dati finti senza toccare staging.
  - Scala (fase 4): il posto liberato sotto la prossima guida o l'esame è la card piccola e tiene «Prenota» nero
    sotto; sotto l'esame la card piccola è la prossima guida con la pausa o i crediti nel piede (`RowCard footer`).
  - Home senza copertina (Tiziano 14/12): pagina bianca alla Airbnb; la vista aspetta i suoi screenshot.
- **File toccati (fase 3)**: `src/profile/{DocumentViewer,ProfileDocumentsScreen}.tsx` (zoom del visore),
  `plans/design-system/003-dati-allievo6.ts` (documenti, non in commit).
- **File toccati (fase 2)**: `src/components/v2/{PushPage,List,LineIcon,IconButton}.tsx`,
  `src/components/tabBarSpace.ts`, `src/utils/sheetPresentation.ts` (fondo bianco di `SCROLL_SHEET`),
  `src/profile/{ProfileDataScreen,ProfileDocumentsScreen,DocumentViewer,EditableFace}.tsx`,
  `src/screens/{StudentAvailabilityScreen,InstructorLinkScreen}.tsx`, `src/components/InstructorQrScanner.tsx`,
  `src/components/studentAvailability/{StudentAvailabilityPicker,StudentWeekGrid,TimeWheel,StudentPreciseSheet}.tsx`,
  `src/components/LessonsOverview.tsx`, `app/(tabs)/settings/{_layout,le-tue-guide}.tsx`,
  `app/(tabs)/home/{_layout,all-lessons,fascicolo-contratto-testo}.tsx`, docs (DS §1.6 e tabella
  componenti, `student-profile`, `instructor-qr-link`, `guide-annullate`).

## Mappa degli stati della Home allievo (fase 3)

Fonte: `RoleHomeScreen` (sceglie la home per fase) e `AllievoHomeScreen` (pratica, scala v6
di REG-784 + REG-786). Cattura di oggi (allievo6, staging): `/tmp/hiro-anteprime/004-fase3/oggi/both.png`
— copertina, «Buonasera / Aurora», card clay del fascicolo con «Continua» nero, SOTTO un secondo
bottone nero «Prenota un'altra guida» (due protagoniste: va corretto), «Prossime guide» a righe.

**Pattern Airbnb: Viaggi** (§3, «capire cosa succede oggi e i prossimi passi"). Riferimento
`ui-v2/riferimenti/airbnb-viaggio.jpg`: copertina in alto (da noi l'illustrazione del quartiere,
come oggi), foglio bianco, UNA card bianca grande (miniatura 106 a sinistra, titolo 18/600, 1–2
righe grigie; filo; piede con volti a sinistra e bottone grigio a destra), poi le righe.

### Le home per fase (`RoleHomeScreen`)

| Fase | Home | Protagonista | Note |
|---|---|---|---|
| `AWAITING` (iscritto, non ancora attivato) | `AllievoAwaitingScreen` | fascicolo da completare / da rifare se il modulo Gestionale è acceso, altrimenti il messaggio «Sei dei nostri» | percorso a 4 tappe sotto, a righe; niente CTA se tocca all'autoscuola |
| `TEORIA` | `AllievoTheoryHomeScreen` | «Continua a studiare» (ultimo argomento) | fascicolo sopra se da completare; simulazione, capitoli, statistiche a righe |
| `PRATICA` | `AllievoHomeScreen` | scala qui sotto | è la home vera, la più ricca |
| `PATENTATO` | `AllievoLicensedScreen` | momento a tutta pagina «Congratulazioni» | icona 3D grande, una riga; nessuna CTA |

### Pratica: la scala (livello 1 = UNA card protagonista, la prima che vale)

| # | Stato | Quando | Protagonista | CTA nera |
|---|---|---|---|---|
| 1 | Fascicolo | modulo Gestionale acceso e fascicolo non completo (o cose da rifare) | card fascicolo: icona 3D blocco note, «Il tuo fascicolo» / «Da sistemare», «1 di 7 · mancano 6 cose», barra a tratti | «Continua» / «Rifai …» dentro la card |
| 2 | Esame vicino | esame prenotato (`nextExam` + countdown) | card esame: numero grande dei giorni, «4 dic · 9:30 · sede», linea Oggi→Esame | nessuna (la card si tocca) |
| 3 | Prossima guida | almeno una guida in programma | card guida: miniatura auto 3D del colore del veicolo, giorno lungo, orario e sede; filo; piede col volto dell'istruttore «Chiara · Toyota Yaris» (gruppo: volti impilati) | nessuna dentro; «Prenota un'altra guida» sotto (vedi CTA) |
| 4 | Prenotazioni in pausa | `hold = blocked` (debito o segreteria) | card pausa: numero «3 guide da pagare» o «Sospese dalla segreteria», una frase | nessuna (si sblocca in segreteria) |
| 5 | Crediti finiti | prenotazione aperta e crediti insufficienti | card crediti: salvadanaio 3D, «Crediti finiti», «Ricarica in segreteria e prenoti.» | nessuna; tocco → foglio crediti |
| 6 | Posto liberato | offerta di posto (`liveOffers`) e niente di sopra | card offerta: biglietto 3D, giorno e ora, «Scade tra N minuti» con la barra | «Prendi questa guida» |
| 7 | Prenota | prenotazione aperta, nessuna guida | card prenota: volante 3D, «Prenota la tua prossima guida», «Hai 3 guide di credito» | «Prenota guida» |
| 8 | Vuoto | solo eccezioni / chiusa / hold teoria-patente, nessuna guida | stato vuoto in tipografia (niente card): «Nessuna guida in programma» + la frase della modalità | «Chiama Marco» solo se legato a un istruttore con telefono (bottone grigio) |

**Livello 2 — al massimo UNA card piccola** (`RowCard`, miniatura + 2 righe):
- sotto il fascicolo: nessuna (la prossima guida scende fra le righe «Prossime guide»);
- sotto l'esame: la prossima guida (con la riga di pausa / crediti dentro, come oggi);
- sotto la prossima guida: pausa, oppure crediti finiti, oppure il posto liberato
  (oggi il posto liberato lì era una riga: scade in 15 minuti, merita la card piccola).

**CTA «Prenota»** (REG-786: mai dentro la card della guida, blocco a sé sotto le card):
nera a tutta larghezza SOLO se nessuna card ha già la sua CTA nera (stati 2, 3); con il
fascicolo o il posto liberato sopra diventa una riga «Prenota una guida» (livello 3).
Così c'è sempre un solo nero per schermata.

**Livello 3 — righe** (niente card, filo sottile, icona 3D 34 o la tessera della data):
- «Prossime guide» (fino a 3, tessera grigia con giorno della settimana e numero come la tab
  Guide; la PROSSIMA ha il numero nel tondo lime solo se non è già nella card), «Tutte · N» → tab Guide;
- «Posti liberi» / «Altri posti liberi» (offerte, gruppo con posti, ultimo minuto);
- «Quando puoi prenotare tu» (solo eccezioni, nessun posto ora);
- «Altro»: Guide di gruppo (prenotazione aperta), «Sarai assente questa settimana?»;
- nota della sospensione (hold teoria / patente mancante) in grigio in fondo.

**Testata**: «Buonasera» grigio + nome; sotto UNA riga di umore (esame, pausa, crediti,
posto, modalità, settimana: le frasi di oggi). Campanella in alto a destra sulla copertina
(tondo bianco v2); con notifiche non lette il puntino lime `NewDot`.

**Varianti da vedere sul simulatore** (fase 4): P1 fascicolo + guide; P2 esame + guida;
P3 prossima guida (+ prenota); P3+pausa; P3+crediti; P3+posto liberato; P4 pausa;
P5 crediti; P6 posto liberato; P7 prenota; P8 vuoto chiusa (con «Chiama»); P8 vuoto
eccezioni con «Quando puoi prenotare tu»; caricamento (skeleton); AWAITING; TEORIA;
PATENTATO. Dati: allievo6 su staging ha fascicolo e 2 guide (P1); gli altri stati con una
rotta locale `app/dev/home.tsx` (mai in commit) che monta la stessa vista con i dati
finti dello stato scelto. Per questo la scala diventa una funzione pura
`src/screens/allievoHome/homeModel.ts` (input → protagonista, card piccola, CTA, sezioni)
e la vista disegna dal modello.

**Fuori da questo piano** (deciso da Tiziano, 14/12): il flusso del fascicolo (`FascicoloScreen` e
le ~15 schermate di cattura) è del modulo Gestionale ed è un **ramo da fare dopo**: qui si rifà solo
la sua card in Home. Ogni altro foglio o schermata che si apre dalla Home rientra (fase 5), con la
scelta zoom / foglio / push annotata.

## Aperture (zoom / foglio / push)

Si riempie fase per fase. Regola: zoom solo su un elemento piatto che diventa il
dettaglio; mai su card con ombra; foglio per azioni rapide e scelte; push per pagine.

**Profilo (fase 1)**
- Numeri della card → tab Guide: **cambio tab**, niente animazione (sono le guide stesse).
- «I tuoi dati», «Documenti» → **push**: pagine piene col titolo grande, elenchi lunghi.
- «Nome», «Cellulare» → **foglio**: un campo, azione rapida (form sheet v2).
- «Email» → nessuna apertura (non si cambia dall'app).
- «Le tue guide» (fuori dalla pratica) → **foglio** che scorre (oggi `SCROLL_SHEET`; si rivede in fase 2).
- «Disponibilità» → **push**: pagina piena con le fasce, ci si lavora.
- «Scansiona QR» → **schermo intero**: fotocamera.
- «Notifiche» → permesso di sistema o Impostazioni di iOS (niente pagina nostra).
- «Informazioni» → **foglio**: due righe di sola lettura.
- «Esci» → subito; «Elimina account» → avviso nativo di conferma.
- Nessuno zoom: la card protagonista ha l'ombra (§4.1: mai zoom su card con ombra) e le
  righe non diventano il dettaglio.

**Rami del Profilo (fase 2)**
- «I tuoi dati» → «Contratto» / «Informativa privacy» → **foglio** (testo lungo che scorre nel
  form sheet; niente elemento che diventi il testo).
- «Documenti» → miniatura → visore: **zoom** su iOS (la miniatura è piatta e diventa il documento
  grande; contenitore fermo), Android dissolvenza. Il ritorno torna nella miniatura.
- «Disponibilità» → «Aggiungi un orario preciso» / un orario in lista → **foglio** (scelta rapida).
  «Salva» → nessuna apertura (scrive, toast).
- «Le tue guide» (foglio) → una guida (solo dalla Home, `onOpenDetail`) → chiude il foglio e apre il
  dettaglio: da un foglio non si spinge (§4.1).
- «Scansiona QR» (schermo intero) → «Inserisci il codice a mano» e gli stati: **cambio di contenuto**
  nella stessa schermata (dissolvenza), nessuna nuova apertura; «Vai alle guide» chiude e va alla Home.
- «Nome» / «Cellulare» (`profile-edit`) e «Informazioni»: erano già fogli v2, invariati.

**Home allievo (fase 3, da applicare in 4 e 5)**
- Card della prossima guida (e card piccola sotto l'esame, righe «Prossime guide») → `lesson-detail` /
  `group-lesson-detail`: **foglio** (già v2, condiviso con la tab Guide). Niente zoom: la card ha l'ombra
  e la miniatura dell'auto non ricompare più grande nel foglio.
- «Tutte · N» → tab Guide su «In programma»: **cambio tab**, nessuna animazione.
- Card dell'esame → `exam-detail`: **foglio** (oggi `TALL_SHEET` clay → `FormSheet` v2 in fase 5). Il
  numero è piatto dentro la card, ma l'arrivo è un foglio: da un foglio lo zoom non c'è (§4.1).
- Card del fascicolo, «Continua» → `fascicolo/index`: **push** (pagina lunga, voci da compilare).
- «Prenota guida» (CTA o riga) → `booking-flow` → `booking-day` / `booking-slots` / `booking-review`:
  **fogli** (già v2). Prenotata → quadratino «È tua» e chiusura della pila.
- Card / riga crediti finiti → `credits-needed`: **foglio** (clay → v2 in fase 5).
- Card pausa: nessuna apertura (si sblocca in segreteria; la frase lo dice).
- Posto liberato (card, card piccola o riga) → `slot-offer`: **foglio** (già v2, tavola 64).
- Riga «Prossime N ore» → `last-minute`: **foglio** (clay → v2 in fase 5).
- Riga guida di gruppo con posti / «Guide di gruppo» → `group-lesson-invites`: **push** (elenco lungo;
  clay → v2 in fase 5, `PushPage`).
- «Sarai assente questa settimana?» → nessuna apertura: scrive e conferma con l'avviso.
- «Chiama Marco» → telefono di sistema.
- Campanella → `notifications`: **push** (pagina lunga; già v2).
- Avviso del limite settimanale dopo una prenotazione → `news`: **foglio** (clay → v2 in fase 5).
- Passaguida richiesto su una guida («Sostituzione richiesta») → `lesson-detail` come sopra.
- AWAITING / TEORIA: card fascicolo come sopra; «Continua a studiare» → `quiz-session` (schermo intero,
  com'è); «Tutti gli argomenti» → `quiz-chapters` **push**; simulazione → `quiz-session`.
- PATENTATO: nessuna apertura.
