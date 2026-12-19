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
- **Prossimo passo**: build Release per il simulatore (o per l'iPhone di Tiziano) col via di Hiro: disco libero
  13 GB (la soglia indicata è 10-15 GB), carico ~15. Poi un video dell'avvio a freddo: splash → prima schermata,
  fotogrammi senza salti (logo stesso punto e misura del velo). Nota per chi fa build da un'altra cartella
  (`reglo-mobile/`, `release/*`): se `ios/` è del 13/12 va rigenerato allo stesso modo, sennò torna la splash vecchia.
- **Decisioni**: ordine delle fasi deciso da Hiro (5, 1, 8, 4, 2, 7, 6, 3: il punto 8, la
  splash, aggiunto il 19/12 come fase 3; le fasi dopo sono state rinumerate, ora sono 8). Fase 1: nessuna scrittura sui dati, poi (19/12) la
  sola scrittura dell'`activeCompanyId` decisa da Tiziano. Dal 19/12 (Hiro): a fine fase si passa da soli alla
  successiva senza aspettare il via, TRANNE quando servono anteprime di design (HIRO_SHOT) o la tavola delle icone.
- **File toccati**: questo piano; fase 2: `src/components/agenda/ghost.tsx`, `src/components/schoolDay/
  SchoolDayColumns.tsx`, `src/components/WeeklyAgendaView.tsx`, `src/screens/IstruttoreHomeScreen.tsx`,
  `src/hooks/useStableCallback.ts` (nuovo), `docs/features/giorno-della-scuola.md`.
