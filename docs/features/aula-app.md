# Reglo Aula nell'app allievo (piano 025, 19/12/2026)

Quiz collettivi in classe: il docente guida dal web (console di Reglo Aula, `reglo/docs/features/reglo-aula.md`),
l'allievo risponde dal telefono. Si entra col QR sullo schermo dell'aula o col codice di 6 caratteri, senza scrivere
il nome: l'allievo è già collegato. Contratto: `reglo/plans/quiz/010-teoria-e-aula-in-app.md` §B1, §B2 e §C (su
`main`). Piano dell'app: `plans/design-system/025-teoria-e-aula-in-app.md`.

## Come si arriva
- **Home teoria → «Allenati» → tessera «In aula»** (`AllievoTheoryHomeScreen`): solo se l'autoscuola ha Reglo Aula
  accesa (`me.companies[].aulaEnabled`). Apre SUBITO lo scanner `home/aula-qr` (lo stesso
  `InstructorQrScanner` di «Associa istruttore», con `hint`); «Inserisci il codice a mano» apre il foglio
  `home/aula-entra`. Binario senza fotocamera (`hasCameraModule()` falso): dritti al foglio.
- **Foglio «Entra in aula»** (`home/aula-entra`, `FormSheet`): campo unico da 6 con lo spazio dopo il terzo,
  «Entra» fa il join e il foglio si chiude solo sulla risposta; un errore resta scritto sotto il campo
  (`aulaJoinErrorLine`). Secondario «Scansiona il QR» se c'è la fotocamera.
- **Universal link** (fotocamera di sistema → app, B2 in produzione su `app.reglo.it`): `app.json`
  `ios.associatedDomains: ["applinks:app.reglo.it"]` e `android.intentFilters` (`/aula-live`, `/aula-live/`,
  `/en/aula-live/`, `/it/aula-live/`, `autoVerify`). `app/+native-intent.tsx` → `src/aula/pendingAulaLink.ts`
  (porta a home, il link resta in attesa) → l'AuthGate in `app/_layout.tsx` apre la pagina dal vivo col codice
  (o il foglio senza codice) a sessione pronta e fuori da onboarding/iscrizione. Solo link di `app.reglo.it`.
  Config nativa: serve una build nuova (niente OTA) e la capability Associated Domains sull'App ID.
- Nel simulatore: `com.tiziano.developer.reglo-mobile:///aula-live/<CODICE>` (tre barre) passa dallo stesso
  `+native-intent`.

Un solo parsing per QR e link: `aulaLinkCode` / `aulaCodeFromScan` in `src/aula/aulaCode.ts` (codice = ultimo
segmento dopo `aula-live`, `cover-render` ignorato, codice ripulito da `cleanAulaCode`).

## Pagina dal vivo (`home/aula`, `AulaLiveScreen` + `useAulaLive`)
- `POST …/aula/live/{code}/join` → stato ogni 1,5 s con `rev` (204 = niente di nuovo, non si ridisegna) solo ad app
  attiva; presenza con `AppState` (`…/presence`); `NOT_JOINED` → rientra; risposta con `…/answer`.
- Stati, sempre montati in dissolvenza 200 ms (`Layer`): ossi, attesa («Ci sei, Sofia · N in classe»), una alla
  volta (LIVE, il «Telecomando» qui sotto), tutte insieme (EXAM: lista con le tessere `QuizChoice` e «X di N
  risposte»), fine, correzione EXAM (si esce con «Fatto», niente X), chiuso, errore.
