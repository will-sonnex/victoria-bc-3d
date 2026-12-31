"""What stands next door to a tile, as plain shapes: only to keep light out, never drawn. Without it a tile's ground gets lighter towards its edges, and a street has a line across it where two tiles meet.
It comes straight from the descriptions, so tiles can be baked in any order. `python -m engine.beside PLACE I_K` prints a fingerprint of it all, so that a tile is lit again if something next door changes."""
import hashlib
import json
import os
import sys

import numpy as np
import shapely

NEAR, LONG = 12, 1.6          # how far over the edge something counts: this much, and as far as its shadow or a low sky reaches, by its height


def folders(place):
    """The folder a place really is in (bake.sh may give one full of links), and that of the engine's sorts of trees."""
    home = os.path.dirname(os.path.realpath(f"{place}/place.json")); return [home, os.path.join(os.path.dirname(os.path.abspath(__file__)), "sorts")]


def ball(p, r, n=7):
    """A crown: an egg, with its middle at p."""
    a = np.arange(n) * 2 * np.pi / n; P = [[0, -r[1], 0]]
    for up in (-.6, .1, .7): P += [[np.cos(t) * r[0] * (1 - up * up) ** .5, up * r[1], np.sin(t) * r[0] * (1 - up * up) ** .5] for t in a]
    P.append([0, r[1], 0]); k = np.arange(n); j = (k + 1) % n; T = [np.c_[0 * k, 1 + k, 1 + j]]
    for q in (0, 1): A, B = 1 + q * n, 1 + (q + 1) * n; T += [np.c_[A + k, B + k, B + j], np.c_[A + k, B + j, A + j]]
    T.append(np.c_[1 + 2 * n + k, 0 * k + 3 * n + 1, 1 + 2 * n + j]); return np.array(P) + p, np.concatenate(T)


def cone(p, r, h, n=7):
    a = np.arange(n) * 2 * np.pi / n; P = np.r_[np.c_[np.cos(a) * r, 0 * a, np.sin(a) * r], [[0, h, 0]]] + p; k = np.arange(n); return P, np.r_[np.c_[k, 0 * k + n, (k + 1) % n], np.c_[0 * k[1:-1], k[1:-1], k[1:-1] + 1]]


def block(ring, low, top):
    """A house: its outline, straight up, and a flat lid. All of it has to face outwards: that's how light.py knows a spot inside from a dark one."""
    R = np.array(ring[:-1] if ring[0] == ring[-1] else ring, float); R = R if (R[:, 0] * np.roll(R[:, 1], -1) - np.roll(R[:, 0], -1) * R[:, 1]).sum() > 0 else R[::-1]; n = len(R); k = np.arange(n); j = (k + 1) % n; g = shapely.make_valid(shapely.Polygon(R)); t = [q for q in shapely.delaunay_triangles(g).geoms if g.contains(q.centroid)]
    L = np.array([(c if (c[1, 1] - c[0, 1]) * (c[2, 0] - c[0, 0]) > (c[1, 0] - c[0, 0]) * (c[2, 1] - c[0, 1]) else c[::-1]) for c in (shapely.get_coordinates(q)[:3] for q in t)]).reshape(-1, 2)
    return np.r_[np.c_[R[:, 0], np.full(n, low), R[:, 1]], np.c_[R[:, 0], np.full(n, top), R[:, 1]], np.c_[L[:, 0], np.full(len(L), top), L[:, 1]]], np.r_[np.c_[k, k + n, j + n], np.c_[k, j + n, j], np.arange(len(L)).reshape(-1, 3) + 2 * n]


