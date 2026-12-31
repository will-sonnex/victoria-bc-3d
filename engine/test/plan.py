"""`python -m engine.test.plan`: is a tile's ground whole, near and far, also piece by piece? Any piece may be drawn near while its neighbour is drawn far."""
import json
import os
import tempfile

import numpy as np
import shapely
from shapely.geometry import Polygon, box

from .. import plan

r = np.random.default_rng(3); n = 81; y = np.cumsum(r.normal(0, .15, (n, n)), 1); y[:, :30] = 2
sq = lambda a, b, c, d: [[a, b], [c, b], [c, d], [a, d]]
road = [[0, 137.3], [400, 171.9], [400, 180.4], [0, 146.1]]
rest = [Polygon(sq(0, 0, 400, 400)).difference(Polygon(road)).difference(Polygon(sq(211.7, 230.2, 263.3, 301.9)))]; parts = [p for q in rest for p in getattr(q, "geoms", [q])]
D = dict(heights=dict(west=1000, north=-600, every=5, rows=y.tolist()), surfaces=[dict(id=f"grass {i}", **{"is": "grass"}, rings=[[[x + 1000, z - 600] for x, z in g.coords[:-1]] for g in (p.exterior, *p.interiors)]) for i, p in enumerate(parts)] + [dict(id="road", **{"is": "road"}, rings=[[[x + 1000, z - 600] for x, z in road]]), dict(id="pond", **{"is": "water"}, at=1, rings=[[[x + 1000, z - 600] for x, z in sq(211.7, 230.2, 263.3, 301.9)]])])
with tempfile.TemporaryDirectory() as t:
    os.makedirs(f"{t}/tiles"); json.dump(D, open(f"{t}/tiles/a.json", "w")); plan.tile(t, "a", f"{t}/o.json"); G = json.load(open(f"{t}/o.json"))
cells = {}
for c in G["cells"]:
    for far in (False, True): cells[c["id"], far] = shapely.union_all([Polygon(np.array(a["P"]).reshape(-1, 2)[t]) for a in c["areas"] if a["far"] == far for t in np.array(a["T"]).reshape(-1, 3)])
ids = sorted({k for k, _ in cells}); whole = box(1000, -600, 1400, -200)
for how in ("near", "far", *range(4)):
    got = shapely.union_all([cells[k, how == "far" if isinstance(how, str) else bool(r.integers(2))] for k in ids]); miss = whole.difference(got.buffer(.03)).area
    assert miss < .5, f"{how}: {miss:.1f} m2 of ground are missing"
print("the ground is whole, whichever pieces are near or far")
