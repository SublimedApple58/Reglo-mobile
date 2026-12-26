import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAMERA_JPEG, CAPTURE_JPEG, LIBRARY_JPEG, imageTypeOf, jpegFile } from '../../src/utils/jpegImage';

test('JPEG ricodificato: nome .jpg e tipo image/jpeg', () => {
  assert.deepEqual(jpegFile('file:///cache/ImagePicker/ABC.jpg', 'foto'), {
    uri: 'file:///cache/ImagePicker/ABC.jpg',
    name: 'foto.jpg',
    type: 'image/jpeg',
  });
  assert.equal(jpegFile('file:///cache/x.JPEG', 'foto-profilo').name, 'foto-profilo.jpg');
});

test('fotocamera e scanner senza estensione nota: JPEG', () => {
  assert.deepEqual(jpegFile('file:///x/scan', 'foto'), { uri: 'file:///x/scan', name: 'foto.jpg', type: 'image/jpeg' });
  assert.equal(imageTypeOf('file:///x/scan'), 'image/jpeg');
});

test("il tipo viene dal file, non da quello che dice l'asset", () => {
  // Android: mimeType «image/heic» ma file già .jpeg → conta il file.
  assert.equal(imageTypeOf('file:///data/cache/ImagePicker/1.jpeg'), 'image/jpeg');
  assert.equal(imageTypeOf('file:///x/a.png?v=2'), 'image/png');
  assert.equal(jpegFile('file:///x/screen.png', 'foto').name, 'foto.png');
});

test('un HEIC sfuggito resta dichiarato HEIC (mai spacciato per JPEG)', () => {
  assert.deepEqual(jpegFile('file:///x/IMG_1.HEIC', 'foto'), { uri: 'file:///x/IMG_1.HEIC', name: 'foto.heic', type: 'image/heic' });
});

test('opzioni: libreria Compatible, tutte con quality < 1, scatto in jpg', () => {
  assert.equal(LIBRARY_JPEG.preferredAssetRepresentationMode, 'compatible');
  assert.ok(LIBRARY_JPEG.quality < 1 && CAMERA_JPEG.quality < 1 && CAPTURE_JPEG.quality < 1);
  assert.equal(CAPTURE_JPEG.imageType, 'jpg');
});
