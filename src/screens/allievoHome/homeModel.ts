/**
 * Home allievo in pratica — LA SCALA (piano 004, fase 4; mappa degli stati
 * nella sezione «Mappa degli stati della Home allievo» del piano).
 *
 * Funzione pura: dai dati già pronti (query, policy, offerte…) decide cosa va
 * in pagina, senza React né rete. La schermata (`AllievoHomeScreen`) raccoglie
 * i dati e passa le azioni; la vista (`PracticeHome`) disegna il modello.
 * Così ogni variante si prova con dati finti (rotta locale `app/dev/home.tsx`).
 *
 * Gerarchia a tre livelli (design system §0.1 punto 6):
 * 1. UNA card protagonista, la prima che vale:
 *    fascicolo > esame > prossima guida > pausa > crediti > posto liberato > prenota > vuoto;
 * 2. al massimo UNA card piccola (sotto l'esame la prossima guida; sotto la
 *    prossima guida pausa, crediti o posto liberato);
 * 3. il resto a righe.
 * Un solo nero per schermata: «Prenota» è un bottone nero a sé solo se la
 * protagonista non ha già la sua CTA nera (fascicolo, posto liberato, prenota);
 * altrimenti scende a riga.
 */
import type { AutoscuolaAppointmentWithRelations, AutoscuolaWaitlistOfferWithSlot } from '../../types/regloApi';
import type { DossierFix } from '../../fascicolo/redo';

export type HomeLesson = AutoscuolaAppointmentWithRelations;
export type HomeOffer = AutoscuolaWaitlistOfferWithSlot;

/** Icone 3D della home (la vista le traduce in immagini). */
export type HomeIcon = 'biglietto' | 'persone' | 'orologio' | 'agenda' | 'campanella' | 'volante';

export type HomeAction =
  | { kind: 'lesson'; lesson: HomeLesson }
  | { kind: 'exam' }
  | { kind: 'dossier' }
  | { kind: 'dossierFix' }
  | { kind: 'book' }
  | { kind: 'offer'; id: string }
  | { kind: 'credits' }
  | { kind: 'groups' }
  | { kind: 'lastMinute' }
  | { kind: 'absence' }
  | { kind: 'call' }
  | { kind: 'allLessons' };

export type HomeDossier =
  | { mode: 'progress'; done: number; total: number; waiting: string | null }
  | { mode: 'fix'; fixes: DossierFix[] };

export type HomeInput = {
  now: number;
  dossier: HomeDossier | null;
  /** Il prossimo esame non annullato. */
  exam: { startsAt: string; place: string | null; timeTbd: boolean } | null;
  /** Guide in corso e future (singole e di gruppo), in ordine. */
  upcoming: HomeLesson[];
  /** Guide con una richiesta di sostituzione aperta. */
  swapAsked: ReadonlySet<string>;
  policyMode: 'open' | 'exceptions' | 'closed' | null;
  /** `blocked` = pausa (debito o segreteria); gli altri = sospensione con la nota in fondo. */
  hold: string | null;
  /** Testo della sospensione (hold diverso da `blocked`). */
  holdNote: string | null;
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
  /** «Quando puoi prenotare tu» (solo eccezioni). */
  bookingCases: { key: string; icon: HomeIcon; title: string; detail: string }[];
  absence: { instructor: string; declared: boolean; busy: boolean } | null;
  /** Nome dell'istruttore da chiamare (legato, con telefono). */
  callName: string | null;
  /** Frase della settimana (`weekMood`), se c'è. */
  weekPhrase: string | null;
  /** «Tutte · N» porta alla tab Guide (c'è solo in pratica). */
  guideTab: boolean;
};

export type PrimaryCard =
  | { kind: 'dossier'; dossier: HomeDossier }
  | {
      kind: 'exam';
      /** «12» / «Oggi». */
      big: string;
      title: string;
      when: string;
      place: string | null;
      /** Guide fissate prima dell'esame, 0–1 sulla linea Oggi→Esame. */
      marks: number[];
    }
  | { kind: 'next'; lesson: HomeLesson; meta: string; swapAsked: boolean }
  | { kind: 'paused'; big: string | null; label: string; text: string }
  | { kind: 'credits'; title: string; line: string }
  | { kind: 'offer'; offer: HomeOffer }
  | { kind: 'book'; line: string }
  | { kind: 'empty'; title: string; text: string; call: string | null };

