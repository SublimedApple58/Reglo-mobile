# 018 — Già iscritti «non disturbarli»: solo le richieste della segreteria (mobile)

Decisione di Tiziano, 26/12/2026 («strada 2»). Web e backend li fa «Sviluppo Reglo». **Contratto API definitivo
(26/12)**: §«Contratto API» di
`~/Developer/reglo/reglo-worktrees/students-pending-photo/plans/gestionale/012-fascicolo-richieste-singole.md`,
riassunto qui sotto nella sezione «Contratto». Precedenti: piano 017
(REG-981, via a fascicolo incompleto), la diagnosi `/tmp/hiro-anteprime/fascicolo-rifare/diagnosi.md` e i 3 fix in prod
(master 320d7cfa, OTA 2.5.1).

## Obiettivo
Un allievo già iscritto, in un'autoscuola che ha scelto «non disturbarli», di default **non vede il fascicolo**: è
quello che fa l'app oggi. La segreteria però può:
- **chiedergli a mano singole cose**: rifare la foto, la firma o un documento già caricato, oppure caricare un
  documento che manca;
- **attivargli il fascicolo**: da lì in poi vale per lui come per un iscritto nuovo dopo il via (piano 017).

Con il fascicolo spento e almeno una richiesta aperta, l'allievo vede **solo quelle richieste**: card in Home, passo
dedicato per ciascuna, notifica. Mai l'elenco del fascicolo, mai «Ti mancano 7 cose», mai il percorso dell'iscrizione.

## Il prodotto, punto per punto

### 1. Home (Pratica, Teoria)
- Le richieste usano la **scala di oggi** (`dossierSlot`, piano 017): un appuntamento vicino (guida oggi o domani,
  esame entro 7 giorni) resta protagonista; altrimenti la prima richiesta diventa la **protagonista**.
