"""
Ritaglia un PNG trasparente (uscita @3x di `scontorna.py`, meglio a --pt alto) al contorno dell'oggetto
e scrive 1x/@2x/@3x alla misura voluta, ridimensionando in alfa premoltiplicato (niente alone).

Piano 015 (16/12/2026): le icone in stile Airbnb riempiono il loro quadrato come quelle di prima.

Uso:
  python3 ritaglia.py sorgente@3x.png assets/vita/esame --lato 96            # quadrato 96/192/288
  python3 ritaglia.py sorgente@3x.png assets/quiz3d/calendario --lato 128 --libero   # proporzioni dell'oggetto
  --margine 0.04 = aria attorno all'oggetto (frazione del lato), --solo1x = un solo file (es. capitoli 256).
"""
import argparse

import numpy as np
from PIL import Image

p = argparse.ArgumentParser()
p.add_argument("sorgente")
p.add_argument("uscita", help="percorso senza estensione")
p.add_argument("--lato", type=int, required=True, help="lato 1x in px (il lato lungo se --libero)")
p.add_argument("--libero", action="store_true", help="non portare a quadrato")
p.add_argument("--margine", type=float, default=0.04)
p.add_argument("--solo1x", action="store_true")
a = p.parse_args()

im = Image.open(a.sorgente).convert("RGBA")
al = np.asarray(im)[:, :, 3]
ys, xs = np.nonzero(al > 8)
c = im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
m = int(round(max(c.size) * a.margine))
if a.libero:
    W, H = c.width + 2 * m, c.height + 2 * m
else:
    W = H = max(c.size) + 2 * m
canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
canvas.paste(c, ((W - c.width) // 2, (H - c.height) // 2))


def premul_resize(img: Image.Image, size):
    arr = np.asarray(img).astype(np.float64) / 255.0
    rgb, alpha = arr[:, :, :3] * arr[:, :, 3:4], arr[:, :, 3]
    out = []
    for ch in range(3):
        out.append(np.asarray(Image.fromarray((rgb[:, :, ch] * 255).astype(np.float32), "F").resize(size, Image.LANCZOS)))
    A = np.asarray(Image.fromarray((alpha * 255).astype(np.float32), "F").resize(size, Image.LANCZOS))
    A = np.clip(A, 0, 255)
    safe = np.where(A > 0.5, A, 1)
    rgb2 = [np.clip(o / safe * 255, 0, 255) for o in out]
    res = np.dstack(rgb2 + [A]).astype(np.uint8)
    res[A <= 0.5] = 0
    return Image.fromarray(res, "RGBA")


long_side = max(W, H)
for k, suf in ([(1, "")] if a.solo1x else [(1, ""), (2, "@2x"), (3, "@3x")]):
    L = a.lato * k
    size = (max(1, round(W * L / long_side)), max(1, round(H * L / long_side)))
    premul_resize(canvas, size).save(f"{a.uscita}{suf}.png", optimize=True)
    print("ok", f"{a.uscita}{suf}.png", size)
