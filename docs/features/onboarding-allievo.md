# Onboarding dell'allievo + disponibilità a fasce (REG-802)

Sostituisce il vecchio **Phone Gate** (`PhoneGateScreen`, tolto). Backend e regole di prodotto: `../reglo/docs/features/student-availability-onboarding.md`. Piano e decisioni di Tiziano: `/tmp/hiro-anteprime/reg-802/piano.md` (§10).

## Cosa fa
> Chi arriva qui dopo il REG-819: l'allievo iscritto dall'autoscuola con **email e password** che entra la prima volta, chi non ha il cellulare, chi deve ancora indicare le disponibilità (rinvio scaduto, o entrato in fase guide). Registrazione e Primo accesso col telefono chiudono tutto nel loro percorso e non passano più da qui.

Un allievo con qualcosa da completare, a sessione aperta, non entra nelle tab: l'`AuthGate` lo porta nello stack `app/onboarding` finché `/api/mobile/me` ha degli `onboarding.steps`. Gli step li decide il server:

| Caso | Step |
|---|---|
| Account creato dall'autoscuola con email e password, **mai entrato** (`User.profileCompletedAt` null) — «primo accesso normale» | nome → email → cellulare → disponibilità → «Tutto giusto?» → «Eccoti» |
| Profilo completo ma **senza cellulare** (era il Phone Gate) | cellulare |
| **Disponibilità mancanti**: bloccante in fase guide, rimandabile prima (AWAITING/TEORIA), assente per chi ha finito | disponibilità |

Con un backend senza il campo (`onboarding` assente) vale la regola del vecchio Phone Gate (solo il cellulare), così l'app resta corretta in ogni ordine di rilascio. Gli step che una versione dell'app non conosce si saltano (`ONBOARDING_SCREENS`).

## Flusso (dal REG-819: percorso unico)
- `SessionContext`: `onboarding` nello stato (`resolveOnboarding` in `src/utils/onboarding.ts`). Dopo il login (`applyAuthPayload`) un allievo legge subito `/me`, così va dritto ai passi senza passare dalla home; se `/me` fallisce vale la regola del Phone Gate. Un allievo che torna nell'app dopo 30 min rilegge `/me` (il rinvio di «Configura in seguito» scade lato server dopo 3 giorni). `setOnboarding` per chiudere senza rileggere.
- `app/_layout.tsx` `AuthGate`: con step → `router.replace('/onboarding')`; senza step e dentro `onboarding` → home. Le intenzioni da notifica aspettano la fine dell'onboarding. Ordine: manutenzione → onboarding → tab.
- `app/onboarding/_layout.tsx`: una rotta sola (`index` = `SessionFlow`) più i fogli `country-picker` e `student-day` (`FORM_SHEET`). Le rotte per passo (`name`, `email`, `phone`, `license`, `transmission`, `availability`, `confirm`) non esistono più.
- `src/screens/onboarding/SessionFlow.tsx`: i passi sono `buildSteps({ entry: 'session', serverSteps })`, fissati all'apertura, dentro `FlowProvider` + `FlowShell` (il guscio fermo del [percorso unico](percorso-unico.md)). Bozza (`SessionDraft`): nome e cognome dal nome dell'account con le iniziali maiuscole, cellulare, patente e cambio, orari. Fasce e regole lette da `getMyAvailability` all'apertura.
- **Più domande** (primo login: nome → email → cellulare → patente/cambio se dovuti → disponibilità): linea di avanzamento, «Tutto giusto?» alla fine con le righe che riportano al passo (`edit`) e la settimana in piccolo, «Conferma ed entra», poi «Eccoti, Sara» (momento del guscio, 1,4 s) e la home.
- **Un passo solo** (manca il cellulare, oppure la disponibilità per rinvio scaduto o ingresso in fase guide): schermata singola, **senza linea, senza «indietro», senza riepilogo e senza «Eccoti»**; «Continua» salva (`onFinish` del motore) e si va alla home. Patente e cambio da soli sono due schermate senza riepilogo: salva il cambio.
- **Uscite**: sul primo passo di un percorso bloccante c'è «Esci» sotto la CTA (`OnboardingExit`, chiede conferma). La disponibilità rimandabile ha «Configura in seguito» e, se è l'unico passo, anche la X.
- **Salvataggio** (`save` in `SessionFlow`), in un colpo alla fine: `setLicensePath` se c'era la patente, `POST me/availability/snooze` se la disponibilità è stata rimandata, `POST /api/autoscuole/me/onboarding` con nome, cellulare e orari; poi `refreshMe()` (se non risponde bastano gli step del salvataggio). Prima del REG-819 il rinvio partiva al tocco: ora parte col resto, così tornando indietro dal riepilogo si può ancora scegliere.
- **Bozza e rientro**: a ogni passo la bozza si salva sul telefono (`FlowPersist`, chiave `session.<id utente>`, 7 giorni). Se l'allievo chiude l'app a metà, alla riapertura l'`AuthGate` lo riporta qui e il percorso riparte **dal passo dov'era con i dati già scritti**, dopo il momento «Rieccoti, Sara · Ultimo passo.» (`resumePlan`, `intro`). La bozza si cancella a salvataggio riuscito. Se nel frattempo il server chiede passi diversi e quello salvato non c'è più, si riparte dal primo (i dati restano).

