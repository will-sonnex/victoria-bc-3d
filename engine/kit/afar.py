"""The far form of a thing, made from its nearer one: once as pictures from all round it (cards), once as dots. Both cover as much of the sky as it did, on average, and keep
its colours and which way each bit faces, so that they're lit like the real one."""
import numpy as np

from . import light

ROUND, SIDE, GRID = 16, 192, 4                 # views all round, dots of each, and how many beside each other


def shots(P, N, C, T, shade, over=3):
    """Pictures from all round: colour and how much of each dot is covered, then the way it faces and how much sky it sees."""
    R = light.Rays(P, T, np.zeros((len(T), 3)), np.ones((256, 512, 3), "f4"))
    r = float(np.hypot(P[:, 0], P[:, 2]).max()) * 1.01; y0, y1 = float(max(P[:, 1].min(), 0)), float(P[:, 1].max()) * 1.005
    n = SIDE * over
    u, v = np.meshgrid((np.arange(n) + .5) / n * 2 - 1, (np.arange(n) + .5) / n)
    A, B = np.zeros((GRID * SIDE, GRID * SIDE, 4), "f4"), np.zeros((GRID * SIDE, GRID * SIDE, 4), "f4")
    cover = []
    for k in range(ROUND):
        a = 2 * np.pi * k / ROUND
        d = np.array([np.sin(a), 0, np.cos(a)])               # from the thing to whoever looks
        x = np.array([np.cos(a), 0, -np.sin(a)])
        o = u.reshape(-1, 1) * r * x + np.stack([0 * v.ravel(), y0 + (y1 - y0) * v.ravel(), 0 * v.ravel()], 1) + d * (r + 1)
        h = R.scene.run(o.astype("f4"), np.broadcast_to(-d, o.shape).astype("f4"), output=True)
        i = h["primID"]; m = i >= 0
        w = np.stack([1 - h["u"] - h["v"], h["u"], h["v"]], 1)[m][:, :, None]
        t = T[i[m]]
        c, q, s = np.zeros((n * n, 3)), np.zeros((n * n, 3)), np.zeros(n * n)
        c[m] = (C[t][:, :, :3] * w).sum(1); q[m] = (N[t] * w).sum(1); s[m] = (shade[t][:, :, None] * w).sum((1, 2))
        flip = np.einsum("ij,j->i", q, d) < 0; q[flip] *= -1
        f = m.reshape(n, n).astype(float)
        down = lambda z: z.reshape(SIDE, over, SIDE, over, -1).sum((1, 3))
        g = down(f[..., None]); e = np.maximum(g, 1e-6)
        col, nor, sh = down(c.reshape(n, n, 3)) / e, down(q.reshape(n, n, 3)) / e, down(s.reshape(n, n, 1)) / e
        # what's round it takes its colour, so that no dark rim shows
        from scipy.ndimage import distance_transform_edt
        j = distance_transform_edt(g[..., 0] < .5, return_distances=False, return_indices=True)
        col, nor, sh = col[j[0], j[1]], nor[j[0], j[1]], sh[j[0], j[1]]
        a_ = g / over ** 2
        yy, xx = k // GRID * SIDE, k % GRID * SIDE
        A[yy:yy + SIDE, xx:xx + SIDE] = np.dstack([col, a_]); B[yy:yy + SIDE, xx:xx + SIDE] = np.dstack([nor * .5 + .5, sh])
        cover.append(a_.mean())
    return A, B, dict(r=r, y0=y0, y1=y1, cover=float(np.mean(cover)))


def dots(P, N, C, T, shade, info, n=320, seed=1):
    """n square dots that cover as much as the pictures say."""
    g = np.random.default_rng(seed)
    a = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) * np.clip(shade[T].mean(1), .05, 1) ** 1.5
    # one after the other, each far from those there are: no holes and no heaps
    k = g.choice(len(T), n * 12, p=a / a.sum()); c = P[T[k]].mean(1)
    keep = [0]; d = np.linalg.norm(c - c[0], axis=1)
    for _ in range(n - 1): j = int(d.argmax()); keep.append(j); d = np.minimum(d, np.linalg.norm(c - c[j], axis=1))
    k = k[keep]; c = c[keep]
    w = info["r"] * 2; h = info["y1"] - info["y0"]
    def covered(s, m=160):
        f = np.zeros((m, m), bool)
        for x, y in c[:, :2]:
            i0, i1 = ((x - s / 2) / w + .5) * m, ((x + s / 2) / w + .5) * m; j0, j1 = (y - s / 2 - info["y0"]) / h * m, (y + s / 2 - info["y0"]) / h * m
            f[max(0, round(j0)):max(0, round(j1)), max(0, round(i0)):max(0, round(i1))] = True
        return f.mean()
    lo, hi = .02, w
    for _ in range(18):
        m = (lo + hi) / 2
        if covered(m) < info["cover"]: lo = m
        else: hi = m
    q = N[T[k]].mean(1); q /= np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9)
    # the colour of all that a dot stands for, not of one leaf
    from scipy.spatial import cKDTree
    mid = P[T].mean(1); near = cKDTree(mid).query(c, k=min(24, len(mid)))[1]
    return c, q, C[T].mean(1)[near].mean(1), shade[T].mean(1)[near].mean(1), (lo + hi) / 2
