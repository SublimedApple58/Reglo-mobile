# 017 — Via a fascicolo incompleto, home e revoca (REG-981, mobile)

Decisione di Tiziano 17/12 15:10 (prende il posto di «fascicolo mai in home» del 17/12 mattina). Web e backend: altra
chat. Qui solo il mobile.

## Obiettivo
1. La segreteria dà il via anche col fascicolo incompleto: l'allievo entra e usa l'app.
2. In home (Pratica, Teoria, In attesa) capisce subito «ti mancano X» o «ti abbiamo rimandato X, rifallo»; «Prenota» resta.
3. La segreteria può revocare il via: l'app torna bloccata sul fascicolo, con un momento che spiega cosa è successo.

## Fasi
1. Anteprime con stati finti dichiarati (ANTEPRIMA-981), tavola in `/tmp/hiro-anteprime/reg-981/`, ok di Tiziano. ✅
2. Contratto e logica: tipi in `regloApi.ts`, adattatori puri (home, blocco, motivi solo-codice → dizionario),
   cancello con la revoca (`enrollmentOpening`), lettura del fascicolo che non fa più entrare su errore, push e
   elenco notifiche (`fascicolo_revoked`, `incomplete`), test puri.
3. Interfaccia definitiva: home Pratica/Teoria/In attesa dal contratto, schermata di blocco nel percorso
   (nota o motivo, più voci, guide), motivo della segreteria nel passo aperto dalla home; via tutto l'ANTEPRIMA. ✅
4. Verifica sul simulatore (backend reg-981 in locale se possibile, altrimenti mock), catture affiancate alla
   tavola approvata, doc (`docs/features/`), commit locale.

## Scala di priorità (proposta, fase 1)
1. Guida in corso/oggi/domani, esame entro 7 giorni (appuntamenti: non si perdono di vista).
2. «Rifai X» (rimandato dalla segreteria): l'unica cosa che può far togliere il via.
3. Prossima guida / esame più lontani.
4. «Ti mancano X»: mai sopra una guida; card piccola subito sotto la protagonista.
5. Momento vuoto / Prenota.
Sotto la protagonista al massimo UNA card del fascicolo (RowCard), il resto in righe. Tocco = push al passo a pagina intera.

## Stato
- **Fatto**: ricognizione (home Pratica/Teoria/In attesa, `DossierHomeEntry`, `WaitingRoom`, `Moment`).
- **Fatto (17/12 15:25)**: fase 1, 8 catture (staging, allievo in Pratica) e tavola
  `/tmp/hiro-anteprime/reg-981/tavola-reg981.png`; codice di anteprima NON committato (scenario in
  `src/fascicolo/anteprima981.ts`, script `/tmp/hiro-anteprime/reg-981/shot.sh <scenario> <file>`).
- **Fatto (17/12 15:32, giro 2)**: Tiziano ok su 1-4 e 6; rifatte 5 (titolo «Iscrizione accettata! Ora completa il
  fascicolo», via la riga di servizio, «Ti mancano 2 cose» come sezione) e 7 (revoca: l'icona è la voce, titolo
  «Rifai la foto e riparti», logo + «ha messo l'app in pausa», motivo, guide con le righe della home, CTA «Fai la
  foto»; tolti «Da sistemare» ripetuto, «Restano fissate…» e «Chiama»). Tavola rigenerata.
- **Fatto (17/12 15:35, giro 3)**: contratto API letto (`reglo-worktrees/reg-981/plans/gestionale/reg-981-contratto-api.md`,
  commit 1ad3e6c4, non su staging). Stati finti rifatti con la forma vera (`access` + `outstanding`) in
  `anteprima981.ts`; `homeStateOf(outstanding)` usa `dossierFixes`/`fixCta`/`fixSentence`. Revoca: legge `revokeNote`
  (al posto del motivo), senza nota il motivo della voce rimandata; cattura 8 = senza nota. Niente «senti la segreteria»
  (le guide restano).
