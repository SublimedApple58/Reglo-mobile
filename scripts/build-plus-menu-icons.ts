/**
 * Piano 010 — genera le icone del menu nativo del «+» da `src/theme/plusMenuArt.ts`.
 *
 *   npx tsx scripts/build-plus-menu-icons.ts
 *
 * Scrive `src/theme/plusMenuIcons.ts`: un PNG @3x (22 pt = 66 px) in base64 per
 * voce. Le immagini viaggiano nel bundle JS (aggiornabili via OTA) e il modulo
 * `tab-menu` le mostra a rendering template: prendono il colore del testo di sistema.
 * Il rasterizzatore è `sharp` del repo web, come `build-tab-icons.ts`.
 */
import { createRequire } from 'node:module';
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { PLUS_MENU_ICON, PLUS_MENU_ICON_KEYS } from '../src/theme/plusMenuArt';

const root = path.resolve(__dirname, '..');
const webCandidates = [path.resolve(root, '../reglo'), path.resolve(root, '../../reglo')];
const web = webCandidates.find((p) => existsSync(path.join(p, 'node_modules/sharp')));
if (!web) {
  console.error('sharp non trovato: serve il repo web con node_modules in', webCandidates.join(' o '));
  process.exit(1);
}
type Sharp = (input: Buffer, opts?: { density?: number }) => {
  resize: (w: number, h: number) => { png: () => { toBuffer: () => Promise<Buffer> } };
};
const sharp = createRequire(path.join(web, 'package.json'))('sharp') as Sharp;

const SIZE = 22;
const SCALE = 3;

async function main() {
  const lines: string[] = [];
  for (const key of PLUS_MENU_ICON_KEYS) {
    const px = SIZE * SCALE;
    const png = await sharp(Buffer.from(PLUS_MENU_ICON[key]), { density: 72 * SCALE * 4 }).resize(px, px).png().toBuffer();
    lines.push(`  ${key}: '${png.toString('base64')}',`);
  }
  const file = path.join(root, 'src/theme/plusMenuIcons.ts');
  writeFileSync(
    file,
    `/* File generato da scripts/build-plus-menu-icons.ts (da src/theme/plusMenuArt.ts): non modificare a mano. */\n` +
      `import type { PlusMenuIconKey } from './plusMenuArt';\n\n` +
      `/** PNG @${SCALE}x (${SIZE} pt) in base64 delle voci del menu del «+». */\n` +
      `export const PLUS_MENU_ICON_SCALE = ${SCALE};\n` +
      `export const PLUS_MENU_ICON_PNG: Record<PlusMenuIconKey, string> = {\n${lines.join('\n')}\n};\n`,
  );
  console.log(`scritto ${path.relative(root, file)} (${PLUS_MENU_ICON_KEYS.length} icone)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
