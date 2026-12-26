import type { StudentDossierOutstanding, StudentDossierPayload } from '../types/regloApi';
import type { DossierActivatedData, DossierRedoData } from '../types/notifications';
import type { DossierHomeState } from '../screens/allievoHome/homeModel';
import { ENROLL_ORDER } from './enrollment';
import { dossierFixes, fixCta, fixSentence, stepOfTarget, stepShortName } from './redo';

/**
 * Piano 018 — già iscritti «non disturbarli»: solo le richieste della segreteria. Con `scope: "requests"` il
 * fascicolo contiene SOLO le voci chieste (da rifare o da caricare): niente percorso `/iscrizione`, niente
 * «Continua», niente elenco «Il tuo fascicolo». Contratto: `reglo/plans/gestionale/012-fascicolo-richieste-singole.md`
 * (worktree `students-pending-photo`), §«Contratto API». File puro: `npm run test:dossier`.
 */

type EnabledDossier = Extract<StudentDossierPayload, { enabled: true }>;

/** Il fascicolo è fatto di sole richieste (già iscritto «da non disturbare»)? */
export const isRequestsScope = (payload: StudentDossierPayload | null | undefined): boolean =>
  !!payload && payload.enabled && payload.scope === 'requests';

/** UNA richiesta della segreteria: `redo` = rifare ciò che c'è, `missing` = caricare ciò che manca. */
export type DossierRequest = {
  /** Unica, per React: `redo:<passo>` / `todo:<voce chiesta>`. */
  key: string;
  /** Il passo che la soddisfa (`photo`, `medical`, `other:<chiave>`…). */
  step: string;
  kind: 'redo' | 'missing';
  /** Cosa si fa: «Rifai la foto», «Carica il certificato medico». */
  title: string;
  /** Il motivo o la nota della segreteria, senza punto finale (in Home sta fra virgolette, su una riga). */
  line: string;
  /** Il nome breve della voce, nel riepilogo di più richieste («Foto», «Certificato medico»). */
  name: string;
};

/** Le cose «da caricare»: il titolo dice cosa si fa. Un documento in più ha un nome suo, spesso lungo: «il documento». */
const MISSING_CTA: Record<string, string> = {
  photo: 'Fai la foto',
  signature: 'Firma',
  document: 'Fotografa il documento',
  permit: 'Fotografa il permesso',
  tax: 'Fotografa la tessera',
  medical: 'Carica il certificato medico',
};
export const missingCta = (step: string) => MISSING_CTA[step] ?? 'Carica il documento';

const noFinalStop = (sentence: string) => sentence.trim().replace(/\.$/, '');

/** Il passo di una voce «da caricare»: dalla voce chiesta (`target`); senza, da una chiave `other:` o niente. */
const stepOfTodo = (t: StudentDossierOutstanding['todo'][number]): string | null => {
  if (t.target) return stepOfTarget(t.target);
  return t.key.startsWith('other:') ? t.key : null;
};

/**
 * Le richieste aperte, nell'ordine del piano 018: prima le cose da rifare (nell'ordine dei passi, i documenti in
 * più in fondo: `dossierFixes`), poi quelle da caricare (nell'ordine dei passi, i documenti in più in fondo).
 * Una per passo: se lo stesso passo è sia da rifare sia da caricare vale «da rifare». Le voci che mancano ma
 * nessuno ha chiesto (`requestedAt` null, solo con `scope: "full"`) non sono richieste.
 */
export function dossierRequests(o: StudentDossierOutstanding | null | undefined): DossierRequest[] {
  if (!o) return [];
  const redo: DossierRequest[] = dossierFixes([], o.redo).map((f) => ({
    key: `redo:${String(f.step)}`,
    step: String(f.step),
    kind: 'redo',
    title: fixCta([f]),
    line: noFinalStop(fixSentence(f)),
    name: stepShortName(String(f.step), f.what),
  }));
  const taken = new Set(redo.map((r) => r.step));
  const missing: DossierRequest[] = [];
  for (const t of o.todo) {
    if (!t.requestedAt) continue;
    const step = stepOfTodo(t);
    if (!step || taken.has(step)) continue;
    taken.add(step);
    missing.push({
      key: `todo:${t.target ?? t.key}`,
      step,
      kind: 'missing',
      title: missingCta(step),
      line: noFinalStop(t.note?.trim() || t.message?.trim() || `${t.title} da caricare`),
      name: stepShortName(step, t.title),
    });
  }
  const order = (step: string) => {
    const i = (ENROLL_ORDER as readonly string[]).indexOf(step);
    return i < 0 ? ENROLL_ORDER.length : i;
  };
  // `sort` è stabile: i documenti in più restano nell'ordine in cui li manda il server.
  missing.sort((a, b) => order(a.step) - order(b.step));
  return [...redo, ...missing];
}

/** L'etichetta sopra il titolo della card, per tutte le richieste (tavola 018 approvata). */
export const REQUESTS_LABEL = 'Te lo chiede la segreteria';