- **Una richiesta**: `RowCard` con l'icona 3D del passo (polaroid, penna, tessera, certificato) e il titolo che dice
  cosa fare:
  - cose da rifare: «Rifai la foto», «Rifai la firma», «Rifai il documento»;
  - cose da caricare: «Carica il certificato medico», «Fotografa la tessera», «Carica la patente» (il nome lo dà
    l'autoscuola per i documenti in più).
  - Sotto, il motivo o la nota della segreteria fra virgolette, su una riga sola. Senza motivo né nota: «Te lo chiede
    l'autoscuola». Chevron, tocco = il passo.
- **Più richieste, da 2 a N** (Tiziano 26/12: la segreteria può attivare il fascicolo anche solo per alcune voci;
  arriva come `scope: "requests"` con più voci insieme, fino a tutte e 7 le voci chiedibili più i documenti in più).
  La card deve reggere da 1 a N senza cambiare forma di colpo. Due varianti da decidere con le anteprime:
  - **A — prima card + righe**: la prima richiesta è la card; sotto, le altre in righe calme (`DossierRow`, «Da fare»
    o «Da rifare» in nero), al massimo 3 più «Mostra tutte», che apre una pagina con le sole richieste (mai l'elenco
    del fascicolo).
  - **B — una card di riepilogo**: da 2 voci in su UNA card «L'autoscuola ti chiede 3 cose», con i nomi sotto su una
    riga e l'icona 3D del fascicolo; il tocco apre la pagina delle sole richieste, una riga per voce, tocco = passo.
  Proposta: **A fino a 3 voci, B da 4 in su** (con tante voci la Home non si riempie di righe). In entrambe niente
  timbro e niente «Ti mancano X».
- Ordine delle voci: prima le cose da rifare, poi quelle da caricare, ognuna nell'ordine dei passi (`ENROLL_ORDER`),
  i documenti in più in fondo (`dossierFixes`).
- Passando da N a N−1 (una voce salvata) la card non scatta: cambia solo il testo, in dissolvenza; le righe che
  restano non si rimontano (chiave = la voce). Da 4 a 3 voci, dove B diventa A, il passaggio va guardato nelle
  anteprime e nella registrazione.
- Nessuna pillola o badge, nessuna card in più (il motivo sta in tipografia, regola «UNA card»).
- La card condizionale entra ed esce con `GrowIn` (altezza e dissolvenza). Niente skeleton: è una card condizionale in
  cima. I dati arrivano dalla query persistita del fascicolo, quindi la card c'è al primo disegno.
- Il resto della Home non cambia: «Prenota» resta. Le richieste **non bloccano** l'app; «Blocca app» resta solo per
  chi ha il fascicolo attivo, come oggi.

### 2. I passi
- Si riusano **i passi di sempre**, aperti da soli a tutto schermo come dalla home di oggi (`dossierStepRoute`):
  - foto: `fascicolo-foto` (`PhotoStep`);
  - firma: `fascicolo-firma-passo` (`SignatureStep`);
  - documento d'identità: `fascicolo-documento`;
  - permesso di soggiorno: `fascicolo-permesso`;
  - tessera sanitaria: `fascicolo-tessera`;
  - certificato medico: `fascicolo-certificato`;
  - documenti in più: `fascicolo-altro?requisito=other:<chiave>`.
- **Il motivo della segreteria** sotto la foto o il riquadro: `RedoReason` via `StepRedoNotice`, generalizzato a
  «richiesta» (rifare o caricare). Per una cosa mai caricata la riga è la nota della segreteria; senza nota, niente
  riga (il titolo del passo basta).
- Niente barra di avanzamento del percorso e niente «Più tardi» del percorso. Si esce con la X, come i passi aperti
  dalla home oggi. Salvato il passo si torna alla Home: la card di quella richiesta se ne va (`GrowIn` al contrario) e
  sale la prossima.
- Regole di sempre: «Salva» si accende solo se è cambiato qualcosa (rimandare la stessa foto non chiude la
  richiesta), mai proporre ciò che il server rifiuterebbe, firma col dito a pagina ferma.

### 3. Notifiche
- Push e riga nell'elenco: **una sola famiglia, `fascicolo_redo`** (contratto). Nel `data` c'è `kind`:
  - `"redo"`: titolo «Una cosa da rifare», come oggi;
  - `"missing"`: titolo «Una cosa da caricare»; `message` è la frase pronta del server, «Foto da caricare. <nota>».
  Il testo della riga nell'elenco viene da `message` quando c'è, altrimenti da `kind`. Senza `kind` (push vecchie)
  vale «redo».
- **Tocco = dritto al passo di quella richiesta** (rotta a sé sopra la Home, `data.target` o `data.item` più
  `data.field`). **Mai `/iscrizione`**: con `scope: "requests"` il percorso non esiste. Con `scope: "full"` resta il
  comportamento di oggi (percorso in modo `fix` per le cose da rifare).
- Richiesta già soddisfatta o ritirata: il tocco porta alla Home, senza errori e senza skeleton che si chiude (lo fa
  già il fix del 26/12).
- La push rilegge il fascicolo (come oggi), così la card in Home c'è quando l'allievo apre l'app.

### 4. Quando ha risposto a tutto
- Contratto: una voce rifatta o caricata **esce subito** da `items` e `outstanding`. La card sparisce alla rilettura
  del fascicolo, che il passo fa già al salvataggio. «In verifica» l'allievo non lo vede mai.
- Senza più richieste aperte la risposta torna `{ enabled: false }` (anche se la segreteria deve ancora guardare):
  la Home torna quella di sempre da sola.
- **Ultima richiesta salvata** (Tiziano 26/12, domanda 5): **niente momento finale**. Al ritorno in Home la card
  mostra per un attimo «Inviato, la segreteria ricontrolla» (cambio di testo in dissolvenza) e poi se ne va con
  `GrowIn` al contrario, in modo morbido. Niente pagine in più, niente coriandoli.
- La segreteria rimanda indietro di nuovo: nuova push, la card torna.
- Lato web la voce inviata passa in «Fascicoli da approvare»; nell'app esce subito (contratto). L'allievo non vede
  mai «in verifica» per queste voci.
- **Fascicolo attivato (tutto)** dalla segreteria: l'allievo passa al comportamento del piano 017 (card «Ti mancano
  X», «Il tuo fascicolo», eventuale «Blocca app»), senza schermata d'attesa né benvenuto. La risposta diventa
  `scope: "full"`.
  - **Push `fascicolo_activated`, «Completa il tuo fascicolo»: sì** (Tiziano 26/12, domanda 4). L'app la dichiara
    in `supports` delle notifiche (riga di recupero nell'elenco). All'arrivo rilegge il fascicolo, come
    `fascicolo_approved`; il tocco porta alla Home, dove c'è già la card del fascicolo.
- **Fascicolo attivato in parte** (solo alcune voci): arriva come `scope: "requests"` con più voci, ed è la Home a
  N voci qui sopra. Quale push arriva in questo caso (`fascicolo_activated` o una `fascicolo_redo` per voce) e con
  quale testo: **da confermare nel contratto aggiornato**, che Hiro gira appena c'è.
- **«Disattiva il fascicolo»** (Tiziano 26/12): chiude tutto, l'app riceve `{ enabled: false }`.
  - La card se ne va **senza scatti**: `GrowIn` al contrario (altezza a 0 e dissolvenza), il resto della Home sale
    insieme, niente rimontaggi.
  - Succede alla prima rilettura del fascicolo (ritorno in primo piano, Home montata con `refetchOnMount`, push). Se
    la disattivazione non ha una push, la card resta fino alla rilettura successiva: va bene così, niente polling.
  - Passo aperto mentre il fascicolo viene disattivato: il passo resta usabile (salva con le API di sempre). Alla
    chiusura la Home non ha più la card e niente momento finale (il momento c'è solo se la rilettura dopo un
    salvataggio dà `enabled: false` partendo da `scope: "requests"` con UNA voce, cioè proprio quella salvata).
  - `{ enabled: false }` non cancella le righe nell'elenco notifiche: un tocco su una vecchia «Una cosa da rifare»
    porta alla Home (fix del 26/12).

### 5. Cosa NON vede (fascicolo spento, anche con richieste aperte)
- L'elenco «Il tuo fascicolo», il conteggio «3 di 7», la card «Continua», il percorso `/iscrizione`, la schermata di
  blocco.
- Link diretti `fascicolo/<voce>` (push vecchie, avvisi): aprono il passo solo se c'è una richiesta aperta su quella
  voce, altrimenti la Home.
- Profilo «I miei documenti» (Tiziano 26/12, domanda 3): mostra **ciò che l'allievo ha già, in sola lettura**, senza
  voci vuote da compilare né CTA. Si riusa la pagina di oggi (`profilo-documenti`), togliendo per questo caso le righe
  vuote e i comandi.

## Cosa si riusa
- Logica pura: `dossierFixes`, `fixCta`, `fixSentence`, `reasonLabel` (`src/fascicolo/redo.ts`), `dossierSlot`
  (`homeModel.ts`), `homeStateOf` (`access.ts`), allargati a un tipo «richiesta» (rifare o caricare).
- Interfaccia: `DossierHomeBlock` e `RowCard`, `DossierRow`, `GrowIn`, `Moment`, i passi in `src/fascicolo/steps/`,
  `StepRedoNotice`/`RedoReason`, `dossierStepRoute`, le rotte a sé in `app/(tabs)/home/`.
- Notifiche: `DossierRedoPush`, `useFixDossier`, `NotificationInboxScreen` (testi e tocco).
- Niente di nuovo da disegnare a parte i titoli «Carica …»/«Fotografa …» e il momento finale. Le anteprime servono
  per confermare scala, testi e momento.

## Contratto (definitivo, «Sviluppo Reglo» 26/12)
Testo completo: §«Contratto API» di `reglo-worktrees/students-pending-photo/plans/gestionale/012-fascicolo-richieste-singole.md`.
Cosa conta per l'app:

- **Come si chiede**: `GET /api/autoscuole/me/fascicolo?supports=requests`, niente header di versione. Senza il
  parametro, cioè le app installate oggi, la risposta resta quella di oggi: un già iscritto riceve `{ enabled: false }`
  e, con il fix del 26/12, resta sulla Home. **Il rischio delle app vecchie è chiuso**: `scope: "requests"` arriva
  solo a chi lo chiede.
- **Le risposte** (con `supports=requests`):
  - modulo spento, oppure già iscritto senza richieste aperte: `{ enabled: false }`;
  - nuovo iscritto o fascicolo attivato: la risposta di oggi più `scope: "full"`;
  - già iscritto con almeno una richiesta aperta: `enabled: true`, `scope: "requests"`, `gate: "approved"`,
    `access.status: "inside"`. `items` ed `extraDocuments` contengono solo le voci richieste, e `done`, `total`,
    `complete` contano solo quelle.
- **`outstanding`**:
  - `redo[]`: shape di oggi (`key`, `target`, `field`, `reasons`, `note`, `message`, `requestedAt`, `requestedBy`);
  - `todo[]`: shape di oggi (`key`, che può essere anche `other:<chiave>`, `title`, `field`) più `target`,
    `requestedAt`, `requestedBy`, `note`, `message`. Con `scope: "full"` questi campi sono `null` quando la voce
    manca ma nessuno l'ha chiesta;
  - `waiting[]`: sempre vuoto con `scope: "requests"`.
- **Voce → passo**: da `target` con la mappa di `src/fascicolo/redo.ts` (`STEP_OF`), che ha già tutte le voci
  chiedibili: `photo`, `signature`, `identity`, `residence_permit`, `health_card`, `medical_certificate`,
  `other:<chiave>`. Per le richieste «da caricare» si usa `target`, non `key` (la voce `identity_document` copre due
  passi).
- **Rifatta o caricata**: esce subito. Senza richieste aperte si torna a `{ enabled: false }`.
- **Push**: `fascicolo_redo` con `data.kind: "redo" | "missing"` (sezione 3). Recupero:
  `GET /api/autoscuole/notifications?supports=fascicolo_redo`, stesse righe con `kind`.

Cosa cambia nell'app (fase 3):
- `getMyDossier` aggiunge `?supports=requests`. I tipi in `regloApi.ts`: `scope?: "full" | "requests"`, e in
  `todo[]` i campi `target`, `requestedAt`, `requestedBy`, `note`, `message` facoltativi.
- **`scope: "requests"` = mai percorso**: `useContinueDossier`, il cancello in `app/_layout.tsx`, `enrollmentOpening`,
  `useFixDossier` e la card «Il tuo fascicolo» (`FascicoloScreen`, `DossierHomeCard`) non devono scattare. In Home la
  scala `dossierSlot` riceve le richieste (redo + todo richiesti), mai «Ti mancano X».
- Una cosa «da caricare» richiesta vale come un «redo» nella scala della Home, con titolo «Carica …»/«Fotografa …» e la
  nota o il `message` come riga.

## Domande
1. ~~Quali voci si possono chiedere «da caricare»?~~ **Chiusa dal contratto**: tutte, da rifare e mancanti: `photo`,
   `signature`, `identity`, `residence_permit`, `health_card`, `medical_certificate`, `other:<chiave>`. Fuori
   anagrafica, residenza, contratto e genitore, che per i già iscritti valgono su carta.
2. ~~Forma della risposta?~~ **Chiusa dal contratto**: `enabled: true` + `scope: "requests"` con le sole voci
   richieste, solo con `?supports=requests`.
3. ~~Profilo «I miei documenti»?~~ **Chiusa (Tiziano 26/12)**: ciò che ha già, in sola lettura, senza voci vuote.
4. ~~Notifica all'attivazione del fascicolo?~~ **Chiusa (Tiziano 26/12): sì**, `fascicolo_activated` «Completa il
   tuo fascicolo» (sezione 4).
5. ~~Momento finale?~~ **Chiusa (Tiziano 26/12)**: niente momento; «Inviato, la segreteria ricontrolla» e la card
   sparisce in modo morbido.

**Regola di Tiziano (26/12)**: prima di disegnare si verifica cosa c'è GIÀ nell'app (card della Home, passi,
«I miei documenti», notifiche, componenti v2) e lo si riusa o allinea. Nelle anteprime ogni pezzo dice se è
esistente (riusato o ritoccato) o nuovo, e perché serve il nuovo.

## Fasi
1. **Contratto**: leggere il contratto di «Sviluppo Reglo», allineare questo piano e chiudere le domande 1-2. ✅ (26/12)
   Le domande 3-5 spettano a Tiziano: le anteprime partono dopo le sue risposte.
2. **Anteprime** (regola frontend): Home con una richiesta da rifare, una da caricare, tre richieste; passo con la nota
   della segreteria; notifica; momento finale. Più la Home di oggi di un già iscritto, con le X su cosa cambia.
   Tavola in `/tmp/hiro-anteprime/fascicolo-rifare/`, ok di Tiziano.
3. **Logica e tipi**: `regloApi.ts` tollerante (`scope`, `todo` con richiesta), adattatori puri e cancello (mai
   `/iscrizione` né «Continua» con `scope: requests`), link diretti, test in `npm run test:dossier`.
4. **Interfaccia**: Home Pratica e Teoria, passi con la nota, notifiche (push ed elenco), momento finale. Fluidità:
   card in `GrowIn`, nessun fetch al tocco.
5. **Verifica e rilascio**: catture con dati finti affiancate alla tavola, transizioni registrate col bundle di
   produzione, doc (`docs/features/fascicolo.md`), commit; OTA solo dopo l'ok di Tiziano, e dopo il backend in prod.

## Stato
- **Fatto**: ricognizione (home Pratica e Teoria, `DossierHomeEntry`, passi a sé, notifiche, piano 017), piano scritto.
- **Fatto (26/12)**: fase 1. Contratto definitivo letto e riportato nella sezione «Contratto»; domande 1-2 chiuse;
  rischio delle app vecchie chiuso da `?supports=requests`; notifiche allineate a `fascicolo_redo` + `data.kind`.
- **Fatto (26/12, sera)**: risposte di Tiziano riportate nel piano: push `fascicolo_activated` sì (domanda 4);
  attivazione parziale = `scope: "requests"` con N voci (Home da 1 a N, varianti A/B); «Disattiva il fascicolo» =
  `enabled: false`, la card esce con `GrowIn` senza scatti; voce inviata fuori subito dall'app (sul web in
  «Fascicoli da approvare»).
