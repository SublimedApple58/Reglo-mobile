/**
 * Home allievo in pratica — LA SCALA (piano 004, fase 4; mappa degli stati
 * nella sezione «Mappa degli stati della Home allievo» del piano).
 *
 * Funzione pura: dai dati già pronti (query, policy, offerte…) decide cosa va
 * in pagina, senza React né rete. La schermata (`AllievoHomeScreen`) raccoglie
 * i dati e passa le azioni; la vista (`PracticeHome`) disegna il modello.
 * Così ogni variante si prova con dati finti (rotta locale `app/dev/home.tsx`).
 *
 * Forma: clone di Esplora di Airbnb (cattura di Tiziano, 14/12/2026):
 * - in alto la capsula bianca (l'«Inizia la ricerca»): «Prenota una guida» se
 *   si può prenotare, altrimenti «Le tue guide»;
 * - livello 1: UNA card protagonista, la prima che vale:
 *   esame > prossima guida > pausa > crediti > posto liberato > prenota > vuoto.
 *   Il fascicolo NON sta nella scala (flusso unico, REG-865, `docs/features/
 *   flusso-unico.md`): finché non è approvato l'allievo non entra in Home
 *   (cancello di `AuthGate`); dopo, se c'è qualcosa da rifare, la Home lascia
 *   il posto al momento a tutta pagina «Rifai …» (`WaitingRoom` stage `fix`).
 * - le guide in programma in un carosello (i «Visualizzati di recente»);
 * - livello 2: i suggerimenti in un carosello di card bianche col bottone grigio;
 * - livello 3: righe solo informative.
 * Nessun bottone nero in pagina (come Esplora): la capsula, la card e i
 * bottoni grigi bastano.
 */
import type { AutoscuolaAppointmentWithRelations, AutoscuolaWaitlistOfferWithSlot } from '../../types/regloApi';

export type HomeLesson = AutoscuolaAppointmentWithRelations;
export type HomeOffer = AutoscuolaWaitlistOfferWithSlot;

/** Icone 3D della home (la vista le traduce in immagini). */
export type HomeIcon = 'biglietto' | 'persone' | 'orologio' | 'agenda' | 'campanella' | 'volante';

export type HomeAction =
  | { kind: 'lesson'; lesson: HomeLesson }
  | { kind: 'exam' }
  | { kind: 'book' }
  | { kind: 'offer'; id: string }
  | { kind: 'credits' }
  | { kind: 'groups' }
  | { kind: 'lastMinute' }
  | { kind: 'absence' }
  | { kind: 'call' }
  | { kind: 'allLessons' }
  | { kind: 'done'; lesson: HomeLesson; navigate?: boolean }
  | { kind: 'allDone' };

export type HomeInput = {
  now: number;
  /** Il prossimo esame non annullato. */
  exam: { startsAt: string; place: string | null; timeTbd: boolean } | null;
  /** Guide in corso e future (singole e di gruppo), in ordine. */
  upcoming: HomeLesson[];
  /** Guide fatte (anche in attesa d'esito), dalla più recente. */
  done: HomeLesson[];
  /** Guide con una richiesta di sostituzione aperta. */
  swapAsked: ReadonlySet<string>;
  policyMode: 'open' | 'exceptions' | 'closed' | null;
  /** `blocked` = pausa (debito o segreteria); gli altri = sospensione con la nota in fondo. */
  hold: string | null;
  canBookFreely: boolean;
  /** Crediti insufficienti per prenotare (solo a prenotazione aperta). */
  creditsOut: { title: string } | null;
  /** «3 guide di credito» quando l'autoscuola usa i crediti. */
  creditsLeft: string | null;
  /** Pausa per debito: «3» + «guide da pagare» (o «1 h 30» + «da pagare»). */
  unpaid: { big: string; label: string } | null;
  offers: HomeOffer[];
  groups: {
    /** Può prendere posti nelle guide di gruppo. */
    canTake: boolean;
    first: { startsAt: string; endsAt: string | null; kind?: string; openSeats: number } | null;
    count: number | null;
  };
  lastMinute: { hours: number; count: number; first: string | null } | null;
  /** Limite settimanale raggiunto (si prenota dalla settimana dopo): solo una riga, la capsula resta accesa. */
  weeklyFull: boolean;
  /** Priorità esami: alcuni giorni sono riservati a chi ha l'esame vicino. Solo una riga. */
  examDaysReserved: boolean;
  absence: { instructor: string; declared: boolean; busy: boolean } | null;
  /** Nome dell'istruttore da chiamare (legato, con telefono). */
  callName: string | null;
  /** Frase della settimana (`weekMood`), se c'è. */
  weekPhrase: string | null;
  /** «Tutte · N» porta alla tab Guide (c'è solo in pratica). */
  guideTab: boolean;
  /** REG-981: il fascicolo dopo il via (rimandato dalla segreteria / voci mancanti). null = niente da fare. */
  dossier?: DossierHomeState | null;
};

