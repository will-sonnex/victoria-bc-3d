"""`python -m engine.plan PLACE OUT.json` for a street of its own, `python -m engine.plan PLACE TILE OUT.json` for a tile: the ground of a place as flat triangles, for a hand that has no geometry library of its own (the cartoon). In pieces of 45 m along the street."""
import json
import os
import sys

import numpy as np
import shapely
import shapely.ops
from shapely.geometry import Polygon, box
from shapely.ops import unary_union

from .ground import Street, polys

LONG = 45
CELL = 80            # how wide a piece of ground is. The big squares it's made of from afar (20 m) must fit into it, or a strip is missing where a near piece meets a far one


def main(place, out):
    read = lambda n: json.load(open(f"{place}/{n}.json")); D = read("street"); st = Street(D); H = read("harbour") if os.path.exists(f"{place}/harbour.json") else None
    road, isl, ways = st.road(); s0, s1 = D["road"]["from"], D["road"]["to"]; pieces = {}
    walls = unary_union([Polygon(p["outline"]).buffer(0) for f in sorted(os.listdir(f"{place}/buildings")) for p in read(f"buildings/{f[:-5]}")["parts"]])
    def put(shape, of, up, cell=None, worn=1, beyond=False):
        for q in polys(shape):
            if q.area < 1e-3: continue
            x0, y0, x1, y1 = q.bounds; cells = [q] if cell is None else [r for i in np.arange(np.floor(x0 / cell), x1 / cell) for j in np.arange(np.floor(y0 / cell), y1 / cell) for r in polys(q.intersection(box(i * cell, j * cell, (i + 1) * cell, (j + 1) * cell)))]
            for c in cells:
                c = c.simplify(.004 if cell else .015)
                if c.area < 1e-3: continue
                k = int(st.st(*c.representative_point().coords[0])[0] // LONG); a = pieces.setdefault(k, {}).setdefault(f"{of} {up} {worn} {beyond}", dict(of=of, up=up, beyond=beyond, worn=worn, paint=cell is None, P=[], T=[]))
                for t in polys(shapely.constrained_delaunay_triangles(c)):
                    p = np.array(t.exterior.coords)[:3]; n = len(a["P"]) // 2
                    a_, b_ = p[1] - p[0], p[2] - p[0]
                    if a_[0] * b_[1] - a_[1] * b_[0] > 0: p = p[::-1]                       # seen from above, with z to the south
                    a["P"] += p.round(3).ravel().tolist(); a["T"] += [n, n + 1, n + 2]
    home = st.band(s0, s1, -60, 20); put(ways.intersection(home), D["road"]["of"], 0, 9); put(ways.difference(home), D["road"]["of"], 0, 24, beyond=True)
    for p, c, k in st.paint(): put(p.intersection(ways), c, .014 if c != "green" else .007, worn=k)
    W, kerb = D["walks"], D["kerbs"]; up = kerb["high"]; inner = road.buffer(.05)
    put(isl.buffer(-.05), W["east"]["of"], up, 9)
    line = [tuple(q) for q in st.at(np.linspace(s1, s0, 200), np.full(200, 0.))]
    far = st.at(np.array([s1, s0]), np.array([110., 110.])); e = Polygon([tuple(far[1]), *[tuple(q) for q in st.at(np.linspace(s0, s1, 60), np.full(60, 110.))][1:-1], tuple(far[0])] + line).buffer(0)
    near = Polygon([tuple(q) for q in st.at(np.linspace(s0, s1, 90), np.full(90, 20.))] + line).buffer(0)
    put(near.difference(inner).difference(walls), W["east"]["of"], up, 9); put(e.difference(near).difference(inner).difference(walls), W["east"]["of"], up, 24, beyond=True)
    if H:
        w = H["wall"]; q = w["then along the street"]; edge = [tuple(p) for p in w["line"]] + [tuple(p) for p in st.at(np.linspace(q["from"], q["to"], 100), np.full(100, q["at"]))]
        west = Polygon([tuple(q_) for q_ in st.at(np.linspace(s0, q["to"], 200), np.full(200, 0.))] + edge[::-1]).buffer(0).difference(inner); zs = W["west"]["from"]
        put(west.intersection(st.band(zs, s1, -9, 0)), W["west"]["of"], up, 9); new = [st.warp(box(n["from"], n["left"], n["from"] + n["long"], n["right"])) for n in W["west"]["new concrete"]]
        for n in new: put(n.intersection(west), "concrete", up + .01)
        sq = W["square"]; b = sq["bands"]; plaza = west.difference(st.band(zs, s1, -12, 1)); bands = unary_union([st.warp(box(s0, t, zs, t + b["wide"]), 1) for t in b["along at"]] + [st.warp(box(s, -30, s + b["wide"], 0), 2) for s in np.arange(zs % b["across every"], zs, b["across every"])])
        path = st.band(s0, zs, -6.4, 0); put(plaza.difference(path), sq["of"], up, 9); put(plaza.intersection(path), sq["path of"], up, 9); put(plaza.intersection(bands), b["of"], up + .01)
    kerbs = [dict(way=np.round(np.array(shapely.LineString(k[0]).simplify(.03).coords), 3).tolist(), closed=k[1], of=k[2]) for k in st.kerbs(road, isl)]
    # words, as a hand without a font can draw them
    from .kit.letters import SANS, text
    words = {}
    says = [f.get("says") for f in read("standing")["furniture"]] + [g["says"] for f in sorted(os.listdir(f"{place}/buildings")) for p in read(f"buildings/{f[:-5]}")["parts"] for q in [*p["walls"], *p.get("patterns", {}).values()] for g in q.get("signs", ())]
    for w in says:
        if not w or w == "walk" or w in words: continue
        P, _, _, _, T, _ = text(w, 1., "paint", (1, 1, 1), 0, SANS, middle=False).data(); x = P[:, 0].min(); words[w] = dict(P=np.round(np.column_stack([P[:, 0] - x, P[:, 1]]), 3).ravel().tolist(), T=T.ravel().tolist(), wide=round(float(np.ptp(P[:, 0])), 3))
    json.dump(dict(words=words, pieces=[dict(id=f"ground {k}", areas=list(v.values())) for k, v in sorted(pieces.items())], kerbs=kerbs, edge=np.round(edge, 3).tolist() if H else None, line=[[round(float(v), 4) for v in (s, *st.at(s, 0), st.heading(s))] for s in np.arange(0, st.S[-1], 1)]), open(out, "w"))
    print("ground:", sum(len(a["T"]) // 3 for v in pieces.values() for a in v.values()), "triangles in", len(pieces), "pieces")


def tile(place, name, out):
    """The surfaces and paint of tiles/NAME.json as triangles that lie on the heights exactly: cut along the same squares and slants as height.js has (`fine`), and coarser for further off (`far`). In pieces of CELL metres."""
    D = json.load(open(f"{place}/tiles/{name}.json")); H = D["heights"]; e, X, Z = H["every"], H["west"], H["north"]; cells = {}
    # near by, the ground is cut into squares as big as it's flat to a centimetre and a half: 20, 10 or 5 m. So nothing is higher or lower than the heights say
    R = np.array(H["rows"], float); N = len(R) - 1; flat, wide_ = [], []
    def split(i, j, w, off=.015, least=1, out=flat):
        q = R[j:j + w + 1, i:i + w + 1]; v, u = np.mgrid[0:w + 1, 0:w + 1] / w; p = np.where(u > v, q[0, 0] + (q[0, -1] - q[0, 0]) * u + (q[-1, -1] - q[0, -1]) * v, q[0, 0] + (q[-1, 0] - q[0, 0]) * v + (q[-1, -1] - q[-1, 0]) * u)
        if w == least or np.abs(p - q).max() < off: out.append((i, j, w)); return
        for a in (0, w // 2):
            for b in (0, w // 2): split(i + a, j + b, w // 2, off, least, out)
    for i in range(0, N, 4):
        for j in range(0, N, 4): split(i, j, 4)
    for i in range(0, N, 8):
        for j in range(0, N, 8): split(i, j, 8, .12, 4, wide_)          # and from far off to twelve: 40 or 20 m
    def lay(shape, of, up, paint, key, at=None, which=(False,)):
        for q in polys(shape):
            if q.area < 2e-3: continue
            q = q.simplify(.02); x0, y0, x1, y1 = q.bounds; shapely.prepare(q)
            for far in which:
                squares = wide_ if far else flat if at is None else [(i, j, 4) for i in range(0, N, 4) for j in range(0, N, 4)]
                for i, j, wide in squares:
                        size = wide * e; a, b = X + i * e, Z + j * e
                        if a > x1 or b > y1 or a + size < x0 or b + size < y0: continue
                        sq = box(a, b, a + size, b + size)
                        if not q.intersects(sq): continue
                        k = f"{int((a - X) // CELL)} {int((b - Z) // CELL)}"; c = cells.setdefault(k, {}).setdefault((key, of, up, far, at), dict(of=of, up=up, at=at, paint=paint, far=far, P=[], T=[], **({"colour": key} if key[:1] == "#" else {})))
                        for t in ((Polygon([(a, b), (a + size, b), (a + size, b + size)]), Polygon([(a, b), (a + size, b + size), (a, b + size)])) if not far else (sq,)):
                            for r in polys(t if q.contains(t) else q.intersection(t)):
                                if r.area < 1e-3: continue
                                for u in polys(shapely.constrained_delaunay_triangles(r)):
                                    p = np.array(u.exterior.coords)[:3]; m, n = p[1] - p[0], p[2] - p[0]
                                    if m[0] * n[1] - m[1] * n[0] > 0: p = p[::-1]
                                    o = len(c["P"]) // 2; c["P"] += p.round(3).ravel().tolist(); c["T"] += [o, o + 1, o + 2]
    ring = lambda q: Polygon(q["rings"][0], q["rings"][1:]).buffer(0)
    for q in D["surfaces"] + (D["water"] if isinstance(D.get("water"), list) else []): lay(ring(q), q["is"], q.get("up", 0), False, q.get("of", ""), q.get("at"))
    # from far off: road, grass, bare earth and one colour for all that's paved, with edges that are true to half a metre. All of them at once, or there'd be cracks between them
    FAR = {"parking lot": "road", "gravel": "earth", "rubber": "earth"}; some = {}
    for q in D["surfaces"]: k = FAR.get(q["is"], q["is"] if q["is"] in ("road", "grass", "earth", "water", "dock") or q.get("at") is not None else "paving"); some.setdefault((k, q.get("at")), []).append((ring(q), q.get("up", 0)))
    land = [(k, unary_union([g for g, _ in v]).buffer(1, join_style="mitre", mitre_limit=2).buffer(-.97, join_style="mitre", mitre_limit=2), max(u for _, u in v)) for (k, at), v in some.items() if at is None]; left = box(X, Z, X + N * e, Z + N * e); parts = []
    # what's paved but narrow, such as a path, is as good as the grass round it
    pave = next((v for v in land if v[0] == "paving"), None)
    if pave and any(v[0] == "grass" for v in land): thin = pave[1].difference(unary_union([p for p in polys(pave[1].buffer(-1.3, quad_segs=1)) if p.area > 12]).buffer(1.4, join_style="mitre")); land = [(k, g.difference(thin) if k == "paving" else g.union(thin) if k == "grass" else g, u) for k, g, u in land]
    for k, g, u in sorted(land, key=lambda v: ("road", "grass", "paving").index(v[0]) if v[0] in ("road", "grass", "paving") else 9): g = shapely.set_precision(g.intersection(left), .01); left = left.difference(g).buffer(-.02).buffer(.02, join_style="mitre") if k != "road" else left.difference(g); parts += [(k, p, u) for p in polys(g) if p.area > (6 if k != "road" else 1)]
    if parts:
        quays = unary_union([g for (_, at), v in some.items() if at is not None for g, _ in v])          # what lies at a height of its own, such as quays: nothing of the ground may hang over it
        gone = left.union(box(X, Z, X + N * e, Z + N * e).difference(unary_union([p for _, p, _ in parts]))); parts += [("grass" if any(k == "grass" for k, _, _ in parts) else parts[-1][0], p, max(u for _, _, u in parts)) for p in polys(shapely.set_precision(gone.difference(quays), .01)) if p.area > .3 and not quays.buffer(.2).contains(p)]
        for (k, _, u), g in zip(parts, shapely.coverage_simplify([p for _, p, _ in parts], .7)): lay(g, k, u, False, "", None, (True,))
    # where land ends at the water there's a side, or one would look in under it. Not at a quay: that has its walls
    wet = unary_union([ring(q) for q in D["surfaces"] if q["is"] == "water"] or [Polygon()]); own = unary_union([ring(q) for q in D["surfaces"] if q.get("at") is not None] or [Polygon()]).buffer(.05); shore = wet.boundary.difference(own).intersection(box(X + .1, Z + .1, X + N * e - .1, Z + N * e - .1)) if not wet.is_empty else None; sides = {}
    for l in getattr(shore, "geoms", [shore] if shore is not None else []):
        if l.geom_type != "LineString" or l.length < .05: continue
        l = shapely.segmentize(l.simplify(.02), 2.5); c = np.array(l.coords)
        for p, q in zip(c, c[1:]):
            m, u = (p + q) / 2, (q - p) / max(np.hypot(*(q - p)), 1e-9)
            if wet.contains(shapely.Point(m + np.array([u[1], -u[0]]) * .03)): p, q = q, p                    # land is on its left: x, z, with z to the south
            sides.setdefault(f"{int((m[0] - X) // CELL)} {int((m[1] - Z) // CELL)}", []).append([round(float(v), 3) for v in (*p, *q)])
    for (k, at), v in some.items():
        if at is not None: lay(unary_union([g for g, _ in v]).simplify(.3), k, v[0][1], False, "", at, (True,))
    for q in D.get("paint", ()):
        if "on" in q: continue                                    # on a bridge: whoever draws its deck draws that too
        if "rings" in q: g = ring(q)
        else:
            w = shapely.LineString(q["way"]); half = q["wide"] / 2; on, off = q.get("bars") or q.get("dashes") or (0, 0); part = lambda a, b: shapely.ops.substring(w, a, min(b, w.length)).buffer(half, cap_style="flat")
            g = unary_union([part(s, s + on) for s in np.arange(0, w.length - on * .3, on + off)]) if on else w.buffer(half, cap_style="flat")
        lay(g, q["of"], q.get("up", 0) + .014, True, q["is"])
    for v in cells.values():                                      # corners that are one, once
        for k in [k for k, a in v.items() if not a["T"]]: del v[k]
        for a in v.values(): p, i = np.unique(np.array(a["P"]).reshape(-1, 2), axis=0, return_inverse=True); a["P"] = p.ravel().tolist(); a["T"] = i.ravel()[np.array(a["T"])].tolist()
    json.dump(dict(cells=[dict(id=f"ground {k}", areas=list(v.values()), **({"sides": sides[k]} if k in sides else {})) for k, v in sorted(cells.items())]), open(out, "w")); print(name, sum(len(a["T"]) // 3 for v in cells.values() for a in v.values() if not a["far"]), "triangles of ground near,", sum(len(a["T"]) // 3 for v in cells.values() for a in v.values() if a["far"]), "far")


if __name__ == "__main__": tile(sys.argv[1], sys.argv[2], sys.argv[3]) if len(sys.argv) > 3 else main(sys.argv[1], sys.argv[2])
