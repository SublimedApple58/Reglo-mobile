import pw from '/Users/tizianodifelice/Developer/reglo/reglo-worktrees/reg-801/node_modules/.pnpm/@playwright+test@1.58.2/node_modules/@playwright/test/index.js'; const { chromium } = pw;
import fs from 'fs';
const only = process.argv[2];
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1800, height: 1000 }, deviceScaleFactor: 2 });
await p.goto('file:///tmp/hiro-anteprime/reg-801/proto/index.html');
await p.waitForTimeout(600);
for (const line of fs.readFileSync('/tmp/hiro-anteprime/reg-801/proto/screens.txt', 'utf8').split('\n')) {
  const [name, id] = line.split('\t');
  if (only && !only.split(',').includes(name.slice(0, 2))) continue;
  await p.locator('#' + id).screenshot({ path: `/tmp/hiro-anteprime/reg-801/${name}.png` });
}
await b.close();
