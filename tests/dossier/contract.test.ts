import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contractSubtitle, parseContract } from '../../src/fascicolo/contract';

test('contratto: titoli su una riga loro, paragrafi uniti, elenchi', () => {
  assert.deepEqual(parseContract('# Contratto\n## 1. Oggetto\nRiga uno\nriga due\n\n- a\n- b\nFine'), [
    { kind: 'h', text: 'Contratto' },
    { kind: 'h', text: '1. Oggetto' },
    { kind: 'p', text: 'Riga uno riga due' },
    { kind: 'ul', items: ['a', 'b'] },
    { kind: 'p', text: 'Fine' },
  ]);
  assert.deepEqual(parseContract('\r\n\n'), []);
});

test('contratto: sottotitolo per il minorenne', () => {
  assert.equal(contractSubtitle(false), 'Leggilo e conferma.');
  assert.match(contractSubtitle(true), /la tua parte/);
});
