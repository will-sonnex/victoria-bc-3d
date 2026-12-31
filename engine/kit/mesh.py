"""Meshes from code. A Mesh is a soup of triangles: position, normal, uv in metres, colour with paint, and what it's made of. Parts are functions that
return one; a bigger part is made of smaller ones, each put somewhere with `put`. Axes: x to the right along a wall (or east), y up, z out of a wall (or south).

The colour's fourth number is paint: 0 is the material itself times the colour, more than 0 is a coat of that colour on it, worn through where it's thin."""
import math
import zlib

import numpy as np

F = np.float32
class Now:
    """How finely everything is made at the moment. detail 2 is what you see from two metres, 1 from the other side of the street, 0 from the end of it.
    game: for a tablet (fewer leaves, one side each) and not for the reference."""
    detail, game = 2, False


def few(n, least=4):
    """Fewer sides on round things further off."""
    if Now.detail == 2: return n if not Now.game else max(least, round(n * .8))
    return max(least, round(n * (.72 if Now.detail == 1 else .4)))


MATS = []                       # names, in the order of the layers in the texture


def mat(name):
    if name not in MATS:
        MATS.append(name)
    return MATS.index(name)


def lin(h):
    """A colour as people write it to light: "#c4b498" to three numbers."""
    c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    return tuple(np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4))


def rng(*seed):
    return np.random.default_rng(zlib.crc32(repr(seed).encode()))


def mul(c, k):
    return tuple(np.asarray(c)[:3] * k)


def move(x=0, y=0, z=0):
    M = np.eye(4)
    M[:3, 3] = x, y, z
    return M


def turn(deg, axis="y"):
    a = math.radians(deg)
    c, s = math.cos(a), math.sin(a)
    M = np.eye(4)
    i, k = {"y": (2, 0), "x": (1, 2), "z": (0, 1)}[axis]
    M[i, i] = M[k, k] = c
    M[i, k], M[k, i] = -s, s
    return M


def size(x, y=None, z=None):
    return np.diag([x, x if y is None else y, x if z is None else z, 1.0])


def frame(p, q, y=0):
    """The frame of a wall from p to q (x, z), as you see them from outside: p left, q right."""
    a = np.array([q[0] - p[0], q[1] - p[1]], float)
    a /= np.hypot(*a)
    M = np.eye(4)
    M[:3, 0] = a[0], 0, a[1]
    M[:3, 2] = -a[1], 0, a[0]
    M[:3, 3] = p[0], y, p[1]
    return M