- **Fatto (26/12, notte)**: domande 3 e 5 chiuse da Tiziano; regola «prima verifica l'esistente» nel piano.
- **Fatto (26/12, notte)**: fase 2, anteprime nell'app vera (bundle di produzione, dati finti, scena con
  `PracticeHome` perché nel simulatore c'è un account istruttore). Tavola
  `/tmp/hiro-anteprime/fascicolo-rifare/018/tavola-018.png` (copia in `.hiro-backup/fascicolo-rifare/018-tavola/`):
  - Home oggi | 1 richiesta | 3 (variante A) | 6 (variante B);
  - passo «Carica il certificato» col motivo;
  - Profilo › Documenti in sola lettura;
  - per ogni pezzo: esistente, ritoccato o nuovo.
  Scelte proposte nella tavola:
  - etichetta unica «Te lo chiede la segreteria», con l'icona a linea che distingue rifare e caricare;
  - variante B senza pagina nuova: il tocco apre la prima voce e la card scala da sola;
  - motivo anche sulla prima schermata del passo.
  Codice d'anteprima in `refs/hiro/018-anteprime` (10f47ea5): la logica pura (`dossierRequests`,
  `requestsHomeState`, tipi) è riusabile nella fase 3; il resto è FORZATURA LOCALE.
- **Fatto (26/12)**: tavola approvata da Tiziano (decisioni sotto). Fase 3, logica e tipi:
  - `getMyDossier` con `?supports=requests`; tipi `scope` e `todo` con la richiesta; `requestKind` e
    `fascicolo_activated` nelle notifiche (anche in `supports` del recupero);
  - `src/fascicolo/requests.ts` (puro): `dossierRequests` (prima da rifare, poi da caricare, documenti in più in
    fondo), `requestsHomeState` (1 = card della richiesta, da 2 = riepilogo), passo per push e link diretti, testi
    delle notifiche;
  - mai percorso con `scope: requests`: `homeDossierState`, `hasDossierFixes`, `enrollmentOpening` (`requests`),
    `useContinueDossier`, rotte `fascicolo/` e `fascicolo/[voce]` (passo solo se chiesto, se no Home);
  - push `fascicolo_redo` e righe dell'elenco: dritti al passo della richiesta (`useOpenDossierRequest`);
    `fascicolo_activated`: rilettura e Home;
  - test `tests/dossier/requests.test.ts` (96/96 col resto del fascicolo), `tsc` pulito.
  La domanda su «Documenti» a fascicolo spento la fa Hiro a «Sviluppo Reglo».
