"""The last step of the short form, `python -m sources.homes.clear`: fences and front paths give way to what's really there. A fence is open where a road, a sidewalk, a driveway or another building is (`open`, as
bits of its line), and a path ends where it first meets a sidewalk or a road, or isn't there if a building is in its way (`path`). It writes both into the lines, and running it again changes nothing.
OF=PLACE in front says of which place. With names of tiles behind it only those are changed."""
import glob
import json
import os
import subprocess
import sys

import shapely
from shapely.geometry import LineString, Polygon

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
from engine.lines import lines, write  # noqa: E402
from sources.homes.where import LIVE, NEXT, PLACE as V, files, has  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__)); P = has("place"); r2 = lambda v: round(float(v), 2)
ONLY = sys.argv[1:]; KEEP = {f: open(f).read() for f in glob.glob(f"{V}/houses/*.json") if ONLY and os.path.basename(f)[:-5] not in ONLY}          # with names of tiles behind it, it looks at those and the ones next to them, and only changes those
AREA = sorted({f"{int(t.split('_')[0]) + a}_{int(t.split('_')[1]) + b}" for t in ONLY for a in (-1, 0, 1) for b in (-1, 0, 1)}) or None; L = lines(V, AREA); had = {h["id"]: [h.pop(k, None) for k in ("open", "path", "steps", "without", "room", "paint")] for h in L}; SRC = json.load(open(f"{V}/houses/sources.json")); SRC = SRC.get("sources", SRC)
put = lambda: write(V, L, SRC, P["tile size"], P["tile 0 0"], AREA)
look = lambda: [json.loads(l) for l in subprocess.run(["node", "--max-old-space-size=6000", f"{HERE}/faults.mjs", *([",".join(AREA)] if AREA else [])], capture_output=True, text=True, check=True).stdout.splitlines()]
BY = {h["id"]: h for h in L}; k_ = {"doors moved up": 0, "steps go on down": 0, "left out": 0, "walls go on down": 0}
def step(what, some): k_[what] += len(some)
put(); B = look(); T0 = {b["id"]: b for b in B}
W = [(b["id"], Polygon(b["outline"], b.get("holes") or []).buffer(0)) for b in B if not b.get("on")]; W += [(h["id"], Polygon(h["outline"], h.get("holes") or []).buffer(0)) for h in [h for v in NEXT[1:] for h in lines(v)] if not h.get("on")]; TW = shapely.STRtree([p for _, p in W]); sheds = 0
# first of all, as whatever follows depends on where a door is
for b in B:
    h = BY[b["id"]]
    # a shed whose door is right behind another wall has it in a wall with room before it, the longest; or no door at all
    if h["type"] in ("shed", "dock hut") and b["doors"] and "on" not in h:
        def free(i):
            a, e = h["outline"][i], h["outline"][(i + 1) % len(h["outline"])]; l = ((e[0] - a[0]) ** 2 + (e[1] - a[1]) ** 2) ** .5
            if l < 1.35: return 0
            t = ((e[0] - a[0]) / l, (e[1] - a[1]) / l); m = ((a[0] + e[0]) / 2, (a[1] + e[1]) / 2); q = LineString([(m[0] - t[1] * k, m[1] + t[0] * k) for k in (.2, 1.3)]).buffer(.6, cap_style="flat"); return 0 if any(W[i][0] != b["id"] and W[i][1].intersects(q) for i in TW.query(q)) else l
        d = b["doors"][0]; q = LineString([(d["at"][0] + d["n"][0] * k, d["at"][1] + d["n"][1] * k) for k in (.25, 1.2)]).buffer(.35, cap_style="flat")
        if any(W[i][0] != b["id"] and W[i][1].intersects(q) for i in TW.query(q)):
            i = max(range(len(h["outline"])), key=free)
            if free(i): h["front"] = i; h["known"]["front"] = "guess"; sheds += 1
if sheds: put(); B = look()
# the ground floor is where the front door is, if there's room above it; and the walls end below the ground all round
for _ in range(5):                                          # until none moves: a door that's higher may stand before other ground
    up = [(BY[b["id"]], d) for b in B for d in b["doors"] if d["id"] == "door" and "on" not in b and not BY[b["id"]].get("shops") and d["ahead"] is not None and d["ahead"] - d["sill"] > .4 and b["top"] - d["ahead"] > 2.7]
    for h, d in up: h["ground"] = r2(d["ahead"])
    if not up: break
    step("doors moved up", up); put(); B = look()
