"""The light, tile by tile, as a field: `python explorer/field.py DATA CACHE [TILE ...]`. Stop it whenever you like: what's done is kept, and done again only if what it's made from has changed.

At points 2 m apart, near surfaces only, it says how much light arrives on each side of a tiny cube: from the sky, and from sunlight on what's round it. Never the sun itself: whoever draws
works that out. Any shape made later asks for the eight points round each of its corners (player/light.js), so the light needs no particular shapes. What's closer than half a metre
(under a sill, in a recess) is too small for it, and is whoever draws' own affair.

DATA/tiles/I_K.light: gzip of u32 length of the header, the header as JSON { step, x, y, z, nx, nz, count, runs, scale }, then
  runs in each column u8 [nz * nx], from north to south and west to east; each run's first height i16 and how many u8, in steps; from here on by point, from the bottom of a run up:
  open u8: 255 outside, 0 inside something; then for each side (+x +y +z -x -y -z) the light Y u8 = 255 sqrt(Y / scale), in twos.
Then the colour of that light, which changes slowly, so only at points 4 m apart: every one that a point above lies between, from west to east, in that from north to south, in that from the bottom up; for each side
u8 128 + 16 (R - Y) / Y, u8 128 + 16 (B - Y) / Y. Between them it's blended. That halves the file, and in six views nobody could tell (0.6 of 255 at most, on average). In steps of 8 at every point, shade turned violet and green.
All bytes but the heads are how far each is from the one before."""
import gzip
import hashlib
import json
import os
import sys
import time

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE)); os.environ.setdefault("LAB_CACHE", sys.argv[2] if len(sys.argv) > 2 else "")
from engine.kit import light, mesh, stuff

STEP, RAYS, SCALE, VERSION = 2.0, 128, 24.0, 2
CORES = int(os.environ.get("LAB_CORES", os.cpu_count() or 4)); light.CORES = CORES
T0 = time.time(); say = lambda *a: print(f"{time.time() - T0:5.0f} s", *a, flush=True)
KINDS = {}
SIDES = np.concatenate([np.eye(3), -np.eye(3)]).astype("f4")
LUM = np.array([.2126, .7152, .0722])
R = None


def solid(cache, n):
    b = open(f"{cache}/solid/{n}.bin", "rb").read(); V, K = np.frombuffer(b, "<u4", 2); o = 8
    P = np.frombuffer(b, "<f4", V * 3, o).reshape(-1, 3); o += V * 12; C = np.frombuffer(b, "<f4", V * 4, o).reshape(-1, 4); o += V * 16; T = np.frombuffer(b, "<u4", K * 3, o).reshape(-1, 3); o += K * 12
    return P, C, T.astype(np.int32), np.frombuffer(b, "u1", K, o)


def grounds(t):
    h = np.array(t["heights"]["rows"]); w, n, e = t["heights"]["west"], t["heights"]["north"], t["heights"]["every"]
    def f(x, z):
        u, v = np.clip((x - w) / e, 0, h.shape[1] - 1.001), np.clip((z - n) / e, 0, h.shape[0] - 1.001); j, i = u.astype(int), v.astype(int); a, b = u - j, v - i; nw, se = h[i, j], h[i + 1, j + 1]
        return np.where(a > b, nw + (h[i, j + 1] - nw) * a + (se - h[i, j + 1]) * b, nw + (h[i + 1, j] - nw) * b + (se - h[i + 1, j]) * a)
    return f


