import { requireOptionalNativeModule } from 'expo';

/**
 * REG-850 — modulo nativo locale: scansione fronte e retro (VisionKit su iOS,
 * ML Kit Document Scanner su Android) e lettura sul telefono di testo e codici
 * a barre (Apple Vision / ML Kit con i modelli dentro l'app). Niente rete.
 *
 * Il modulo c'è solo nei binari costruiti dopo REG-850: sui binari di prima
 * `isDocumentScannerAvailable()` è false e niente si rompe (OTA sicuri).
 */

export type ScannedPage = { uri: string; width?: number; height?: number };
export type ScanResult = { cancelled: boolean; pages: ScannedPage[] };
export type RecognizedText = { lines: string[]; barcodes: string[] };

type NativeDocumentScanner = {
  isAvailable(): boolean;
  scanAsync(options: { maxPages: number }): Promise<ScanResult>;
  recognizeAsync(uri: string): Promise<RecognizedText>;
};

const native = requireOptionalNativeModule<NativeDocumentScanner>('DocumentScanner');

export function isDocumentScannerAvailable(): boolean {
  try {
    return !!native && native.isAvailable();
  } catch {
    return false;
  }
}

/** Apre lo scanner di sistema. `cancelled` se l'allievo chiude senza scattare. */
export async function scanDocumentPages(maxPages = 2): Promise<ScanResult> {
  if (!native) throw new Error('DOCUMENT_SCANNER_UNAVAILABLE');
  return native.scanAsync({ maxPages });
}

/** Testo (righe dall'alto in basso) e codici a barre di una pagina scansionata. */
export async function recognizePage(uri: string): Promise<RecognizedText> {
  if (!native) throw new Error('DOCUMENT_SCANNER_UNAVAILABLE');
  return native.recognizeAsync(uri);
}
