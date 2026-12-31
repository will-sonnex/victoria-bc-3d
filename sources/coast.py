"""`python sources/coast.py OUT.json [WEST NORTH EAST SOUTH]` (from the folder above): the coast all round, only its line, for places that nobody describes and for the view from afar. From Overture's ocean (OpenStreetMap), in metres of the place, to 4 m. Rings, with water on the outside; and which of them the box cuts."""
import json
import sys

import shapely
from shapely.geometry import box, shape
from shapely.ops import unary_union

from get import RELEASE, overture

out, *at = sys.argv[1:]; at = [float(v) for v in at] or [-13000, -10000, 9000, 7000]; B = box(*at)
sea = unary_union([shape(r["shape"]).buffer(0) for r in overture("base/water", at) if r.get("subtype") == "ocean"]); land = B.difference(sea).simplify(4); r1 = lambda v: round(v, 1)
L = sorted((p for p in getattr(land, "geoms", [land]) if p.area > 60), key=lambda p: -p.area)
with open(out, "w") as w: w.write(json.dumps({"what": "The coast, only its line: OpenStreetMap by way of Overture " + RELEASE + ", to 4 m", "box": at, "land": [{"cut": bool(p.exterior.distance(B.boundary) < 1), "rings": [[[r1(x), r1(z)] for x, z in list(q.coords)[:-1]] for q in (p.exterior, *(h for h in p.interiors if shapely.Polygon(h).area > 400))]} for p in L]}, separators=(",", ":")).replace('{"cut"', '\n{"cut"'))
print(len(L), "pieces of land,", sum(len(p.exterior.coords) for p in L), "corners")
