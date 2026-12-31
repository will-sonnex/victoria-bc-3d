"""`python explorer/colours.py PLACE FROM,FROM`: the tint of the ground for tiles that have no picture of it: PLACE/colours/I_K.webp, as the others have it (three greys, one above the other: how bright, and how blue and how red against that, bent so that weak colours have most of the steps; 1.25 m a dot, 10 m past each edge). Guessed: every sort of ground gets
the colour it has on average on the tiles of FROM, a little uneven, and softened as those are. It also takes the land into FROM's afar.json and colours/city.png, where they don't reach that far."""
import glob
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter

PLACE, FROM = sys.argv[1], sys.argv[2].split(","); J = lambda f: json.load(open(f)); SIDE, PAD, STEP = 336, 8, 1.25; os.makedirs(f"{PLACE}/colours", exist_ok=True)
KINDS = ["grass", "earth", "gravel", "driveway", "paving", "parking lot", "rubber", "sidewalk", "path", "water", "dock", "road"]
def which(tiles, west, north):                               # what lies at each dot: numbers of KINDS, 255 where nobody says
    im = Image.new("L", (SIDE, SIDE), 255); d = ImageDraw.Draw(im)
    for k, kind in enumerate(KINDS):
        for t in tiles:
            for s in t["surfaces"]:
                if s["is"] != kind: continue
                P = lambda r: [((x - west) / STEP + PAD, (z - north) / STEP + PAD) for x, z in r]
                if len(s["rings"]) == 1: d.polygon(P(s["rings"][0]), fill=k); continue
                m = Image.new("1", im.size); q = ImageDraw.Draw(m); [q.polygon(P(r), fill=0 if i else 1) for i, r in enumerate(s["rings"])]; im.paste(k, (0, 0), m)
    return np.asarray(im)
lin = lambda c: (c / 255.) ** 2.2; back = lambda c: np.clip(c, 0, 1) ** (1 / 2.2) * 255
BEND = 3.4667          # the same sums as in player/shaders.js, there and back
def seen(f):
    c = np.asarray(Image.open(f).convert("L")).astype("f4"); y, b, r = (c[i * SIDE:(i + 1) * SIDE] for i in range(3)); b, r = (127 / 16 * np.sinh((v - 128) / 127 * BEND) for v in (b, r)); return np.clip(np.stack([y + 1.402 * r, y - .344 * b - .714 * r, y + 1.772 * b], -1), 0, 255)
def coded(c):
    y = c @ np.array([.299, .587, .114]); b, r = (c[..., 2] - y) / 1.772, (c[..., 0] - y) / 1.402; b, r = (128 + 127 / BEND * np.arcsinh(v * 16 / 127) for v in (b, r)); return np.concatenate([y, b, r]).round().clip(0, 255).astype("u1")
S, N = np.zeros((len(KINDS), 3)), np.zeros(len(KINDS))
for p in FROM:
    for f in sorted(glob.glob(f"{p}/tiles/*.json"))[::4]:
        t = J(f); c = seen(f"{p}/colours/{t['tile']}.webp"); w = which([t], t["heights"]["west"], t["heights"]["north"])
        for k in range(len(KINDS)): m = w == k; S[k] += lin(c[m]).sum(0); N[k] += m.sum()
MEAN = S / np.maximum(N, 1)[:, None]; MEAN[N < 50] = MEAN[KINDS.index("path")]; print({k: [round(float(v)) for v in back(MEAN[i])] for i, k in enumerate(KINDS)})
mine = {os.path.basename(f)[:-5]: J(f) for f in glob.glob(f"{PLACE}/tiles/*.json")}; every = {**{os.path.basename(f)[:-5]: f for p in FROM for f in glob.glob(f"{p}/tiles/*.json")}}
for n, t in sorted(mine.items()):
    i, k = map(int, n.split("_")); round_ = [mine[m] if m in mine else J(every[m]) for a in (-1, 0, 1) for b in (-1, 0, 1) for m in [f"{i + a}_{k + b}"] if m in mine or m in every]; w = which(round_, t["heights"]["west"], t["heights"]["north"]); c = np.concatenate([MEAN, [MEAN[KINDS.index("grass")]]])[np.minimum(w, len(KINDS))]
    r = np.random.default_rng(abs(hash((i, k, 7))) % 2 ** 32); rough = sum(gaussian_filter(r.standard_normal((SIDE, SIDE)), s) * s * a for s, a in ((2, .10), (9, .13), (30, .10))); c = c * (1 + rough[..., None] * np.array([1.1, 1, .8])); c = back(np.stack([gaussian_filter(c[..., q], 1.2) for q in range(3)], -1))
    Image.fromarray(coded(c)).convert("RGB").save(f"{PLACE}/colours/{n}.webp", quality=82, method=6)
