"""`python -m sources.homes.faults [TILE ...] [--all]`: looks over every building of the short form, on the ground that's really there, and says what's wrong, by kind and by tile. --all names every one; else a few of each kind.
It writes sources/homes/FAULTS.md: how many of each are left, tile by tile. Nothing here is a matter of taste: something hangs, is buried, or stands in something else.
OF=PLACE in front says of which place."""
import collections
import json
import os
import subprocess
import sys

import numpy as np
import shapely
from shapely.geometry import LineString, Point, Polygon

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
from engine.lines import lines  # noqa: E402
from sources.homes.where import LIVE, NEXT, OF, files, has  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__)); ARG = [a for a in sys.argv[1:] if not a.startswith("-")]; P = has("place"); street = json.load(open(f"{NEXT[-1]}/place.json")).get("frame of street, standing, harbour, land and town")
B = [json.loads(l) for l in subprocess.run(["node", "--max-old-space-size=6000", f"{HERE}/faults.mjs", ",".join(ARG)], capture_output=True, text=True, check=True).stdout.splitlines()]
tiles = {os.path.basename(f)[:-5]: json.load(open(f)) for f in files("tiles")}
surface = collections.defaultdict(list)
for t in tiles.values():
    for s in t["surfaces"]:
        p = Polygon(s["rings"][0], s["rings"][1:]).buffer(0)
        if not p.is_empty: surface[s["is"]].append(p)
TREES = {k: (shapely.STRtree(v), v) for k, v in surface.items()}; hit = lambda k, g: [TREES[k][1][i] for i in TREES[k][0].query(g, predicate="intersects")] if k in TREES else []
trunks = [(Point(q[1], q[2]), (q[6] if len(q) > 6 and q[6] else .3)) for t in tiles.values() for q in t["trees"]]; WOOD = shapely.STRtree([p for p, _ in trunks])
for b in B: b["shape"] = Polygon(b["outline"], b.get("holes") or []).buffer(0)
OWN = []
for f in files("buildings"):
    d = json.load(open(f)); a = d.get("frame") or street
    for q in d["parts"]: OWN.append((d["id"], Polygon([(x + a[0], z + a[2]) for x, z in q["outline"]]).buffer(0), q["below"] + a[1], q["top"] + a[1]))
WALLS = [(b["id"], b["shape"], b["foot"], b["top"]) for b in B] + OWN + [(h["id"], Polygon(h["outline"], h.get("holes") or []).buffer(0), h["foot"], h["top"]) for h in [h for v in NEXT[1:] for h in lines(v)]]; STAND = shapely.STRtree([w[1] for w in WALLS]); others = lambda g, me: [WALLS[i] for i in STAND.query(g, predicate="intersects") if WALLS[i][0] != me]
found = collections.defaultdict(list); add = lambda kind, b, by, what: found[kind].append((b["tile"], b["id"], b["type"], round(float(by), 2), what))
deep = lambda a, b, d: not a.intersection(b).buffer(-d / 2).is_empty                              # they share more than a strip d wide
# every wall says what it's made of, in a word a hand knows how to draw; and wood, brick and stone also how they're laid
SORTS = {"brick", "stone", "sandstone", "limestone", "painted wood", "concrete", "stucco", "plaster", "painted stone", "painted metal", "metal sheet", "canvas", "glass", "gravel"}; LAID = {"brick", "stone", "sandstone", "limestone", "painted wood"}
def made(b, walls):
    for part, what, how in walls:
        if what not in SORTS: add("10 wall of nothing", b, 1, f"{part}: {what}")
        elif what in LAID and not how: add("10 wall that doesn't say how it's laid", b, 1, f"{part}: {what}")
