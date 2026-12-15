# 009 — Flussi iniziali, iscrizione, fascicolo e momenti in v2

## Obiettivo
Portare in v2 (docs/design-system.md, copia 1:1 di Airbnb) tutto ciò che è ancora nel vecchio stile clay/3D nero:
accesso e registrazione, onboarding, iscrizione, creazione del fascicolo, i momenti a tutta pagina («Eccoti» col fondo
arancio a raggi, CTA a capsula clay, logo nel riquadro scuro), coriandoli e animazioni poco fluide.
Regole: momento = icona 3D al centro, titolo, una riga, CTA `#222`; logo dell'autoscuola accanto al nome; lime solo
via token; niente pillole; animazioni 200–300 ms senza rimbalzo; skeleton v2; header nativo. Nessuna funzione sparisce.
Riferimento di Tiziano: `~/Developer/hiro/data/uploads/2026-12-14/mxnwgoyh-434cdcb3-foto-1797290560-1.jpg`
(«Eccoti, Tiziano!» di oggi: raggi arancio, coriandoli, logo nel riquadro scuro, CTA capsula clay).
Il codice NON si tocca finché Tiziano non approva le anteprime.

## Fasi
1. Inventario ricorsivo di schermate, fogli e momenti (sotto).
2. Anteprime dei momenti a tutta pagina (Eccoti, Ci siamo, Rieccoti, Fatto, Inviato/Sistemato, sala d'attesa,
   `fascicolo-fatto`, festa del QR istruttore), con accanto le schermate di oggi e una X su ciò che si toglie.
3. Anteprime del fascicolo: schermata «Il tuo fascicolo», guscio dei passi, ogni passo (tessera, luogo, documento,
   permesso, residenza, foto e firma, foto, certificato, genitore, contratto) e i loro fogli.
4. Anteprime dell'iscrizione (`EnrollmentFlow`: scene e foglio fascicolo) e dei residui di accesso/onboarding
   (passo «È la tua autoscuola?», scelta autoscuola, caricamento, aggiornamento obbligatorio, manutenzione).
   → STOP: approvazione di Tiziano.
5. Codice: pezzi condivisi v2 (momento a tutta pagina, guscio dei passi, righe del fascicolo, skeleton v2), via
   `Sunburst`/`Confetti`/`ClayButton` dai flussi.
6. Codice: momenti. 7. Codice: fascicolo. 8. Codice: iscrizione e residui di accesso.
9. Verifica sul simulatore (catture affiancate alle anteprime), docs e pulizia.

## Inventario (fase 1, 15/12/2026)
Conteggio: accesso e registrazione 23 · onboarding 10 · iscrizione 24 · fascicolo 18 · momenti 18 (≈93 voci,
con sovrapposizioni: i passi del fascicolo stanno sia nell'iscrizione sia nella home).

### Già v2 (si controllano soltanto, non si rifanno)
- `(auth)`: benvenuto `AuthWelcomeScreen`, `login-sheet`, recupero password (foglio e pagina), `signup`
  (`SignupFlow` + passi codice, nome, email, telefono, password, nascita, patente, cambio, disponibilità,
  conferma), `first-access`, `country-picker`, `student-day`, `role-blocked`.
- `onboarding`: `SessionFlow` e passi, `student-day`, `country-picker`, `OnboardingExit`.
- `fascicolo-contratto-testo`, `fascicolo-firma` / `settings/signature`, `AllievoLicensedScreen`,
  `InstructorLinkScreen`.
- Residui clay dentro schermate v2: `FlowShell` (momento con `Icon3D`, `ClayScrollHint`), `SignupSchoolStep`
  («È la tua autoscuola?»: tessera `Icon3D`), `CompanySelectScreen` (`Icon3D`), `ToastNotice` nel recupero
  password, coriandoli del compleanno in `SignupBirthStep`.

### Da rifare (clay / vecchio)
- **Iscrizione** `app/iscrizione/index.tsx` → `EnrollmentFlow` (scene: caricamento, benvenuto `EccotiMoment` +
  `ClayButton` «Andiamo», ripresa «Rieccoti», passi in linea, «Inviato», «Sistemato», sala d'attesa `WaitingRoom`
  con tre stati e «…» → «Esci», «Ci siamo» + «Entra», «Fatto» + coriandoli); fogli `iscrizione/fascicolo`
  (`SheetScaffold` clay), `iscrizione/luogo`, `iscrizione/contratto-testo`, `iscrizione/firma`; passi
  `PhotoStep` (fotocamera a tutto schermo) e `SignatureStep`.
- **Fascicolo** (home allievo): `fascicolo/index` e `[voce]` (`FascicoloScreen`, `ClayNavBar`), passi a tutto
  schermo `fascicolo-tessera`, `-documento`, `-permesso`, `-residenza`, `-foto-firma`, `-certificato`, `-genitore`,
  `-contratto`; fogli `fascicolo-luogo` (`ClayList`, `ClaySearchField`), `fascicolo-foto` (`ClayButton`,
  `ClayField`); momento `fascicolo-fatto` (trofeo + coriandoli, si chiude da solo dopo 3,8 s). Pezzi comuni
  `DossierStepShell`, `StepParts`, `DossierParts`, `DossierHomeEntry` (card in Home).
- **Momenti**: `EccotiMoment`, `CiSiamoMoment` (`WarmMoments.tsx`: raggi `Sunburst`, `OrangeGlow`, stelle filanti,
  50 coriandoli), `ResumeMoment`, `DoneMoment`, `CalmMoment`, `WelcomeMoment` (non usato: da togliere)
  (`Celebration.tsx`), `BookingSuccessOverlay` (card su velo con video STOP→OK, dopo prenotazione e presa),
  `MaintenanceScreen` (parte clay), `ForceUpdateScreen` e `LoadingScreen` (vecchi), `AllievoAwaitingScreen`
  (home in attesa, parti `WarmHome` clay).
- **Logo nel «riquadro navy»**: è `SchoolLogo` (`src/components/SchoolMark.tsx`) senza logo caricato: iniziali su
  `CLAY.ink` `#111` con raggio 0,26 (in `WarmMoments` con un anello). Va ridisegnato col logo vero accanto al nome.
- **Pezzi da togliere dai flussi**: `ClayButton`, `ClayIconButton`, `ClayField`, `ClayList`, `ClaySearchField`,
  `ClaySegmented` (nel fascicolo; il segmentato v2 resta `ClaySegmented` solo se è la regola fissa «selettori a più
  opzioni»: da verificare), `ClayNavBar`, `SheetScaffold` look clay, `Skeleton` vecchio (RN `Animated`) → v2,
  `Sunburst`/`OrangeGlow`/`Streamer`/`Confetti`/`Pop`/`Rise`, `LinearGradient` decorativi.
- Animazioni: solo Reanimated + `react-native-svg`; nessuna Lottie; coriandoli fatti a mano in `Celebration.tsx`.
- Asset 3D: `assets/icons3d-ai/` (festa, chiavi, clessidra, busta, timbro, certificato, fotocamera, penna, polaroid,
  pin, telefono, persone, cartellino, barriera…), `assets/vita/`, `assets/morale/` (trofeo), `assets/web/3d/`.

## Stato
- **Fatto**: fase 1 (inventario, 15/12/2026). Fase 2 (15/12/2026): 12 anteprime in `/tmp/hiro-anteprime/009/`
  (`01-eccoti` … `12-qr-festa`, .html/.png; generatore `gen.py` + `momenti.json`, foto con `shot.mjs`), ognuna con la
  cattura di oggi (`oggi/`, 17 catture fatte con le rotte di prova `app/dev/m9-momento.tsx` e `m9-qr.tsx`, NON in
  commit) e le X su ciò che si toglie. Modello unico del momento v2: fondo bianco, icona 3D 170 (misura di Airbnb, 510
  px a 3x), titolo 25/600 centrato, riga 14/400 grigia, logo 24 accanto al nome dell'autoscuola (senza logo: iniziali
  su tondo grigio chiaro), CTA nera 48 raggio 12 fissa in fondo, secondario grigio 40; via raggi, aloni, stelle
  filanti, icone attorno, riquadro scuro del logo, capsule clay.
