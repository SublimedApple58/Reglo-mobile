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
   (nota o motivo, più voci, guide), motivo della segreteria nel passo aperto dalla home; via tutto l'ANTEPRIMA.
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
- **Prossimo passo**: fase 3. `EnrollmentFlow` scena `waiting` + `pausedState` → `DossierPausedScreen` (guide prossime
  da `useAppointments`, in sola lettura: dal percorso non si aprono le schede delle tab); home Pratica/Teoria/In attesa
  da `homeDossierState(useMyDossier)` (via l'`if (dossier && dossierToFix.length)` che sostituiva la home con la
  `WaitingRoom`); motivo nel passo aperto dalla home (`RedoReason` oggi legge solo `flow.notice`); poi togliere
  `anteprima981.ts`, la rotta `home/anteprima-981.tsx` e la sua `Stack.Screen`, e ogni riga ANTEPRIMA-981.
- **Residuo noto (fase 2)**: telefono nuovo, niente cache e niente rete per oltre 8 s → si entra (non si sa niente).
- **Aperto**: il passo aperto dal tocco (foto) non mostra ancora il motivo della segreteria in testa: da aggiungere
  nel codice definitivo.
- **Decisioni**: tocco = push al passo (foto/scanner/firma non stanno in un foglio; la card non si allarga nel
  dettaglio, quindi niente zoom). Revoca = timbro del fascicolo, mai lucchetto/avviso (non deve sembrare un errore).
  Guide già prenotate nella revoca: restano (CONFERMATO dal contratto 17/12), in sola lettura; niente «senti la segreteria».
- **File toccati (anteprima, non da committare così)**: `src/fascicolo/anteprima981.ts`, `homeModel.ts`,
  `PracticeHome.tsx`, `AllievoHomeScreen.tsx`, `AllievoTheoryHomeScreen.tsx`, `AllievoAwaitingScreen.tsx`,
  `RoleHomeScreen.tsx`, `DossierHomeEntry.tsx`, `DossierPausedScreen.tsx`, rotta `home/anteprima-981.tsx`.
