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

test('P1 fascicolo: protagonista, la capsula porta alle guide, le guide tutte nel carosello', () => {
  const r = m({ dossier: { mode: 'progress', done: 1, total: 7, waiting: null }, upcoming: L.slice(0, 2) });
  assert.equal(r.primary.kind, 'dossier');
  assert.equal(r.entry.action.kind, 'allLessons');
  assert.deepEqual(r.later.lessons.map((l) => l.id), ['a', 'b']);
  assert.equal(r.later.nextId, 'a');
});

test("P1 vince anche sull'esame", () => {
  assert.equal(m({ dossier: { mode: 'fix', fixes: [] }, exam: EXAM }).primary.kind, 'dossier');
});

test('P2 esame: la prossima guida apre il carosello col giorno lime, la capsula prenota', () => {
  const r = m({ exam: EXAM, upcoming: L });
  assert.equal(r.primary.kind, 'exam');
  if (r.primary.kind === 'exam') {
    assert.equal(r.primary.big, '12');
    assert.equal(r.primary.marks.length, 5);
  }
  assert.deepEqual(r.later.lessons.map((l) => l.id), ['a', 'b', 'c', 'd', 'e']);
  assert.equal(r.later.nextId, 'a');
  assert.deepEqual(r.entry, { label: 'Prenota una guida', action: { kind: 'book' } });
});

test('P2 esame + pausa: suggerimento della pausa, capsula alle guide', () => {
  const r = m({ exam: EXAM, upcoming: L.slice(0, 1), hold: 'blocked', unpaid: { big: '3', label: 'guide da pagare' } });
  assert.deepEqual(r.promos.map((p) => p.key), ['paused']);
  assert.match(r.promos[0].title, /3 guide da pagare/);
  assert.equal(r.entry.action.kind, 'allLessons');
});

test('esame passato: non è protagonista', () => {
  assert.equal(m({ exam: { ...EXAM, startsAt: at(-1, 9) }, upcoming: L }).primary.kind, 'next');
});

test('P3 prossima guida: carosello dalla seconda, niente lime (la prossima è nella card)', () => {
  const r = m({ upcoming: L });
  assert.equal(r.primary.kind, 'next');
  assert.deepEqual(r.later.lessons.map((l) => l.id), ['b', 'c', 'd', 'e']);
  assert.equal(r.later.nextId, null);
  assert.equal(r.entry.action.kind, 'book');
  assert.deepEqual(r.promos, []);
  const c = m({ upcoming: L, creditsLeft: '3 guide di credito' });
  assert.deepEqual(c.promos.map((p) => [p.key, p.cta]), [['book-more', 'Prenota']]);
});

test('P3 + crediti / posti: i suggerimenti', () => {
  const c = m({ upcoming: L, creditsOut: { title: 'Crediti finiti' } });
  assert.deepEqual(c.promos.map((p) => p.key), ['credits']);
  assert.equal(c.entry.action.kind, 'allLessons');
  const o = m({ upcoming: L, offers: [offer('x'), offer('y')] });
  assert.deepEqual(o.promos.map((p) => p.key), ['offer-x', 'offer-y']);
  assert.equal(o.promos[0].cta, 'Prendilo');
});

test('P4 pausa senza guide: protagonista con la spiegazione sotto, niente posti', () => {
  const r = m({ hold: 'blocked', offers: [offer('x')] });
  assert.equal(r.primary.kind, 'paused');
  assert.ok(r.primaryNote);
  assert.equal(r.promos.length, 0);
  assert.equal(r.entry.action.kind, 'allLessons');
});

test('P5 crediti finiti', () => {
  const r = m({ creditsOut: { title: 'Crediti finiti' } });
  assert.equal(r.primary.kind, 'credits');
  assert.equal(r.entry.action.kind, 'allLessons');
});

test('P6 posto liberato: protagonista, gli altri posti fra i suggerimenti, la capsula prenota', () => {
  const r = m({ offers: [offer('x'), offer('y')] });
  assert.equal(r.primary.kind, 'offer');
  assert.deepEqual(r.promos.map((p) => p.key), ['offer-y']);
  assert.equal(r.entry.action.kind, 'book');
});

test('P7 prenota', () => {
  const r = m({ creditsLeft: '3 guide di credito' });
  assert.equal(r.primary.kind, 'book');
  if (r.primary.kind === 'book') assert.equal(r.primary.line, 'Hai 3 guide di credito.');
});

test('P8 chiusa: vuoto con «Chiama»; eccezioni: «Quando puoi prenotare tu»', () => {
  const closed = m({ policyMode: 'closed', canBookFreely: false, callName: 'Marco' });
  assert.equal(closed.primary.kind, 'empty');
  if (closed.primary.kind === 'empty') assert.equal(closed.primary.call, 'Marco');
  assert.equal(closed.entry.action.kind, 'allLessons');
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

test('P8 eccezioni con posti: suggerimenti gruppo e ultimo minuto con la nota, niente casi', () => {
  const r = m({
    policyMode: 'exceptions',
    canBookFreely: false,
    groups: { canTake: true, first: { startsAt: at(2, 18), endsAt: at(2, 19), openSeats: 1 }, count: 2 },
    lastMinute: { hours: 24, count: 2, first: at(0, 17) },
    bookingCases: [{ key: 'slotFill', icon: 'biglietto', title: 't', detail: 'd' }],
  });
  assert.deepEqual(r.promos.map((p) => p.key), ['group', 'last-minute']);
  assert.match(r.promos[0].title, /1 posto rimasto \(e altre 1\)/);
  assert.equal(r.sections.length, 0);
  assert.ok(r.promoNote);
});

test('sospensione (teoria): vuoto, capsula alle guide, nota in fondo', () => {
  const r = m({ hold: 'theory', holdNote: 'Prima la teoria.', canBookFreely: false });
  assert.equal(r.primary.kind, 'empty');
  assert.equal(r.holdNote, 'Prima la teoria.');
  assert.equal(r.entry.action.kind, 'allLessons');
});

test('gruppi (prenotazione aperta) e assenza: suggerimenti; assenza segnalata senza bottone', () => {
  const r = m({
    upcoming: L,
    groups: { canTake: true, first: null, count: 2 },
    absence: { instructor: 'Marco', declared: true, busy: false },
  });
  assert.deepEqual(r.promos.map((p) => p.key), ['groups', 'absence']);
  assert.equal(r.promos[0].title, 'Guide di gruppo: 2 posti liberi per te');
  assert.equal(r.promos[1].cta, null);
});