## Schermate
- **Nome** («Ciao Sara»): `SignupNameStep` del catalogo con titolo e sottotitolo suoi (`SessionName`), campi già scritti, tastiera che non sale da sola.
- **Email** (`SessionEmailStep`): riga in sola lettura col lucchetto; «Scrivici su WhatsApp» apre `wa.me/393477756855` col messaggio già scritto, `mailto:support@reglo.it` se WhatsApp non c'è.
- **Cellulare** (`SessionPhoneStep`): `PhoneField` col foglio «Prefisso» dello stack onboarding (`pickerHref`). Con +39 servono 9 cifre (anche lato server). L'errore del salvataggio sta attaccato al campo quando è questo passo a salvare.
- **Patente e cambio**: `SignupLicenseStep` e `SignupTransmissionStep` del catalogo, gli stessi della registrazione.
- **Disponibilità** (`SessionAvailabilityStep`): settimana a riquadri; segnaposto alto quanto l'editor finché non arrivano le fasce.
- **Riepilogo** (`SessionConfirmStep`).

File: `src/screens/onboarding/SessionFlow.tsx`, `SessionSteps.tsx`, `SessionContext.tsx`, `OnboardingExit.tsx`. Tolti col REG-819: `OnboardingContext`, `OnboardingStepFor`, `OnboardingProfileSteps`, `OnboardingPhoneStep`, `OnboardingAvailabilityStep`, `OnboardingLicenseSteps` e lo scheletro `FirstAccessStepScreen` (il file resta solo per `fadeIn` / `fadeOut`).

## Prove del task E (28/11/2026, simulatore + backend di staging)
Quattro allievi di prova in «Reglo E2E», poi cancellati. Catture in `/tmp/hiro-anteprime/reg-819/e/`.

| Caso | A schermo | Nel DB dopo |
|---|---|---|
| Primo login (email e password, mai entrato, fase guide) | nome → email → cellulare → disponibilità obbligatoria; **app chiusa lì e riaperta**: «Rieccoti, Sara · Ultimo passo.», stesso passo con i quattro momenti già scelti; poi riepilogo, «Eccoti», home | nome con le maiuscole, cellulare, `profileCompletedAt`, orari |
| Manca solo il cellulare | schermata singola senza linea né «indietro», «Esci» sotto; «Continua» → home | cellulare scritto |
| Rinvio scaduto, sceglie | schermata singola con X e «Configura in seguito»; due sere → home | orari scritti |
| Rinvio scaduto, rimanda ancora | «Configura in seguito» → home | rinvio a +3 giorni, nessun orario |

Non provati a schermo: patente e cambio a sessione aperta (anche da soli), l'errore di salvataggio, Android.

