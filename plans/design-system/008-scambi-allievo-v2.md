# 008 — Scambi (Passaguida) nell'app allievo v2

Richiesta di Tiziano (15/12/2026, via Hiro): nell'app allievo v2 «mancano gli scambi delle guide». Rimetterli con lo
stile Airbnb del design system v2, ingressi chiari, schermate e fogli rifatti v2 ricorsivamente, nessuna funzione persa,
prova completa sul simulatore con allievo6@reglo.it (proporre, vedere le offerte, accettare). Solo commit locali.

## Fasi
1. Ricognizione: da dove si entrava, cosa manca oggi, decisioni da chiedere.
2. Anteprime v2 (oggi con le X + proposta nuova) per ingressi, schermata Passaguida e fogli; scelta di Tiziano.
3. Ingressi: dettaglio guida, tab Guide / Home, notifiche che aprono l'offerta, rotte vecchie.
4. Schermata Passaguida v2 (Prendi / Cedi, guida ceduta, vuoti, skeleton).
5. Fogli v2: riepilogo «Prendi la guida» (`swap-detail`), «Crediti insufficienti», conferme e avvisi.
6. Prova del flusso completo sul simulatore (staging) + catture HIRO_SHOT; docs; commit.

## Stato
- **Fatto**: fase 1 (ricognizione, 15/12).
  - Il codice degli scambi c'è ancora tutto: tab `swaps` (Passaguida, `StudentSwapsScreen`), «Cerca sostituto» /
    «Revoca richiesta» nel foglio `home/lesson-detail` (aperto dalle «Prossime guide» della Home e da «In programma»
    della tab Guide via `useStudentLessonActions`), notifiche di scambio → `/(tabs)/swaps` (`NotificationInboxScreen`,
    `NotificationOverlay`), vecchia pagina `home/swaps` (`SwapOffersScreen`) per i link vecchi.
  - Perché «mancano»: tutto è condizionato a `swapEnabled`, e su STAGING l'autoscuola di allievo6 («Autoscuola Reglo»,
    `655e408a…`) ha `CompanyService.limits.swapEnabled = false` (default del server `false`). Con gli scambi spenti
    spariscono la tab, «Cerca sostituto» e le notifiche. L'iPhone di Tiziano punta a staging.
  - Stile: nulla degli scambi è v2. `StudentSwapsScreen` (1057 righe), `PassStage`, `PassTicket`, `home/swap-detail`
    sono clay; `SwapOffersScreen` è vecchio. `home/lesson-detail` e `home/credits-needed` sono già v2. Nella Home v2
    resta solo la riga «Sostituzione richiesta» sotto la guida in evidenza.
- **In corso**: niente; in attesa delle decisioni di Tiziano.
- **Prossimo passo**: con le risposte, fase 2 (anteprime in `/tmp/hiro-anteprime/scambi/`).
- **Decisioni da chiedere**:
  1. Accendere `swapEnabled` su staging per «Autoscuola Reglo» (dato condiviso con gli altri dev), serve per provare.
  2. Dove sta l'ingresso: tab «Passaguida» (5 tab: Home · Guide · Passaguida · Notifiche · Profilo, com'è nel codice)
     oppure niente tab e una sezione nella tab Guide + card in Home quando un compagno cede una guida.
  3. Nome: «Passaguida» (scelto da Tiziano il 30/11: si CEDE, non si scambia) o tornare a «Scambi» / «Proponi uno scambio».
  4. Per «accettare» serve un secondo allievo della stessa autoscuola su staging (es. allievo14) che prende la guida
     ceduta da allievo6: è una prenotazione vera su staging (scala i crediti).
- **File toccati**: questo piano.
