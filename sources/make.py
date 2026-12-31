"""`python sources/make.py CACHE OUT [BESIDE ...]` (from the folder above): the tiles that get.py fetched into CACHE, as a first description of a new area: OUT/tiles, OUT/houses, OUT/streets.json. OUT needs a place.json first. BESIDE: places whose tiles lie next to them, OUT itself for one: heights are the same where they meet.
Only from open data and rules: nobody has looked at a photo yet, and everything says so under `known`. The same each time. What it can't know, it leaves plain:
sidewalks where the map has none, driveways, lamps, colours, what's in a shop. Reading photos comes after it (homes/)."""
import collections
import fcntl
import glob
import json
import math
import os
import re
import sys
import zlib

import numpy as np
import shapely
from scipy import ndimage as nd
from shapely.geometry import LineString, Point, Polygon, box, shape
import shapely.ops
from shapely.ops import unary_union

sys.path.insert(0, f"{os.path.dirname(os.path.abspath(__file__))}/homes")
import roofs  # noqa: E402

CACHE, OUT, *BESIDE = sys.argv[1:]; D = json.load(open(f"{CACHE}/map.json")); X0, Z0, X1, Z1 = D["box"]; T = 400; FIRST = json.load(open(f"{OUT}/place.json")); OX, OZ = FIRST["tile 0 0"]
r1, r2 = lambda v: round(float(v), 1), lambda v: round(float(v), 2); dice = lambda *q: np.random.default_rng(zlib.crc32(" ".join(map(str, q)).encode())); ways = lambda g, least: [l for l in getattr(g, "geoms", [g]) if l.geom_type == "LineString" and l.length > least]; parts = lambda g: [p for p in getattr(g, "geoms", [g]) if p.geom_type == "Polygon" and p.area > .05]
dtm, dsm = (np.load(f"{CACHE}/{k}.npy") for k in ("dtm", "dsm")); none = dtm < -100; dtm[none] = np.nan; dsm[dsm < -100] = np.nan; near = nd.distance_transform_edt(np.isnan(dtm), return_distances=False, return_indices=True); DRY = np.where(none, 0, dtm); FILL = dtm[tuple(near)]
of = lambda kind, **q: [(r, shape(r["shape"])) for r in D[kind] if all(r.get(k) in (v if isinstance(v, tuple) else (v,)) for k, v in q.items())]; union = lambda l: unary_union([g for g in l if not g.is_empty])
ALL = box(X0, Z0, X1, Z1)

def write(f, d, long):
    os.makedirs(os.path.dirname(f), exist_ok=True); dump = lambda v: json.dumps(v, separators=(",", ":"), ensure_ascii=False)
    with open(f, "w") as w: w.write("{\n" + ",\n".join(f' "{n}": ' + ("[\n  " + ",\n  ".join(map(dump, v)) + "\n ]" if n in long and v else dump(v)) for n, v in d.items()) + "\n}\n")

# ---- water, heights: the sea's floor falls away from the shore, 3 m at most
SEA = union([g for _, g in of("water", subtype="ocean")]).buffer(0); PONDS = [g for _, g in of("water", subtype=("pond", "water", "lake")) if g.geom_type == "Polygon" and g.area > 60]
yy, xx = np.mgrid[0:dtm.shape[0], 0:dtm.shape[1]]; wet = shapely.contains_xy(SEA, xx + X0 + .5, yy + Z0 + .5) if not SEA.is_empty else np.zeros(dtm.shape, bool); FILL = np.where(wet, np.minimum(np.where(none, 0, FILL), -.35 - np.minimum(nd.distance_transform_edt(wet) * .12, 2.65)), np.where(np.isnan(FILL), 0, np.maximum(FILL, .3))); SOFT = np.where(wet, FILL, nd.gaussian_filter(FILL, 1.2))
level = []
for g in PONDS:
    m = shapely.contains_xy(g.buffer(1.5), xx + X0 + .5, yy + Z0 + .5); y = float(np.percentile(FILL[m], 20)); level.append(y); b = shapely.contains_xy(g.buffer(-1), xx + X0 + .5, yy + Z0 + .5); SOFT[b] = np.minimum(SOFT[b], y - 1)
    if g.area < 900: b = shapely.contains_xy(g.buffer(4), xx + X0 + .5, yy + Z0 + .5); SOFT[b] = np.minimum(SOFT[b], y - .12)      # heights are 5 m apart: by a small one the ground would stick out of the water
def pick(x, z): return float(SOFT[min(max(int(z - Z0), 0), SOFT.shape[0] - 1), min(max(int(x - X0), 0), SOFT.shape[1] - 1)])
BESIDE = list(dict.fromkeys(BESIDE)); LOTS = {t for l in open(os.environ["LOTS"]) if l[:1] != "#" for t in l.split()[1:]} if os.environ.get("LOTS") else set(D["tiles"]); AGAIN = lambda p, t: os.path.realpath(p) == os.path.realpath(OUT) and t in LOTS      # never the tiles that this makes: which lot is made first mustn't matter, and between two lots the same lidar gives the same heights anyway
OLD = {t: f for p in BESIDE for f in glob.glob(f"{p}/tiles/*_*.json") if not AGAIN(p, t := os.path.basename(f)[:-5])}; ROWS = {}
def rows(i, k):
    """A tile's heights, every 5 m. On an edge or a corner that another place has already, they're that one's."""
    if (i, k) in ROWS: return ROWS[i, k]
    R = np.array([[pick(OX + i * T + a * 5, OZ + k * T + b * 5) for a in range(81)] for b in range(81)])
    for a, b in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, -1), (-1, 1), (1, 1)):
        f = OLD.get(f"{i + a}_{k + b}")
        if not f: continue
        q = np.array(json.load(open(f))["heights"]["rows"]); me = (slice(None) if not b else 0 if b < 0 else 80, slice(None) if not a else 0 if a < 0 else 80); you = (slice(None) if not b else 80 if b < 0 else 0, slice(None) if not a else 80 if a < 0 else 0); R[me] = q[you]
    ROWS[i, k] = np.round(R, 2); return ROWS[i, k]
