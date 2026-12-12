import { Easing, ReduceMotion } from 'react-native-reanimated';
import type { BoxShadowValue } from 'react-native';

/**
 * Design system v2 (piano plans/design-system/001-design-system-v2.md, 12/12/2026).
 *
 * Piatto, stile Airbnb: bianco, nero morbido #222222 piatto per testi e CTA,
 * grigi caldi, LIME come accento in pochissimi punti (mai sulle CTA, mai testo
 * lime sul bianco). Niente volume clay: niente luci interne, niente riflessi,
 * ombre morbide e diffuse solo sulle card vere (toccabili) e su ciò che galleggia. Il 3D resta
 * solo nelle icone e nelle illustrazioni. Vedi docs/design-system.md §V2.
 */

export const V2 = {
  /** Fondo pagina e superfici. */
  bg: '#FFFFFF',
  /** Nero morbido piatto: testo principale, CTA primaria, spunte, cursore. */
  ink: '#222222',
  /** Testo secondario (5.4:1 sul bianco). */
  ink2: '#6A6A6A',
  /** Testo terziario, placeholder, stati spenti. */
  ink3: '#929292',
  /** Superficie tenue: binario del segmentato, skeleton, bottone secondario. */
  fill: '#F2F2F2',
  /** Grigio chiarissimo: quadrato della miniatura 3D nelle righe-card bianche. */
  fillSoft: '#F7F7F7',
  /** Superficie tenue premuta. */
  fillPressed: '#E8E8E8',
  /** Divisori (0.5 pt) e bordi delle card piatte. */
  line: '#EBEBEB',
  /** CTA nera premuta: si scurisce appena, niente ombre. */
  inkPressed: '#000000',
  /** Testo di azioni distruttive («Elimina», «Esci»). */
  danger: '#C13515',
  /** LIME — colore tema, solo come RIEMPIMENTO con contenuto #222 sopra. */
  lime: '#C8F169',
  /** Lime tenue: fondo di un dato messo in luce (una volta per schermata). */
  limeSoft: '#F1FBD9',
  /** Testo su `limeSoft`, quando serve (mai lime pieno come testo). */
  limeInk: '#3D5A0B',
} as const;

/** UN solo raggio per card, CTA, campi, foto, segmentato; i tondi sono cerchi. */
export const V2_RADIUS = 16;
export const V2_CTA_HEIGHT = 52;
/** Bottone icona tondo (X, indietro, azioni nella testata). */
export const V2_ICON_BUTTON = 34;
/** Margine laterale delle schermate. */
export const V2_GUTTER = 20;

const sh = (y: number, blur: number, alpha: number): BoxShadowValue => ({
  offsetX: 0,
  offsetY: y,
  blurRadius: blur,
  spreadDistance: 0,
  color: `rgba(0,0,0,${alpha})`,
});

/**
 * Ombre stile Airbnb (riferimenti di Tiziano, 12/12/2026: «ombre leggere, non
 * sgravate»): morbide e diffuse, appena sotto e ai lati, staccano la superficie
 * dal fondo bianco senza farsi notare. Solo esterne, mai animate, mai luci
 * interne. UNA per componente, e SOLO dove serve profondità:
 * - `card`: le card vere — toccabili (si allargano nel dettaglio) o l'unica
 *   protagonista con contenuto vero. Mai card decorative (solo icona o riassunto);
 * - `float`: ciò che sta in primo piano sopra il contenuto (X sopra una foto,
 *   barra fissa, elemento trascinato);
 * - `thumb`: il cursore bianco del segmentato.
 * Le righe NON hanno ombra.
 */
export const V2_SHADOW = {
  card: { boxShadow: [sh(0, 1, 0.04), sh(6, 20, 0.09)] },
  float: { boxShadow: [sh(1, 3, 0.05), sh(8, 24, 0.12)] },
  thumb: { boxShadow: [sh(1, 2, 0.06), sh(2, 6, 0.06)] },
} as const;

/**
 * Movimento — una sola grammatica (plans §Transizioni):
 * - dettaglio = ZOOM dalla card (`V2_MOTION.zoomOpen/zoomClose`);
 * - azione rapida = form sheet nativo (animazione di sistema);
 * - cambio tab = nessuna animazione.
 * Sempre sul thread UI (Reanimated), senza overshoot né rimbalzo, mai spente da
 * «Riduci movimento» (`ReduceMotion.Never`).
 */
const N = ReduceMotion.Never;
/** Decelerazione decisa, nessun overshoot (curva «emphasized» di Material / iOS). */
export const V2_EASE = Easing.bezier(0.2, 0, 0, 1);
export const V2_MOTION = {
  /** Tocco, cursore del segmentato, interruttori. */
  press: { duration: 160, easing: V2_EASE, reduceMotion: N },
  segment: { duration: 220, easing: V2_EASE, reduceMotion: N },
  /** Contenuto che arriva (skeleton → dati), dissolvenze. */
  fade: { duration: 200, easing: Easing.out(Easing.quad), reduceMotion: N },
  /** La card diventa il dettaglio. */
  zoomOpen: { duration: 300, easing: V2_EASE, reduceMotion: N },
  /** Il dettaglio torna nella card. */
  zoomClose: { duration: 260, easing: V2_EASE, reduceMotion: N },
} as const;

/** Scala al tocco (solo transform, mai ombre). */
export const V2_PRESS_SCALE = { cta: 0.97, card: 0.98, small: 0.92 } as const;

/** Tipografia (SF di sistema). Pesi 500–600, mai 700/800. */
export const V2_TYPE = {
  largeTitle: { fontSize: 32, fontWeight: '600' as const, letterSpacing: -0.4, color: V2.ink },
  title: { fontSize: 26, fontWeight: '600' as const, letterSpacing: -0.3, color: V2.ink },
  headline: { fontSize: 19, fontWeight: '600' as const, letterSpacing: -0.2, color: V2.ink },
  body: { fontSize: 17, fontWeight: '400' as const, color: V2.ink },
  bodyStrong: { fontSize: 17, fontWeight: '600' as const, color: V2.ink },
  callout: { fontSize: 15, fontWeight: '400' as const, color: V2.ink2 },
  footnote: { fontSize: 13, fontWeight: '500' as const, color: V2.ink2 },
} as const;
