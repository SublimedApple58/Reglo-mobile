import * as ImagePicker from 'expo-image-picker';

/**
 * Foto HEIC (26/12/2026) — opzioni per ogni foto scelta dalla LIBRERIA, perché
 * arrivi in JPEG (la web app non apre le HEIC e il server non ne fa l'avatar).
 * Letto nel codice nativo di expo-image-picker 55:
 * - iOS: `Compatible` fa consegnare a Foto la versione più compatibile (JPEG);
 *   senza, il selettore copia l'HEIC così com'è, a qualunque `quality`.
 * - Android: con `quality` < 1 la foto viene ricompressa in un `.jpeg`
 *   (con 1 si copia l'originale). L'iOS ignora `Compatible` sotto iOS 14.
 * Nome e tipo da mandare: `imageFileFor` (dal file vero, non da `asset.mimeType`).
 */
export const LIBRARY_JPEG = {
  mediaTypes: ['images'],
  allowsEditing: false,
  quality: 0.92,
  preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
} satisfies ImagePicker.ImagePickerOptions;
