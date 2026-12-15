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
  commit. Serve la sessione (allievo6) perché contratto e genitore partono solo da una lettura fresca.
  Proposta v2: «Il tuo fascicolo» = `PushPage`, UNA riga-card (icona 3D, 2 righe) per la prossima cosa o quella da
  rifare (motivo fra virgolette), poi «Da fare»/«Fatti» a righe tipo Profilo con icona a linea; passi nel guscio della
  registrazione v2 (`FlowShell`: tondo grigio, X nuda, titolo 25/600, barra di avanzamento sopra la CTA, secondario come
  link), via l'icona 3D con alone dai passi; campi v2 (`TextField`/`FieldGroup`/`SelectField`), `Segmented` v2,
  riquadri foto grigi piatti, contratto = riga che apre il testo + `Checkbox` v2, fogli v2.
- **In corso**: niente. In attesa dell'ok di Tiziano alle anteprime delle fasi 2 e 3.
- **Prossimo passo**: dopo l'ok, fase 4 (anteprime dell'iscrizione e dei residui di accesso). Da decidere con Tiziano
  sulla fase 3: il foglio «Modifica profilo» aperto da «Foto e firma» (nome, cellulare, WhatsApp) si toglie dal
  fascicolo (la foto ha il suo passo) o si rifà v2 come «Foto e contatti»? Restano le scelte della fase 2: coriandoli
  (A senza, B una manciata per 1 s), icone per momento, «Esci» diretto nella sala d'attesa, volto dell'istruttore nel
  QR. Approvato il modello, va aggiornato il design system (§1.6 e §3.4 dicono icona ~132, Airbnb misura 170).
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
- **File toccati**: questo piano.