- **Fase 2, ritocco (15/12)**: nelle sale d'attesa 08, 09, 10 torna il logo accanto al nome (regola: il logo c'è sempre
  accanto al nome), riga «Autoscuola Riviera lo sta guardando / aspetta solo questo / ti chiede di rifarla».
- **Fatto fase 3 (15/12/2026)**: 12 anteprime del fascicolo in `/tmp/hiro-anteprime/009/fascicolo/` (`01-fascicolo` …
  `12-luogo-di-nascita`, .html/.png; generatore `gen.py` + `pagine.json`, foto con `shot.mjs`), ognuna con l'oggi e le X.
  Catture di oggi in `fascicolo/oggi/` (17) con la rotta di prova `app/dev/m9-fasc.tsx` (`?s=<nome>`: risposte finte,
  scritture bloccate) più `app/dev/m9-luogo.tsx`, `m9-fotosheet.tsx` e due righe in `app/dev/_layout.tsx`: NON in
  commit. Serve la sessione (allievo6) perché contratto e genitore partono solo da una lettura fresca. La rotta sostituisce i metodi di `regloApi` per tutta l'app (blocca anche il login) finché non ricarichi: prima il login, poi la rotta, a fine catture reload via websocket di Metro.
  Proposta v2: «Il tuo fascicolo» = `PushPage`, UNA riga-card (icona 3D, 2 righe) per la prossima cosa o quella da
  rifare (motivo fra virgolette), poi «Da fare»/«Fatti» a righe tipo Profilo con icona a linea; passi nel guscio della
  registrazione v2 (`FlowShell`: tondo grigio, X nuda, titolo 25/600, barra di avanzamento sopra la CTA, secondario come
  link), via l'icona 3D con alone dai passi; campi v2 (`TextField`/`FieldGroup`/`SelectField`), `Segmented` v2,
  riquadri foto grigi piatti, contratto = riga che apre il testo + `Checkbox` v2, fogli v2.
- **Fase 3, ritocco (15/12)**: nelle righe «Fatti» (pagine 01, 02, 10) il valore arriva al bordo destro delle altre
  righe, troncato coi puntini se lungo (senza chevron non resta lo spazio vuoto). Rigenerate solo quelle tre PNG.