class Mesh:
    def __init__(self):
        self.b, self.n = [], 0
        self._d = None

    def add(self, P, N, UV, T, m, col=(1, 1, 1), paint=0):
        P = np.asarray(P, F).reshape(-1, 3)
        k = len(P)
        if not k or not len(T):
            return self
        C = np.empty((k, 4), F)
        c = np.asarray(col, F)
        C[:, :3] = c[..., :3]
        C[:, 3] = c[..., 3] if c.shape[-1] == 4 else paint
        T = np.asarray(T, np.int32).reshape(-1, 3)
        self.b.append((P, np.asarray(N, F).reshape(-1, 3), np.asarray(UV, F).reshape(-1, 2), C, T + self.n, np.full(len(T), mat(m) if isinstance(m, str) else m, np.int32)))
        self.n += k
        self._d = None
        return self

    def data(self):
        if self._d is None:
            if not self.b:
                self._d = (np.zeros((0, 3), F), np.zeros((0, 3), F), np.zeros((0, 2), F), np.zeros((0, 4), F), np.zeros((0, 3), np.int32), np.zeros(0, np.int32))
            else:
                self._d = tuple(np.concatenate(q) for q in zip(*self.b))
                self.b = [self._d]
        return self._d

    def put(self, other, M=None, col=None):
        """Another mesh, somewhere in this one."""
        P, N, UV, C, T, m = other.data()
        if not len(T):
            return self
        if M is not None:
            R = M[:3, :3]
            P = P @ R.T + M[:3, 3]
            N = N @ np.linalg.inv(R)
            N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
            if np.linalg.det(R) < 0:
                T = T[:, ::-1]
        if col is not None:
            C = C.copy()
            C[:, :3] *= col[:3]
        self.b.append((P.astype(F), N.astype(F), UV, C, T + self.n, m))
        self.n += len(P)
        self._d = None
        return self

    @property
    def tris(self):
        return len(self.data()[4])

    # ---- flat things
    def quad(self, a, b, c, d, m, col=(1, 1, 1), paint=0, uv=None, n=None):
        """Seen from the front, a b c d go against the clock, from below left. The uv are metres along a-b and a-d."""
        P = np.array([a, b, c, d], float)
        e, f = P[1] - P[0], P[3] - P[0]
        if n is None:
            n = np.cross(P[2] - P[0], P[3] - P[1])
            n = n / max(np.linalg.norm(n), 1e-12)
        if uv is None:
            le = max(np.linalg.norm(e), 1e-9)
            e = e / le
            f = f - e * (f @ e)
            f = f / max(np.linalg.norm(f), 1e-9)
            # anchored in space, so that neighbours go on where this stops
            uv = np.stack([P @ e, P @ f], 1)
        return self.add(P, np.broadcast_to(n, (4, 3)), uv, [[0, 1, 2], [0, 2, 3]], m, col, paint)

    def box(self, x0, y0, z0, x1, y1, z1, m, col=(1, 1, 1), paint=0, bevel=0, skip=""):
        """skip: letters of the sides to leave out: l r b t (bottom, top) k (back) f (front)."""
        if x1 < x0: x0, x1 = x1, x0
        if y1 < y0: y0, y1 = y1, y0
        if z1 < z0: z0, z1 = z1, z0
        if Now.detail < 2: bevel = 0
        w = min(bevel, (x1 - x0) * .45, (y1 - y0) * .45, (z1 - z0) * .45)
        lo, hi = np.array([x0, y0, z0]), np.array([x1, y1, z1])
        L, H = lo + w, hi - w
        sides = {"f": (2, 1, 0, 1), "k": (2, -1, 1, 0), "r": (0, 1, 2, 1), "l": (0, -1, 1, 2), "t": (1, 1, 2, 0), "b": (1, -1, 0, 2)}
        for name, (ax, sg, _, _) in sides.items():
            if name in skip:
                continue
            u, v = [(1, 2), (2, 0), (0, 1)][ax]
            fix = hi[ax] if sg > 0 else lo[ax]
            c = []
            for s, t in ((0, 0), (1, 0), (1, 1), (0, 1)):
                p = np.zeros(3)
                p[ax], p[u], p[v] = fix, (H if s else L)[u], (H if t else L)[v]
                c.append(p)
            if sg < 0:
                c = [c[0], c[3], c[2], c[1]]
            if ax == 0:
                c = [c[1], c[2], c[3], c[0]] if sg > 0 else [c[0], c[1], c[2], c[3]]
            n = np.zeros(3)
            n[ax] = sg
            self.quad(*c, m, col, paint, n=n)
        if w > 0:
            self._bevels(lo, hi, L, H, m, col, paint, skip)
        return self

    def _bevels(self, lo, hi, L, H, m, col, paint, skip):
        E = np.eye(3)
        skipped = {(0, -1): "l", (0, 1): "r", (1, -1): "b", (1, 1): "t", (2, -1): "k", (2, 1): "f"}
        off = lambda a, s: skipped[(a, s)] in skip
        for c in range(3):
            a, b = (c + 1) % 3, (c + 2) % 3
            for s in (-1, 1):
                for t in (-1, 1):
                    if off(a, s) or off(b, t):
                        continue
                    def pt(on, end):
                        p = np.zeros(3)
                        p[c] = (H if end else L)[c]
                        p[a] = (hi if s > 0 else lo)[a] if on == 0 else (H if s > 0 else L)[a]
                        p[b] = (hi if t > 0 else lo)[b] if on == 1 else (H if t > 0 else L)[b]
                        return p
                    P = [pt(0, 0), pt(1, 0), pt(1, 1), pt(0, 1)]
                    N = [E[a] * s, E[b] * t, E[b] * t, E[a] * s]
                    if s * t < 0:
                        P, N = [P[1], P[0], P[3], P[2]], [N[1], N[0], N[3], N[2]]
                    l = H[c] - L[c]
                    self.add(P, N, [[P[0][c], 0], [P[0][c], .02], [P[0][c] + l, .02], [P[0][c] + l, 0]], [[0, 1, 2], [0, 2, 3]], m, col, paint)
        for s in (-1, 1):
            for t in (-1, 1):
                for r in (-1, 1):
                    if off(0, s) or off(1, t) or off(2, r):
                        continue
                    o = np.array([H[0] if s > 0 else L[0], H[1] if t > 0 else L[1], H[2] if r > 0 else L[2]])
                    g = np.array([s, t, r])
                    w = np.abs((hi if s > 0 else lo) - (H if s > 0 else L))[0]
                    P = [o + E[k] * g[k] * w for k in range(3)]
                    if s * t * r < 0:
                        P = P[::-1]
                    N = [E[k] * g[k] for k in range(3)]
                    self.add(P, N if s * t * r > 0 else N[::-1], [[0, 0], [.02, 0], [0, .02]], [[0, 1, 2]], m, col, paint)

    # ---- walls with holes in them
    def wall(self, x0, y0, x1, y1, holes, m, col=(1, 1, 1), z=0, depth=.25, paint=0, reveal=None, shade=None, cut=2.5):
        """A flat wall with openings (x0, y0, x1, y1), and the sides of each, `depth` deep. cut: no piece is longer than this, so light can change along it."""
        xs, ys = {x0, x1}, {y0, y1}
        for h in holes:
            xs |= {min(max(h[0], x0), x1), min(max(h[2], x0), x1)}
            ys |= {min(max(h[1], y0), y1), min(max(h[3], y0), y1)}
        def fill(s):
            s = sorted(s)
            out = [s[0]]
            for a, b in zip(s, s[1:]):
                if b - a < 1e-6:
                    continue
                k = max(1, math.ceil((b - a) / cut)) if cut else 1
                out += [a + (b - a) * (i + 1) / k for i in range(k)]
            return out
        xs, ys = fill(xs), fill(ys)
        nx, ny = len(xs), len(ys)
        G = np.array([[x, y, z] for y in ys for x in xs])
        T = []
        for j in range(ny - 1):
            for i in range(nx - 1):
                cx, cy = (xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2
                if any(h[0] < cx < h[2] and h[1] < cy < h[3] for h in holes):
                    continue
                a = j * nx + i
                T += [[a, a + 1, a + nx + 1], [a, a + nx + 1, a + nx]]
        c = np.asarray(col, float)
        if shade is not None:
            c = c[None] * shade(G[:, 0], G[:, 1])[:, None]
        self.add(G, np.broadcast_to([0, 0, 1], G.shape), G[:, :2], T, m, c, paint)
        r = reveal or m
        for h in holes:
            d = h[4] if len(h) > 4 else depth
            a, b, c_, e = h[:4]
            zb = z - d
            self.quad((a, b, z), (a, b, zb), (a, e, zb), (a, e, z), r, col, paint)
            self.quad((c_, b, zb), (c_, b, z), (c_, e, z), (c_, e, zb), r, col, paint)
            self.quad((a, e, zb), (c_, e, zb), (c_, e, z), (a, e, z), r, col, paint)
            self.quad((a, b, z), (c_, b, z), (c_, b, zb), (a, b, zb), r, col, paint)
        return self

    # ---- things drawn along a line
    def sweep(self, prof, path, m, col=(1, 1, 1), paint=0, closed=False, caps=True, smooth=40, up=(0, 1, 0), cut=0):
        """A profile [(out, up), ...] taken along a path, with mitred corners. `out` is to the right of the way you go, seen from above.
        Go so that outside is on the right, and list the profile from the bottom up."""
        W = np.asarray(path, float)
        if cut:
            W = resample(W, cut)
        n = len(W)
        d = np.diff(np.vstack([W, W[:1]]) if closed else W, axis=0)
        d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
        up = np.asarray(up, float)
        s = np.cross(d, up)
        s /= np.maximum(np.linalg.norm(s, axis=1, keepdims=True), 1e-9)
        A = np.empty((n, 3))
        for i in range(n):
            a = s[i - 1] if closed or i else s[0]
            b = s[i % len(s)] if closed or i < n - 1 else s[-1]
            q = a + b
            q /= max(np.linalg.norm(q), 1e-9)
            A[i] = q / max(q @ b, .3)
        prof = np.asarray(prof, float)
        K = len(prof)
        P = W[:, None] + A[:, None] * prof[None, :, :1] + up * prof[None, :, 1:]
        e = np.diff(prof, axis=0)
        le = np.maximum(np.linalg.norm(e, axis=1), 1e-9)
        en = np.stack([e[:, 1], -e[:, 0]], 1) / le[:, None]
        arc = np.concatenate([[0], np.cumsum(le)])
        ln = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.vstack([W, W[:1]]), axis=0), axis=1))])
        for k in range(K - 1):
            n0 = n1 = en[k]
            if k and en[k] @ en[k - 1] > math.cos(math.radians(smooth)):
                n0 = en[k] + en[k - 1]
            if k < K - 2 and en[k] @ en[k + 1] > math.cos(math.radians(smooth)):
                n1 = en[k] + en[k + 1]
            for i in range(n if closed else n - 1):
                j = (i + 1) % n
                side = s[i]
                soft = [side, side]
                for w, (o, x) in enumerate(((i, i - 1), (j, i + 1))):
                    if (closed or 0 <= x < len(s)) and s[x % len(s)] @ side > math.cos(math.radians(smooth)):
                        soft[w] = side + s[x % len(s)]
                        soft[w] = soft[w] / np.linalg.norm(soft[w])
                N = [soft[0] * n0[0] + up * n0[1], soft[1] * n0[0] + up * n0[1], soft[1] * n1[0] + up * n1[1], soft[0] * n1[0] + up * n1[1]]
                N = [q / np.linalg.norm(q) for q in N]
                a, b = ln[i], ln[i + 1]
                self.add([P[i, k], P[j, k], P[j, k + 1], P[i, k + 1]], N, [[a, arc[k]], [b, arc[k]], [b, arc[k + 1]], [a, arc[k + 1]]], [[0, 1, 2], [0, 2, 3]], m, col, paint)
        if caps and not closed:
            c = prof
            t = ears(c)
            for i, g in ((0, -d[0]), (n - 1, d[-1])):
                Q = P[i]
                f = np.asarray(t)
                nn = np.cross(Q[f[0][1]] - Q[f[0][0]], Q[f[0][2]] - Q[f[0][0]]) if len(f) else g
                if nn @ g < 0:
                    f = f[:, ::-1]
                self.add(Q, np.broadcast_to(g, Q.shape), c, f, m, col, paint)
        return self

    def lathe(self, prof, m, n=16, col=(1, 1, 1), paint=0, smooth=50, at=(0, 0, 0), squash=(1, 1)):
        """[(radius, height), ...] from the bottom up, turned round the y axis."""
        pr, n = np.asarray(prof, float), few(n, 5)
        e = np.diff(pr, axis=0)
        le = np.maximum(np.linalg.norm(e, axis=1), 1e-9)
        en = np.stack([e[:, 1], -e[:, 0]], 1) / le[:, None]
        arc = np.concatenate([[0], np.cumsum(le)])
        t = np.linspace(0, 2 * np.pi, n + 1)
        c, s = np.cos(t), np.sin(t)
        for k in range(len(pr) - 1):
            n0 = n1 = en[k]
            if k and en[k] @ en[k - 1] > math.cos(math.radians(smooth)):
                n0 = en[k] + en[k - 1]; n0 = n0 / np.linalg.norm(n0)
            if k < len(pr) - 2 and en[k] @ en[k + 1] > math.cos(math.radians(smooth)):
                n1 = en[k] + en[k + 1]; n1 = n1 / np.linalg.norm(n1)
            P, N, U = [], [], []
            for (r, y), q, v in ((pr[k], n0, arc[k]), (pr[k + 1], n1, arc[k + 1])):
                P.append(np.stack([c * r * squash[0] + at[0], np.full(n + 1, y + at[1]), -s * r * squash[1] + at[2]], 1))
                N.append(np.stack([c * q[0], np.full(n + 1, q[1]), -s * q[0]], 1))
                U.append(np.stack([t * max(pr[k][0], pr[k + 1][0]), np.full(n + 1, v)], 1))
            i = np.arange(n)
            T = []
            if pr[k + 1][0] > 1e-6: T.append(np.stack([i, i + n + 2, i + n + 1], 1))
            if pr[k][0] > 1e-6: T.append(np.stack([i, i + 1, i + n + 2], 1))
            if T:
                self.add(np.concatenate(P), np.concatenate(N), np.concatenate(U), np.concatenate(T), m, col, paint)
        return self

    def tube(self, path, r, m, n=8, col=(1, 1, 1), paint=0, caps=True, closed=False):
        """A round pipe. r: a number, or one for each point."""
        W, n = np.asarray(path, float), few(n, 3)
        K = len(W)
        r = np.broadcast_to(np.asarray(r, float), (K,))
        d = np.gradient(W, axis=0) if not closed else np.roll(W, -1, 0) - np.roll(W, 1, 0)
        d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
        u = np.array([0, 1, 0.]) if abs(d[0][1]) < .9 else np.array([1, 0, 0.])
        t = np.linspace(0, 2 * np.pi, n + 1)
        P, N, U = [], [], []
        l = 0
        for i in range(K):
            s = np.cross(d[i], u); s /= max(np.linalg.norm(s), 1e-9)
            u = np.cross(s, d[i])
            q = np.cos(t)[:, None] * s + np.sin(t)[:, None] * u
            if i: l += np.linalg.norm(W[i] - W[i - 1])
            P.append(W[i] + q * r[i]); N.append(q); U.append(np.stack([t * r[i], np.full(n + 1, l)], 1))
        T = []
        k = np.arange(n)
        R = K if closed else K - 1
        for i in range(R):
            a, b = i * (n + 1), ((i + 1) % K) * (n + 1)
            T += [np.stack([a + k, a + k + 1, b + k + 1], 1), np.stack([a + k, b + k + 1, b + k], 1)]
        P, N, U, T = np.concatenate(P), np.concatenate(N), np.concatenate(U), np.concatenate(T)
        g = np.cross(P[T[0, 1]] - P[T[0, 0]], P[T[0, 2]] - P[T[0, 0]])
        if g @ N[T[0, 0]] < 0:
            T = T[:, ::-1]
        self.add(P, N, U, T, m, col, paint)
        if caps and not closed:
            for i, s in ((0, -1), (K - 1, 1)):
                Q = P[i * (n + 1):i * (n + 1) + n]
                f = np.stack([np.zeros(n - 2, int), np.arange(1, n - 1), np.arange(2, n)], 1)
                if np.cross(Q[1] - Q[0], Q[2] - Q[0]) @ (d[i] * s) < 0:
                    f = f[:, ::-1]
                self.add(Q, np.broadcast_to(d[i] * s, Q.shape), Q[:, :2], f, m, col, paint)
        return self

    def grid(self, P, m, col=(1, 1, 1), paint=0, uv=None, flip=False):
        """A sheet of points [rows, columns, 3], smooth."""
        P = np.asarray(P, float)
        h, w = P.shape[:2]
        du, dv = np.gradient(P, axis=1), np.gradient(P, axis=0)
        N = np.cross(du, dv)
        N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-12)
        if uv is None:
            uv = np.stack([np.cumsum(np.linalg.norm(np.diff(P, axis=1, prepend=P[:, :1]), axis=2), 1), np.cumsum(np.linalg.norm(np.diff(P, axis=0, prepend=P[:1]), axis=2), 0)], 2)
        a = (np.arange(h - 1)[:, None] * w + np.arange(w - 1)[None]).ravel()
        T = np.concatenate([np.stack([a, a + 1, a + w + 1], 1), np.stack([a, a + w + 1, a + w], 1)])
        if flip:
            T, N = T[:, ::-1], -N
        return self.add(P.reshape(-1, 3), N.reshape(-1, 3), np.asarray(uv).reshape(-1, 2), T, m, col if np.ndim(col) < 3 else np.asarray(col).reshape(-1, np.shape(col)[-1]), paint)

    def poly(self, pts, y, m, col=(1, 1, 1), paint=0, down=False, tris=None, uv=None):
        """A flat shape on the ground, [(x, z)]. y: a number, or what gives the height at x, z."""
        p = np.asarray(pts, float)
        t = np.asarray(ears(p) if tris is None else tris)
        h = y(p[:, 0], p[:, 1]) if callable(y) else np.full(len(p), y)
        P = np.stack([p[:, 0], h, p[:, 1]], 1)
        n = np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]])[:, 1]
        bad = (n < 0) != down
        t = np.where(bad[:, None], t[:, ::-1], t)
        return self.add(P, np.broadcast_to([0, -1 if down else 1, 0], P.shape), p if uv is None else uv, t, m, col, paint)

    def ball(self, at, r, m, n=12, col=(1, 1, 1), paint=0, squash=(1, 1, 1)):
        n = max(6, few(n, 6))
        n += n % 2
        a = np.linspace(0, np.pi, n // 2 + 1)[:, None]
        t = np.linspace(0, 2 * np.pi, n + 1)[None]
        N = np.stack([np.sin(a) * np.cos(t), -np.cos(a) * np.ones_like(t), -np.sin(a) * np.sin(t)], 2)
        S = np.asarray(squash)
        P = N * r * S + np.asarray(at)
        N = N / S
        N /= np.linalg.norm(N, axis=2, keepdims=True)
        w, h = n + 1, n // 2 + 1
        q = (np.arange(h - 1)[:, None] * w + np.arange(w - 1)[None]).ravel()
        T = np.concatenate([np.stack([q, q + 1, q + w + 1], 1), np.stack([q, q + w + 1, q + w], 1)])
        uv = np.stack([np.broadcast_to(t * r, N.shape[:2]), np.broadcast_to(a * r, N.shape[:2])], 2)
        return self.add(P, N, uv, T, m, col, paint)


def resample(W, cut, closed=False):
    out = [W[0]]
    for a, b in zip(W, W[1:]):
        k = max(1, math.ceil(np.linalg.norm(b - a) / cut))
        out += [a + (b - a) * (i + 1) / k for i in range(k)]
    return np.array(out)


def ears(p):
    """A flat shape cut into triangles."""
    p = np.asarray(p, float)[:, :2]
    idx = list(range(len(p)))
    x, y = p[:, 0], p[:, 1]
    if np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y) < 0:
        idx = idx[::-1]
    out = []
    cr = lambda a, b, c: (p[b, 0] - p[a, 0]) * (p[c, 1] - p[a, 1]) - (p[b, 1] - p[a, 1]) * (p[c, 0] - p[a, 0])
    guard = 0
    while len(idx) > 3 and guard < 5000:
        guard += 1
        for i in range(len(idx)):
            a, b, c = idx[i - 1], idx[i], idx[(i + 1) % len(idx)]
            if cr(a, b, c) <= 1e-12:
                if abs(cr(a, b, c)) <= 1e-12:
                    idx.pop(i)
                    break
                continue
            if any(cr(a, b, q) > 1e-12 and cr(b, c, q) > 1e-12 and cr(c, a, q) > 1e-12 for q in idx if q not in (a, b, c)):
                continue
            out.append([a, b, c])
            idx.pop(i)
            break
        else:
            break
    if len(idx) == 3:
        out.append(idx)
    return np.array(out, np.int32).reshape(-1, 3)


class Scene:
    """What stands where. The same mesh can stand in many places; each has a name, and `kind` says how it's lit and drawn later."""
    def __init__(self):
        self.items = []

    def add(self, name, mesh, M=None, kind="still", **more):
        if mesh.tris:
            self.items.append(dict(name=name, mesh=mesh, M=np.eye(4) if M is None else M, kind=kind, **more))
        return self

    def count(self):
        return sum(i["mesh"].tris for i in self.items)
