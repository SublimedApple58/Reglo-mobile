# Percorso unico a passi (REG-819)

Registrazione da solo, «Primo accesso» col telefono e onboarding a sessione aperta non sono più tre flussi: l'app costruisce **un solo percorso a passi** con un motore unico, un solo guscio e una sola linea di avanzamento. Piano e decisioni di Tiziano: `plans/onboarding/001-onboarding-unico.md`.

> Stato (28/11/2026): **tutti e tre gli ingressi sono sul motore**: registrazione (task C), Primo accesso (task D), onboarding a sessione aperta con bozza e rientro (task E). Il vecchio scheletro `FirstAccessStepScreen` non esiste più. Backend su staging (branch `feat/reg-819-onboarding-unico` di `reglo`), non in produzione.

## Motore (`src/flow/`)

| File | Ruolo |
|------|-------|
| `steps.ts` | Regole PURE. `buildSteps(input)` → lista ordinata di passi per ingresso (`signup`, `first-access`, `session`); `progressOf`, `resumeIndex`, `remainingSteps`, `remainingLabel`. Catalogo dei passi: `FlowStepKey`. |
| `FlowContext.tsx` | `FlowProvider` + `useFlow`: passi, indice, bozza (`draft`/`update`/`getDraft`), `next`/`back`/`goTo`, `runMoment`, registrazione della CTA. |
| `FlowShell.tsx` | Il guscio fisso (`FlowShell`), un passo (`FlowStep`), il fuoco dei campi (`useFlowFocus`). |
| `motion.ts` | Tempi e curve (`FLOW`, `FLOW_EASE`) e le animazioni di entrata e uscita. |
| `tests/flow/steps.test.ts` | `npm run test:flow`. |

### Chi decide i passi
- **Registrazione**: codice → autoscuola → nome → email → cellulare → password → data di nascita → patente e cambio (solo se `asksLicensePath`) → disponibilità (obbligatoria solo se si parte dalle guide) → riepilogo.
- **Primo accesso**: numero → nome → email → password → data di nascita → disponibilità → riepilogo. La disponibilità è obbligatoria in fase guide (`availabilityRequired`) e **si salta** se l'allievo le ha già (`availabilityDue: false`, da `first-access/start`).
- **Sessione aperta**: gli step di `onboarding` in `/api/mobile/me`, nell'ordine del catalogo; `license` diventa due schermate; il riepilogo c'è solo con più di una domanda; gli step sconosciuti si saltano.
- Il riepilogo è uno solo ed è sempre l'ultimo passo. L'account della registrazione nasce lì.

### Uso
```tsx
<FlowProvider steps={buildSteps(input)} initialDraft={…} onExit={() => router.back()}>
  <FlowShell render={(step) => <IlPassoGiusto step={step} />} />
</FlowProvider>
```
Ogni passo è un `<FlowStep hero title subtitle cta onCta error below>`: dichiara la CTA, che però disegna il guscio. `onCta` assente = va al passo dopo.

## Guscio e coreografia (prototipo approvato il 28/11)
- **Il guscio resta fermo**: «indietro», linea e CTA non entrano e non escono mai fra un passo e l'altro.
- **Contenuto**: esce scorrendo di 24 pt e dissolvendo in 180 ms; entra dall'altra parte in 260 ms con 40 ms di ritardo. Indietro: verso opposto.
- **Linea**: `scaleX` in 280 ms, piena all'ultimo passo. Un passo solo = niente linea.
- **Fascia in alto** (58 pt: «indietro», X, linea): se non c'è niente da mostrare (un passo solo, senza `onExit` e senza `onClose`, es. «Quando puoi fare guida?» obbligatorio) la fascia non c'è e il contenuto parte 12 pt sotto la safe area (`bare` in `FlowShell`, 30/11). Prima restava vuota: il passo non stava nello schermo e, scorrendo, l'icona 3D veniva tagliata dal bordo invisibile della fascia. Con «indietro» o X ma senza linea di avanzamento (passo unico rimandabile), a riposo non c'è niente sotto la fascia; appena il contenuto scorre compare in 150 ms una linea sottile uguale al fondo di quella di avanzamento (`FlowScrolled`, `s.edge`), e il contenuto sparisce lì sotto. Coi passi che hanno la linea non cambia niente.
- **Icona 3D**: scala 0,96 → 1 in 240 ms.
- **Curva unica** `bezier(0.22, 1, 0.36, 1)`, niente molle, `ReduceMotion.Never` ovunque.
- **Tastiera**: la CTA sale con lei. Fra due passi con campo la tastiera resta aperta (il fuoco passa subito); altrimenti il fuoco arriva a transizione finita (`useFlowFocus`).
- **Indietro**: pulsante, swipe dal bordo sinistro (dopo il primo passo lo swipe nativo della rotta è spento), tasto indietro su Android. Sul primo passo `onExit`; senza `onExit` il pulsante non c'è (percorso bloccante).
- È l'unica eccezione alla regola «solo dissolvenze» (design-system §15, punto 5).

