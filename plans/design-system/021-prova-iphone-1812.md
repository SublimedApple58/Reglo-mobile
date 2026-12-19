# 021 — Segnalazioni dalla prova di Tiziano sulla build iPhone (18/12/2026 notte)

Fonte: `/tmp/hiro-anteprime/prova-iphone-1812/segnalazioni.md` (copia in `~/Developer/reglo/.hiro-backup/021/`).
Priorità: 1) fluidità, 2) esperienza utente, 3) design identico ad Airbnb. Tutti i ruoli (allievo, istruttore,
titolare, titolare-istruttore). Worktree `ui-v2-maplibre`, branch `feat/ui-v2-maplibre`, commit solo locali: mai push,
OTA o eas. Il repo `reglo` si legge, non si tocca. Un solo simulatore e un solo Metro; `uptime` prima di partire.
Anteprime ritagliate in `/tmp/hiro-anteprime/prova-iphone-1812/` (HIRO_SHOT), senza scritte di debug. Ogni transizione
toccata si verifica a fotogrammi col bundle di produzione.

## Fasi (ordine di lavoro deciso da Hiro)
1. **(punto 5) Allievo E2E su staging non vede giorni prenotabili**: diagnosi su dati e config di staging
   (disponibilità e assegnazione dell'istruttore, regole dell'autoscuola, crediti, categoria, finestra, fuso, filtri
   dell'app). Se è un bug del backend/web: STOP e rapporto a Hiro per «Sviluppo Reglo». Se è del mobile: fix qui.
2. **(punto 1) Agenda «Tutti» sempre navigabile mentre carica**: capire perché il primo passaggio blocca ~3 s e
   perché è lento; prima la settimana visibile, poi le vicine a scalare; blocchi guida in dissolvenza morbida e
   veloce. Misura a video prima e dopo.
3. **(punto 8) Splash nativa nuova e passaggio senza salti**: all'apertura c'è ancora la splash vecchia invece di
   quella decisa nel piano 007 fase 8 (logo Reglo grigio piccolo, 70 pt, su bianco: `assets/splash/
   reglo-splash-airbnb.png`, già in `app.json` → `expo-splash-screen`; commit `050a041`, `a8e1ade`). Causa trovata il
   19/12: `ios/` è ignorato da git e generato il 13/12, quindi `SplashScreenLogo.imageset` ha le immagini vecchie e la
   build le incorpora. Si rigenera la splash nativa (iOS e Android) dall'asset deciso, si verifica che sia identica
   al primo fotogramma del caricamento in JS e che il passaggio splash → prima schermata non abbia salti (video a
   fotogrammi). Serve una build nativa per vederla: niente OTA.
4. **(punto 4) Allievi, ricerca**: comparsa della barra di ricerca veloce e morbida (nativa iOS / Airbnb), barra
   rifatta con spazi e divider dell'header al posto giusto. Istruttore e titolare-istruttore. Anteprima, poi codice.
5. **(punto 2) Agenda, guide di gruppo**: via il simbolo a graffetta in alto a destra dei blocchi.
6. **(punto 7) Auto 3D**: la vecchia icona dell'auto sostituita ovunque con quella nuova già rigenerata (grep di
   tutti gli usi).
7. **(punto 6) Profilo allievo «Tu»**: categoria di patente e istruttore assegnato in righe discrete stile Airbnb.
   Prima una riga di piano (fonte dati, API, più categorie / nessun istruttore).
8. **(punto 3) Icone 3D di Road**: riuso di quelle nuove della web app e di Teoria/Quiz; tavola HIRO_SHOT con il nome
   di quelle da rigenerare e STOP per l'ok di Hiro; poi Gemini (metodo §1.6, `usa_il_mac` a controllo completo, una
   chat nuova per icona), ritaglio trasparente e sostituzione.

