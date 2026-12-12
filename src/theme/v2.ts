import { Easing, ReduceMotion } from 'react-native-reanimated';
import type { BoxShadowValue } from 'react-native';
import { V2_FONT } from './fonts';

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
  /** Superficie tenue premuta. */
  fillPressed: '#E8E8E8',
  /** Divisori (0.5 pt) e bordi delle card piatte. */
  line: '#EBEBEB',
  /** Divisori dentro la card protagonista (Profilo). */
  lineStrong: '#DDDDDD',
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

/**
 * MISURE COPIATE 1:1 DA AIRBNB (fase 5, 12/12/2026: «Reglo = Airbnb per le
 * autoscuole»). Prese dalle schermate di riferimento a 3x (Esplora, Viaggio,
 * Profilo; `docs/design-system.md` §V2.0 ha la tabella completa). Unica
 * differenza voluta: il nostro colore al posto del rosa e la tab bar nativa.
 */
/** Raggio di card, foto in carosello e card bianche (Viaggio: 60 px a 3x). */
export const V2_RADIUS = 20;
/** Raggio della card protagonista (card del profilo: 72 px a 3x). */
export const V2_RADIUS_HERO = 24;
/** Raggio delle miniature dentro una card, dei bottoni piccoli e dei campi. */
export const V2_RADIUS_SMALL = 12;
/** CTA a tutta larghezza: alta 48, a capsula (raggio 24, «Inizia»). */
export const V2_CTA_HEIGHT = 48;
/** Raggio della CTA e dei bottoni a tutta larghezza (Airbnb: 12, non capsula; Tiziano 12/12/2026). */
export const V2_CTA_RADIUS = 12;
/** Bottone piccolo grigio («Invita ospiti»): alto 40, raggio 12. */
export const V2_BUTTON_SMALL = 40;
/** Bottone tondo grigio della testata (indietro, X, campanella): 40. */
export const V2_ICON_BUTTON = 40;
/** Freccia tonda accanto al titolo di sezione: 28. */
export const V2_ARROW_BUTTON = 28;
/** Margine laterale delle schermate (24) e dei bottoni di testata (16). */
export const V2_GUTTER = 24;
export const V2_HEADER_INSET = 16;
/** Spazio fra card in carosello e fra card impilate. */
export const V2_GAP = 12;
/** Spazio fra una sezione e la successiva (fine del testo → titolo). */
export const V2_SECTION_GAP = 32;
/** Padding interno di una card bianca con miniatura (Viaggio: 8). */
export const V2_CARD_PAD = 8;
/** Card in carosello (Esplora): foto grande 165 × 157, piccola 106 × 100. */
export const V2_CAROUSEL = {
  large: { w: 165, h: 157 },
  small: { w: 106, h: 100 },
} as const;
/** Miniature dentro le card bianche: riga 64, card con foto 106 (raggio 12). */
export const V2_THUMB = { row: 64, card: 106 } as const;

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
 * - `card`: le card bianche vere — toccabili (righe-card, pannelli: aprono con
 *   un push nativo) o l'unica protagonista con contenuto vero. Mai card
 *   decorative, MAI sulle card piatte che si aprono con lo zoom (§V2.6 p. 6);
 * - `float`: ciò che sta in primo piano sopra il contenuto (X sopra una foto,
 *   barra fissa, elemento trascinato);
 * - `thumb`: il cursore bianco del segmentato.
 * Le righe NON hanno ombra.
 */
export const V2_SHADOW = {
  // Misurata sulle card di Viaggio e Profilo: filo appena scuro sul bordo,
  // alone che scende ~12 pt sotto e ~24 pt ai lati, mai nero.
  card: { boxShadow: [{ ...sh(0, 0, 0.035), spreadDistance: 1 }, sh(6, 24, 0.11)] },
  float: { boxShadow: [sh(1, 3, 0.05), sh(8, 24, 0.12)] },
  thumb: { boxShadow: [sh(1, 2, 0.06), sh(2, 6, 0.06)] },
} as const;

/**
 * Movimento — una sola grammatica (plans §Transizioni):
 * - dettaglio = ZOOM dalla card piatta (con ombra: push nativo) (`V2_MOTION.zoomOpen/zoomClose`);
 * - azione rapida = form sheet nativo (animazione di sistema);
 * - cambio tab = nessuna animazione.
 * Sempre sul thread UI (Reanimated), senza overshoot né rimbalzo, mai spente da
 * «Riduci movimento» (`ReduceMotion.Never`).
 */
const N = ReduceMotion.Never;
/** Decelerazione decisa, nessun overshoot (curva «emphasized» di Material / iOS). */
export const V2_EASE = Easing.bezier(0.2, 0, 0, 1);
/** Cascata: ritardo fra un blocco e il successivo, scala di partenza, blocchi oltre i quali non si ritarda più. */
export const V2_CASCADE = { stagger: 50, staggerFast: 30, scale: 0.95, scaleFast: 0.98, maxSteps: 8 } as const;