def trees(t, alb, mats):
    """The town's trees with few and big leaves. All of them: with a fifth left out, the ground under a big tree was twice as bright as in the path-traced picture."""
    if not t["trees"]: return np.zeros((0, 3), "f4"), np.zeros((0, 3), np.int32), np.zeros((0, 3)), np.zeros((0, 3))          # out at sea
    from engine.parts import plants
    mesh.Now.detail, mesh.Now.game = 0, True; names = ["round", "fir", "broad", "narrow", "pine"]; a = np.array([[*q[:5], names.index(KINDS.get(q[5], {}).get("shape", "round")) if KINDS.get(q[5], {}).get("shape") in names else 0] for q in t["trees"]], float); y = grounds(t)(a[:, 1], a[:, 2]); P, T, C, n = [], [], [], 0; one = {}
    for (i, x, z, h, rad, k), g in zip(a, y):
        s = names[int(k)] if k < 5 else "round"; H, W = plants.KINDS[s][:2]; q = (s, int(i) % 3)
        if q not in one: p, _, _, c, f, m = plants.tree(*q, 0).data(); one[q] = p, f, np.array([alb(mesh.MATS[v]) for v in m]) * c[f][..., :3].mean(1)
        p, f, c = one[q]; e = max(rad, 1.2) / W; u = i * 2.39996; p = p * [e, h / H, e]; P.append(np.column_stack([p[:, 0] * np.cos(u) + p[:, 2] * np.sin(u) + x, p[:, 1] + g - .2, p[:, 2] * np.cos(u) - p[:, 0] * np.sin(u) + z]).astype("f4")); T.append(f + n); C.append(c); n += len(p)
    return np.concatenate(P), np.concatenate(T), np.concatenate(C), np.concatenate([np.column_stack([a[:, 1], y + a[:, 3] * k + o, a[:, 2]]) for k, o in ((1, 1), (.6, 0))])          # over each crown, and in the middle of it


def part(job):
    """Light on the six sides at some points: rays all round, each counted for the sides it falls on."""
    o, seed = job; n = len(o); g = np.random.default_rng(seed); spin = g.random(n) * 2 * np.pi; tilt = g.random(n); E, back = np.zeros((n, 6, 3), "f4"), np.zeros(n, "f4")
    for k in range(RAYS):
        y = 1 - 2 * ((k + tilt) / RAYS); s = np.sqrt(np.maximum(1 - y * y, 0)); a = k * 2.39996 + spin; d = np.column_stack([s * np.cos(a), y, s * np.sin(a)]).astype("f4")
        h = R.scene.run(o, d, output=True); i = h["primID"]; L = np.zeros((n, 3), "f4"); m = i < 0; L[m] = R.look(d[m]); j = np.flatnonzero(~m); f = i[j]; nn = R.n[f]; b = np.einsum("ij,ij->i", nn, d[j]) > 0
        leaf = R.leaf[f]; back[j[b & ~leaf]] += 1; ok = ~b | leaf; j, f, nn, b = j[ok], f[ok], nn[ok], b[ok]; nn = np.where(b[:, None], -nn, nn); c = nn @ R.sun; q = R.bounce[f].copy(); lit = np.flatnonzero(c > 0)
        if len(lit): p = o[j[lit]] + d[j[lit]] * h["tfar"][j[lit]][:, None] + nn[lit] * .01; q[lit] += R.power * (c[lit] * R.free(p, np.broadcast_to(R.sun, p.shape)))[:, None]
        L[j] = R.colour[f] / np.pi * q; E += np.maximum(d @ SIDES.T, 0)[:, :, None] * L[:, None]
    return E * (4 * np.pi / RAYS), back / RAYS


def spots(P, T, box, extra):
    """The corners of every cell, STEP wide, that has a surface in it, or that a surface looks into from just behind it."""
    A = P[T]; mid = A.mean(1); x0, z0 = box; near = (A[..., 0].max(1) > x0 - 2) & (A[..., 0].min(1) < x0 + 402) & (A[..., 2].max(1) > z0 - 2) & (A[..., 2].min(1) < z0 + 402); A = A[near]
    n = np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]); l = np.linalg.norm(n, axis=1); A, n, l = A[l > 1e-9], n[l > 1e-9], l[l > 1e-9]; n = n / l[:, None]; g = np.random.default_rng(0); out = []
    # often enough that no cell is missed: a point for each eighth of a cell's side, and every corner and middle
    k = np.ceil(l / 2 / STEP ** 2 * 10).astype(int); f = np.repeat(np.arange(len(A)), k); a = g.random((len(f), 2), "f4"); a = np.where(a.sum(1, keepdims=True) > 1, 1 - a, a)
    q = [A[f, 0] + (A[f, 1] - A[f, 0]) * a[:, :1] + (A[f, 2] - A[f, 0]) * a[:, 1:] + n[f] * STEP * .35, *[A[:, i] + n * STEP * .35 for i in range(3)], A.mean(1) + n * STEP * .35, extra]
    c = np.unique(np.concatenate([np.unique(np.floor(v / STEP).astype(np.int32), axis=0) for v in q]), axis=0)
    c = c[(c[:, 0] >= x0 / STEP - 1) & (c[:, 0] <= (x0 + 400) / STEP) & (c[:, 2] >= z0 / STEP - 1) & (c[:, 2] <= (z0 + 400) / STEP)]
    c = np.unique(np.concatenate([c + d for d in np.stack(np.meshgrid([0, 1], [0, 1], [0, 1]), -1).reshape(-1, 3)]), axis=0)
    return c[np.lexsort((c[:, 1], c[:, 0], c[:, 2]))]


