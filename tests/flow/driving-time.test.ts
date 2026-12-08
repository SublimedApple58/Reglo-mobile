/**
 * REG-839 — le ore accanto al numero di guide: «4 guide · 5 h».
 * Esecuzione: `npx -y tsx --test tests/flow/driving-time.test.ts`.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { formatDrivingTime, formatLessonDuration, withDrivingTime } from '../../src/utils/date';
import { formatDrivingMinutes, fullWeekLine, weekMood } from '../../src/utils/weeklyLimit';
import { buildSchoolNow, type InstructorToday } from '../../src/components/ownerToday/todayModel';

const NBSP = ' ';

describe('formatDrivingTime', () => {
  it('stesso formato del web (formatLessonDuration)', () => {
    assert.equal(formatDrivingTime(45), '45 min');
    assert.equal(formatDrivingTime(60), '1 h');
    assert.equal(formatDrivingTime(90), '1 h 30');
    assert.equal(formatDrivingTime(125), '2 h 05');
    assert.equal(formatDrivingTime(300), '5 h');
  });

  it('la durata di una guida resta com’era', () => {
    assert.equal(formatLessonDuration('2026-12-07T09:00:00Z', '2026-12-07T10:30:00Z'), '1 h 30');
    assert.equal(formatLessonDuration('2026-12-07T09:00:00Z', null), null);
  });

  it('withDrivingTime aggiunge le ore solo se ci sono', () => {
    assert.equal(withDrivingTime('4 guide', 300), '4 guide · 5 h');
    assert.equal(withDrivingTime('4 guide', 0), '4 guide');
  });
});

// durationWords / drivingTimeWords (studentLessons) delegano a formatDrivingTime:
// il modulo importa React Native e non si carica sotto node:test.
describe('stesso formato ovunque (limite settimanale)', () => {
  it('formatDrivingMinutes con spazi indivisibili', () => {
    assert.equal(formatDrivingMinutes(270), `4${NBSP}h${NBSP}30`);
    assert.equal(formatDrivingMinutes(45), `45${NBSP}min`);
  });

  it('limite settimanale a ore', () => {
    const now = new Date(2026, 11, 7, 12, 0);
    const line = fullWeekLine(
      { unit: 'minutes', lessons: 0, minutes: 240, weeks: { '2026-12-07': { lessons: 3, minutes: 270, full: true } } },
      now,
      now,
    );
    assert.ok(line?.includes(`4${NBSP}h${NBSP}30 di guida`), line ?? '');
  });
});

describe('weekMood con le ore', () => {
  const now = new Date(2026, 11, 7, 12, 0); // lunedì
  const at = (day: number, h: number) => new Date(2026, 11, day, h, 0);

  it('tutte da fare: «guidi 3 volte · 4 h 30»', () => {
    assert.equal(
      weekMood(0, [at(8, 9), at(9, 9), at(10, 9)], now, 270),
      `Questa settimana guidi 3 volte · 4${NBSP}h${NBSP}30. Bel ritmo!`,
    );
  });

  it('tutte fatte', () => {
    assert.equal(weekMood(2, [], now, 120), `Questa settimana hai già fatto 2${NBSP}guide · 2${NBSP}h.`);
  });

  it('fatte e da fare', () => {
    assert.equal(
      weekMood(2, [at(9, 9), at(10, 9)], now, 300),
      `Questa settimana hai 4${NBSP}guide · 5${NBSP}h: 2 fatte e 2 da fare.`,
    );
  });

  it('una guida sola: niente ore', () => {
    assert.equal(weekMood(0, [at(9, 9)], now, 60), 'Questa settimana hai una guida. Buona strada!');
    assert.equal(weekMood(1, [], now, 60), 'Questa settimana hai già fatto una guida.');
  });

  it('senza minuti la frase è quella di prima', () => {
    assert.equal(weekMood(0, [at(8, 9), at(9, 9)], now), 'Questa settimana guidi 2 volte. Bel ritmo!');
  });
});

describe('buildSchoolNow: minuti della giornata', () => {
  it('somma guide e gruppi, non gli esami', () => {
    const now = new Date(2026, 11, 7, 12, 0);
    const item = (kind: 'lesson' | 'group' | 'exam', h: number, min: number) => ({
      key: `${kind}${h}`,
      kind,
      start: new Date(2026, 11, 7, h, 0),
      end: new Date(2026, 11, 7, h, min),
      label: kind,
      absent: false,
      appointment: {} as never,
    });
    const day = {
      instructor: { id: 'i1', name: 'Marco Rossi' },
      items: [item('lesson', 9, 59), item('group', 14, 59), item('exam', 16, 59)],
      current: null,
      next: null,
      working: true,
    } as unknown as InstructorToday;
    const school = buildSchoolNow([day], now);
    assert.equal(school.totalLessons, 2);
    assert.equal(school.totalMinutes, 118);
  });
});
