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
- **Fatto**: fase 1 (ricognizione, 15/12), fase 2 (anteprime, 15/12; APPROVATE da Tiziano 15/12: fonte 1:1), fase 3 (ingressi, 15/12).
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
  - Risposte di Tiziano (15/12): scambi accesi su staging SOLO per «Autoscuola Reglo» (`CompanyService.limits.swapEnabled`
    = true, versione `settings` bumpata su Redis; backup dei limits di prima in
    `~/Developer/reglo/backups/008-scambi/limits-staging-prima.json`); ingresso = tab «Passaguida» (5 tab); nome
    «Passaguida»; allievo14 prende su staging la guida lasciata da allievo6.
  - Fase 2 (15/12): anteprime della proposta v2 in `/tmp/hiro-anteprime/scambi/anteprima/` (`tavola.png`, `1…6.png`,
    `index.html`; barra di stato e tab bar sono catture vere). 1 Prendi (titolo grande + capsule come Guide, protagonista
    = guida lasciata più vicina con «Prendila» nera, altre a righe-card con la data); 2 Prendi vuoto (biglietto 3D);
    3 Cedi (righe-card con casella, filo nero + spunta, CTA nera sopra la tab bar, guide non cedibili spente col motivo);
    4 Cedi con guida lasciata (protagonista con clessidra 3D e «Riprendila» grigio); 5 foglio «Prendi la guida» (gemello
    del foglio guida: Inizio/Fine, istruttore, auto, luogo, crediti; CTA nera); 6 foglio guida: «Cerca sostituto» →
    «Cedi la guida», «Revoca richiesta» → «Riprendila».
  - Aperture: tab = nessuna animazione; guida da prendere (card o riga) → FOGLIO «Prendi la guida» (azione rapida di
    conferma, la sorgente è una card con ombra: niente zoom); crediti insufficienti → foglio `credits-needed` v2 già
    esistente; Cedi = scelta sul posto, nessuna apertura; notifica `swap_offer` → tab Passaguida su «Prendi» + foglio di
    quella guida; `swap_accepted` → tab Guide «In programma».
  - Correzioni di Tiziano all'approvazione (15/12): niente puntino lime sulla capsula nera «Prendi» (il lime non tocca
    il nero); capsule Prendi/Cedi trascinabili come il segmented nativo, cioè `Capsules` v2 come in Guide.
  - Fase 3 (15/12): foglio guida «Cedi la guida» / «Riprendila», sottotitolo «In attesa di un compagno» e «Resta tua se
    nessuno la prende entro le …»; riga Home «In attesa di un compagno»; avvisi «Guida lasciata: …» / «La guida è di
    nuovo tua.». Ingressi in `src/utils/openPassaguida.ts`: casella Notifiche (`swap` → Passaguida «Prendi» + foglio
    dell'offerta; `confirmation` → Guide «In programma»), tocco push a app aperta e avvio da push (NotificationOverlay),
    `home/swaps` → tab. La tab legge `?view&offer&at` (oggi in `StudentSwapsScreen`, da tenere nella v2). Righe
    casella: «X lascia una guida», «X ha preso la tua guida». `SwapOffersScreen` tolta. Verificato sul simulatore
    (allievo6, staging): foglio guida come tavola 6, link vecchio e `view=cedi` arrivano alla tab. Catture in
    `/tmp/hiro-anteprime/scambi/fase3/`.
- **In corso**: niente.
- **Prossimo passo**: fase 4, `StudentSwapsScreen` v2 1:1 dalle tavole 1–4: `TabPage` con titolo grande «Passaguida»
  + `Capsules` Prendi/Cedi (senza puntino), Prendi = card protagonista con «Prendila» + «Altre guide lasciate» a
  righe-card con la data; vuoto col biglietto 3D; Cedi = righe-card con casella, CTA nera sopra la tab bar, guide non
  cedibili spente col motivo; guida lasciata = card con clessidra 3D e «Riprendila» grigio + «Altre guide da cedere».
  Tenere la gestione di `?view&offer&at`. Skeleton con la forma vera, `Cascade`.
- **Decisioni**: testi delle push lato server («🔁 Richiesta sostituzione», «🤝 Affare fatto!») non toccati: sono del
  backend (`reglo`), fuori da questo piano; da segnalare a Tiziano.
- **File toccati**: questo piano; `app/(tabs)/home/lesson-detail.tsx`, `app/(tabs)/home/swaps.tsx`,
  `src/utils/openPassaguida.ts`, `src/components/NotificationOverlay.tsx`, `src/screens/NotificationInboxScreen.tsx`,
  `src/screens/StudentSwapsScreen.tsx`, `src/hooks/useStudentLessonActions.ts`, `src/screens/allievoHome/homeModel.ts`,
  `src/screens/SwapOffersScreen.tsx` (tolta), `docs/features/swaps.md`, `docs/INDEX.md`, `docs/impact-map.md`.