TILES = [tuple(map(int, t.split("_"))) for t in D["tiles"]]
def height(x, z):
    i, k = math.floor((x - OX) / T), math.floor((z - OZ) / T)
    if (i, k) not in TILES: return pick(x, z)
    R = rows(i, k); u, v = (x - OX - i * T) / 5, (z - OZ - k * T) / 5; j, n = min(int(u), 79), min(int(v), 79); a, b = u - j, v - n; nw, se = R[n, j], R[n + 1, j + 1]
    return float(nw + (R[n, j + 1] - nw) * a + (se - R[n, j + 1]) * b if a > b else nw + (R[n + 1, j] - nw) * b + (se - R[n + 1, j]) * a)

# ---- streets, paths and what lies between them. The first that has a spot keeps it
WIDE = {"motorway": 14, "trunk": 14, "primary": 11, "secondary": 9.6, "tertiary": 8.6, "residential": 7.4, "unclassified": 7, "living_street": 6, "service": 4.6}; STREET = ("motorway", "trunk", "primary", "secondary", "tertiary", "residential", "unclassified", "living_street"); lines = lambda **q: [(r, g) for r, g in of("segment", **q) if g.geom_type in ("LineString", "MultiLineString")]
round_ = lambda g, by: g.buffer(by).buffer(-2 * by).buffer(by); HOUSES = [(r, g) for r, g in of("building") if g.geom_type == "Polygon" and g.area > 9 and not r.get("is_underground")]; built = union([g for _, g in HOUSES])
street = union([g.buffer(WIDE[r["class"]] / 2) for r, g in lines(**{"class": STREET})]); lane = union([g.buffer(1.5 if r.get("subclass") == "driveway" else 2.3) for r, g in lines(**{"class": "service"}) if r.get("subclass") != "parking_aisle"]); lots = union([g for _, g in of("infrastructure", **{"class": "parking"}) if g.geom_type == "Polygon"] + [g.buffer(3.2) for _, g in lines(subclass="parking_aisle")])
street = street.buffer(4).buffer(-4).difference(built.buffer(.3)).simplify(.12); wide = union([g.buffer(WIDE[r["class"]] / 2) for r, g in lines(**{"class": ("primary", "secondary", "tertiary")})]); foot = union([g.buffer(.9 if r.get("subclass") == "sidewalk" else 1.4 if r["class"] == "cycleway" else 1.1) for r, g in lines(**{"class": ("footway", "path", "cycleway", "pedestrian", "steps", "track")}) if r.get("subclass") != "crosswalk"])
walk = union([street.buffer(1.9, join_style="mitre").intersection(wide.buffer(2.6)).difference(street), union([g.buffer(.9) for _, g in lines(subclass="sidewalk")])]); play = union([g for _, g in of("land_use", **{"class": "playground"})]); pitch = [g for _, g in of("land_use", **{"class": "pitch"}) if g.geom_type == "Polygon"]; beach = union([g for _, g in of("land", **{"class": "beach"})]); wood = union([g for _, g in of("land", **{"class": "wood"})])
# a naval base and the like stay plain: outlines of buildings and streets from the open map, and nothing else of what's there, nor anything guessed
SHUT = union([g for _, g in of("land_use", subtype="military")] + [g for _, g in of("land_use", **{"class": ("military", "naval_base", "base")})]).buffer(0); plain = lambda x, z: not SHUT.is_empty and SHUT.contains(Point(x, z))
LATER = [Point(q["spot"]) for q in json.load(open(f"{OUT}/plain.json"))["at"]] if os.path.exists(f"{OUT}/plain.json") else []
lane, lots, foot, walk = (g.difference(SHUT) for g in (lane, lots, foot, walk)); pitch = [g for g in pitch if not g.intersects(SHUT)]
# ---- bridges: where the open map says there's one, as high as the lidar sees its deck, and longer than it says until the ground comes up to it. What isn't over anything stays a street
def deck(line, half):
    """How high it is at each point of a line, over whatever is below. A tree over it or a railing doesn't count."""
    C = np.array(line.coords); u = np.gradient(C, axis=0); u /= np.maximum(np.hypot(*u.T), 1e-6)[:, None]; a = np.array([C + np.stack([-u[:, 1], u[:, 0]], 1) * d for d in np.linspace(-half, half, 7)]); j, i = np.clip((a[..., 1] - Z0).astype(int), 0, dsm.shape[0] - 1), np.clip((a[..., 0] - X0).astype(int), 0, dsm.shape[1] - 1)
    return np.nanpercentile(np.where(np.isnan(dsm[j, i]), FILL[j, i], dsm[j, i]), 35, axis=0)
DSM_ = lambda q: np.nan_to_num(dsm[np.clip((q[:, 1] - Z0).astype(int), 0, dsm.shape[0] - 1), np.clip((q[:, 0] - X0).astype(int), 0, dsm.shape[1] - 1)], nan=-99)
FEET = ("footway", "path", "cycleway", "pedestrian", "steps"); SPAN = collections.defaultdict(list); BRIDGES = collections.defaultdict(list); OVER = []
for r, g in lines(**{"class": (*STREET, *FEET)}):
    for f in r.get("road_flags") or []:
        if "is_bridge" in (f.get("values") or []) and g.geom_type == "LineString": a, b = f.get("between") or (0, 1); SPAN[(r["class"], r.get("name")) if r["class"] in STREET else ("foot", None)].append(shapely.ops.substring(g, a, b, normalized=True))