## Momento di pausa
`runMoment({ title, subtitle, work, minMs })`: al posto del contenuto, nello stesso guscio, l'auto della home (`car34Art('rosso')`, 0,92 → 1) con «Ci siamo quasi, Sara» e «Ultimi due passi.» (`remainingLabel(remainingSteps(…))`). La linea avanza subito e **non si azzera**; «indietro» e CTA dissolvono. `work` gira mentre il momento è a schermo (minimo 900 ms): se fallisce si torna al passo, che mostra l'errore. Un tocco lo accorcia. `intro` su `FlowProvider` = momento all'apertura per il rientro («Rieccoti, Sara» · «Ti mancano tre passi.»: «Rieccoti» perché non sappiamo se è Bentornata o Bentornato) con `initialIndex` da `resumePlan`.

## Connessioni
- → **Registrazione** (`SignupFlow`) e **Primo accesso** (`FirstAccessFlow`) girano su questo motore e condividono i passi del catalogo in `SignupSteps.tsx` (nome, email, password, data di nascita, disponibilità: bozza comune `PersonDraft`, prop `testPrefix`). **Onboarding allievo** (`SessionFlow`) riusa nome, patente e cambio e ha i suoi passi per email, cellulare, disponibilità e riepilogo.
- → **Auto 3D** (`car34Art`): il momento di pausa.
- → **Backend** (`reglo`, REG-819): `student-register` accetta data di nascita, patente, cambio, disponibilità e rinvio; `student-register/check` e `first-access/start` rispondono con `availability: { required, bands, rules }`.

## Aggiunte del task C (28/11/2026)
- **`keepMounted`** (prop di `FlowShell`): passi che, una volta visti, restano montati e nascosti fino alla fine. Serve alla password (iOS propone di salvarla quando il campo esce dalla schermata). Un passo nascosto non registra la CTA e non prende il fuoco (`FlowActive`).
- **`bleed`**: passi a tutta altezza, il contenuto arriva sotto «indietro» e la linea («È la tua autoscuola?»). **`useFlowChrome`** per i passi con una schermata tutta loro.
- **Swipe indietro che segue il dito**: dal bordo sinistro il contenuto si sposta col dito (60%) e si schiarisce; oltre 90 pt o con uno scatto torna al passo di prima, altrimenti rientra. Provato sul simulatore il 28/11 (swipe lungo, swipe corto, a tastiera aperta). Non mostra il passo di prima sotto il dito: quello arriva a gesto finito.
- **`edit(key)`**: dal riepilogo a un passo e ritorno diretto, sia con «Continua» sia con «indietro» (patente e cambio restano in coppia).
- **`next(patch, { keyboard: 'dismiss' })`** verso un passo senza campi; **`runMoment({ hold: true })`** per il momento finale che resta a schermo fino al cambio di schermata.

- **«C'è altro sotto»**: ogni `FlowStep` mostra `ClayScrollHint` quando il contenuto va oltre lo schermo (design-system §0.11).

