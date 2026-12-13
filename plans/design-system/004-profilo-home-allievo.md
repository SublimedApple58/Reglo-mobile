# 004 — Profilo e Home allievo in design system v2 (ricorsivo)

Richiesta (Hiro per Tiziano, 13/12/2026 notte): rifare per l'app ALLIEVO, in quest'ordine,
(1) il **Profilo** col pattern Profilo di Airbnb 1:1, poi (2) la **Home** con tutte le
varianti di stato e una scala di priorità; ricorsivamente ogni foglio e schermata che si
apre da lì. Per ogni apertura: ZOOM, FOGLIO o PUSH, col motivo (§4.1 del design system).
Le scelte di design le prendo io seguendo le regole; Tiziano guarda dal vivo sul
simulatore. Fermarsi a fine sezione con l'elenco delle aperture.

Regole fisse (oltre a `docs/design-system.md`): Airbnb 1:1 per misure e stile, chiaro e
arioso; lime mai a contatto col nero (`V2.onLime` verde scuro); niente pillole, eyebrow
né card fluttuanti; card con icona 3D al massimo 2 righe; fogli ad altezza adattiva con X
nel tondo grigio e senza grabber; CTA nere #222 (lime solo nella barra fissa in fondo),
raggio 12, caricamento a tre puntini; skeleton e dissolvenze 200–300 ms senza overshoot,
niente `useReducedMotion`; segmented trascinabili; icone 3D prima dalla web app, poi
Gemini col prompt del DS. Un solo simulatore e un solo Metro (di Tiziano, già accesi).

## Fasi

1. **Profilo allievo** — `SettingsScreen` passa da Clay a v2 come la «Tu» dell'istruttore
   (`TabPage` + `ProfileHeroCard` + `ListSection`/`ListRow` con icone a linea); header che
   collassa (titolo piccolo e filo quando il titolo grande passa sotto la barra). Nessuna
   riga in meno.
2. **Rami del Profilo** — ogni pagina e foglio che si apre dal Profilo, in v2:
   «I tuoi dati», «Documenti» (+ visore, testo del contratto), «Disponibilità» (+ foglio
   del giorno, orario), «Le tue guide», «Scansiona QR», modifica nome/cellulare,
   Notifiche, Esci, Elimina account.
3. **Home allievo: mappa degli stati** — elenco di tutti gli stati possibili (esame
   vicino, prossima guida, crediti finiti, nessuna guida, fascicolo da completare,
   autoscuola senza Road, nuovo iscritto, in attesa…) con la scala di priorità: UNA card
   protagonista che si popola dallo stato, al massimo 1–2 card piccole, il resto righe.
4. **Home allievo: implementazione** della scala e delle varianti, provate sul simulatore
   (dati di prova su staging solo dove già esistono; niente dati nuovi senza ok).
5. **Rami della Home** — ogni foglio e schermata che si apre dalla Home, in v2.

## Stato

- **Fatto**:
  - Fase 1: Profilo allievo in v2 (`SettingsScreen`), stesso scheletro della «Tu» (commit 646b037).
  - Fase 2: i rami del Profilo in v2, provati sul simulatore (allievo6, staging):
    - «I tuoi dati» e «Documenti» su `PushPage`; dati = righe col filo, documenti = miniature
      piatte raggio 12, testo a 13; su iOS il tocco apre il visore con lo zoom nativo.
    - «Disponibilità» su `PushPage` con «Salva» nella barra fissa che copre la tab bar; editor
      (`StudentAvailabilityPicker`, `StudentWeekGrid`, `TimeWheel`, `StudentPreciseSheet`) in v2:
      vale anche per registrazione e onboarding che lo usano.
    - «Le tue guide» (`LessonsOverview`, anche `home/all-lessons`) e testo del contratto: `FormSheet` v2.
    - «Scansiona QR»: momenti a tutta pagina v2, scanner con la X tonda e la linea bianca.
    - `PushPage`: header che collassa (titolo piccolo + filo insieme) e `footer`.
    - Cornetta: `phone` a linea nelle righe, `phoneFill` piena nei tondi grigi (scelta di Tiziano 13/12).
    - Volto della card protagonista piatto (`Face`): prima le iniziali erano viola col rilievo clay.
    - Header di `TabPage` controllato anche sulla «Tu» (via rotta locale `app/dev`, poi tolta): coerente.
- **In corso**: niente (fase 2 chiusa, attesa del via).
- **Prossimo passo**: fase 3, la mappa degli stati della Home allievo. Leggere `AllievoHome*`/home
  dell'allievo e gli stati che già gestisce, scrivere nel piano l'elenco degli stati con la scala di
  priorità (UNA card protagonista, al massimo 1–2 card piccole, il resto righe) e le aperture.
