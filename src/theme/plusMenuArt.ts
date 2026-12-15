/**
 * Piano 010 — icone del menu nativo del «+» della barra dell'istruttore.
 * Icone a linea come quelle di Airbnb (design system §1.6): griglia 24, tratto
 * 1,5 (misurato sulle icone di Airbnb: 4,5 px a @3x), punte e angoli tondi,
 * forme semplici, monocromatiche, nessun riempimento colorato. Approvate da
 * Tiziano il 15/12/2026 (tavola 08 in /tmp/hiro-anteprime/tabbar-linear): le
 * colorate di prima stonavano con il design system alla Airbnb.
 *
 * In UIMenu vanno come PNG a rendering TEMPLATE: prendono il colore del testo di
 * sistema (anche in modalità scura). `scripts/build-plus-menu-icons.ts` li scrive
 * in `plusMenuIcons.ts`. Modulo puro (solo stringhe).
 */

export type PlusMenuIconKey = 'guida' | 'gruppo' | 'esame' | 'teoria' | 'blocca' | 'malattia';
export const PLUS_MENU_ICON_KEYS: PlusMenuIconKey[] = ['guida', 'gruppo', 'esame', 'teoria', 'blocca', 'malattia'];

const C = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const R = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;

/** Nero delle icone a linea (`#222`); nel menu conta solo la forma (template). */
const INK = '#222222';
const W = 1.5;

const line = (d: string) =>
  `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${W}" stroke-linecap="round" stroke-linejoin="round"/>`;
const svg = (inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">${inner}</svg>`;
/** Maschera che apre il tratto sotto una forma (in template il bianco non esiste). */
const cut = (id: string, shape: string) =>
  `<defs><mask id="${id}"><rect width="24" height="24" fill="#fff"/>${shape}</mask></defs>`;

/* Guida: auto di lato, muso a destra. */
const CAR =
  'M5 17H3.6C3 17 2.5 16.5 2.5 15.9V13.3C2.5 12.6 2.9 12.1 3.5 11.9L5.7 11.1L8.1 8.2C8.5 7.7 9.1 7.5 9.7 7.5H13.6C14.2 7.5 14.8 7.7 15.2 8.2L17.8 11.1L20.3 11.6C21 11.8 21.5 12.4 21.5 13.1V15.9C21.5 16.5 21 17 20.4 17H19M9 17H15';
const CLIP = R(9, 3, 6, 3, 1);

export const PLUS_MENU_ICON: Record<PlusMenuIconKey, string> = {
  guida: svg(line(CAR) + line('M5.7 11.1H17.8M12 7.5V11.1') + line(C(7, 17, 2)) + line(C(17, 17, 2))),
  // Guida di gruppo: due persone.
  gruppo: svg(
    line(C(9, 8.2, 3.2)) +
      line('M3 19.5C3 16.2 5.7 13.8 9 13.8S15 16.2 15 19.5') +
      line(C(16.6, 8.8, 2.5)) +
      line('M17.3 14C19.6 14.3 21 16.4 21 19'),
  ),
  // Esame: cartellina con la spunta (il bordo si apre sotto il fermaglio).
  esame: svg(
    cut('c', `<path d="${CLIP}" fill="#000"/>`) +
      `<g mask="url(#c)">${line(R(5, 4.5, 14, 16.5, 2))}</g>` +
      line(CLIP) +
      line('M9 13.2L11.2 15.4L15.2 11'),
  ),
  // Lezione teorica: lavagna sul cavalletto col segnale di pericolo.
  teoria: svg(line(R(3, 4, 18, 12, 1.5)) + line('M7.5 16L6.2 20.5M16.5 16L17.8 20.5') + line('M12 7.3L15.2 12.8H8.8Z')),
  // Blocca un orario: orologio con la × (il bordo si apre attorno alla ×).
  blocca: svg(
    cut('m', '<circle cx="18.2" cy="18.2" r="4.2" fill="#000"/>') +
      `<g mask="url(#m)">${line(C(11, 11.5, 8))}</g>` +
      line('M11 7.5V11.5L13.8 13.2') +
      line('M16.4 16.4L20 20M20 16.4L16.4 20'),
  ),
  // Malattia: termometro con le tacche.
  malattia: svg(
    line('M8.3 14.1V5.3A2.2 2.2 0 0 1 12.7 5.3V14.1A4 4 0 1 1 8.3 14.1Z') +
      line('M10.5 10V17.4') +
      line('M15.8 6H17.8M15.8 9H17.8M15.8 12H17.8'),
  ),
};
