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
- **Ultima richiesta salvata** (il passo ha salvato con `scope: "requests"` e la rilettura dà `enabled: false`): alla
  chiusura del passo, un piccolo momento a pagina (`Moment`, icona 3D, «Fatto»,
  riga «L'autoscuola lo ricontrolla.», `fixedLine` di oggi, va via da solo o al tocco). Poi la Home torna quella di
  sempre, senza card del fascicolo. Niente coriandoli: non è l'iscrizione. Momento sì o no: domanda 5, a Tiziano.
- La segreteria rimanda indietro di nuovo: nuova push, la card torna.
- **Fascicolo attivato** dalla segreteria: l'allievo passa al comportamento del piano 017 (card «Ti mancano X»,
  «Il tuo fascicolo», eventuale «Blocca app»), senza schermata d'attesa né benvenuto. La risposta diventa
  `scope: "full"`. La push `fascicolo_activated` («Completa il tuo fascicolo») il backend la manda solo se Tiziano
  la vuole (domanda 4). Se sì, l'app la dichiara in `supports` delle notifiche e il tocco porta alla Home.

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
3. Profilo «I miei documenti» per chi ha solo richieste: mostra le voci richieste o resta com'è? **A Tiziano.**
4. Notifica all'attivazione del fascicolo (`fascicolo_activated`, «Completa il tuo fascicolo»): sì o no? **A Tiziano.**
5. Momento finale dopo l'ultima richiesta, o basta che la card sparisca? **A Tiziano.**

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
- **In corso**: niente, si aspettano le risposte di Tiziano alle domande 3, 4 e 5 (girate da Hiro).
- **Prossimo passo**: con le risposte, fase 2. Anteprime in `/tmp/hiro-anteprime/fascicolo-rifare/` con dati finti
  della forma del contratto (`scope: "requests"`): Home con una richiesta da rifare, una da caricare, tre richieste;
  passo con la nota; riga e push «Una cosa da caricare»; momento finale solo se Tiziano lo vuole; Home di oggi di un
  già iscritto con le X.
- **Decisioni**:
  - strada 2 di Tiziano (26/12): richieste singole o fascicolo attivato;
  - solo richieste, mai l'elenco del fascicolo (Tiziano 26/12);
  - si riusano i passi a sé e la scala di Home del piano 017 (meno superfici nuove, stessa esperienza degli altri
    allievi).
- **File toccati**: solo questo piano (nessun codice).
- **Worktree**: `reglo-mobile-worktrees/fascicolo-rifare`, branch `fix/fascicolo-rifare` (già in master fino a
  320d7cfa). Il suo `node_modules` è un collegamento a `road-v2`.
