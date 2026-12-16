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
- **Fatto**: fase 1 (ricognizione, 15/12), fase 2 (anteprime, 15/12; APPROVATE da Tiziano 15/12: fonte 1:1), fase 3 (ingressi, 15/12), fase 4 (tab Passaguida v2, 15/12; approvata da Tiziano 15/12, anche il vuoto di Cedi), fase 5 (fogli, 15/12), fase 6 (prova vera su staging, 15/12).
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
  - Fase 4 (15/12): `StudentSwapsScreen` riscritta v2 dalle tavole 1–4: titolo grande + `Capsules` sticky come la tab
    Guide (senza puntino), Prendi = card protagonista (tessera data, orario · istruttore, auto · luogo, «Lasciata da»,
    «Prendila») + «Altre guide lasciate» a `RowCard`; vuoto = `EmptyState` biglietto 120; Cedi = riga grigia + `RowCard`
    con `Checkbox round`, filo nero di scelta, CTA nera sopra la tab bar; guida lasciata = card con clessidra e
    «Riprendila» grigio + «Altre guide da cedere»; spente col motivo («Esame · non si può cedere»: testi di
    `swapBlockReason` passati a «cedere»). `?view&offer&at` tenuti. Skeleton con la forma vera + `Cascade`; avvisi con
    `showNotice`. Aggiunte ai componenti v2: `RowCard` `trailing`/`selected`/`off`, `Checkbox` `round`, `EmptyState`
    `iconSize`. Tolti `src/components/passaguida/` (PassStage, PassTicket). Verificato sul simulatore (allievo6,
    staging): tavole 2 e 3 con dati veri, scelta e CTA; tavole 1 e 4 con una forzatura locale di dati finti (tolta,
    non in commit). Catture in `/tmp/hiro-anteprime/scambi/fase4/`. Cedi senza guide: `EmptyState` «Nessuna guida da
    cedere» (non c'era una tavola).
  - Fase 5 (15/12): `home/swap-detail` riscritto v2 dalla tavola 5 (`FormSheet` v2, «Lasciata da X» sotto il titolo,
    `InfoPair`, `PersonRow`, righe auto / luogo / crediti, CTA nera «Prendi la guida» con i puntini). Crediti da
    `useBookingOptions().lessonCredits` (riga solo se l'autoscuola li usa; allievo6 no). Tolti `LessonReview` dal foglio,
    «Lasciata da un compagno», la nota di scadenza e il ramo `mine`/`onRevoke` di `swapDetailStore` (non lo usava più
    nessuno). `credits-needed` era già v2: controllato sul simulatore, invariato. Catture (forzature locali tolte) in
    `/tmp/hiro-anteprime/scambi/fase5/`.
  - Fase 6 (15/12, 00:37–01:00, staging, una scrittura per passo, backup in `~/Developer/reglo/backups/008-scambi/`):
    1) allievo6 cede mer 16 alle 16:00 dalla tab Cedi (offerta `b1abc647…`); 2) allievo14 riceve la riga in casella ma
    NON vede la guida (patente A1 manuale, auto B automatica: il server la nasconde e rifiuterebbe la presa) → con l'ok
    di Tiziano si usa Davide (allievo@): `User.activeCompanyId` spostato su «Autoscuola Reglo» (l'app manda l'autoscuola
    salvata sul telefono nell'header `x-reglo-company-id`: serve uscire e rientrare); 3) casella di Davide «Aurora Costa
    lascia una guida» → tocco → Passaguida «Prendi» + foglio della tavola 5 → «Prendi la guida» (offerta `accepted`,
    `AutoscuolaSwapResponse` di Davide, guida su Davide con `bookingSource` swap, nessun movimento di crediti); la guida
    compare in «In programma» di Davide; 4) Davide rimesso su «Reglo E2E» (updatedAt compreso); 5) allievo6: casella
    «Allievo E2E ha preso la tua guida», Cedi senza la guida né la card in attesa; 6) guida riportata su allievo6 con
    un UPDATE dal backup. Verifica finale sul DB: guida, Davide e allievo14 (mai toccato: era già in onboarding e il
    login non scrive) identici ai backup. Catture in `/tmp/hiro-anteprime/scambi/fase6/` (1…7). «È tua» non catturato
    (finisce prima della cattura; rifarlo vorrebbe un'altra presa). Avviso d'ingresso «l'ha già presa un compagno» →
    «Questa guida non è più disponibile.» (vale anche per le guide nascoste dal server).
  - Trovato nella prova, da guardare: l'app si chiude a volte dopo «Esci» (crash nativo
    `RNSTabBarController assertExactlyOneFocusedTab`, react-native-screens, tab nativa); nella casella di Davide la riga
    «lascia una guida» compariva DUE volte e tutte le righe di recupero avevano l'ora d'apertura (00:52) invece della
    vera. CORRETTO nell'app (15/12, dopo la fase 6): `mergeFromApi` (`src/services/notificationStore.ts`) unisce le
    offerte per offerta (`swap_<id>` / `waitlist_<id>` del recupero = id dell'offerta viva) e dà alla riga l'ora vera
    (`receivedAt` del server, `sentAt` dell'offerta, `acceptedAt` della guida presa); i doppioni già salvati si
    fondono (resta la più vecchia, letta se una lo era). Provato con uno script su `mergeFromApi`.
- **Approvazione (15/12)**: Tiziano ha APPROVATO la prova completa di Passaguida su staging (catture della fase 6).
- **Testi del server (15/12, via di Tiziano)**: IN PRODUZIONE dal 16/12 01:17 (ok di Tiziano; main in fast-forward a staging, worktree e branch rimossi). Prima: su staging. Worktree
  `reglo-worktrees/reg-passaguida-testi`, branch `fix/passaguida-testi-server`, commit ef1e14f9 (push ff su `staging`,
  alias staging.reglo.it verificato, smoke ok). Fatto: una regola sola per chi vede la guida ceduta
  (`lib/autoscuole/swap-visibility.ts`, usata da «Prendi» e dal recupero della casella, che prima dava a tutti TUTTE le
  offerte: era il caso di allievo14); push `swap_offer` tolta anche a chi sta in un altro gruppo autonomo; testi in
  `lib/autoscuole/swap-texts.ts` (cedi/prendi, date «mer 16 dic · 16:00»); `swap_accepted`/`getMyAcceptedSwaps`
  con `appointmentDate` «mer 16 dic» e `startsAt` ISO nuovo. Resta lato MOBILE (quando si riapre): la riga
  `swap_accepted` della casella usi `startsAt` con `formatDay · formatTime` (oggi scrive «mer 16 dic alle 16:00»).
- **In corso**: niente. Piano finito.
- **Prossimo passo**: il lavoro a parte sui testi del server (in fondo), quando Tiziano dà il via; più i punti
  «da guardare» qui sopra.
- **Decisioni**: testi delle push lato server: Tiziano (15/12) vuole allinearli a «Passaguida / Cedi / Prendi», ma come
  lavoro a parte su `reglo` DOPO la fase 6 (ora non si tocca `reglo`). Cosa cambiare (vedi «Dopo il piano» in fondo).
- **File toccati**: questo piano; `app/(tabs)/home/lesson-detail.tsx`, `app/(tabs)/home/swaps.tsx`,
  `src/utils/openPassaguida.ts`, `src/components/NotificationOverlay.tsx`, `src/screens/NotificationInboxScreen.tsx`,
  `src/screens/StudentSwapsScreen.tsx`, `src/hooks/useStudentLessonActions.ts`, `src/screens/allievoHome/homeModel.ts`,
  `src/screens/SwapOffersScreen.tsx` (tolta), `docs/features/swaps.md`, `docs/INDEX.md`, `docs/impact-map.md`; fase 4:
  `src/components/v2/RowCard.tsx`, `Checkbox.tsx`, `EmptyState.tsx`, `src/utils/studentLessons.ts`,
  `src/components/passaguida/*` (tolti), `docs/features/student-tabs.md`, `docs/design-system.md` §2.9; fase 5: `app/(tabs)/home/swap-detail.tsx`, `src/stores/swapDetailStore.ts`; fase 6: `src/screens/StudentSwapsScreen.tsx` (avviso d'ingresso), `docs/features/swaps.md`.

## Dopo il piano: testi del server da allineare (lavoro a parte su `reglo`, dopo la fase 6)
Tutto in `reglo/lib/actions/autoscuole-swap.actions.ts` salvo dove detto. Parole: si **cede** e si **prende**, mai
«scambio» / «sostituto».
- riga ~386, push `swap_offer` ai compagni: titolo «🔁 Richiesta sostituzione», testo «X sta cercando un sostituto per la
  guida di … alle …. Apri Reglo per accettare o rifiutare.» → es. «X lascia una guida» / «Mercoledì 17 alle 9:00. Apri
  Passaguida per prenderla.» (allineato alla riga della casella dell'app).
- riga ~928, push `swap_accepted` a chi ha ceduto: «🤝 Affare fatto!», «X ti sostituirà per la guida di …» → es.
  «X ha preso la tua guida» / «Mercoledì 17 alle 9:00 non è più tua.».
- Messaggi d'errore che l'app mostra all'allievo: righe ~217, 232, 237 («…per lo scambio», «richiesta di scambio
  attiva», «Troppo tardi per richiedere uno scambio»), 656 («non è scambiabile»), 701, 711, 729, 785 («accettare
  scambi», «accettando questo scambio»); `reglo/lib/autoscuole/swap-rules.ts` righe 26–28 (motivi delle guide non
  cedibili: «non si possono scambiare» → «non si possono cedere»), che la tab Cedi mostra sotto le guide spente.
- Righe 1255/1270/1372 sono dello scambio fatto dall'istruttore/segreteria (non Passaguida): da lasciare o valutare.
- La riga/push `swap_offer` arriva anche a chi non può prendere la guida (patente/auto diversa, altro gruppo, altro
  luogo, già occupato): va mandata solo a chi la vedrebbe in «Prendi» (stessi filtri di `getSwapOffers`) (fase 6).
- Riga `swap_accepted` della casella: sottotitolo «16/12/2026 alle 16:00» → come le altre righe «mer 16 dic · 16:00».
  È lato server: `getMyAcceptedSwaps` manda solo `appointmentDate`/`appointmentTime` già formattati; deve mandare anche
  `startsAt` ISO (poi l'app usa `formatDay · formatTime` come per `swap`).
- `kind` (`swap_offer`, `swap_accepted`) e `whatsapp-templates.ts` restano: sono chiavi, non testi.
