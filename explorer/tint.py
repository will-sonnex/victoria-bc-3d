"""`python explorer/tint.py PLACE ...`: how the ground is coloured, from the description alone, for a place that has no picture of it: PLACE/colours/I_K.webp for each tile, and colours/city.png of the first PLACE, the land from afar.
Every word for a sort of ground has a colour here, chosen by hand: a guess, a little uneven so that a lawn isn't a sheet of paint. colours.py does the same after pictures of tiles next door, if there are any."""
import glob
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

SIDE, PAD, STEP = 336, 8, 1.25; J = lambda f: json.load(open(f))
OF = {"grass": "#66733f", "meadow": "#8a8350", "earth": "#6d6048", "woods": "#4f5534", "gravel": "#8b8477", "sand": "#a89a7c", "beach": "#a89a7c", "rock": "#80796c", "yard": "#7f7a6e", "driveway": "#87837a", "paving": "#8f877b", "parking lot": "#62625f", "rubber": "#6b6a72", "sidewalk": "#99958b", "path": "#968a73", "water": "#33474a", "dock": "#857868", "road": "#5b5b59"}          # later ones lie on top
KINDS = list(OF); lin = lambda c: (c / 255.) ** 2.2; RGB = lin(np.array([[int(h[i:i + 2], 16) for i in (1, 3, 5)] for h in OF.values()], float)); BEND = 3.4667          # the same sums as in player/shaders.js


def coded(c):                                                # three greys, one above the other: how bright, and how blue and red against that
    y = c @ np.array([.299, .587, .114]); b, r = (c[..., 2] - y) / 1.772, (c[..., 0] - y) / 1.402; b, r = (128 + 127 / BEND * np.arcsinh(v * 16 / 127) for v in (b, r)); return np.concatenate([y, b, r]).round().clip(0, 255).astype("u1")


def painted(tiles, west, north):
    im = Image.new("L", (SIDE, SIDE), 0); d = ImageDraw.Draw(im); P = lambda r: [((x - west) / STEP + PAD, (z - north) / STEP + PAD) for x, z in r]
    for s in sorted((s for t in tiles for s in t["surfaces"]), key=lambda s: KINDS.index(s["is"]) if s["is"] in OF else 0):
        m = Image.new("1", im.size); q = ImageDraw.Draw(m); [q.polygon(P(r), fill=0 if i else 1) for i, r in enumerate(s["rings"]) if len(r) > 2]; im.paste(KINDS.index(s["is"]) if s["is"] in OF else 0, (0, 0), m)
    dice = np.random.default_rng(abs(int(west)) * 7919 + abs(int(north))); rough = sum(gaussian_filter(dice.standard_normal((SIDE, SIDE)), s) * s * a for s, a in ((2, .10), (9, .13), (30, .10)))
    c = RGB[np.asarray(im)] * (1 + rough[..., None] * np.array([1.1, 1, .8])); return np.clip(np.stack([gaussian_filter(c[..., q], 1.2) for q in range(3)], -1), 0, 1) ** (1 / 2.2) * 255


if __name__ == "__main__":
    places = sys.argv[1:]; every = {(p, os.path.basename(f)[:-5]): J(f) for p in places for f in sorted(glob.glob(f"{p}/tiles/*.json"))}; by = {n: t for (_, n), t in every.items()}; far = f"{places[0]}/afar.json"; A = J(far) if os.path.exists(far) else None
    if A: H = np.array(A["rows"], float) / 10; E = A["every"]; land = RGB[KINDS.index("grass")] * .5 + RGB[KINDS.index("woods")] * .5; C = np.where((H[:-1, :-1] < .3)[..., None], RGB[KINDS.index("water")], land) ** (1 / 2.2) * 255
    for (p, n), t in every.items():
        i, k = map(int, n.split("_")); h = t["heights"]; c = painted([by[m] for a in (-1, 0, 1) for b in (-1, 0, 1) if (m := f"{i + a}_{k + b}") in by], h["west"], h["north"]); os.makedirs(f"{p}/colours", exist_ok=True); Image.fromarray(coded(c)).convert("RGB").save(f"{p}/colours/{n}.webp", quality=82, method=6)
        if A:                                                # and once more in few dots, for the land from afar
            z, x, w = round((h["north"] - A["north"]) / E), round((h["west"] - A["west"]) / E), int(E / STEP); q = c[PAD:-PAD, PAD:-PAD]; s = q.shape[0] // w; q = q.reshape(s, w, s, w, 3).mean((1, 3)); a, b = max(z, 0), max(x, 0); o = C[a:max(z + s, 0), b:max(x + s, 0)]; o[:] = q[a - z:, b - x:][:o.shape[0], :o.shape[1]]
    if A: Image.fromarray(C.round().clip(0, 255).astype("u1")).save(f"{places[0]}/colours/city.png")
    print(len(every), "tiles painted" + (", and the land from afar" if A else ""))
