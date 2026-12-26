# Spec backend — «Il tuo percorso» (timeline delle tappe)

Per: **Sviluppo Reglo** (repo `reglo`). Da: app mobile, piano `plans/allievi/005-percorso-timeline.md` (reglo-mobile).
Data: 27/12/2026. Tavole approvate da Tiziano (giro 4): `.hiro-backup/timeline-005/tavole/giro4/` (h0 tocco, h1 casi).

L'app mostra le **tappe principali** della pratica di un allievo su un filo verticale (stile Viaggi di Airbnb). Oggi le
date sono sparse in 6 chiamate; serve **un endpoint unito, già ordinato**, così l'app fa una chiamata sola, la tiene
in cache persistita e apre il foglio senza attese.

## Endpoint

| Metodo | Path | Chi | Note |
|---|---|---|---|
| GET | `/api/autoscuole/me/timeline` | allievo (sé stesso) | come `me/fascicolo`: 403 se non allievo |
| GET | `/api/autoscuole/students/[id]/timeline` | istruttore, titolare (stessa autoscuola) | come `students/[id]/profile`: 403/404 come lì |

Stesso costruttore per i due (es. `lib/autoscuole/timeline.ts → buildStudentTimeline(companyId, studentId, { viewer })`).
Unica differenza: `viewer: "staff"` aggiunge le tappe e i campi solo staff (segnati sotto). Nessun parametro di query.

## Risposta

```ts
type ApiSuccess<TimelinePayload>  // il solito { success: true, data }

type TimelinePayload = {
  now: string;                      // ISO, ora del server (l'app decide «oggi» con questa)
  paths: TimelinePath[];            // una per patente (licensePaths); quasi sempre una sola
};

type TimelinePath = {
  id: string;                       // id del licensePath (o "default")
  label: string;                    // «Patente B», «Patente A2»: titolo del Segmented se più di una
  items: TimelineItem[];            // GIÀ ORDINATE (regole sotto)
};

type TimelineItem = {
  id: string;                       // stabile (es. "exam:<examId>", "enrollment", "pink:<n>")
  kind: TimelineKind;
  at: string | null;                // ISO; null = senza data (futura non fissata, o precedente a Reglo)
  state: 'done' | 'next' | 'upcoming';   // ESATTAMENTE UNA 'next' per path, oppure nessuna se tutto è fatto
  beforeReglo?: boolean;            // fatta prima di Reglo (importati, REG-872): at = null
  // Campi per tipo (tutti opzionali, l'app compone le parole):
  attempt?: number;                 // esami: 1, 2, 3…
  outcome?: 'passed' | 'failed' | null;  // esami fatti
  timeTbd?: boolean;                // esame senza ora (EXAM_TIME_TBD)
  place?: string | null;            // esami: «Motorizzazione di Torino»
  instructorName?: string | null;   // prima guida: «Luca Bianchi»
  schoolName?: string | null;       // iscrizione
  count?: { done: number; total: number } | null;   // lezioni di teoria (presenze), guide obbligatorie
  missing?: string[] | null;        // guide obbligatorie mancanti: ["autostrada", "notturna"]
  validUntil?: string | null;       // foglio rosa: scadenza (ISO)
  expired?: boolean;                // foglio rosa scaduto
  deadline?: string | null;         // patente non ancora presa: = scadenza del foglio rosa in corso
  markedBy?: { name: string; at: string } | null;   // SOLO staff: «Pronto per l'esame» segnato da…
  ref?: { type: 'exam' | 'lesson'; id: string } | null;   // cosa apre il tocco (vedi «Tocco»)
};

type TimelineKind =
  | 'enrollment'          // Iscrizione
  | 'dossier_complete'    // Fascicolo completo (approvato)
  | 'theory_lessons'      // Lezioni di teoria (presenze)
  | 'theory_ready'        // Pronto per l'esame di teoria
  | 'theory_exam'         // Esame di teoria (UNA voce per tentativo)
  | 'pink_sheet'          // Foglio rosa (rilascio; scadenza come attributo)
  | 'first_lesson'        // Prima guida
  | 'required_lessons'    // Guide obbligatorie (autostrada, extraurbana, notturna)
  | 'driving_ready'       // SOLO staff: pronto per l'esame di guida
  | 'driving_exam'        // Esame di guida (UNA voce per tentativo)
  | 'license';            // Patente (traguardo)
```

## Da dove viene ogni tappa

| kind | at | Fonte probabile | Note |
|---|---|---|---|
| enrollment | data d'iscrizione | `AutoscuolaStudent.createdAt` / data di accettazione iscrizione | oggi non esposta all'allievo |
| dossier_complete | `approvedAt` del fascicolo | `me/fascicolo` (`approvedAt`) | solo con modulo Gestionale; senza, la tappa non c'è |
| theory_lessons | ultima lezione segnata | presenze di `me/theory-attendance` | `count` = presenze/lezioni; solo con l'Aula attiva |
| theory_ready | quando la regola diventa vera | simulazioni (oggi solo le ultime 10 in `quiz/stats`) | regola da definire (es. 10 simulazioni superate di fila); se non calcolabile, la tappa non c'è |
| theory_exam | data dell'esame | `nextTheoryExam` + `examResults` | una voce per tentativo; futura → `ref.type="exam"` |
| pink_sheet | `pinkSheetIssuedAt` | `me` | `validUntil` = `pinkSheetExpiresAt`; `expired` se passata senza patente |
| first_lesson | prima guida svolta | appuntamenti (prima con presenza) | `ref.type="lesson"`, `instructorName` |
| required_lessons | quando l'ultima obbligatoria è fatta | tipo di guida delle svolte | finché incompleta: `at=null`, `count`, `missing` |
| driving_ready | quando lo staff la segna | campo «pronto per l'esame» | **solo staff**; `markedBy` |
| driving_exam | data dell'esame | `nextDrivingExam` + `examResults` | una voce per tentativo; `ref.type="exam"` |
| license | data dell'esame superato | fase PATENTATO / esito | finché manca: `at=null`, `deadline` = scadenza del foglio rosa |