export type SmallCard =
  | {
      kind: 'next';
      lesson: HomeLesson;
      title: string;
      line: string;
      /** Sotto l'esame la cosa dopo ancora (pausa, crediti) entra come riga in fondo alla stessa card. */
      footer: { title: string; value: string; action: HomeAction | null } | null;
    }
  | { kind: 'paused'; title: string; line: string; lock: boolean }
  | { kind: 'credits'; title: string; line: string }
  | { kind: 'offer'; offer: HomeOffer; title: string };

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
  mood: string | null;
  primary: PrimaryCard;
  small: SmallCard | null;
  /** Bottone nero a sé sotto le card (solo se la protagonista non ha la sua CTA). */
  bookCta: { label: string; note: string | null } | null;
  /** «Prenota una guida» a riga, quando il nero è già della protagonista. */
  bookRow: { label: string; note: string | null } | null;
  later: { lessons: HomeLesson[]; total: number; all: boolean; nextId: string | null };
  sections: HomeSectionModel[];
  holdNote: string | null;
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
  const creditsLine = 'Ricarica in segreteria e prenoti.';

  // ── Livello 1 ──
  let primary: PrimaryCard;
  if (i.dossier) {
    primary = { kind: 'dossier', dossier: i.dossier };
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
    primary = {
      kind: 'paused',
      big: i.unpaid?.big ?? null,
      label: i.unpaid?.label ?? 'Sospese dalla segreteria',
      text: i.unpaid
        ? 'Finché non saldi non puoi prenotare né prendere posti liberi. Quando paghi in segreteria si riaprono da sole.'
        : 'Non puoi prenotare né prendere posti liberi. Per riaprirle parla con la segreteria.',
    };
  } else if (creditsOut) {
    primary = { kind: 'credits', title: creditsOut.title, line: creditsLine };
  } else if (offer) {
    primary = { kind: 'offer', offer };
  } else if (canBookNow) {
    primary = {
      kind: 'book',
      line: i.creditsLeft ? `Hai ${i.creditsLeft}.` : 'Scegli giorno e ora: ci pensi tu.',
    };
  } else {
    const closed = i.policyMode === 'closed' || !!i.hold;
    primary = {
      kind: 'empty',
      title: 'Nessuna guida in programma',
      text: closed
        ? "Le guide non si prenotano dall'app. Quando l'autoscuola ne fissa una ti arriva una notifica e la trovi qui."
        : i.policyMode === 'exceptions'
          ? "Quando l'autoscuola ne fissa una, o prendi un posto libero, la trovi qui."
          : 'Quando ne fissi una la trovi qui.',
      call: closed ? i.callName : null,
    };
  }

  // ── Livello 2 ──
  let small: SmallCard | null = null;
  if (primary.kind === 'exam' && next) {
    small = {
      kind: 'next',
      lesson: next,
      // La data sta nella tessera a sinistra: il titolo dice cos'è e quando.
      title: `${next.groupLessonId ? 'Guida di gruppo' : 'Prossima guida'} · ${whenWord(i.now, next)}`,
      line: [timeRange(next), next.location?.name].filter(Boolean).join(' · '),
      footer: paused
        ? { title: 'Prenotazioni in pausa', value: pausedLine, action: null }
        : creditsOut
          ? { title: creditsOut.title, value: 'Ricarica in segreteria', action: { kind: 'credits' } }
          : null,
    };
  } else if (primary.kind === 'exam' || primary.kind === 'next') {
    if (paused) small = { kind: 'paused', title: 'Prenotazioni in pausa', line: pausedLine, lock: !i.unpaid };
    else if (creditsOut) small = { kind: 'credits', title: creditsOut.title, line: creditsLine };
    else if (offer) small = { kind: 'offer', offer, title: `${shortDay(offer.slot.startsAt)} · ${timeRange(offer.slot)}` };
  }

  // ── CTA «Prenota»: un solo nero ──
  const blackTaken = primary.kind === 'dossier' || primary.kind === 'offer' || primary.kind === 'book';
  let bookCta: HomeModel['bookCta'] = null;
  let bookRow: HomeModel['bookRow'] = null;
  if (canBookNow && primary.kind !== 'book' && primary.kind !== 'dossier') {
    const label = next ? "Prenota un'altra guida" : 'Prenota guida';
    if (blackTaken) bookRow = { label: 'Prenota una guida', note: i.creditsLeft ? `Hai ${i.creditsLeft}` : null };
    else bookCta = { label, note: i.creditsLeft ? `Hai ${i.creditsLeft}` : null };
  }

  // ── Livello 3: «Prossime guide» ──
  // Se la prossima è già in una card (protagonista o piccola) si parte dalla seconda.
  const nextInCard = primary.kind === 'next' || small?.kind === 'next';
  const later = i.upcoming.slice(nextInCard ? 1 : 0, (nextInCard ? 1 : 0) + 3);

  // ── Livello 3: posti liberi e altro ──
  const sections: HomeSectionModel[] = [];
  const offerShown = primary.kind === 'offer' || small?.kind === 'offer';
  if (!i.hold) {
    const free: HomeRowModel[] = [];
    for (const o of i.offers.slice(offerShown ? 1 : 0)) {
      free.push({
        key: `offer-${o.id}`,
        icon: 'biglietto',
        title: `${shortDay(o.slot.startsAt)} · ${timeRange(o.slot)}`,
        subtitle: 'Si è liberato un posto',
        action: { kind: 'offer', id: o.id },
      });
    }
    if (i.groups.canTake && i.policyMode === 'exceptions' && i.groups.first) {
      const g = i.groups.first;
      const more = (i.groups.count ?? 0) > 1 ? ` · altre ${(i.groups.count ?? 0) - 1}` : '';
      free.push({
        key: 'group',
        icon: 'persone',
        title: `${shortDay(g.startsAt)} · ${timeRange(g)}`,
        subtitle: `${g.kind === 'moto' ? 'Guida di gruppo moto' : 'Guida di gruppo'} · ${
          g.openSeats === 1 ? '1 posto rimasto' : `${g.openSeats} posti liberi`
        }${more}`,
        action: { kind: 'groups' },
      });
    }
    if (i.lastMinute && i.lastMinute.count > 0) {
      const first = i.lastMinute.first;
      const isToday = first ? daysFrom(i.now, first) === 0 : false;
      free.push({
        key: 'last-minute',
        icon: 'orologio',
        title: `Prossime ${i.lastMinute.hours} ore`,
        subtitle: first
          ? `${i.lastMinute.count} ${i.lastMinute.count === 1 ? 'orario' : 'orari'}, il primo ${
              isToday ? 'oggi' : new Date(first).toLocaleDateString('it-IT', { weekday: 'long' })
            } alle ${hm(first)}`
          : null,
        action: { kind: 'lastMinute' },
      });
    }
    if (free.length) {
      sections.push({
        key: 'free',
        title: offerShown ? 'Altri posti liberi' : 'Posti liberi',
        footer: i.policyMode === 'exceptions' ? 'Questi li prenoti tu. Tutte le altre guide le fissa la tua autoscuola.' : null,
        rows: free,
      });
    } else if (i.policyMode === 'exceptions' && !offer && i.bookingCases.length) {
      sections.push({
        key: 'cases',
        title: 'Quando puoi prenotare tu',
        footer: 'Ora nessun posto libero. Per tutte le altre guide chiedi in segreteria o al tuo istruttore.',
        rows: i.bookingCases.map((c) => ({ key: c.key, icon: c.icon, title: c.title, subtitle: c.detail, action: null })),
      });
    }
  }

  const more: HomeRowModel[] = [];
  if (i.groups.canTake && i.policyMode === 'open' && !i.hold) {
    const n = i.groups.count;
    more.push({
      key: 'groups',
      icon: 'persone',
      title: 'Guide di gruppo',
      subtitle:
        n == null
          ? 'Guide in compagnia di altri allievi'
          : n > 0
            ? `${n} ${n === 1 ? 'posto libero' : 'posti liberi'} per te`
            : 'Nessun posto libero al momento',
      action: { kind: 'groups' },
    });
  }
  if (i.absence) {
    more.push({
      key: 'absence',
      icon: 'agenda',
      title: i.absence.declared ? 'Assenza segnalata' : 'Sarai assente questa settimana?',
      subtitle: i.absence.declared ? `L'abbiamo detto a ${i.absence.instructor}` : `Avvisa ${i.absence.instructor}`,
      action: i.absence.declared || i.absence.busy ? null : { kind: 'absence' },
    });
  }
  if (more.length) sections.push({ key: 'more', title: 'Altro', footer: null, rows: more });

  // ── Testata: UNA riga d'umore ──
  let mood: string | null;
  if (primary.kind === 'dossier') mood = null;
  else if (exam) mood = "Manca poco all'esame.";
  else if (paused) mood = 'Le guide che hai già fissato restano valide.';
  else if (creditsOut) mood = i.upcoming.length ? 'Le guide già fissate restano.' : 'Prima una ricarica, poi si guida.';
  else if (offer) mood = 'Si è liberato un posto: prendilo prima degli altri.';
  else if (i.policyMode === 'exceptions') mood = 'Le guide le fissa la tua autoscuola.';
  else if (i.policyMode === 'closed') mood = 'La tua autoscuola organizza le guide per te.';
  else if (i.weekPhrase) mood = i.weekPhrase;
  else if (i.upcoming.length) mood = 'La prossima guida ti aspetta.';
  else mood = 'Prenota la tua prossima guida quando vuoi.';

  return {
    mood,
    primary,
    small,
    bookCta,
    bookRow,
    later: {
      lessons: later,
      total: i.upcoming.length,
      all: i.guideTab && i.upcoming.length > later.length,
      // Il giorno nel tondo lime solo se la prossima non è già in una card.
      nextId: nextInCard ? null : next?.id ?? null,
    },
    sections,
    holdNote: i.hold && i.hold !== 'blocked' ? i.holdNote : null,
  };
}

/** Riga sotto la card della guida: chi e con cosa («Chiara · Toyota Yaris»). */
export function lessonWho(lesson: HomeLesson, swapAsked: boolean): string {
  if (swapAsked) return 'Sostituzione richiesta';
  const who = firstWordOf(lesson.instructor?.name);
  if (lesson.groupLessonId) {
    return [who ? `Con ${who}` : null, lesson.vehicle?.name].filter(Boolean).join(' · ') || 'Guida di gruppo';
  }
  return [lesson.instructor?.name ?? 'Istruttore da assegnare', lesson.vehicle?.name].filter(Boolean).join(' · ');
}
