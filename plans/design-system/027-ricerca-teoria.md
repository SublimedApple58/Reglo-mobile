# Piano 027 — Ricerca della Teoria fluida e globale (app allievo)

Richiesta di Tiziano (19/12/2026, provata sull'iPhone): la ricerca di Quiz → «Tutti gli argomenti» va a scatti
all'apertura e non trova cose banali («segnali d'obbligo»). Deve essere fluida come quella di Airbnb, intelligente e
globale: argomenti, temi e DOMANDE del quiz con risposta e spiegazione. Copertura: ruolo allievo.

Anteprime: `/tmp/hiro-anteprime/ricerca-teoria/board-1-apertura.png`, `board-2-risultati.png`.

## Analisi

**Dove cerca oggi** (`src/components/theory/TopicSearch.tsx`): solo i titoli dei 229 temi dell'elenco
(`/api/autoscuole/quiz/teoria`). Ogni parola scritta deve comparire all'inizio di una parola del titolo.
Perché «segnali d'obbligo» fallisce:
1. gli argomenti (25 capitoli, uno si chiama proprio «Segnali di obbligo») non sono nell'indice: compaiono solo
   come riga grigia sotto il tema;
2. niente parole vuote: «d» di «d'obbligo» deve stare nel titolo;
3. niente plurali: «segnali» non è l'inizio di «segnale»;
4. niente errori di battitura né sinonimi;
5. le domande non ci sono proprio: l'app le riceve una scheda per volta, dentro la prova.

**Perché scatta** (codice, non misure):
1. il tocco chiama `measureInWindow` (andata e ritorno JS → nativo → JS): la capsula parte uno o più fotogrammi dopo;
2. si animano `left/top/width/height/borderRadius` del fondo e `left/top/width` del campo: un ricalcolo del layout a
   ogni fotogramma, compreso il `TextInput` nativo che cambia larghezza;
3. `focus()` al primo fotogramma: la tastiera iOS sale sullo stesso thread principale dell'animazione e le ruba
   fotogrammi;
4. `setOpen(true)` e `useTabBarCover` nello stesso fotogramma: la tab bar e il pannello si ridisegnano mentre la
   capsula parte;
5. ogni riga ha `entering={FadeIn}`: a ogni lettera le righe nuove si montano e sfumano una per una.

**Dati**: argomenti e temi stanno già sul telefono (elenco precaricato, ~90 KB). Le domande no: 7.165 (listato AB),
spiegazioni 459 (`QuizHint`). Pacchetto compatto (testo, risposta, capitolo, tema via `QuizArgument.topicId`,
figura, id spiegazione + testi delle spiegazioni senza HTML): circa 240 + 90 KB compressi.

**Come cercare: locale, con un indice normalizzato** (raccomandato). Risultati a ogni lettera senza attese né ossi,
funziona senza rete, nessun carico sul server. Backend: serve UN endpoint nuovo che consegna il pacchetto con una
versione (ETag), da segnalare alla chat web: `GET /api/autoscuole/quiz/ricerca` → `{ version, questions, hints }`,
senza le domande ritirate (`retiredAt`), stesso blocco «Blocca app» (403) delle altre rotte quiz.
Alternativa scartata: ricerca sul server (Postgres `unaccent` + trigrammi) → una chiamata per lettera, ossi a ogni
pausa, niente offline.

