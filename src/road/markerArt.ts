import type { ImageSourcePropType } from 'react-native';

/**
 * REG-638 Reglo Road — simboli 3D delle segnalazioni.
 *
 * Le chiavi base sono contratto col backend (`ROAD_BASE_MARKERS` in
 * reglo/lib/autoscuole/road/catalog.ts); le voci dell'autoscuola arrivano come
 * `custom:<id>` e usano la stessa icona di «altro» (puntina nera).
 * Icone 3D generate con l'AI in stile unico (REG-639, design-system §0.4),
 * PNG @1x/@2x/@3x a 48 pt. MAI `tintColor` (le appiattisce in una sagoma).
 * Piano 021 fase 8 (Tiziano 19/12/2026, un concetto = un'icona): precedenza, distanza, velocità, semaforo,
 * parcheggio, svolta, slalom, frenata e la copertina dell'esame sono i capitoli di Teoria della web app
 * (`reglo/public/images/3d/chapters/chapter-{05,12,11,07,16,14,09,25,01}.png`), negli stessi file di prima;
 * le altre (stop, rotonda, pedoni, specchietti, corsia, altro, bandiera, equilibrio, otto, partenza, copertina
 * del piazzale) e le viste dall'alto di auto e moto sono generate su Gemini in stile Airbnb (design-system §1.6).
 */
const ART: Record<string, ImageSourcePropType> = {
  stop: require('../../assets/road/s-stop.png'),
  precedenza: require('../../assets/road/s-prec.png'),
  distanza: require('../../assets/road/s-dist.png'),
  velocita: require('../../assets/road/f-vel.png'),
  semaforo: require('../../assets/road/f-sem.png'),
  rotonda: require('../../assets/road/f-rot.png'),
  svolta: require('../../assets/road/f-svo.png'),
  corsia: require('../../assets/road/f-cor.png'),
  pedoni: require('../../assets/road/f-ped.png'),
  specchietti: require('../../assets/road/f-spe.png'),
  parcheggio: require('../../assets/road/f-par.png'),
  altro: require('../../assets/road/f-alt.png'),
};

const CUSTOM_ART: ImageSourcePropType = ART.altro;

/**
 * R4 Road Exam (anteprime approvate da Tiziano il 10/11/2026): diorama della
 * strada d'esame (hero del foglio esame, 118 pt) e bandiera a scacchi
 * («Percorso salvato», 96 pt). Generate con il prompt STILE (§0.9).
 */
export const ROAD_EXAM_ART = {
  hero: require('../../assets/road/exam/hero.png') as ImageSourcePropType,
  bandiera: require('../../assets/road/exam/bandiera.png') as ImageSourcePropType,
};

/** Emblema Road (card Road in agenda). */
export const ROAD_ASSETS = {
  road: require('../../assets/web/nav/road-3d.png') as ImageSourcePropType,
};

/**
 * Auto 3D nel colore del veicolo della guida: varianti pre-generate, chiavi =
 * `carColor` del backend (reglo/lib/autoscuole/road/car-colors.ts). Il server
 * risolve già veicolo → tinta istruttore → bianco; qui solo il fallback.
 */
export const CAR_COLOR_KEYS = ['bianco', 'argento', 'grigio', 'nero', 'rosso', 'arancio', 'giallo', 'verde', 'azzurro', 'blu'] as const;
export type CarColorKey = (typeof CAR_COLOR_KEYS)[number];

const CAR_TOP: Record<CarColorKey, ImageSourcePropType> = {
  bianco: require('../../assets/road/cars/auto-su-bianco.png'),
  argento: require('../../assets/road/cars/auto-su-argento.png'),
  grigio: require('../../assets/road/cars/auto-su-grigio.png'),
  nero: require('../../assets/road/cars/auto-su-nero.png'),
  rosso: require('../../assets/road/cars/auto-su-rosso.png'),
  arancio: require('../../assets/road/cars/auto-su-arancio.png'),
  giallo: require('../../assets/road/cars/auto-su-giallo.png'),
  verde: require('../../assets/road/cars/auto-su-verde.png'),
  azzurro: require('../../assets/road/cars/auto-su-azzurro.png'),
  blu: require('../../assets/road/cars/auto-su-blu.png'),
};

