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
3. **(punto 4) Allievi, ricerca**: comparsa della barra di ricerca veloce e morbida (nativa iOS / Airbnb), barra
   rifatta con spazi e divider dell'header al posto giusto. Istruttore e titolare-istruttore. Anteprima, poi codice.
4. **(punto 2) Agenda, guide di gruppo**: via il simbolo a graffetta in alto a destra dei blocchi.
5. **(punto 7) Auto 3D**: la vecchia icona dell'auto sostituita ovunque con quella nuova già rigenerata (grep di
   tutti gli usi).
6. **(punto 6) Profilo allievo «Tu»**: categoria di patente e istruttore assegnato in righe discrete stile Airbnb.
   Prima una riga di piano (fonte dati, API, più categorie / nessun istruttore).
7. **(punto 3) Icone 3D di Road**: riuso di quelle nuove della web app e di Teoria/Quiz; tavola HIRO_SHOT con il nome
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
    Istruttore E2E in Reglo E2E. Sospetto da verificare: chi ha spostato l'allievo su Reglo E2E (smoke E2E della CI
    con `E2E_COMPANY_ID`?).
- **In corso**: niente.
- **Prossimo passo**: fase 2 (agenda «Tutti» del titolare): ricognizione di `SchoolDayColumns` / query della vista
  «Tutti» (quante settimane chiede, quale endpoint, cosa blocca lo scroll), video del primo passaggio «La mia» →
  «Tutti» col bundle di produzione, poi il piano della correzione.
- **Decisioni**: ordine delle fasi deciso da Hiro (5, 1, 4, 2, 7, 6, 3). Fase 1: nessuna scrittura sui dati.
- **File toccati**: solo questo piano.