- **Piano per il codice definitivo (dopo l'ok)**: tipi `DossierAccess`/`DossierOutstanding` in `regloApi.ts`; home =
  `access.status === 'inside' && outstanding.any` (le `waiting` non fanno card); AuthGate: `gate === 'pending_review'`
  + `access.status === 'revoked'` → /iscrizione stage `revoked` (`DossierPausedScreen`), `waiting_go` come oggi.
  Push: `fascicolo_approved` (anche `incomplete: true`) → rilegge il fascicolo, il tocco porta alla home;
  `fascicolo_revoked` (nuovo) → rilegge, il tocco porta alla schermata di blocco (la apre il cancello); inbox +
  `NotificationOverlay` + `?supports=…,fascicolo_revoked` (checklist `docs/features/notifications.md`). Va chiuso
  anche il buco di oggi: errore nella lettura del fascicolo = trattato come modulo spento (farebbe entrare un revocato).
- **Fatto (17/12 15:45)**: Tiziano ha approvato il giro 3. Backend locale: NO (la migrazione
  `20261218010000_reg981_dossier_revoke` andrebbe applicata a un DB condiviso, dev o staging): verifica con mock.
- **Fatto (17/12, fase 2)**: tipi `StudentDossierAccess`/`StudentDossierOutstanding` (+ `access?`/`outstanding?` sul
  fascicolo, motivi anche solo-codice) in `regloApi.ts`; `src/fascicolo/access.ts` puro (`dossierAccess`,
  `homeStateOf`/`homeDossierState`, `pausedState`, `stepOfItem`); `reasonLabel` + dizionario dei motivi in `redo.ts`
  (stesse frasi del server); `enrollmentOpening` con `revoked` (→ `waiting`, mai «Rieccoti»); `useMyDossier` non tratta
  più l'errore come «modulo spento» (solo 404/403) e l'AuthGate tiene il velo fino a 8 s mentre la lettura riprova
  senza cache; push `fascicolo_revoked` + `fascicolo_approved` in `DossierRedoPush` (rilegge, il cancello porta a home
  o blocco; via a app aperta su altra tab → home); inbox: kind nuovo, testi del contratto, tocco → home;
  `?supports=…,fascicolo_revoked`. Test `tests/dossier/access.test.ts` (13) + `test:dossier`/`test:home` verdi, tsc pulito.
- **Commit fase 2**: `1eeeb1f` (locale su `feat/ui-v2-maplibre`, non pushato).
- **Fatto (17/12 16:30, fase 3)**: il Mac si è riavviato alle 15:47 e `/tmp` è stato svuotato (tavola e script persi).
  Prima di togliere l'anteprima: stato ANTEPRIMA salvato nel ref locale `refs/hiro/anteprima-981` (mai in un ramo) e
  7 catture d'anteprima rigenerate in `/tmp/hiro-anteprime/reg-981/anteprima/`. Codice definitivo:
  - home Pratica (`AllievoHomeScreen`), Teoria e In attesa da `homeDossierState(useMyDossier().data)`; tolta la
    sostituzione della home con la `WaitingRoom` «fix»; In attesa con una cosa rimandata = «Una cosa da sistemare» di sempre;
  - `outstandingOf` in `access.ts`: server senza `outstanding` → lo si ricava dalle voci (test nuovo, 14 in access);
  - `DossierPausedScreen` su `PausedState`, legge da sé guide (`studentHistoryParams(user.id)`, chiave della tab Guide),
    «Esci» col conferma, pull-to-refresh; `LessonRow` senza `onAction` = sola lettura; in `EnrollmentFlow` la scena
    `waiting` mostra il blocco se `pausedState` c'è (CTA = tutte le voci in fila, riga = quella voce;
    `startPausedRun`), `enrollmentOpening` riceve davvero `revoked`;
  - motivo fuori dal percorso: `src/fascicolo/redoNotice.tsx` (`StepRedoNotice` nelle rotte foto/documento/permesso/
    tessera/certificato, `useRedoNotice` in `DossierStepShell` e nei passi);
  - via tutto ANTEPRIMA-981 (file, rotta, `Stack.Screen`, righe in 4 schermate).
  Verifica con mock locale `src/fascicolo/mock981.ts` (FORZATURA LOCALE, non committato, import tolto da `_layout`):
  catture affiancate in `/tmp/hiro-anteprime/reg-981/finale/` (1:1 tranne i chevron delle guide nel blocco). Visto
  anche: CTA del blocco → passo foto col motivo; via di nuovo → festa «Ci siamo»; «Rifai la foto» dalla home → passo
  col motivo. Su staging l'allieva Martina risulta oggi `pending_review` (non per REG-981: il backend non è su staging).