low = [b for b in B if "on" not in b and b["low"] is not None and b["below"] - b["low"] > -.05]
for b in low: BY[b["id"]]["foot"] = r2(b["low"] - .3)
step("walls go on down", low); put(); B = look()
# twice, as longer steps end further out
for _ in (1, 2):
    more = [(BY[b["id"]], d) for b in B for d in b["doors"] if "on" not in b and d["ground"] is not None and d["ends"] - d["ground"] > .12]
    for h, d in more: h.setdefault("steps", {})[d["id"]] = d["ground"]
    step("steps go on down", more); put(); B = look()
gone = [(BY[b["id"]], q["id"]) for b in B for q in b["up"] if q["hidden"] > 0 or q["gap"] > .1] + [(BY[b["id"]], d["id"]) for b in B for d in b["doors"] if "on" not in b and d["ahead"] is not None and d["ahead"] - d["sill"] > .5]
for h, i in gone: h.setdefault("without", []).append(i)
step("left out", gone); put(); B = look()
S = []
for f in files("tiles"):
    for s in json.load(open(f))["surfaces"]:
        if s["is"] in ("road", "sidewalk", "driveway"): S.append((s["is"], Polygon(s["rings"][0], s["rings"][1:]).buffer(0)))
# and where people walk without any paving: the lines of the network. Only outside: the first map is closed, and has been walked all over
if LIVE: S += [("walk", LineString(w["way"]).buffer(.75, cap_style="flat")) for w in has("streets")["walks"] if w["is"] != "crossing"]
TS = shapely.STRtree([p for _, p in S])
bits = lambda g: [k for k in (g.geoms if hasattr(g, "geoms") else [g]) if k.geom_type == "LineString" and k.length > .05]
n = [0, 0, 0]
# stairs never go across a sidewalk or a road: how far each front door is from it, where they would
def far(d, by=0):
    way = LineString([d["at"], (d["at"][0] + d["n"][0] * 12, d["at"][1] + d["n"][1] * 12)]).buffer(.55, cap_style="flat"); o = shapely.Point(d["at"]); best = 99
    for i in TS.query(way):
        if S[i][0] == "driveway": continue
        g = S[i][1].intersection(way).difference(own_)
        if g.area > .1: best = min(best, *(max(0, (x - d["at"][0]) * d["n"][0] + (z - d["at"][1]) * d["n"][1]) for q in getattr(g, "geoms", [g]) if q.geom_type == "Polygon" and q.area > .05 for x, z in q.exterior.coords))
    return best
for turn in (1, 2):
    tight = 0
    for b in B:
        if "on" in b: continue
        own_ = Polygon(b["outline"]).buffer(.05)
        for d in b["doors"]:
            if "shop" in d["id"] or d["reach"] < .1: continue
            f = far(d)
            if f < d["reach"] - .05: BY[b["id"]].setdefault("room", {})[d["id"]] = r2(max(f, 0)); tight += 1
    if turn == 1: step_ = tight
    put(); B = look()
print(step_, "stairs reached over a sidewalk,", tight, "still do")
# two old houses side by side aren't of the same colour
M = {b["id"]: shapely.Point(Polygon(b["outline"]).centroid) for b in B}; WOOD = ("old houses", "plain houses", "new houses"); TYPES = has("types"); near_ = shapely.STRtree([M[b["id"]] for b in B]); now = {b["id"]: b["paint"] for b in B}; other = 0
for b in B:
    h = BY[b["id"]]; pal = TYPES["types"][b["type"]]["palette"]
    if pal != "old houses" or "colours" in h or h.get("as") or "on" in h or b["paint"] is None: continue
    N = {now[B[i]["id"]] for i in near_.query(M[b["id"]].buffer(24)) if B[i]["id"] != b["id"]}
    if now[b["id"]] in N:
        c = [q[0] for q in TYPES["palettes"][pal]]; k = next((k for j in range(1, len(c)) for k in [(c.index(now[b["id"]]) + j * 7) % len(c)] if c[k] not in N), None) if now[b["id"]] in c else None
        if k is not None: h["paint"] = k; now[b["id"]] = c[k]; other += 1
