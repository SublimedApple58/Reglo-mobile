/**
 * Piano 010 — icone del menu nativo del «+» della barra dell'istruttore.
 * Stesso disegno delle icone della tab bar (`tabIconArt.ts`): griglia 28 pt,
 * tratto 1,8, terminali e giunti tondi. Il tratto è nero come il testo del
 * menu; ogni icona ha UN dettaglio colorato coi colori piatti dell'icona accesa
 * della tab bar. Niente blu, niente lime contro il nero.
 * Set scelto da Tiziano il 15/12/2026 (tavole 04–06 in /tmp/hiro-anteprime/tabbar-linear).
 *
 * In UIMenu vanno come PNG a rendering originale (non template), così i colori
 * restano: `scripts/build-plus-menu-icons.ts` li scrive in `plusMenuIcons.ts`.
 * Modulo puro (solo stringhe).
 */

export type PlusMenuIconKey = 'guida' | 'gruppo' | 'esame' | 'teoria' | 'blocca' | 'malattia';
export const PLUS_MENU_ICON_KEYS: PlusMenuIconKey[] = ['guida', 'gruppo', 'esame', 'teoria', 'blocca', 'malattia'];

const C = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const R = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;

/** Nero del testo del menu. */
const INK = '#1C1C1E';
/** Colori dell'icona accesa della tab bar (`tabIconArt` K). */
const K = {
  red: '#E5484D',
  ray: '#FF9F0A',
  green: '#2FA65A',
  paper: '#FFFFFF',
};

const stroke = (d: string, color = INK, w = 1.8) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const solid = (d: string, color: string) =>
  `<path d="${d}" fill="${color}" fill-rule="evenodd" stroke="${color}" stroke-width="1.8" stroke-linejoin="round"/>`;
const flat = (d: string, color: string) => `<path d="${d}" fill="${color}" fill-rule="evenodd"/>`;
const svg = (inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28">${inner}</svg>`;
/** Maschera che apre il tratto attorno a un bollino. */
const cut = (id: string, cx: number, cy: number, r: number) =>
  `<defs><mask id="${id}"><rect width="28" height="28" fill="#fff"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="#000"/></mask></defs>`;

/* Guida: auto di lato (muso a destra), fiancata arancio sotto la linea dei finestrini. */
const WY = 19.2; // asse delle ruote
const CAR = `M5.5 ${WY}H4.3C3.6 ${WY} 3.1 18.7 3.1 18V14.9C3.1 14.2 3.5 13.6 4.1 13.3L6.6 12.2L9.3 8.9C9.8 8.3 10.5 8 11.3 8H16C16.8 8 17.5 8.3 18 8.9L21 12.3L23.6 12.9C24.4 13.1 24.9 13.8 24.9 14.6V18C24.9 18.7 24.4 ${WY} 23.7 ${WY}H22.5M10.9 ${WY}H17.1`;
const CAR_SIDE = `M3.1 ${WY}V14.9C3.1 14.2 3.5 13.6 4.1 13.3L6.6 12.2H21L23.6 12.9C24.4 13.1 24.9 13.8 24.9 14.6V${WY}Z`;

/* Guida di gruppo: le due persone della tab «Allievi», maglia verde davanti. */
const HEAD1 = C(11, 9.4, 3.7);
const HEAD2 = C(19.8, 10.2, 3.1);
const BODY1 = 'M4.3 22.3C4.3 18.5 7.3 15.9 11 15.9S17.7 18.5 17.7 22.3C17.7 22.9 17.3 23.3 16.7 23.3H5.3C4.7 23.3 4.3 22.9 4.3 22.3Z';
const BODY2 = 'M19 16.2C22.6 15.8 25.2 18.3 25.2 21.6C25.2 22.2 24.8 22.6 24.2 22.6H20.6';

/* Esame: cartellina dell'esame con il bollino verde e la spunta. */
const EXAM_BADGE = { cx: 19, cy: 19.8, r: 4.8 };

/* Lezione teorica: lavagna dell'aula con il segnale di pericolo disegnato in rosso. */
const BOARD = R(3.6, 4.6, 20.8, 14.4, 1.8);

/* Blocca un orario: orologio con il bollino rosso «×» (il bordo si interrompe attorno al bollino). */
const CLOCK = C(12.8, 13.4, 9.2);
const HANDS = 'M12.8 8.6V13.4L15.9 15.3';
const BADGE = { cx: 21, cy: 21, r: 4.7 };
const BADGE_X = `M${BADGE.cx - 1.6} ${BADGE.cy - 1.6}L${BADGE.cx + 1.6} ${BADGE.cy + 1.6}M${BADGE.cx + 1.6} ${BADGE.cy - 1.6}L${BADGE.cx - 1.6} ${BADGE.cy + 1.6}`;

/* Malattia: termometro, mercurio rosso. */
const THERMO = 'M10.6 17.1V6.4A2.4 2.4 0 0 1 15.4 6.4V17.1A4.7 4.7 0 1 1 10.6 17.1Z';
const MERCURY = `${C(13, 20.9, 2.4)}M12.1 11.4A0.9 0.9 0 0 1 13.9 11.4V20H12.1Z`;
const TICKS = 'M18.4 7.4H20.4M18.4 10.6H20.4M18.4 13.8H20.4';

export const PLUS_MENU_ICON: Record<PlusMenuIconKey, string> = {
  guida: svg(
    `<defs><clipPath id="lo"><rect x="0" y="12.9" width="28" height="20"/></clipPath>` +
      `<mask id="wh"><rect width="28" height="28" fill="#fff"/><circle cx="8.2" cy="${WY}" r="3.6" fill="#000"/><circle cx="19.8" cy="${WY}" r="3.6" fill="#000"/></mask></defs>` +
      `<g clip-path="url(#lo)" mask="url(#wh)"><path d="${CAR_SIDE}" fill="${K.ray}"/></g>` +
      stroke(CAR) +
      stroke('M6.6 12.2H21M13.9 8V12.2') +
      stroke(C(8.2, WY, 2.5)) +
      stroke(C(19.8, WY, 2.5)),
  ),
  gruppo: svg(stroke(HEAD2) + stroke(BODY2) + stroke(HEAD1) + solid(BODY1, K.green)),
  esame: svg(
    cut('k', EXAM_BADGE.cx, EXAM_BADGE.cy, EXAM_BADGE.r + 1.6) +
      `<g mask="url(#k)">${stroke(R(5.4, 5.4, 16.2, 19.2, 2.4))}${stroke('M9.4 11H17.6M9.4 14.6H14.6', INK, 1.6)}</g>` +
      solid(R(10.6, 3.4, 5.8, 3.4, 1.2), INK) +
      flat(C(EXAM_BADGE.cx, EXAM_BADGE.cy, EXAM_BADGE.r), K.green) +
      stroke('M16.9 19.9L18.4 21.4L21.2 18.4', K.paper, 1.6),
  ),
  teoria: svg(stroke(BOARD) + stroke('M8.4 19L6.8 24.2M19.6 19L21.2 24.2M11 19V21.4') + stroke('M14 8L18.4 15.6H9.6Z', K.red)),
  blocca: svg(
    cut('m', BADGE.cx, BADGE.cy, BADGE.r + 1.6) +
      `<g mask="url(#m)">${stroke(CLOCK)}${stroke(HANDS)}</g>` +
      flat(C(BADGE.cx, BADGE.cy, BADGE.r), K.red) +
      stroke(BADGE_X, K.paper, 1.6),
  ),
  malattia: svg(stroke(THERMO) + flat(MERCURY, K.red) + stroke(TICKS, INK, 1.6)),
};
