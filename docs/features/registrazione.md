# Registrazione dell'allievo (REG-812)

«Registrati come allievo» dalla schermata di benvenuto: l'allievo che scarica l'app da solo, con il codice di 6 caratteri dell'autoscuola (o di un istruttore autonomo, o di un luogo). Chi è stato iscritto dall'autoscuola fa invece il [Primo accesso](first-access.md).

Rifatta il 27/11/2026 a passi (REG-812) e portata il 28/11/2026 sul **percorso unico** (REG-819, [percorso-unico.md](percorso-unico.md)): una rotta sola (`app/(auth)/signup`), il guscio fermo di `FlowShell`, i passi scelti da `buildSteps` in base all'autoscuola del codice. **L'account nasce solo alla fine**, dal riepilogo, con una scrittura sola; non c'è più un secondo percorso di onboarding dopo.

## Design system v2 (piano 004 fase 7, 14/12/2026)

Accesso, registrazione, Primo accesso e onboarding sono rifatti in v2, stile Airbnb, **uguali per tutte le autoscuole**: il percorso «caldo» del piano 008 non c'è più nei passi (niente oggetti 3D né alone, niente `WarmField`). Il fascicolo (reg-966, `DossierStepShell`) non è toccato e usa ancora `warm.tsx`.
- **Guscio** (`FlowShell`): tondo grigio «indietro» a sinistra, X nera senza cerchio a destra, filo sotto la barra solo a contenuto scorso; in fondo la barra d'avanzamento (4 pt, nera su grigio) come l'onboarding host di Airbnb, poi la CTA nera v2 (lime solo sull'azione chiave finale: `ctaBrand` su «Crea account» e «Conferma ed entra»), poi il link sotto.
- **Campi**: `TextField` v2 con etichetta dentro; Nome+Cognome, Email+Password, nuova password+conferma stanno in UNA cornice (`FieldGroup` + `position`). «Mostra» dentro il campo password (`PasswordReveal`). Righe d'aiuto `FieldNote` (12 grigio, rossa per l'errore). Data di nascita = `SelectField`.
- **Scelte**: patente e cambio con `RadioRow` (cerchio a destra), divise in «Auto» / «Moto».
- **Riepilogo «Tutto giusto?»**: righe come «Informazioni personali» di Airbnb (`SummaryRow`: etichetta, valore grigio, «Modifica» sottolineato), la settimana in piccolo sotto la sua riga (`WeekSummaryRow`).
- **Link**: `TextLink` (grigio + azione nera sottolineata) per «È il tuo account? Accedi», «Ti ha già iscritto l'autoscuola? Primo accesso», «Configura in seguito», «Esci».
- **Benvenuto** (iOS e Android): tre promesse con gli oggetti 3D che scorrono (momento a pagina intera) senza alone, «Inizia» nero e «Hai già un account? Accedi». Dal 14/12/2026 il volante è quello scuro (`vita/volante`, il chiaro è bandito) e il puntino acceso del carosello è lime su bianco (scelta di Tiziano: il carosello resta com'è).
- **Accedi**: form sheet v2 su iOS, pagina spinta su Android. Un campo «Email o telefono» (il prefisso entra alla prima cifra) e la password nella stessa cornice, «Accedi», «Password dimenticata?», «oppure», «Primo accesso col numero» (outline). `ACTIVATION_REQUIRED` porta ancora al Primo accesso.
- **Password dimenticata**: stessi tre passi (email/telefono → codice a 6 caselle `CodeBoxes numeric` → nuova password due volte), foglio su iOS e pagina su Android.
- **Scelta autoscuola** e **Accesso non abilitato**: v2 (righe col logo e chevron; «Esci» sottolineato). Foglio «Prefisso»: ricerca e righe v2.
- Tolti perché non più usati: `WarmField`, `AuthField`, `WarmAvailabilityPicker`, `StudentWeekCard`.

## Percorso

1. **Codice di invito** (`index`) — «Il codice della tua autoscuola», sei caselle (`CodeBoxes`). «Continua» controlla il codice sul server.
2. **«È la tua autoscuola?» / «È il tuo istruttore?»** (`school`, REG-818, `src/screens/signup/SignupSchoolScreen.tsx`) — fascia in alto (46% dello schermo, senza bordo, il perimetro del video sfuma nel bianco con gradienti ampi in basso e ai lati e uno leggero in alto: diorama chiaro, la Panda arriva al semaforo verde: poster nel bundle `assets/signup/hero-poster.jpg` = primo fotogramma, sopra il video `assets/signup/hero.mp4` (880×880, 5,2 s a 1,3×, H.264 senza audio; ritaglio di 580 px del sorgente verticale che sale insieme all'auto, così l'auto è in vista dal primo fotogramma e il semaforo verde resta sotto la linea di avanzamento; fermo ~0,4 s dopo il verde) con `expo-av`, che parte una volta e resta sull'ultimo fotogramma; con `HERO_VIDEO` null resta il poster) e, a cavallo del bordo, la tessera clay protagonista: logo dell'autoscuola, oppure con un codice istruttore la foto (o le iniziali) dell'istruttore con il logo agganciato. Titolo = autoscuola o istruttore; riga sotto «È la tua autoscuola?», «Sede di <luogo>» o «Il tuo istruttore · <autoscuola>». «Non è lei? / Non è il tuo istruttore? Cambia codice». Entrata a coreografia (costanti `ENTER`, tutto entro ~820 ms, curva `bezier(0.22,1,0.36,1)`, `ReduceMotion.Never`): fascia in dissolvenza → tessera (scala 0,9→1, salita 10 pt) → logo agganciato → titolo → riga → CTA e «Cambia codice» dal basso.
3. **Come ti chiami?** (`name`) — nome e cognome affiancati (in colonna, con l'icona e la tastiera, il cognome finiva sotto la CTA).
4. **La tua email** (`email`) — «Continua» controlla che sia libera; se esiste già: errore + «È il tuo account? Accedi».
5. **Il tuo numero di cellulare** (`phone`) — `PhoneField` con prefisso; sotto, il consenso WhatsApp di REG-500.
6. **Scegli una password** (`password`) — lucchetto 3D. Il passo resta montato fino alla fine (vedi «Password e portachiavi»).
7. **La tua data di nascita** (`birth`) — ruota nativa su iOS, calendario su Android; 14–100 anni.
8. **Che patente fai?** (`license`) e 9. **Cambio manuale o automatico?** (`transmission`) — solo se `asksLicensePath` è vero.
10. **Quando puoi fare guida?** (`availability`) — la settimana a riquadri (`StudentAvailabilityPicker`: «Sono libero sempre», griglia giorni × momenti, orari precisi in lista; vedi `onboarding-allievo.md`), fasce e regole da `SignupSchool.availability`. «Configura in seguito» c'è solo se `availability.required` è falso (non si parte dalle guide); in fase guide «Continua» si accende al primo momento.
11. **Tutto giusto?** (`confirm`) — riepilogo di tutto, settimana a riquadri compresa (`WeekSummaryRow`). Ogni riga porta a correggere il suo passo e «Continua» (o «indietro») riporta dritti al riepilogo (`edit` del motore); la riga dell'autoscuola fa ripercorrere tutto, perché cambiare codice può cambiare i passi. «Crea account» chiama `regloApi.studentRegister` con tutto.
12. **«Eccoti, Sara»** — il momento finale nello stesso guscio (linea piena), almeno 1,4 s; poi `applyAuthPayload` apre la sessione e l'AuthGate porta alla home (per chi è in attesa: `AllievoAwaitingScreen`).

Finché il codice non è verificato la linea conta il percorso più lungo (11 passi); dopo, quello vero.

## Bozza e rientro (REG-819, task E)
Finché l'account non è creato sul server non esiste niente. Quello che l'allievo scrive resta sul telefono per 7 giorni (`FlowPersist`, chiave `signup`): tutto **tranne la password**, più l'autoscuola del codice. Riaprendo «Registrati come allievo» il percorso riparte dal passo dov'era dopo «Rieccoti, Marta · Ti mancano N passi.»; se la password era già stata scelta si rifà quella e poi si salta dritti al passo. La bozza si cancella a «Crea account» riuscito. Dettagli in [percorso-unico.md](percorso-unico.md). Provato il 28/11 contro staging fermandosi al passo della patente (nessun account creato).

## Password e portachiavi (iOS)

iOS propone «Vuoi salvare la password?» quando un campo sicuro con del testo esce dalla schermata. Per non farlo uscire a metà percorso il passo della password è in `keepMounted` del guscio: una volta visto resta montato (invisibile, non toccabile) finché tutta la registrazione non lascia il posto alla home. Accanto al campo c'è un campo nascosto `textContentType="username"` con l'email, così iOS sa quale utente salvare. Campo: `textContentType="newPassword"`, `autoComplete="new-password"`, `passwordRules="minlength: 6;"`.

Provato sul simulatore il 28/11 (iOS 26.2): la proposta **non esce più** passando dalla password alla data di nascita, né tornando indietro. Sul simulatore però non è uscita nemmeno alla fine. **Da riprovare su un telefono vero** (con Password di iCloud attive):
- nessuna proposta fra il passo della password e «Crea account», anche correggendo un passo dal riepilogo;
- dopo «Eccoti», all'arrivo in home, la proposta esce una volta sola e salva **email + password** (non il numero, non un utente vuoto);
- la «password sicura» suggerita da iOS rispetta i 6 caratteri e, se accettata, viene letta dal campo (la CTA si accende);
- su Android: il gestore password propone il salvataggio alla fine e non a metà.

## Files

| File | Ruolo |
|------|-------|
| `app/(auth)/signup.tsx` | La rotta, una sola |
| `app/(auth)/student-day.tsx` | Foglio di un giorno delle disponibilità (form sheet) |
| `src/screens/signup/SignupFlow.tsx` | `FlowProvider` + `FlowShell`, passi da `buildSteps`, autoscuola del codice |
| `src/screens/signup/SignupContext.tsx` | Bozza (`SignupDraft`), `useSignup`, `useSignupSchool` |
| `src/screens/signup/SignupSteps.tsx` | I passi (ognuno un `FlowStep`) |
| `src/screens/signup/SignupSchoolScreen.tsx` | «È la tua autoscuola?»: passo a tutta altezza (`bleed`), CTA dal guscio con `useFlowChrome` |
| `src/flow/*` | Motore e guscio del percorso unico |
| `src/components/CodeBoxes.tsx` | Codice a caselle (un `TextInput` invisibile sopra) |
| `src/screens/AllievoAwaitingScreen.tsx` | Home «Ci siamo quasi» (primo ingresso in fase AWAITING) |
| `src/screens/CompanySelectScreen.tsx` | «Quale autoscuola?» per chi ne ha più di una |
| `src/services/regloApi.ts` | `checkSignupCode`, `checkSignupEmail`, `studentRegister`, `setLicensePath` |

## Backend

- `POST /api/mobile/auth/student-register/check` — `{ schoolCode }` → `SignupSchool` (nome, logo, istruttore con foto e colore dal REG-818, luogo, `asksLicensePath`, e dal REG-819 `availability`: `required`, fasce, regole); `{ email }` → `{ emailAvailable }`. Limite di tentativi per IP.
- `POST /api/mobile/auth/student-register` — crea l'account; messaggi in italiano, uno alla volta. Dal REG-819 riceve anche `birthDate`, `licenseCategory` + `transmission` (solo se l'autoscuola lascia scegliere), `availability` oppure `availabilityLater`. Con un backend precedente i campi in più vengono ignorati e l'onboarding di `/me` chiede dopo quello che manca (rete di sicurezza).
- Step `license` in `onboarding` di `/api/mobile/me` (prima di `availability`), salvato da `PATCH /api/autoscuole/me/license-path`.

## Regole

- Una domanda per schermata, icona 3D eroe a 64 pt, CTA «Continua» ferma nel guscio che sale con la tastiera; coreografia del percorso unico.
- Il fuoco arriva a transizione finita (`useFlowFocus`), mai `autoFocus`; fra due passi con un campo la tastiera resta aperta.
- Swipe indietro dal bordo: il contenuto segue il dito, oltre la soglia torna al passo di prima.
- Nessun controllo lasciato alla fine: codice ed email si verificano al loro passo.
- Tolto con REG-812: l'invito via link email in app (`InviteAcceptScreen`, rotta `invite/[token]`, `createInvite`/`getInviteContext`/`acceptInvite`). Gli inviti dello staff si accettano dal web.
- Rete di sicurezza in `app/(tabs)/_layout.tsx`: se `needsLicensePath` è vero ma `/me` non ha mandato lo step (backend precedente), lo step `license` si apre da lì.

## Connessioni

- → **Percorso unico**: motore, guscio e coreografia sono in `src/flow`.
- → **Onboarding allievo**: non parte più dopo la registrazione (con backend REG-819); resta per gli altri ingressi e come rete di sicurezza.
- → **WhatsApp alerts** (REG-500): il consenso è scritto nel passo del cellulare, `whatsappConsent: true`.
- → **Student phase**: la fase di atterraggio la decide `student-register` (AWAITING / TEORIA / PRATICA).

## REG-837 — disponibilità solo a chi prenoterà dall'app (4/12/2026)

- `student-register/check` manda in `availability` anche `due` e `dueByLicense` (una voce per patente). `signupAvailabilityDue` (`src/flow/steps.ts`, puro) sceglie: la patente scelta se c'è, altrimenti `due`; `buildSteps` salta il passo `availability` con `availabilityDue: false`. Campo assente (server precedente) = si chiede come sempre.
- I passi stanno fuori dal percorso, la bozza dentro: `SignupLicenseWatch` (in `SignupFlow`) riporta su la patente scelta quando si lascia il passo «patente», così la linea non cambia a ogni tocco. Al rientro da una bozza vale la patente salvata.
- Riepilogo («Tutto giusto?»): senza il passo non c'è la settimana e la registrazione non manda né `availability` né `availabilityLater`.
- Primo accesso e sessione aperta non cambiano nell'app: decide già il server (`availability.due`, `onboarding.steps`). Se l'allievo passa a un percorso che prenota, il passo ricompare alla prossima apertura (`/me`).
- Test: `npm run test:flow` (blocco REG-837).

## Cosa resta del percorso «caldo» (piano 008)

Dal 14/12/2026 (piano 004 fase 7) registrazione, Primo accesso e onboarding hanno **un solo aspetto per tutte le autoscuole**, quello v2 descritto sopra. Il percorso caldo dell'11/12 (oggetti 3D grandi con alone ambra, `WarmField`, titoli più grandi, passo del codice `alwaysWarm`, «Mi ha già iscritto l'autoscuola» sotto le caselle) non c'è più. Il Primo accesso si raggiunge da «Ti ha già iscritto l'autoscuola? Primo accesso» sotto il codice e da «Primo accesso col numero» in «Accedi».

Restano, per tutti:
- **«Non lo so ancora»** sul cambio (`SignupTransmissionStep allowUnsure`): resta in bozza, al server va «manuale», poi lo corregge l'autoscuola.
- **Auguri il giorno del compleanno** nel passo della data di nascita (`SignupBirthStep`).

Restano **solo col modulo Gestionale** (`school.gestionale`), perché fanno da ponte verso il fascicolo:
- Momento finale «Eccoti, Sara!» (piano 009, fase 6): `runWelcome` (`src/flow/welcome.ts`) apre il momento v2 a tutta pagina sopra il guscio (`FlowShell`, `moment.cta`): festa 170, logo dell'autoscuola accanto al nome (dalla risposta di registrazione), coriandoli B, «Andiamo»; la sessione si apre al tocco. Col modulo Gestionale è solo un passaggio di 0,7 s con la festa, poi l'«Eccoti» dell'iscrizione. Stesso momento in fondo al primo accesso e all'onboarding.
- In `EnrollmentFlow`: «Eccoti, Sara!» e «Ci siamo, Sara!» sono `Moment` v2 (vedi [flusso-unico.md](flusso-unico.md)), poi la home in attesa v2 (`AllievoAwaitingScreen`, riga-card «Il tuo fascicolo · Completo») dopo l'approvazione.
- Il fascicolo (reg-966, `DossierStepShell`) è v2 dal piano 009 (niente icona 3D con l'alone nei passi); di `src/flow/warm.tsx` resta solo `WarmArt` per `AuthWelcomeScreen`.
