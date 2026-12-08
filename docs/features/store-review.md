# Recensione sugli store (REG-842)

Popup **nativo** di recensione dell'app: iOS `SKStoreReviewController`,
Android Google Play In-App Review, tramite il modulo nativo di
`expo-store-review`. Vale per **allievi** e **istruttori** (anche
titolare-istruttore). Nessuna interfaccia nostra prima del popup, niente
pillole, niente «Ti piace Reglo?».

**Modulo nativo:** esce solo con una build store (con `runtimeVersion` alzata,
vedi `docs/git-flow.md` §1). Su binari senza modulo il codice è un no-op.

## Quando si chiede

Solo dopo un momento positivo, quando il foglio si è già chiuso (pausa di
~1 s) e l'app è in primo piano. Mai sopra un foglio o un avviso.

| Evento | Chi | Dove | Condizione |
|---|---|---|---|
| `student_lessons` | allievo | chiusura del foglio «guida fatta» (`StudentDoneLessonSheet`, tab Guide) | la guida è «Presente» (`completed`) e l'allievo ha **≥ 3** guide completate (conteggio dalla lista del server in `StudentGuideScreen`, esami esclusi, passato con `doneLessonStore.completedCount`) |
| `exam_passed` | allievo | `AllievoLicensedScreen` (fase `PATENTATO`, dopo «Idoneo») | la **prima** volta che la vede, anche se è la home all'apertura (Tiziano 08/12/2026), dopo **4 s** a schermo, **senza** l'intervallo dei 120 giorni. Una volta sola in assoluto: consumata anche se il massimo di 3 richieste la blocca. Se esce prima dei 4 s non conta |
| `instructor_lesson` | istruttore, titolare-istruttore (`instructorId` in sessione) | «Salva» del foglio guida (`manage-lesson-details`) che segna **Presente**; pagellino di Road salvato dal server (`src/road/pagellino.ts`) | **10ª** guida chiusa su questo telefono e oltre. Ogni guida conta una volta (Presente + pagellino della stessa guida = 1). Non contano «Assente» e il pagellino messo in coda offline |

Il titolare puro non fa guide: il foglio guida non conta per lui.

## Limiti

Nostri, salvati in AsyncStorage `storeReview.v1` (per telefono: il limite del
sistema è per account Apple/Google):

- almeno **120 giorni** tra due richieste, **tranne** `exam_passed`: l'esame
  superato è il momento migliore e chiede anche se l'ultima richiesta è
  recente (Tiziano 08/12/2026). Per lui valgono solo il massimo di 3 e la
  regola del una volta sola;
- al massimo **3 richieste** per telefono, poi basta;
- lo stesso evento non si richiede due volte nella stessa sessione.

Del sistema, in più: iOS al massimo 3 popup in 365 giorni e decide lui se
mostrarlo; Android quota non pubblica. L'app non sa mai se il popup è
comparso, quindi si conta la **richiesta**.

## Disponibilità

`src/services/storeReview.ts` carica il modulo con
`requireOptionalNativeModule('ExpoStoreReview')` e chiama direttamente
`isAvailableAsync()` → `requestReview()`. Non usa il JS di
`expo-store-review` né `hasAction()`: senza modulo nativo quel
`requestReview()` aprirebbe la pagina dello store (fuori dall'app), e
`hasAction()` è vero anche solo con l'URL dello store. Per lo stesso motivo
in `app.json` **non** ci sono `ios.appStoreUrl` / `android.playStoreUrl`.

| Ambiente | Cosa succede |
|---|---|
| Simulatore iOS / build di sviluppo | popup ogni volta, «Invia» spento, nessun limite |
| TestFlight | `isAvailableAsync` falso: niente |
| App Store | secondo il limite del sistema |
| Android senza Play Store | `isAvailableAsync` falso: niente |
| APK installato a mano / emulatore con Play Store | nessun errore, di solito nessun popup |
| Android installato dal Play Store (anche test interno) | popup |

Per riprovare in sviluppo: cancellare la chiave `storeReview.v1` (o
reinstallare l'app).

## File

- `src/services/storeReview.ts` — regole, stato, caricamento protetto
- `src/screens/StudentDoneLessonSheet.tsx`, `src/screens/StudentGuideScreen.tsx`, `src/stores/doneLessonStore.ts` (`completedCount`)
- `src/screens/AllievoLicensedScreen.tsx`
- `app/(tabs)/home/manage-lesson-details.tsx` (`saveSheet`), `src/road/pagellino.ts`
- `package.json`: `expo-store-review ~9.0.9` (autolinking, nessun plugin in `app.json`)