## Disponibilità a fasce (componenti condivisi)
- **Dal REG-819 l'editor è uno solo, la settimana a riquadri**: vedi la sezione «REG-819 — la settimana a riquadri» in fondo. `StudentWeekStrip`, `StudentAvailabilityEditor`, `StudentDaySheet`, `StudentDayChoice`, `useGuidedAvailability` e `studentDayStore` non esistono più.
- Il foglio «Un orario preciso» (`StudentPreciseSheet`) va registrato come rotta `student-day` con `FORM_SHEET` in ogni stack che lo apre: `onboarding`, `(tabs)/settings`, `(auth)` (registrazione e Primo accesso).
- `src/utils/studentAvailability.ts` — testi e conti puri (`bandsText`, `hoursText`, `summaryText`, `daysListText`, `mergedRanges`, `DEFAULT_BANDS`…). Le fasce vere arrivano dal server.
- **Profilo › Disponibilità** (`StudentAvailabilityScreen`, `(tabs)/settings/availability`): pagina piena col titolo grande che collassa (era un foglio alto con cerchietti dei giorni e salvataggio che chiudeva prima della risposta). «Salva» solo con modifiche, spinner, toast. Dati da `useMyStudentAvailability` (query `studentAvailability`), letta dal Profilo: la riga mostra il riassunto e la pagina si apre già piena.
- **Primo accesso col telefono**: passo `availability` fra data di nascita e riepilogo. Dal REG-819 la fase si sa già prima del login (`first-access/start`): obbligatorio in fase guide, rimandabile altrimenti (il rinvio lo scrive `complete`), saltato se le disponibilità ci sono già. Quindi **dopo un Primo accesso questo onboarding non parte più**; vedi `first-access.md`.
- **Staff** (istruttore, titolare): riga «Disponibilità» nella lista «Allievo» del dettaglio allievo e foglio `student-availability` in sola lettura (`StudentAvailabilityStaffSheet`, store `studentAvailabilitySheetStore`), registrato negli stack `home`, `notes`, `road`. Dati caricati con il dettaglio (`GET /api/autoscuole/students/:id/availability`); vedi `dettaglio-allievo.md`.

## API (`src/services/regloApi.ts`)
`me` (con `onboarding`), `completeOnboarding`, `getMyAvailability`, `saveMyAvailability`, `snoozeMyAvailability`, `getStudentAvailability(studentId)`; `firstAccessComplete` accetta `availability`. Tipi in `src/types/regloApi.ts`: `StudentOnboarding`, `OnboardingStep`, `StudentAvailabilityPayload`, `StudentBandsByDay`, `CompleteOnboardingInput`.

## Prove (27/11, simulatore + backend dev del worktree)
Allievi di prova da `../reglo/scripts/seed-reg802.ts` (Sara: mai entrata, in pratica; Luca: in teoria; Marta: da attivare col telefono). Catture in `/tmp/hiro-anteprime/reg-802/sim/`: primo accesso normale completo fino alla home (DB verificato), cellulare con la tastiera, foglio del giorno, Profilo › Disponibilità con salvataggio, step rimandabile di Luca con rinvio, Primo accesso di Marta fino al riepilogo, dettaglio allievo e foglio staff.

## Note
- OTA-safe: nessun modulo nativo nuovo.
- Rilascio: il backend REG-802 deve essere in produzione PRIMA dell'OTA (i lettori del motore sulle fasce per giorno, le rotte `me/*`). Con un backend vecchio l'app funziona (regola Phone Gate), ma le rotte delle disponibilità rispondono 404.

## Giro 2 (27/11, richieste di Tiziano)

