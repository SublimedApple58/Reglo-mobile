# Primo accesso (allievo creato dall'autoscuola col telefono)

Richiesta Ricca, decisione Tiziano 09/11/2026: l'autoscuola crea l'allievo **dal web** con solo nome, cognome, telefono e percorso. Niente email, niente password, **nessun codice**. Il ragazzo apre l'app, tocca «Primo accesso», scrive il numero e, se c'è un allievo mai attivato con quel numero, completa i suoi dati ed entra.

> Branch `feat/allievo-telefono` (mobile da `origin/master`, web da `origin/staging`). Backend in `../reglo/docs/features/allievo-telefono.md`.

## Flusso (dal REG-819: percorso unico)
Una rotta sola, `app/(auth)/first-access`, dentro il guscio fermo del [percorso unico](percorso-unico.md): la barra, la linea e la CTA non si muovono, cambia solo il contenuto. I passi li decide `buildSteps({ entry: 'first-access', … })` da quello che risponde `first-access/start`.

| Passo (`FlowStepKey`) | Schermata | Note |
|---|---|---|
| `login-phone` | «Primo accesso»: numero di telefono | chiave 3D; `POST /api/mobile/auth/first-access/start` → permesso 30 min + nome, cognome, autoscuola e `availability` (`required`, `due`, fasce, regole). Risposta generica se il numero non c'è o è già attivo. Tornando indietro senza cambiare numero la chiamata non si ripete |
| `name` | «Ciao Giulia»: conferma nome e cognome | precompilati dall'autoscuola, modificabili; la tastiera non sale da sola |
| `email` | «La tua email» (obbligatoria) | controllata SUBITO (`student-register/check`): se è già di un account, errore sotto il campo e «È il tuo account? Accedi» |
| `password` | «Scegli una password» (≥ 6) | Mostra/Nascondi; resta montata fino alla fine come in registrazione (popup «salva password» una volta sola) |
| `birth` | «La tua data di nascita» | iOS ruota nativa, Android calendario nativo; 14–100 anni |
| `availability` | «Quando puoi fare guida?» | settimana a riquadri (`StudentAvailabilityPicker`) con fasce e regole dell'autoscuola. **In fase guide** (`required`) non si rimanda: niente «Configura in seguito», «Continua» si accende al primo momento. **Fuori dalla fase guide** «Configura in seguito» manda `availabilityLater` e il server scrive il rinvio. **Saltato** se `due: false` (le disponibilità le ha già scritte l'autoscuola, o l'allievo non fa più guide) |
| `confirm` | «Tutto giusto?» | righe: autoscuola (sola lettura), nome, email, cellulare per accedere (sola lettura), data di nascita; sotto, la settimana a riquadri in piccolo (`WeekSummaryRow`) se il passo c'era. Dal 14/12/2026 in v2: righe `SummaryRow` («Modifica» sottolineato), CTA lime «Conferma ed entra»; passo del telefono senza chiave 3D, con la riga d'aiuto sotto il campo. Ogni riga porta a correggere il suo passo e da lì si torna dritti qui (`edit`). «Conferma ed entra» → `POST .../first-access/complete` |
| — | «Eccoti, Giulia» · «Autoscuola X ti aspetta.» | momento di pausa del guscio (`runMoment`, 1,4 s, auto rossa), poi `applyAuthPayload` e l'`AuthGate` porta nelle tab |

**Dopo «Eccoti» non riparte nessun onboarding**: `complete` scrive `profileCompletedAt`, le disponibilità oppure il rinvio (3 giorni), quindi `/me` non ha più step. Prima del REG-819 chi toccava «Configura in seguito» ritrovava subito lo stesso passo nell'onboarding a sessione aperta, e chi era in fase guide poteva rimandare qui e veniva bloccato un attimo dopo.

**Permesso scaduto** (oltre 30 minuti): `complete` risponde «Sessione scaduta…»; l'app riporta al numero con «È passato troppo tempo: conferma di nuovo il numero.» e tiene tutto quello che era già scritto.

**Server vecchio** (senza `availability` in `start`): fasce e regole predefinite, passo rimandabile, come prima.

## File
- `app/(auth)/first-access.tsx` — la rotta (re-export di `FirstAccessFlow`). Lo stack `(auth)/first-access/*` non esiste più; il foglio «Un orario preciso» è `(auth)/student-day`, lo stesso della registrazione.
- `src/screens/firstAccess/FirstAccessFlow.tsx` — `FlowProvider` + `FlowShell`, passi da `buildSteps`, numero iniziale dal parametro `phone` (login → `ACTIVATION_REQUIRED`).
- `src/screens/firstAccess/FirstAccessContext.tsx` — bozza (`FirstAccessDraft` = parte comune `PersonDraft` + numero), contesto con la risposta di `start` (fuori dalla bozza: da lei dipendono i passi), formattatori (`formatPhone`, `formatBirthDate`, `isValidEmail`).
- `src/screens/firstAccess/FirstAccessSteps.tsx` — i due passi solo suoi: `FirstAccessPhoneStep` e `FirstAccessConfirmStep`.
- `src/screens/signup/SignupSteps.tsx` — i passi del CATALOGO condivisi con la registrazione: `SignupNameStep` (titolo e sottotitolo diversi, `focus={false}`), `SignupEmailStep`, `SignupPasswordStep`, `SignupBirthStep`, `SignupAvailabilityStep` (prop `availability`). Prop `testPrefix="first-access"` → `first-access-email`, `first-access-availability-cell-1-morning`… Cambiarli cambia entrambi i percorsi.
- `src/screens/firstAccess/FirstAccessStepScreen.tsx` — dal task E solo `fadeIn` / `fadeOut`: lo scheletro a passi è stato tolto.
- `src/components/PhoneField.tsx` — IL campo telefono: prefisso a sinistra (bandierina + `+39`, Italia preselezionata) che apre il foglio `(auth)/country-picker` (`FORM_SHEET` + `FormSheet` con ricerca, «Più usati» in cima, poi per lettera; store `countryPickerStore`). Incollare `+41…`/`0041…` sceglie il paese. Errore attaccato al campo (bordo rosso + messaggio sotto, 200 ms, riga riservata con `reserveErrorSpace`). `allowEmail` per «Email o telefono»: il prefisso compare alla prima cifra. Valore al server: `phoneSubmitValue` → E.164 (lo zero iniziale cade fuori da IT/SM/VA) o l'email.
- `src/utils/phoneCountries.ts` — paesi, prefissi, bandierine, `toE164`, `splitInternational`.
- `assets/web/3d/chiave-3d*.png` — copia da `../reglo/public/images/3d/chiave-3d.png`.
- `regloApi.firstAccessStart` / `firstAccessComplete` (salva token e autoscuola come `login`); tipi `FirstAccessStartResult` (con `availability`), `FirstAccessCompleteInput` (con `availabilityLater`).
- Test del motore: `npm run test:flow` (passi del Primo accesso, passo saltato).

