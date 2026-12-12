import { useWindowDimensions } from 'react-native';
import { makeMutable } from 'react-native-reanimated';
import { V2_GUTTER } from '../../../theme/v2';

/**
 * Stato condiviso dello zoom dalla card (design system v2, firma del movimento).
 * Lo usano `ZoomCard`/`ZoomDetail`: su iOS lo zoom è quello NATIVO
 * (`Link.AppleZoom`, `*.ios.tsx`), su Android quello fatto da noi qui sotto.
 *
 * La card in lista e la copertina del dettaglio disegnano la STESSA
 * illustrazione alla stessa misura (`ART`): nella card è scalata e ritagliata,
 * nel dettaglio è a tutta larghezza. Lo zoom anima solo il ritaglio, la scala e
 * la posizione: l'immagine non cambia mai, quindi non c'è stacco.
 *
 * Flusso: al tocco la card si misura (`measureInWindow`) e scrive qui il suo
 * rettangolo; il dettaglio (rotta `transparentModal` senza animazione di
 * sistema) parte da quel rettangolo e si allarga a tutto schermo sul thread UI.
 * Mentre il dettaglio è aperto la card in lista è nascosta (`hiddenId`), così
 * richiudendosi il dettaglio «rientra» al suo posto.
 */

export type Rect = { x: number; y: number; w: number; h: number };

let origin: Rect | null = null;
export const zoomOrigin = {
  set(r: Rect) {
    origin = r;
  },
  get() {
    return origin;
  },
};

/**
 * Le card in lista si registrano qui per farsi rimisurare alla chiusura: se nel
 * frattempo la card ha cambiato posto (guida spostata) il dettaglio rientra
 * dov'è ADESSO; se non è più in lista, il dettaglio si dissolve.
 */
const measurers = new Map<string, (cb: (r: Rect | null) => void) => void>();
export const zoomCards = {
  register(id: string, m: (cb: (r: Rect | null) => void) => void) {
    measurers.set(id, m);
    return () => {
      if (measurers.get(id) === m) measurers.delete(id);
    };
  },
  measure(id: string, cb: (r: Rect | null) => void) {
    const m = measurers.get(id);
    if (!m) cb(null);
    else m(cb);
  },
};

/** Id della card nascosta in lista (letta sul thread UI, nessun re-render). */
export const hiddenId = makeMutable('');

/** Dissolvenza delle card al primo arrivo dei dati (skeleton → card). */
export const listReveal = makeMutable(1);

/** Misure condivise fra card e dettaglio. */
export function useZoomGeometry() {
  const { width: W, height: H } = useWindowDimensions();
  const cardW = W - V2_GUTTER * 2;
  const imgH = Math.round(cardW * 0.66);
  /** Altezza della copertina nel dettaglio. */
  const heroH = Math.round(W * 0.86);
  /** Scala dell'illustrazione dentro la card. */
  const cardScale = cardW / W;
  return { W, H, cardW, imgH, heroH, cardScale };
}