- **Telecomando** (piano 026, tavola A approvata da Tiziano il 19/12/2026; copia in
  `~/Developer/reglo/.hiro-backup/026/`): testata con la X, la barra delle domande (`FillBar`, nera) e «3/20»;
  la domanda (22/600) con la figura su fondo caldo 150; due tasti da 228 (`Key`, raggio 20, filo #DDD). Prima di
  rispondere NON si vede chi ha già risposto (Tiziano, 19/12/2026): sopra i tasti niente.
  - Dopo la risposta e alla svelata (`LiveZone`): la fila dei volti di chi ha risposto (`Ring` = `FaceInitial` col
    filo bianco, passo 22), tu per primo, che si riempie dal vivo; ogni posto (`Seat`) resta montato e il volto
    nuovo entra con opacità e scala 0,9 → 1 sul thread UI; accanto, piccolo, «14/18», che segue l'ultimo volto con
    un transform. I volti che non ci stanno li conta il numero. Niente barra né righe di servizio.
  - Chi ha risposto: alla svelata i nomi veri (`reveal.results`); prima `answeredNames` (campo nuovo chiesto al
    backend, in ordine di risposta) e, finché manca, il numero giusto di volti da `answeredCount` presi dalla classe
    in ordine alfabetico (il conteggio è vero, i volti no).
  - Domanda nuova: la vecchia sfuma (140 ms), la nuova arriva dal basso con la molla smorzata `SETTLE`
    (`dampingRatio: 1`, 0,95 → 1, +24 → 0) e haptic leggero.
  - Tocco: haptic medio, il tasto scelto si allarga a tutto il pannello (left/width animati sul thread UI, niente
    ombre), diventa nero, la parola passa da 28 a 34 (disegnata a 34 e rimpicciolita, resta nitida), l'altro
    sfuma; la domanda scende a 0,35; compare la fila dei volti. «Risposta registrata» compare quando il server l'ha
    presa; se la rifiuta il pannello torna ai due tasti e la riga dice «Risposta non inviata. Tocca di nuovo.».
  - Svelata: il pannello passa a verde tenue (`brandSoft`/`onBrand`) «Giusta!», rosa (`dangerSoft`/`danger`)
    «Sbagliata» o grigio «Non hai risposto» (si apre il tasto giusto), sotto «Era Vero · 12 giuste su 18»
    (`reveal.counts`); la domanda torna piena; haptic una volta.
- **Fine** (LIVE e EXAM, `StandingHero`): trofeo (podio o sbagliate entro il 10%) o piantina, la posizione 72/600
  «3°» a pari merito da `summary.rows` (EXAM: `examResults.rows`) e «su 18 in classe», il riquadro giuste /
  sbagliate / senza risposta, i primi tre con te evidenziato («Tu», più la tua riga se sei più giù); entrano con la
  molla; sul podio coriandoli (`ConfettiBurst`) e haptic di successo. Senza classifica: «14 · giuste su 20». In EXAM
  sotto c'è la «Correzione».
- Niente conto alla rovescia: il contratto non ha un tempo per domanda (servirebbe un campo nuovo dal backend).
- Stati finti per le catture (FORZATURA LOCALE, mai in commit): `git show refs/hiro/026-aula-mock-blob >
  src/dev/forzaturaAula.ts` + import in cima a `app/_layout.tsx` (classe di 18, conteggi, svelate, classifica;
  codici LOBBY1, QOPEN3, QRIGHT, QWRONG, QNONE, EXAM20, ENDLIV, ENDEXM, FLOW01, CLOSED).
- A quiz finito `useQuizInvalidate()`: lo storico rilegge le statistiche.
- `useKeepAwake` (lo schermo non si spegne), `useTabBarCover`, niente gesto indietro; la X chiede conferma
  mentre il quiz è in corso.

## Errori (`aulaErrorCopy` in `src/aula/aulaCode.ts`)
Decisi SOLO dal `code` del server (unica eccezione: il messaggio di `APP_BLOCKED`, scritto per l'allievo). Stesse
parole nel foglio (riga sotto il campo) e nella pagina (momento a tutta pagina con titolo, riga e UNA azione:
«Scrivi un altro codice», «Riprova», «Apri il fascicolo» o «Fatto»).

| `code` | Titolo | Azione | Icona |
|---|---|---|---|
| `SESSION_NOT_FOUND` / `BAD_REQUEST` (404) | Codice scaduto | altro codice | clessidra |
| `SESSION_ENDED` (410) | Questo quiz è finito | altro codice | clessidra |
| `OTHER_COMPANY` | È di un'altra autoscuola | altro codice | barriera |
| `APP_BLOCKED` (403) | L'app è bloccata | fascicolo | barriera |
| `NAME_TAKEN`, `SERVICE_NOT_ACTIVE`, `NOT_A_STUDENT` | … | Fatto | barriera |
| `AULA_CLOSED`, `COMPANY_MAINTENANCE`, rete/server | … | Riprova | barriera |

Icone (`ERROR_ART` in `AulaLiveScreen`, campo `art` della copia): solo icone già in uso, un concetto = un'icona.
`icons3d-ai/clessidra` = il tempo è passato (come «Tempo scaduto» dell'offerta di posto), `icons3d-ai/barriera-grande`
= ingresso chiuso (come manutenzione e «Posto già preso»). MAI il telefono dell'Aula (`QUIZ_ART.aula`, con la spunta
verde) su un errore: è l'icona del quiz che va (Hiro 19/12/2026).

## Storico «Quiz in aula»
`/quiz/stats` → `recentSessions` ha voci `mode: "AULA"` (passed null, correct/wrong/total, `topic`, vuote in
`skippedCount`), apribili con `/quiz/sessions/[id]`. Nell'app: «Quiz in aula» nell'elenco (col titolo del tema se
c'è) e «Quiz in aula finito» nel risultato con l'icona dell'aula. Non conta nelle simulazioni d'esame.
Le non risposte restano «senza risposta» (sul web contano come errori): scelta voluta, più chiara per l'allievo
(Hiro 19/12/2026).

## File
| File | Cosa |
|---|---|
| `app/(tabs)/home/aula-entra.tsx` | foglio «Entra in aula» (FORM_SHEET in `home/_layout.tsx`) |
| `app/(tabs)/home/aula-qr.tsx` | scanner (`fullScreenModal`), `InstructorQrScanner` |
| `app/(tabs)/home/aula.tsx` | pagina dal vivo (`gestureEnabled: false`) |
| `src/screens/aula/AulaLiveScreen.tsx` | stati della pagina dal vivo |
| `src/aula/useAulaLive.ts` | join, polling con `rev`, presenza, risposta |
| `src/aula/aulaCode.ts` | codice, parsing di QR e link, parole e icone degli errori |
| `src/aula/pendingAulaLink.ts` | link di sistema in attesa della sessione |
| `app/+native-intent.tsx`, `app/_layout.tsx` (AuthGate) | universal link |
| `src/stores/aulaStore.ts` | passaggio del join dal foglio alla pagina |
| `src/screens/quiz/QuizChoice.tsx` | tessere Vero/Falso condivise col quiz (in aula solo nella lista EXAM) |
| `src/components/InstructorQrScanner.tsx` | scanner condiviso con «Associa istruttore» |
| `src/utils/hasCameraModule.ts` | fotocamera presente nel binario |
| `src/types/regloApi.ts`, `src/services/regloApi.ts` | `AulaLiveSnapshot`, `AulaJoinResult`, `aulaJoin/State/Answer/Presence` |
| `app.json` | `associatedDomains`, `intentFilters`, testo del permesso fotocamera |

## Prove
- Quiz vero su staging solo col via di Hiro: creazione dal web con Playwright (CLAUDE.md, «Quiz in aula vero su
  staging»).
- Stati senza scrivere: mock nei ref `refs/hiro/025-aula-mock-blob` (stati della pagina) e
  `refs/hiro/025-errori-aula-mock-blob` (codici BLOCK1, ALTRA1, FINE11), `git show <ref> > src/dev/<file>.ts` +
  import FORZATURA in cima a `app/_layout.tsx`. MAI in commit.
- Da provare sull'iPhone con la build nuova: universal link dalla fotocamera e scansione vera del QR.

## Collegamenti
- **Quiz Teoria** (`quiz-theory.md`): tessera nella Home teoria, storico e risultati.
- **Associazione istruttore** (`instructor-qr-link.md`): stesso scanner e stesso schema di link in attesa.
- **Fascicolo / Blocca app** (`fascicolo.md`): `APP_BLOCKED` porta al fascicolo.
- **Backend**: `reglo/docs/features/reglo-aula.md`.
