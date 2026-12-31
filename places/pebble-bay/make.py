"""`python places/pebble-bay/make.py` (from the folder above): writes a tiny town that's nowhere, 400 m wide: tiles/0_0.json and houses/0_0.json. It shows how little a place needs, and proves that the engine knows no real one.
Nothing in it is measured: two streets that cross, a square with a pond, a hill, some shops and forty houses. Change a number, run it again, and bake it: README.md."""
import json
import math
import os
import random

import shapely
import shapely.affinity
from shapely.geometry import LineString, Point, Polygon, box

HERE = os.path.dirname(os.path.abspath(__file__)); SIZE = 400; dice = random.Random(7); r = lambda v: round(v, 2)
hill = lambda x, z: 4 + 9 * math.exp(-((x - 330) ** 2 + (z - 60) ** 2) / 9000) + .8 * math.sin(x / 70) * math.cos(z / 90)
rows = [[r(hill(i * 5, k * 5)) for i in range(81)] for k in range(81)]
def ground(x, z):
    i, k = min(int(x // 5), 79), min(int(z // 5), 79); u, v = x / 5 - i, z / 5 - k
    return rows[k][i] * (1 - u) * (1 - v) + rows[k][i + 1] * u * (1 - v) + rows[k + 1][i] * (1 - u) * v + rows[k + 1][i + 1] * u * v

# ---- the ground: every spot of the tile is in exactly one surface
ALL = box(0, 0, SIZE, SIZE); W = 4.5; ways = {"Main Street": [(0, 200), (400, 200)], "Hill Road": [(200, 0), (200, 400)], "Goose Lane": [(200, 90), (400, 90)]}
road = shapely.union_all([LineString(w).buffer(W, cap_style="flat") for w in ways.values()]).buffer(-4, join_style="mitre").buffer(4, join_style="mitre"); road = road.buffer(5).buffer(-5).intersection(ALL)      # round corners at the curbs
walk = road.buffer(2.6).intersection(ALL).difference(road); pond = shapely.affinity.scale(Point(135, 268).buffer(1, quad_segs=10), 24, 15)
level = r(min(ground(x, z) for x, z in pond.exterior.coords) - .25); green = box(30, 215, 185, 330); paths = shapely.union_all([LineString([(30, 235), (100, 243), (185, 236)]).buffer(1.3), LineString([(100, 243), (92, 268), (108, 330)]).buffer(1.3)]).difference(pond).intersection(green)
play = box(40, 285, 66, 309); surfaces = []
def lay(what, g, **more):
    for p in getattr(g, "geoms", [g]):
        if p.geom_type == "Polygon" and p.area > .05: surfaces.append({"id": f"{what} {len(surfaces) + 1}", "is": what, **({"up": .12} if what not in ("road", "water") else {}), **more, "rings": [[[r(a), r(b)] for a, b in ring.coords[:-1]] for ring in (p.exterior, *p.interiors)]})

# ---- houses along both sides of the streets, each on its lot, turned to the street
houses, trees, things, used = [], [], [], [green, road.union(walk)]; OLD = ["queen anne cottage", "edwardian cottage", "craftsman", "foursquare", "worker's cottage"]
def house(sort, x, z, nx, nz, wide, deep, storeys, shops=False):
    """x, z: the middle of its front. nx, nz: the way that looks, to the street."""
    ux, uz = -nz, nx; at = lambda a, b: [r(x + ux * a - nx * b), r(z + uz * a - nz * b)]; o = [at(wide / 2, 0), at(-wide / 2, 0), at(-wide / 2, deep), at(wide / 2, deep)]
    if not Polygon(o).is_valid or any(Polygon(o).buffer(.8).intersects(u) for u in used) or not ALL.buffer(-2).contains(Polygon(o)): return
    lie = [r(ground(*p)) for p in o]; floor = r(max(lie[:2]) + (.15 if shops else .7)); top = r(floor + 3.1 * storeys + (1 if shops else 0)); ridge = r(top + min(wide, deep) * .42); n = len(houses) + 1
    houses.append({"id": f"house {n}", "type": sort, "seed": n * 37 % 997, "storeys": storeys, "outline": o, "foot": r(min(lie) - .4), "ground": floor, "top": top, "lie": lie, **({"shops": [{"wall": 0, "at": 3, "wide": 6}, {"wall": 0, "at": 9, "wide": 6}]} if shops else {"ridge": ridge, "roof": [{"is": "gable" if n % 3 else "hip", "box": [o[1], o[2], o[3], o[0]], "ridge": ridge}]}), "door": [0, r(wide / 2 + (0 if shops else dice.uniform(-1.5, 1.5)))], "front": 0, "known": {"outline": "made up", "heights": "made up", "sort": "made up"}}); used.append(Polygon(o))
for z, s in ((200, -1), (200, 1)):                           # shops where the streets cross
    for x in (155, 169, 183, 217, 231, 245): house("old shops", x, z + s * 8, 0, -s, 12, 16, 2, True)
for x in range(14, 400, 17):
    for z, s in ((200, -1), (200, 1), (90, -1), (90, 1)): house(dice.choice(OLD), x, z + s * dice.uniform(12.5, 14.5), 0, -s, dice.uniform(8, 10.5), dice.uniform(10, 14), dice.choice((1, 1, 2)))
for z in range(14, 400, 17):
    for s in (-1, 1): house(dice.choice(OLD), 200 + s * dice.uniform(12.5, 14.5), z, -s, 0, dice.uniform(8, 10.5), dice.uniform(10, 14), dice.choice((1, 1, 2)))

# ---- what stands about
free = lambda x, z, by: not any(u.distance(Point(x, z)) < by for u in used[2:]) and road.union(walk).distance(Point(x, z)) > 1.2 and pond.distance(Point(x, z)) > 1.5 and paths.distance(Point(x, z)) > 1.2 and play.distance(Point(x, z)) > 2
for _ in range(900):
    x, z = dice.uniform(4, 396), dice.uniform(4, 396)
    if len(trees) < 150 and free(x, z, 3.5) and all(math.hypot(t[1] - x, t[2] - z) > 6 for t in trees): high = dice.uniform(5, 14); trees.append([len(trees), r(x), r(z), r(high), r(high * .28), dice.choice(("maple", "oak", "plum", "fir")), r(dice.uniform(.02, .2))])
put = lambda what, x, z, turned: things.append({"id": f"{what} {len(things) + 1}", "is": what, "at": [r(x), r(z)], "turned": turned})
for x in range(20, 400, 36):
    if abs(x - 200) > 14: put("street light", x, 205.4, 180); put("street light", x + 14 if x + 14 < 398 else x, 194.6, 0)
for x, z, t in ((112, 239, 0), (84, 238, 0), (97, 280, 90)): put("bench", x, z, t)
put("bin", 118, 239, 0); put("swings", 46, 292, 0); put("slide", 58, 298, 90); put("spring animal", 50, 304, 40); put("picnic table", 160, 300, 20); put("hydrant", 207.3, 210, 90)

lay("road", road); lay("sidewalk", walk); rest = ALL.difference(road.union(walk)); lay("water", pond, at=level); lay("path", paths); lay("rubber", play, of="#647f96"); lay("grass", rest.difference(shapely.union_all([pond, paths, play])))
edge = shapely.line_merge(road.boundary.intersection(ALL.buffer(-.01))); 
def right(l):
    """The way one goes along a kerb with the road on the right"""
    (ax, az), (bx, bz) = l.coords[0], l.coords[1]; d = math.hypot(bx - ax, bz - az); beside = Point((ax + bx) / 2 - (bz - az) / d * .2, (az + bz) / 2 + (bx - ax) / d * .2); return list(l.coords) if road.contains(beside) else list(l.coords)[::-1]
kerbs = [{"id": f"kerb {n + 1}", "way": [[r(a), r(b)] for a, b in right(l)], "high": .12} for n, l in enumerate(g for g in getattr(edge, "geoms", [edge]))]
paint = [{"id": f"paint {n + 1}", "is": "centre line", "of": "yellow", "way": [list(map(float, a)), list(map(float, b))], "wide": .14, "dashes": [3, 3]} for n, (a, b) in enumerate((((8, 200), (184, 200)), ((216, 200), (392, 200)), ((200, 8), (200, 78)), ((200, 216), (200, 392))))]
paint += [{"id": f"crossing {n + 1}", "is": "crossing", "of": "white", "way": w, "wide": 2.6, "bars": [.5, .6]} for n, w in enumerate(([[188, 195.7], [188, 204.3]], [[195.7, 212], [204.3, 212]]))]
tile = {"tile": "0_0", "known": {"everything": "made up"}, "units": "metres, as in the engine's README", "heights": {"west": 0, "north": 0, "every": 5, "rows": rows}, "water": {"up": .2}, "surfaces": surfaces, "bridges": [], "kerbs": kerbs, "paint": paint, "trees": trees, "hedges": [], "wires": [], "walls": [], "fences": [], "steps": [], "trails": [], "things": things}
def write(f, d, long):
    os.makedirs(os.path.dirname(f"{HERE}/{f}"), exist_ok=True)
    with open(f"{HERE}/{f}.new", "w") as o: o.write("{\n" + ",\n".join(f' "{k}": ' + ("[\n  " + ",\n  ".join(json.dumps(q) for q in v) + "\n ]" if k in long and v else json.dumps(v)) for k, v in d.items()) + "\n}\n")
    os.replace(f"{HERE}/{f}.new", f"{HERE}/{f}")          # only once it's whole: somebody may be reading
write("tiles/0_0.json", tile, ("surfaces", "kerbs", "paint", "trees", "things")); write("houses/0_0.json", {"units": "metres", "tile": "0_0", "houses": houses}, ("houses",)); write("houses/sources.json", {"made up": "guessed: made up, like everything here"}, ()); print(len(houses), "houses,", len(trees), "trees,", len(things), "things,", len(surfaces), "surfaces")