/** Il titolo del riepilogo, identico alla variante B approvata (tavola 018): su una riga. */
export const requestsSummaryTitle = (n: number) => `${n} cose da sistemare`;

/**
 * La Home con le sole richieste (tavola 018 approvata da Tiziano, 26/12/2026): UNA card sempre, mai righe sotto.
 * - una richiesta: la card della richiesta («Carica il certificato medico» + la nota fra virgolette);
 * - da 2 in su: il riepilogo «N cose da sistemare» coi nomi delle voci, come la card «Ti mancano X»
 *   del fascicolo di oggi; il tocco apre la prima, e la card scala da sola.
 * La scala (protagonista o card sotto un appuntamento vicino) resta quella di `dossierSlot`.
 */
export function requestsHomeState(list: readonly DossierRequest[]): DossierHomeState | null {
  if (list.length === 0) return null;
  const first = list[0];
  if (list.length === 1) {
    return { requests: true, redo: { step: first.step, title: first.title, reason: first.line, label: REQUESTS_LABEL, ask: first.kind }, missing: [] };
  }
  return {
    requests: true,
    redo: {
      step: first.step,
      title: requestsSummaryTitle(list.length),
      reason: list.map((r) => r.name).join(' · '),
      label: REQUESTS_LABEL,
      ask: 'many',
    },
    missing: [],
  };
}

/**
 * Piano 018, percorso breve (Tiziano 26/12/2026): da 2 richieste in su il tocco sul riepilogo apre i passi chiesti
 * in fila, NELL'ORDINE DEL FASCICOLO NORMALE (`ENROLL_ORDER`, i documenti in più in fondo nell'ordine del server),
 * senza distinguere fra rifare e caricare. Con una richiesta sola (o nessuna) niente percorso: `null`.
 */
export function requestsRunSteps(list: readonly DossierRequest[]): string[] | null {
  if (list.length < 2) return null;
  const order = (step: string) => {
    const i = (ENROLL_ORDER as readonly string[]).indexOf(step);
    return i < 0 ? ENROLL_ORDER.length : i;
  };
  return list.map((r) => r.step).sort((a, b) => order(a) - order(b));
}

/** Le richieste del fascicolo letto (vuoto se non è `scope: "requests"`). */
export const requestsOf = (payload: StudentDossierPayload | null | undefined): DossierRequest[] =>
  isRequestsScope(payload) ? dossierRequests((payload as EnabledDossier).outstanding) : [];

/**
 * Il passo da aprire per una push o una riga dell'elenco («Una cosa da rifare / da caricare»): quello della voce
 * nella notifica, SOLO se c'è ancora una richiesta aperta su quella voce. Già soddisfatta o ritirata = null (si
 * va alla Home, senza errori). `stepOfItem` scioglie le push che hanno `item`/`field` ma non `target`.
 */
export function requestStepFor(
  payload: StudentDossierPayload | null | undefined,
  data: Pick<DossierRedoData, 'target' | 'item' | 'field'> | null | undefined,
  stepOfItem: (key: string, field: string | null) => string,
): string | null {
  const open = requestsOf(payload);
  if (open.length === 0 || !data) return null;
  const step = data.target ? stepOfTarget(data.target) : data.item ? stepOfItem(data.item, data.field ?? null) : null;
  return step && open.some((r) => r.step === step) ? String(step) : null;
}

/** Il link diretto a una voce (`fascicolo/<voce>`) con le sole richieste: apre il passo solo se è chiesto. */
export const requestOpensStep = (payload: StudentDossierPayload | null | undefined, step: string | null) =>
  !!step && requestsOf(payload).some((r) => r.step === step);

// ── Notifiche (push ed elenco) ───────────────────────────────────────────────

/** `requestKind` della push: assente (push vecchie) o sconosciuto = «redo». */
export const requestKindOf = (data: Pick<DossierRedoData, 'requestKind'> | null | undefined): 'redo' | 'missing' =>
  data?.requestKind === 'missing' ? 'missing' : 'redo';

export const redoNotificationTitle = (data: DossierRedoData | null | undefined) =>
  requestKindOf(data) === 'missing' ? 'Una cosa da caricare' : 'Una cosa da rifare';

/** La riga sotto il titolo: la frase pronta del server; senza, una frase per tipo. */
export const redoNotificationBody = (data: DossierRedoData | null | undefined) => {
  const message = typeof data?.message === 'string' ? data.message.trim() : '';
  if (message) return message;
  return requestKindOf(data) === 'missing'
    ? "L'autoscuola ti chiede di caricare una voce del fascicolo."
    : "L'autoscuola ti ha rimandato indietro una voce del fascicolo.";
};

export const ACTIVATED_TITLE = 'Completa il tuo fascicolo';
export const activatedNotificationBody = (data: DossierActivatedData | null | undefined) =>
  data?.mode === 'partial'
    ? "L'autoscuola ti chiede alcune cose: le trovi in home."
    : "L'autoscuola ti chiede di completare il fascicolo: lo trovi in home.";
