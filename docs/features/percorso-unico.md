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

## Da risolvere nel task C
- **«Vuoi salvare la password?» a metà percorso.** Nel guscio il contenuto di un passo si smonta quando si va avanti: se il passo della password ha un campo `secureTextEntry` con del testo, iOS propone di salvare la password in quel momento (visto sul simulatore il 28/11 con il banco di prova), non a fine registrazione. Con lo stack nativo di prima la schermata restava montata fino alla fine. Il passo della password va tenuto montato (nascosto) fino alla creazione dell'account, oppure il campo va smontato senza contenuto sicuro: da decidere e provare su un dispositivo vero.
- **Swipe indietro**: il gesto dal bordo torna al passo di prima ma non segue il dito (scatta a gesto finito).
- **Android**: il guscio non è ancora stato provato sull'emulatore.
