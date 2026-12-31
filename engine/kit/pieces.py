"""What buildings are put together from. All in the frame of a wall: x along it, y up, z out."""
import math
import os
import tempfile
from functools import lru_cache

import numpy as np

from .mesh import Mesh, Now, lin, move, mul, rng, turn

FINE = float(os.environ.get("LAB_FINE", 1))         # 1: everything, for the reference. Less: for baking and a game
DARK, INK = lin("#23282a"), lin("#141617")
GREEN = lin("#1d2b27")
CACHE = os.environ.get("LAB_CACHE") or os.path.join(tempfile.gettempdir(), "street-engine")


def seeded(f):
    """Made once for each choice and each detail, and shared by all copies."""
    @lru_cache(maxsize=None)
    def made(now, *a, **k): return f(*a, **k)
    def g(*a, **k): return made((Now.detail, Now.game), *a, **k)
    g.__name__ = f.__name__
    return g


def pane(g, x0, y0, x1, y1, z, r, blind=.5, tone=None):
    """Glass, and what's behind it: a blind that somebody pulled down this far, or the dark of a room. Old glass leans a little, each piece its own way."""
    a, b = r.normal(0, .004), r.normal(0, .004)
    room = np.array(tone if tone is not None else lin("#1b1d1e")) * r.uniform(.5, 1.3)
    cloth = np.array(lin("#9c988c")) * r.uniform(.55, 1.0)
    cut = y1 - (y1 - y0) * min(max(blind, 0), 1)
    for lo, hi, c in ((y0, cut, room), (cut, y1, cloth)):
        if hi - lo > .01:
            g.quad((x0, lo, z), (x1, lo, z), (x1, hi, z), (x0, hi, z), "glass", c, n=np.array([a, b, 1]) / np.linalg.norm([a, b, 1]),
                   uv=np.array([[x0, lo], [x1, lo], [x1, hi], [x0, hi]]) + r.random(2) * 2)


@seeded
def sash(w, h, seed, col=GREEN, bar=.055, split=.5, blinds=True, out=0, down=None):
    """A window that slides: two frames, the lower one behind the upper. down: how far its blind is pulled, or else that's chance."""
    r = rng("sash", w, h, seed)
    g = Mesh()
    b = bar
    if Now.detail == 0:
        g.quad((0, 0, -.02), (w, 0, -.02), (w, h, -.02), (0, h, -.02), "paint", col)
        how = r.choice([0, 0, .25, .5, .5, .6, .85, 1]) if blinds else 0
        if down is not None: how = down
        for (a, c), q in ((((split + .02) * h, h - b), how * 2), ((b, (split - .02) * h), how * 2 - 1)) if split else (((b, h - b), how),): pane(g, b, a, w - b, c, -.005, r, q)
        return g
    for x0, x1 in ((0, b), (w - b, w)):
        g.box(x0, 0, -.05, x1, h, .03, "paint", col, bevel=.006, skip="k")
    g.box(b, 0, -.05, w - b, b * 1.25, .035, "paint", col, bevel=.006, skip="klr")
    g.box(b, h - b, -.05, w - b, h, .03, "paint", col, bevel=.006, skip="klr")
    m = h * split
    if split:
        g.box(b, m - .025, -.045, w - b, m + .03, .018, "paint", col, bevel=.005, skip="klr")
    how = r.choice([0, 0, .25, .5, .5, .6, .85, 1]) if blinds else 0
    if down is not None: how = down
    if split:
        pane(g, b, m, w - b, h - b, -.012, r, how * 2)
        pane(g, b, b, w - b, m, -.034, r, how * 2 - 1)
    else:
        pane(g, b, b, w - b, h - b, -.02, r, how)
    return g