for f in files("buildings") if not LIVE else ():
    d = json.load(open(f)); a = d.get("frame") or street; x, z = d["parts"][0]["outline"][0]; M = d["materials"]
    made({"tile": "_".join(str(int((v - o) // P["tile size"])) for v, o in zip((x + a[0], z + a[2]), P["tile 0 0"])), "id": d["id"], "type": d.get("type", "")}, [(p["id"], M.get(p["wall"], {}).get("is"), M.get(p["wall"], {}).get("finish")) for p in d["parts"]])
for b in B:
    if b["out"]: continue
    s = b["shape"]; made(b, b["walls"])
    if "on" not in b and b["low"] is not None:
        if b["below"] - b["low"] > .3: add("1 floats", b, b["below"] - b["low"], "its lowest wall ends above the ground")
        if b["top"] - b["high"] < 1.5: add("1 buried", b, b["high"] - b["top"], "its walls hardly show, on one side at least")
    for d in b["doors"]:
        if "on" in b or d["ground"] is None or d["ahead"] is None: continue
        if d["ahead"] - d["sill"] > .5: add("1 door below the ground", b, d["ahead"] - d["sill"], d["id"])
        if "shop" in d["id"] and d["base"] > d["sill"] + .1: add("7 shop behind the base", b, d["base"] - d["sill"], d["id"])
        if "shop" in d["id"] and d["sill"] - d["ground"] > .4: add("7 shop door over the ground", b, d["sill"] - d["ground"], d["id"])
        if d["ends"] - d["ground"] > .3: add("3 door hangs", b, d["ends"] - d["ground"], d["id"])
        x, z = d["at"]; n = d["n"]; ahead = LineString([(x + n[0] * .25, z + n[1] * .25), (x + n[0] * 1.2, z + n[1] * 1.2)]).buffer(.35, cap_style="flat")
        for o in others(ahead, b["id"]):
            if o[2] < d["sill"] + 1.5 and o[3] > d["sill"] + .5: add("3 door behind a wall", b, 1, f"{d['id']}, {o[0]}"); break
        if any(trunks[i][0].distance(ahead) < trunks[i][1] for i in WOOD.query(ahead.buffer(1))): add("3 door into a tree", b, 1, d["id"])
        if "shop" not in d["id"] and d["reach"] > .1:
            stairs = LineString([(x, z), (x + n[0] * d["reach"], z + n[1] * d["reach"])]).buffer(.5, cap_style="flat").difference(s.buffer(.05)); a = sum(p.intersection(stairs).area for k in ("sidewalk", "road") for p in hit(k, stairs))
            if a > .15: add("8 stairs on a sidewalk", b, a, d["id"])
    if b["type"] in ("shed", "dock hut") and "on" not in b and not b["measured"] and b["top"] - b["ground"] > 4.6 and not any(o[3] > b["top"] - 1.05 for o in others(s.buffer(.5), b["id"])): add("9 shed like a tower", b, b["top"] - b["ground"], "metres high")
    if b["foot"] < 0 and "on" not in b and b["lowest"] < .3: add("9 window in the water", b, .3 - b["lowest"], "its lowest opening")
    for q in b["roofs"]:
        if abs(q["eave"] - q["wall"]) > .15: add("2 roof off its walls", b, q["eave"] - q["wall"], q["id"])
        free = Polygon(q["outline"]).buffer(0).difference(s.buffer(.8))
        if free.buffer(-.4).area > 1: add("2 roof hangs over nothing", b, free.area, f"{q['id']}, square metres")
    for q in b["up"]:
        if q["gap"] > .1: add("2 chimney or dormer in the air", b, q["gap"], q["id"])
        if q["hidden"] > 0: add("2 chimney or dormer under the roof", b, q["hidden"], q["id"])
    if "on" not in b:
        for o in others(s, b["id"]):
            over = s.intersection(o[1]).area; k = b["top"] - o[3]          # each pair once, with the lower one; and a tower that rises out of its own block is as it should be
            if (k > .01 or abs(k) <= .01 and b["id"] < o[0]) or o[3] < b["foot"] + 1 or o[2] > b["top"] - 1 or over > .8 * o[1].area or not deep(s, o[1], .5): continue
            add("4 all inside another building" if over > .8 * s.area else "4 partly in another building", b, over, o[0])
        for k in ("road", "sidewalk"):
            q = [p for p in hit(k, s) if deep(s, p, .5)]
            if q: add(f"4 in a {k}", b, sum(s.intersection(p).area for p in q), "square metres")
    for f in b["fences"]:
        w = LineString(f["way"])
        for k in ("road", "driveway", "sidewalk"):
            l = sum(p.buffer(-.15).intersection(w).length for p in hit(k, w))
            if l > .5: add(f"5 {'hedge' if f['is'] == 'hedge' else 'fence'} on a {k}", b, l, f["id"])
        l = sum(o[1].buffer(-.1).intersection(w).length for o in others(w, "")) 
        if l > .3: add("5 fence through a building", b, l, f["id"])
    for f in b["paths"]:
        g = Polygon(f["ring"]).buffer(0)
        if sum(p.intersection(g).area for p in hit("road", g)) > .5: add("5 path on a road", b, sum(p.intersection(g).area for p in hit("road", g)), f["id"])
        l = sum(o[1].buffer(-.1).intersection(g).area for o in others(g, b["id"]))
        if l > .3: add("5 path through a building", b, l, f["id"])
kind = collections.defaultdict(list)
for b in B: b["each"] = b["triangles"] / max(20, b["shape"].length * max(1, b["top"] - b["ground"])); kind[b["type"]].append(b["each"])
for b in B:
    m = float(np.median(kind[b["type"]]))
    if not b["out"] and b["triangles"] > 9000 and b["each"] > 3 * m: add("6 triangles beyond its kind", b, b["each"] / m, f"{b['triangles']:.0f} at .035")
print(len(B), "buildings in", len({b["tile"] for b in B}), "tiles")
for k in sorted(found):
    l = sorted(found[k], key=lambda q: -q[3]); print(f"{k:36}{len(l):5} in {len({q[0] for q in l}):2} tiles | " + ("\n    " if "--all" in sys.argv else " ; ").join(f"{q[0]} {q[1]} {q[2]} {q[3]} {q[4]}" for q in l[: None if "--all" in sys.argv else 4]))
if not ARG:
    names = sorted(found); rows = collections.defaultdict(collections.Counter); [rows[q[0]].update([k]) for k in names for q in found[k]]; os.environ.get("LIST") and json.dump({k: [list(q) for q in v] for k, v in found.items()}, open(os.environ["LIST"], "w"))
    with open(f"{HERE}/FAULTS{'-NEXT' if OF else '-OUTER' if LIVE else ''}.md", "w") as w: w.write("# What's wrong with the buildings, tile by tile\n\nMade by `python -m sources.homes.faults`, never by hand. It looks for what hangs, is buried or stands in something else, on the real ground; not for what's untrue. The game's own landmarks aren't looked at.\n\n| | all | " + " | ".join(names) + " |\n|---|" + "---|" * (len(names) + 1) + "\n| **all** | " + f"{sum(len(v) for v in found.values())} | " + " | ".join(str(len(found[k])) for k in names) + " |\n" + "".join(f"| {t} | {sum(rows[t].values())} | " + " | ".join(str(rows[t][k] or "") for k in names) + " |\n" for t in sorted(rows, key=lambda t: -sum(rows[t].values()))))