- **Fatto fase 4 (15/12/2026)**: 11 anteprime in `/tmp/hiro-anteprime/009/iscrizione/` (`01-caricamento` …
  `11-home-in-attesa`, .html/.png; generatore `gen.py` che riusa stile e pezzi del fascicolo + `pagine.json`, foto con
  `shot.mjs`), ognuna con l'oggi e le X. Catture in `iscrizione/oggi/` (14) con la rotta di prova `app/dev/m9-isc.tsx`
  (`?s=loading|passo|foglio|scuola|scuola-istr|momento|compleanno|aggiorna|manutenzione|toast`), `app/dev/m9-iscfasc.tsx`
  (il foglio, registrato FORM_SHEET in `app/dev/_layout.tsx`) e `dev/home?stato=ATTESA`, `dev/auth?s=company`: NON in
  commit. Metodo: aprire una rotta `dev` dalle tab fa cadere l'app di debug (il layout radice è uno `Slot`, le tab si
  smontano → asserzione di react-native-screens), quindi uscita da «Esci», login da `dev/auth?s=login` (si resta in
  `dev`, l'AuthGate non porta alle tab), catture, reload via websocket (si torna nelle tab, allievo6).
  Proposte: scheletro v2 a forma di passo; nei passi dell'iscrizione fase in riga grigia sopra il titolo e tre tratti
  sopra la CTA; foglio «Vedi il fascicolo» FormSheet v2 a righe tipo Profilo; senza logo iniziali su tondo grigio
  («È la tua autoscuola?», «Quale autoscuola?»); «Eccoti» del guscio = modello della fase 2 (festa 170); coriandoli
  del compleanno secondo la scelta A/B; `ToastNotice` del recupero password → `FieldNote` sotto il campo;
  aggiornamento obbligatorio col modello del momento (icona dell'app 120); manutenzione con icona 170 e logo accanto
  al nome; home in attesa con la card del fascicolo come riga-card e il logo al posto dell'orologio.
- **Risposta di Tiziano alle anteprime (15/12)**: FASE 2 approvata (modello dei momenti); coriandoli B (una manciata
  per 1 secondo); sala d'attesa con «Esci» diretto in alto a sinistra; QR con al centro la FOTO dell'istruttore
  (iniziali su grigio solo senza foto). FASE 3 approvata («perfetto»), con una correzione: la riga-card (anteprime 01
  e 08) non è come le card di Airbnb, soprattutto la misura della foto/icona → misurarla sulle card di Airbnb
  (`/tmp/hiro-anteprime/ui-v2/riferimenti`, design-system) e riprodurla 1:1, la stessa misura su TUTTE le righe-card
  dell'app; il foglio «Modifica profilo» dentro «Foto e firma» si TOGLIE. FASE 4 approvata, ma dove l'autoscuola ha il
  logo SEMPRE il logo (iniziali solo se manca); tre fasi nei passi dell'iscrizione sì, ma con senso: oggi l'allievo
  entra e vede «Documenti · 2 di 3» → proporre come renderlo chiaro (parte da 1 di 3, o la fase fatta si vede
  completata). Da rifare SOLO le anteprime cambiate (riga-card 01 e 08, passo con le fasi), poi STOP per l'ok; dopo:
  design system e fase 5.
- **PAUSA (15/12, Tiziano mette in pausa il Mac): dove sono arrivato**
  - *Testi del server di Passaguida*: FINITI e SU STAGING (non in prod, serve l'ok di Tiziano). Commit ef1e14f9 su
    `fix/passaguida-testi-server` (worktree `reglo-worktrees/reg-passaguida-testi`), push ff su `staging`, alias
    staging.reglo.it verificato su quel deploy, smoke CI ok. Dettagli nello Stato del piano 008 (commit 3ee4000).
  - *Pill di filtro (correzione urgente su Passaguida, prima delle anteprime 009)*: A METÀ, NIENTE COMMIT. Specifica
    finale di Tiziano: sono filtri, non tab; niente cursore che scorre né trascinamento; al tocco la pill scelta
    cambia colore in dissolvenza; contenuto in dissolvenza incrociata 150–200 ms senza scatti né salti; un componente
    unico per tutte; i segmented col binario grigio non si toccano. Diagnosi dal codice: contenuto in due tempi
    (fuori 70 ms → render → dentro 130 ms = lampo), elenco nascosto con `display: none` (al ritorno ripartono le
    layout animation `HOME_MOVE` delle card con ombra), in Guide la FlatList di «Fatte» va a `data=[]` (righe e
    miniature Road smontate e rimontate a ogni cambio), uno scroll solo (altezza che salta), selezione avviata in un
    `useEffect` dopo il render.
    Fatto (NON committato, typecheck pulito all'ultimo controllo):
    `src/components/v2/Capsules.tsx` riscritto = `FilterPills` (solo tocco, strato scuro con ombra in opacità
    180 ms avviato dal tocco, `onChange` in `startTransition`; alias `Capsules`/`ScopeCapsules`);
    NUOVO `src/components/v2/FilterPager.tsx` (pagine sempre montate, ognuna col suo scroll, dissolvenza incrociata
    180 ms, pill che scorrono col titolo seguendo l'elenco visibile); `src/components/v2/index.ts` (export);
    `src/screens/StudentSwapsScreen.tsx` passato a `FilterPager` (import ripuliti); `src/screens/StudentGuideScreen.tsx`
    passato a `FilterPager` («Fatte» = sua FlatList con i dati sempre presenti, «In programma» = suo ScrollView).
    Manca: in `StudentGuideScreen.tsx` togliere import e costanti rimasti inutili (`Easing`, `interpolate`,
    `runOnJS`, `useAnimatedScrollHandler`, `useAnimatedStyle`, `useSharedValue`, `withTiming`, `CONTENT_OUT/IN`,
    `insets`/`useSafeAreaInsets`; l'ultima modifica è stata fermata, quindi non applicata); ricontrollare `tsc`;
    Agenda «La mia · Tutti» (`IstruttoreHomeScreen`, `ScopeCapsules`): prende già le pill nuove, il contenuto resta
    la sua dissolvenza della griglia (`fadeGrid`), da valutare se farla incrociata; aggiornare design-system (§ pill
    di filtro) e CLAUDE.md (le capsule NON sono trascinabili); prova sul simulatore avanti e indietro su Passaguida e
    Guide, registrazione per schermata (HIRO_SHOT), commit locale, elenco dei punti a Hiro (Passaguida, Guide,
    Agenda; `LedgerFilterBar` non è usato da nessuno).
  - *Anteprime 009* (dopo le pill): rifatte la riga-card (fascicolo 01 e 02: riquadro grigio #F7F7F7 64 raggio 12 con
    icona 40, misurato su Airbnb Viaggi «Check-in»; confronto in `/tmp/hiro-anteprime/009/fascicolo/confronto-rigacard.png`)
    e la 07 senza il foglio «Modifica profilo»; backup `gen.py.bak-rc`, `pagine.json.bak-rc`. Mancano: proposta
    delle fasi dell'iscrizione (idea: tre tratti con «Account» già pieno e la riga grigia col solo nome della fase,
    senza «2 di 3») e l'anteprima 02 dell'iscrizione; logo sempre dove c'è; poi HIRO_SHOT e STOP.
- **SECONDA PAUSA (15/12, 07:15 circa, Tiziano in aereo)**: pill di filtro ancora NON committate.
  Fatto dalla prima pausa: import ripuliti in `StudentGuideScreen.tsx` (anche `FlatList`), typecheck pulito;
  design-system §2.5bis «Pill di filtro» nuovo + §3.2 Agenda e fascia ferma aggiornati (`docs/design-system.md`);
  CLAUDE.md aggiornato (riga «Pill di filtro»; CLAUDE.md resta FUORI dai commit per regola). Agenda: usa già
  `FilterPills` (alias `ScopeCapsules`), la griglia tiene la sua dissolvenza `fadeGrid` (un contenuto solo che cambia
  dati, non due elenchi). Prova sul simulatore (Maestro `/tmp/hiro-anteprime/pill/passaguida.yaml` e `guide.yaml`,
  video `/tmp/hiro-anteprime/pill/passaguida.mp4`): i cambi Prendi↔Cedi funzionano, ma a metà dissolvenza titolo e
  pill si schiarivano (due opacità incrociate). CORRETTO in `FilterPager.tsx` (ultima modifica, typecheck pulito ma
  NON ancora provata sul simulatore): la pagina nuova entra in 180 ms SOPRA la vecchia, che resta piena sotto
  (fondo bianco, zIndex animato) e sparisce a fine corsa; le pill seguono lo scorrimento dall'una all'altra.
  Nota prove: il crash all'avvio «Expected exactly 1 focused tab» capita anche col codice originale (provato A/B:
  NON dipende dalle pill), si rilancia; a fine video l'app è andata sullo sfondo da sola (non un crash).
  File NON committati del lavoro: `src/components/v2/Capsules.tsx`, `src/components/v2/FilterPager.tsx` (nuovo),
  `src/components/v2/index.ts`, `src/screens/StudentSwapsScreen.tsx`, `src/screens/StudentGuideScreen.tsx`,
  `docs/design-system.md`, `CLAUDE.md` (fuori commit), questo piano. Copia di sicurezza dei file di prima delle
  prove in `…/scratchpad/pill-ab/` (scratchpad della sessione, può sparire).
  Prossimi passi: ricaricare via websocket, rifare `passaguida.yaml` e `guide.yaml` registrando (controllare i
  fotogrammi: niente schiarimento, niente vuoti, niente salti), provare «La mia · Tutti» in Agenda, commit locale
  (senza CLAUDE.md, app/dev, onboarding.ts, 003-dati, 005), elenco dei punti a Hiro (Passaguida, Guide, Agenda;
  `LedgerFilterBar` non usato) con un video per schermata (HIRO_SHOT). Poi anteprime 009 (fasi dell'iscrizione +
  anteprima 02) e STOP.
- **Pill di filtro FATTE (15/12, 11:30)**: provate sul simulatore con Maestro (6 cambi avanti e indietro, video
  `/tmp/hiro-anteprime/pill/passaguida.mp4` e `guide.mp4`, fotogrammi controllati): titolo sempre pieno, niente
  fotogrammi vuoti, niente salti, liste montate. Correzione trovata in prova: le pagine con `zIndex` stavano nello
  stesso genitore delle pill e le coprivano (i tocchi non arrivavano) → contenitore loro con `collapsable={false}`.
  Agenda «La mia · Tutti»: stesso componente (`ScopeCapsules` = `FilterPills`), NON provata a schermo (serve il
  login istruttore, il simulatore è di Tiziano con allievo6). In più, su richiesta: fascia grigia sotto la tab bar
  in Notifiche → fondo bianco nella tab `inbox` e nelle 5 tab con stack (prima `colors.background` #FDFDFD).
- **Anteprime 009 rifatte (15/12, 11:20)**, in attesa dell'ok di Tiziano: iscrizione 02 con le fasi in due varianti
  (A proposta: tre fasi, riga grigia col solo nome «Documenti», tratto «Account» già pieno; B: solo le due fasi
  dell'iscrizione, «Documenti · 1 di 2», com'è oggi `enrollmentPhase`); logo sempre dove c'è nella riga
  dell'autoscuola dei momenti (iscrizione 06 «Eccoti», 10 «Manutenzione»). Fascicolo 01, 02, 07 già rifatte (riga-card
  Airbnb, via il foglio «Modifica profilo»). Backup `gen.py.bak-fasi`, `pagine.json.bak-fasi`.
- **Risposta di Tiziano (15/12, 11:40)**: fascia grigia ok (già nel commit 3271a73); fasi dell'iscrizione = **B**
  («Documenti · 1 di 2»); la freccia «indietro» SENZA tondo, come la X nuda, in tutto `FlowShell` e in ogni freccia
  indietro v2 (componente unico, bersaglio 44); anteprime 06, 10, fascicolo 01, 02, 07 APPROVATE → design system e fase 5.
- **Fatto fase 5 (15/12/2026)**, pezzi condivisi v2:
  - `BackArrow` (`src/components/v2/BackArrow.tsx`): chevron nudo 7 × 13, tratto 1,75, bersaglio 44, glifo al margine
    del titolo (rientro 8 da dove stava il tondo); `place="sheet"` centrato nei 44 come la `CloseX`; `onImage` = tondo
    bianco solo sopra una foto. Messo in: `FlowShell` (anche sopra la copertina «È la tua autoscuola?», niente più
    tondo), `DossierStepShell`, `PushPage`, `TabPage`, `ClayLargeTitle` (v2), `LoginScreen`, `PasswordResetScreen`
    (pagina e foglio), `StudentDoneLessonSheet` (tondo solo con la copertina), `IstruttoreHomeScreen` (barra «torna a
    tutti gli istruttori»), `drive/avvia-parti` (foglio), `InstructorLinkScreen` (con la `CloseX` al posto del tondo X).
    Non toccati (non sono «indietro»): frecce della settimana in `PublicationModeEditor`, «Segnalazione precedente» in
    `road/ripasso`; `QuizSessionScreen` (vecchio), `dev/uiV2/DayScreen` (prova).
  - `RowCard`: misura unica Airbnb per tutte le righe-card: card bianca = riquadro `#F7F7F7` 64 raggio 12 con icona 40;
    suggerimento = icona 48 sul fondo.
  - `Moment` + `SchoolLine` + `ConfettiBurst` (`src/components/v2/Moment.tsx`): modello unico del momento (icona 170,
    titolo 25/600 a 32, riga 14 grigia, logo 24 accanto al nome o iniziali su tondo grigio, CTA fissa in fondo,
    secondario grigio 40), coriandoli B (14, 1 s). Il momento di `FlowShell` già a 170/32/14.
  - `PhaseBars` + `phaseLabel` (`src/components/v2/PhaseBars.tsx`): fasi B, due tratti 4 sopra la CTA, riga grigia
    «Documenti · 1 di 2» / «Firme e certificato · 2 di 2» sopra il titolo.
  - `DossierStepShell` (guscio dei passi del fascicolo e dell'iscrizione) in v2: freccia e X nude, niente nome della
    fase in testata né icona 3D con l'alone (`art` ignorato, si toglie dai passi in fase 7), titolo 25/600, barra o
    tratti delle fasi sopra la CTA nera `Button`, secondario come `TextLink` (`lead` = frase grigia prima).
  - `LineIcon`: glifi `medical` e `document` per le righe del fascicolo (le righe sono `ListRow` v2, già col valore
    troncato al bordo destro).
  - design-system: §1.6 (indietro nudo, icona 3D 170, misure riga-card), §2.9 (riga-card unica), §3.4 (modello del
    momento, coriandoli B), tabella dei componenti.
  Verificato sul simulatore (allievo6): riga-card di Guide col riquadro grigio, freccia nuda di «I tuoi dati» allineata
  al titolo (76 vs 80 px a 3x) e il tocco torna a Profilo. NON visti a schermo (servono uscita + rotte `dev`):
  guscio `FlowShell`, passo dell'iscrizione con le fasi B, `Moment`; Agenda istruttore e `avvia-parti` (login istruttore).
  Restano alle fasi 6–8: togliere `Sunburst`/`Confetti`/`ClayButton`/`WarmArt` dai flussi passando ai pezzi nuovi
  (momenti → `Moment`; passi → `art` via; iscrizione → `Moment` e foglio v2), `WARM_PHASES`/`WarmPhaseBar` non più usati.
- **Catture fase 5 (15/12, 11:35, ok di Tiziano a uscire da allievo6)**: in `/tmp/hiro-anteprime/009/fase5/`: passo del
  fascicolo (barra unica) e dell'iscrizione con le fasi B affiancati (`passo-fasi-B.png`), frecce nude su «I tuoi dati»,
  sulla copertina «È la tua autoscuola?» e su «Password dimenticata» (`frecce-nude.png`), `Moment` con i coriandoli in
  volo e fermo + momento del guscio a 170 (`momenti.png`, scena locale `dev/m9-isc?s=moment-v2`, NON in commit),
  riga-card di Guide (`rigacard-guide.png`). Rientro: reload via websocket → Home di allievo6. Da sistemare nei passi
  (fase 7): riquadro tratteggiato → grigio piatto, `lead` «Non ce l'hai a portata di mano?» sul link.
- **Fatto fase 6 (15/12/2026, via di Tiziano)**, i momenti sul modello unico `Moment`:
  - `Moment` completo (anteprime 009): icona 170 o volto 132 (`hero`, `MOMENT_FACE`), ordine icona → titolo → riga
    dell'autoscuola (16) → riga grigia (8), barra 52, entrata a cascata 0,95 → 1 in 280 ms; `onPress` (tocco sulla
    pagina), `hint` (riga 13 in fondo), `track` (linea nera del fascicolo), `MomentPill` («Esci»), `refreshControl`;
    `MomentBody` (solo il centro) per il guscio dei percorsi.
  - `EnrollmentFlow`: Eccoti (festa, logo, coriandoli B, «Andiamo»), Rieccoti (timbro grigio, tocco), Inviato (busta),
    Sistemato (timbro), Ci siamo (chiavi, logo + nome, coriandoli, «Entra»), Fatto (trofeo, coriandoli) / A posto così
    (timbro grigio), tutti «Vai alla home» nera. Via `ClayButton`.
  - `WaitingRoom`: tre stati su `Moment`, «Esci» diretto a sinistra (avviso di sistema), logo accanto al nome con la
    frase («lo sta guardando», «aspetta solo questo», «ti chiede di rifarla/o»), riga grigia, «Vedi il fascicolo»
    grigio, tirare giù per aggiornare; niente coriandoli, niente clessidra che fluttua, via il menu «…».
  - `fascicolo-fatto`: trofeo, linea nera, coriandoli B, «Tocca per tornare al fascicolo»; si chiude da solo (3,8 s).
  - QR istruttore, successo: volto 132 dell'istruttore (foto vera, iniziali su grigio senza foto), X nuda, via la riga
    persona e la festa.
  - Il pannello «stella, Autoscuola Riviera ti aspetta, senza logo e senza CTA» (cattura momenti.png di fase 5) era il
    momento di FINE percorso del guscio: ora è un momento vero (`runWelcome`, `src/flow/welcome.ts`): a tutta pagina
    sopra il guscio, festa, logo accanto al nome (dalla risposta di login), coriandoli, «Andiamo»; la sessione si apre
    al tocco. Vale per registrazione, primo accesso e onboarding. Col modulo Gestionale resta un passaggio di 0,7 s
    con la festa (subito dopo c'è l'«Eccoti» dell'iscrizione con la CTA). Resta senza CTA solo la pausa «Rieccoti» del
    rientro nel guscio (stella, `MomentBody`, va avanti da sola): non è un traguardo.
  - Tolti `Celebration.tsx`, `WarmMoments.tsx` (Sunburst, OrangeGlow, stelle filanti, Confetti, Pop, Rise),
    `momentArtEntering`/`momentLineEntering`; `ResumeMoment` dalla registrazione; coriandoli del compleanno →
    `ConfettiBurst`. Docs: design-system §3.4 e tabella componenti, flusso-unico, registrazione, fascicolo,
    instructor-qr-link, INDEX, impact-map.
  - Verifica sul simulatore (allievo6 resta collegata, nessuna uscita): rotta di prova temporanea nello stack della
    Home (tolta prima del commit) + `fascicolo-fatto` vero + QR vero (`__dev_successo`). Confronti affiancati alla stessa
    scala (1,5 px/pt) in `/tmp/hiro-anteprime/009/fase6/cmp-*.png` (13). NON provati dal vivo: il flusso reale di
    registrazione fino a «Andiamo» (crea un account: mai su staging senza ok) e lo stato «Ci siamo» da approvazione vera.
- **Via di Tiziano alla fase 7 (15/12)**: fascicolo 1:1 con le anteprime approvate (01, 02, 07 con la riga-card
  misurata su Airbnb, senza foglio «Modifica profilo»); prima il «Rieccoti» del rientro = momento approvato con timbro
  e CTA. Freccia e X nude, niente pillole, riquadri foto grigi piatti, CTA nera #222 raggio 12, fogli ad altezza adattiva.
- **Fatto (fase 7, in corso)**: «Rieccoti» del guscio (`FlowContext` `intro` e `runMoment({ resume: true })`) = `Moment`
  a tutta pagina col timbro grigio e «Continua», resta finché non si tocca (via la stella che se ne andava da sola,
  via `FLOW.momentIntroMs`); stessa CTA nel «Rieccoti» dell'iscrizione. Commit 43b2423.
  «Il tuo fascicolo» su `PushPage` (riga grigia «4 di 7 · arriva da solo all'autoscuola», scheletro v2 a forma di
  pagina); `DossierParts` v2: prossima cosa = `RowCard` col chevron, righe tipo Profilo con icona a linea
  (`DOSSIER_ICON`), «Da rifare» nero sotto la voce, valori grigi senza spunta, filo sotto ogni riga; card della home =
  riga-card col timbro grigio; «Da sistemare» = riga-card con l'icona del passo e il motivo fra virgolette
  (`RowCard subtitleLines={2}`, solo lì).
- **Fatto fase 7 (15/12/2026)**, oltre a quanto sopra:
  - Passi (`StepParts` v2: riquadri da inquadrare grigi piatti #F7F7F7 raggio 12 senza tratteggio, facce del documento
    grigie col «+», `StepList`/`StepSelect`, `StepField` = `TextField`): tessera (link «Non ce l'hai a portata di
    mano? Scrivi i dati a mano», dati con Nome+Cognome e Data+Luogo nella stessa cornice, sesso `Segmented`),
    documento e permesso (`Segmented`, «Scegli dalla libreria» link), residenza (Comune e Cittadinanza = campi che
    aprono il foglio, Indirizzo/Civico/CAP in una cornice), certificato («Più tardi» link), documenti in più.
    Foglio luogo/comune/cittadinanza: `FormSheet` v2, ricerca raggio 12, righe nome + provincia grigia, ora
    `FORM_SHEET` (altezza adattiva) in home, iscrizione e dev.
  - Foto e firma: due righe tipo Profilo con miniatura quando fatte; `home/fascicolo-foto` = `PhotoStep` a tutto
    schermo, via il foglio «Modifica profilo» dal fascicolo; foto con tre esempi piatti; firma col riquadro bianco,
    «Cancella» sottolineato; genitore (campo v2, fumetto #F2F2F2, dopo l'invio riga «Genitore» + «Condividi di nuovo»
    grigio 40: nuova prop `secondary.button` in `DossierStepShell`); contratto (riga «Contratto e privacy · 4
    pagine», `Checkbox` v2 riga 56).
  - **Regola della firma** (Tiziano 15/12, a metà fase): la pagina della firma non scorre mai (`DossierStep
    scroll={false}`), il `PanResponder` non cede il gesto (anche in `settings/signature`, a tutto schermo senza
    scroll); provato con un tratto verticale lungo e video (`fase7/firma-tratto.mp4`): titolo fermo in tutti i
    fotogrammi. Scritta in CLAUDE.md (fuori commit) e design-system §2.9.
  - Catture e confronti: `/tmp/hiro-anteprime/009/fase7/cmp-00…12-*.png` (1,5 px/pt, `confronto.py`).
  - Scostamenti rimasti: foglio luogo senza la regione («RM», l'API non la dà); riga del contratto 72 invece di 56
    sopra la casella; il campo del genitore un filo più basso dell'anteprima. Freccia indietro nuda (fase 5) anche
    dove le anteprime hanno ancora il tondo.
  - **Incidente**: durante le catture (rotta `prova9` con l'API sostituita, scritture bloccate) e i rilanci dopo
    l'asserzione «exactly 1 focused tab» l'app è tornata al benvenuto: allievo6 NON è più collegata sul
    simulatore di Tiziano. Serve il suo ok/login per rientrare.
- **Rotte di prova (NON in commit) dopo la fase 7**: `app/dev/m9-fasc.tsx` ha il codice fiscale intero
  (`BNCSRA06C45H501X`, prima era scritto già troncato: sembrava un difetto della riga); `m9-isc?s=momento` mostra il
  «Rieccoti» vero del guscio, `m9-momento?m=rieccoti` quello dell'iscrizione con «Continua». La rotta temporanea
  `home/prova9` è stata tolta prima del commit.
- **Fatto fase 8 (15/12/2026, via di Tiziano)**, iscrizione e residui di accesso:
  - Home in attesa (`AllievoAwaitingScreen`, anteprima iscrizione/11): una sola cornice v2. Testata di pagina 52 col
    volto `Face` 40 grigio senza ombra (`HomeFrame` senza capsula: barra 52, card a 8, fascia che finisce con la barra);
    card dell'iscrizione 1:1 (padding 20, logo `SchoolMark` 16 accanto a «Iscrizione · Autoscuola», titolo 18/600,
    icona 72 nuda), frase 14/20, riga-card «Il tuo fascicolo» a 22, percorso a righe 76 (riquadro 56, icona 44).
    Via `WarmHome.tsx` (copertina, saluto e card clay): a fascicolo approvato e chiuso c'è la stessa home con la
    riga-card «Il tuo fascicolo · Completo» (`DossierDoneCard`). `SchoolMark` nuovo in `v2/Moment` (anche in `SchoolLine`).
  - Caricamento dell'iscrizione: via `SkeletonBlock`, scheletro v2 con la forma del passo, dissolvenza 160 ms.
  - Foglio «Il tuo fascicolo» dall'attesa: `FormSheet` v2; righe con icona a linea, «Da fare» senza valore, «Fatti»
    col valore grigio; «Da fare» a 8 dalla testata, sezioni a 36 (anteprima iscrizione/03).
  - Tavole in `/tmp/hiro-anteprime/009/fase8/cmp-01-caricamento.png`, `cmp-03-foglio-fascicolo.png`,
    `cmp-11-home-in-attesa.png` (1,5 px/pt). Resta diverso: il filo sotto l'ultima riga del foglio (c'è anche nella
    pagina «Il tuo fascicolo» approvata in fase 7).
  - Catture: rotta temporanea `home/prova9` + scena locale `app/dev/m9-attesa` (NON in commit). ATTENZIONE, imparato:
    mettere in cache un fascicolo finto con `gate: "pending_review"` fa entrare `AuthGate` nella vera `/iscrizione`,
    che accende il segno `reglo.enrollment.v1` in AsyncStorage (allievo6 finiva nell'iscrizione a ogni avvio).
    Tolto a mano dal manifest dell'AsyncStorage del simulatore (backup in `~/Library/Caches/hiro-backup/`); nessuna
    scrittura sul server (le scritture erano bloccate). Crash nativo visto UNA volta aprendo `/iscrizione/fascicolo` da
    sotto un modale `fullScreenModal` di prova nello stack della Home: percorso che nell'app non esiste; dal vero
    contesto (sala d'attesa dentro `/iscrizione`) il foglio si apre senza crash.
- **Ritocchi fase 8 chiesti da Hiro (15/12, 13:20)**:
  - Filo sotto l'ultima riga: TOLTO. `DossierList` mette il filo solo FRA le righe (come `ListSection`, che lo faceva
    già); regola scritta in design-system (token `V2.line`) e in features/fascicolo. Vale anche per la pagina «Il tuo
    fascicolo» (fase 7). Nell'anteprima 03 il filo c'era ancora sotto «Certificato medico» (ultima di «Da fare»):
    seguita la regola unica. Tavola `fase8/cmp-03-foglio-fascicolo.png` rifatta; cmp-01 e cmp-11 non cambiano.
  - Fascicolo approvato e chiuso = la stessa home con «Completo»: confermato.
  - «…» a destra al posto di «Esci» nella sala d'attesa: NON fatto, perché va contro la scelta di Tiziano del 15/12
    («sala d'attesa con «Esci» diretto in alto a sinistra», sopra), presa DOPO l'anteprima 03 col «…». Serve la sua
    parola.
  - Catture: nella scena `m9-attesa` il foglio ora usa `gate: 'approved'` (le righe leggono solo le voci), per non
    finire nella vera `/iscrizione`.
- **Fatto fase 9 (15/12/2026, chiusa in fretta su richiesta di Tiziano)**:
  - Pulizia: tolti da `src/flow/warm.tsx` `FlowWarm`, `useFlowWarm`, `WARM_PHASES`, `WarmPhaseTitle`, `WarmPhaseBar`,
    `WARM_BAR_H` (nessuno li usava; resta `WarmArt` per `AuthWelcomeScreen`); nessun modulo orfano nei flussi; docs
    (impact-map, registrazione, flusso-unico) senza più `FlowWarm`/`WarmHome`.
  - Prova vera su staging (simulatore, account di prova `prova009.1512@reglo.it`, Giulia Prova, Autoscuola Reglo):
    registrazione completa fino a «Eccoti» → «Andiamo», tessera a mano, foglio del luogo, documento dalla libreria,
    residenza coi fogli comune/cittadinanza, foto, firma, certificato «Più tardi», contratto col foglio del testo,
    sala d'attesa «Manca solo il certificato», foglio «Vedi il fascicolo». Lato web (titolare): foto confermata.
  - Bug trovati e sistemati alla radice: (1) `TextField`: il tocco sull'etichetta in alto («Cognome») non accendeva
    il campo → tutto il riquadro dà il fuoco (`Pressable` + ref interno). (2) Con i dati veri i «Fatti» del fascicolo
    (pagina e foglio) andavano su due righe col `detail` sotto, diversi dalle anteprime approvate → `DossierRow closed`
    = una riga col valore breve a destra.
  - NON provati (fermati per tempo): «Ci siamo» con approvazione vera (manca il certificato: lo scanner/fotocamera non
    c'è nel simulatore; va caricato dal web e poi «Dai il via»), Agenda istruttore «La mia · Tutti», `avvia-parti`.
  - Incidente sui dati di prova: un mio script ha caricato per sbaglio la ricevuta come foto profilo di Giulia dal web;
    rimessa la foto giusta (ora risulta «caricata dalla segreteria»). Account di prova lasciato su staging, in attesa.
  - Nota: il foglio del luogo con molti risultati e la tastiera arriva alla misura massima del foglio nativo.
- **Prossimo passo**: piano chiuso. Eventuali prove rimaste (sopra) o rilascio solo su indicazione di Tiziano.
- **RISOLTO (15/12, 12:50) il crash delle tab e la risposta del login persa**:
  - Causa del crash (dal crash report: `RNSBottomTabsHostComponentView mountingTransactionDidMount` →
    `assertExactlyOneFocusedTab`): quando l'host delle tab si smonta (uscita, o expo-router che lo rimonta col
    `key` quando cambia l'elenco delle tab dopo il login), Reanimated lo tiene in vita finché finiscono le
    animazioni d'uscita dei figli (es. `exiting` nelle righe di Guide) e intanto toglie subito le tab senza
    animazione, anche quella a fuoco: l'host resta con 0 tab a fuoco. Fix: patch di expo-router
    (`NativeBottomTabsNavigator.js`): `NativeTabsView` dentro `LayoutAnimationConfig skipExiting` con la stessa
    `key` → l'host si smonta tutto insieme. Solo JS (va anche in OTA). Provati sul simulatore: avvio a freddo con
    sessione, «Esci», login: nessun crash.
  - Login «perso»: il server rispondeva bene; il vecchio Maestro `esci/login6.yaml` scriveva `${PW}` letterale
    (401), poi un timeout di rete. `apiClient` però tornava `null` su un 200 col corpo illeggibile («Cannot read
    property 'token' of null»): ora è un errore chiaro («Risposta incompleta dal server. Riprova.»).
  - Login Maestro corretto: `/tmp/hiro-anteprime/009/fase7/rientro/login.yaml` con `-e PW=…` (password letta da
    `reglo/docs/STAGING.md` riga 24 senza stamparla).
- **Scostamenti fase 7 chiusi (15/12, 12:55, via di Tiziano)**: regione del foglio luogo → va bene senza (l'API non
  la dà). Contratto: riga = `DossierRow` (72 come l'anteprima, prima `ListRow` 84) e spazi dell'anteprima (16 fra
  sottotitolo e riga, 8 fra riga e casella; il passo ne metteva 24 e 16). Genitore: la posizione del campo era già
  quella dell'anteprima (2 pt rispetto al titolo); nell'anteprima il campo sembra alto 88 con il segnaposto rientrato
  per uno scontro di classi del generatore (`.ph` della testata applicato anche al segnaposto): la specifica approvata
  (`.f` 56) è quella dell'app, non toccata. Rifatte le catture `fascicolo`, `fascicolo-fix`, `contratto`,
  `contratto-firmato`, `genitore` (rotte temporanee `home/prova9` push e `home/prova9m` a tutto schermo, tolte) e
  tutte le tavole `cmp-*` con `confronto.py`.
- **Fuori piano: crash dopo «Esci»** (solo debug, `RNSTabBarController assertExactlyOneFocusedTab`). Ok di
  Tiziano al fix «lista di tab tenuta finché status non è ready» (15/12): fatto e PROVATO, NON basta (ritirato,
  niente in commit). Con un log temporaneo: dopo `signOut` le tab restano identiche
  (`home,guide,swaps,inbox,settings`), poi l'AuthGate smonta il gruppo di tab e 60 ms dopo scatta l'asserzione. La
  causa è lo smontaggio dell'host delle tab nativo con la tab scelta (Profilo, l'ultima) tolta prima delle altre,
  non il cambio di ruolo. Un crash uguale è capitato una volta anche subito dopo il login (01:27, non spiegato).
  In Release l'asserzione non c'è. Strade: patch di react-native-screens (serve build nativa di sviluppo),
  passare alla Home prima di `signOut`, oppure lasciarlo. Tiziano ha scelto «Home prima» (15/12): fatto e PROVATO,
  NON basta (ritirato): l'asserzione scatta anche così all'uscita (01:40) e anche al login (01:32, 01:27). Dipende
  dallo smontaggio/rimontaggio dell'host delle tab in sé, non dalla tab scelta: da JS non si risolve. Resta solo la
  patch nativa di react-native-screens. Tiziano (15/12): si lascia così, è solo debug. Altro difetto visto: al lancio a freddo l'app
  a volte resta sullo splash con «Exception in HostFunction» (Worklets); un reload da Metro la sblocca.
- **Decisioni**: codice fermo fino all'ok di Tiziano alle anteprime (sua istruzione, 15/12/2026). Lavori del piano
  008 rimasti per dopo: testi del server (sezione «Dopo il piano» di 008).
- **File toccati**: questo piano (le rotte di prova `app/dev/m9-*` restano fuori dal commit). Fase 6: `src/components/v2/Moment.tsx`, `index.ts`, `src/flow/{FlowContext,FlowShell,motion,welcome}.ts(x)`, `src/screens/enrollment/{EnrollmentFlow,WaitingRoom}.tsx`, `app/(tabs)/home/fascicolo-fatto.tsx`, `InstructorLinkScreen.tsx`, `signup/{SignupFlow,SignupSteps}.tsx`, `firstAccess/FirstAccessSteps.tsx`, `onboarding/SessionFlow.tsx`, docs.