## Stato
- **Fatto**:
  - **Fase 1 CHIUSA (19/12 ~00:40): configurazione dei dati di staging, NON un bug** (né backend né mobile). Query in
    sola lettura sul DB di staging (script `stg-ro.sh` nello scratchpad: controlla l'host `rapid-firefly`, sessione
    `default_transaction_read_only`). «Allievo E2E» (`allievo@reglo.it`, user `ba6a688d…`) è iscritto a DUE
    autoscuole: «Autoscuola Reglo» (`655e408a…`, dal 24/06) e «Reglo E2E» (`2a8fb04d…`, dal 13/10). La sua
    `activeCompanyId` è **Reglo E2E**: lì gli istruttori («Istruttore E2E» `a235ba53…`, «Istruttore occupato
    REG608») non hanno NESSUNA disponibilità (0 righe di `AutoscuolaWeeklyAvailability`, 0 eccezioni per giorno,
    0 settimane pubblicate, 0 slot futuri) e l'allievo non ha istruttore assegnato. Il calcolo
    `getDateAvailabilityMap` (staging `a4036e7e`) per ogni giorno chiede la disponibilità all'istruttore → nessuna →
    tutti i giorni `false`. La disponibilità che vede Tiziano è quella di Istruttore E2E (in agenda «Chiara
    Marino») in **Autoscuola Reglo**, lun-ven, dove l'allievo è assegnato proprio a lei e la sua `activeCompanyId`
    di istruttore è quella. Il resto della configurazione di Reglo E2E non blocca (B manuale con veicoli B attivi,
    cutoff spento, `bookingMinStartDate` nullo, fascia ristretta spenta, `bookingBlocked` falso).
    Rimedi possibili (scritture su staging, NON fatti: decide Hiro): riportare l'`activeCompanyId` dell'allievo su
    Autoscuola Reglo (come per le prove Passaguida, poi uscire e rientrare), oppure dare una disponibilità a
    Istruttore E2E in Reglo E2E.
  - **Rimedio applicato (19/12 ~00:30, decisione di Tiziano via Hiro)**: UNA scrittura su staging, `User.activeCompanyId`
    di `ba6a688d-c22d-467e-a218-9112dca72555` da Reglo E2E (`2a8fb04d…`) ad Autoscuola Reglo
    (`655e408a-72f4-4595-839b-9b92b1170d9e`), in transazione con guardia sul valore vecchio e su 1 riga; host
    `rapid-firefly` controllato prima, riletto dopo. Nient'altro toccato. Sull'app l'allievo deve uscire e rientrare
    (o ricaricare) perché la sessione prenda l'autoscuola nuova.
  - **Chi lo rispostava** (sola lettura di `reglo` `origin/staging`): NON la CI. Lo smoke E2E (`.github/workflows/
    web-tests.yml`) ha `E2E_COMPANY_ID` = Autoscuola Reglo e sceglie l'autoscuola con l'header `x-reglo-company-id`
    senza cambiare quella attiva (`playwright.config.ts`). Il colpevole è `scripts/seed-e2e.ts` (`pnpm
    seed:e2e:staging`): a ogni esecuzione fa `user.update({ activeCompanyId: company.id })` su Reglo E2E per tutti e
    tre gli utenti E2E (titolare, istruttore@, allievo@). Se qualcuno lo rilancia su staging l'allievo torna a non
    vedere giorni prenotabili. Da girare all'altra chat (`reglo`): lo script non dovrebbe cambiare l'autoscuola
    attiva di utenti già in un'altra autoscuola.
  - **Fase 2 CHIUSA (19/12 ~01:15)**. Causa: non la rete (su staging «Tutti» = 32 guide in 0,5-1,7 s) ma il thread
    JS fermo 3-4 s a partire dall'arrivo dei dati di «La mia», col tocco su «Tutti» in coda (misurato in Release
    sul simulatore). I colpevoli: una superficie di tocco del fantasma per ogni spazio libero (`GridBookableWindow`,
    fino a 150 `GestureDetector` ricreati a ogni disegno), e identità instabili (elenco istruttori, ordine,
    `loadData` nel menu, gestori) che ridisegnavano gli 8 menu SwiftUI delle testate e tutte le colonne.
    Correzione: `GridBookableSurface` (una per griglia), `keepInstructors`, `instructorOrderKey`, `loadDataRef`,
    `useStableCallback`. Caricamento: settimana a schermo per prima (`weekFirst`), finestra intera dopo; l'altro
    ambito parte subito in parallelo. Video di verifica (bundle di produzione, avvio a freddo): «Tutti» al tocco
    già pieno e scorrevole, i gesti di Maestro passano a ~1 s l'uno (prima aspettavano 3-6 s il thread JS). Nota:
    a fine video il simulatore ha riavviato SpringBoard col carico del Mac a 26 (nessun crash di Reglo).