print(other, "houses have another colour than next door")
# a front or back door right behind somebody else's wall, or a back door right behind a tree: better a plain wall
TREE = [shapely.Point(q[1], q[2]).buffer(q[6] if len(q) > 6 and q[6] else .3) for f in files("tiles") for q in json.load(open(f))["trees"]]; TT = shapely.STRtree(TREE); shut = 0
for b in B:
    for d in b["doors"] if "on" not in b and b["type"] not in ("shed", "dock hut") else []:
        q = LineString([(d["at"][0] + d["n"][0] * k, d["at"][1] + d["n"][1] * k) for k in (.25, 1.2)]).buffer(.35, cap_style="flat")
        if "shop" not in d["id"] and (any(W[i][0] != b["id"] and W[i][1].intersects(q) for i in TW.query(q)) or d["id"] != "door" and len(TT.query(q, predicate="intersects"))): BY[b["id"]].setdefault("without", []).append(d["id"]); shut += 1
    # a roof that got wider than the house, as its walls stand slantwise: one with the walls themselves for its foot, if they make a round enough shape
    own = Polygon(b["outline"]).buffer(.8); h = BY[b["id"]]
    if h.get("roof") and any(Polygon(q["outline"]).buffer(0).difference(own).buffer(-.4).area > 1 for q in b["roofs"]) and "bodies" not in h and h["known"].get("roof") != "photos":
        own_ = Polygon(b["outline"]).buffer(0); c = own_.centroid; high = h.pop("ridge", h["top"]) - h["top"]; del h["roof"]; h["known"].pop("roof", None); print("roof by type:", b["id"], round(own_.area), round(high, 1))
        if high > .6 and own_.geom_type == "Polygon" and own_.area > .72 * own_.convex_hull.area and own_.contains(c):
            q = [list(p) for p in own_.buffer(.25, join_style="mitre").exterior.coords[:-1]]; h["ridge"] = r2(h["top"] + high); h["known"]["roof"] = "map"
            h["bodies"] = [{"id": "hipped roof 1", "is": "hipped roof", "of": "roof", "at": [r2(c.x), h["top"], r2(c.y)], "raised": {"outline": [[r2(x - c.x), r2(z - c.y)] for x, z in q], "high": r2(high), "top": .3}}]
for b in B:
    h = BY[b["id"]]; cuts = []
    for f in b["fences"]:
        w = LineString(f["way"]); all_ = [S[i][1].buffer(.1) for i in TS.query(w)] + [W[i][1].buffer(.1) for i in TW.query(w)]
        for a, e in zip(f["way"], f["way"][1:]):
            for g in all_:
                for k in bits(g.intersection(LineString([a, e]))): cuts.append([[r2(v) for v in k.coords[0]], [r2(v) for v in k.coords[-1]]])
    if cuts: h["open"] = cuts; n[0] += 1
    for q in b["paths"]:
        a, e, f, g = q["ring"][:4]; m = lambda u, v: ((u[0] + v[0]) / 2, (u[1] + v[1]) / 2); way = LineString([m(a, e), m(g, f)]); own = Polygon(q["ring"]).buffer(0); at = way.length
        for i in TS.query(own):
            if S[i][0] != "driveway":
                for k in bits(S[i][1].intersection(way)): at = min(at, way.project(shapely.Point(k.coords[0])), way.project(shapely.Point(k.coords[-1])))
        run = LineString([way.interpolate(0), way.interpolate(max(at, .01))]).buffer(own.area / way.length / 2, cap_style="flat")
        if any(W[i][0] != b["id"] and W[i][1].intersection(run).area > .1 for i in TW.query(run)) or at < .3: h["path"] = 0; n[2] += 1
        elif at < way.length - .1: h["path"] = r2(at + .1); n[1] += 1
put()
for _ in (1, 2):                                             # a door that moved needs its own ground
    for b in look():
        for d in b["doors"]:
            if "on" not in b and d["ground"] is not None and d["ends"] - d["ground"] > .12: BY[b["id"]].setdefault("steps", {})[d["id"]] = d["ground"]
    put()
print(k_); print(f"{shut} doors left out, {sheds} sheds have their door in another wall, {n[0]} fences are open somewhere, {n[1]} paths end sooner, {n[2]} have no room")
for f, t in KEEP.items(): open(f, "w").write(t)
