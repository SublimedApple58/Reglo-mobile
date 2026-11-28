# Percorso unico a passi (REG-819)

Registrazione da solo, «Primo accesso» col telefono e onboarding a sessione aperta non sono più tre flussi: l'app costruisce **un solo percorso a passi** con un motore unico, un solo guscio e una sola linea di avanzamento. Piano e decisioni di Tiziano: `plans/onboarding/001-onboarding-unico.md`.

> Stato (28/11/2026): **motore e guscio fatti** (task B). I tre ingressi girano ancora sui loro stack (`(auth)/signup`, `(auth)/first-access`, `app/onboarding`): la registrazione passa sul motore col task C, gli altri due col task D. Backend pronto sul branch `feat/reg-819-onboarding-unico` di `reglo` (task A), non ancora su staging.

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
- **Primo accesso**: numero → nome → email → password → data di nascita → disponibilità → riepilogo.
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
- **Icona 3D**: scala 0,96 → 1 in 240 ms.
- **Curva unica** `bezier(0.22, 1, 0.36, 1)`, niente molle, `ReduceMotion.Never` ovunque.
- **Tastiera**: la CTA sale con lei. Fra due passi con campo la tastiera resta aperta (il fuoco passa subito); altrimenti il fuoco arriva a transizione finita (`useFlowFocus`).
- **Indietro**: pulsante, swipe dal bordo sinistro (dopo il primo passo lo swipe nativo della rotta è spento), tasto indietro su Android. Sul primo passo `onExit`; senza `onExit` il pulsante non c'è (percorso bloccante).
- È l'unica eccezione alla regola «solo dissolvenze» (design-system §15, punto 5).

## Momento di pausa
`runMoment({ title, subtitle, work, minMs })`: al posto del contenuto, nello stesso guscio, l'auto della home (`car34Art('rosso')`, 0,92 → 1) con «Ci siamo quasi, Sara» e «Ultimi due passi.» (`remainingLabel(remainingSteps(…))`). La linea avanza subito e **non si azzera**; «indietro» e CTA dissolvono. `work` gira mentre il momento è a schermo (minimo 900 ms): se fallisce si torna al passo, che mostra l'errore. Un tocco lo accorcia. `intro` su `FlowProvider` = momento all'apertura per il rientro («Bentornata, Sara» · «Ti mancano tre passi.») con `initialIndex` da `resumeIndex`.

## Connessioni
- → **Registrazione**, **Primo accesso**, **Onboarding allievo**: passeranno su questo motore (task C e D); fino ad allora usano `FirstAccessStepScreen`.
- → **Auto 3D** (`car34Art`): il momento di pausa.
- → **Backend** (`reglo`, REG-819): `student-register` accetta data di nascita, patente, cambio, disponibilità e rinvio; `student-register/check` e `first-access/start` rispondono con `availability: { required, bands, rules }`.

## Aggiunte del task C (28/11/2026)
- **`keepMounted`** (prop di `FlowShell`): passi che, una volta visti, restano montati e nascosti fino alla fine. Serve alla password (iOS propone di salvarla quando il campo esce dalla schermata). Un passo nascosto non registra la CTA e non prende il fuoco (`FlowActive`).
- **`bleed`**: passi a tutta altezza, il contenuto arriva sotto «indietro» e la linea («È la tua autoscuola?»). **`useFlowChrome`** per i passi con una schermata tutta loro.
- **Swipe indietro che segue il dito**: dal bordo sinistro il contenuto si sposta col dito (60%) e si schiarisce; oltre 90 pt o con uno scatto torna al passo di prima, altrimenti rientra. Provato sul simulatore il 28/11 (swipe lungo, swipe corto, a tastiera aperta). Non mostra il passo di prima sotto il dito: quello arriva a gesto finito.
- **`edit(key)`**: dal riepilogo a un passo e ritorno diretto, sia con «Continua» sia con «indietro» (patente e cambio restano in coppia).
- **`next(patch, { keyboard: 'dismiss' })`** verso un passo senza campi; **`runMoment({ hold: true })`** per il momento finale che resta a schermo fino al cambio di schermata.

- **«C'è altro sotto»**: ogni `FlowStep` mostra `ClayScrollHint` quando il contenuto va oltre lo schermo (design-system §0.11).

## Settimana a riquadri (28/11/2026)

Il passo `availability` di tutti gli ingressi usa l'editor unico delle disponibilità (`StudentAvailabilityPicker`): griglia giorni × momenti, «Sono libero sempre», orari precisi in lista con «Aggiungi un orario preciso» sempre presente. Nel riepilogo la settimana è `StudentWeekCard`; toccarla fa `edit('availability')` e «Continua» riporta al riepilogo. Lo stesso editor sta in Profilo › Disponibilità. Dettagli, dati e limite per giorno in [onboarding-allievo.md](onboarding-allievo.md) («REG-819 — la settimana a riquadri»). Richiede il backend REG-819 (`maxPerDay` 4) prima dell'app.

## Ancora da provare
- **Telefono vero**: la proposta di salvare la password (elenco in [registrazione.md](registrazione.md)).
- **Android**: guscio, tastiera e calendario della data di nascita non sono ancora stati provati sull'emulatore.
- **Backend vero**: il giro del 28/11 è stato fatto con un finto server locale; il contratto con `student-register` va provato su staging insieme al backend REG-819.