Motore (in `src/features/theorySearch/`, puro e testato):
- normalizzazione: minuscole, accenti tolti, apostrofi spezzati («d'obbligo» → «d obbligo»);
- parole vuote: articoli, preposizioni semplici e articolate, congiunzioni;
- radice leggera italiana: «segnali/segnale/segnaletica» → «segnal», «obbligo/obblighi/obbligatoria» → «obblig»;
- errori: distanza di una lettera da 5 caratteri, due da 9, calcolata sul vocabolario (poche migliaia di radici),
  non su ogni documento; l'ultima parola vale come inizio mentre si scrive;
- indice inverso radice → elementi, costruito una volta fuori dal primo fotogramma;
- punteggio: tutte le parole coperte > campo (argomento > tema > domanda) > frase esatta > ordine.

**Cosa si apre** (§4.1, guardando l'elemento che si allarga):
- Argomento → **push** alla pagina dell'argomento. La riga è piccola: lo zoom dalla card esiste già nella griglia,
  dalla riga della ricerca non c'è niente che si allarga. Tornando indietro la ricerca è com'era.
- Tema → **push** alla lezione, come oggi: è una destinazione lunga con prima e dopo.
- Domanda → **foglio** (`FormSheet`): consultazione veloce (figura, domanda, «Risposta giusta: Vero/Falso»,
  «Perché»), chiusura con X o trascinando e ritorno ai risultati intatti; CTA nel footer «Studia il tema» (#222).

## Fasi

1. **Fluidità dell'apertura** (solo mobile): posizione della capsula nota sul thread UI, solo transform e opacità,
   focus a fine corsa, copertura della tab bar dopo la partenza, una sola dissolvenza per la lista. Prima/dopo.
2. **Motore di ricerca locale** su argomenti e temi (dati già sul telefono): normalizzazione, parole vuote, radici,
   errori, gruppi Argomenti / Temi con «Mostra tutti». Test del motore.
3. **Backend (chat web)**: endpoint del pacchetto domande + spiegazioni con versione.
4. **Domande nell'app**: pacchetto scaricato in anticipo e salvato sul disco, gruppo Domande (ossi solo la prima
   volta), foglio della domanda, ricerche recenti.
5. **Catture e documenti**: `docs/features/quiz-theory.md`, impact map, catture dal simulatore.

## Contratto backend (fase 3, da girare alla chat web)

`GET /api/autoscuole/quiz/ricerca` — il pacchetto per la ricerca dell'app, uguale per tutti gli allievi di
un'autoscuola (nessun dato personale).

- **Accesso**: come `/api/autoscuole/quiz/teoria` (`requireServiceAccess("AUTOSCUOLE")`, allievi e staff). Per un
  allievo con l'app bloccata: 403 `{ code: "APP_BLOCKED" }` (`assertStudentAppNotBlocked`), come le altre rotte quiz.
- **Cache**: `jsonWithEtag` (ETag + 304). `version` cambia solo se cambia il contenuto (hash del corpo senza
  `version`). L'app manda `If-None-Match` e scarica il pacchetto solo la prima volta o quando cambia.
- **Peso**: ≤ 400 KB compressi (stima: circa 330 KB). Tuple al posto degli oggetti apposta.

```ts
type QuizSearchPack = {
  version: string;
  /** Origine delle figure, una volta sola (es. "https://pub-….r2.dev/"): url = mediaBase + key. */
  mediaBase: string;
  /** Una voce per figura distinta usata dalle domande: come `TheoryFigureMedia` senza url e key. */
  figures: Record<string /* key, es. "quiz/images/094.gif" */, { crop: [number, number, number, number, number, number] | null; composite: boolean }>;
  /** Solo domande con `retiredAt = null`, ordinate per capitolo e externalId. */
  questions: Array<[
    id: number,           // QuizQuestion.externalId
    text: string,         // questionText così com'è
    answer: 0 | 1,        // correctAnswer (1 = Vero)
    chapter: number,      // QuizChapter.chapterNumber
    topic: string | null, // slug del QuizTheoryTopic (QuizArgument.topicId) SOLO se quel tema è visibile
                          // all'autoscuola nell'elenco di /quiz/teoria; altrimenti null
    img: string | null,   // chiave della figura (imageKey come in `figures`), null = senza figura
    hint: number | null,  // QuizHint.externalId
  ]>;
  /** Solo le spiegazioni usate dalle domande del pacchetto. */
  hints: Array<[
    id: number,     // QuizHint.externalId
    title: string,
    text: string,   // descriptionHtml in testo semplice: tag tolti, entità decodificate, <br>/<p> → "\n",
                    // righe vuote multiple ridotte a un solo "\n\n", spazi in testa e in coda tolti
  ]>;
};
```

Gli argomenti e i temi NON stanno nel pacchetto: l'app li ha già dall'elenco di `/quiz/teoria`.

## Stato
- **Fatto**: analisi e anteprime (19/12/2026), APPROVATE da Tiziano (board-1 e board-2); contratto della fase 3
  scritto (sopra), lo gira Hiro alla chat web.
- **Fase 1 fatta** (19/12/2026): apertura riscritta. La capsula si misura sul thread UI dentro `runOnUI`
  (`measure`), parte nello stesso giro; si muovono solo translate, scale (fondo dall'angolo in alto a sinistra) e
  opacità (ombra → filo, pagina che si sbianca, scritta «Cerca un tema» → campo «Cerca temi, segnali, domande»);
  molla smorzata 300 ms; focus e copertura della tab bar a fine corsa; nessun `setState` all'apertura (pannello
  fuori schermo da chiuso); righe senza `entering`, una sola dissolvenza; X nuda per cancellare. Verificato sul
  simulatore col bundle di produzione: apre e chiude tre volte di fila; cattura in
  `/tmp/hiro-anteprime/ricerca-teoria/catture/fase1-aperta.png`.
- **In corso**: niente.
- **Prossimo passo**: Fase 2, motore locale in `src/features/theorySearch/` (normalizzazione, parole vuote, radici,
  errori) con test, poi gruppi Argomenti / Temi + «Mostra tutti» come board-2.
- **Decisioni**: ricerca locale con pacchetto versionato (vedi Analisi); domanda = foglio, argomento e tema = push.
  La risposta giusta si vede subito nei risultati («Vero · …», Tiziano 19/12). La ricerca NON si spegne durante
  l'Aula dal vivo (in aula non si usa il resto dell'app, Tiziano 19/12).
- **File toccati**: `src/components/theory/TopicSearch.tsx`, `src/screens/TopicListScreen.tsx`, questo piano.