- **Più calore**: icone 3D Gemini sopra il titolo di «Ciao Sara» (`VITA_ART.tessera`), «La tua email» (`VITA_ART.busta`, tolta la busta monocromatica dalla riga) e «Tutto giusto?» (`VITA_ART.cartellina`); tutti gli eroi dell'onboarding a 64 pt.
- **Disponibilità guidata, un giorno alla volta** (giro 3): SUPERATA dal REG-819, «ancora poco intuitivo impostare gli orari» (Tiziano, 28/11). Ora c'è la settimana a riquadri.
- **Riepilogo grafico**: in «Tutto giusto?» la disponibilità è la settimana a riquadri in piccolo (`WeekSummaryRow` di `signup/StepParts`, tutta toccabile → torna allo step; dal 14/12/2026 in v2, piano 004 fase 7: niente icone 3D nei passi, email in sola lettura con «Scrivici su WhatsApp» secondario, «Configura in seguito» ed «Esci» come link sottolineati), non una riga di testo.
- Il Primo accesso col telefono usa lo stesso editor e, dal REG-819, la stessa settimana in piccolo nel riepilogo.

## REG-812 — step `license` (27/11/2026)

Il server può mandare anche lo step `license` (allievo registrato da solo senza patente scelta), sempre **prima** di `availability`. In app sono due schermate («Che patente fai?» → «Cambio manuale o automatico?», dal REG-819 `SignupLicenseStep` e `SignupTransmissionStep` del catalogo); la bozza ha `licenseCategory` e `transmission` e il salvataggio chiama `setLicensePath` prima di `completeOnboarding`. Sostituisce il blocco `LicensePathGateScreen` delle tab. Vedi [registrazione.md](registrazione.md).

## REG-813 — «Un orario preciso» e header del Profilo (27/11)

- **Orari veri**: lo stato dell'app non sono più le fasce ma gli orari in minuti per giorno (`StudentRangesByDay`, `payload.ranges`). Le tre fasce restano come scorciatoia: un giorno «è a fasce» quando i suoi orari coincidono con fasce intere (`bandsOf`), altrimenti è un orario preciso e si legge dalle ore («15–17»). Con un backend senza `ranges` si ricavano dalle fasce (`payloadRanges`).
- **`StudentDayChoice`**: rimosso col REG-819. Restano le rotelle (`TimeWheel`, passi da 30 minuti fra le 6 e le 22) dentro il foglio «Un orario preciso».
- **Regole** dal server (`payload.rules`, `DEFAULT_RULES` finché non arrivano; registrazione e Primo accesso le ricevono prima del login): passate a `StudentAvailabilityPicker` e al foglio tramite `studentPreciseStore`.
- **Settimana disegnata**: dal REG-819 è la griglia (`StudentWeekGrid`); un orario preciso è un blocco più corto nel riquadro del suo momento.
- **Testi** (`src/utils/studentAvailability.ts`): `dayText` («Pomeriggio» o «15–17»), `dayTextWithHours` per lo staff («Mattina · 8–13» o solo le ore), `summaryText` («Lun 15–17:30 · Mar mattina · +2»).
- **Salvataggio**: `saveMyAvailability(ranges)`, `completeOnboarding` e `firstAccessComplete` mandano `{ ranges }`. Serve il backend REG-813 in produzione PRIMA dell'OTA.
- **Header di Profilo › Disponibilità**: la pagina sommava `insets.top` a quello che `ClayNavBar` aggiunge già (spazio doppio sopra il pulsante indietro); tolto. Più aria fra sottotitolo e settimana.
- Prove (simulatore + backend dev del worktree, allievo `reg802.teoria`): catture in `/tmp/hiro-anteprime/reg-813/finale/`.

## REG-819 — la settimana a riquadri (28/11/2026)

Un solo editor di orari in tutta l'app, approvato da Tiziano su prototipo («proposta B»): registrazione, onboarding, Primo accesso e Profilo › Disponibilità montano lo stesso componente.

