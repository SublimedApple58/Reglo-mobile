"""Fiat 500 rossa (PNG trasparente) -> le altre 9 tinte auto-<colore>{,@2x,@3x}.png.

python3 -I scripts/auto500-colori.py assets/icons3d-ai/auto@3x.png assets/icons3d-ai
(piano 021 fase 8, 19/12/2026). Come `auto-colori.py` per la vecchia auto: la carrozzeria
(rosso saturo + riflessi e bordi scuri collegati) prende il colore del veicolo tenendo luci e
ombre; cromature, fari, interni, gomme e lo stemma restano com'erano. La rossa e' l'originale
(`auto.png`), non si riscrive.
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGBA')
arr = np.asarray(im).astype(np.float32) / 255.0
a, alpha = arr[..., :3], arr[..., 3]
hsv = np.asarray(im.convert('RGB').convert('HSV')).astype(np.float32)
hh, ss, vv = hsv[..., 0], hsv[..., 1], hsv[..., 2]
fg = alpha > 0.5
red = ((hh <= 14) | (hh >= 245)) & (ss >= 110) & (vv >= 50) & fg
red = ndimage.binary_opening(red, iterations=1)
lab, n = ndimage.label(red)
sizes = ndimage.sum(red, lab, range(1, n + 1))
body = np.isin(lab, [i + 1 for i, sz in enumerate(sizes) if sz > 0.003 * sizes.max()])
soft = ((hh <= 18) | (hh >= 238)) & (ss >= 70) & (vv >= 15) & fg
body = ndimage.binary_propagation(body, mask=soft | body)
bodyw = ndimage.gaussian_filter(body.astype(np.float32), 0.8)
v = a.max(2)
factor = v / max(float(np.median(v[body])), 1e-6)

TARGETS = {
    'bianco': (243, 240, 236, 0.55), 'argento': (212, 213, 214, 0.7), 'grigio': (145, 147, 149, 0.9),
    'nero': (62, 62, 64, 1.0), 'arancio': (232, 112, 40, 1.0), 'giallo': (240, 190, 40, 1.0),
    'verde': (52, 150, 100, 1.0), 'azzurro': (90, 176, 212, 1.0), 'blu': (36, 70, 140, 1.0),
}
W, H = im.size
for name, (r, g, b, k) in TARGETS.items():
    f = 1 + k * (factor - 1)
    col = np.stack([np.full(v.shape, r / 255), np.full(v.shape, g / 255), np.full(v.shape, b / 255)], -1) * f[..., None]
    rgb = a * (1 - bodyw[..., None]) + col * bodyw[..., None]
    img = Image.fromarray((np.dstack([np.clip(rgb, 0, 1), alpha]) * 255).round().astype(np.uint8), 'RGBA')
    img.save(f'{out}/auto-{name}@3x.png', optimize=True)
    pre = img.convert('RGBa')  # alfa premoltiplicato: niente aloni scalando
    for scale, suf in ((2, '@2x'), (1, '')):
        pre.resize((W * scale // 3, H * scale // 3), Image.LANCZOS).convert('RGBA').save(f'{out}/auto-{name}{suf}.png', optimize=True)
    print('ok', name)
