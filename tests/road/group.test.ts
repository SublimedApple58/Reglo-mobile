/**
 * REG-801 Road per le guide di gruppo: regole pure dell'app istruttore.
 * Esecuzione: `npm run test:road`.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  currentDriverId,
  defaultMarkTarget,
  driverLine,
  drivenSeconds,
  hoursMinutes,
  namesLine,
  nextSummaryStep,
  pagellinoRosterLine,
  pagellinoShort,
  pagellinoState,
  presentLine,
  rosterLine,
  shareLine,
  startLabel,
  startableSeats,
  studentShare,
  summaryLine,
  summarySecondLine,
  summaryStepTitle,
  tallyLine,
  tallyOf,
} from '../../src/road/group';
import type { RoadEvaluationSummary, RoadParticipant, RoadTurn } from '../../src/types/regloApi';

const T0 = Date.parse('2026-11-29T15:00:00.000Z');
const at = (min: number) => new Date(T0 + min * 60_000).toISOString();

const part = (id: string, name: string, over: Partial<RoadParticipant> = {}): RoadParticipant => ({
  appointmentId: `seat-${id}`,
  studentId: id,
  name,
  attendance: 'present',
  joinedAt: at(0),
  leftAt: null,
  vehicle: null,
  ...over,
});
const turn = (id: string, studentId: string, from: number, to: number | null): RoadTurn => ({
  id,
  studentId,
  startedAt: at(from),
  endedAt: to == null ? null : at(to),
});
const ev = (scores: Array<number | null>): RoadEvaluationSummary => ({
  items: scores.map((score, i) => ({ label: `Voce ${i}`, scaleMax: 5, score, notApplicable: false })),
  updatedAt: at(0),
});

const luca = part('luca', 'Luca Bianchi');
const giulia = part('giulia', 'Giulia Ferri');
const marta = part('marta', 'Marta Rossi', { attendance: 'absent', joinedAt: null });

describe('testi di ingresso', () => {
  it('nomi e CTA', () => {
    assert.equal(namesLine(['Luca Bianchi', 'Marta Rossi', 'Giulia Ferri']), 'Luca, Marta e Giulia');
    assert.equal(namesLine(['Luca Bianchi']), 'Luca');
    assert.equal(startLabel(1), 'Parti con 1 allievo');
    assert.equal(startLabel(2), 'Parti con 2 allievi');
    assert.equal(presentLine([luca, giulia, marta]), '2 presenti su 3');
  });
  it('solo i posti da cui si può partire', () => {
    const seats = [{ status: 'scheduled' }, { status: 'no_show' }, { status: 'checked_in' }, { status: 'completed' }];
    assert.equal(startableSeats(seats).length, 2);
  });
});

describe('chi guida adesso', () => {
  const turns = [turn('t1', 'giulia', 0, 18), turn('t2', 'luca', 18, null)];
  const now = T0 + 30 * 60_000;
  it('turno aperto e minuti', () => {
    assert.equal(currentDriverId(turns), 'luca');
    assert.equal(currentDriverId([turn('t1', 'luca', 0, 5)]), null);
    assert.equal(drivenSeconds(turns, 'giulia', now), 18 * 60);
    assert.equal(driverLine(turns, 'luca', now), 'Alla guida da 12 min');
    assert.equal(driverLine(turns, 'giulia', now), 'Ha guidato 18 min');
    assert.equal(driverLine(turns, 'marta', now), null);
  });
  it('riga del gruppo', () => {
    const markers = [
      { studentId: 'luca', sentiment: 'bad' as const },
      { studentId: 'luca', sentiment: 'good' as const },
      { studentId: 'giulia', sentiment: 'bad' as const },
    ];
    assert.equal(rosterLine(luca, turns, markers, now), 'Alla guida · 2 segnalazioni');
    assert.equal(rosterLine(giulia, turns, markers, now), 'Ha guidato 18 min · 1 segnalazione');
    assert.equal(rosterLine(marta, turns, markers, now), 'Assente');
    assert.equal(rosterLine(part('x', 'X'), [], [], now), 'Presente');
  });
  it('a chi va la segnalazione', () => {
    const participants = [luca, giulia, marta];
    assert.equal(defaultMarkTarget({ participants, turns, last: 'giulia' }), 'luca');
    assert.equal(defaultMarkTarget({ participants, turns: [], last: 'giulia' }), 'giulia');
    assert.equal(defaultMarkTarget({ participants, turns: [], last: 'marta' }), null);
    assert.equal(defaultMarkTarget({ participants: [luca, marta], turns: [], last: null }), 'luca');
    // chi guida ha finito: non è più presente
    const gone = part('luca', 'Luca Bianchi', { attendance: 'left', leftAt: at(20) });
    assert.equal(defaultMarkTarget({ participants: [gone, giulia], turns, last: null }), 'giulia');
  });
});

describe('la parte di un allievo', () => {
  // un punto al minuto verso nord, ~111 m l'uno
  const track = Array.from({ length: 61 }, (_, i) => [45 + i * 0.001, 7.68, T0 + i * 60_000] as [number, number, number]);
  const base = { track, startedAt: at(0), endedAt: at(60), surface: 'road' as const };
  it('auto coi turni: solo i suoi tratti', () => {
    const turns = [turn('a', 'luca', 0, 20), turn('b', 'giulia', 20, 40), turn('c', 'luca', 40, null)];
    const s = studentShare({ ...base, turns }, luca);
    assert.equal(s.byTurns, true);
    assert.equal(s.segments.length, 2);
    assert.equal(s.turns, 2);
    assert.equal(s.durationSec, 40 * 60);
    assert.ok(Math.abs(s.distanceMeters - 40 * 111.2) < 60);
    assert.equal(shareLine(s, false), 'Ha guidato 40 min in 2 turni');
    const g = studentShare({ ...base, turns }, giulia);
    assert.equal(g.segments.length, 1);
    assert.equal(shareLine(g, false), 'Ha guidato 20 min');
  });
  it('senza turni: tutta l\'uscita finché c\'era', () => {
    const left = part('gino', 'Gino Neri', { attendance: 'left', leftAt: at(30) });
    const s = studentShare({ ...base, turns: [] }, left);
    assert.equal(s.byTurns, false);
    assert.equal(s.durationSec, 30 * 60);
    assert.equal(s.segments[0].length, 31);
    assert.equal(shareLine(s, false), 'In guida 30 min');
  });
  it('piazzale: niente traccia, solo i minuti; assente: niente', () => {
    const y = studentShare({ ...base, surface: 'yard', turns: [] }, luca);
    assert.deepEqual(y.segments, []);
    assert.equal(y.distanceMeters, 0);
    assert.equal(y.durationSec, 3600);
    assert.equal(shareLine(y, true), 'In piazzale 60 min');
    assert.equal(studentShare({ ...base, turns: [] }, marta).durationSec, 0);
  });
});

describe('riepilogo a persone', () => {
  const markers = [
    { studentId: 'luca', sentiment: 'bad' as const },
    { studentId: 'luca', sentiment: 'bad' as const },
    { studentId: 'luca', sentiment: 'good' as const },
    { studentId: 'giulia', sentiment: 'good' as const },
  ];
  it('conteggi e righe', () => {
    const t = tallyOf(markers, 'luca');
    assert.deepEqual(t, { bad: 2, good: 1, total: 3 });
    assert.equal(tallyLine(t), '2 da migliorare · 1 fatta bene');
    assert.equal(tallyLine({ bad: 0, good: 3 }), '3 fatte bene');
    const share = { segments: [], distanceMeters: 9600, durationSec: 52 * 60, byTurns: true, turns: 2 };
    assert.equal(summaryLine(luca, share, t, false), '9,6 km · 52 min · 3 segnalazioni');
    assert.equal(summaryLine(luca, share, t, true), '2 da migliorare · 1 fatta bene');
    assert.equal(summaryLine(marta, share, t, false), 'Assente');
  });
  it('pagellino', () => {
    assert.equal(pagellinoState(null), null);
    assert.equal(pagellinoState(ev([]))?.label, undefined);
    assert.equal(pagellinoState(ev([null, null]))?.label, 'Pagellino da compilare');
    assert.equal(pagellinoState(ev([4, null]))?.label, 'Pagellino: 1 su 2');
    assert.equal(pagellinoState(ev([4, 3]))?.label, 'Pagellino completo');
    assert.equal(pagellinoShort(ev([4, 3, null, null, null, 2])), '3,0');
    assert.equal(pagellinoShort(ev([4])), '4,0');
    assert.equal(pagellinoShort(ev([null, null])), null);
    assert.equal(pagellinoShort(null), null);
    // Piano 020 fase 7c: seconda riga di «Il gruppo» durante la guida.
    assert.deepEqual(pagellinoRosterLine(part('a', 'A', { evaluation: null }), true), { text: 'Pagellino da compilare', strong: true });
    assert.deepEqual(pagellinoRosterLine(part('a', 'A', { evaluation: ev([3, 4, 3]) }), true), { text: 'Pagellino 3,3', strong: false });
    assert.equal(pagellinoRosterLine(part('a', 'A', { evaluation: ev([3]) }), false), null);
    assert.equal(pagellinoRosterLine(part('a', 'A'), true), null);
    assert.equal(pagellinoRosterLine(part('a', 'A', { evaluation: null, attendance: 'absent' }), true), null);
    assert.deepEqual(summarySecondLine(part('a', 'A', { evaluation: ev([null]) }), at(60)), { text: 'Pagellino da compilare', strong: true });
    assert.deepEqual(
      summarySecondLine(part('a', 'A', { evaluation: ev([3]), attendance: 'left', leftAt: at(30) }), at(60)),
      { text: `Ha finito alle ${new Date(at(30)).getHours().toString().padStart(2, '0')}:30`, strong: false },
    );
    assert.equal(summarySecondLine(marta, at(60)), null);
  });
  it('la CTA dice il prossimo passo', () => {
    const participants = [
      part('luca', 'Luca Bianchi', { evaluation: ev([null]) }),
      part('giulia', 'Giulia Ferri', { evaluation: ev([3]) }),
      marta,
    ];
    let step = nextSummaryStep({ participants, markers, reviewed: new Set() });
    assert.equal(summaryStepTitle(step), 'Ripassa con Luca');
    step = nextSummaryStep({ participants, markers, reviewed: new Set(['luca']) });
    assert.equal(summaryStepTitle(step), 'Ripassa con Giulia');
    step = nextSummaryStep({ participants, markers, reviewed: new Set(['luca', 'giulia']) });
    assert.equal(summaryStepTitle(step), 'Pagellino di Luca');
    const done = participants.map((p) => ({ ...p, evaluation: p.evaluation ? ev([4]) : p.evaluation }));
    step = nextSummaryStep({ participants: done, markers, reviewed: new Set(['luca', 'giulia']) });
    assert.equal(summaryStepTitle(step), 'Fine');
  });
  it('ore e minuti del piazzale', () => {
    assert.deepEqual(hoursMinutes(2 * 3600 + 55 * 60), { h: 2, m: 55 });
    assert.deepEqual(hoursMinutes(40 * 60), { h: 0, m: 40 });
  });
});