- **In corso**: fase 3 (splash). Fatto il 19/12 ~01:20: backup di `ios/` in `~/Developer/reglo/.hiro-backup/021/
  native-1912/`, poi `npx expo prebuild --platform ios --no-install` (senza `--clean`). Cambiati SOLO
  `SplashScreenLogo.imageset` (prima 300 pt, ora 70/140/210 px = 70 pt) e `SplashScreen.storyboard` (riquadro 70×70
  al centro, fondo bianco); Info.plist e pbxproj solo formattazione. `android/` non c'è nel worktree: si genera da
  `app.json` a ogni build, quindi è già giusto. Lato JS niente da cambiare: `src/utils/splash.ts` tiene la splash
  sopra finché l'app è disegnata e sfuma 250 ms; il velo `LoadingScreen` usa lo stesso PNG a 70 pt. Nessun file
  tracciato da git cambiato (ios/ è ignorato).
- **Fase 3: verifica rimandata (Hiro 19/12)**: niente build adesso. UNA sola build Release sull'iPhone di Tiziano a
  fine piano; lì si verificano splash e avvio a freddo (splash → prima schermata senza salti). Nota in CLAUDE.md
  (commit `0c92d23`).
- **Fase 5 CHIUSA (19/12, `0185230`)**: la «graffetta» era l'icona `link` (catena «portata con un collega»,
  REG-585) in alto a destra dei blocchi di gruppo E di esame in `WeeklyAgendaView`: tolta da entrambi (stessa
  regola). Il collega resta nel dettaglio aperto. `group-lessons.md` aggiornato.
