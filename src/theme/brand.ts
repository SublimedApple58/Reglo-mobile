/**
 * COLORE BRAND — l'unico valore da cambiare (Tiziano, 14/12/2026 notte).
 *
 * Tutta l'app legge il colore del marchio da qui, attraverso `V2.brand` e le tinte derivate di `v2.ts`
 * (`brandEdge`, `brandSoft`, `onBrand`, `brandInk`): cambiando `BRAND` cambiano insieme riempimenti, pallini,
 * badge, CTA «brand», tracciati e il testo che ci sta sopra. Le tinte sono CALCOLATE (stessa tinta, saturazione
 * e luminosità spostate come nel lime di partenza), mai scritte a mano.
 *
 * Restano fuori (non si possono legare a un valore): le immagini con il colore dentro (PNG, icone 3D) e le scelte
 * dell'utente fra i colori dell'Agenda (`agendaColors.ts`, dove «Lime» è un colore di categoria, non il marchio).
 * L'elenco aggiornato è in `docs/design-system.md` §1.1.
 */
export const BRAND = '#C8F169';

type Hsl = { h: number; s: number; l: number };

function hexToHsl(hex: string): Hsl {
  const n = hex.replace('#', '');
  const r = parseInt(n.slice(0, 2), 16) / 255;
  const g = parseInt(n.slice(2, 4), 16) / 255;
  const b = parseInt(n.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s, l };
}

function hslToHex({ h, s, l }: Hsl): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] =
    h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const to = (v: number) =>
    Math.round(Math.min(1, Math.max(0, v + m)) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`.toUpperCase();
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Le tinte del marchio calcolate da un colore base (proporzioni misurate sul lime #C8F169). */
export function brandTints(base: string) {
  const { h, s, l } = hexToHsl(base);
  return {
    /** Il colore pieno: solo come RIEMPIMENTO. */
    brand: base.toUpperCase(),
    /** Un po' più scuro: l'anello di un pallino brand su fondo chiaro. */
    brandEdge: hslToHex({ h: (h + 1.6) % 360, s: clamp(s * 0.698), l: clamp(l * 0.76) }),
    /** Chiaro (a metà strada verso il bianco): fondo di un'etichetta o di un dato in luce. */
    brandSoft: hslToHex({ h, s, l: clamp(l + (1 - l) * 0.5) }),
    /** Contenuto sopra il brand e testo sul brand chiaro: la stessa tinta, scura (mai nero, mai bianco). */
    onBrand: hslToHex({ h: (h + 3.9) % 360, s: clamp(s * 0.943), l: 0.198 }),
  };
}

/** Il colore con trasparenza (`rgba`), per tracciati e aloni. */
export function withAlpha(hex: string, alpha: number): string {
  const n = hex.replace('#', '');
  return `rgba(${parseInt(n.slice(0, 2), 16)},${parseInt(n.slice(2, 4), 16)},${parseInt(n.slice(4, 6), 16)},${alpha})`;
}

export const BRAND_TINTS = brandTints(BRAND);
