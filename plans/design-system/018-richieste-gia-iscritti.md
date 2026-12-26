# 018 — Già iscritti «non disturbarli»: solo le richieste della segreteria (mobile)

Decisione di Tiziano, 26/12/2026 («strada 2»). Web e backend li fa «Sviluppo Reglo», che scriverà il contratto API di
`/api/autoscuole/me/fascicolo` per questo caso: **qui niente codice finché il contratto non c'è**. Precedenti: piano 017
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
- **Più richieste**: la prima è la card; sotto, le altre in righe calme (`DossierRow`, «Da fare» o «Da rifare» in
  nero), al massimo 3 più «Mostra tutte». Niente timbro, niente «Ti mancano X»: non deve sembrare un fascicolo.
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
- Push e riga nell'elenco: per le cose da rifare resta «Una cosa da rifare» (`fascicolo_redo`); per le cose da
  caricare serve un tipo nuovo o un campo nel payload (es. `fascicolo_request`), da decidere nel contratto.
- **Tocco = dritto al passo di quella richiesta** (rotta a sé, sopra la Home). **Mai `/iscrizione`**: per chi ha il
  fascicolo spento il percorso non esiste.
- Richiesta già soddisfatta o ritirata: il tocco porta alla Home, senza errori e senza skeleton che si chiude (lo fa
  già il fix del 26/12).
- La push rilegge il fascicolo (come oggi), così la card in Home c'è quando l'allievo apre l'app.

### 4. Quando ha risposto a tutto
- Ogni richiesta salvata diventa «in verifica» lato server: in Home quella card sparisce. Lo stato «in verifica»
  l'allievo non lo vede: per lui la cosa è fatta.
- **Ultima richiesta salvata**: alla chiusura del passo, un piccolo momento a pagina (`Moment`, icona 3D, «Fatto»,
  riga «L'autoscuola lo ricontrolla.», `fixedLine` di oggi, va via da solo o al tocco). Poi la Home torna quella di
  sempre, senza card del fascicolo. Niente coriandoli: non è l'iscrizione.
- La segreteria rimanda indietro di nuovo: nuova push, la card torna.
- **Fascicolo attivato** dalla segreteria: l'allievo passa al comportamento del piano 017 (card «Ti mancano X»,
  «Il tuo fascicolo», eventuale «Blocca app»), senza schermata d'attesa né benvenuto. Una notifica che spieghi il
  cambio va decisa nel contratto (proposta: «L'autoscuola ti ha chiesto di completare il fascicolo»).

### 5. Cosa NON vede (fascicolo spento, anche con richieste aperte)
- L'elenco «Il tuo fascicolo», il conteggio «3 di 7», la card «Continua», il percorso `/iscrizione`, la schermata di
  blocco.
- Link diretti `fascicolo/<voce>` (push vecchie, avvisi): aprono il passo solo se c'è una richiesta aperta su quella
  voce, altrimenti la Home.
- Profilo «I miei dati» e «I miei documenti»: restano come oggi per chi ha il fascicolo spento (da confermare col
  contratto, vedi domande).

## Cosa si riusa
- Logica pura: `dossierFixes`, `fixCta`, `fixSentence`, `reasonLabel` (`src/fascicolo/redo.ts`), `dossierSlot`
  (`homeModel.ts`), `homeStateOf` (`access.ts`), allargati a un tipo «richiesta» (rifare o caricare).
- Interfaccia: `DossierHomeBlock` e `RowCard`, `DossierRow`, `GrowIn`, `Moment`, i passi in `src/fascicolo/steps/`,
  `StepRedoNotice`/`RedoReason`, `dossierStepRoute`, le rotte a sé in `app/(tabs)/home/`.
- Notifiche: `DossierRedoPush`, `useFixDossier`, `NotificationInboxScreen` (testi e tocco).
- Niente di nuovo da disegnare a parte i titoli «Carica …»/«Fotografa …» e il momento finale. Le anteprime servono
  per confermare scala, testi e momento.

## Contratto: cosa serve all'app (proposta da girare a «Sviluppo Reglo»)
Proposta preferita, perché riusa tutta la macchina di oggi: per chi ha il fascicolo spento ma richieste aperte,
`GET /me/fascicolo` risponde
`{ enabled: true, scope: "requests", access: { status: "inside" }, gate: "approved", items: [solo le voci richieste], extraDocuments: [...], outstanding: { todo, redo, waiting: [] } }`.
- **Rifare**: `redo` come oggi. **Caricare**: `todo` con `requestedAt`, `requestedBy`, `note` (oggi `todo` non li ha).
- Senza richieste: `{ enabled: false }` come oggi. Fascicolo attivato: risposta piena, senza `scope`.
- L'app legge `scope` in modo tollerante: un'app vecchia (senza questo piano) vedrebbe `enabled: true` con poche voci.
  **Rischio**: `useContinueDossier` e il cancello potrebbero aprire il percorso. Da verificare sulle app già
  installate: se servisse, il backend manda `scope: "requests"` solo dalla versione con questo piano
  (`x-app-version`).
- Push: `fascicolo_redo` (rifare) e un tipo per «caricare», con `data.voce` e `data.campo` (link REG-877) per aprire
  dritto il passo.

## Domande aperte (per il contratto o per Tiziano)
1. Quali voci si possono chiedere «da caricare»? Proposta: foto, firma, documento d'identità, permesso, tessera,
   certificato, documenti in più. Restano fuori residenza, contratto e genitore (per i già iscritti valgono su carta).
2. Forma della risposta: `scope: "requests"` (proposta sopra) o `enabled: false` con un elenco `requests` a parte?
3. Profilo «I miei documenti» per chi ha solo richieste: mostra le voci richieste o resta com'è?
4. Notifica all'attivazione del fascicolo: sì/no e con quale testo.
5. Momento finale dopo l'ultima richiesta: lo vuole Tiziano o basta che la card sparisca?

## Fasi
1. **Contratto**: leggere il contratto di «Sviluppo Reglo», allineare questo piano e rispondere alle domande aperte.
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
- **In corso**: niente, si aspetta il contratto API di «Sviluppo Reglo».
- **Prossimo passo**: alla consegna del contratto, fase 1: confrontarlo con «Contratto: cosa serve all'app» e
  «Domande aperte», aggiornare questo piano e chiedere a Tiziano solo ciò che il contratto non chiude.
- **Decisioni**:
  - strada 2 di Tiziano (26/12): richieste singole o fascicolo attivato;
  - solo richieste, mai l'elenco del fascicolo (Tiziano 26/12);
  - si riusano i passi a sé e la scala di Home del piano 017 (meno superfici nuove, stessa esperienza degli altri
    allievi).
- **File toccati**: solo questo piano (nessun codice).
- **Worktree**: `reglo-mobile-worktrees/fascicolo-rifare`, branch `fix/fascicolo-rifare` (già in master fino a
  320d7cfa). Il suo `node_modules` è un collegamento a `road-v2`.