- **Fase 6 BLOCCATA (19/12)**: l'auto 3D «nuova già rigenerata» non esiste da nessuna parte (tutti i rami e
  worktree di reglo-mobile: `auto-34-*` identici, md5 `3e63c964…`, ultima modifica REG-793; web app
  `public/images/road/cars` = stesse copie; ~/Downloads e backup: solo i riferimenti `~/Downloads/reglo-icone-hr/
  ref-auto-34-rosso.png` del piano 011 fase 10, mai fatta). L'auto in uso è `car34Art`/`carTopArt`
  (`src/road/markerArt.ts`, 10 tinte × 3/4 e dall'alto), stile «clay» con la L; la moto nuova
  (`icons3d-ai/moto`) è realistica Airbnb. Serve: il file da Tiziano, oppure il via a rigenerarla su Gemini (rossa,
  poi le tinte come §1.6 punto 4), che si può fare insieme alla fase 8 (tavola icone Road).
- **Fasi 4 e 7: anteprima pronta** `/tmp/hiro-anteprime/prova-iphone-1812/anteprime-4-7.png` (copia in
  `.hiro-backup/021/`). Fase 4: causa nel codice (`ClayNavBar` in `src/components/ClayLargeTitle.tsx`: barre
  scambiate con `key` + FadeIn/FadeOut di montaggio, filo a opacità piena di colpo, campo 48 in barra 56, pill
  tolte di colpo in `InstructorNotesScreen`); proposta: barre sempre montate, campo 40 che nasce dalla lente in
  220 ms, filo solo quando la lista passa sotto, titolo e pill chiusi con GrowIn. Fase 7: dati già nell'app
  (`useMyPhase` → `licenseCategory`/`transmission`; `useBookingOptions` → `assignedInstructorName`), una sola
  categoria (quella in corso), righe nascoste se il dato manca; varianti A (righe sotto la card, consigliata) e B
  (in testa a «La tua iscrizione»).
- **Risposte di Tiziano (19/12)**: fase 4 approvata; fase 7 variante A; fase 6 = la Fiat 500 rossa del capitolo 13
  della web app (`reglo/public/images/3d/chapters/chapter-13.png`, origin/staging), un file solo ovunque.
- **Fase 4 CHIUSA (19/12, `48fee17`)**: la lente la disegna `ClayNavBar`, che apre la ricerca da sola. Un valore
  0→1 sul thread UI (`search.progress` = `searchP` della schermata) muove campo, tondi, «Annulla», titolo grande e
  posto delle pill. Fuoco e `onActiveChange(true)` arrivano a movimento finito. I primi due video mostravano un salto
  di un fotogramma all'apertura, dovuto alla tastiera e al disegno React nello stesso istante. Il terzo e il quarto
  danno 60 fps in apertura e in chiusura; le pill rientrano solo a lista scesa. Doc: `notes.md`.
- **Fase 6 CHIUSA (19/12)**: `assets/icons3d-ai/auto{,@2x,@3x}.png` = chapter-13 web, ritagliata nella tela 80×65
  della vecchia auto. `car34Art(colore)` la restituisce per ogni colore, quindi tutti i 15 usi (Home allievo, righe
  e fogli guida, Veicoli, inviti Road, «Avvia», righe Road, eccezioni di prenotazione, `lessonArt`) prendono lo
  stesso file. Risposta per `car34Art`/`carTopArt`:
  - `car34Art` è sostituita;
  - le 10 tinte della 500 NON ci sono: vanno nella tavola della fase 8 (proposta: ricolore locale con
    `scripts/auto-colori.py` adattato, senza AI, come §1.6 punto 4);
  - la vista dall'alto della 500 (`carTopArt`, mappa di Road, 10 tinte) NON c'è: rossa da generare su Gemini, poi le
    tinte; nella tavola. Fino ad allora sulla mappa resta l'auto vecchia dall'alto;
  - nella tavola vanno anche le copertine `home-quartiere`/`guide-strada`, che hanno l'auto con la L dentro la
    scena.

  I file `assets/road/cars/auto-34-*` restano nel repo, non più usati. Doc: design-system §0 e «Auto 3D»,
  `impact-map.md`.
- **Fase 7 CHIUSA (19/12)**: `AboutLine` in `SettingsScreen.tsx`, due righe sotto la card in `GrowIn`, nascoste
  senza dato. Typecheck pulito. NON vista sul simulatore: l'account collegato è un istruttore, e passare a un allievo
  vuole un login (password). Da guardare nella build finale sull'iPhone, oppure con un login allievo se Hiro dà il
  via. Doc: `student-profile.md`.
- **Fase 8, tavola pronta (19/12)**: `/tmp/hiro-anteprime/prova-iphone-1812/tavola-road.png`, con una copia, le
  immagini e lo script delle tinte `tinte500.py` in `~/Developer/reglo/.hiro-backup/021/tavola-road/`. Le icone Road
  della web app (`public/images/road/`) sono quelle VECCHIE di ottobre: le nuove sono i capitoli di Teoria.
  - **Si riusano 8 capitoli**: precedenza (5), distanza (12), velocità (11), semaforo (7), parcheggio (16),
    slalom (9), frenata (25), copertina dell'esame (1).
  - **Da rigenerare su Gemini 12**: stop, rotonda, pedoni, specchietti, corsia, svolta (in alternativa il capitolo
    14), altro, bandiera, equilibrio, otto, partenza, copertina del piazzale.
  - **Auto e moto dall'alto** (mappa): da generare.
  - **Le 10 tinte della 500 di 3/4**: già fatte in locale, con ricolore e senza AI.
  - **Copertina `home-quartiere`**: ha l'auto con la L dentro la scena, si può rimandare.
- **Risposta di Tiziano sulla tavola (19/12)**:
  - riusare gli 8 capitoli, più il capitolo 14 per la svolta;
  - rigenerare le altre 11: stop, rotonda, pedoni, specchietti, corsia, altro (diversa dal pin, che è l'emblema di
    Road), bandiera, equilibrio, otto, partenza, copertina del piazzale;
  - generare la 500 rossa dall'alto (poi le 10 tinte col ricolore) e la moto dall'alto;
  - la copertina della Home allievo NON si rifà.

  Regole per Gemini: `usa_il_mac` a controllo completo, una chat nuova per icona e tab chiusa dopo. Se una
  generazione è ferma da più di 2 minuti si riprova in una chat nuova. Icone vive, colorate e ricche di dettagli
  (reference Airbnb §1.6), mai scure né da cartone, niente blu né scritte, PNG trasparente.
- **Fatto (19/12)**:
  - `96f0355`: le 10 tinte della 500 di 3/4 (`scripts/auto500-colori.py`, `car34Art` una riga per tinta).
  - `75e6f0d`: 9 capitoli negli stessi file Road (s-prec, s-dist, f-vel, f-sem, f-par, f-svo, yard-slalom,
    yard-frenata, exam/hero).
- **Generate su Gemini (19/12, 02:10-02:45)**: tutte e 13 al primo tentativo, una chat per icona.
  - Grezzi in `~/Developer/reglo/.hiro-backup/021/gemini/raw/` (nome = icona), prompt in `…/gemini/prompts/`.
  - Ritagli in `…/gemini/cut/`: `<nome>-fin{,@2x,@3x}.png` a 48 pt, il piazzale a 390 pt; le tinte in
    `cut/tinte-su/` (`auto-su-<colore>`, tela 30×46) e in `cut/tinte-moto-su/` (`scripts/moto-colori.py`).
  - Scontorno: `mask.swift` + `scontorna.py --pt 300` + `ritaglia.py`. Per i diorami dove Vision non trova il
    soggetto (corsia) c'è la maschera a soglia + `fill_holes` + erosione (`…/gemini/mkmask.py`); con l'inviluppo
    convesso restava un alone bianco.
  - Tavola: `/tmp/hiro-anteprime/prova-iphone-1812/tavola-road-generate.png`, con copia in
    `.hiro-backup/021/tavola-road/`.
- **Prossimo passo**: STOP per l'ok di Tiziano sulla tavola delle generate. Con l'ok:
  - copiare i ritagli negli stessi file di `assets/road/` (s-stop, f-rot, f-ped, f-spe, f-cor, f-alt,
    exam/bandiera, yard/*, yard/piazzale-hero), `cars/auto-su-*` e `motos/moto-su-*`;
  - documentare in design-system §1.6;
  - fare un commit locale.
  A fine piano, la build Release unica sull'iPhone di Tiziano: splash, avvio a freddo e Profilo allievo. Nota per chi
  fa build da un'altra cartella
  (`reglo-mobile/`, `release/*`): se `ios/` è del 13/12 va rigenerato allo stesso modo, sennò torna la splash vecchia.
- **Decisioni**: ordine delle fasi deciso da Hiro (5, 1, 8, 4, 2, 7, 6, 3: il punto 8, la
  splash, aggiunto il 19/12 come fase 3; le fasi dopo sono state rinumerate, ora sono 8). Fase 1: nessuna scrittura sui dati, poi (19/12) la
  sola scrittura dell'`activeCompanyId` decisa da Tiziano. Dal 19/12 (Hiro): a fine fase si passa da soli alla
  successiva senza aspettare il via, TRANNE quando servono anteprime di design (HIRO_SHOT) o la tavola delle icone.
  19/12: le fasi senza anteprima (5, 6) si fanno prima delle due con anteprima (4, 7), così le anteprime arrivano
  insieme e lo stop è uno solo.
- **File toccati**: questo piano; fase 2: `src/components/agenda/ghost.tsx`, `src/components/schoolDay/
  SchoolDayColumns.tsx`, `src/components/WeeklyAgendaView.tsx`, `src/screens/IstruttoreHomeScreen.tsx`,
  `src/hooks/useStableCallback.ts` (nuovo), `docs/features/giorno-della-scuola.md`.
