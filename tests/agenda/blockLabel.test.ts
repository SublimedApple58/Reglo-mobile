import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blockLabel } from '../../src/utils/agendaLook';
import { BLOCK_PRESENTATION, blockKindOf } from '../../src/utils/weeklyAgenda';

const label = (reason: string | null | undefined) =>
  blockLabel(reason, BLOCK_PRESENTATION[blockKindOf(reason)].short);

test('un blocco generico mostra il titolo scritto sul web', () => {
  assert.equal(label('Dentista 8.30'), 'Dentista 8.30');
  assert.equal(label('  RITIRO FOGLI ROSA  '), 'RITIRO FOGLI ROSA');
});

test('senza titolo resta «Bloccato»', () => {
  assert.equal(label(null), 'Bloccato');
  assert.equal(label(undefined), 'Bloccato');
  assert.equal(label('   '), 'Bloccato');
});

test('i codici di sistema tengono la loro etichetta', () => {
  assert.equal(label('lesson_buffer'), 'Pausa');
  assert.equal(label('sick_leave'), 'Malattia');
  assert.equal(label('ferie'), 'Ferie');
  assert.equal(label('theory_lesson'), 'Teorica');
});