Una tappa la cui fonte non esiste per quella autoscuola (modulo spento, Aula spenta) **non si manda**: l'app non mostra
vuoti.

## Ordine (lo fa il server)

1. **Fatte** per `at` crescente; quelle `beforeReglo` (senza data) **in cima**, nell'ordine della pratica.
2. **Future con data** per `at` crescente.
3. **Future senza data** in fondo, nell'ordine della pratica:
   iscrizione → fascicolo → lezioni di teoria → pronto teoria → esame di teoria → foglio rosa → prima guida →
   guide obbligatorie → pronto guida → esame di guida → patente.
4. **Stesso giorno**: prima la causa, poi l'effetto (esame di teoria superato → foglio rosa; esame di guida superato →
   patente). A parità, l'ordine della pratica.
5. **Le scadenze NON sono voci**: la scadenza del foglio rosa sta in `pink_sheet.validUntil` e in `license.deadline`.
6. **Un tentativo = una voce**: esame non superato resta `done` con `outcome: "failed"`; il successivo ha
   `attempt: n+1` (fissato → `upcoming`/`next` con `at`; non fissato → `at=null`).
7. **`next`** = la prima voce non fatta (con o senza data). Nessuna `next` se tutto è fatto (patentato).

## Casi limite (tutti nelle tavole h1)

- **Bocciato**: `driving_exam` attempt 1 `failed` (done), attempt 2 `next`.
- **Nessun esame fissato**: la `next` può essere senza data (es. `required_lessons` incompleta); l'app la disegna col pallino lime.
- **Foglio rosa scaduto**: `pink_sheet.expired = true`, `validUntil` nel passato; poi un nuovo ciclo: `theory_exam`
  attempt 1 del nuovo ciclo (o quello che la pratica richiede) e un secondo `pink_sheet` futuro (`id` diverso).
- **Già iscritti (importati)**: voci di prima con `beforeReglo: true`, `at: null`, `state: "done"`.
- **Esame senza ora**: `timeTbd: true` (l'`at` porta comunque il giorno).
- **Più patenti**: un `TimelinePath` per patente.
- **Patentato**: tutte `done`, nessuna `next`.

## Tocco (cosa apre l'app)

Solo `theory_exam`, `driving_exam` (→ foglio dell'esame, serve `ref.id` = id esame leggibile da
`GET appointments`/esami come oggi) e `first_lesson` (→ foglio della guida fatta, `ref.id` = id appuntamento). Le altre
voci non si aprono: `ref` assente o `null`.

## Prestazioni e cache

- Una query, nessuna N+1: le fonti sono già lette da `me` / `students/[id]/profile`; riusarne il caricamento.
- Risposta piccola (≤ ~25 voci). Nessuna paginazione.
- L'app la tiene in cache persistita (TanStack) e la rilegge al ritorno in primo piano: basta che sia veloce (< 300 ms)
  e senza effetti collaterali.

## Esempio (allievo in pratica, tavola h0)

```json
{ "success": true, "data": { "now": "2026-12-27T10:00:00.000Z", "paths": [ { "id": "lp_1", "label": "Patente B", "items": [
  { "id": "enrollment", "kind": "enrollment", "at": "2026-09-14T00:00:00Z", "state": "done", "schoolName": "Autoscuola Reglo Torino" },
  { "id": "dossier", "kind": "dossier_complete", "at": "2026-10-12T00:00:00Z", "state": "done" },
  { "id": "theory-lessons", "kind": "theory_lessons", "at": "2026-10-30T00:00:00Z", "state": "done", "count": { "done": 22, "total": 24 } },
  { "id": "theory-ready", "kind": "theory_ready", "at": "2026-11-06T00:00:00Z", "state": "done" },
  { "id": "exam:ex1", "kind": "theory_exam", "at": "2026-11-26T08:00:00Z", "state": "done", "attempt": 1, "outcome": "passed", "ref": { "type": "exam", "id": "ex1" } },
  { "id": "pink:1", "kind": "pink_sheet", "at": "2026-11-26T00:00:00Z", "state": "done", "validUntil": "2027-11-26T00:00:00Z" },
  { "id": "first-lesson", "kind": "first_lesson", "at": "2026-12-01T14:00:00Z", "state": "done", "instructorName": "Luca Bianchi", "ref": { "type": "lesson", "id": "ap1" } },
  { "id": "required", "kind": "required_lessons", "at": "2026-12-21T00:00:00Z", "state": "done", "count": { "done": 3, "total": 3 } },
  { "id": "exam:ex2", "kind": "driving_exam", "at": "2027-01-14T08:30:00Z", "state": "next", "attempt": 1, "place": "Motorizzazione di Torino", "ref": { "type": "exam", "id": "ex2" } },
  { "id": "license", "kind": "license", "at": null, "state": "upcoming", "deadline": "2027-11-26T00:00:00Z" }
] } ] } }
```

## Lato app (già pronto, per riferimento)

`src/services/timeline.ts` (adattatore): chiama questi endpoint; finché rispondono 404 l'app in sviluppo usa dati finti
e in produzione nasconde gli ingressi. Tipi in `src/types/regloApi.ts` (`TimelinePayload`). Nessun'altra modifica
all'app serve quando l'endpoint esce.
