import { useCallback, useRef, useState } from 'react';
import {
  isDocumentScannerAvailable,
  recognizePage,
  scanDocumentPages,
  type ScannedPage,
} from '../../modules/document-scanner/src';
import { regloApi } from '../services/regloApi';
import type { DocumentReading, DocumentReadingInput, ReadableDocumentKind } from '../types/regloApi';
import { mergePages } from './documentReading';

/**
 * REG-850 — «Fotografa la tessera» / «Fotografa il documento»: scanner di
 * sistema → lettura sul telefono → interpretazione sul server. Le immagini non
 * escono dal telefono in questo passaggio (le carica poi il fascicolo, T-1.7).
 *
 * Fasi: `idle` → `scanning` (scanner aperto) → `reading` (m05, skeleton) →
 * `done` (m06/m07) oppure `failed` (si scrive a mano, con la foto accanto).
 * `unavailable` = binario senza il modulo nativo: si scrive a mano.
 */
export type DocumentReadingPhase = 'idle' | 'unavailable' | 'scanning' | 'reading' | 'done' | 'failed';

/** m05 resta almeno così: niente lampo dello skeleton. */
const MIN_READING_MS = 700;

export function useDocumentReading() {
  const [phase, setPhase] = useState<DocumentReadingPhase>(() =>
    isDocumentScannerAvailable() ? 'idle' : 'unavailable',
  );
  const [pages, setPages] = useState<ScannedPage[]>([]);
  const [reading, setReading] = useState<DocumentReading | null>(null);
  const busy = useRef(false);
  /** Le pagine dell'ultima scansione (per caricarle col documento, REG-854). */
  const lastPages = useRef<ScannedPage[]>([]);

  const scan = useCallback(
    async (kind: ReadableDocumentKind, options: { maxPages?: number; known?: DocumentReadingInput['known'] } = {}) => {
      if (busy.current) return null;
      if (!isDocumentScannerAvailable()) {
        setPhase('unavailable');
        return null;
      }
      busy.current = true;
      try {
        setPhase('scanning');
        const scanned = await scanDocumentPages(options.maxPages ?? 2);
        if (scanned.cancelled || scanned.pages.length === 0) {
          setPhase('idle');
          return null;
        }
        setPages(scanned.pages);
        lastPages.current = scanned.pages;
        setPhase('reading');
        const startedAt = Date.now();
        const recognized = [];
        for (const page of scanned.pages) recognized.push(await recognizePage(page.uri));
        const result = await regloApi.readDocument({ kind, ...mergePages(recognized), known: options.known });
        const wait = MIN_READING_MS - (Date.now() - startedAt);
        if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
        setReading(result);
        setPhase('done');
        return result;
      } catch {
        setPhase('failed');
        return null;
      } finally {
        busy.current = false;
      }
    },
    [],
  );

  const reset = useCallback(() => {
    setPages([]);
    setReading(null);
    setPhase(isDocumentScannerAvailable() ? 'idle' : 'unavailable');
  }, []);

  return { phase, pages, reading, scan, reset, lastPages };
}