- **Decisioni**:
  - Profilo allievo = stesso scheletro della «Tu» (§3.1 del DS): coerenza fra ruoli.
  - Pagine del Profilo = `PushPage` come le pagine della «Tu» (Veicoli, Luoghi…), non `TabPage`.
  - Una barra d'azione fissa in fondo prende il posto della tab bar (§4.1): fatto in `PushPage`
    (`useTabBarCover` + `useTabPageReserve` per scendere nello spazio riservato dallo stack).
  - «Le tue guide»: niente glifi colorati né etichetta di stato a destra (pillole mascherate);
    lo stato sta nella riga grigia, solo in «Tutte».
  - QR: icone 3D `scambio`, `festa`, `barriera` già nel set; niente icone nuove.
- **Da verificare**: lo zoom miniatura → visore non si è potuto provare (allievo6 non ha documenti;
  niente dati nuovi senza ok). Serve un allievo con documenti caricati su staging.
- **File toccati (fase 2)**: `src/components/v2/{PushPage,List,LineIcon,IconButton}.tsx`,
  `src/components/tabBarSpace.ts`, `src/utils/sheetPresentation.ts` (fondo bianco di `SCROLL_SHEET`),
  `src/profile/{ProfileDataScreen,ProfileDocumentsScreen,DocumentViewer,EditableFace}.tsx`,
  `src/screens/{StudentAvailabilityScreen,InstructorLinkScreen}.tsx`, `src/components/InstructorQrScanner.tsx`,
  `src/components/studentAvailability/{StudentAvailabilityPicker,StudentWeekGrid,TimeWheel,StudentPreciseSheet}.tsx`,
  `src/components/LessonsOverview.tsx`, `app/(tabs)/settings/{_layout,le-tue-guide}.tsx`,
  `app/(tabs)/home/{_layout,all-lessons,fascicolo-contratto-testo}.tsx`, docs (DS §1.6 e tabella
  componenti, `student-profile`, `instructor-qr-link`, `guide-annullate`).

## Aperture (zoom / foglio / push)

Si riempie fase per fase. Regola: zoom solo su un elemento piatto che diventa il
dettaglio; mai su card con ombra; foglio per azioni rapide e scelte; push per pagine.

**Profilo (fase 1)**
- Numeri della card → tab Guide: **cambio tab**, niente animazione (sono le guide stesse).
- «I tuoi dati», «Documenti» → **push**: pagine piene col titolo grande, elenchi lunghi.
- «Nome», «Cellulare» → **foglio**: un campo, azione rapida (form sheet v2).
- «Email» → nessuna apertura (non si cambia dall'app).
- «Le tue guide» (fuori dalla pratica) → **foglio** che scorre (oggi `SCROLL_SHEET`; si rivede in fase 2).
- «Disponibilità» → **push**: pagina piena con le fasce, ci si lavora.
- «Scansiona QR» → **schermo intero**: fotocamera.
- «Notifiche» → permesso di sistema o Impostazioni di iOS (niente pagina nostra).
- «Informazioni» → **foglio**: due righe di sola lettura.
- «Esci» → subito; «Elimina account» → avviso nativo di conferma.
- Nessuno zoom: la card protagonista ha l'ombra (§4.1: mai zoom su card con ombra) e le
  righe non diventano il dettaglio.

**Rami del Profilo (fase 2)**
- «I tuoi dati» → «Contratto» / «Informativa privacy» → **foglio** (testo lungo che scorre nel
  form sheet; niente elemento che diventi il testo).
- «Documenti» → miniatura → visore: **zoom** su iOS (la miniatura è piatta e diventa il documento
  grande; contenitore fermo), Android dissolvenza. Il ritorno torna nella miniatura.
- «Disponibilità» → «Aggiungi un orario preciso» / un orario in lista → **foglio** (scelta rapida).
  «Salva» → nessuna apertura (scrive, toast).
- «Le tue guide» (foglio) → una guida (solo dalla Home, `onOpenDetail`) → chiude il foglio e apre il
  dettaglio: da un foglio non si spinge (§4.1).
- «Scansiona QR» (schermo intero) → «Inserisci il codice a mano» e gli stati: **cambio di contenuto**
  nella stessa schermata (dissolvenza), nessuna nuova apertura; «Vai alle guide» chiude e va alla Home.
- «Nome» / «Cellulare» (`profile-edit`) e «Informazioni»: erano già fogli v2, invariati.
