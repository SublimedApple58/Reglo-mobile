import { BRAND_TINTS } from './brand';

/**
 * Piano 020 fase 6 (Tiziano 18/12/2026) — avatar senza foto «come Airbnb»:
 * una sola iniziale (del nome) su un tondo a tinta TENUE, scelta dalla persona
 * (stesso id = stessa tinta ovunque: Agenda, roster, Road, profilo, notifiche).
 * Iniziale nella stessa tinta scura. Niente blu né rosa; il lime è quello del
 * marchio (`brandSoft`) col verde scuro `onBrand`, mai col nero.
 */
export type FaceTint = { bg: string; ink: string };

export const FACE_TINTS: readonly FaceTint[] = [
  { bg: '#FFE1CF', ink: '#9A4A1F' }, // pesca
  { bg: '#F6E7C8', ink: '#7D5A12' }, // senape
  { bg: '#DDEEDC', ink: '#2D6340' }, // salvia
  { bg: BRAND_TINTS.brandSoft, ink: BRAND_TINTS.onBrand }, // lime del marchio
  { bg: '#FBE3C7', ink: '#8F4E12' }, // ambra
  { bg: '#E9E6D3', ink: '#5B5A2A' }, // oliva
  { bg: '#F3E2D6', ink: '#7A4A2E' }, // terra
];

/** FNV-1a: distribuisce bene anche id e nomi simili. */
function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** Tinta della persona: dall'id utente (o, senza id, dal nome). */
export function faceTintOf(key: string | null | undefined): FaceTint {
  return FACE_TINTS[fnv1a((key ?? '').trim().toLowerCase()) % FACE_TINTS.length];
}

/** L'iniziale del nome, come Airbnb («Andrea Romano» → «A»). */
export function faceInitialOf(name: string | null | undefined): string {
  const first = (name ?? '').trim().split(/\s+/)[0] ?? '';
  return (first[0] ?? '·').toLocaleUpperCase('it-IT');
}
