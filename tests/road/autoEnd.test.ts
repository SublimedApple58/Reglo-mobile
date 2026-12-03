/**
 * REG-836 Road si chiude da sola: regole pure dell'app istruttore.
 * Esecuzione: `npm run test:road`.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AUTO_END_REMIND_MS, autoClosedLine, endCardFrom, isAutoEndDue, roadAutoEndMs } from '../../src/road/autoEnd';

const at = (hm: string) => new Date(`2026-12-03T${hm}:00`).getTime();

describe('REG-836 scadenza', () => {
  it('legge l\'ora del server; senza campo (esame, server vecchio) niente chiusura automatica', () => {
    assert.equal(roadAutoEndMs({ roadAutoEndAt: new Date(at('20:22')).toISOString() }), at('20:22'));
    assert.equal(roadAutoEndMs({}), null);
    assert.equal(roadAutoEndMs(null), null);
    assert.equal(roadAutoEndMs({ roadAutoEndAt: 'boh' }), null);
  });

  it('scaduta solo dall\'ora in poi', () => {
    assert.equal(isAutoEndDue(at('20:21'), at('20:22')), false);
    assert.equal(isAutoEndDue(at('20:22'), at('20:22')), true);
    assert.equal(isAutoEndDue(at('23:00'), null), false);
  });
});

describe('REG-836 card di fine orario', () => {
  it('compare alla fine della guida, mai prima', () => {
    assert.equal(endCardFrom({ endsAt: at('20:00'), autoEndAt: at('20:22'), snoozedFor: null }), at('20:00'));
  });

  it('dopo «Continua 15 min» torna 5 minuti prima della nuova chiusura', () => {
    assert.equal(endCardFrom({ endsAt: at('20:00'), autoEndAt: at('20:37'), snoozedFor: at('20:37') }), at('20:37') - AUTO_END_REMIND_MS);
  });

  it('un «Continua» di una chiusura vecchia non la nasconde', () => {
    assert.equal(endCardFrom({ endsAt: at('20:00'), autoEndAt: at('20:52'), snoozedFor: at('20:37') }), at('20:00'));
  });
});

describe('REG-836 riga del riepilogo', () => {
  const lesson = { startsAt: new Date(at('19:00')).toISOString(), endsAt: new Date(at('20:00')).toISOString() };

  it('chiusa da sola: ora della chiusura e orario rimasto in agenda', () => {
    assert.equal(
      autoClosedLine({ autoClosed: true, endedAt: new Date(at('20:22')).toISOString(), lesson }),
      'Chiusa da sola alle 20:22. In agenda resta 19:00–20:00.',
    );
  });

  it('chiusa con «Termina»: nessuna riga', () => {
    assert.equal(autoClosedLine({ autoClosed: false, endedAt: new Date(at('20:05')).toISOString(), lesson }), null);
    assert.equal(autoClosedLine({ endedAt: null, lesson }), null);
  });
});