- **Commit fase 3**: `91d998b` (locale, non pushato). Differenze dalla tavola da dire a Tiziano: guide del blocco senza
  chevron; In attesa con la sola tab «Home» (vero comportamento della fase AWAITING).
- **Fatto (17/12, fase 4)**: doc REG-981 in `docs/features/flusso-unico.md` (sezione nuova), `fascicolo.md`,
  `notifications.md` e `docs/impact-map.md` (sezione Flusso unico). Le due differenze dalla tavola (chevron delle guide
  nel blocco, In attesa con la sola tab «Home») le ha portate Hiro a Tiziano. Commit locale, niente push né OTA.
- **Approvato (17/12, via Hiro)**: Tiziano ha approvato le catture finali, comprese le due differenze (guide del
  blocco senza freccia, In attesa con la sola tab «Home»).
- **Fatto (17/12, «Blocca app»)**: la revoca si chiama «Blocca app». Nella schermata di blocco «<Autoscuola> ha
  bloccato l'app» (prima «ha messo l'app in pausa»); titoli e CTA invariati, la push resta «Accesso sospeso»; nomi di
  file/componenti invariati (`DossierPausedScreen`, `pausedState`). Aggancio per le azioni rifiutate: `apiClient`
  riconosce `STUDENT_APP_BLOCKED` in `code`/`message` e avvisa `onAppBlocked`; `DossierRedoPush` rilegge il fascicolo
  → AuthGate → blocco. Catture affiancate (approvata | ora) in `/tmp/hiro-anteprime/reg-981/finale/pair-bloccata-{con,senza}-nota.png`.
- **Approvato (17/12, via Hiro)**: Tiziano ha approvato «ha bloccato l'app» (commit `32e42a2`).
- **Fatto (17/12, codice vero)**: contratto §6 → `{ success: false, code: "APP_BLOCKED", message }` su prenotazione,
  slot/giorni prenotabili, posti liberati, scambi, guide di gruppo. Logica pura in `src/services/appBlocked.ts`:
  `APP_BLOCKED` letto SOLO da `code`; mai sulle chiamate del fascicolo e dei documenti (`DOSSIER_PATHS`:
  `/api/autoscuole/me/fascicolo`, `/api/students/me/*`, `/api/documents/*`), così la rilettura non va in loop; al massimo
  un avviso ogni 5 s. Tolto `STUDENT_APP_BLOCKED`. Test `tests/dossier/app-blocked.test.ts` (4); `test:dossier` 82,
  `test:home` 15, tsc pulito.
- **Fatto (17/12 sera, prova vera su STAGING, senza mock)**: backend REG-981 su staging (main 9236b02e). Allieva
  Martina Caruso (allievo8, Pratica, 6 voci mancanti), web come titolare@reglo.it (tiziano.difelice@ non esiste su
  staging) con `x-reglo-company-id` di Autoscuola Reglo. Via a fascicolo incompleto → dentro, «Ti mancano 6 cose».
  «Blocca app» con nota → l'app resta in home finché non chiama il server (niente polling, voluto); «Prenota una guida»
  → «Cerca orari» → UN solo APP_BLOCKED (HTTP 400) nel log di Metro → schermata di blocco con «ha bloccato l'app» e la
  nota, guide «Le tue guide» in sola lettura senza freccia. Nessun loop. Quiz: Martina è in Pratica e non ha la tab
  Quiz (il link `…://quiz` non apre niente), quindi la prova è fatta col suo token: `POST /api/autoscuole/quiz/sessions`
  → `{"code":"APP_BLOCKED"}` HTTP 400; lato app passa dallo stesso `apiClient` (percorso non del fascicolo). Via di
  nuovo dalla scheda singola → la schermata di blocco (polling 20 s) porta alla festa «Ci siamo, Martina!» → «Entra» →
  home. Poi Martina rimessa com'era sul DB di staging (solo i 6 campi `dossier*` di CompanyMember e `enrolledAt` del
  caso, a NULL come nel backup `~/Developer/reglo/backups-reg981/`, una transazione, riletti). Catture in
  `/tmp/hiro-anteprime/reg-981/prova/`.
