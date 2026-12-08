# Lettura dei documenti sul telefono, senza AI (REG-850)

**Decisione di Tiziano (8/12/2026): niente AI e niente cloud.** Il documento si scansiona fronte e retro con lo scanner di sistema, che ritaglia e raddrizza da solo. Testo e codici a barre si leggono **sul telefono**. Al server (`POST /api/documents/read`, modulo Gestionale) vanno solo le righe di testo e i valori dei codici a barre. Il server restituisce i campi con l'affidabilità e i controlli: logica e documentazione in `reglo/docs/features/lettura-documenti.md`.

## Pezzi

| Pezzo | File | Cosa fa |
|---|---|---|
| Modulo nativo locale | `modules/document-scanner/` (autolink da `modules/`) | `scanAsync`: iOS VisionKit (`VNDocumentCameraViewController`), Android ML Kit Document Scanner (Play services, niente galleria). `recognizeAsync`: iOS Apple Vision (`VNRecognizeTextRequest` + `VNDetectBarcodesRequest`, Code 39 compreso), Android ML Kit con modelli dentro l'app (`text-recognition`, `barcode-scanning`). Righe dall'alto in basso. Pagine JPEG nella cache dell'app (`document-scans/`) |
| Wrapper JS | `modules/document-scanner/src/index.ts` | `isDocumentScannerAvailable`, `scanDocumentPages`, `recognizePage`. Usa `requireOptionalNativeModule`: **sui binari senza il modulo non si rompe niente** (false → «Scrivi i dati a mano») |
| API | `regloApi.readDocument`, tipi `DocumentReading*` in `src/types/regloApi.ts` | |
| Hook | `src/dossier/useDocumentReading.ts` | fasi `idle` → `scanning` → `reading` (m05, almeno 700 ms) → `done` / `failed`; `unavailable` senza modulo |
| Modello puro | `src/dossier/documentReading.ts` | righe di m06 e m07 («Nata il 12 aprile 2010», «A Milano (MI)», «CA 12345 AB»), `attention` se l'affidabilità non è `high`, `readingNextStep` (`confirm` / `manual`), `studentNotices`, `mergePages`, segmentato di m07 |
| Test | `tests/dossier/document-reading.test.ts` (`npm run test:dossier`) | |

## Quello che manca (altri task)

- Le schermate m04–m07 dentro il percorso del fascicolo: REG-853 (tessera) e REG-854 (documento), con `useDocumentReading` e `readingRows`.
- Caricamento delle immagini scansionate e salvataggio dei dati confermati: T-1.7 / T-1.4 (server).

## Build nativa

Il modulo è **codice nativo nuovo**: arriva solo con una build store, iOS e Android insieme, con un nuovo `runtimeVersion`. Va pianificata con Tiziano, in locale e una build alla volta. Fino ad allora gli OTA restano sicuri: il wrapper vede il modulo come assente.
Da provare alla prima build, su documenti veri:
- la lettura del Code 39 della tessera, su iOS e su Android;
- la qualità della MRZ dopo il ritaglio dello scanner;
- che su Android ci siano le Play services con lo scanner (servono ad ML Kit Document Scanner).

ML Kit su Android invia a Google statistiche anonime d'uso dell'SDK (mai immagini né testo). Su iPhone non esce niente.