print(len(mine), "tiles painted")
# the land from afar: as far as these tiles go and 1200 m round them. Their own heights where they are. Past what anybody knows it goes on as it is at the nearest spot that somebody does, sea or land, ever smoother: guessed
A = J(f"{FROM[0]}/afar.json"); E = A["every"]; R = np.array(A["rows"], "f4") / 10; C = np.asarray(Image.open(f"{FROM[0]}/colours/city.png").convert("RGB")); W, NO = A["west"], A["north"]
if "measured" in A:                                          # it was carried on before: begin again with what was measured
    w, n, cols, rows = A["measured"]; a, b = round((n - NO) / E), round((w - W) / E); R, C, W, NO = R[a:a + rows, b:b + cols], C[a:a + rows - 1, b:b + cols - 1], w, n
box_ = [W, NO, R.shape[1], R.shape[0]]; edges = lambda q, f, more: f(t["heights"][q] for t in mine.values()) + more
left, top, right, low = (max(0, math.ceil(v / E)) for v in (W - edges("west", min, -1200), NO - edges("north", min, -1200), edges("west", max, 1600) - W - (R.shape[1] - 1) * E, edges("north", max, 1600) - NO - (R.shape[0] - 1) * E)); pad = ((top, low), (left, right))
known = np.pad(np.ones(R.shape, bool), pad); seen_ = np.pad(np.ones(C.shape[:2], bool), pad); R, C = np.pad(R, pad), np.pad(C, (*pad, (0, 0))); W, NO = W - left * E, NO - top * E; SEA = np.median(C[(R[:-1, :-1] < -3) & seen_], 0); LAND = np.median(C[(R[:-1, :-1] > 2) & seen_], 0)
for t in mine.values():
    h = t["heights"]; H = np.array(h["rows"], "f4"); k = E // h["every"]; a, b = round((h["north"] - NO) / E), round((h["west"] - W) / E); q = H[::k, ::k]; R[a:a + q.shape[0], b:b + q.shape[1]] = q; known[a:a + q.shape[0], b:b + q.shape[1]] = True
    p = seen(f"{PLACE}/colours/{t['tile']}.webp")[PAD:-PAD, PAD:-PAD].reshape(20, 16, 20, 16, 3).mean((1, 3)); at_ = C[a:a + 20, b:b + 20]; new = ~seen_[a:a + 20, b:b + 20]; at_[new] = np.where((R[a:a + 20, b:b + 20] < .3)[..., None], SEA, p)[new].round(); seen_[a:a + 20, b:b + 20] = True
off, near = distance_transform_edt(~known, return_indices=True); G = R[tuple(near)]; coast = next((f for p in (PLACE, *FROM) for f in [f"{p}/coast.json"] if os.path.exists(f)), None)
if coast:                                                    # a line of the shore says what's land out there, and the nearest height only how high
    im = Image.new("1", (R.shape[1], R.shape[0])); d = ImageDraw.Draw(im)
    for q in J(coast)["land"]: [d.polygon([((x - W) / E, (z - NO) / E) for x, z in r], fill=0 if n else 1) for n, r in enumerate(q["rings"])]
    dry = np.asarray(im); shore = distance_transform_edt(dry) * E; hill = np.maximum(gaussian_filter(np.maximum(G, 1.5), 6), 2); G = np.where(known, G, np.where(dry, np.minimum(hill, 1.2 + shore * .06), np.maximum(-1 - distance_transform_edt(~dry) * E * .03, -17.5)))
soft = G.copy()
if not coast:
    for s in (2, 5, 12): soft = np.where(off > s * .8, gaussian_filter(np.where(known, R, soft), s), soft)
R = np.where(known, R, np.where(np.abs(soft) < .6, np.sign(soft) * .6 - .1, soft)); r = np.random.default_rng(5); un = 1 + sum(gaussian_filter(r.standard_normal(C.shape[:2]), s) * s * a for s, a in ((1, .05), (6, .08))); C[~seen_] = np.where((R[:-1, :-1] < .3)[..., None], SEA, LAND * un[..., None]).clip(0, 255).round()[~seen_]
what = A["what"].split(" Past ")[0].rstrip(); rows = ",\n".join(json.dumps([int(v) for v in np.round(r * 10)], separators=(",", ":")) for r in R)
open(f"{FROM[0]}/afar.json", "w").write(f'{{ "what": {json.dumps(what + " Past what was measured it goes on as it is at the nearest spot that was: guessed. `measured`: the part that was, west, north, and how many each way")},\n "west": {W}, "north": {NO}, "every": {E}, "measured": {json.dumps(box_)}, "rows": [\n{rows}\n]}}\n'); Image.fromarray(C).save(f"{FROM[0]}/colours/city.png"); print("land from afar:", R.shape, W, NO, "measured", box_)
