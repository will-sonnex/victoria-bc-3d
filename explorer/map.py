"""`python explorer/map.py PLACE,PLACE DATA`: the map in the explorer (M): once/map.webp, north up, 3 m a dot, and once/map.json: where it lies, and the names of streets with where to write them. Painted from the descriptions alone.
What nobody has described yet is only land and sea there, from the place's afar.json, and paler."""
import glob
import json
import math
import os
import re
import sys

import numpy as np
from PIL import Image, ImageDraw

PLACES, DATA = sys.argv[1].split(","), sys.argv[2]; STEP, FINE, PAD = 3, 3, 400; J = lambda f: json.load(open(f)); index = J(f"{DATA}/tiles/index.json"); want = set(index["tiles"]); first, T = index["first"], index["size"]
at = {n: tuple(first[q] + int(v) * T for q, v in enumerate(n.split("_"))) for n in want}; X0, Z0 = (min(v[q] for v in at.values()) - PAD for q in (0, 1)); X1, Z1 = (max(v[q] for v in at.values()) + T + PAD for q in (0, 1)); W, H = round((X1 - X0) / STEP), round((Z1 - Z0) / STEP); k = FINE / STEP
LAND, SEA = "#ebe6da", "#a6c6d6"; KIND = {"grass": "#cddbb2", "earth": "#ddd9b6", "gravel": "#e4dcc6", "path": "#f6f2e6", "paving": "#e2dccf", "parking lot": "#dcd6ca", "sidewalk": "#e6e1d6", "driveway": "#e6e1d6", "dock": "#c3ae90", "rubber": "#c5cfb0", "water": SEA, "road": "#ffffff"}; ORDER = ["grass", "earth", "gravel", "driveway", "paving", "parking lot", "rubber", "sidewalk", "path", "water", "dock", "road"]
# land and sea everywhere first, coarse
A = J(f"{PLACES[0]}/afar.json"); R = np.array(A["rows"], "f4"); im = Image.fromarray(R).resize((R.shape[1] * 8, R.shape[0] * 8), Image.BICUBIC); a = np.asarray(im); e = A["every"] / 8; ix = np.clip(((X0 + (np.arange(W) + .5) * STEP - A["west"]) / e + 4).astype(int), 0, a.shape[1] - 1); iz = np.clip(((Z0 + (np.arange(H) + .5) * STEP - A["north"]) / e + 4).astype(int), 0, a.shape[0] - 1); land = a[iz][:, ix] > 1
coast = next((f"{p}/coast.json" for p in PLACES if os.path.exists(f"{p}/coast.json")), None)
if coast:                                                    # the shore as it is, where nothing else is known
    m = Image.new("1", (W, H)); q = ImageDraw.Draw(m); [q.polygon([((x - X0) / STEP, (z - Z0) / STEP) for x, z in r], fill=0 if n else 1) for p in J(coast)["land"] for n, r in enumerate(p["rings"])]; land = np.asarray(m)
rgb = lambda c: np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], "u1"); base = Image.fromarray(np.where(land[..., None], rgb("#dfe0d2"), rgb("#bdd3dd")).astype("u1")).resize((W * FINE, H * FINE), Image.BILINEAR); d = ImageDraw.Draw(base); P = lambda r: [((x - X0) * k, (z - Z0) * k) for x, z in r]
tiles = {n: (p, J(f"{p}/tiles/{n}.json")) for n in want for p in PLACES if os.path.exists(f"{p}/tiles/{n}.json")}
for n in want: x, z = at[n]; d.rectangle([*P([(x, z)])[0], *P([(x + T, z + T)])[0]], fill=LAND)
def paint(rings, fill):                                      # an area with holes: painted apart, as what's in a hole belongs to somebody else
    if len(rings) == 1: d.polygon(P(rings[0]), fill=fill); return
    pts = np.array(P(rings[0])); lo = np.floor(pts.min(0)).astype(int); hi = np.ceil(pts.max(0)).astype(int) + 1; m = Image.new("1", tuple(int(v) for v in hi - lo)); q = ImageDraw.Draw(m)
    for i, r in enumerate(rings): q.polygon([(x - lo[0], z - lo[1]) for x, z in P(r)], fill=0 if i else 1)
    base.paste(fill, (int(lo[0]), int(lo[1])), m)
for kind in ORDER:
    for p, t in tiles.values():
        for s in t["surfaces"]:
            if s["is"] == kind: paint(s["rings"], KIND[kind])
for p, t in tiles.values():
    for b in t["bridges"]: d.line(P(b["way"]), fill="#ffffff" if b["is"] == "bridge" else KIND["dock"], width=max(2, round(b["wide"] * k)))
for p in PLACES:
    for f in glob.glob(f"{p}/houses/*_*.json"):
        if os.path.basename(f)[:-5] in want:
            for h in J(f)["houses"]:
                if not h.get("on"): d.polygon(P(h["outline"]), fill="#cbbfae", outline="#b3a693")
for f in [f for p in PLACES for f in glob.glob(f"{p}/buildings/*.json")]:
    b = J(f)
    for q in b["parts"]: d.polygon(P([(x + b["frame"][0], z + b["frame"][2]) for x, z in q["outline"]]), fill="#b89f86", outline="#a08870")
base.resize((W, H), Image.BOX).save(f"{DATA}/once/map.webp", quality=82, method=6)

# names of streets: where each runs straightest, and again every 900 m. How important: 2 for main roads, 1 for the others
runs, seen = {}, set()
for p in PLACES:
    for s in J(f"{p}/streets.json")["streets"] if os.path.exists(f"{p}/streets.json") else []:
        w = s["way"]; key = (s.get("name"), round(w[0][0]), round(w[0][1]), round(w[-1][0]), round(w[-1][1]))
        if s.get("name") and key not in seen: seen.add(key); runs.setdefault(s["name"], []).append((s["rank"], w))
inside = lambda x, z: f"{math.floor((x - first[0]) / T)}_{math.floor((z - first[1]) / T)}" in want; names = []
for name, l in runs.items():
    put = []; short = re.sub(r"\b(Street|Avenue|Road|Drive|Crescent|Place|Lane|Terrace)$", lambda m: {"Street": "St", "Avenue": "Ave", "Road": "Rd", "Drive": "Dr", "Crescent": "Cres", "Place": "Pl", "Lane": "Lane", "Terrace": "Terr"}[m[0]], name)
    for rank, w in sorted(l, key=lambda q: -math.dist(q[1][0], q[1][-1])):
        i = max(range(len(w) - 1), key=lambda i: math.dist(w[i], w[i + 1])); (ax, az), (bx, bz) = w[i], w[i + 1]; long = math.dist(w[i], w[i + 1]); x, z = (ax + bx) / 2, (az + bz) / 2
        if long < 25 or not inside(x, z) or any(math.hypot(x - u, z - v) < 900 for u, v in put): continue
        put.append((x, z)); t = math.atan2(bz - az, bx - ax); t = t - math.pi if t > math.pi / 2 else t + math.pi if t <= -math.pi / 2 else t; names.append([short, round(x), round(z), round(t, 2), rank, round(sum(math.dist(q[0], q[-1]) for _, q in l))])
names.sort(key=lambda q: (-q[4], -q[5], *q[:3])); json.dump(dict(west=X0, north=Z0, step=STEP, wide=W, high=H, streets=names), open(f"{DATA}/once/map.json", "w"), separators=(",", ":")); print(W, H, round(os.path.getsize(f"{DATA}/once/map.webp") / 1e3), "kB,", len(names), "names,", round(os.path.getsize(f"{DATA}/once/map.json") / 1e3), "kB")
