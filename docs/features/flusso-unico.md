# Flusso unico: registrazione, fascicolo e attesa della conferma (10/12/2026)

Decisioni di Tiziano del 10/12/2026. **Vale solo con il modulo «Gestionale» acceso**: a modulo spento la registrazione e la home sono quelle di sempre (REG-961; test «a modulo spento i passi della registrazione sono quelli di sempre» in `tests/dossier/enrollment.test.ts`).

## Cosa vede l'allievo

1. **«Chi sei»** — la registrazione di sempre (`SignupFlow`, [registrazione.md](registrazione.md)): codice, autoscuola, nome, email, cellulare, password, nascita, patente, disponibilità, «Tutto giusto?». La linea di avanzamento conta già i passi dei documenti e c'è la X («Continua dopo» / «Annulla la registrazione»).
2. **L'account nasce a «Tutto giusto?»**, poi non si va alla home ma in `app/iscrizione`: benvenuto «Eccoti, Sara» (auto, icone 3D, coriandoli) e **«I tuoi documenti»**, uno dopo l'altro sulla stessa linea: tessera sanitaria, documento, residenza, **la tua foto**, **la tua firma**, certificato medico («Più tardi»), genitore (minorenni), contratto.
3. **«In attesa di conferma»** (REG-865, il cancello): finiti i passi («Inviato, Sara») l'allievo **non entra nella home** finché la segreteria non approva il fascicolo. Aspetta su `WaitingRoom`: la scena con l'auto, i tre momenti (tu → l'autoscuola controlla → ti dà il via), lo stato di ogni voce. Da lì completa quello che manca («Continua») e sistema le voci rimandate.
4. **«Da sistemare»**: la segreteria rimanda indietro una voce con motivi e nota. Card protagonista con la voce, il motivo per esteso, la nota e una CTA che dice cosa fare («Rifai la foto»); nel passo il motivo è in cima; nell'elenco la voce ha parola e punto in ambra (`ATTENTION`, l'unico colore di attenzione, mai fondi né pillole). Più voci = in fila. Alla fine «Sistemato», senza festa. Per chi è già nella home (approvato) la stessa card sta al posto di «Il tuo fascicolo».
5. **Approvazione**: «Ci siamo, Sara!» con trofeo e coriandoli (la festa vera), «Entra» → la home nella fase decisa dall'autoscuola (anche «In attesa»). Se l'autoscuola lo lascia in fase «In attesa», la home (`AllievoAwaitingScreen`) non dice più «deve solo attivare il tuo accesso» ma «Sei dei nostri, Sara · Il tuo fascicolo è approvato…»: non è la stessa attesa di prima.
6. **Rientro** («Rieccoti, Sara»): scena viva con l'auto e le icone (`ResumeMoment`), quanti passi mancano e da dove si riparte («Ripartiamo dal documento.»). Nella registrazione solo col modulo acceso (`FlowShell momentStage`).

Stesso percorso dopo il **Primo accesso** col telefono e dopo il primo ingresso con email e password (account creato dall'autoscuola).

## Ripresa

| Momento | Dove stanno i dati | Riaprendo l'app |
|---|---|---|
| Prima dell'account | bozza sul telefono (`FlowPersist`, 30 giorni, mai la password) | l'app riapre da sola la registrazione («Rieccoti»), solo se l'autoscuola del codice ha il modulo |
| Dopo l'account | sul server, passo per passo | `app/iscrizione`: «Rieccoti» e il primo passo che manca; dopo «Continua dopo» si apre «In attesa di conferma» |
| Dentro il passo del documento | foto già scattate in una cartella privata dell'app (`identityDraftStore`), cancellate al salvataggio | il davanti già fatto c'è ancora |
| Telefono nuovo | server | dopo «Accedi» il cancello porta su «In attesa di conferma» (o la card in home per chi non ha il cancello) |

## Come funziona

- **Chi decide dove si sta** — `AuthGate` (`app/_layout.tsx`): ordine manutenzione → onboarding → **iscrizione** → tab. Si sta in `app/iscrizione` se c'è il segno «iscrizione in corso» (`enrollmentStore`, AsyncStorage: utente, passi di «Chi sei», attesa, pausa) **oppure** il fascicolo dice `gate: "pending_review"`. Su un telefono senza cache il velo di caricamento resta finché il fascicolo non arriva (max 1,5 s), così chi è in attesa non vede la home.
- **`EnrollmentFlow`** (`src/screens/enrollment/`): il centro. `enrollmentOpening` (puro) sceglie fra benvenuto, passi, «Rieccoti», attesa, festa, uscita. `StepsRunner` fa una corsa di passi (il contenuto esce, il guscio resta, la linea continua). In attesa il fascicolo si rilegge ogni 20 s e a ogni push.
- **I passi** (`src/fascicolo/steps/*`) non sanno dove sono: `useDossierExit` dà `done` / `leave` / `close`; da soli (da «Il tuo fascicolo») tornano indietro come prima, in fila vanno al passo dopo. `DossierStepShell` legge linea, verso e motivo dal contesto (`dossierFlow.tsx`).
- **Quali passi**: `enrollmentPlan(items)` dal fascicolo del server (quelli salvati non si rifanno). «Foto e firma» è una voce sola e due schermate.
- **Foto**: la foto profilo È la fototessera (il server ne ritaglia la variante Portale): `PhotoStep` con sagoma, tre regole, «Va bene così?». Se è adatta lo decide la segreteria (REG-865); niente AI né controlli sul telefono.
- **Voci rimandate**: `items[].redo` → `dossierFixes` / `fixNotice` / `fixCta` (`src/fascicolo/redo.ts`). Si chiudono da sole quando l'allievo rifà la voce con le API di sempre.
- **Push** (`DossierRedoPush`): `fascicolo_redo` rilegge il fascicolo e, al tocco, apre i passi da rifare; `fascicolo_approved` e il cambio di fase rileggono il cancello.
- **Feste** (`components/fascicolo/Celebration.tsx`): `WelcomeMoment`, `DoneMoment`, `CalmMoment`, `Confetti` (una caduta sola, niente rimbalzi, `ReduceMotion.Never`).

## Backend (`reglo`)

- `student-register/check` e `first-access/start` rispondono `gestionale` (in staging dal 10/12).
- `GET /api/autoscuole/me/fascicolo`: `items[].redo`, `gate`, `approvedAt` — contratto e server di REG-865 (`reglo/docs/features/`, in sviluppo il 10/12). Senza quei campi l'app si comporta come prima: nessuna attesa, nessuna voce rimandata.

## Test

`npm run test:dossier` (`enrollment.test.ts`: passi, linea, cancello; `redo.test.ts`: voci rimandate), `npm run test:flow`.

## Da provare su un telefono vero

Fotocamera frontale con l'ovale e scanner dei documenti (sul simulatore non ci sono), foto del documento tenute a metà, tocco sulla push ad app chiusa, Primo accesso col telefono, Android.