/**
 * L'auto 3D di 3/4 (piano 021 fasi 6 e 8, Tiziano 19/12/2026): la Fiat 500 del capitolo 13 della web app
 * (`public/images/3d/chapters/chapter-13.png`, ritagliata nel riquadro 80×65 della vecchia auto con la «L»). La
 * rossa è l'originale (`auto`), le altre tinte la ricolorano tenendo luci e ombre (`scripts/auto500-colori.py`).
 */
const CAR_34: Record<CarColorKey, ImageSourcePropType> = {
  bianco: require('../../assets/icons3d-ai/auto-bianco.png'),
  argento: require('../../assets/icons3d-ai/auto-argento.png'),
  grigio: require('../../assets/icons3d-ai/auto-grigio.png'),
  nero: require('../../assets/icons3d-ai/auto-nero.png'),
  rosso: require('../../assets/icons3d-ai/auto.png'),
  arancio: require('../../assets/icons3d-ai/auto-arancio.png'),
  giallo: require('../../assets/icons3d-ai/auto-giallo.png'),
  verde: require('../../assets/icons3d-ai/auto-verde.png'),
  azzurro: require('../../assets/icons3d-ai/auto-azzurro.png'),
  blu: require('../../assets/icons3d-ai/auto-blu.png'),
};

const carKey = (color: string | null | undefined): CarColorKey =>
  color && (CAR_COLOR_KEYS as readonly string[]).includes(color) ? (color as CarColorKey) : 'bianco';

/**
 * REG-753: moto vista dall'alto (mappa Road, guide moto), stessa tela 30×46 pt
 * dell'auto e stessi colori del veicolo (`scripts/moto-colori.py`).
 */
const MOTO_TOP: Record<CarColorKey, ImageSourcePropType> = {
  bianco: require('../../assets/road/motos/moto-su-bianco.png'),
  argento: require('../../assets/road/motos/moto-su-argento.png'),
  grigio: require('../../assets/road/motos/moto-su-grigio.png'),
  nero: require('../../assets/road/motos/moto-su-nero.png'),
  rosso: require('../../assets/road/motos/moto-su-rosso.png'),
  arancio: require('../../assets/road/motos/moto-su-arancio.png'),
  giallo: require('../../assets/road/motos/moto-su-giallo.png'),
  verde: require('../../assets/road/motos/moto-su-verde.png'),
  azzurro: require('../../assets/road/motos/moto-su-azzurro.png'),
  blu: require('../../assets/road/motos/moto-su-blu.png'),
};

/** Moto vista dall'alto (mappa Road, guide moto). */
export const motoTopArt = (color?: string | null) => MOTO_TOP[carKey(color)];
/** Auto vista dall'alto (mappa Road). */
export const carTopArt = (color?: string | null) => CAR_TOP[carKey(color)];
/** Auto di 3/4 (invito, card, righe, Veicoli): la 500 nel colore del veicolo. */
export const car34Art = (color?: string | null) => CAR_34[carKey(color)];

/**
 * REG-801 — moto di 3/4 nel colore del veicolo (piazzale: una per allievo).
 * ASSET PROVVISORI: ricavati dalla moto rossa (`assets/icons3d-ai/moto`) con
 * `plans/road/reg-801/proto/moto_colori.py`, 7 tinte su 10. Argento, azzurro e
 * blu ripiegano sulla più vicina finché non arrivano le definitive (stessi
 * nomi di file: basta sostituirli e aggiungere le tre righe mancanti).
 */
