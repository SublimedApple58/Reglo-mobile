/**
 * La scala della Home allievo (piano 004, fase 4): per ogni stato della mappa
 * P2–P8 la protagonista, la capsula, il carosello e i suggerimenti. Il fascicolo
 * (P1) non è nella scala: cancello o momento «Rifai» a tutta pagina.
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
  exam: null,
  upcoming: [],
  done: [],
  swapAsked: new Set(),
  policyMode: 'open',
  hold: null,
  canBookFreely: true,
  creditsOut: null,
  creditsLeft: null,
  unpaid: null,
  offers: [],
  groups: { canTake: false, first: null, count: null },
  lastMinute: null,
  weeklyFull: false,
  examDaysReserved: false,
  absence: null,
  callName: null,
  weekPhrase: null,
  guideTab: true,
};
const m = (over: Partial<HomeInput>) => homeModel({ ...BASE, ...over });
const EXAM = { startsAt: at(12, 9), place: 'Motorizzazione', timeTbd: false };

test('P2 esame: la prossima guida apre il carosello col giorno lime, la capsula prenota', () => {
  const r = m({ exam: EXAM, upcoming: L });
  assert.equal(r.primary.kind, 'exam');
  if (r.primary.kind === 'exam') {
    assert.equal(r.primary.big, '12');
    assert.equal(r.primary.marks.length, 5);
  }
  assert.deepEqual(r.later.lessons.map((l) => l.id), ['a', 'b', 'c', 'd', 'e']);
  assert.equal(r.later.nextId, 'a');
  assert.deepEqual(r.entry, { label: 'Prenota una guida', action: { kind: 'book' }, off: false });
});

test('P2 esame + pausa: suggerimento della pausa, capsula spenta', () => {
  const r = m({ exam: EXAM, upcoming: L.slice(0, 1), hold: 'blocked', unpaid: { big: '3', label: 'guide da pagare' } });
  assert.deepEqual(r.promos.map((p) => p.key), ['paused']);
  assert.match(r.promos[0].title, /3 guide da pagare/);
  assert.equal(r.entry?.off, true);
});

test('esame passato: non è protagonista', () => {
  assert.equal(m({ exam: { ...EXAM, startsAt: at(-1, 9) }, upcoming: L }).primary.kind, 'next');
});

test('P3 prossima guida: carosello dalla seconda, niente lime (la prossima è nella card)', () => {
  const r = m({ upcoming: L });
  assert.equal(r.primary.kind, 'next');
  assert.deepEqual(r.later.lessons.map((l) => l.id), ['b', 'c', 'd', 'e']);
  assert.equal(r.later.nextId, null);
  assert.equal(r.entry?.off, false);
  assert.deepEqual(r.promos, []);
  // Crediti ancora da usare: nessuna card (Tiziano 17/12/2026), basta «Prenota una guida» in cima.
  const c = m({ upcoming: L, creditsLeft: '3 guide di credito' });
  assert.deepEqual(c.promos, []);
});

test('P3 + crediti / posti: i suggerimenti', () => {
  const c = m({ upcoming: L, creditsOut: { title: 'Crediti finiti' } });
  assert.deepEqual(c.promos.map((p) => p.key), ['credits']);
  assert.equal(c.entry?.off, true);
  const o = m({ upcoming: L, offers: [offer('x'), offer('y')] });
  assert.deepEqual(o.promos.map((p) => p.key), ['offer-x', 'offer-y']);
  assert.equal(o.promos[0].cta, 'Prendilo');
});

test('P4 pausa per debito senza guide: momento col motivo e «Chiama», capsula spenta, niente posti', () => {
  const r = m({ hold: 'blocked', unpaid: { big: '3', label: 'guide da pagare' }, callName: 'Marco', offers: [offer('x')] });
  assert.equal(r.primary.kind, 'stop');
  if (r.primary.kind === 'stop') {
    assert.equal(r.primary.art, 'salvadanaio');
    assert.equal(r.primary.line, 'Hai 3 guide da pagare. Quando saldi in segreteria si riaprono da sole.');
    assert.deepEqual(r.primary.action, { label: 'Chiama Marco', action: { kind: 'call' } });
  }
  assert.equal(r.promos.length, 0);
  assert.deepEqual(r.entry, { label: 'Prenota una guida', action: { kind: 'book' }, off: true });
});

test('P4 sospese dalla segreteria: lucchetto; senza telefono dell\'istruttore niente azione', () => {
  const r = m({ hold: 'blocked' });
  assert.equal(r.primary.kind, 'stop');
  if (r.primary.kind === 'stop') {
    assert.equal(r.primary.art, 'lucchetto');
    assert.equal(r.primary.title, 'Prenotazioni sospese');
    assert.equal(r.primary.action, null);
  }
});

test('P5 crediti finiti: momento con «Vedi i crediti», capsula spenta', () => {
  const r = m({ creditsOut: { title: 'Crediti finiti' } });
  assert.equal(r.primary.kind, 'stop');
  if (r.primary.kind === 'stop') assert.deepEqual(r.primary.action, { label: 'Vedi i crediti', action: { kind: 'credits' } });
  assert.equal(r.entry?.off, true);
});

test('P6 posto liberato: protagonista, gli altri posti fra i suggerimenti, la capsula prenota', () => {
  const r = m({ offers: [offer('x'), offer('y')] });
  assert.equal(r.primary.kind, 'offer');
  assert.deepEqual(r.promos.map((p) => p.key), ['offer-y']);
  assert.equal(r.entry?.off, false);
});

test('P7 prenota: «Tocca…» e i crediti; limite settimanale e priorità esami cambiano solo la riga', () => {
  const r = m({ creditsLeft: '3 guide di credito' });
  assert.equal(r.primary.kind, 'book');
  if (r.primary.kind === 'book') {
    assert.equal(r.primary.line, 'Tocca «Prenota una guida» qui sopra.');
    assert.equal(r.primary.credits, 'Hai 3 guide di credito.');
  }
  const w = m({ weeklyFull: true, examDaysReserved: true });
  if (w.primary.kind === 'book') assert.match(w.primary.line, /Settimana al completo/);
  assert.equal(w.entry?.off, false);
  const e = m({ examDaysReserved: true });
  if (e.primary.kind === 'book') assert.match(e.primary.line, /esame/);
});

test('P8 chiusa ed eccezioni: solo «Nessuna guida in programma», niente capsula né spiegazioni', () => {
  const closed = m({ policyMode: 'closed', canBookFreely: false, callName: 'Marco' });
  assert.equal(closed.primary.kind, 'none');
  assert.equal(closed.entry, null);
  const exc = m({ policyMode: 'exceptions', canBookFreely: false, callName: 'Marco' });
  assert.equal(exc.primary.kind, 'none');
  assert.equal(exc.entry, null);
  assert.deepEqual(exc.promos, []);
});

test('P8 eccezioni con posti: compaiono solo i posti liberi veri', () => {
  const r = m({
    policyMode: 'exceptions',
    canBookFreely: false,
    groups: { canTake: true, first: { startsAt: at(2, 18), endsAt: at(2, 19), openSeats: 1 }, count: 2 },
    lastMinute: { hours: 24, count: 2, first: at(0, 17) },
  });
  assert.equal(r.primary.kind, 'none');
  assert.deepEqual(r.promos.map((p) => p.key), ['group', 'last-minute']);
  assert.match(r.promos[0].title, /: ultimo posto libero, e un'altra guida$/);
});

test('percorso non attivato, teoria, patente mancante: momento col motivo, capsula spenta', () => {
  for (const [hold, art] of [['awaiting', 'timbroGrigio'], ['theory', 'esame'], ['license_missing', 'tessera']] as const) {
    const r = m({ hold, canBookFreely: false });
    assert.equal(r.primary.kind, 'stop');
    if (r.primary.kind === 'stop') {
      assert.equal(r.primary.art, art);
      assert.equal(r.primary.action, null);
    }
    assert.equal(r.entry?.off, true);
  }
});

test('gruppi (prenotazione aperta) e assenza: suggerimenti; assenza segnalata senza bottone', () => {
  const r = m({
    upcoming: L,
    groups: { canTake: true, first: null, count: 2 },
    absence: { instructor: 'Marco', declared: true, busy: false },
  });
  assert.deepEqual(r.promos.map((p) => p.key), ['groups', 'absence']);
  // Conta le guide, non i posti (piano 016 fase 2).
  assert.equal(r.promos[0].title, 'Guide di gruppo: 2 guide con posti liberi');
  assert.equal(r.promos[1].cta, null);
});

test('le ultime guide: le 8 più recenti fatte, col totale', () => {
  const done = Array.from({ length: 10 }, (_, k) => lesson(`d${k}`, -k - 1, { status: 'completed' }));
  const r = m({ upcoming: L, done });
  assert.deepEqual(r.recent.lessons.map((l) => l.id), done.slice(0, 8).map((l) => l.id));
  assert.equal(r.recent.total, 10);
});
