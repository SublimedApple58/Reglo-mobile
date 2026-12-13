/**
 * La scala della Home allievo (piano 004, fase 4): per ogni stato della mappa
 * P1–P8 la protagonista, la card piccola, l'unico nero e le righe.
 * `npm run test:home`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { homeModel, type HomeInput, type HomeLesson, type HomeOffer } from '../../src/screens/allievoHome/homeModel';

const NOW = new Date('2026-12-14T10:00:00').getTime();
const at = (days: number, h: number) => {
  const d = new Date(NOW);
  d.setDate(d.getDate() + days);
  d.setHours(h, 0, 0, 0);
  return d.toISOString();
};
const lesson = (id: string, days: number, extra: Record<string, unknown> = {}) =>
  ({ id, startsAt: at(days, 10), endsAt: at(days, 11), status: 'scheduled', type: 'guida', instructor: { name: 'Chiara Bianchi' }, ...extra }) as unknown as HomeLesson;
const offer = (id: string) =>
  ({ id, sentAt: new Date(NOW).toISOString(), expiresAt: new Date(NOW + 600_000).toISOString(), slot: { startsAt: at(1, 9), endsAt: at(1, 10) } }) as unknown as HomeOffer;
const L = [lesson('a', 2), lesson('b', 4), lesson('c', 6), lesson('d', 8), lesson('e', 9)];

const BASE: HomeInput = {
  now: NOW,
  dossier: null,
  exam: null,
  upcoming: [],
  swapAsked: new Set(),
  policyMode: 'open',
  hold: null,
  holdNote: null,
  canBookFreely: true,
  creditsOut: null,
  creditsLeft: null,
  unpaid: null,
  offers: [],
  groups: { canTake: false, first: null, count: null },
  lastMinute: null,
  bookingCases: [],
  absence: null,
  callName: null,
  weekPhrase: null,
  guideTab: true,
};
const m = (over: Partial<HomeInput>) => homeModel({ ...BASE, ...over });
const EXAM = { startsAt: at(12, 9), place: 'Motorizzazione', timeTbd: false };

test('P1 fascicolo: protagonista, nessun «Prenota» nero né a riga, le guide restano tutte a righe', () => {
  const r = m({ dossier: { mode: 'progress', done: 1, total: 7, waiting: null }, upcoming: L.slice(0, 2) });
  assert.equal(r.primary.kind, 'dossier');
  assert.equal(r.small, null);
  assert.equal(r.bookCta, null);
  assert.equal(r.mood, null);
  assert.deepEqual(r.later.lessons.map((l) => l.id), ['a', 'b']);
  assert.equal(r.later.nextId, 'a');
});

test('P1 vince anche sull\'esame', () => {
  assert.equal(m({ dossier: { mode: 'fix', fixes: [] }, exam: EXAM }).primary.kind, 'dossier');
});

test('P2 esame + guida: card piccola = prossima guida, «Prenota» nero, righe dalla seconda', () => {
  const r = m({ exam: EXAM, upcoming: L });
  assert.equal(r.primary.kind, 'exam');
  if (r.primary.kind === 'exam') {
    assert.equal(r.primary.big, '12');
    assert.equal(r.primary.marks.length, 5);
  }
  assert.equal(r.small?.kind, 'next');
  assert.equal(r.bookCta?.label, "Prenota un'altra guida");
  assert.deepEqual(r.later.lessons.map((l) => l.id), ['b', 'c', 'd']);
  assert.equal(r.later.nextId, null);
});

test('P2 esame + guida + pausa: la pausa entra nel piede della card piccola, niente «Prenota»', () => {
  const r = m({ exam: EXAM, upcoming: L.slice(0, 1), hold: 'blocked', unpaid: { big: '3', label: 'guide da pagare' } });
  assert.equal(r.small?.kind, 'next');
  if (r.small?.kind === 'next') assert.equal(r.small.footer?.value, '3 guide da pagare');
  assert.equal(r.bookCta, null);
});

test('esame passato: non è protagonista', () => {
  assert.equal(m({ exam: { ...EXAM, startsAt: at(-1, 9) }, upcoming: L }).primary.kind, 'next');
});

test('P3 prossima guida: «Prenota» nero sotto, righe dalla seconda (al massimo 3)', () => {
  const r = m({ upcoming: L, creditsLeft: '3 guide di credito' });
  assert.equal(r.primary.kind, 'next');
  assert.equal(r.small, null);
  assert.deepEqual(r.bookCta, { label: "Prenota un'altra guida", note: 'Hai 3 guide di credito' });
  assert.deepEqual(r.later.lessons.map((l) => l.id), ['b', 'c', 'd']);
  assert.equal(r.later.all, true);
});

test('P3 + pausa / crediti / posto liberato: la card piccola', () => {
  assert.equal(m({ upcoming: L, hold: 'blocked' }).small?.kind, 'paused');
  const c = m({ upcoming: L, creditsOut: { title: 'Crediti finiti' } });
  assert.equal(c.small?.kind, 'credits');
  assert.equal(c.bookCta, null);
  const o = m({ upcoming: L, offers: [offer('x'), offer('y')] });
  assert.equal(o.small?.kind, 'offer');
  assert.equal(o.bookCta?.label, "Prenota un'altra guida");
  assert.deepEqual(o.sections.find((s) => s.key === 'free')?.rows.map((r) => r.key), ['offer-y']);
});

test('P4 pausa senza guide: protagonista, niente prenotazione né posti', () => {
  const r = m({ hold: 'blocked', offers: [offer('x')] });
  assert.equal(r.primary.kind, 'paused');
  assert.equal(r.bookCta, null);
  assert.equal(r.bookRow, null);
  assert.equal(r.sections.length, 0);
});

test('P5 crediti finiti', () => {
  const r = m({ creditsOut: { title: 'Crediti finiti' } });
  assert.equal(r.primary.kind, 'credits');
  assert.equal(r.bookCta, null);
});

test('P6 posto liberato: il nero è «Prendilo», «Prenota» scende a riga', () => {
  const r = m({ offers: [offer('x')] });
  assert.equal(r.primary.kind, 'offer');
  assert.equal(r.bookCta, null);
  assert.equal(r.bookRow?.label, 'Prenota una guida');
});

test('P7 prenota: il nero è dentro la card, niente bottone a sé', () => {
  const r = m({});
  assert.equal(r.primary.kind, 'book');
  assert.equal(r.bookCta, null);
  assert.equal(r.bookRow, null);
});

test('P8 chiusa: vuoto con «Chiama»; eccezioni: «Quando puoi prenotare tu»', () => {
  const closed = m({ policyMode: 'closed', canBookFreely: false, callName: 'Marco' });
  assert.equal(closed.primary.kind, 'empty');
  if (closed.primary.kind === 'empty') assert.equal(closed.primary.call, 'Marco');
  const exc = m({
    policyMode: 'exceptions',
    canBookFreely: false,
    callName: 'Marco',
    bookingCases: [{ key: 'slotFill', icon: 'biglietto', title: 't', detail: 'd' }],
  });
  assert.equal(exc.primary.kind, 'empty');
  if (exc.primary.kind === 'empty') assert.equal(exc.primary.call, null);
  assert.equal(exc.sections[0]?.key, 'cases');
});

test('P8 eccezioni con posti: «Posti liberi» con gruppo e ultimo minuto, niente casi', () => {
  const r = m({
    policyMode: 'exceptions',
    canBookFreely: false,
    groups: { canTake: true, first: { startsAt: at(2, 18), endsAt: at(2, 19), openSeats: 1 }, count: 2 },
    lastMinute: { hours: 24, count: 2, first: at(0, 17) },
    bookingCases: [{ key: 'slotFill', icon: 'biglietto', title: 't', detail: 'd' }],
  });
  assert.deepEqual(r.sections.map((s) => s.key), ['free']);
  assert.deepEqual(r.sections[0].rows.map((x) => x.key), ['group', 'last-minute']);
  assert.match(r.sections[0].rows[0].subtitle ?? '', /1 posto rimasto · altre 1/);
});

test('sospensione (teoria): vuoto senza «Prenota», nota in fondo', () => {
  const r = m({ hold: 'theory', holdNote: 'Prima la teoria.', canBookFreely: false });
  assert.equal(r.primary.kind, 'empty');
  assert.equal(r.holdNote, 'Prima la teoria.');
  assert.equal(r.bookCta, null);
});

test('un solo nero in ogni stato', () => {
  const states: Partial<HomeInput>[] = [
    { dossier: { mode: 'progress', done: 1, total: 7, waiting: null }, upcoming: L },
    { exam: EXAM, upcoming: L },
    { upcoming: L },
    { upcoming: L, offers: [offer('x')] },
    { offers: [offer('x')] },
    {},
    { hold: 'blocked' },
  ];
  for (const st of states) {
    const r = m(st);
    const cardBlack = r.primary.kind === 'dossier' || r.primary.kind === 'offer' || r.primary.kind === 'book';
    assert.ok(!(cardBlack && r.bookCta), JSON.stringify(Object.keys(st)));
  }
});

test('«Altro»: guide di gruppo (prenotazione aperta) e assenza segnalata senza azione', () => {
  const r = m({
    upcoming: L,
    groups: { canTake: true, first: null, count: 2 },
    absence: { instructor: 'Marco', declared: true, busy: false },
  });
  const more = r.sections.find((s) => s.key === 'more');
  assert.deepEqual(more?.rows.map((x) => x.key), ['groups', 'absence']);
  assert.equal(more?.rows[1].action, null);
  assert.equal(more?.rows[0].subtitle, '2 posti liberi per te');
});