**Cosa vede l'allievo**
- **«Sono libero sempre»** (interruttore, «Tutti i giorni, dalle 8 alle 21»): riempie tutto; spento torna alla scelta di prima. Toccare un riquadro a interruttore acceso lo spegne e toglie solo quel riquadro.
- **La griglia** 7 giorni × 3 momenti (Mattina 8–13, Pomeriggio 13–18, Sera 18–21): tocco su un riquadro = accende o spegne; tocco sul nome del giorno = tutta la colonna (la svuota se piena); tocco sul momento = tutta la riga.
- **Il contatore**, testo semplice: «9 momenti scelti · tocca ancora per togliere»; vuoto: «Tocca un riquadro, un giorno o un momento.»
- **Gli orari precisi**, sotto la griglia: una riga per ognuno («Giovedì · 15:00 – 17:00»; il tocco apre il foglio per cambiarlo, la × lo toglie) e, sempre presente, **«Aggiungi un orario preciso»**. Se ne aggiungono quanti servono, anche più d'uno nello stesso giorno. Nella griglia ognuno è un blocco più corto, in proporzione, con l'orario scritto dentro quando sono ore intere («15–17»). Appena se ne aggiunge uno la pagina scorre fino alla lista (`revealKey`).
- **Foglio «Un orario preciso»** (`StudentPreciseSheet`, form sheet adattivo, X, niente maniglia): sette lettere per il giorno, rotelle «Dalle» / «Alle», CTA «Aggiungi». Da un orario in lista: «Cambia orario», «Fatto» e «Togli questo orario». Se l'orario non aggiunge niente («risulti già libero») o il giorno ha già troppi orari distinti, la CTA è spenta e una riga dice perché.
- **Fase guide** (`required`): sottotitolo «Ti serve per prenotare le prime guide: scegli almeno un momento.», niente «Configura in seguito», «Continua» si accende al primo momento.
- **Riepiloghi**: `WeekSummaryRow` (griglia compatta `StudentWeekGrid compact`); `StudentWeekCard` tolto il 14/12/2026.

**Micro-interazioni**: riquadro che si stringe sotto il dito (0,94 in 120 ms), nero che entra in dissolvenza e scala 0,86→1 in 220 ms con la curva del percorso (`flowTiming`), niente rimbalzo, `ReduceMotion.Never`. Aptica (`utils/haptics`): selezione a ogni riquadro e alla ×, impatto leggero per riga, colonna e interruttore, avviso quando un tocco non passa.

**File**
- `src/utils/studentGrid.ts` — conti puri: `toggleCell`, `toggleDay`, `toggleBandRow`, `setPrecise`, `removePrecise`, `preciseList`, `momentsCount`, `cellParts`. Test: `npm run test:availability` (`tests/availability/grid.test.ts`, 14 casi).
- `src/components/studentAvailability/StudentWeekGrid.tsx` (griglia, anche `compact`), `StudentAvailabilityPicker.tsx` (l'editor), `StudentPreciseSheet.tsx` + `src/stores/studentPreciseStore.ts` (il foglio), `TimeWheel.tsx` (invariata).

**Dati (formato invariato)**: la verità restano gli orari in minuti per giorno (`StudentRangesByDay`), una lista per giorno. La griglia è solo una lettura: un riquadro è pieno se gli orari coprono tutta la fascia, quello che resta fuori sono gli orari precisi. Per questo non c'è stato a parte e quello che torna dal server si ridisegna uguale. Vanno a `student-register` (`availability.ranges`), `first-access/complete`, `me/onboarding` e `PUT me/availability` come prima.

**Limite per giorno**: il server accetta `rules.maxPerDay` orari DISTINTI al giorno. Era 2, il backend REG-819 lo porta a 4 (mattina + due orari precisi + sera). L'app legge il limite dalla risposta: se un tocco lo supererebbe non passa e il contatore dice «Al massimo N orari diversi nello stesso giorno.» **Il backend va rilasciato prima dell'app**: con quello vecchio il limite resta 2.

**Prove (28/11, simulatore + finto server)**: registrazione completa con tre orari distinti il giovedì (10–11, 15–17, sera) arrivati a `student-register`; ritorno dal riepilogo; Profilo › Disponibilità aperto con gli stessi orari, modificato e salvato (`PUT`). Catture in `/tmp/hiro-anteprime/reg-819/disp-b-vero/`. Poi provati contro staging la registrazione, il Profilo e il Primo accesso (vedi `first-access.md`). Non provati a schermo: onboarding a sessione aperta, foglio dello staff, Android.

