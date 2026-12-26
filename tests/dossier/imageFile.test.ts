import { test } from 'node:test';
import assert from 'node:assert/strict';
import { imageFileFor, imageTypeOf } from '../../src/utils/imageFile';

test('JPEG ricodificato: nome .jpg e tipo image/jpeg', () => {
  assert.deepEqual(imageFileFor('file:///cache/ImagePicker/ABC.jpg', 'foto'), {
    uri: 'file:///cache/ImagePicker/ABC.jpg',
    name: 'foto.jpg',
    type: 'image/jpeg',
  });
  assert.equal(imageFileFor('file:///cache/x.JPEG', 'foto-profilo').name, 'foto-profilo.jpg');
});

test('il tipo viene dal file, non da quello che dice l\'asset', () => {
  // Android: mimeType «image/heic» ma file già .jpeg → conta il file.
  assert.equal(imageTypeOf('file:///data/cache/ImagePicker/1.jpeg'), 'image/jpeg');
  assert.equal(imageTypeOf('file:///x/screen.png'), 'image/png');
  assert.equal(imageFileFor('file:///x/screen.png', 'foto').name, 'foto.png');
});

test('un HEIC rimasto tale resta dichiarato HEIC (mai spacciato per JPEG)', () => {
  assert.deepEqual(imageFileFor('file:///x/IMG_1.HEIC', 'foto'), { uri: 'file:///x/IMG_1.HEIC', name: 'foto.heic', type: 'image/heic' });
});

test('senza estensione (scanner, fotocamera) si assume JPEG; query ignorata', () => {
  assert.equal(imageTypeOf('file:///x/scan'), 'image/jpeg');
  assert.equal(imageTypeOf('file:///x/a.png?v=2'), 'image/png');
});
