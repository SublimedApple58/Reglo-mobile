# REG-801 — anteprime e asset provvisori (29/11/2026)

Copia di `/tmp/hiro-anteprime/reg-801/` (che un riavvio cancella). Decisioni di
Tiziano sulle anteprime: `reglo/plans/road/011-road-gruppo.md` › «Decisioni anteprime 29/11».

- `scatti/` — le 15 schermate approvate o da rivedere + `16-tavola-icone.png`.
- `proto/` — prototipo HTML: `python3 build.py` genera `index.html`, `node shot.mjs [01,09,…]`
  rifà gli scatti. ⚠️ I percorsi dentro `build.py` / `shot.mjs` puntano a
  `/tmp/hiro-anteprime/reg-801/` (icone, moto, output) e a Playwright del worktree web:
  per rigenerare, ricopia questa cartella lì o aggiorna i percorsi.
- `proto/moto/` — moto 3D 3/4 ricolorate dalla rossa (`assets/icons3d-ai/moto@3x.png`)
  con `proto/moto_colori.py`: rosso, verde, arancio, giallo, grigio, bianco, nero.
- `icone/` — esercizi del piazzale (`yard-<chiave>.png`, `@2x`, `@3x`, `-orig`):
  slalom, otto (rifatta), frenata = definitive; equilibrio e partenza = VECCHIE, da
  rigenerare. Prompt pronti: `prompt-equilibrio.txt` (sassi impilati),
  `prompt-partenza.txt` (bandierine verde e rossa incrociate), `prompt-hero.txt`
  (illustrazione clay del piazzale; terza reference `ref3-moto.png`). `stile.txt`,
  `ref1.png`, `ref2.png` = blocco STILE e reference del design system §0.9.

Niente di tutto questo è ancora nell'app: gli asset entrano in `assets/` solo
all'implementazione, dopo l'ok di Tiziano.