spot = lambda p: (round(p[0]), round(p[1])); MEET = collections.Counter(spot(g.coords[e]) for g in shapely.get_parts(shapely.line_merge(unary_union(SPAN.get(("foot", None), [])))) for e in (0, -1))          # where footbridges branch, high up
for (kind, name), l in sorted(SPAN.items(), key=lambda q: (q[0][0] == "foot", str(q[0]))):
    m = shapely.line_merge(unary_union(l)); half = 1.1 if kind == "foot" else WIDE[kind] / 2
    for g in sorted(getattr(m, "geoms", [m]), key=lambda g: g.coords[0]):
        if g.length < 3 or kind == "foot" and any(k != "foot" and g.intersection(o.buffer(2.5)).length > .5 * g.length for o, k in OVER): continue          # a sidewalk of a bridge for cars, which has its own
        C = [np.array(p) for p in g.coords]; n = max(2, round(g.length / 6)); P = [np.array(g.interpolate(q, normalized=True).coords[0]) for q in np.linspace(0, 1, n + 1)]; ground = lambda p: pick(*p)
        for end in (0, -1):
            u = P[end] - P[1 if end == 0 else -2]; u /= max(np.hypot(*u), 1e-6); y = lambda p: float(deck(LineString([p - u, p + u]), half * .6)[0])
            for _ in range(6 if kind != "foot" else 0):          # a footbridge is as long as the map says
                if y(P[end]) - ground(P[end]) < .4: break
                P.insert(0 if end == 0 else len(P), P[end] + u * 5)
        L = LineString(P); y = nd.median_filter(deck(L, half * .6), 5, mode="nearest"); low = np.array([ground(p) for p in P]);
        if kind == "foot":
            up_ = [MEET[spot(P[e])] > 1 for e in (0, -1)]; ends_ = [max(low[e], float(np.percentile(DSM_(P[e] + np.array([[a, b] for a in (-1, 0, 1) for b in (-1, 0, 1)])), 25))) if u else low[e] for e, u in zip((0, -1), up_)]
            if np.abs(np.diff(deck(L, half * .6))).max() > 1.3 or any(abs(y[e] - v) > 2 for e, v in zip((0, -1), ends_)): y = np.linspace(*ends_, len(y))          # there it saw the trees: from bank to bank, then, or to where it meets another
        y = np.maximum(y, low); y[0], y[-1] = (height(*P[e]) if abs(y[e] - low[e]) < 2 else y[e] for e in (0, -1)); y = np.maximum(y, np.linspace(y[0], y[-1], len(y)) - 2.5) if (low < 0).any() else y
        y = np.maximum(y, [max([v + .3 for w, v in zip(PONDS, level) if w.distance(Point(p)) < 1.5], default=-9) for p in P])          # and out of any pond
        if (y - low).max() < 1.2: continue
        broad = 2 * half + 3.6
        if kind != "foot":          # and as wide as the lidar sees it, round the middle that it sees: some have more beside the road than others
            R = np.arange(-half - 6, half + 6.1, .5); C = np.array(P); u = np.gradient(C, axis=0); u /= np.hypot(*u.T)[:, None]; side = []
            for p, v, h in ((p, np.array([-w[1], w[0]]), h) for p, w, h, l in zip(C, u, y, low) if h - l > 2):
                q = p + R[:, None] * v; on = np.abs(DSM_(q) - h) < 1.1; m = len(R) // 2; side.append([R[m + np.argmin(np.append(on[m:], False)) - 1] if on[m] else half, R[m - np.argmin(np.append(on[m::-1], False)) + 1] if on[m] else -half])
            if side: r, l = np.median(side, 0); broad = float(np.clip(r - l, 2 * half + 2.4, 2 * half + 8)); P = list(C + np.stack([-u[:, 1], u[:, 0]], 1) * float(np.clip((r + l) / 2, -2.5, 2.5)))
        high = [q for a, b, c, d in zip(P, P[1:], y - low, y[1:] - low[1:]) if min(c, d) > .5 for q in [LineString([a, b])]]; OVER.append((unary_union(high).buffer(half + .1 if kind == "foot" else broad / 2 + .4, cap_style="flat"), kind)); t = math.floor((P[0][0] - OX) / T), math.floor((P[0][1] - OZ) / T)
        BRIDGES[t].append({"id": f"bridge {((t[0] + 30) * 100 + t[1] + 20) * 100 + len(BRIDGES[t])}", "is": "bridge" if kind != "foot" else "gangway", "way": [[r1(x), r1(z)] for x, z in P], "heights": [r1(float(v)) for v in y], **({"wide": 2.2} if kind == "foot" else {"wide": r1(broad), "road": 2 * half})})
UNDER = union([g for g, _ in OVER]); shapely.prepare(UNDER)
piers = union([g if g.geom_type == "Polygon" else g.buffer(1.1) for _, g in of("infrastructure", **{"class": "pier"}) if g.geom_type != "Point"]); pond = union(PONDS)
# ---- houses
DSM = np.nan_to_num(dsm)
dots = lambda x0, z0, x1, z1: (lambda a, b: ((b + X0 + .5).ravel(), (a + Z0 + .5).ravel(), DSM[np.clip(a, 0, dsm.shape[0] - 1), np.clip(b, 0, dsm.shape[1] - 1)].ravel()))(*np.mgrid[int(z0 - Z0) - 1:int(z1 - Z0) + 2, int(x0 - X0) - 1:int(x1 - X0) + 2])
WAYS = [(g, WIDE[r["class"]] / 2) for r, g in lines(**{"class": (*STREET, "service")})] or [(LineString([(X0 - 1e4, Z0), (X0 - 1e4, Z0 + 1)]), 3)]; WT = shapely.STRtree([g for g, _ in WAYS]); LINES = collections.defaultdict(list); count = collections.Counter(); B = []
def sort(r, A, H, pitched, q):
    k, s = r.get("class"), r.get("subtype")
    if A < 42 or k in ("garage", "shed", "garages"): return "shed"
    if k in ("terrace", "townhouse"): return "townhouses"
    if k in ("retail", "commercial", "supermarket") and A < 900 and H < 9: return "old shops" if H > 5.6 else "shops"
    if A > 2500 and H < 16 and k not in ("dormitory", "apartments", "terrace"): return "low hall"            # a mall, a school, a warehouse
    if k in ("dormitory", "apartments") or A > 330 and H > 7 and s != "education": return "sixties flats" if H < 14 else "brick and glass"
    if A > 420 or s in ("education", "religious") and A > 200: return "low hall"
    if H < 4.4: return str(q.choice(["stucco box", "stucco box", "stucco box", "craftsman", "edwardian cottage"]))
    return str(q.choice(["stucco box", "stucco box", "new duplex", "foursquare"] if pitched else ["stucco box", "new duplex"]))