- **Fatto (prova staging, 2 bug trovati coi dati veri e sistemati)**: 1) chiave React doppia `tax` (dati anagrafici e
  codice fiscale aprono lo stesso passo) in schermata di blocco, «In attesa» e righe della home: ora ogni voce ha
  `key` = la voce del fascicolo (`PausedItem.key`, `DossierHomeState.missing[].key`), e «Comincia» passa i passi senza
  doppioni; test nuovo, `test:dossier` 83 ok, tsc pulito. 2) APP_BLOCKED a pannello «Prenota» aperto: le tab si
  smontano col pannello aperto e al rientro la capsula «Prenota una guida» mancava (`capsuleHidden` restava a 1):
  `BookingSearchHost` ora chiude il pannello quando si smonta.
- **Fatto (17/12 19:20, prova end-to-end del secondo fix su staging)**: via → home; pannello «Prenota» aperto →
  «Blocca app» dal web (nota «Prova REG-981 pannello.») → 21 dic → «Cerca orari» → un solo APP_BLOCKED → blocco; via di
  nuovo dalla scheda singola → festa → «Entra» → home CON la capsula «Prenota una guida», senza ricaricare l'app.
  Martina rimessa com'era (stessi campi, una transazione, riletti). Catture `prova/e2e-blocco.png`,
  `prova/e2e-home-capsula.png`. Doc: «voce ≠ passo» in `fascicolo.md`, pannello che si chiude al blocco in
  `flusso-unico.md`.
- **Da fare con la build nativa**: prova Android (niente emulatore ora: un solo simulatore alla volta sul Mac, c'è
  quello iOS). Il `message` di APP_BLOCKED è testo del server (da far decidere a Tiziano, l'app non lo mostra).
- **Prossimo passo**: nessuno nel piano: REG-981 mobile è finito in locale su `feat/ui-v2-maplibre`, esce con la build
  nativa (decide Tiziano quando). Script catture in
  `/tmp/hiro-anteprime/reg-981/` (`shot.sh <anteprima|-> <mock|-> <out> [url]`, `tap.sh`, `pair.py`, `solo.py`):
  per riusare i mock rimettere in `app/_layout.tsx` `import '../src/fascicolo/mock981'; // FORZATURA LOCALE MOCK-981`.
- **NON committare mai**: CLAUDE.md (modifiche altrui), `app/dev/*`, `src/utils/onboarding.ts` (FORZATURA LOCALE),
  `src/fascicolo/mock981.ts`, piani 003/005, `p1*.png`.
- **Residuo noto (fase 2)**: telefono nuovo, niente cache e niente rete per oltre 8 s → si entra (non si sa niente).
- **Da girare al backend**: l'esempio del contratto ha `reasons: ["face_not_visible"]`, il server vero manda
  `{code,label}`; l'app gestisce entrambi.
- **Decisioni**: tocco = push al passo (foto/scanner/firma non stanno in un foglio; la card non si allarga nel
  dettaglio, quindi niente zoom). Revoca = timbro del fascicolo, mai lucchetto/avviso (non deve sembrare un errore).
  Guide già prenotate nella revoca: restano (CONFERMATO dal contratto 17/12), in sola lettura; niente «senti la segreteria».
  Nella schermata di blocco le righe guida sono SENZA chevron e senza tocco (dal percorso /iscrizione non si aprono le
  schede delle tab: l'AuthGate riporterebbe indietro); piccola differenza dalla cattura 7, da dire a Tiziano.
  Blocco senza voci da fare (tutto in verifica o col genitore) = «In attesa di conferma» di sempre, e al via torna la
  festa «Ci siamo». Backend in locale NO: la migrazione `20261218010000_reg981_dossier_revoke` andrebbe su un DB condiviso.
  In attesa (fase AWAITING) la tab bar vera ha solo «Home»: l'anteprima mostrava tutte le tab perché forzava la schermata.
- **File toccati (fase 3)**: `src/fascicolo/access.ts`, `src/fascicolo/redoNotice.tsx` (nuovo),
  `src/screens/enrollment/DossierPausedScreen.tsx` (nuovo), `EnrollmentFlow.tsx`, `AllievoHomeScreen.tsx`,
  `AllievoTheoryHomeScreen.tsx`, `AllievoAwaitingScreen.tsx`, `allievoHome/PracticeHome.tsx`, `DossierHomeEntry.tsx`,
  `steps/DossierStepShell.tsx`, `steps/{ExtraDocument,IdentityDocument,MedicalCertificate,Signature}Step.tsx`, rotte
  `home/fascicolo-{foto,documento,permesso,tessera,certificato}.tsx`, `tests/dossier/access.test.ts`.
