import { Easing, ReduceMotion } from 'react-native-reanimated';
import { Dimensions, type BoxShadowValue } from 'react-native';
import { V2_FONT } from './fonts';
import { BRAND_TINTS } from './brand';

/**
 * Design system v2 (piano plans/design-system/001-design-system-v2.md, 12/12/2026).
 *
 * Piatto, stile Airbnb: bianco, nero morbido #222222 piatto per testi e CTA,
 * grigi caldi, LIME come accento in pochissimi punti (mai sulle CTA, mai testo
 * lime sul bianco). Niente volume clay: niente luci interne, niente riflessi,
 * ombre morbide e diffuse solo sulle card vere (toccabili) e su ciò che galleggia. Il 3D resta
 * solo nelle icone e nelle illustrazioni. Vedi docs/design-system.md §V2.
 */

/**
 * MISURE AIRBNB 1:1, MAI PIÙ GRANDI (Tiziano 12/12/2026). Ogni misura v2 è
 * presa col righello sulle catture Airbnb (iPhone largo 390 pt, schermate a
 * 3x: pt = px / 3) e scalata alla larghezza di questo schermo, arrotondando
 * SOLO per difetto al mezzo punto. I testi si misurano sulla larghezza delle
 * parole (Figtree è più largo di Cereal: a pari corpo verrebbe più grande).
 * Oltre 430 pt (iPad) la scala si ferma. `ab(16)` = 16 pt di Airbnb qui.
 */
export const AB_SCALE = Math.min(Dimensions.get('window').width, 430) / 390;
export const ab = (pt: number) => Math.floor(pt * AB_SCALE * 2) / 2;