@seeded
def grid_window(w, h, nx, ny, seed, col=INK, bar=.05, thick=.05, blinds=.0, tone=None, rows=None):
    """Panes in a grid. rows: heights of the rows from below, as parts of the whole."""
    r = rng("grid", w, h, seed)
    g = Mesh()
    xs = np.linspace(0, w, nx + 1)
    ys = np.linspace(0, h, ny + 1) if rows is None else np.concatenate([[0], np.cumsum(rows)]) * h
    if Now.detail == 0:
        g.quad((0, 0, 0), (w, 0, 0), (w, h, 0), (0, h, 0), "paint", col)
        for i in range(nx):
            how = r.choice([0, .3, .6, 1]) if r.random() < blinds else 0
            for j in range(len(ys) - 1): pane(g, xs[i] + bar / 2, ys[j] + bar / 2, xs[i + 1] - bar / 2, ys[j + 1] - bar / 2, .012, r, how if len(ys) == 2 else 0, tone)
        return g
    for i, x in enumerate(xs):
        a = 0 if i == 0 else x - bar / 2 if i < nx else w - bar
        g.box(a, 0, -.04, a + bar, h, thick, "paint", col, bevel=.006, skip="k")
    for i, y in enumerate(ys):
        a = 0 if i == 0 else y - bar / 2 if i < ny else h - bar
        g.box(0, a, -.04, w, a + bar, thick - .008, "paint", col, bevel=.006, skip="klr")
    for i in range(nx):
        how = r.choice([0, .3, .6, 1]) if r.random() < blinds else 0
        for j in range(len(ys) - 1):
            pane(g, xs[i], ys[j], xs[i + 1], ys[j + 1], 0, r, how if len(ys) == 2 else 0, tone)
    return g


def moulding(g, prof, x0, x1, m="stone", col=(1, 1, 1), ret=True, cut=2.5):
    """A profile along a wall; with ret it goes back into the wall at the ends."""
    p = [(x0, 0, 0), (x1, 0, 0)]
    if ret:
        p = [(x0, 0, -.02), *p, (x1, 0, -.02)]
        return g.sweep(prof, p, m, col, caps=False, cut=cut)
    return g.sweep(prof, p, m, col, caps=True, cut=cut)


def ledge(y, h, d):
    """A plain course that sheds water."""
    return [(0, y), (d * .75, y + h * .12), (d * .8, y + h * .3), (d, y + h * .38), (d, y + h * .8), (d * .85, y + h * .88), (0, y + h)]


def cyma(y, h, d, n=5):
    """A moulding that curves in and out."""
    t = np.linspace(0, 1, n + 1)
    return [(d * (.5 - .5 * math.cos(math.pi * q)), y + h * q) for q in t]


@seeded
def console(w, h, d, m="stone"):
    """A bracket with a curl."""
    g = Mesh()
    if Now.detail == 0: return g.box(-w / 2, h * .35, 0, w / 2, h, d * .8, m, skip="k")
    t = np.linspace(0, 1, 9 if Now.detail == 2 else 4)
    prof = [(0, 0)] + [(d * (.22 + .78 * q ** 1.6 + .08 * math.sin(q * 9)), h * (.04 + .8 * q)) for q in t] + [(d, h * .86), (d, h), (0, h)]
    side = np.array(prof)
    from .mesh import ears
    f = ears(side)
    for s, x in ((1, w / 2), (-1, -w / 2)):
        P = np.stack([np.full(len(side), x), side[:, 1], side[:, 0]], 1)
        n = np.cross(P[f[0][1]] - P[f[0][0]], P[f[0][2]] - P[f[0][0]])
        g.add(P, np.broadcast_to([s, 0, 0], P.shape), side[:, ::-1], f if n[0] * s > 0 else f[:, ::-1], m)
    for (z0, y0), (z1, y1) in zip(prof, prof[1:]):
        if z0 == z1 == 0:
            continue
        g.quad((-w / 2, y0, z0), (w / 2, y0, z0), (w / 2, y1, z1), (-w / 2, y1, z1), m)
    return g


@seeded
def panel(w, h, seed, m="stone", rough=True):
    """A sunk panel with a rough middle."""
    g = Mesh()
    b = .035
    if Now.detail < 2: return g.box(0, 0, 0, w, h, .035, m, skip="k")
    g.box(0, 0, 0, w, b, .035, m, bevel=.01, skip="k"); g.box(0, h - b, 0, w, h, .035, m, bevel=.01, skip="k")
    g.box(0, b, 0, b, h - b, .035, m, bevel=.01, skip="ktb"); g.box(w - b, b, 0, w, h - b, .035, m, bevel=.01, skip="ktb")
    if rough:
        r = rng("panel", w, h, seed)
        nx, ny = max(3, int(w / .07)), max(3, int(h / .05))
        x, y = np.meshgrid(np.linspace(b * 1.4, w - b * 1.4, nx), np.linspace(b * 1.4, h - b * 1.4, ny))
        z = r.uniform(.01, .055, x.shape)
        z[0] = z[-1] = 0; z[:, 0] = z[:, -1] = 0
        g.grid(np.stack([x, y, z], 2), m)
    return g