- **Fatto (26/12, notte)**: fase 4 (a47d982a). Card della richiesta e riepilogo «N cose da sistemare» da 2
  voci (timbro, pattern di «Ti mancano X»), card in `GrowIn` e testo in `SmoothSwap` nelle due Home, passo senza
  linea del percorso, motivo nella prima schermata del certificato, «Inviato» (etichetta «Fatto», 092fd2a1) dopo
  l'ultima. Fase 5 in parte: catture col bundle di produzione e tavola affiancata
  `/tmp/hiro-anteprime/fascicolo-rifare/018/tavola-018-finale.png` (copia in `.hiro-backup/fascicolo-rifare/018-finali/`),
  doc in `docs/features/fascicolo.md` e `docs/impact-map.md`. Scena di prova tolta dal codice.
- **Fatto (26/12, mattina)**: piano 018 in prod (master d818a37c). **Cambio di Tiziano (26/12 05:15): percorso
  breve.** Da 2 richieste il tocco sul riepilogo «N cose da sistemare» apre i soli passi chiesti in fila,
  nell'ordine del fascicolo normale, con la linea di avanzamento del percorso (metà al passo 1 di 2, piena al 2;
  nessuna scritta in più); salvato un passo si va al successivo, dopo l'ultimo «Inviato» e Home. Una richiesta
  sola = passo a sé senza linea, come prima. La X esce subito: le voci salvate restano fatte, la card mostra le
  rimaste. Riusati `StepsRunner` (esportato, prop `phases`/`noticeFor`/`sheetFor`), guscio, linea e `Moment`;
  nuovi solo `RequestsFlow` + rotta `home/fascicolo-richieste`, `requestsRunSteps`, `requestNoticeOf`,
  `useOpenDossierStep`. Trovato e corretto in prova: nel Release il secondo passo restava bianco (il guscio nasceva
  con l'opacità d'uscita del passo prima) → `armed` in `DossierStepShell` (vale anche per l'iscrizione).
  Motivo del rifare letto anche da `outstanding.redo`. Branch `feat/fascicolo-percorso` (da e31338e6), worktree
  `reglo-mobile-worktrees/fascicolo-percorso`; catture in `/tmp/hiro-anteprime/fascicolo-percorso/` (copia in
  `.hiro-backup/fascicolo-percorso/catture/`).
- **In corso**: niente. Si aspetta il via di Hiro all'OTA del percorso breve (runtime 2.5.1, production, iOS e
  Android), poi branch su master e push.
