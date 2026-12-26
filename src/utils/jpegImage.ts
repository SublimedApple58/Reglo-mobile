import type { ImagePickerOptions, UIImagePickerPreferredAssetRepresentationMode } from 'expo-image-picker';
import type { CameraPictureOptions } from 'expo-camera';

/**
 * Foto in JPEG, helper UNICO (26/12/2026). Ogni immagine che l'app carica nel
 * fascicolo o nel profilo (foto, documento d'identità e patente, certificato
 * medico, permesso di soggiorno, allegati, foto profilo) passa da qui: le HEIC
 * dell'iPhone la web app non le apre e il server non ne fa l'avatar.
 * Niente moduli nativi nuovi: solo opzioni di expo-image-picker/expo-camera
 * già presenti, lette nel loro codice nativo (SDK 55):
 * - libreria iOS: `Compatible` fa consegnare a Foto la versione JPEG; senza,
 *   l'HEIC passa così com'è a qualunque `quality`;
 * - libreria e fotocamera Android: con `quality` < 1 la foto è ricompressa in
 *   `.jpeg` (con 1 si copia l'originale), ma `asset.mimeType`/`fileName`
 *   descrivono ancora l'originale → nome e tipo SEMPRE dal file (`jpegFile`);
 * - fotocamera del picker iOS: sempre `jpegData`;
 * - `takePictureAsync` (expo-camera): `imageType: 'jpg'`;
 * - scanner dei documenti (`modules/document-scanner`): scrive già JPEG.
 * Questo file importa solo tipi, così i test lo leggono senza React Native.
 */

const QUALITY = 0.92;

/** Scelta dalla LIBRERIA. */
export const LIBRARY_JPEG = {
  mediaTypes: ['images'],
  allowsEditing: false,
  quality: QUALITY,
  // Valore dell'enum `UIImagePickerPreferredAssetRepresentationMode.Compatible`.
  preferredAssetRepresentationMode: 'compatible' as UIImagePickerPreferredAssetRepresentationMode,
} satisfies ImagePickerOptions;

/** Fotocamera del picker (`launchCameraAsync`). */
export const CAMERA_JPEG = {
  mediaTypes: ['images'],
  allowsEditing: false,
  quality: QUALITY,
} satisfies ImagePickerOptions;

/** Scatto con `CameraView.takePictureAsync` (expo-camera). */
export const CAPTURE_JPEG = { quality: QUALITY, imageType: 'jpg' } satisfies CameraPictureOptions;

export type ImageFile = { uri: string; name: string; type: string };

const TYPES: Record<string, { ext: string; type: string }> = {
  jpg: { ext: 'jpg', type: 'image/jpeg' },
  jpeg: { ext: 'jpg', type: 'image/jpeg' },
  png: { ext: 'png', type: 'image/png' },
  webp: { ext: 'webp', type: 'image/webp' },
  gif: { ext: 'gif', type: 'image/gif' },
  heic: { ext: 'heic', type: 'image/heic' },
  heif: { ext: 'heif', type: 'image/heif' },
};

/** Estensione del file dall'uri (senza query né frammento), in minuscolo. */
const extensionOf = (uri: string) => /\.([a-z0-9]+)(?:[?#].*)?$/i.exec(uri)?.[1]?.toLowerCase() ?? '';

/**
 * Tipo MIME del file VERO (estensione dell'uri scritto dal selettore), mai da
 * `asset.mimeType`. Senza estensione nota: JPEG (fotocamera e scanner). Un PNG
 * (iOS non lo converte) o un'HEIC sfuggita restano dichiarati per quel che
 * sono: mai un file spacciato per JPEG.
 */
export function imageTypeOf(uri: string): string {
  return TYPES[extensionOf(uri)]?.type ?? 'image/jpeg';
}

/** `{ uri, name, type }` da caricare: `base` + `.jpg` e `image/jpeg` (o il formato vero, se diverso). */
export function jpegFile(uri: string, base: string): ImageFile {
  const known = TYPES[extensionOf(uri)] ?? TYPES.jpg;
  return { uri, name: `${base}.${known.ext}`, type: known.type };
}