## Aggiunte del task D — Primo accesso (28/11/2026)
- `buildSteps({ entry: 'first-access', availabilityRequired, availabilityDue })`: il passo disponibilità manca quando `availabilityDue === false`.
- I passi comuni non leggono più `useSignup()` ma `usePersonFlow()` (`PersonDraft`): chi aggiunge un ingresso riusa quelli e scrive solo i passi suoi (qui numero e riepilogo).
- La risposta di `start` sta in un contesto accanto alla bozza, come l'autoscuola del codice in registrazione: i passi si ricalcolano quando arriva, e finché non arriva si mostra il percorso più lungo (la linea può solo avanzare).
- Dettagli in [first-access.md](first-access.md).

## Aggiunte del task E — sessione aperta, bozza e rientro (28/11/2026)
- **`onFinish` su `FlowProvider`**: «Continua» sull'ULTIMO passo, quando il passo non ha una CTA sua, salva e chiude. Serve ai percorsi senza riepilogo (un passo solo; patente e cambio). Mentre gira la CTA ha lo spinner (`finishing`); se lancia, il messaggio va in `finishError` e lo mostra il passo attivo (`FlowStep` lo fa da solo).
- **Un passo solo** = `progressOf` → `null`: niente linea. Senza `onExit` e al primo passo non c'è «indietro».
- **Bozza locale** (`src/flow/draft.tsx`): `<FlowPersist storageKey pick />` dentro il provider salva su AsyncStorage il passo corrente e la bozza a ogni cambio (250 ms di ritardo); `loadFlowDraft` / `clearFlowDraft`. Dura 7 giorni, sta solo sul telefono, e `pick` toglie quello che non va salvato: **la password mai**.
- **`resumePlan(steps, at, redo)`** (pura, in `steps.ts`): dove riaprire. Se un passo prima di quello salvato va rifatto (`redo: ['password']`) si riapre lì e, fatto quello, `next()` salta dritto a `then` (`initialThen`). Il salto vale una volta e solo in avanti.

| Ingresso | Chiave | Cosa salva | Rientro |
|---|---|---|---|
| Registrazione | `signup` | bozza senza password + l'autoscuola del codice (decide i passi) | riaprendo «Registrati»: «Rieccoti, Marta · Ti mancano quattro passi.», password da rifare se era già stata scelta, poi salto al passo dov'era |
| Primo accesso | `first-access` | bozza senza password | si riparte dal numero già scritto (il permesso va richiesto di nuovo); dopo la verifica «Rieccoti» e salto (`resumeTo`). Se dal login arriva un altro numero la bozza non vale |
| Sessione aperta | `session.<id utente>` | tutta la bozza | all'apertura dell'app, dal passo dov'era |

La bozza si cancella quando l'account è creato, attivato o l'onboarding salvato.

- **Difetto corretto**: nel guscio «indietro» aveva due stili animati con l'opacità sullo stesso nodo e uno copriva l'altro: sul primo passo di un percorso senza uscita la freccia restava a vista. Ora l'opacità è una sola.

## Settimana a riquadri (28/11/2026)

Il passo `availability` di tutti gli ingressi usa l'editor unico delle disponibilità (`StudentAvailabilityPicker`): griglia giorni × momenti, «Sono libero sempre», orari precisi in lista con «Aggiungi un orario preciso» sempre presente. Nel riepilogo la settimana è `WeekSummaryRow` (`src/screens/signup/StepParts.tsx`, v2 dal 14/12/2026); toccarla fa `edit('availability')` e «Continua» riporta al riepilogo. Lo stesso editor sta in Profilo › Disponibilità. Dettagli, dati e limite per giorno in [onboarding-allievo.md](onboarding-allievo.md) («REG-819 — la settimana a riquadri»). Richiede il backend REG-819 (`maxPerDay` 4) prima dell'app.

## Ancora da provare
- **Telefono vero**: la proposta di salvare la password (elenco in [registrazione.md](registrazione.md)).
- **Android**: guscio, tastiera e calendario della data di nascita non sono ancora stati provati sull'emulatore.
- **Backend vero**: il giro del 28/11 è stato fatto con un finto server locale; il contratto con `student-register` va provato su staging insieme al backend REG-819.
