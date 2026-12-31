"""`python sources/seams.py PLACE [PLACE ...]`: where a tile's edge runs along a sidewalk, one tile may call it sidewalk and the next one paving or path, which shows as a dead straight line. So a narrow piece of paving or path that lies along the edge against a sidewalk next door is sidewalk too. Changes the tiles of PLACE, only the name of the piece. Running it again changes nothing."""
import glob
import json
import re
import sys

import shapely
from shapely.geometry import LineString, Polygon

T, OX, OZ = 400, -1400, -2200; tiles = {f.split("/")[-1][:-5]: f for p in sys.argv[1:] for f in glob.glob(p + "/tiles/*.json")}; text = {t: open(f).read() for t, f in tiles.items()}

def along(t, line, axis, at, kinds):
    """The pieces of these kinds that lie along one edge of a tile: where, which, and how wide."""
    for s in json.loads(text[t])["surfaces"]:
        if s["is"] in kinds and "at" not in s and any(abs(p[axis] - at) < .3 for p in s["rings"][0]):
            g = shapely.make_valid(Polygon(s["rings"][0], s["rings"][1:])); l = g.buffer(.03).intersection(line)
            if l.length > 2: yield l, s, 2 * g.area / g.length

change, metres = {}, 0
for t in sorted(tiles):
    i, k = map(int, t.split("_")); x, z = OX + T * i, OZ + T * k
    for u, line, axis, at in ((f"{i + 1}_{k}", LineString([(x + T, z), (x + T, z + T)]), 0, x + T), (f"{i}_{k + 1}", LineString([(x, z + T), (x + T, z + T)]), 1, z + T)):
        if u not in tiles: continue
        for a, b in ((t, u), (u, t)):
            walk = shapely.union_all([l for l, *_ in along(a, line, axis, at, ("sidewalk",))])
            for l, s, wide in along(b, line, axis, at, ("paving", "path")):
                m = l.intersection(walk).length
                if m > 2 and m > .5 * l.length and wide < 5 and m > .3 * max(shapely.Polygon(s["rings"][0]).length / 2, 1): change.setdefault(b, []).append(s["id"]); metres += m
for t, ids in change.items():
    v = text[t]; n = max([int(q) for q in re.findall(r'"id": ?"sidewalk (\d+)"', v)] or [0])
    for i in dict.fromkeys(ids):
        n += 1; v, c = re.subn(rf'("id": ?"){i}("[^{{}}]*?"is": ?"){i.split()[0]}"', rf'\g<1>sidewalk {n}\g<2>sidewalk"', v, count=1); assert c == 1, (t, i)
    json.loads(v); open(tiles[t], "w").write(v)
print(sum(len(set(v)) for v in change.values()), "pieces in", len(change), "tiles are sidewalk now, along", round(metres), "m of edge")