# a house by the seam that a place next door has already stays there, also if its file is another tile's
THERE = [Polygon(h["outline"]).buffer(0) for p in dict.fromkeys(BESIDE) for f in glob.glob(f"{p}/houses/*_*.json") if not AGAIN(p, os.path.basename(f)[:-5]) and (t := tuple(map(int, os.path.basename(f)[:-5].split("_")))) and any(abs(t[0] - i) < 2 and abs(t[1] - k) < 2 for i, k in TILES) for h in json.load(open(f))["houses"]]; THERE_ = shapely.STRtree(THERE)
# where a building has a description of its own (OUT/buildings), the line gives way, and keeps its number free too
HAND = unary_union([shapely.make_valid(Polygon([(x + (d.get("frame") or [0, 0, 0])[0], z + (d.get("frame") or [0, 0, 0])[2]) for x, z in p["outline"]])) for f in glob.glob(f"{OUT}/buildings/*.json") for d in [json.load(open(f))] for p in d["parts"]])
SPOT = collections.defaultdict(list); cells = lambda P: [(x, z) for x in range(int(P.bounds[0] // 40), int(P.bounds[2] // 40) + 1) for z in range(int(P.bounds[1] // 40), int(P.bounds[3] // 40) + 1)]; close = lambda P: [q for c in cells(P) for q in SPOT[c]]      # those that are there already, by squares of 40 m
for r, g in sorted(HOUSES, key=lambda q: (round(q[1].centroid.x), round(q[1].centroid.y))):
    P = Polygon(g.exterior).simplify(.25); P = Polygon([(r1(x), r1(z)) for x, z in P.exterior.coords[:-1]]) if len(P.exterior.coords) > 4 else P
    if not P.is_valid or P.area < 9 or any(P.intersection(q).area > .2 for q in close(P)): continue
    twice = P.intersection(HAND).area > .35 * P.area or any(THERE[n].intersection(P).area > .35 * min(P.area, THERE[n].area) for n in THERE_.query(P))      # it keeps its number free, as what's been read of the others goes by theirs
    c = P.representative_point(); i, k = math.floor((P.exterior.coords[0][0] - OX) / T), math.floor((P.exterior.coords[0][1] - OZ) / T)
    if (i, k) not in TILES: continue
    o = [list(p) for p in P.exterior.coords[:-1]]; o = o if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(o, o[1:] + o[:1])) < 0 else o[::-1]; mid = np.mean(o, 0); out = lambda p: (np.array(p) - mid) / max(np.hypot(*(np.array(p) - mid)), 1) * .5; lie = [r2(height(*(np.array(p) + out(p)))) for p in o]
    x, z, y = dots(*P.bounds); s = P.buffer(-.8); y = y[shapely.contains_xy(s if s.area > 4 else P, x, z)]; land = float(np.median(lie))
    if len(y) < 3: continue
    seen = float(np.percentile(y, 40)) - land; known = {"outline": "map", "heights": "lidar", "sort": "guess"}
    # a small one can't be as high as a tree: then it's the tree over it that the lidar saw
    if P.area < 45 and seen > 4.2 or P.area < 160 and seen > 10.5: seen = 2.6 if P.area < 45 else 5.6; known["heights"] = "tree"
    if seen < 1.9: seen = 2.5 if P.area < 42 else 3.4; known["heights"] = "unseen"
    turn, F, part = roofs.fit(o, dots) if P.area < 700 and known["heights"] == "lidar" else (0, [], 0); f = F[0] if F else None; pitched = bool(f and f["is"] not in (None, "flat") and f["off"] < .8 and f["ridge"] - f["eave"] > .7 and f["eave"] - land > 1.9); top = f["eave"] if pitched else land + seen; q = dice("house", r["id"])
    ground = r2(max(land + .15, max(lie) - 1.2)); top = r2(max(top, ground + 2.4)); h = {"id": "", "type": "low hall" if plain(c.x, c.y) or any(P.contains(q) for q in LATER) else sort(r, P.area, top - land, pitched, q), "seed": int(q.integers(1, 999)), "outline": o, "foot": r2(min(lie) - .8), "ground": ground, "top": top, "lie": lie}
    if pitched and h["type"] not in ("sixties flats", "low hall", "brick and glass"):
        cs, sn = np.cos(turn), np.sin(turn); R = []
        for n, b in enumerate(F):
            x0, z0, x1, z1 = b["box"]
            if n and (b["is"] in (None, "flat") or min(x1 - x0, z1 - z0) < 2): continue
            C = [(x0, z0), (x0, z1), (x1, z1), (x1, z0)]; C = C[1:] + C[:1] if b["is"] == "along z" else C; R.append({"is": "hip" if b["is"] == "hip" else "gable", "box": [[r2(x * cs - z * sn), r2(x * sn + z * cs)] for x, z in C], "ridge": r2(max(top + .8, min(b["ridge"], top + min(x1 - x0, z1 - z0) * .5)))})
        h["ridge"] = max(b["ridge"] for b in R); h["roof"] = R; known["roof"] = "lidar"
    # its front looks at the nearest street
    n = len(o); w = WT.nearest(c); way, half = WAYS[w]; best = None
    for j in range(n):
        a, b = np.array(o[j]), np.array(o[(j + 1) % n]); L = np.hypot(*(b - a)); m = Point((a + b) / 2)
        if L < 2.2: continue
        t = np.array(shapely.line_interpolate_point(way, way.project(m)).coords[0]) - (a + b) / 2; d = np.hypot(*t); N = np.array([-(b - a)[1], (b - a)[0]]) / L; face = float(N @ t) / max(d, 1e-6)
        if best is None or face * min(L, 9) - d * .15 > best[0]: best = (face * min(L, 9) - d * .15, j, L, d - half, a, b, face)
    if plain(c.x, c.y) or any(P.contains(q) for q in LATER): h["without"] = ["door"]; known["sort"] = "plain"
    elif best and best[6] > .3 and best[3] < 90:
        _, j, L, d, a, b, _ = best; at = L * float(q.uniform(.35, .65)); p = a + (b - a) / L * at; N = np.array([-(b - a)[1], (b - a)[0]]) / L; h.update(door=[j, r2(at), r2(height(*(p + N * .6)))], front=j, walk=r2(max(d, .3)))
        if "shops" in h["type"] and L > 5: m = max(1, round(L / 6)); h["shops"] = [{"wall": j, "at": r2(L * (w + .5) / m), "wide": r2(L / m)} for w in range(m)]; known["shops"] = "guess"; known.update(door="street", front="street")
    [SPOT[c].append(P) for c in cells(P)]; B.append({"P": P, "h": h, "tile": (i, k), "top": top, "way": w, "twice": twice}); h["known"] = known
TB = shapely.STRtree([b["P"] for b in B])
for n, b in enumerate(B):                                    # what stands right against a wall hides it
    o, A = b["h"]["outline"], {}
    for j in range(len(o)):
        p, e = np.array(o[j]), np.array(o[(j + 1) % len(o)]); L = np.hypot(*(e - p)); N = np.array([-(e - p)[1], (e - p)[0]]) / max(L, 1e-6)
        row = [next((B[m]["top"] for m in TB.query(Point(p + (e - p) * t + N * .5)) if m != n and B[m]["P"].contains(Point(p + (e - p) * t + N * .5))), None) for t in (.1, .37, .63, .9)]
        if any(v is not None for v in row): A[str(j)] = row
    if A: b["h"]["against"] = A
    i, k = b["tile"]; count[i, k] += 1; b["h"]["id"] = f"house {(i + 30) * 100000 + (k + 20) * 1000 + count[i, k]}"; b["twice"] or LINES[i, k].append(b["h"])

# ---- yards: a driveway from the street beside most houses, and where the front of the lot is, for a fence (the engine picks one by the sort of house). All by rule: nobody has looked
HOME = re.compile("cottage|craftsman|foursquare|stucco box|duplex"); DRIVES, HEDGES, EDGES = [], [], {}; block = unary_union([UNDER, street, lots, foot, SEA, pond]); OFF = unary_union([lots, foot, SEA, pond]); MAIN = wide.buffer(.1); shapely.prepare([block, built, OFF, MAIN]); up_ = np.nan_to_num(dsm - FILL)
for n, b in enumerate(B):
    h, q = b["h"], dice("yard", b["h"]["id"])
    if b["twice"] or "front" not in h or not HOME.search(h["type"]) or not 4.5 < h["walk"] < 26: continue
    o = h["outline"]; j = h["front"]; m = (np.array(o[j]) + np.array(o[(j + 1) % len(o)])) / 2; w = b["way"]; way, half = WAYS[w]; at = way.project(Point(m)); c = np.array(way.interpolate(at).coords[0]); e = np.array(way.interpolate(min(at + 1, way.length)).coords[0]) - np.array(way.interpolate(max(at - 1, 0)).coords[0]); l = np.hypot(*e)
    if l < .5: continue
    t = e / l; N = m - c; N = N - t * (N @ t); d = np.hypot(*N)
    if d < half + 4: continue
    N /= d; side = 2.5 if MAIN.contains(Point(c)) else .7; X = [float((np.array(p) - c) @ t) for p in o]; lo, hi = min(X), max(X); room = lambda s: next((r / 2 for r in np.arange(1, 13, .5) if TB.query(LineString([m + t * ((hi if s > 0 else lo) - (m - c) @ t), m + t * ((hi if s > 0 else lo) + s * r - (m - c) @ t)]).buffer(1), predicate="intersects").tolist() != [] and any(k != n for k in TB.query(LineString([m + t * ((hi if s > 0 else lo) - (m - c) @ t), m + t * ((hi if s > 0 else lo) + s * r - (m - c) @ t)]).buffer(1), predicate="intersects"))), 6); L, R = lo - min(room(-1), 6), hi + min(room(1), 6)
    P0, P1 = (c + t * x + N * (half + side) for x in (L, R)); line = LineString([P0, P1])
    if block.intersects(line.buffer(.3)) or built.intersects(line): continue
    h["front edge"] = [[r2(v) for v in P0], [r2(v) for v in P1]]; h["known"]["front edge"] = "yard"; door = float((np.array(o[j]) + (np.array(o[(j + 1) % len(o)]) - np.array(o[j])) * .5 - c) @ t); s = 1 if (R - hi) + q.random() > (lo - L) + .5 else -1; x = (R - 1.8) if s > 0 else (L + 1.8)
    if q.random() < .8:                                      # as far as the front of the house, or on beside it if there's room
        strip = next((g for deep in (d + 7, d + 3, d - .3) if not built.intersects(g := LineString([c + t * x + N * (half - 1.5), c + t * x + N * deep]).buffer(1.35, cap_style="flat")) and not OFF.intersects(g)), None)
        if strip is not None and (abs(x - door) > 2.2): DRIVES.append(strip); h["drives"] = [[[r2(v) for v in c + t * (x + k * 1.5) + N * (half + side)] for k in (-1, 1)]]; h["known"]["drives"] = "yard"
    for x in (L, R):                                         # a hedge between two yards, if the lidar sees something low there most of the way
        run = [c + t * x + N * v for v in np.arange(half + side + .5, min(d + 14, half + side + 30), 1)]; low = [.8 < up_[min(max(int(p[1] - Z0), 0), up_.shape[0] - 1), min(max(int(p[0] - X0), 0), up_.shape[1] - 1)] < 2.6 for p in run]; k = 0
        while k < len(run):
            e = k
            while e < len(run) and low[e]: e += 1
            if e - k >= 6:
                g = LineString([run[k], run[e - 1]])
                if not built.intersects(g.buffer(.5)) and not block.intersects(g) and not any(g.distance(v) < 1.2 for v in HEDGES): HEDGES.append(g)
            k = max(e, k + 1)
lane = union([lane, *DRIVES]); HEDGES = [g for g in HEDGES if not lane.intersects(g.buffer(.4))]

# [what, where, how high, colour]: whatever is further up lies on top
def ends(kinds, deep):
    """Soft ground of a tile next door that comes up to the seam goes on for some metres, as half an ellipse that's just as wide there, or it would end in a dead straight line."""
    out = collections.defaultdict(list)
    for i, k in {(i + a, k + b) for i, k in TILES for a, b in ((-1, 0), (1, 0), (0, -1), (0, 1))} - set(TILES):
        if f"{i}_{k}" not in OLD: continue
        x, z = OX + i * T, OZ + k * T; sides = [LineString(q) for q in (((x, z), (x + T, z)), ((x + T, z), (x + T, z + T)), ((x + T, z + T), (x, z + T)), ((x, z + T), (x, z)))]; Q = json.load(open(OLD[f"{i}_{k}"]))["surfaces"]
        for kind in kinds:
            for of_ in {q.get("of") for q in Q if q["is"] == kind}:
                g = unary_union([shapely.make_valid(Polygon(q["rings"][0], q["rings"][1:])).buffer(.06) for q in Q if q["is"] == kind and "at" not in q and q.get("of") == of_])
                for l in (l for e in sides for h in [g.intersection(e)] for l in ways(shapely.line_merge(h) if h.geom_type == "MultiLineString" else h, 2)):
                    (a, b), (c, d) = l.coords[0], l.coords[-1]; L = math.hypot(c - a, d - b); u = ((c - a) / max(L, 1e-6), (d - b) / max(L, 1e-6))
                    if L > 2 and abs(L - l.length) < .1: r = min(deep, L * .6); out[kind, of_].append(Polygon([((a + c) / 2 + u[0] * L / 2 * math.cos(t) - u[1] * r * math.sin(t), (b + d) / 2 + u[1] * L / 2 * math.cos(t) + u[0] * r * math.sin(t)) for t in np.arange(0, 6.28, .26)]))
    return [(a, unary_union(g), {"up": .12, **({"of": b} if b else {})}) for (a, b), g in sorted(out.items(), key=str)]
def lay(street, walk, foot, lane, bare=Polygon()): return [("dock", piers, {"at": 1.2}), ("road", street, {}), ("sidewalk", walk, {"up": .12}), *[("water", g, {"at": r2(y)}) for g, y in zip(PONDS, level)], ("parking lot", lots.difference(built), {"up": .12}), ("driveway", lane, {"up": .12}), ("path", foot, {"up": .12}), ("rubber", union([g for g in pitch if g.area < 700]), {"up": .12, "of": "#5f7f66"}), ("earth", play, {"up": .12, "of": "#b59a72"}), *ends(("earth", "gravel"), 9), ("water", SEA, {}), *ends(("grass",), 7), ("gravel", beach.union(SEA.buffer(5).difference(SEA)), {"up": .12, "of": "#b8a581"}), ("earth", bare, {"up": .12}), ("earth", wood, {"up": .12}), ("grass", ALL, {"up": .12})]
area = lambda g: shapely.set_precision(unary_union([p for p in getattr(shapely.make_valid(g), "geoms", [shapely.make_valid(g)]) if "Polygon" in p.geom_type]), .01)
def ground_(LAY):
    taken = Polygon(); out = []
    for what, g, more in LAY:
        g = area(g.intersection(ALL))
        if what not in ("water", "dock", "road", "sidewalk"): g = area(g.simplify(.12))
        out.append((what, area(shapely.difference(g, taken, grid_size=.01)), more)); taken = area(shapely.union(taken, g, grid_size=.01))
    return out
GROUND = ground_(lay(street, walk, foot, lane)); CUT = GROUND if UNDER.is_empty else ground_(lay(*(g.difference(UNDER) for g in (street, walk, foot, lane)), UNDER))          # CUT: with nothing paved under a bridge, and no lawn: grass and flowers would come up through its deck. Only for tiles that have one, as each cut shifts corners by some cm all over

# ---- trees: tops in the lidar that aren't houses. A slim one is a fir, by its shape
up = np.nan_to_num(dsm - FILL); up[shapely.contains_xy(built.buffer(1), xx + X0 + .5, yy + Z0 + .5)] = 0; up[wet] = 0; up[up > 62] = 0; UNDER.is_empty or up.__setitem__(shapely.contains_xy(UNDER.buffer(1), xx + X0 + .5, yy + Z0 + .5), 0); HAND.is_empty or up.__setitem__(shapely.contains_xy(HAND.buffer(2.5), xx + X0 + .5, yy + Z0 + .5), 0); smooth = nd.gaussian_filter(up, 1); tops = (nd.maximum_filter(smooth, 7) == smooth) & (smooth > 3); TREES = collections.defaultdict(list); hard = shapely.prepared.prep(unary_union([UNDER, street, lots, lane.buffer(.3), foot.buffer(.3), built.buffer(1), pond])) if hasattr(shapely, "prepared") else None
WOOD = wood if not wood.is_empty else Polygon(); shapely.prepare(WOOD)
for z, x in zip(*np.nonzero(tops)):
    h = float(up[max(z - 1, 0):z + 2, max(x - 1, 0):x + 2].max()); px, pz = x + X0 + .5, z + Z0 + .5; q = dice("tree", px, pz)
    if plain(px, pz) or h > 62 or hard and hard.contains(Point(px, pz)): continue
    ring = [smooth[min(max(int(z + 3 * math.sin(a)), 0), up.shape[0] - 1), min(max(int(x + 3 * math.cos(a)), 0), up.shape[1] - 1)] for a in np.arange(0, 6.28, .785)]; slim = (h - float(np.median(ring))) / h
    TREES[math.floor((px - OX) / T), math.floor((pz - OZ) / T)].append([px, pz, r1(h), r1(min(max(h * (.2 if slim > .3 and h > 9 else .32), 1.4), 7)), "fir" if slim > .3 and h > 9 or h > 15 and q.random() < .75 and WOOD.contains(Point(px, pz)) else str(q.choice(["oak", "maple", "maple", "plum"] if h < 9 else ["oak", "maple", "maple"])), r2(q.uniform(.02, .2))])

# ---- the network: a street from each junction to the next, with its name. Two meet where the open map says they do
NET = f"{OUT}/streets.json"; os.makedirs(OUT, exist_ok=True); turn = open(f"{OUT}/.turn", "w"); fcntl.flock(turn, fcntl.LOCK_EX)      # several of these may run at once, and all write into this one list
had = json.load(open(NET)) if os.path.exists(NET) else {"junctions": {}, "streets": [], "walks": []}; seam = shapely.union_all([box(OX + i * T, OZ + k * T, OX + i * T + T, OZ + k * T + T) for i, k in TILES]); mids = lambda q: seam.contains(LineString(q["way"]).interpolate(.5, normalized=True))
for k in ("streets", "walks"): had[k] = [q for q in had[k] if not mids(q)]                # what these tiles had before gives way
used = {str(q[e]) for k in ("streets", "walks") for q in had[k] for e in ("from", "to")}; had["junctions"] = {n: p for n, p in had["junctions"].items() if n in used}; meet = collections.Counter(c["connector_id"] for r, _ in lines(**{"class": STREET}) for c in r.get("connectors") or []); number = {}; last = max(map(int, had["junctions"]), default=-1); N_ = max((int(q["id"].split()[1]) for q in had["streets"]), default=-1)
def junction(key, p):
    global last
    if key not in number: last += 1; number[key] = last; had["junctions"][str(last)] = [r1(p[0]), r1(p[1])]
    return number[key]
for r, g in lines(**{"class": STREET}):
    if g.geom_type != "LineString": continue
    at = sorted({(c["at"], c["connector_id"]) for c in r.get("connectors") or [] if c["at"] in (0, 1) or meet[c["connector_id"]] > 1}); one = any((a.get("access_type") == "denied" and (a.get("when") or {}).get("heading") == "backward") for a in r.get("access_restrictions") or [])
    for (a, ka), (b, kb) in zip(at, at[1:]):
        l = shapely.ops.substring(g, a, b, normalized=True).simplify(.3)
        if l.length < 1 or not seam.contains(l.interpolate(.5, normalized=True)): continue
        N_ += 1; way = [[r1(x), r1(z)] for x, z in l.coords]; had["streets"].append({"id": f"street {N_}", "from": junction(ka, way[0]), "to": junction(kb, way[-1]), "way": way, "wide": WIDE[r["class"]], "rank": 2 if r["class"] in ("motorway", "trunk", "primary", "secondary", "tertiary") else 1, **({"name": r["name"]} if r.get("name") else {}), **({"one way": True} if one else {}), **({"bridge": True} if UNDER.contains(l.interpolate(.5, normalized=True)) else {})})

write(NET, {"what": "The network of streets, from OpenStreetMap by way of Overture. Where people walk isn't in it yet", **had}, ("streets", "walks"))
turn.close()

# ---- each tile by itself
FILLED = unary_union([Polygon(h["outline"]).buffer(0) for l in LINES.values() for h in l]); shapely.prepare(FILLED)          # a house has no courtyard in its line, so no tree can stand in one
bends = shapely.boundary(street); NEAR = built.buffer(.5); shapely.prepare([NEAR, street, SEA, built, SHUT]); KNOWN = {"surfaces, kerbs": "measured: OpenStreetMap by way of Overture, with the usual width for each sort of street", "sidewalks": "guessed: on both sides of the main streets", "bridges": "measured: OpenStreetMap by way of Overture, and the lidar for how high and wide their decks are", "heights, water": "measured: the lidar, and OpenStreetMap's shore", "trees": "measured: the lidar. What sort they are is guessed", "grass": "guessed: wherever nothing else is", "things": "measured: OpenStreetMap", "swings, slides": "guessed: that a playground has some", "driveways": "guessed: beside four houses in five", "hedges": "seen by the lidar: something low and long between two yards", "street lights": "guessed: every 45 m", "beach": "measured: OpenStreetMap, and guessed: 5 m along the rest of the shore"}
def facing(l):
    """A curb has its road on the right as you go."""
    C = list(l.coords); (a, b), (c, d) = max(zip(C, C[1:]), key=lambda q: math.dist(*q)); L = math.hypot(c - a, d - b); return C if street.contains(Point((a + c) / 2 - (d - b) / L * .1, (b + d) / 2 + (c - a) / L * .1)) else C[::-1]
for i, k in TILES:
    W, N = OX + i * T, OZ + k * T; here = box(W, N, W + T, N + T); n = collections.Counter(); S = []; ring = lambda p: [[[r2(x), r2(z)] for x, z in list(q.coords)[:-1]] for q in (p.exterior, *p.interiors)]
    over = here.intersects(UNDER)
    for what, g, more in CUT if over else GROUND:
        for p in parts(shapely.set_precision(g.intersection(here), .01)): n[what] += 1; S.append({"id": f"{what} {n[what]}", "is": what, **more, "rings": ring(p)})
    kerbs = [{"id": f"kerb {m + 1}", "way": [[r2(x), r2(z)] for x, z in facing(l.simplify(.05))], "high": .12} for m, l in enumerate(ways(shapely.line_merge((lambda b: b.difference(UNDER.buffer(.2)) if over else b)(bends.intersection(here.buffer(-.02))).difference(lane.buffer(.2)).difference(lots.buffer(.2))), .5))]
    paint = [{"id": f"paint {m + 1}", "is": "centre line", "of": "yellow", "way": [[r2(x), r2(z)] for x, z in l.coords], "wide": .14} for m, l in enumerate(l for _, g in lines(**{"class": ("primary", "secondary", "tertiary")}) for l in ways(g.intersection(here).difference(UNDER) if over else g.intersection(here), 4))]
    paint += [{"id": f"paint {len(paint) + m + 1}", "is": "centre line", "of": "yellow", "on": q["id"], "way": q["way"], "wide": .14} for m, q in enumerate(q for q in BRIDGES[i, k] if q.get("road", 0) > 8)]
    things = []; put = lambda what, x, z, a: None if plain(x, z) else (n.update([what]), things.append({"id": f"{what} {n[what]}", "is": what, "at": [r2(x), r2(z)], "turned": int(a) % 360}))
    for kind, what in (("bench", "bench"), ("waste_basket", "bin"), ("fire_hydrant", "hydrant"), ("bicycle_parking", "bike rack")):
        for r, g in of("infrastructure", **{"class": kind}):
            p = g.centroid
            if here.contains(p) and not built.contains(p) and not SEA.contains(p) and not street.contains(p): put(what, p.x, p.y, dice(r["id"]).integers(360))
    for r, g in of("land_use", **{"class": "playground"}):
        p = g.representative_point()
        if here.contains(p) and g.area > 200:
            for what, u in (("swings", -4), ("slide", 4)):
                if g.buffer(-2).contains(Point(p.x + u, p.y)): put(what, p.x + u, p.y, 0)
    for r, g in lines(**{"class": STREET}):
        for d in np.arange(20, g.length, 45):
            p, e = g.interpolate(d), g.interpolate(min(d + 1, g.length)); u = np.array([e.x - p.x, e.y - p.y]); l = np.hypot(*u)
            if l < .5: continue
            s = 1 if int(d / 45) % 2 else -1; v = np.array([-u[1], u[0]]) / l * s; q = np.array([p.x, p.y]) + v * (WIDE[r["class"]] / 2 + .5)
            if here.contains(Point(q)) and not street.contains(Point(q)) and not UNDER.contains(Point(q)) and not NEAR.contains(Point(q)): put("street light", *q, math.degrees(math.atan2(-v[0], -v[1])))
    write(f"{OUT}/tiles/{i}_{k}.json", {"tile": f"{i}_{k}", "known": KNOWN, "units": "metres", "heights": {"west": W, "north": N, "every": 5, "rows": rows(i, k).tolist()}, "water": {"up": .2}, "surfaces": S, "bridges": BRIDGES[i, k], "kerbs": kerbs, "paint": paint, "trees": [[m, r2(t[0]), r2(t[1]), *t[2:]] for m, t in enumerate(TREES[i, k]) if not shapely.contains_xy(FILLED, t[0], t[1])], "hedges": [{"id": f"hedge {m + 1}", "is": "hedge", "way": [[r2(x), r2(z)] for x, z in g.coords], "high": 1.2, "wide": .8} for m, g in enumerate(g for g in HEDGES if here.contains(Point(g.coords[0])))], "wires": [], "walls": [], "fences": [], "steps": [], "trails": [], "things": things}, ("surfaces", "kerbs", "paint", "trees", "things"))
    write(f"{OUT}/houses/{i}_{k}.json", {"units": "metres", "tile": f"{i}_{k}", "houses": LINES[i, k]}, ("houses",)); print(f"{i}_{k}", len(S), "surfaces", len(TREES[i, k]), "trees", len(things), "things", len(LINES[i, k]), "houses", dict(collections.Counter(h["type"] for h in LINES[i, k])))
SRC = {"map": "measured: OpenStreetMap by way of Overture", "lidar": "measured: the lidar", "tree": "guessed: the lidar sees a tree over it", "unseen": "guessed: the lidar sees nothing there, so it's newer or under trees", "guess": "guessed: from its size and height", "plain": "guessed: left plain on purpose, only its outline and height", "yard": "guessed: a step behind the street or the sidewalk, half way to the neighbours", "street": "guessed: the wall that looks at the nearest street"}; f_ = f"{OUT}/houses/sources.json"; write(f_, {**SRC, **(json.load(open(f_)) if os.path.exists(f_) else {})}, ())          # words that other tiles go by stay