## Punti d'ingresso
- iOS `AuthWelcomeScreen` (redesign 09/11): CTA nera «Registrati come allievo», CTA bianca «Primo accesso» con la riga d'aiuto «Ti ha già iscritto l'autoscuola? Scegli Primo accesso.», in fondo il link discreto «Hai già un account? **Accedi**».
- Android `LoginScreen` inline: stessa riga sopra «Sei un allievo? Registrati».
- Login: il campo è «Email o telefono» (`PhoneField allowEmail`). Se il server risponde `code: "ACTIVATION_REQUIRED"` (numero di un account mai attivato) l'app chiude il foglio e apre il «Primo accesso» col numero già scritto.
- `PasswordResetScreen`: accetta email o telefono (`PhoneField allowEmail`); col telefono il codice va all'email dell'account.
- `app/_layout.tsx` `allowedAuthLeaves` include `first-access` e `country-picker` (senza, l'AuthGate rimanda al benvenuto appena si apre il foglio dei prefissi).
- `app/(auth)/_layout.tsx`: `first-access` con `contentStyle` bianco.

## Tastiera
Il primo passo apre la tastiera a push finito (`useFlowFocus` con ritardo, non `autoFocus`: era lo «sfarfallio» del 09/11). Fra due passi con un campo la tastiera resta su; verso un passo senza campi (nome già scritto, data di nascita) scende insieme al contenuto. La CTA sale con la tastiera dentro il guscio.

## Sicurezza (scelta consapevole)
Senza codice, chi conosce il numero di un allievo non ancora attivato può attivarlo al posto suo. Protezioni: solo account mai attivati; limiti per numero e per IP sul server; risposta generica; il titolare vede sul web se e quando l'allievo ha attivato l'account.

## Note
- OTA-safe: nessun modulo nativo nuovo (`@react-native-community/datetimepicker` è già nel binario).
- Le app già installate senza questo OTA: il login col numero di un account non attivato mostra il messaggio «Tocca Primo accesso», ma il bottone non c'è finché non arriva l'OTA.

## Prove (28/11/2026, simulatore + backend di staging)
Tre allievi di prova creati col solo telefono in «Reglo E2E», poi cancellati:

| Caso | Cosa si è visto | Nel DB dopo |
|---|---|---|
| In fase guide (PRATICA) | passo obbligatorio senza «Configura in seguito»; quattro momenti più giovedì 15–17; «Eccoti» → home, nessun onboarding | account attivo, `rangesByDay` lun 13–18, mer 8–13, gio 15–17, sab 8–21 |
| In teoria | «Configura in seguito» → riepilogo con «Da configurare» → «Eccoti» → home dei quiz, nessun onboarding | account attivo, `availabilityPromptSnoozedUntil` a +3 giorni, nessuna disponibilità |
| Disponibilità già scritte dall'autoscuola | il passo non c'è (linea su sei passi), riepilogo senza settimana → home | account attivo, orari dell'autoscuola intatti |

Più il numero sconosciuto («Nessun account da attivare con questo numero.») e l'uscita con «indietro». Catture in `/tmp/hiro-anteprime/reg-819/d/`. Non provati: ingresso dal login con `ACTIVATION_REQUIRED` (stessa rotta, stesso parametro `phone`), permesso scaduto, Android, popup «salva password» su telefono vero.

## Bozza e rientro (REG-819, task E)
I dati scritti restano sul telefono per 7 giorni, senza la password (chiave `first-access`). Riaprendo «Primo accesso» il numero è già scritto: va confermato di nuovo (il permesso dura 30 minuti), poi «Rieccoti, Giulia» e il percorso salta al passo dov'era (`takeResume` + `resumeTo`), rifacendo prima la password. Se dal login arriva un numero diverso la bozza non vale. **Non provato a schermo** (serve un allievo da attivare): il meccanismo è lo stesso della registrazione, provato.

## Storia
- 09/11/2026: nasce come stack di sette schermate (`(auth)/first-access/*`, `FirstAccessStepScreen`).
- REG-802: passo `availability` e riga nel riepilogo.
- **REG-819 (28/11/2026)**: passa sul percorso unico. Backend: `start` risponde con `availability` (`required`, `due`), `complete` accetta `availabilityLater` (`../reglo/docs/features/student-availability-onboarding.md`). Va rilasciato prima dell'app.