- **Prossimo passo**:
  - transizioni registrate il 26/12 col bundle di produzione (scena in `refs/hiro/018-catture`, `s=trans`):
    3 → 2, 2 → «Inviato», «Inviato» → Home di sempre. Nessun buco oltre 40 ms; ogni cambio dura ~340 ms
    (`SmoothSwap` condiviso: 120 ms in uscita, ~50 ms di card vuota mentre React cambia il testo, 200 ms in entrata).
    Deciso (Hiro, 26/12): `SmoothSwap` resta così, 340 ms vanno bene; non si cambia il ritmo delle Home.
  - In attesa: ok di Tiziano sulle catture finali e backend in prod; poi, solo col via di Hiro, merge su master e
    OTA 2.5.1.
    Video in `.hiro-backup/fascicolo-rifare/018-finali/`;
  - poi, con l'ok di Tiziano e il backend in prod, merge e OTA (mai senza ok).
  - Titolo del riepilogo corretto in «N cose da sistemare» (una riga, come la variante B approvata): da ricatturare
    insieme alle transizioni, perché la ricattura richiede una build con la scena di prova.
- **Decisioni**:
  - strada 2 di Tiziano (26/12): richieste singole o fascicolo attivato;
  - solo richieste, mai l'elenco del fascicolo (Tiziano 26/12);
  - si riusano i passi a sé e la scala di Home del piano 017 (meno superfici nuove, stessa esperienza degli altri
    allievi);
  - push `fascicolo_activated` sì (Tiziano 26/12);
  - attivazione anche parziale, come `scope: "requests"` con più voci: la Home regge da 1 a N (Tiziano 26/12);
  - «Disattiva il fascicolo» = `enabled: false`, la card esce senza scatti (Tiziano 26/12).
  - **Tavola 018 APPROVATA** (Tiziano 26/12, notte):
    - più richieste = **variante B già da 2 voci**: UNA card di riepilogo «N cose da sistemare» (titolo identico alla variante B approvata, su una riga: Tiziano
      26/12, al confronto con la tavola finale), niente
      righe sotto, con la card/il pattern del fascicolo normale di oggi (`DossierHomeBlock`, card «missing»), non
      un componente nuovo. Una voce sola = la card della singola richiesta;
    - nel passo di una richiesta singola la barra di avanzamento del percorso in basso va TOLTA;
    - finita la fase 3 si va avanti con la fase 4 senza fermarsi; poi catture finali affiancate alla tavola
      (HIRO_SHOT, in `/tmp/hiro-anteprime/fascicolo-rifare/`).
  - Il campo della push è `data.requestKind` (`redo` | `missing`), non `data.kind` (che è il tipo della push):
    contratto aggiornato di «Sviluppo Reglo». `fascicolo_activated` ha `data: { mode: full|partial, targets,
    activatedAt }`; la parziale non manda le `fascicolo_redo` delle sue voci, il tocco porta alla Home.
- **File toccati** (fase 3): `src/types/regloApi.ts`, `src/types/notifications.ts`, `src/services/regloApi.ts`, `src/fascicolo/{requests,access,redo,enrollment,useContinueDossier}.ts`, `src/screens/allievoHome/homeModel.ts`, `src/screens/enrollment/EnrollmentFlow.tsx`, `src/components/fascicolo/DossierHomeEntry.tsx`, `src/screens/NotificationInboxScreen.tsx`, `app/(tabs)/home/fascicolo/{index,[voce]}.tsx`, `tests/dossier/requests.test.ts`.
- **Worktree**: `reglo-mobile-worktrees/fascicolo-rifare`, branch `fix/fascicolo-rifare` (già in master fino a
  320d7cfa). Il suo `node_modules` è un collegamento a `road-v2`.
