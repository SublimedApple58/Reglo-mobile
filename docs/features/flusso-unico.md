# Flusso unico: registrazione, fascicolo e attesa della conferma (10/12/2026)

Decisioni di Tiziano del 10/12/2026. **Vale solo con il modulo «Gestionale» acceso**: a modulo spento la registrazione e la home sono quelle di sempre (REG-961; test «a modulo spento i passi della registrazione sono quelli di sempre» in `tests/dossier/enrollment.test.ts`).

## Cosa vede l'allievo

1. **«Chi sei»** — la registrazione di sempre (`SignupFlow`, [registrazione.md](registrazione.md)): codice, autoscuola, nome, email, cellulare, password, nascita, patente, disponibilità, «Tutto giusto?». La linea di avanzamento conta già i passi dei documenti e c'è la X («Continua dopo» / «Annulla la registrazione»).
2. **L'account nasce a «Tutto giusto?»**, poi non si va alla home ma in `app/iscrizione`: benvenuto «Eccoti, Sara!» a pagina piena (piano 009, anteprima 01: momento v2 `Moment`, festa 170, logo accanto al nome «ti dà il benvenuto», coriandoli B, «Andiamo» nera) e **«I tuoi documenti»**, uno dopo l'altro sulla stessa linea: tessera sanitaria, documento, residenza, **la tua foto**, **la tua firma**, certificato medico («Più tardi»), genitore (minorenni), contratto.
3. **«In attesa di conferma»** (REG-865, il cancello; pagina piena dal piano 008, tavola 9, 11/12/2026): finiti i passi l'allievo **non entra nella home** finché la segreteria non approva il fascicolo. Aspetta su `WaitingRoom`, **un momento v2 a pagina piena** (`Moment`, piano 009, anteprime 08–10) senza card né elenco: al centro l'icona 3D 170 (l'icona del passo che manca; la clessidra in verifica, senza coriandoli; l'icona del passo da rifare), il titolo («Manca solo il certificato» / «Fascicolo inviato» / «Rifai la foto»), la riga col **logo dell'autoscuola accanto al nome** («… aspetta solo questo», «… lo sta guardando», «… ti chiede di rifarla»), poi la riga grigia («Poi il fascicolo parte da solo.», «Ti avvisiamo noi appena ha finito.», oppure le parole della segreteria tra « » + «Niente di grave, ci vuole un attimo.»), in fondo la CTA nera (`waiting-cta`) e il secondario «Vedi il fascicolo» (`waiting-dossier`) che apre il foglio `app/iscrizione/fascicolo.tsx` con «Da fare» e «Fatti» (`WaitingDossierRows`). «Esci» diretto in alto a sinistra (`waiting-exit`, poi l'avviso «Vuoi davvero uscire?»); tirando giù si rilegge. Niente timeline a tre pallini né testi doppi.
4. **«Da sistemare»**: la segreteria rimanda indietro una voce con motivi e nota. Card protagonista con la voce, la frase della segreteria e una CTA che dice cosa fare («Rifai la foto»); nel passo la frase sta sotto la foto da rifare; nell'elenco la voce ha «Da rifare» in nero, senza ripetere il motivo. Nessun colore di attenzione: niente ambra, fili, barrette o riquadri. Più voci = in fila. Alla fine «Sistemato», senza festa. Per chi è già nella home (approvato) la stessa card sta al posto di «Il tuo fascicolo».
5. **Approvazione**: «Ci siamo, Sara!» (piano 009, anteprima 05: `Moment` con le chiavi 170, logo e nome dell'autoscuola, «Ti ha accolto. Si parte.», coriandoli B), «Entra» → la home nella fase decisa dall'autoscuola (anche «In attesa»). Se l'autoscuola lo lascia in fase «In attesa», la home (`AllievoAwaitingScreen`) non dice più «deve solo attivare il tuo accesso» ma «Sei dei nostri, Sara · Il tuo fascicolo è approvato…»: non è la stessa attesa di prima. Dal piano 008 (tavola 10) questa home è **calda** (`src/screens/allievoHome/WarmHome.tsx`, montata in `AllievoAwaitingScreen` quando il fascicolo è approvato e non c'è niente da sistemare): copertina «strada calda» che sfuma, volto in alto a destra, «Ciao, Sara» col logo dell'autoscuola, card «Il tuo percorso» (Iscrizione fatta, Teoria adesso, Foglio rosa e Patente spente in grigio) e la riga «Il tuo fascicolo · Completo ›».
6. **Rientro** («Rieccoti, Sara»): `Moment` col timbro grigio (un'icona sola), quanti passi mancano e da dove si riparte («Ripartiamo dal documento.»); CTA «Continua» (Tiziano 15/12/2026). Nella registrazione, nel primo accesso e nell'onboarding il «Rieccoti» del rientro è lo stesso momento a tutta pagina sopra il guscio (`FlowProvider intro` o `runMoment({ resume: true })`): resta finché non si tocca «Continua».

Stesso percorso dopo il **Primo accesso** col telefono e dopo il primo ingresso con email e password (account creato dall'autoscuola).

## Ripresa

| Momento | Dove stanno i dati | Riaprendo l'app |
|---|---|---|
| Prima dell'account | bozza sul telefono (`FlowPersist`, 30 giorni, mai la password) | l'app riapre da sola la registrazione («Rieccoti»), solo se l'autoscuola del codice ha il modulo |
| Dopo l'account | sul server, passo per passo | `app/iscrizione`: «Rieccoti» e il primo passo che manca; dopo «Continua dopo» si apre «In attesa di conferma» |
| Dentro il passo del documento | foto già scattate in una cartella privata dell'app (`identityDraftStore`), cancellate al salvataggio | il davanti già fatto c'è ancora |
| Telefono nuovo | server | dopo «Accedi» il cancello porta su «In attesa di conferma» (o la card in home per chi non ha il cancello) |

## Come funziona

- **Caricamento e foglio del fascicolo (piano 009, fase 8)**: mentre si legge il fascicolo `EnrollmentFlow` mostra lo scheletro v2 con la forma del passo (`SkeletonPulse` + `Bone`: titolo su due righe, riga grigia, riquadro 190, barra vuota e CTA), che se ne va con una dissolvenza di 160 ms. «Vedi il fascicolo» dall'attesa apre `iscrizione/fascicolo` = `FormSheet` v2 con le righe tipo Profilo (`WaitingDossierRows`: icona a linea, in «Da fare» solo la voce, nei «Fatti» il valore grigio, niente chevron).
- **Chi decide dove si sta** — `AuthGate` (`app/_layout.tsx`): ordine manutenzione → onboarding → **iscrizione** → tab. Si sta in `app/iscrizione` se c'è il segno «iscrizione in corso» (`enrollmentStore`, AsyncStorage: utente, passi di «Chi sei», attesa, pausa) **oppure** il fascicolo dice `gate: "pending_review"`. Su un telefono senza cache il velo di caricamento resta finché il fascicolo non arriva (max 1,5 s), così chi è in attesa non vede la home.
- **`EnrollmentFlow`** (`src/screens/enrollment/`): il centro. `enrollmentOpening` (puro) sceglie fra benvenuto, passi, «Rieccoti», attesa, festa, uscita. `StepsRunner` fa una corsa di passi (il contenuto esce, il guscio resta, la linea continua). In attesa il fascicolo si rilegge ogni 20 s e a ogni push.
- **I passi** (`src/fascicolo/steps/*`) non sanno dove sono: `useDossierExit` dà `done` / `leave` / `close`; da soli (da «Il tuo fascicolo») tornano indietro come prima, in fila vanno al passo dopo. `DossierStepShell` legge linea, verso e motivo dal contesto (`dossierFlow.tsx`).
- **Quali passi**: `enrollmentPlan(items)` dal fascicolo del server (quelli salvati non si rifanno). «Foto e firma» è una voce sola e due schermate.
- **Foto**: la foto profilo È la fototessera (il server ne ritaglia la variante Portale): `PhotoStep` con sagoma, tre regole, «Va bene così?». Se è adatta lo decide la segreteria (REG-865); niente AI né controlli sul telefono.
- **Voci rimandate**: `items[].redo` → `dossierFixes` / `fixSentence` / `fixCta` (`src/fascicolo/redo.ts`). Si chiudono da sole quando l'allievo rifà la voce con le API di sempre.
- **Push** (`DossierRedoPush`): `fascicolo_redo` rilegge il fascicolo e, al tocco, apre i passi da rifare; `fascicolo_approved` e il cambio di fase rileggono il cancello.
- **Momenti** (piano 009, fase 6): tutti `Moment` (`components/v2/Moment.tsx`, design-system §3.4): Eccoti, Rieccoti, Inviato (busta), Sistemato (timbro), Ci siamo (chiavi), Fatto (trofeo) / A posto così (timbro grigio), sala d'attesa, `fascicolo-fatto`; coriandoli `ConfettiBurst` (scelta B). Tolti `Celebration.tsx` e `WarmMoments.tsx`. Fine registrazione / primo accesso / onboarding: `runWelcome` (`src/flow/welcome.ts`).

## Backend (`reglo`)

- `student-register/check` e `first-access/start` rispondono `gestionale` (in staging dal 10/12).
- `GET /api/autoscuole/me/fascicolo`: `items[].redo`, `gate`, `approvedAt` — contratto e server di REG-865 (`reglo/docs/features/`, in sviluppo il 10/12). Senza quei campi l'app si comporta come prima: nessuna attesa, nessuna voce rimandata.

## Test

`npm run test:dossier` (`enrollment.test.ts`: passi, linea, cancello; `redo.test.ts`: voci rimandate), `npm run test:flow`.

## Da provare su un telefono vero

Fotocamera frontale con l'ovale e scanner dei documenti (sul simulatore non ci sono), foto del documento tenute a metà, tocco sulla push ad app chiusa, Primo accesso col telefono, Android.

## Giro del 10/12 pomeriggio (decisioni di Tiziano dopo la build 33/30)

- **«Salva» del passo rimandato**: nei passi con dati già salvati (documento d'identità, certificato medico, permesso e documenti in più) «Salva» si accende solo se è cambiato qualcosa (`identityChanged`, `medicalChanged`, `extraChanged`): rimandare gli stessi dati non chiuderebbe la richiesta sul server. Vale solo quando il passo è stato rimandato (`flow.notice`).
- **Permesso di soggiorno e documenti in più** (`ExtraDocumentStep`, `src/fascicolo/extraDocument.ts`): passo di caricamento vero, disegnato come il documento d'identità. Il permesso (`residence_permit`: davanti, dietro, numero, scadenza) entra nel percorso dopo il documento quando il fascicolo lo chiede (voce `identity_document`, campo `residencePermit`), si apre anche da solo (`home/fascicolo-permesso`) e si rifà da «Da sistemare». I documenti in più (`other:<chiave>`) hanno il passo con la loro chiave (`EnrollStep`), solo foto; arrivano da `extraDocuments` del fascicolo (contratto REG-965, già su staging: `todo` = da ricaricare con `redo`, `review` = in verifica; `extraRedos()` in `src/fascicolo/redo.ts` li porta nella card «Da sistemare») e compaiono come righe nell'elenco del fascicolo e in «In attesa di conferma».
- **Elenco notifiche**: `fascicolo_redo` («Una cosa da rifare», sottotitolo = `data.message`, il tocco apre i passi da rifare) e `fascicolo_approved` («Fascicolo approvato»). L'app li dichiara in `supports` e, all'arrivo della push, rilegge l'elenco dal server (`notificationEvents.requestRefresh`): la riga arriva dal recupero di `GET /api/autoscuole/notifications`, col suo id.
- **Approvare con voci aperte non è possibile** (lo impedisce il web): la card «Il tuo fascicolo · Continua» dopo l'approvazione resta nel codice ma non dovrebbe più comparire.
- **Il motivo della segreteria** (Tiziano, 10/12: il riquadro giallo con la barretta è bocciato): una frase sola in tipografia, motivi e nota di seguito (`fixSentence`: «L'immagine è tagliata. Il retro è tagliato in basso.»). Nella card «Da sistemare» sta sotto il nome della cosa; nel passo la mette il passo stesso con `<RedoReason />` (`DossierStepShell`), sotto la foto da rifare, solo sulla prima schermata del passo. Niente riquadri, barrette, titolo e sottotitolo, né «Nome, dall'autoscuola:» davanti. La foto rimandata non ha la spunta nera: al suo posto il tondo bianco con la freccia «rifai» (`DocSlot redo`); la spunta torna sulla faccia rifatta.
- **Riquadri delle foto** (`DocSlot`): fotografato = sempre la miniatura vera, ritagliata nel formato del documento; mentre l'indirizzo arriva, skeleton. Mai un'icona o un disegno come segnaposto. Vuoto = card bianca col «+» e le due azioni sotto («Fotografa…» nera, «Scegli dalla libreria» secondaria) nel documento d'identità, nel permesso e nei documenti in più.
- **Dati freschi nei passi con foto**: documento, permesso/documenti in più e certificato partono dalla cache e si riallineano alla risposta fresca del server (`refetchOnMount: 'always'`), a meno che l'allievo abbia già cambiato qualcosa. Gli indirizzi delle foto durano 5 minuti e la cache può essere quella di prima di un rimando.
- **Riga rimandata**: se nella voce del documento è stato rimandato solo il permesso, la riga si chiama «Permesso di soggiorno» (`redoRowTitle`).
- **Auto rossa**: non compare più in nessuna schermata del flusso (regola in `docs/design-system.md` §0.13). Resta solo nel momento di pausa della registrazione a modulo spento (`FlowShell` REG-819), in attesa di un ok.

## Stati coerenti (10/12 sera)
- Un solo conto ovunque (`studentProgress`): «In verifica» e «aspetta il genitore» contano come fatti, quindi «mancano N» = le righe di «Da fare».
- «Da fare» = solo ciò che tocca all'allievo; «In verifica» sta in «Fatti» (fascicolo e attesa). Le voci rimandate stanno solo nella card «Da sistemare», mai anche come riga.
- Attesa con cancello approvato e qualcosa da rifare: titolo «Una cosa da sistemare», campanella, card senza testata, niente «approvato». «Il tuo fascicolo è approvato» solo a fascicolo chiuso.
- Senza cancello: «Prima tocca a te» se resta qualcosa, «La tua parte è fatta» se no. Primo passo del percorso = «Iscrizione».
- Dall'attesa approvata il fascicolo non ha una riga d'ingresso: lo apre la card o la notifica.