def corners(c):
    """The points 4 m apart round points 2 m apart: those that are needed, in order, and for each of the eight which points (s) need which (i), and how much (g)."""
    b = np.floor(c / 2).astype(int); f = c / 2 - b; o = b.min(0); m = b.max(0) - o + 2; L = []
    for d in np.ndindex(2, 2, 2):
        g = np.prod(np.where(np.array(d) == 1, f, 1 - f), 1); s = np.flatnonzero(g > 0); q = b[s] - o + d; L.append((s, (q[:, 0] * m[2] + q[:, 2]) * m[1] + q[:, 1], g[s]))
    ids, inv = np.unique(np.concatenate([k for _, k, _ in L]), return_inverse=True); at = np.cumsum([0] + [len(s) for s, *_ in L]); return ids, [(s, inv[a:b_], g) for (s, _, g), a, b_ in zip(L, at, at[1:])]


def pack(c, E, open_):
    lo, hi = c.min(0), c.max(0); nx, nz = int(hi[0] - lo[0] + 1), int(hi[2] - lo[2] + 1); col = (c[:, 2] - lo[2]) * nx + c[:, 0] - lo[0]
    new = np.r_[True, (np.diff(col) != 0) | (np.diff(c[:, 1]) != 1)]; s = np.flatnonzero(new); n = np.diff(np.r_[s, len(c)])
    while n.max() > 255: raise ValueError("a run of more than 255")
    Y = E @ LUM; u = lambda v: np.clip(np.round(v), 0, 255).astype("u1"); rest = [u(open_ * 255)]; ids, eight = corners(c); W, A = np.zeros((len(ids), 6)), np.zeros((len(ids), 6, 2)); Y = np.maximum(Y, 1e-4)
    C = np.clip(16 * (E[:, :, [0, 2]] - Y[..., None]) / Y[..., None], -128, 127); count = (np.clip(open_, 0, 1) + 1e-3)[:, None] * (Y + 1e-3)          # what's inside a wall, or dark, has little to say
    for of, i, g in eight: w = g[:, None] * count[of]; np.add.at(W, i, w); np.add.at(A, i, w[..., None] * C[of])
    A /= np.maximum(W, 1e-12)[..., None]
    rest += [u(np.round(255 * np.sqrt(Y[:, k] / SCALE) / 2) * 2) for k in range(6)] + [u(128 + A[:, k, e]) for k in range(6) for e in (0, 1)]
    d = lambda v: np.diff(v.astype(int), prepend=0).astype("u1").tobytes()
    head = json.dumps(dict(v=VERSION, step=STEP, x=int(lo[0]), y=0, z=int(lo[2]), nx=nx, nz=nz, count=len(c), runs=len(s), scale=SCALE, chroma=16)).encode(); head += b" " * (-len(head) % 4)
    return gzip.compress(np.uint32(len(head)).tobytes() + head + np.bincount(col[s], minlength=nx * nz).astype("u1").tobytes() + c[s, 1].astype("<i2").tobytes() + n.astype("u1").tobytes() + b"".join(d(v) for v in rest), 9, mtime=0)