const MOTO_34: Record<CarColorKey, ImageSourcePropType> = {
  bianco: require('../../assets/road/motos34/moto-34-bianco.png'),
  argento: require('../../assets/road/motos34/moto-34-grigio.png'),
  grigio: require('../../assets/road/motos34/moto-34-grigio.png'),
  nero: require('../../assets/road/motos34/moto-34-nero.png'),
  rosso: require('../../assets/road/motos34/moto-34-rosso.png'),
  arancio: require('../../assets/road/motos34/moto-34-arancio.png'),
  giallo: require('../../assets/road/motos34/moto-34-giallo.png'),
  verde: require('../../assets/road/motos34/moto-34-verde.png'),
  azzurro: require('../../assets/road/motos34/moto-34-grigio.png'),
  blu: require('../../assets/road/motos34/moto-34-nero.png'),
};
/**
 * Moto di 3/4 dell'allievo. Senza colore del veicolo (moto a rotazione) la tinta
 * si sceglie dall'allievo, sempre la stessa: così ognuno ha «la sua».
 */
const MOTO_34_ROTATION: CarColorKey[] = ['rosso', 'verde', 'arancio', 'giallo', 'grigio', 'nero', 'bianco'];
export function moto34Art(color?: string | null, seed?: string | null): ImageSourcePropType {
  if (color && (CAR_COLOR_KEYS as readonly string[]).includes(color)) return MOTO_34[color as CarColorKey];
  let h = 0;
  for (const ch of seed ?? '') h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return MOTO_34[MOTO_34_ROTATION[h % MOTO_34_ROTATION.length]];
}

export const CUSTOM_KIND_PREFIX = 'custom:';

/**
 * REG-801 — esercizi del piazzale (`yard:<chiave>`): slalom, otto, frenata,
 * equilibrio (sassi impilati), partenza e arresto (bandierine verde e rossa).
 * Prompt in `plans/road/reg-801/icone/`; le stesse immagini sul web in
 * `reglo/public/images/road/yard-*.png`.
 */
const YARD_ART: Record<string, ImageSourcePropType> = {
  'yard:slalom': require('../../assets/road/yard/yard-slalom.png'),
  'yard:otto': require('../../assets/road/yard/yard-otto.png'),
  'yard:frenata': require('../../assets/road/yard/yard-frenata.png'),
  'yard:equilibrio': require('../../assets/road/yard/yard-equilibrio.png'),
  'yard:partenza': require('../../assets/road/yard/yard-partenza.png'),
  'yard:altro': require('../../assets/road/f-alt.png'),
};
/** Il cono dello slalom: simbolo del piazzale («Dove guidate oggi?»). */
export const YARD_SYMBOL = YARD_ART['yard:slalom'];
/**
 * Hero del piazzale: illustrazione clay con birilli e moto (Gemini, 29/11/2026,
 * prompt in `plans/road/reg-801/icone/prompt-hero.txt`), scontornata: sta bene
 * su bianco e sul nero della notte. 390×260 pt. Se un giorno manca (`null`),
 * `YardHero` ripiega su una scena composta con oggetti già approvati.
 */
export const YARD_HERO_ART: ImageSourcePropType | null = require('../../assets/road/yard/piazzale-hero.png');

export function markerArt(kind: string): ImageSourcePropType {
  return ART[kind] ?? YARD_ART[kind] ?? CUSTOM_ART;
}

/**
 * Etichette corte della griglia «Cosa è successo?» (stanno su una riga sotto il
 * riquadro). Nel resto dell'app si usa l'etichetta piena del catalogo/server.
 */
const SHORT_LABELS: Record<string, string> = {
  distanza: 'Distanza',
  corsia: 'Corsia',
};

export function shortMarkerLabel(kind: string, label: string): string {
  return SHORT_LABELS[kind] ?? label;
}

/** Catalogo base di riserva (se `/road/state` non è ancora arrivato). */
export const FALLBACK_BASE_CATALOG = [
  { key: 'stop', label: 'Stop' },
  { key: 'precedenza', label: 'Precedenza' },
  { key: 'distanza', label: 'Distanza di sicurezza' },
  { key: 'velocita', label: 'Velocità' },
  { key: 'semaforo', label: 'Semaforo' },
  { key: 'rotonda', label: 'Rotonda' },
  { key: 'svolta', label: 'Svolta' },
  { key: 'corsia', label: 'Posizione in corsia' },
  { key: 'pedoni', label: 'Pedoni' },
  { key: 'specchietti', label: 'Specchietti' },
  { key: 'parcheggio', label: 'Parcheggio' },
  { key: 'altro', label: 'Altro' },
];
