"""What shape a roof really has, from the lidar (1 m between dots): an outline is cut into boxes, and each box gets the roof that fits its dots best: flat, hip, or a gable one way or the other.
`fit(outline, heights)` gives [{box, is, eave, ridge, off}], the biggest box first, and how much of the outline they cover. Metres, x east, z south."""
import math

import numpy as np
import shapely
from shapely.geometry import Polygon, box as rect


def lines(v, w, least=.9):
    """The few places where walls stand, along one axis: close ones are one, and the longest wall says where."""
    o = np.argsort(v); out = []
    for i in o:
        if out and v[i] - out[-1][0] < least:
            a, b = out[-1]; out[-1] = ((a * b + v[i] * w[i]) / (b + w[i]), b + w[i])
        else: out.append((v[i], w[i]))
    return [a for a, _ in out]


def boxes(P):
    """The outline as boxes that may lie over each other, in a frame that's turned with the house: (angle, [(x0, z0, x1, z1)], part of the outline that's covered)."""
    c = np.asarray(P.exterior.coords); d = np.diff(c, axis=0); L = np.hypot(*d.T); a = np.arctan2(d[:, 1], d[:, 0])
    turn = math.atan2((L * np.sin(4 * a)).sum(), (L * np.cos(4 * a)).sum()) / 4
    R = np.array([[math.cos(turn), -math.sin(turn)], [math.sin(turn), math.cos(turn)]]); q = c @ R; Q = Polygon(q).buffer(0); e = np.abs(np.diff(q, axis=0)); m = (q[1:] + q[:-1]) / 2
    X = lines(np.r_[m[e[:, 0] < e[:, 1], 0], q[:, 0].min(), q[:, 0].max()], np.r_[L[e[:, 0] < e[:, 1]], .01, .01]); Z = lines(np.r_[m[e[:, 0] >= e[:, 1], 1], q[:, 1].min(), q[:, 1].max()], np.r_[L[e[:, 0] >= e[:, 1]], .01, .01])
    nx, nz = len(X) - 1, len(Z) - 1
    if nx < 1 or nz < 1 or nx * nz > 900: return turn, [], 0
    size = lambda i, j, k, l: (X[k] - X[i]) * (Z[l] - Z[j])
    inside = np.array([[Q.intersection(rect(X[i], Z[j], X[i + 1], Z[j + 1])).area > .6 * size(i, j, i + 1, j + 1) for j in range(nz)] for i in range(nx)])
    left, out = inside.copy(), []
    while left.any() and len(out) < 6:
        best = (0, None)
        for i in range(nx):
            for j in range(nz):
                if not inside[i, j]: continue
                end = nz
                for k in range(i, nx):
                    run = j
                    while run < end and inside[k, run]: run += 1
                    end = run
                    if end == j: break
                    for l in {end, *[l for l in range(j + 1, end) if len(out) == 0]}:
                        new = sum(size(u, v, u + 1, v + 1) for u in range(i, k + 1) for v in range(j, l) if left[u, v]); w, h = X[k + 1] - X[i], Z[l] - Z[j]
                        s = new * (1 if out else min(1, min(w, h) / 4)) + 1e-3 * w * h
                        if new > 0 and s > best[0]: best = (s, (i, j, k + 1, l))
        if not best[1]: break
        i, j, k, l = best[1]; new = sum(size(u, v, u + 1, v + 1) for u in range(i, k) for v in range(j, l) if left[u, v]); left[i:k, j:l] = False
        if out and new < 5: continue
        out.append((X[i], Z[j], X[k], Z[l]))
    return turn, out, shapely.union_all([rect(*b) for b in out]).intersection(Q).area / Q.area if out else 0


def high(kind, b, x, z):
    """How far up a roof each spot is: 0 at the eave, 1 at the ridge."""
    x0, z0, x1, z1 = b; w, h = (x1 - x0) / 2, (z1 - z0) / 2; u, v = np.minimum(x - x0, x1 - x), np.minimum(z - z0, z1 - z)
    if kind == "flat": return np.zeros_like(x)
    if kind == "hip": return np.minimum(u, v) / min(w, h)
    return v / h if kind == "along x" else u / w


def fit(outline, dots):
    """outline: [[x, z], ...]. dots(x0, z0, x1, z1) -> arrays x, z, y of the lidar's dots."""
    P = Polygon(outline).buffer(0)
    if P.geom_type != "Polygon": P = max(P.geoms, key=lambda g: g.area)
    turn, B, part = boxes(P)
    x, z, y = dots(*P.bounds); ok = shapely.contains_xy(P.buffer(-.5), x, z); x, z, y = x[ok], z[ok], y[ok]
    if len(x) < 12 or not B: return turn, [], part
    c, s = math.cos(turn), math.sin(turn); u, v = x * c + z * s, -x * s + z * c; done = np.zeros(len(u), bool); out = []
    for b in B:
        i = (u > b[0]) & (u < b[2]) & (v > b[1]) & (v < b[3]) & ~done; done |= i
        if i.sum() < 6: out.append({"box": b, "is": None}); continue
        Y = y[i]; best = None
        for k in ("flat", "hip", "along x", "along z"):
            t = np.clip(high(k, b, u[i], v[i]), 0, 1); A = np.column_stack([1 - t, t]) if k != "flat" else np.ones((len(t), 1)); w = np.ones(len(t))
            for _ in range(8):                               # branches over a roof and what stands on it count less and less
                p = np.linalg.lstsq(A * w[:, None], Y * w, rcond=None)[0]; r = Y - A @ p; w = 1 / np.sqrt(np.maximum(np.abs(r), .15)); w /= w.max()
            e, g = (p[0], p[0]) if k == "flat" else p; off = np.minimum(np.abs(r), 1.5).mean() + (.0 if k == "flat" else .03) + (9 if g < e - .1 else 0)
            if best is None or off < best["off"]: best = {"box": b, "is": k, "eave": float(e), "ridge": float(g), "off": float(off)}
        out.append(best)
    return turn, out, part