/**
 * La card «Rifai la foto» (REG-981) e, piano 018, quelle delle richieste della segreteria: `label` = l'etichetta
 * sopra il titolo; `ask` = che richiesta è (`redo` rifare, `missing` caricare, `many` il riepilogo di più
 * richieste, `sent` «Inviato» dopo l'ultima). Il riepilogo e «Inviato» hanno il sottotitolo senza virgolette.
 */
export type DossierRedoCard = {
  step: string;
  title: string;
  reason: string;
  label?: string;
  ask?: 'redo' | 'missing' | 'many' | 'sent';
};

/** REG-981: cosa resta del fascicolo dopo il via. `redo` = la segreteria l'ha rimandato (col motivo); `missing` = voci mai fatte. */
export type DossierHomeState = {
  redo: DossierRedoCard | null;
  missing: { key: string; step: string; label: string }[];
  /** Piano 018: solo le richieste della segreteria (già iscritto «da non disturbare»): UNA card, mai righe. */
  requests?: boolean;
};

/**
 * REG-981, la scala: 1) appuntamento vicino (guida oggi/domani, esame entro 7 giorni); 2) «Rifai X»;
 * 3) guida o esame più lontani; 4) «Ti mancano X» (mai sopra una guida); 5) momento vuoto / Prenota.
 * `hero` = il fascicolo è la protagonista; altrimenti `card` = UNA card piccola subito sotto; `rows` = il resto.
 */
export type DossierSlot = { hero: 'redo' | null; card: 'redo' | 'missing' | null; rows: DossierHomeState['missing'] };
export function dossierSlot(d: DossierHomeState | null | undefined, urgent: boolean): DossierSlot | null {
  if (!d || (!d.redo && d.missing.length === 0)) return null;
  if (d.redo && !urgent) return { hero: 'redo', card: d.missing.length ? 'missing' : null, rows: [] };
  if (d.redo) return { hero: null, card: 'redo', rows: d.missing };
  return { hero: null, card: 'missing', rows: [] };
}

