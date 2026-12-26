/**
 * Foto HEIC (26/12/2026) — nome e tipo di una foto da caricare, presi dal file
 * VERO (l'estensione dell'uri che il selettore ha scritto), mai da
 * `asset.mimeType`/`asset.fileName`: su Android quei due descrivono l'originale
 * (es. `image/heic`, `IMG_1234.HEIC`) anche quando il file è già stato
 * ricodificato in JPEG. Con `LIBRARY_JPEG` (vedi `imagePickerOptions.ts`) dalla
 * libreria arriva sempre un `.jpg`/`.jpeg`; il resto resta per onestà.
 */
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

/** Tipo MIME del file dall'uri; senza estensione nota, JPEG (fotocamera e scanner scrivono JPEG). */
export function imageTypeOf(uri: string): string {
  return TYPES[extensionOf(uri)]?.type ?? 'image/jpeg';
}

/** `{ uri, name, type }` coerenti col file: `base` + l'estensione vera (`foto` → `foto.jpg`). */
export function imageFileFor(uri: string, base: string): ImageFile {
  const known = TYPES[extensionOf(uri)] ?? TYPES.jpg;
  return { uri, name: `${base}.${known.ext}`, type: known.type };
}
