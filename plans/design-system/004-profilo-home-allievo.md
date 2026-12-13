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
  - Fase 1: Profilo allievo in v2 (`SettingsScreen`), stesso scheletro della «Tu». Card con
    guide fatte e ore al volante (solo in pratica, con almeno una guida; tocco → tab Guide),
    sezioni La tua iscrizione · Contatti · Preferenze · Account, «Informazioni» al posto
    della versione in fondo (rotte `settings/about` e `home/about`). `TabPage` ha ora l'header
    che collassa (titolo piccolo 16/600 + filo, insieme) e l'indietro opzionale (profilo
    «in attesa» aperto dalla Home). Provato sul simulatore (allievo6, staging).
- **In corso**: niente (fase 1 chiusa, attesa del via).
- **Prossimo passo**: fase 2, i rami del Profilo: `ProfileDataScreen`, `ProfileDocumentsScreen`
  (+ `DocumentViewer`), `StudentAvailabilityScreen` + `StudentPreciseSheet`, `le-tue-guide`,
  `InstructorLinkScreen`, `profile-edit`: da Clay a v2, uno alla volta, provati sul simulatore.
- **Decisioni**:
  - Profilo allievo = stesso scheletro della «Tu» (§3.1 del DS): coerenza fra ruoli.
  - L'icona telefono è ora piena (variante «c», commit b46784a) anche nelle righe con le
    icone a linea («Cellulare»): da far notare a Tiziano.
- **File toccati**: `src/screens/SettingsScreen.tsx`, `src/components/v2/TabPage.tsx`,
  `src/profile/EditableFace.tsx` (nuovo, spostato da `MoreScreen`), `src/screens/MoreScreen.tsx`,
  `src/hooks/useStudentHistory.ts` (nuovo, chiave unica dello storico), `src/screens/StudentGuideScreen.tsx`,
  `src/components/StudentProfileParts.tsx` (tolta la vecchia testata), `app/(tabs)/{settings,home}/about.tsx`,
  `app/(tabs)/{settings,home}/_layout.tsx`.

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