export const V2_MOTION = {
  /** Tocco, cursore del segmentato, interruttori. */
  press: { duration: 160, easing: V2_EASE, reduceMotion: N },
  segment: { duration: 220, easing: V2_EASE, reduceMotion: N },
  /** Contenuto che arriva (skeleton → dati), dissolvenze. */
  fade: { duration: 200, easing: Easing.out(Easing.quad), reduceMotion: N },
  /**
   * Entrata a cascata del contenuto (caricamento di Airbnb, video di Tiziano
   * 12/12/2026): ogni blocco parte a scala 0,95 e trasparente e arriva alla
   * misura vera e opaco, morbido, senza rimbalzo. `enterFast` quando i dati
   * erano già in cache: breve, mai uno scatto. Vedi `V2_CASCADE`.
   */
  enter: { duration: 280, easing: Easing.bezier(0.2, 0, 0, 1), reduceMotion: N },
  enterFast: { duration: 200, easing: Easing.bezier(0.2, 0, 0, 1), reduceMotion: N },
  /** La card diventa il dettaglio. */
  zoomOpen: { duration: 300, easing: V2_EASE, reduceMotion: N },
  /** Il dettaglio torna nella card. */
  zoomClose: { duration: 260, easing: V2_EASE, reduceMotion: N },
} as const;

/** Scala al tocco (solo transform, mai ombre). */
export const V2_PRESS_SCALE = { cta: 0.97, card: 0.98, small: 0.92 } as const;

/**
 * Tipografia — scala misurata su Airbnb (altezza delle maiuscole e larghezza
 * delle righe nei riferimenti a 3x), in Figtree (`src/theme/fonts.ts`).
 * Pesi: Cereal Medium = Figtree 600, titoli = 700, testo = 400 (aste
 * misurate); la spaziatura fra le lettere riporta le larghezze di Cereal.
 * Il peso sta nella famiglia (`V2_FONT`), mai `fontWeight`.
 */
const T = (size: number, family: string, color: string, lineHeight: number, letterSpacing = 0) => ({
  fontSize: size,
  fontFamily: family,
  color,
  lineHeight,
  letterSpacing,
});
/**
 * Tipografia v2 (Figtree), misurata sulle schermate Airbnb (set 1–3, 12/12/2026:
 * altezza delle maiuscole per la misura, spessore delle aste per il peso).
 * Tre pesi e basta: **400** per tutto il testo (righe, corpo, valori,
 * sottotitoli), **600** per i titoli (foglio, sezione, card, bottoni), **700**
 * solo per il titolo della tab, il nome nella card protagonista e i numeri.
 * Niente grassetti sparsi dentro le righe.
 */
export const V2_TYPE = {
  /** «Profilo», «Agenda»: titolo grande della tab. */
  largeTitle: T(32, V2_FONT.bold, V2.ink, 38, -1),
  /** Nome nella card protagonista («Tiziano»): 26/700. */
  heroName: T(26, V2_FONT.bold, V2.ink, 32, -0.5),
  /** Titolo di un foglio d'azione o di un dettaglio, a sinistra («Modifica posizione»): 26/600. */
  title: T(26, V2_FONT.semibold, V2.ink, 32, -0.5),
  /** Titolo di sezione di una pagina o di un foglio («Il mio profilo», «Contatti»): 22/600. */
  sectionTitle: T(22, V2_FONT.semibold, V2.ink, 28, -0.3),
  /** Numero in evidenza nella card protagonista («7 viaggi»): 22/700. */
  stat: T(22, V2_FONT.bold, V2.ink, 26, -0.3),
  /** Titolo di sezione con la freccia tonda (Esplora) e titolo di una card bianca: 18/600. */
  headline: T(18, V2_FONT.semibold, V2.ink, 24, -0.15),
  /** Titolo centrato nella testata di un foglio («Modifica profilo»): 16/600. */
  subhead: T(16, V2_FONT.semibold, V2.ink, 20, -0.2),
  /** Titolo di una riga-card («Check-in»): 15/600. */
  bodyStrong: T(15, V2_FONT.semibold, V2.ink, 20, -0.4),
  /** Testo: voce di una riga, corpo, valore compilato: 16/400 nero. */
  body: T(16, V2_FONT.regular, V2.ink, 24, -0.2),
  /** Testo grigio: sottotitolo, spiegazione, valore vuoto o segnaposto: 16/400. */
  callout: T(16, V2_FONT.regular, V2.ink2, 22, -0.2),
  /** Riga grigia piccola sotto una voce («5 da pagare»): 14/400. */
  meta: T(14, V2_FONT.regular, V2.ink2, 18, -0.1),
  /** Titolo sotto la foto di un carosello: 13/600. */
  caption: T(13, V2_FONT.semibold, V2.ink, 19),
  /** Righe grigie sotto la foto, sottotitolo di una riga-card, città sotto il nome: 13/400. */
  footnote: T(13, V2_FONT.regular, V2.ink2, 19, -0.3),
  /** Etichetta dei numeri della card protagonista («viaggi»): 13/500. */
  statLabel: T(13, V2_FONT.medium, V2.ink, 17),
  /** Etichetta della CTA: 16/600. */
  button: T(16, V2_FONT.semibold, V2.ink, 20, -0.2),
  /** Etichetta di bottone secondario e bottone piccolo («Mostra tutti», «Modifica»): 14/600. */
  buttonSmall: T(14, V2_FONT.semibold, V2.ink, 18, -0.1),
} as const;
