/**
 * REG-840 — debito a tempo: quanto pesa una guida (gemello di `lessonMinutes` web).
 * Esecuzione: `npx -y tsx --test tests/flow/unpaid-time.test.ts`.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { unpaidLessonMinutes } from '../../src/utils/lessonPayments';

describe('unpaidLessonMinutes', () => {
  it('la durata della guida, 60 se manca la fine (come il backend)', () => {
    assert.equal(unpaidLessonMinutes({ startsAt: '2026-12-08T09:00:00Z', endsAt: '2026-12-08T10:30:00Z' }), 90);
    assert.equal(unpaidLessonMinutes({ startsAt: '2026-12-08T09:00:00Z', endsAt: null }), 60);
    assert.equal(unpaidLessonMinutes({ startsAt: '2026-12-08T09:00:00Z', endsAt: '2026-12-08T09:00:00Z' }), 60);
  });
});