_rock = None


def rough_wall(g, x0, y0, x1, y1, holes, step, tint=lambda x, y: 1., z=0, depth=.3, swell=1.):
    """Rough blocks, really pushed out: `step` is how finely."""
    global _rock
    if _rock is None:
        from . import stuff
        d = stuff.make("rock", CACHE)
        _rock = d["height"].astype("f4") * float(d["relief"]), float(d["metres"])
    H, m = _rock
    xs, ys = {x0, x1}, {y0, y1}
    for h in holes:
        xs |= {h[0], h[2]}; ys |= {h[1], h[3]}
    def fill(s):
        s = sorted(s); out = [s[0]]
        for a, b in zip(s, s[1:]):
            k = max(1, round((b - a) / step))
            out += [a + (b - a) * (i + 1) / k for i in range(k)]
        return np.array(out)
    if Now.game: step = (.105, .27, 50)[2 - Now.detail]
    xs, ys = fill(xs), fill(ys)
    X, Y = np.meshgrid(xs, ys)
    S = H.shape[0]
    Z = H[(np.floor(Y / m * S).astype(int)) % S, (np.floor(X / m * S).astype(int)) % S] * swell
    edge = np.minimum.reduce([X - x0, x1 - X, y1 - Y, Y - y0 + 1])
    for h in holes:
        dx, dy = np.maximum(np.maximum(h[0] - X, X - h[2]), 0), np.maximum(np.maximum(h[1] - Y, Y - h[3]), 0)
        edge = np.minimum(edge, np.maximum(dx, dy))
    Z = Z * np.clip(edge / .03, 0, 1) + z
    w = len(xs)
    j, i = np.mgrid[0:len(ys) - 1, 0:w - 1]
    cx, cy = (xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2
    keep = np.ones(cx.shape, bool)
    for h in holes:
        keep &= ~((cx > h[0]) & (cx < h[2]) & (cy > h[1]) & (cy < h[3]))
    a = (j * w + i)[keep]
    T = np.concatenate([np.stack([a, a + 1, a + w + 1], 1), np.stack([a, a + w + 1, a + w], 1)])
    P = np.stack([X, Y, Z], 2).reshape(-1, 3)
    c = np.stack([np.broadcast_to(tint(X, Y), X.shape)] * 3, 2).reshape(-1, 3) if np.ndim(tint(X, Y)) != 3 else tint(X, Y).reshape(-1, 3)
    g.add(P, np.broadcast_to([0, 0, 1], P.shape), P[:, :2], T, "rock", c)
    from .mesh import Mesh as M_
    for h in holes:
        d, (a, b, c_, e) = (h[4] if len(h) > 4 else depth), h[:4]
        for q in ([(a, b, z), (a, b, z - d), (a, e, z - d), (a, e, z)], [(c_, b, z - d), (c_, b, z), (c_, e, z), (c_, e, z - d)], [(a, e, z - d), (c_, e, z - d), (c_, e, z), (a, e, z)], [(a, b, z), (c_, b, z), (c_, b, z - d), (a, b, z - d)]):
            g.quad(*q, "stone", tuple(np.broadcast_to(np.asarray(tint(np.array([[a]]), np.array([[b]]))).ravel(), (3,)) if np.size(tint(np.array([[a]]), np.array([[b]]))) in (1, 3) else (1, 1, 1)))
    return g


def rail_glass(g, x0, x1, y, h=1.0, z=0, col=INK):
    """A balcony's railing: posts, a rail, thin bars."""
    if Now.detail == 0:
        g.box(x0, y + h - .05, z - .02, x1, y + h, z + .02, "paint", col, skip="lr"); return
    g.box(x0, y + h - .05, z - .025, x1, y + h, z + .025, "paint", col)
    g.box(x0, y + .08, z - .015, x1, y + .11, z + .015, "paint", col)
    gap = .115 if Now.detail == 2 else .23
    for i in range(int((x1 - x0) / gap) + 1):
        x = x0 + i * gap
        if x < x1:
            g.box(x, y + .1, z - .007, x + .014, y + h - .05, z + .007, "paint", col, skip="tb")


@seeded
def wall_lamp():
    g = Mesh()
    g.ball((0, .0, .12), .13, "paint", 12, lin("#3b3f3c"), squash=(1, .75, .8))
    g.box(-.04, -.04, 0, .04, .04, .06, "paint", DARK)
    return g