export type PrimaryCard =
  | {
      kind: 'exam';
      /** «12» / «Oggi». */
      big: string;
      title: string;
      when: string;
      place: string | null;
      /** REG-1005: per la card con la foto (data e ora composte dalla card). */
      startsAt: string;
      timeTbd: boolean;
      /** Guide fissate prima dell'esame, 0–1 sulla linea Oggi→Esame. */
      marks: number[];
    }
  | { kind: 'next'; lesson: HomeLesson; meta: string; swapAsked: boolean }
  /** REG-981: «Rifai la foto» protagonista (nessun appuntamento vicino). */
  | ({ kind: 'redo' } & DossierRedoCard)
  | { kind: 'offer'; offer: HomeOffer }
  /** `credits`: la riga «Hai 3 guide di credito.» del momento della Home vuota (null senza crediti contati). */
  | { kind: 'book'; line: string; credits: string | null }
  /**
   * Non può prenotare (Tiziano 16/12/2026, proposta 1): la capsula resta spenta e il motivo sta nel momento
   * piccolo, con al massimo un'azione grigia. Pausa per debito, sospese dalla segreteria, crediti finiti,
   * percorso non attivato, teoria, patente mancante.
   */
  | { kind: 'stop'; art: StopArt; title: string; line: string; action: { label: string; action: HomeAction } | null }
  /**
   * Prenotazione dall'app spenta o «solo eccezioni»: NON si spiega che le guide le fissa l'autoscuola. Niente
   * capsula, solo l'icona e «Nessuna guida in programma»; sotto le ultime guide e i posti liberi veri.
   */
  | { kind: 'none' };

export type StopArt = 'salvadanaio' | 'lucchetto' | 'timbroGrigio' | 'esame' | 'tessera';

/** Suggerimento di livello 2: card bianca nel carosello (le promo di Esplora), bottone GRIGIO. */
export type HomePromo = {
  key: string;
  art: HomePromoArt;
  title: string;
  /** Etichetta del bottone grigio; null = solo informazione (niente bottone). */
  cta: string | null;
  action: HomeAction | null;
};
export type HomePromoArt = HomeIcon | 'salvadanaio' | 'lucchetto';

export type HomeRowModel = {
  key: string;
  icon: HomeIcon;
  title: string;
  subtitle: string | null;
  action: HomeAction | null;
};

export type HomeSectionModel = {
  key: string;
  title: string;
  footer: string | null;
  rows: HomeRowModel[];
};

export type HomeModel = {
  /**
   * La capsula in alto (l'«Inizia la ricerca» di Airbnb): accesa se si può prenotare, spenta (ferma, grigia, non
   * si tocca) se c'è un motivo per cui ora no, assente con la prenotazione dall'app spenta o «solo eccezioni».
   */
  entry: { label: string; action: HomeAction; off: boolean } | null;
  primary: PrimaryCard;
  /** Le guide in programma nel carosello (la prossima ha il giorno lime se non è già la protagonista). */
  later: { lessons: HomeLesson[]; total: number; all: boolean; nextId: string | null };
  /** «Le tue ultime guide»: i «Visualizzati di recente» di Esplora, col percorso vero. */
  recent: { lessons: HomeLesson[]; total: number };
  /** Livello 2: carosello di suggerimenti (posti, crediti, pausa, gruppi, assenza). */
  promos: HomePromo[];
  /** REG-981: dove sta il fascicolo (protagonista, card sotto, righe). */
  dossier: DossierSlot | null;
};

// ── Formati ──────────────────────────────────────────────────────────────────

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const hm = (iso: string) => {
  const d = new Date(iso);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};
/** «9:00 – 10:00» (senza zero davanti, come la tab Guide). */
export const timeRange = (a: { startsAt: string; endsAt?: string | null }) =>
  `${hm(a.startsAt)}${a.endsAt ? ` – ${hm(a.endsAt)}` : ''}`;
/** «Martedì 16 dicembre». */
export const longDay = (iso: string) =>
  cap(new Date(iso).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }));
/** «Martedì 16». */
export const shortDay = (iso: string) => {
  const d = new Date(iso);
  return `${cap(d.toLocaleDateString('it-IT', { weekday: 'long' }))} ${d.getDate()}`;
};
const monShort = (d: Date) => d.toLocaleDateString('it-IT', { month: 'short' }).replace('.', '');