def main():
    """All tiles at once, if there are few. Many go in blocks of 2 x 2, each with what stands within 250 m of it: what's further off gives a spot no light worth the memory. Downtown a tile is 1.3 million triangles, and 25 of them were too many for 16 GB."""
    data, cache = sys.argv[1:3]; index = json.load(open(f"{data}/tiles/index.json")); KINDS.update(index["kinds"]); want = sys.argv[3:] or index["tiles"]; os.makedirs(f"{cache}/light", exist_ok=True); at = {n: tuple(map(int, n.split("_"))) for n in index["tiles"]}
    if len(index["tiles"]) <= 25: return some(data, cache, index["tiles"], want)
    blocks = {}
    for n in want: blocks.setdefault((at[n][0] // 2, at[n][1] // 2), []).append(n)
    for k, l in sorted(blocks.items()): say("block", *k, l); some(data, cache, [m for m in index["tiles"] if any(max(abs(at[m][0] - at[n][0]), abs(at[m][1] - at[n][1])) <= 1 for n in l)], l, 250)


def some(data, cache, round_, want, reach=None):
    global R
    R = None; tiles = {n: json.load(open(f"{data}/tiles/{n}.json")) for n in round_}; mats = json.load(open(f"{cache}/solid/mats.json"))
    # what all of it is made from: if none of that has changed, neither has the light
    h = hashlib.sha256(open(__file__, "rb").read()); h.update(open(os.path.join(os.path.dirname(HERE), "engine/kit/light.py"), "rb").read()); [h.update(open(f, "rb").read()) for n in round_ for f in (f"{cache}/solid/{n}.bin",)]; [h.update(json.dumps([tiles[n][k] for k in ("trees", "heights")]).encode()) for n in round_]; h.update(str(reach).encode() if reach else b""); mark = h.hexdigest()[:20]
    kept = lambda n: f"{cache}/light/{n}.{mark}"; todo = [n for n in want if not os.path.exists(kept(n))]; say(len(want) - len(todo), "tiles are done,", len(todo), "to do")
    if todo:
        means = f"{cache}/albedo.json"; A = json.load(open(means)) if os.path.exists(means) else {}
        def alb(name):
            name = name.removeprefix("ground ")
            if name == "water": return np.array([.02, .04, .045])
            if name in ("front", "wire"): name = "plaster"
            if name == "blind": name = "glass"
            if name not in A: A[name] = stuff.make(name, cache)["colour"].astype("f4").mean((0, 1)).tolist(); json.dump(A, open(means, "w"))
            return np.array(A[name])
        a = np.array([alb(m) for m in mats]); P, T, C, leaf, S, X, n = [], [], [], [], {}, {}, 0
        lo, hi = (np.min([tiles[n]["corner"] for n in want], 0), np.max([tiles[n]["corner"] for n in want], 0) + 400)
        def close(p, t, *more):                              # only what's near enough to matter, and its corners numbered anew
            if not reach: return p, t, *more
            m = p[t].mean(1)[:, [0, 2]]; on = ((m > lo - reach) & (m < hi + reach)).all(1); t = t[on]; ids, new = np.unique(t, return_inverse=True); return p[ids], new.reshape(-1, 3).astype(np.int32), *(v[on] for v in more)
        for k in round_:
            p, c, t, m = solid(cache, k); S[k] = p, t; q = c[t].mean(1); col = a[m] * np.where(q[:, 3:] > .002, 1, q[:, :3]); p, t, col = close(p, t, col); P.append(p); T.append(t + n); C.append(col); leaf.append(np.zeros(len(t), bool)); n += len(p)
            p, t, c, X[k] = trees(tiles[k], alb, mats); p, t, c = close(p, t, c); P.append(p); T.append(t + n); C.append(c); leaf.append(np.ones(len(t), bool)); n += len(p)
        P, T = np.concatenate(P), np.concatenate(T); R = light.Rays(P, T, np.clip(np.concatenate(C), 0, .9), np.load(f"{cache}/sky.npy")); R.leaf = np.concatenate(leaf); say("rays meet", len(T), "triangles")
        f = f"{cache}/light/bounce.{mark}.npy"
        if os.path.exists(f): R.bounce = np.load(f)
        else: R.settle(2, 10); np.save(f + ".part.npy", R.bounce); os.replace(f + ".part.npy", f); say("light has settled")
        for k in todo:
            x, z = tiles[k]["corner"]; c = spots(*S[k], (x, z), X[k]); c = c if len(c) else np.array([[int((x + 200) // STEP), 1, int((z + 200) // STEP)]], np.int32)          # nothing but sea: one point over it
            o = (c * STEP).astype("f4"); size = max(2000, len(o) // (CORES * 8)); jobs = [(o[i:i + size], i) for i in range(0, len(o), size)]
            E, back = (np.concatenate(q) for q in zip(*light.spread_out(part, jobs))); b = pack(c, E, np.clip((1 - back * 1.0) * 2.5 - 1.2, 0, 1))
            with open(kept(k) + ".part", "wb") as w: w.write(b)
            os.replace(kept(k) + ".part", kept(k)); say(k, len(c), "points", round(len(b) / 1e6, 2), "MB")
    for n in want: open(f"{data}/tiles/{n}.light", "wb").write(open(kept(n), "rb").read())
    say("all in", data)


if __name__ == "__main__": main()