export const V2 = {
  /** Fondo pagina e superfici. */
  bg: '#FFFFFF',
  /** Nero morbido piatto: testo principale, CTA primaria, spunte, cursore. */
  ink: '#222222',
  /** Testo secondario (5.4:1 sul bianco). */
  ink2: '#6A6A6A',
  /** Testo terziario, placeholder, stati spenti. */
  ink3: '#929292',
  /** Etichetta di un bottone spento (Airbnb «Avanti» spento, video del 16/12/2026). */
  inkOff: '#B0B0B0',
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
  /** Fondo tenue dell'errore (risposta sbagliata nel quiz), come `--danger-soft` della sala quiz web. */
  dangerSoft: '#FFF1EE',
  /** COLORE BRAND (oggi il lime #C8F169) — UN SOLO valore in `src/theme/brand.ts` (`BRAND`): cambia quello e
   *  cambia tutta l'app; le tinte qui sotto sono calcolate da lì, mai scritte a mano (Tiziano 14/12/2026).
   *  Solo come RIEMPIMENTO. REGOLA (Tiziano 13/12/2026): il brand non tocca MAI il nero (niente bordi, anelli,
   *  contorni né contenuto #222 sopra): si accosta al bianco o a sfumature di sé stesso (`brandEdge`,
   *  `brandSoft`, `onBrand`), come i colori delle categorie in Agenda. */
  brand: BRAND_TINTS.brand,
  /** Contenuto sopra il brand (icone, spunte, testo, etichetta delle CTA `Button variant="brand"`) e testo sul
   *  brand chiaro: la stessa tinta ma SCURA, mai nero e mai bianco (circa 6:1 sul lime pieno, 7:1 sul chiaro). */
  onBrand: BRAND_TINTS.onBrand,
  /** Brand un po' più scuro: l'anello di un pallino brand su fondo chiaro, dove il bianco da solo non si legge. */
  brandEdge: BRAND_TINTS.brandEdge,
  /** Brand chiaro: fondo di un'etichetta o di un dato messo in luce (una volta per schermata). */
  brandSoft: BRAND_TINTS.brandSoft,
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
/** CTA a tutta larghezza: alta 48 (raggio `V2_CTA_RADIUS`). Le misure qui sotto passano da `ab()`. */
export const V2_CTA_HEIGHT = ab(48);
/** Raggio della CTA e dei bottoni a tutta larghezza (Airbnb: 12, non capsula; Tiziano 12/12/2026). */
export const V2_CTA_RADIUS = 12;
/** Bottone piccolo grigio («Invita ospiti»): alto 40, raggio 12. */
export const V2_BUTTON_SMALL = ab(40);
/** Bottone tondo grigio della testata (indietro, X, campanella): 40. */
export const V2_ICON_BUTTON = ab(40);
/** Freccia tonda accanto al titolo di sezione: 28. */
export const V2_ARROW_BUTTON = ab(28);
/** Margine laterale delle schermate (24) e dei bottoni di testata (16). */
export const V2_GUTTER = ab(24);
export const V2_HEADER_INSET = ab(16);
/** Spazio fra card in carosello e fra card impilate. */
export const V2_GAP = ab(12);
/** Spazio fra una sezione e la successiva (fine del testo → titolo). */
export const V2_SECTION_GAP = ab(32);
/** Padding interno di una card bianca con miniatura (Viaggio: 8). */
export const V2_CARD_PAD = ab(8);
/** Card in carosello (Esplora): foto grande 165 × 157, piccola 106 × 100. */
export const V2_CAROUSEL = {
  large: { w: ab(165), h: ab(157) },
  small: { w: ab(106), h: ab(100) },
} as const;
/** Miniature dentro le card bianche: riga 64, card con foto 106 (raggio 12). */
export const V2_THUMB = { row: ab(64), card: ab(106) } as const;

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
 * - `fab`: i PULSANTI flottanti (Tiziano 14/12/2026: «+ Nuovo» dell'Agenda,
 *   tondi sopra foto e mappe, comandi di Road), come «Mappa» di Airbnb sopra la
 *   lista: corta, diffusa, leggera, senza bordo né volume finto. Su un pulsante
 *   animato va su una vista interna ferma (l'ombra sulla vista animata si perde);
 * - `thumb`: il cursore bianco del segmentato.
 * Le righe NON hanno ombra.
 */
export const V2_SHADOW = {
  // Misurata sulle card di Viaggio e Profilo: filo appena scuro sul bordo,
  // alone che scende ~12 pt sotto e ~24 pt ai lati, mai nero.
  card: { boxShadow: [{ ...sh(0, 0, 0.035), spreadDistance: 1 }, sh(6, 24, 0.11)] },
  float: { boxShadow: [sh(1, 3, 0.05), sh(8, 24, 0.12)] },
  fab: { boxShadow: [sh(2, 4, 0.08), sh(6, 16, 0.18)] },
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
  /** Tocco delle CTA grandi (`PressableScale dim`): lo strato scuro entra ed esce quasi subito (video Airbnb, piano 011). */
  pressDimIn: { duration: 60, easing: V2_EASE, reduceMotion: N },
  pressDimOut: { duration: 120, easing: V2_EASE, reduceMotion: N },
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
  fontSize: ab(size),
  fontFamily: family,
  color,
  lineHeight: ab(lineHeight),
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
  largeTitle: T(29.5, V2_FONT.bold, V2.ink, 36, -0.8),
  /** Nome nella card protagonista («Tiziano»): 25/700. */
  // Card protagonista (Tiziano 12/12): mai bold, 600 come la card host di Airbnb
  // (nome misurato sulla larghezza della parola: 25,5 a 600).
  heroName: T(25, V2_FONT.semibold, V2.ink, 30, -0.5),
  /** Titolo di un foglio d'azione o di un dettaglio, a sinistra («Modifica posizione»): 25/600. */
  title: T(25, V2_FONT.semibold, V2.ink, 30, -0.5),
  /** Titolo di sezione di una pagina o di un foglio («I miei timbri di viaggio», «Contatti»): 18/600. */
  sectionTitle: T(18, V2_FONT.semibold, V2.ink, 24, -0.2),
  /** Numero in evidenza nella card protagonista («7 viaggi»): 21/700. */
  // Numeri della card: 600, un filo sotto i 21,3 misurati sulle cifre Airbnb.
  stat: T(20, V2_FONT.semibold, V2.ink, 24, -0.3),
  /** Titolo di sezione con la freccia tonda (Esplora) e titolo di una card bianca: 18/600. */
  headline: T(18, V2_FONT.semibold, V2.ink, 24, -0.15),
  /** Titolo centrato nella testata di un foglio («Modifica profilo»): 16/600. */
  subhead: T(16, V2_FONT.semibold, V2.ink, 20, -0.2),
  /** Titolo di una riga-card («Check-in»): 14/600. */
  bodyStrong: T(14, V2_FONT.semibold, V2.ink, 19, -0.3),
  /** Testo: voce di una riga, corpo, valore compilato: 16/400 nero. */
  body: T(16, V2_FONT.regular, V2.ink, 24, -0.2),
  // Righe di dettaglio (set 4, dettaglio del soggiorno): titolo 16/600 e
  // descrizione 16/400 grigia, 23,5 fra le due righe (20 + 3,5).
  rowTitle: T(16, V2_FONT.semibold, V2.ink, 20, -0.2),
  rowDetail: T(16, V2_FONT.regular, V2.ink2, 20, -0.2),
  /** Testo grigio: sottotitolo, spiegazione, valore vuoto o segnaposto: 16/400. */
  callout: T(16, V2_FONT.regular, V2.ink2, 22, -0.2),
  /** Riga grigia piccola sotto una voce («5 da pagare»): 14/400. */
  meta: T(14, V2_FONT.regular, V2.ink2, 18, -0.1),
  /** Titolo sotto la foto di un carosello: 13/600. */
  caption: T(13, V2_FONT.semibold, V2.ink, 19),
  /** Righe grigie sotto la foto, sottotitolo di una riga-card, città sotto il nome: 13/400. */
  footnote: T(13, V2_FONT.regular, V2.ink2, 19, -0.3),
  /** Etichetta dei numeri della card protagonista («viaggi»): 12/500. */
  statLabel: T(12, V2_FONT.regular, V2.ink, 16),
  /** Etichetta della CTA: 16/600. */
  button: T(16, V2_FONT.semibold, V2.ink, 20, -0.2),
  /** Etichetta di bottone secondario e bottone piccolo («Mostra tutti», «Modifica»): 14/600. */
  buttonSmall: T(14, V2_FONT.semibold, V2.ink, 18, -0.1),
} as const;

/**
 * Titolo e riga grigia dei passi di un percorso (FlowShell, fascicolo), misurati sulla recensione
 * di Airbnb (video del 16/12/2026, piano 011): titolo 26 interlinea 31, riga grigia 17 interlinea 25.
 */
export const V2_STEP_TITLE = { fontSize: ab(26), lineHeight: ab(31), letterSpacing: -0.5 } as const;
export const V2_STEP_SUBTITLE = { fontSize: ab(17), lineHeight: ab(25) } as const;