/** Giorni di calendario da oggi (0 = oggi, negativo = passato). */
export const daysFrom = (now: number, iso: string) => {
  const a = new Date(now);
  a.setHours(0, 0, 0, 0);
  const b = new Date(iso);
  b.setHours(0, 0, 0, 0);
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
};
/** «oggi», «domani», «tra 3 giorni», «in corso». */
export const whenWord = (now: number, lesson: { startsAt: string; endsAt?: string | null }) => {
  const start = new Date(lesson.startsAt).getTime();
  const end = lesson.endsAt ? new Date(lesson.endsAt).getTime() : start + 3_600_000;
  if (start <= now && now < end) return 'in corso';
  const d = daysFrom(now, lesson.startsAt);
  return d <= 0 ? 'oggi' : d === 1 ? 'domani' : `tra ${d} giorni`;
};
const firstWordOf = (name: string | null | undefined) => name?.trim().split(/\s+/)[0] || null;

// ── La scala ─────────────────────────────────────────────────────────────────

export function homeModel(i: HomeInput): HomeModel {
  const next = i.upcoming[0] ?? null;
  const paused = i.hold === 'blocked';
  const creditsOut = !i.hold && i.policyMode === 'open' ? i.creditsOut : null;
  const offer = !i.hold ? i.offers[0] ?? null : null;
  const canBookNow = i.canBookFreely && i.policyMode === 'open' && !paused && !creditsOut;

  const examDays = i.exam ? daysFrom(i.now, i.exam.startsAt) : null;
  const exam = i.exam && examDays != null && examDays >= 0 ? i.exam : null;

  const pausedLine = i.unpaid ? `${i.unpaid.big} ${i.unpaid.label}` : 'Sospese dalla segreteria';
  const call = i.callName ? { label: `Chiama ${i.callName}`, action: { kind: 'call' } as HomeAction } : null;

  // ── Livello 1 ──
  // REG-981: un appuntamento vicino resta protagonista; senza, «Rifai X» passa davanti alla guida lontana.
  const nextDays = next ? daysFrom(i.now, next.startsAt) : null;
  const urgent = (exam != null && examDays != null && examDays <= 7) || (nextDays != null && nextDays <= 1);
  const slot = dossierSlot(i.dossier, urgent);
  let primary: PrimaryCard;
  if (slot?.hero === 'redo' && i.dossier?.redo) {
    primary = { kind: 'redo', ...i.dossier.redo };
  } else if (exam && examDays != null) {
    const start = new Date(exam.startsAt);
    const span = Math.max(1, start.getTime() - i.now);
    const marks = i.upcoming
      .map((l) => new Date(l.startsAt).getTime())
      .filter((t) => t >= i.now && t < start.getTime())
      .map((t) => (t - i.now) / span);
    primary = {
      kind: 'exam',
      big: examDays === 0 ? 'Oggi' : String(examDays),
      title: examDays === 0 ? "Oggi è il giorno dell'esame" : examDays === 1 ? "Domani c'è l'esame" : `${examDays} giorni all'esame`,
      when: [`${start.getDate()} ${monShort(start)}`, exam.timeTbd ? 'orario da definire' : hm(exam.startsAt)].join(' · '),
      place: exam.place,
      startsAt: exam.startsAt,
      timeTbd: exam.timeTbd,
      marks,
    };
  } else if (next) {
    const group = !!next.groupLessonId;
    primary = {
      kind: 'next',
      lesson: next,
      meta: `${group ? 'Guida di gruppo' : 'Prossima guida'} · ${whenWord(i.now, next)}`,
      swapAsked: i.swapAsked.has(next.id),
    };
  } else if (paused) {
    primary = i.unpaid
      ? {
          kind: 'stop',
          art: 'salvadanaio',
          title: 'Prenotazioni in pausa',
          line: `Hai ${i.unpaid.big} ${i.unpaid.label}. Quando saldi in segreteria si riaprono da sole.`,
          action: call,
        }
      : { kind: 'stop', art: 'lucchetto', title: 'Prenotazioni sospese', line: 'Per riaprirle parla con la segreteria.', action: call };
  } else if (creditsOut) {
    primary = {
      kind: 'stop',
      art: 'salvadanaio',
      title: creditsOut.title,
      line: 'Ricarica in segreteria e torni a prenotare.',
      action: { label: 'Vedi i crediti', action: { kind: 'credits' } },
    };
  } else if (offer) {
    primary = { kind: 'offer', offer };
  } else if (canBookNow) {
    // Limite settimanale e priorità esami non chiudono la prenotazione: una riga al posto di «Tocca…» (max due righe).
    const lead = i.weeklyFull
      ? 'Settimana al completo: prenoti dalla prossima.'
      : i.examDaysReserved
        ? "Alcuni giorni sono riservati a chi ha l'esame a breve."
        : 'Tocca «Prenota una guida» qui sopra.';
    primary = {
      kind: 'book',
      line: lead,
      credits: i.creditsLeft ? `Hai ${i.creditsLeft}.` : null,
    };
  } else if (i.hold === 'awaiting') {
    primary = { kind: 'stop', art: 'timbroGrigio', title: 'Il tuo percorso sta per partire', line: "L'autoscuola lo attiva e poi prenoti da qui.", action: null };
  } else if (i.hold === 'theory') {
    primary = { kind: 'stop', art: 'esame', title: 'Prima la teoria', line: "Le guide si aprono dopo l'esame di teoria.", action: null };
  } else if (i.hold === 'license_missing') {
    primary = { kind: 'stop', art: 'tessera', title: 'Manca la tua patente', line: 'Sceglila con la segreteria e poi prenoti da qui.', action: null };
  } else {
    primary = { kind: 'none' };
  }

  // ── Ingresso principale: la capsula ──
  // Prenotare se si può davvero (mai proporre ciò che il server rifiuterebbe);
  // altrimenti le proprie guide.
  const closedApp = i.policyMode === 'closed' || i.policyMode === 'exceptions';
  const entry: HomeModel['entry'] = closedApp
    ? null
    : { label: 'Prenota una guida', action: { kind: 'book' }, off: !canBookNow };

  // ── Carosello «Prossime guide» ──
  // La prossima sta già nella protagonista? Si parte dalla seconda.
  const nextInCard = primary.kind === 'next';
  const later = i.upcoming.slice(nextInCard ? 1 : 0, (nextInCard ? 1 : 0) + 8);

  // ── Livello 2: i suggerimenti ──
  const promos: HomePromo[] = [];
  const primaryIsOffer = primary.kind === 'offer';
  if (primary.kind === 'exam' || primary.kind === 'next' || primary.kind === 'redo') {
    if (paused) promos.push({ key: 'paused', art: i.unpaid ? 'salvadanaio' : 'lucchetto', title: `Prenotazioni in pausa: ${pausedLine.charAt(0).toLowerCase()}${pausedLine.slice(1)}`, cta: null, action: null });
    else if (creditsOut) promos.push({ key: 'credits', art: 'salvadanaio', title: `${creditsOut.title}: ricarica in segreteria e prenoti`, cta: 'Dettagli', action: { kind: 'credits' } });
    // Niente card «Hai ancora N guide di credito: fissa la prossima guida» (Tiziano 17/12/2026: card fluttuante
    // senza senso, «Prenota una guida» in cima basta).
  }
  if (!i.hold) {
    for (const o of i.offers.slice(primaryIsOffer ? 1 : 0)) {
      promos.push({
        key: `offer-${o.id}`,
        art: 'biglietto',
        title: `Si è liberato un posto ${shortDay(o.slot.startsAt).toLowerCase()} alle ${hm(o.slot.startsAt)}`,
        cta: 'Prendilo',
        action: { kind: 'offer', id: o.id },
      });
    }
    // Guide di gruppo (piano 016 fase 2): stessa frase nei due modi, concreta sulla prima guida e coi POSTI
    // contati sui posti (prima «1 posto libero per te» contava le guide).
    const groupPromo = i.groups.canTake && (i.policyMode === 'exceptions' || i.policyMode === 'open') ? groupPromoTitle(i.groups) : null;
    if (groupPromo && i.policyMode === 'exceptions' && i.groups.first) {
      promos.push({ key: 'group', art: 'persone', title: groupPromo, cta: 'Vedi', action: { kind: 'groups' } });
    }
    if (i.lastMinute && i.lastMinute.count > 0) {
      const first = i.lastMinute.first;
      const isToday = first ? daysFrom(i.now, first) === 0 : false;
      promos.push({
        key: 'last-minute',
        art: 'orologio',
        title: `Prossime ${i.lastMinute.hours} ore: ${i.lastMinute.count} ${i.lastMinute.count === 1 ? 'orario libero' : 'orari liberi'}${
          first ? `, il primo ${isToday ? 'oggi' : new Date(first).toLocaleDateString('it-IT', { weekday: 'long' })} alle ${hm(first)}` : ''
        }`,
        cta: 'Vedi orari',
        action: { kind: 'lastMinute' },
      });
    }
    if (groupPromo && i.policyMode === 'open') {
      promos.push({ key: 'groups', art: 'persone', title: groupPromo, cta: 'Vedi', action: { kind: 'groups' } });
    }
  }
  if (i.absence) {
    promos.push(
      i.absence.declared
        ? { key: 'absence', art: 'agenda', title: `Assenza segnalata: l'abbiamo detto a ${i.absence.instructor}`, cta: null, action: null }
        : { key: 'absence', art: 'agenda', title: `Sarai assente questa settimana? Avvisa ${i.absence.instructor}`, cta: 'Avvisa', action: i.absence.busy ? null : { kind: 'absence' } },
    );
  }
  return {
    entry,
    primary,
    later: {
      lessons: later,
      total: i.upcoming.length,
      all: i.guideTab && i.upcoming.length > 0,
      // Il giorno nel tondo lime solo se la prossima non è già la protagonista.
      nextId: nextInCard ? null : next?.id ?? null,
    },
    recent: { lessons: i.done.slice(0, 8), total: i.done.length },
    promos,
    dossier: slot,
  };
}

