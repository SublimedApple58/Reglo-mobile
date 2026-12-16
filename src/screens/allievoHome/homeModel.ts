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
  /** `credits`: la riga «Hai 3 guide di credito.» del momento della Home vuota (null senza crediti contati). */
  | { kind: 'book'; line: string; credits: string | null }
  | { kind: 'empty'; title: string; text: string; call: string | null };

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
  /** La capsula in alto (l'«Inizia la ricerca» di Airbnb): l'ingresso principale. */
  entry: { label: string; action: HomeAction };
  primary: PrimaryCard;
  /** Frase sotto la protagonista quando serve spiegare (pausa, vuoto). */
  primaryNote: string | null;
  /** Le guide in programma nel carosello (la prossima ha il giorno lime se non è già la protagonista). */
  later: { lessons: HomeLesson[]; total: number; all: boolean; nextId: string | null };
  /** «Le tue ultime guide»: i «Visualizzati di recente» di Esplora, col percorso vero. */
  recent: { lessons: HomeLesson[]; total: number };
  /** Livello 2: carosello di suggerimenti (posti, crediti, pausa, gruppi, assenza). */
  promos: HomePromo[];
  promoNote: string | null;
  /** Livello 3: righe solo informative («Quando puoi prenotare tu»). */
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
  if (exam && examDays != null) {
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
      credits: i.creditsLeft ? `Hai ${i.creditsLeft}.` : null,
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

  // ── Ingresso principale: la capsula ──
  // Prenotare se si può davvero (mai proporre ciò che il server rifiuterebbe);
  // altrimenti le proprie guide.
  const entry: HomeModel['entry'] =
    canBookNow
      ? { label: 'Prenota una guida', action: { kind: 'book' } }
      : { label: 'Le tue guide', action: { kind: 'allLessons' } };

  // ── Carosello «Prossime guide» ──
  // La prossima sta già nella protagonista? Si parte dalla seconda.
  const nextInCard = primary.kind === 'next';
  const later = i.upcoming.slice(nextInCard ? 1 : 0, (nextInCard ? 1 : 0) + 8);

  // ── Livello 2: i suggerimenti ──
  const promos: HomePromo[] = [];
  const primaryIsOffer = primary.kind === 'offer';
  if (primary.kind === 'exam' || primary.kind === 'next') {
    if (paused) promos.push({ key: 'paused', art: i.unpaid ? 'salvadanaio' : 'lucchetto', title: `Prenotazioni in pausa: ${pausedLine.charAt(0).toLowerCase()}${pausedLine.slice(1)}`, cta: null, action: null });
    else if (creditsOut) promos.push({ key: 'credits', art: 'salvadanaio', title: `${creditsOut.title}: ricarica in segreteria e prenoti`, cta: 'Dettagli', action: { kind: 'credits' } });
    // Crediti ancora da usare: un suggerimento vero (non per riempire).
    else if (canBookNow && i.creditsLeft) promos.push({ key: 'book-more', art: 'volante', title: `Hai ancora ${i.creditsLeft}: fissa la prossima guida`, cta: 'Prenota', action: { kind: 'book' } });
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
    if (i.groups.canTake && i.policyMode === 'exceptions' && i.groups.first) {
      const g = i.groups.first;
      const more = (i.groups.count ?? 0) > 1 ? ` (e altre ${(i.groups.count ?? 0) - 1})` : '';
      promos.push({
        key: 'group',
        art: 'persone',
        title: `${g.kind === 'moto' ? 'Guida di gruppo moto' : 'Guida di gruppo'} ${shortDay(g.startsAt).toLowerCase()} alle ${hm(g.startsAt)}: ${
          g.openSeats === 1 ? '1 posto rimasto' : `${g.openSeats} posti liberi`
        }${more}`,
        cta: 'Vedi',
        action: { kind: 'groups' },
      });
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
    if (i.groups.canTake && i.policyMode === 'open') {
      const n = i.groups.count;
      promos.push({
        key: 'groups',
        art: 'persone',
        title:
          n == null
            ? 'Guide di gruppo: guida in compagnia di altri allievi'
            : n > 0
              ? `Guide di gruppo: ${n} ${n === 1 ? 'posto libero' : 'posti liberi'} per te`
              : 'Guide di gruppo: nessun posto libero al momento',
        cta: 'Vedi',
        action: { kind: 'groups' },
      });
    }
  }
  if (i.absence) {
    promos.push(
      i.absence.declared
        ? { key: 'absence', art: 'agenda', title: `Assenza segnalata: l'abbiamo detto a ${i.absence.instructor}`, cta: null, action: null }
        : { key: 'absence', art: 'agenda', title: `Sarai assente questa settimana? Avvisa ${i.absence.instructor}`, cta: 'Avvisa', action: i.absence.busy ? null : { kind: 'absence' } },
    );
  }
  const offersShown = promos.some((p) => p.key.startsWith('offer-') || p.key === 'group' || p.key === 'last-minute');

  // ── Livello 3: righe solo informative ──
  const sections: HomeSectionModel[] = [];
  if (!i.hold && i.policyMode === 'exceptions' && !offer && !offersShown && i.bookingCases.length) {
    sections.push({
      key: 'cases',
      title: 'Quando puoi prenotare tu',
      footer: 'Ora nessun posto libero. Per tutte le altre guide chiedi in segreteria o al tuo istruttore.',
      rows: i.bookingCases.map((c) => ({ key: c.key, icon: c.icon, title: c.title, subtitle: c.detail, action: null })),
    });
  }

  const primaryNote =
    primary.kind === 'paused' ? primary.text : primary.kind === 'empty' ? primary.text : null;

  return {
    entry,
    primary,
    primaryNote,
    later: {
      lessons: later,
      total: i.upcoming.length,
      all: i.guideTab && i.upcoming.length > 0,
      // Il giorno nel tondo lime solo se la prossima non è già la protagonista.
      nextId: nextInCard ? null : next?.id ?? null,
    },
    recent: { lessons: i.done.slice(0, 8), total: i.done.length },
    promos,
    promoNote: offersShown && i.policyMode === 'exceptions' ? 'Questi li prenoti tu. Tutte le altre guide le fissa la tua autoscuola.' : null,
    sections,
    holdNote: i.hold && i.hold !== 'blocked' ? i.holdNote : null,
  };
}

export function lessonWho(lesson: HomeLesson, swapAsked: boolean): string {
  if (swapAsked) return 'In attesa di un compagno';
  const who = firstWordOf(lesson.instructor?.name);
  if (lesson.groupLessonId) {
    return [who ? `Con ${who}` : null, lesson.vehicle?.name].filter(Boolean).join(' · ') || 'Guida di gruppo';
  }
  return [lesson.instructor?.name ?? 'Istruttore da assegnare', lesson.vehicle?.name].filter(Boolean).join(' · ');
}
