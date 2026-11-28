# REG-819 — Un unico percorso a passi (registrazione, primo accesso, onboarding)

> Stato (28/11/2026, notte): **tutti i task fatti e provati contro staging** — A (backend), B (motore e guscio), C (registrazione), settimana a riquadri, D (Primo accesso), E (onboarding a sessione aperta sul motore, bozza locale e rientro). Resta il rilascio: backend in produzione prima dell'app, poi OTA doppia, solo dopo l'ok di Tiziano. Scostamenti dal piano: una rotta per ingresso invece dello stack unico `app/percorso` (l'`AuthGate` non ha avuto bisogno di eccezioni); `first-access/start` risponde anche `availability.due`; il momento del rientro dice «Rieccoti» (non sappiamo se Bentornata o Bentornato); il rinvio della disponibilità a sessione aperta si scrive al salvataggio finale, non al tocco.
> Branch `feat/reg-819-onboarding-unico`, worktree `reglo-mobile-worktrees/reg-819` (e `reglo-worktrees/reg-819` per il backend).

## 1. Com'è oggi

### 1.1 Chi vede cosa

| Chi | Ingresso | Passi, nell'ordine | Dove si spezza |
|---|---|---|---|
| **Allievo che si registra da solo** | «Registrati come allievo» | **Processo 1** (`(auth)/signup`, 7 passi): codice → «È la tua autoscuola?» → nome → email → cellulare → password → «Tutto giusto?» / «Crea account». **Processo 2** (`app/onboarding`): patente → cambio → disponibilità (sette domande, un giorno alla volta). Poi home. | Sì, sempre. È il caso segnalato. |
| **Allievo iscritto dall'autoscuola col telefono** | «Primo accesso» | **Processo 1** (`(auth)/first-access`, 7 passi): numero → nome → email → password → data di nascita → disponibilità → «Tutto giusto?» → «Eccoti». **Processo 2** (`app/onboarding`): di nuovo la disponibilità, se al passo prima ha toccato «Configura in seguito». | Sì, quando rimanda la disponibilità (vedi 1.3). |
| **Allievo iscritto dall'autoscuola con email e password** («primo accesso normale») | «Accedi» | Dopo il login, un solo processo (`app/onboarding`): nome → email → cellulare → disponibilità → «Tutto giusto?» → «Eccoti». | No. È già un percorso unico. |
| **Allievo già attivo a cui manca un pezzo** | apertura dell'app | Una schermata sola: cellulare, oppure disponibilità (rinvio scaduto o ingresso in fase guide). | No (un passo solo, senza linea di avanzamento). |
| **Istruttore** | «Accedi» | Nessun percorso a passi. L'account nasce dal web (invito dello staff accettato sul web). Con più autoscuole: «Quale autoscuola?», una schermata. | — |
| **Titolare** | «Accedi» | Come l'istruttore: nessun percorso a passi in app. | — |

Altri processi a passi dell'app, non in sequenza con questi e quindi fuori dal perimetro: «Password dimenticata» (email → codice → password, già un processo solo) e «Associa istruttore» da QR (parte da un link, non segue nessun altro processo).

### 1.2 Perché la registrazione si spezza (tecnico)

1. «Crea account» in `SignupConfirmStep` chiama `signUp` → `POST /api/mobile/auth/student-register`. Il server crea utente, iscrizione e pratica e risponde con il token.
2. `applyAuthPayload` (`SessionContext`) legge subito `GET /api/mobile/me` e trova `onboarding.steps` = `license` (se l'autoscuola lascia la scelta) + `availability`.
3. La sessione diventa `ready`. L'`AuthGate` (`app/_layout.tsx`) vede degli step e fa `router.replace('/onboarding')`.
4. Lo stack `(auth)/signup` si smonta con il suo `SignupProvider`; nasce lo stack `app/onboarding` con un `OnboardingProvider` nuovo, che conta **solo i suoi** passi. La linea riparte da zero: da 7 su 7 a 1 su 2.

In più: il riepilogo «Tutto giusto?» arriva a metà del percorso vero; il momento «Eccoti» non c'è (nell'onboarding compare solo se c'è lo step `name`); patente e cambio sono due schermate ma contano come una posizione, quindi la linea resta ferma fra le due.

Sono tre implementazioni separate dello stesso disegno: tre provider (`SignupContext`, `FirstAccessContext`, `OnboardingContext`), tre stack, tre riepiloghi, tre conteggi dell'avanzamento. In comune hanno solo lo scheletro grafico `FirstAccessStepScreen`.

### 1.3 Perché si spezza il «Primo accesso»

Prima del login l'app non sa in che fase è l'allievo, quindi la disponibilità è sempre rimandabile. «Configura in seguito» non scrive nessun rinvio sul server (`first-access/complete` non lo prevede). Appena entrato, `/me` richiede lo step `availability`: bloccante se è in fase guide, rimandabile altrimenti. Risultato: «Eccoti», poi subito un'altra schermata di onboarding.

### 1.4 Cosa decide il server oggi

- `lib/autoscuole/student-onboarding.ts` → `buildOnboardingSteps`: nome / email / cellulare (profilo mai completato), `license` (registrato da solo senza patente), `availability` (bloccante in PRATICA, rimandabile in AWAITING/TEORIA, assente per chi ha finito).
- Per autoscuola: `licensePathMode` (REG-424: `fixed_default` = la patente la assegna l'autoscuola, lo step non esiste), fase di partenza dell'iscritto (REG-815), teoria attiva o no, durata minima della guida (regole di «Un orario preciso»).

## 2. Proposta

### 2.1 Un motore unico

Un solo modulo decide i passi; i tre ingressi smettono di essere tre flussi.

- **`buildSteps(ingresso, contesto)`**, funzione pura: riceve l'ingresso (`registrazione`, `primo-accesso`, `sessione`) e il contesto (impostazioni dell'autoscuola, cosa l'account ha già, step dovuti secondo il server) e restituisce **una lista ordinata di passi**. Ogni passo dichiara: chiave, schermata, se è obbligatorio o rimandabile, quanto pesa sull'avanzamento, come si valida.
- **Un provider** (`FlowProvider`): una bozza sola, un indice, un avanzamento calcolato sulla lista intera, un riepilogo, un salvataggio.
- **Uno stack** (`app/percorso`), raggiungibile sia senza sessione sia con la sessione aperta. L'`AuthGate` lo riconosce e non lo sostituisce mentre è in corso: il cambio di stato della sessione non smonta più niente.
- **Un guscio** fisso (indietro, linea di avanzamento, X dove serve, CTA) dentro cui cambia solo il contenuto.
- Il **catalogo dei passi** è uno: codice, autoscuola, numero, nome, email, cellulare, password, data di nascita, patente, cambio, disponibilità, riepilogo, benvenuto. Ogni schermata esiste una volta sola.

Il server resta l'arbitro di cosa manca: se dopo il percorso `/me` chiede ancora qualcosa (backend vecchio, salvataggio parziale, rientro dopo giorni), il motore costruisce con gli stessi mattoni il percorso dei passi rimasti.

### 2.2 I percorsi che il motore costruisce

**A. Registrazione da solo**

1. Codice
2. «È la tua autoscuola?»
3. Nome e cognome
4. Email (controllata subito)
5. Cellulare
6. Password
7. Data di nascita (decisione del 28/11: come nel Primo accesso)
8. Patente — solo se l'autoscuola lascia la scelta
9. Cambio — solo se c'è il passo 8
10. Disponibilità (guidata)
11. «Tutto giusto?» — riepilogo di **tutto**, settimana disegnata compresa → «Crea account»
12. «Eccoti, Sara» → home (o «Ci siamo quasi» per chi è in attesa)

**B. Primo accesso col telefono**

Numero → nome → email → password → data di nascita → disponibilità → «Tutto giusto?» → «Eccoti». Stessi passi di oggi, ma la disponibilità è obbligatoria se l'allievo è già in fase guide (lo dice `first-access/start`) e «Configura in seguito» scrive il rinvio: dopo «Eccoti» non riparte niente.

**C. Sessione aperta** (account con email e password mai entrato, o pezzi mancanti)

Nome → email → cellulare → patente/cambio se dovuti → disponibilità → «Tutto giusto?» → «Eccoti». Uguale a oggi, costruito dal motore. Con un passo solo: schermata singola, senza linea e senza riepilogo.

**Istruttore e titolare**: niente da unire oggi. Il motore è pronto se un domani avranno dei passi.

### 2.3 Riepilogo e creazione dell'account

- **Il riepilogo sta alla fine di tutto**, una volta sola, e raccoglie ogni passo. Sparisce quello a metà della registrazione.
- **L'account nasce al riepilogo finale** (deciso il 28/11), con una scrittura sola (come fa già il Primo accesso): `student-register` riceve anche data di nascita, patente, cambio e disponibilità. Nessuna pausa, nessun cambio di stack, ogni dato si può ancora correggere dal riepilogo (email compresa).
- Subito dopo: «Eccoti» per 1,4 s, poi la sessione si apre e `/me` non ha più step → home.

Scartata il 28/11 l'alternativa di creare l'account dopo la password (l'autoscuola avrebbe visto prima l'iscritto, al prezzo di una pausa a metà e dell'email non più correggibile dal riepilogo).

### 2.4 Uscita a metà e rientro

| Caso | Cosa succede |
|---|---|
| Registrazione, esce prima di «Crea account» | Sul server non esiste niente. La bozza resta sul telefono per 7 giorni, **senza la password**. Riaprendo «Registrati» riparte dal primo passo non fatto, dopo il momento «Bentornata, Sara. Ti mancano tre passi». |
| Primo accesso, esce prima della conferma | Come oggi: il permesso dura 30 minuti, poi si riparte dal numero. Bozza locale come sopra (senza password). |
| Sessione aperta, esce a metà | Come oggi: al rientro `/me` ridà gli step dovuti, i campi sono precompilati. |
| Rimanda la disponibilità | Rinvio di 3 giorni sul server; poi una schermata sola, non un percorso. |

**Passi saltati per chi li ha già fatti**: lo decide `buildSteps` dal contesto. Patente già assegnata → niente patente e cambio. Disponibilità già indicate → niente disponibilità. Cellulare già presente → niente cellulare. Email segnaposto → niente conferma email.

### 2.5 Il momento di pausa

Quando una pausa non si può evitare (rientro dopo un'uscita, passi rimasti dopo la creazione dell'account), **non parte un percorso nuovo**:

- il guscio resta dov'è e la linea **non si azzera**: continua dal punto raggiunto;
- al posto del contenuto entra un momento a tutta altezza: icona 3D (scala 0,92 → 1 con dissolvenza, 280 ms), titolo «Ci siamo quasi, Sara», riga «Ultimi due passi»;
- l'eventuale chiamata al server avviene **durante** il momento (durata minima 900 ms, nessuno spinner a vista); a buon fine il momento esce e arriva il passo dopo. In errore si torna al passo con il messaggio;
- un tocco lo salta.

### 2.6 Coreografia delle transizioni

Regole valide per ogni passo di ogni percorso:

| Elemento | Movimento |
|---|---|
| **Guscio** (indietro, linea, CTA) | Fermo. Non entra e non esce mai fra un passo e l'altro. |
| **Contenuto che esce** | Scorre di 24 pt verso sinistra e dissolve: 180 ms. |
| **Contenuto che entra** | Parte 24 pt a destra, scorre e dissolve: 260 ms, con 40 ms di ritardo sull'uscita. Indietro: stessi tempi, verso opposto. |
| **Icona 3D** | Dissolvenza incrociata con una scala 0,96 → 1, 240 ms. |
| **Linea di avanzamento** | `scaleX` verso il nuovo valore, 280 ms. Si muove a ogni schermata (patente e cambio contano una posizione ciascuna). |
| **CTA** | Resta al suo posto; se cambia testo, il testo dissolve in 150 ms. Spinner al suo interno, mai cambio di etichetta durante il caricamento. |
| **Tastiera** | Fra due passi con campo di testo resta aperta: il fuoco passa al campo nuovo a transizione finita. Fra un passo con campo e uno senza scende insieme al contenuto. |
| **Errore** | Dissolve sotto il campo in 200 ms, senza spostare la CTA (riga riservata). |
| **Curva** | Una sola: `bezier(0.22, 1, 0.36, 1)`. Niente molle, niente overshoot. `ReduceMotion.Never` ovunque. |

Lo scorrimento breve del contenuto è un'eccezione alla regola «solo dissolvenze» del design system (§15), limitata ai percorsi a passi: va scritta nel design system insieme al lavoro. Lo swipe indietro dal bordo resta e guida la stessa transizione al contrario.

Da validare con un prototipo vero sul simulatore prima del codice di prodotto (fase 0): contenuto animato dentro un guscio unico, oppure stack nativo con guscio nel layout.

## 3. Risposte punto per punto

| Punto | Fisso o configurabile | Account | Dove si lavora | Da riusare |
|---|---|---|---|---|
| Motore unico dei passi | Fisso (l'ordine non si configura) | Allievo | Mobile | `OnboardingContext` (`positionOf`, `next`, `submit`), `resolveOnboarding`, `buildOnboardingSteps` come modello |
| Guscio e transizioni | Fisso | Allievo | Mobile | `FirstAccessStepScreen` (linea, CTA con tastiera, `useFocusAfterPush`), costanti `ENTER` di `SignupSchoolScreen` |
| Patente e cambio | **Configurabile**: esiste già (`licensePathMode`, REG-424) | Allievo registrato da solo | Mobile; backend per accettarli in `student-register` | `OnboardingLicenseSteps`, `asksLicensePath` già in `student-register/check` |
| Disponibilità obbligatoria o rimandabile | Regola fissa che dipende dalla fase; la fase di partenza è **configurabile** (REG-815) | Allievo | Backend (`check` e `first-access/start` devono dirlo prima del login) + mobile | `studentAvailabilityStepMode`, `decideSignupPhase`, `useGuidedAvailability` |
| Fasce e regole degli orari prima del login | Derivate dalle impostazioni dell'autoscuola | Allievo | Backend (`check`, `start`) + mobile | `STUDENT_AVAILABILITY_BANDS`, `STUDENT_RANGE_RULES`; oggi il Primo accesso usa i valori di ripiego |
| Riepilogo unico alla fine | Fisso | Allievo | Mobile | `OnboardingConfirmStep` (settimana disegnata) |
| Account creato al riepilogo | Fisso | Allievo registrato da solo | Backend (`student-register` accetta patente, cambio, disponibilità, rinvio) + mobile | Schema di `first-access/complete`, che accetta già `availability` |
| «Configura in seguito» nel Primo accesso | Fisso | Allievo col telefono | Backend (`complete` scrive il rinvio) + mobile | `availabilityPromptSnoozedUntil` |
| Bozza salvata per il rientro | Fisso | Allievo non ancora registrato | Mobile | `sessionStorage` / SecureStore |
| Momento di pausa e «Eccoti» | Fisso | Allievo | Mobile | Benvenuto di `FirstAccessConfirmStep`, `VITA_ART` |
| Istruttore, titolare | — | Nessun cambio | — | — |
| Web | — | Nessun cambio | — | — |

## 4. Rischi

1. **Iscritti persi per strada.** Con l'account alla fine, chi molla alla disponibilità non arriva all'autoscuola (oggi arriva dopo la password). Rischio accettato il 28/11; attenuanti: bozza salvata, disponibilità rimandabile fuori dalla fase guide.
2. **Ordine di rilascio.** Backend in produzione prima dell'OTA (doppia: runtime 2.4.0 e 2.4.2). L'app nuova regge un backend vecchio: se `student-register` ignora i campi nuovi, `/me` li richiede e il motore mostra il momento di pausa e i passi rimasti.
3. **App vecchie.** Nessun cambio per loro: i campi nuovi sono facoltativi, le risposte restano compatibili.
4. **Scheletro condiviso.** Guscio e transizioni toccano tutti e tre gli ingressi: prova completa su iOS e Android (tastiera, foglio del giorno, foglio «Prefisso», swipe indietro).
5. **`AuthGate`.** Lo stack del percorso deve restare montato al cambio di stato della sessione; i rimbalzi verso login o home sono il punto più delicato.
6. **Email occupata all'ultimo.** Controllata al passo 4 ma creata al passo 11: l'errore sul riepilogo riporta al passo dell'email (caso raro, già gestito in parte).
7. **Dati prima del login.** `check` e `start` espongono fasce e obbligatorietà: informazioni non sensibili, dietro il limite di tentativi già presente.
8. **Password in memoria** più a lungo; nella bozza salvata non entra mai.

## 5. Stima e come spezzarlo

Totale **11**: supera 5, va spezzato.

| Task | Contenuto | Punti |
|---|---|---|
| **A · Backend** | `student-register` accetta data di nascita, patente, cambio, disponibilità e rinvio; `check` e `first-access/start` dicono fasce, regole e se la disponibilità è obbligatoria; `complete` scrive il rinvio; test unitari | 2 |
| **B · Motore e guscio** | `buildSteps`, `FlowProvider`, stack `app/percorso`, guscio fisso, transizioni, momento di pausa, eccezione nell'`AuthGate`. Prima il prototipo delle transizioni da approvare | 3 |
| **C · Registrazione sul motore** | Percorso A completo, riepilogo finale, «Eccoti», via `(auth)/signup` | 3 |
| **D · Primo accesso e sessione aperta sul motore** | Percorsi B e C, via `(auth)/first-access` e `app/onboarding`, rete di sicurezza della patente nelle tab | 2 |
| **E · Bozza e rientro** | Bozza locale senza password, «Bentornata, ti mancano N passi» | 1 |

Ordine: A e B in parallelo → C → D → E. Dopo C il difetto segnalato è già risolto; D porta gli altri due ingressi sullo stesso motore.

## 6. Fasi di lavoro

### Fase 0 – Anteprime
Prototipo delle transizioni e del momento di pausa sul simulatore; anteprima del riepilogo finale. Da approvare prima del codice di prodotto.

### Fase 1 – Backend (task A)
Su `reglo-worktrees/reg-819`, da `origin/staging`. Nessuna migrazione prevista.

### Fase 2 – Motore e guscio (task B)

### Fase 3 – Registrazione (task C)

### Fase 4 – Primo accesso e sessione aperta (task D)

### Fase 5 – Bozza e rientro (task E)

### Fase 6 – Documentazione e rilascio
`docs/features/registrazione.md`, `onboarding-allievo.md`, `first-access.md` riuniti in un doc del percorso unico; `INDEX.md`, `impact-map.md`, design system §15. Backend → staging → prod, poi OTA doppia.

## 7. Decisioni di Tiziano (28/11/2026)

1. **Account alla fine** della registrazione: nessuna pausa, riepilogo completo.
2. **Data di nascita** chiesta anche nella registrazione.
3. **Notifiche** come ultimo passo del percorso: sì, ma in un task a parte, dopo. Fuori dal perimetro di REG-819.
4. Si parte dalla **fase 0**: prototipo delle transizioni e del momento «Ci siamo quasi».