def beside(place, name, corner, size=400):
    """Corners, triangles, how light each corner is, and which triangles are leaves: of all that's close enough to darken tile NAME, whose north-west corner is `corner`, in metres of the tile."""
    I, K = map(int, name.split("_")); where = folders(place); kinds = next((json.load(open(f)) for f in (f"{q}/kinds.json" for q in (place, *where)) if os.path.exists(f)), {}).get("trees", {}); cx, cz = corner[0], corner[-1]
    P, T, C, leaf, n = [np.zeros((0, 3))], [np.zeros((0, 3), int)], [np.zeros((0, 3))], [np.zeros(0, bool)], 0
    off = lambda x, z: np.hypot(max(cx - x, 0, x - cx - size), max(cz - z, 0, z - cz - size))
    def put(p, t, colour, green):
        nonlocal n; p = p - [cx, 0, cz]; P.append(p); T.append(t + n); C.append(np.tile(colour, (len(p), 1))); leaf.append(np.full(len(t), green)); n += len(p)
    for i, k in ((I + a, K + b) for a in (-1, 0, 1) for b in (-1, 0, 1) if a or b):
        home = next((q for q in where if os.path.exists(f"{q}/tiles/{i}_{k}.json")), None)
        if not home: continue
        D = json.load(open(f"{home}/tiles/{i}_{k}.json")); h = D["heights"]; H = np.array(h["rows"], float); e = h["every"]; w, o = h["west"], h["north"]
        at = lambda x, z: H[int(np.clip(round((z - o) / e), 0, len(H) - 1)), int(np.clip(round((x - w) / e), 0, H.shape[1] - 1))]
        for _, x, z, high, r, kind, *_ in D.get("trees", []):
            if off(x, z) > NEAR + LONG * high: continue
            q = kinds.get(kind, {}); low = q.get("crown from", .25) * high; r = max(r, .8); g = at(x, z)
            if (q.get("shape") or kind) == "fir": put(*cone([x, g + low, z], r * .8, high - low), (.2, .3, .16), True)
            else: low = max(low, min(3.1, high * .42) if high > 3.2 else 0); put(*ball([x, g + (low + high) / 2, z], (r * .95, (high - low) / 2)), (.3, .42, .14), True)
        f = f"{home}/houses/{i}_{k}.json"
        for s in json.load(open(f))["houses"] if os.path.exists(f) else []:
            top = max(s["top"], (s["top"] + s.get("ridge", s["top"])) / 2); high = top - s["ground"]
            if min(off(*p) for p in s["outline"]) < NEAR + LONG * high: put(*block(s["outline"], min(s.get("lie", [s["ground"]])) - .5, top), (.6, .56, .5), False)
        # the ground itself, as far as it's next to the tile
        zs, xs = (np.arange(len(H)) * e + o, np.arange(H.shape[1]) * e + w); a = [q for q in range(len(xs)) if cx - 60 <= xs[q] <= cx + size + 60]; b = [q for q in range(len(zs)) if cz - 60 <= zs[q] <= cz + size + 60]
        if len(a) > 1 and len(b) > 1:
            X, Z = np.meshgrid(xs[a], zs[b]); u, v = len(a), len(b); q = (np.arange(v - 1)[:, None] * u + np.arange(u - 1)).ravel(); put(np.c_[X.ravel(), H[np.ix_(b, a)].ravel() - .06, Z.ravel()], np.r_[np.c_[q, q + u, q + 1], np.c_[q + 1, q + u, q + u + 1]], (.36, .4, .24), False)
    # buildings with a description of their own, that stand mostly outside
    for home in where:
        for f in sorted(os.listdir(f"{home}/buildings")) if os.path.isdir(f"{home}/buildings") else []:
            b = json.load(open(f"{home}/buildings/{f}")); x, y, z = b["frame"]
            for q in b["parts"]:
                if not isinstance(q.get("outline"), list): continue
                R = [[u + x, v + z] for u, v in q["outline"]]; mid = np.mean(R, 0)
                if 0 < off(*mid) and min(off(*p) for p in R) < NEAR + LONG * (q["top"] - q["below"]): put(*block(R, q["below"] + y, q["top"] + y), (.6, .56, .5), False)
    return np.concatenate(P), np.concatenate(T), np.concatenate(C), np.concatenate(leaf)


if __name__ == "__main__":
    place, name = sys.argv[1:3]; i, k = map(int, name.split("_")); P, T, _, _ = beside(place, name, [json.load(open(os.path.join(folders(place)[0], "place.json")))["tile 0 0"][q] + 400 * v for q, v in enumerate((i, k))])
    print(hashlib.sha256(P.round(3).tobytes() + T.tobytes()).hexdigest()[:16])