/**
 * La frase della card «Guide di gruppo» in Home: la prima guida col giorno e i suoi posti, poi quante altre.
 * Senza elenco (prenotazione aperta, numero non ancora arrivato) la frase generica; a «solo eccezioni»
 * senza guide niente card (null).
 */
export function groupPromoTitle(g: HomeInput['groups']): string | null {
  const f = g.first;
  if (!f) {
    if (g.count == null) return 'Guide di gruppo: guida in compagnia di altri allievi';
    if (g.count === 0) return 'Guide di gruppo: nessun posto libero al momento';
    return g.count === 1 ? 'Guide di gruppo: 1 guida con posti liberi' : `Guide di gruppo: ${g.count} guide con posti liberi`;
  }
  const others = Math.max((g.count ?? 1) - 1, 0);
  const seats = f.openSeats === 1 ? 'ultimo posto libero' : `${f.openSeats} posti liberi`;
  const more = others === 0 ? '' : others === 1 ? ", e un'altra guida" : `, e altre ${others} guide`;
  return `${f.kind === 'moto' ? 'Guida di gruppo moto' : 'Guida di gruppo'} ${shortDay(f.startsAt).toLowerCase()} alle ${hm(f.startsAt)}: ${seats}${more}`;
}

export function lessonWho(lesson: HomeLesson, swapAsked: boolean): string {
  if (swapAsked) return 'In attesa di un compagno';
  const who = firstWordOf(lesson.instructor?.name);
  if (lesson.groupLessonId) {
    return [who ? `Con ${who}` : null, lesson.vehicle?.name].filter(Boolean).join(' · ') || 'Guida di gruppo';
  }
  return [lesson.instructor?.name ?? 'Istruttore da assegnare', lesson.vehicle?.name].filter(Boolean).join(' · ');
}
