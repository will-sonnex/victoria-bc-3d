"""What things are made of: pictures worked out from numbers, that repeat without a seam. Each gives colour (as light, not as written), height in metres,
and how rough it is. `make(name)` keeps them in the cache folder as colour, and normal + rough + height."""
import os

import numpy as np
from scipy import ndimage as nd
from scipy.spatial import cKDTree

from .mesh import lin, rng

SIZE = int(os.environ.get("LAB_TEXELS", 2048))
ALL = {}


def stuff(name, metres):
    def deco(f):
        ALL[name] = (f, metres)
        return f
    return deco


def fbm(seed, beta=1.8, lo=1, hi=None, ax=1., ay=1., n=None):
    """Noise that repeats, from -1 to 1 or so. ax, ay stretch it; lo, hi: waves across the picture."""
    n = n or SIZE
    r = rng("fbm", seed)
    fy, fx = np.meshgrid(np.fft.fftfreq(n, 1 / n), np.fft.rfftfreq(n, 1 / n), indexing="ij")
    f = np.hypot(fx * ay, fy * ax)          # a small ax makes it long along x
    f[0, 0] = 1
    a = f ** (-beta / 2 - .5)
    a[f < lo] = 0
    a[f > (hi or n / 2.2)] = 0
    a[0, 0] = 0
    s = np.fft.irfft2(a * np.exp(2j * np.pi * r.random(f.shape)), (n, n))
    return (s / s.std() / 2.2).astype("f4")


def grid():
    t = (np.arange(SIZE) + .5) / SIZE
    return np.meshgrid(t, t)                  # x, y from 0 to 1; y is up


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def blur(a, px):
    return nd.gaussian_filter(a, px, mode="wrap") if a.ndim == 2 else np.stack([nd.gaussian_filter(a[..., k], px, mode="wrap") for k in range(a.shape[2])], 2)


def cells(count, seed, squash=1.):
    """For each dot: how far to the nearest and the second of many points, and which that is."""
    r = rng("cells", seed)
    p = r.random((count, 2)) * [1, 1]
    t = cKDTree(p, boxsize=1.0)
    x, y = grid()
    d, i = t.query(np.stack([x.ravel(), y.ravel()], 1), k=2, workers=-1)
    return d[:, 0].reshape(x.shape), d[:, 1].reshape(x.shape), i[:, 0].reshape(x.shape)


def courses(rows, lengths, seed, shift=None):
    """Blocks in rows. For each dot: distance to the edge of its block across and up (in parts of the picture), a number for the block, and where in it."""
    x, y = grid()
    r = rng("courses", seed)
    H = np.asarray(rows, float); H = H / H.sum()
    Y = np.concatenate([[0], np.cumsum(H)])
    row = np.clip(np.searchsorted(Y, y[:, 0], "right") - 1, 0, len(H) - 1)
    dx, bid, u = np.empty_like(x), np.empty(x.shape, int), np.empty_like(x)
    dy = np.minimum(y - Y[row][:, None], Y[row + 1][:, None] - y)
    v = (y - Y[row][:, None]) / H[row][:, None]
    n = 0
    for k in range(len(H)):
        if callable(lengths):
            L = lengths(r)
        else:
            c = lengths
            L = np.full(c, 1 / c)
        X = np.concatenate([[0], np.cumsum(L / np.sum(L))])
        off = (r.random() if shift is None else shift * k) % 1
        s = np.flatnonzero(row == k)
        t = (x[s[0]] + off) % 1
        i = np.clip(np.searchsorted(X, t, "right") - 1, 0, len(L) - 1)
        dx[s] = np.minimum(t - X[i], X[i + 1] - t)
        u[s] = (t - X[i]) / (X[i + 1] - X[i])
        bid[s] = n + i
        n += len(L)
    return dx, dy, bid, n, u, v


def mix(a, b, t):
    t = np.asarray(t)[..., None] if np.ndim(t) == 2 else t
    return np.asarray(a) * (1 - t) + np.asarray(b) * t


def colours(pal, n, r, jitter=.06, p=None):
    c = np.array([lin(h) for h in pal])
    k = c[r.choice(len(c), n, p=p)] * .6 + c[r.choice(len(c), n, p=p)] * .4
    return k * (1 + r.normal(0, jitter, (n, 1))) * (1 + r.normal(0, jitter * .25, (n, 3)))


def uneven(lo, hi, total):
    def f(r):
        L = []
        while sum(L) < total:
            L.append(r.uniform(lo, hi))
        return np.array(L)
    return f


# ---- stone
SAND = ["#a89f8d", "#b3a68d", "#9f9382", "#a2917a", "#b0a18c", "#97907f", "#a48c78"]


@stuff("ashlar", 4)
def ashlar():
    """Smooth sandstone blocks, each cut from another bed, with thin joints and what a hundred summers did to them."""
    m = 4
    r = rng("ashlar")
    dx, dy, b, n, u, v = courses([.36, .42, .36, .42, .4, .36, .42, .44, .4, .42], uneven(.55, 1.25, m), 3)
    d = np.minimum(dx, dy) * m
    c = colours(SAND, n, r, .075)[b]
    bed = fbm("bed", 1.6, 3, None, ax=.16, ay=1)
    # beds lean a little, another way in each block
    lean = r.normal(0, 1, n)[b]
    streak = nd.map_coordinates(bed, [(np.arange(SIZE)[:, None] + lean * 40 + (b * 131) % SIZE) % SIZE, np.broadcast_to(np.arange(SIZE)[None], bed.shape)], order=1, mode="wrap")
    fine, grain = fbm("fine", 1.2, 30), fbm("grain", .3, 200)
    rust = smooth(.35, 1.4, fbm("rust", 2.2, 2, ax=.5)) * smooth(-.2, .8, streak)
    c = c * (1 + .13 * streak + .07 * fine + .06 * grain)[..., None]
    c = mix(c, c * np.array([1.18, .95, .72]), rust * .7)
    edge = smooth(.012, .0, d - .004)
    c = mix(c, np.array(lin("#b8b0a0")) * (1 + .1 * grain[..., None]), smooth(.0055, .003, d) * .75)
    tool = np.sin((u * 1 + 0) * 0 + np.arange(SIZE)[None] * 2 * np.pi * 260 / SIZE) * .5 + .5
    pits = smooth(1.3, 2.4, fbm("pits", .9, 60))
    h = -.005 * smooth(.007, .002, d) - .0025 * edge + .0009 * streak + .0008 * fine + .0004 * grain - .0025 * pits + r.normal(0, .0012, n)[b] + .0003 * tool
    c = c * (1 - .25 * pits - .18 * smooth(.02, .004, d) * (d > .004))[..., None]
    return c, h, .86 + .05 * fine


@stuff("stone", 2)
def stone():
    """The same stone without joints, for mouldings and carving."""
    s, f, g, p = fbm("s1", 1.8, 2, ax=.3), fbm("s2", 1.3, 20), fbm("s3", .3, 150), smooth(1.4, 2.4, fbm("s4", .9, 50))
    c = np.array(lin("#ab9f8b")) * (1 + .1 * s + .08 * f + .06 * g - .25 * p)[..., None]
    return c, .0010 * f + .0004 * g - .002 * p + .0008 * s, .86 + .04 * f


@stuff("rock", 4)
def rock():
    """Rough-faced blocks, split and never dressed."""
    m = 4
    r = rng("rock")
    dx, dy, b, n, u, v = courses([.5] * 8, uneven(.7, 1.45, m), 11)
    dx, dy = dx * m, dy * m
    d = np.minimum(dx, dy)
    # each face is where a few slanting planes meet
    f = np.full(d.shape, 9.)
    for k in range(7):
        a, g, o = r.uniform(0, 2 * np.pi, n), r.uniform(.03, .17, n), r.uniform(.05, .085, n)
        f = np.minimum(f, o[b] + g[b] * (np.cos(a)[b] * (u - .5) + np.sin(a)[b] * (v - .5)) * 1.2)
    f = .016 + np.logaddexp(0, (f - .016) / .008) * .008
    f += .0075 * fbm("r1", 2.2, 5) + .0011 * fbm("r2", 1.3, 40)
    h = np.minimum(f, .004 + 1.1 * np.maximum(d - .008, 0) ** .75 * .32)
    h = np.where(d < .008, 0, np.maximum(h, 0))
    c = colours(["#aaa395", "#b4aa98", "#a09a8c", "#9c9181", "#b0a48e"], n, r, .06)[b]
    s, g = fbm("r3", 1.5, 6, ax=.4), fbm("r4", .4, 150)
    c = c * (1 + .1 * s + .09 * g)[..., None] * (.72 + .28 * smooth(0, .03, h))[..., None]
    c = mix(c, np.array(lin("#a8a296")), smooth(.009, .006, d) * .6)
    return c, h, .9 + .04 * s


@stuff("lime", 3.6)
def lime():
    """Pale smooth panels with thin dark joints."""
    m = 3.6
    r = rng("lime")
    dx, dy, b, n, u, v = courses([.6] * 6, 3, 5, .5 / 3)
    d = np.minimum(dx, dy) * m
    c = colours(["#d3cbbb", "#d8d0c1", "#cfc7b8", "#d5ccba"], n, r, .02)[b]
    s, g = fbm("l1", 1.8, 3, ax=.4), fbm("l2", .6, 100)
    c = c * (1 + .035 * s + .03 * g)[..., None]
    c = mix(c, np.array(lin("#6e685e")), smooth(.005, .002, d) * .8)
    return c, -.004 * smooth(.005, .002, d) + .0002 * g + r.normal(0, .0005, n)[b], .62 + .06 * g


# ---- brick
def bricks(m, rows, per, seed, pal, joint, mortar, jitter=.12, round_=.004, p=None):
    r = rng(seed)
    dx, dy, b, n, u, v = courses([1] * rows, per, seed, .5 / per)
    d = np.minimum(dx, dy) * m
    wob = .0012 * fbm(seed + "w", 1.5, 20)
    t = smooth(joint / 2 - .001, joint / 2 + .0015, d + wob)
    c = colours(pal, n, r, jitter, p)[b]
    s, f, g = fbm(seed + "1", 1.6, 10, ax=.5), fbm(seed + "2", 1, 60), fbm(seed + "3", .3, 200)
    c = c * (1 + .1 * s + .1 * f + .07 * g)[..., None]
    mo = np.array(lin(mortar)) * (1 + .12 * f + .1 * g)[..., None]
    h = .006 * smooth(joint / 2 - .002, joint / 2 + round_, d + wob) + .0006 * f + .0004 * g + r.normal(0, .0008, n)[b] * t + (r.normal(0, .003, n)[b] * (u - .5) + r.normal(0, .002, n)[b] * (v - .5)) * t
    return c, mo, t, h, f, g, b, n, d


@stuff("brown", 3.2)
def brown():
    """The big brown-red bricks of the seventies."""
    c, mo, t, h, f, g, b, n, d = bricks(3.2, 32, 11, "brown", ["#73503f", "#674539", "#7c5744", "#573d35", "#86614d", "#6b4a3e"], .011, "#6d6259", .13)
    return mix(mo, c, t), h, .84 + .05 * f


@stuff("crimson", 2.4)
def crimson():
    """Old bricks under many coats of dark red paint, which has filled the joints and lets go in places."""
    c, mo, t, h, f, g, b, n, d = bricks(2.4, 32, 11, "crimson", ["#8a5a48", "#9c6a52", "#7d5244"], .009, "#a39787", .1)
    r = rng("cr")
    paint = np.array(lin("#8c4547")) * (1 + .05 * fbm("c1", 1.5, 3) + .05 * f + .03 * g + .05 * r.normal(0, 1, n)[b] * t)[..., None]
    paint = paint * (.78 + .22 * t)[..., None]
    gone = smooth(1.75, 1.95, fbm("c2", 1.3, 12) + .25 * f)
    h = h * .4 + .0006 * (1 - gone)
    return mix(paint, mix(mo, c, t), gone), h, .6 + .3 * gone + .05 * f


@stuff("tan", 2.4)
def tan():
    c, mo, t, h, f, g, b, n, d = bricks(2.4, 32, 11, "tan", ["#a87f55", "#b58c60", "#9b734e", "#c09468"], .01, "#9c8f7e", .08)
    return mix(mo, c, t), h, .86 + .04 * f


@stuff("setts", 2.4)
def setts():
    """Paving bricks laid herringbone."""
    m = 2.4
    r = rng("setts")
    x, y = grid()
    k = 24                                            # squares of .1 across
    i, j = np.floor(x * k).astype(int), np.floor(y * k).astype(int)
    q = (i - j) % 4
    # 0,1: lying; 2,3: standing
    lie = q < 2
    bx = np.where(lie, i - q, i)
    by = np.where(lie, j, j - (3 - q))
    u = np.where(lie, (x * k - bx) / 2, x * k - bx)
    v = np.where(lie, y * k - by, (y * k - by) / 2)
    b = ((bx % k) * 97 + (by % k) * 13 + lie * 5) % 2048
    lx, ly = np.where(lie, .2, .1), np.where(lie, .1, .2)
    d = np.minimum(np.minimum(u, 1 - u) * lx, np.minimum(v, 1 - v) * ly)
    c = colours(["#8f7f74", "#9a8578", "#7f7069", "#a08a7a", "#857a74"], 2048, r, .1)[b]
    f, g = fbm("se1", 1.2, 20), fbm("se2", .4, 150)
    c = c * (1 + .1 * f + .1 * g)[..., None]
    t = smooth(.001, .005, d)
    return mix(np.array(lin("#4f4a42")) * (1 + .3 * g)[..., None], c, t), .004 * smooth(0, .009, d) + .0005 * g + r.normal(0, .001, 2048)[b] * t, .88 + .04 * f


# ---- what you walk on
def pebbles(m, size, seed, pal, binder, depth, show):
    n = int((m / size) ** 2)
    r = rng(seed)
    a, b2, i = cells(n, seed)
    e = (b2 - a) * m / size
    top = r.random(n)[i]
    t = smooth(.08, .4, e) * smooth(show, show - .25, top)
    c = colours(pal, n, r, .14)[i]
    return mix(np.asarray(lin(binder)), c, t), depth * (smooth(0, .7, e) * (1 - top * .8)), t


@stuff("asphalt", 2.4)
def asphalt():
    c, h, t = pebbles(2.4, .0105, "as", ["#8a8782", "#7a7774", "#96908a", "#6d6b69", "#a39c92"], "#55534f", .0022, .8)
    c2, h2, t2 = pebbles(2.4, .024, "as2", ["#918d86", "#a49c90", "#7f7c79"], "#55534f", .001, .24)
    f, g, w = fbm("a1", 1.6, 3), fbm("a2", .4, 250), fbm("a3", 1.2, 25)
    c = mix(c, c2, t2 * .7) * (1 + .07 * f + .09 * g + .08 * w)[..., None]
    return c, h + h2 * t2 + .0008 * w, .86 - .06 * t + .04 * w


@stuff("walk", 2.4)
def walk():
    """The finer asphalt of the old sidewalk by the railing."""
    c, h, t = pebbles(2.4, .0075, "wa", ["#8b8781", "#7f7b77", "#9a938a", "#75726f"], "#5f5d59", .0014, .62)
    f, g, w = fbm("w1", 1.7, 3), fbm("w2", .4, 250), fbm("w3", 1.2, 25)
    return c * (1 + .08 * f + .08 * g + .09 * w)[..., None], h + .0009 * w, .9 - .04 * t


@stuff("concrete", 3)
def concrete():
    f, w, g, s = fbm("k1", 1.9, 2), fbm("k2", 1.2, 25), fbm("k3", .3, 250), fbm("k4", 1.2, 20, ay=.12)
    p = smooth(1.7, 2.5, fbm("k5", .8, 90))
    c = np.array(lin("#a8a396")) * (1 + .07 * f + .06 * w + .07 * g + .02 * s - .35 * p)[..., None]
    sand = smooth(1.0, 2.0, fbm("k6", .1, 330))
    c = mix(c, np.array(lin("#7b766d")), sand * .35)
    return c, .0005 * w + .00035 * g - .002 * p + .00025 * s, .88 + .04 * w


@stuff("gravel", 2)
def gravel():
    """Little round stones washed out of the concrete."""
    c, h, t = pebbles(2, .012, "gr", ["#a89c89", "#8e8579", "#b9ab95", "#776f66", "#9c8a75"], "#8a8274", .004, 1.2)
    return c * (1 + .06 * fbm("g1", 1.5, 3) + .06 * fbm("g2", .4, 200))[..., None], h, .85 + 0 * h


@stuff("earth", 2)
def earth():
    c, h, t = pebbles(2, .016, "ea", ["#5b4a38", "#6b5946", "#4a3c2e"], "#3d3126", .006, .7)
    f = fbm("e1", 1.6, 4)
    return c * (1 + .2 * f)[..., None], h + .01 * f, .95 + 0 * h


@stuff("bark", 1.2)
def bark():
    a, b, g = fbm("bk1", 1.2, 10, ay=.18), fbm("bk2", 1.4, 4), fbm("bk3", .6, 90)
    k = smooth(-.2, .5, a)
    return np.array(lin("#6b5d50")) * (.55 + .5 * k + .12 * b + .1 * g)[..., None], .006 * k + .0008 * g, .92 + 0 * a


# ---- roofs, wood, paint
@stuff("slate", 2.4)
def slate():
    r = rng("slate")
    m = 2.4
    dx, dy, b, n, u, v = courses([1] * 12, 10, 8, .05)
    d = dx * m
    low = v * .2
    c = colours(["#6d6470", "#7a707a", "#5f5b66", "#857a80", "#6a6a70", "#74626a"], n, r, .12)[b]
    s, g = fbm("sl1", 1.5, 8, ay=.4), fbm("sl2", .5, 120)
    pale = smooth(.6, 1.6, fbm("sl3", 1.6, 5, ay=.25))
    c = mix(c * (1 + .12 * s + .08 * g)[..., None], np.array(lin("#a09a98")), pale * .35)
    c = c * (smooth(.001, .004, d) * .5 + .5)[..., None] * (smooth(0, .012, low) * .45 + .55)[..., None]
    h = .009 * (1 - v) + r.normal(0, .0015, n)[b] - .008 * smooth(.004, .001, d) + .0006 * s + .0004 * g
    return c, h, .55 + .1 * s


@stuff("wood", 1.5)
def wood():
    """Grain along x."""
    g = fbm("wo1", 1.1, 6, ax=.05, ay=1)
    f = fbm("wo2", .7, 60, ax=.06, ay=1)
    k = smooth(1.2, 2.2, fbm("wo3", 1, 40, ax=.05))
    c = np.array(lin("#7a5a42")) * (1 + .2 * g + .14 * f - .4 * k)[..., None]
    return c, .0005 * g + .0004 * f - .0015 * k, .62 + .08 * g


@stuff("paint", 1.5)
def paint():
    """Anything with a smooth coat: iron, tin, plaster far off. White, so that the colour does it."""
    f, w, g = fbm("p1", 1.8, 2), fbm("p2", 1.1, 30), fbm("p3", .5, 150)
    chip = smooth(1.9, 2.5, fbm("p4", 1.0, 60))
    c = np.ones(3) * (.92 * (1 + .035 * f + .025 * w + .015 * g) - .22 * chip)[..., None]
    return c, .00022 * w + .0001 * g - .0004 * chip, .42 + .07 * w + .25 * chip


@stuff("coat", 1.5)
def coat():
    """The paint of a car, under its clear coat. blend.py and a game make it shine."""
    f = fbm("ct1", 1.8, 2)
    return np.ones(3) * (.95 * (1 + .02 * f))[..., None], .00008 * f, .2 + .03 * f


@stuff("plaster", 3)
def plaster():
    f, w, g, s = fbm("q1", 1.9, 2), fbm("q2", 1.3, 25), fbm("q3", .5, 150), fbm("q4", 1.8, 2, ay=.5)
    c = np.ones(3) * (.88 * (1 + .05 * f + .05 * w + .03 * g + .04 * s))[..., None]
    return c, .0008 * w + .0004 * g, .88 + .04 * w


@stuff("leaf", 1)
def leaf():
    f, g = fbm("lf1", 1.2, 8), fbm("lf2", .6, 80)
    c = np.ones(3) * (.95 * (1 + .1 * f + .08 * g))[..., None]
    return c, .0003 * f, .5 + .08 * f


@stuff("glass", 2)
def glass():
    """What's behind a window comes from the colour; this only bends what it mirrors."""
    f = fbm("gl", 2.6, 1, 14)
    return np.ones((SIZE, SIZE, 3)), .0011 * f, np.full((SIZE, SIZE), .03)


@stuff("water", 24)
def water():
    a = fbm("wt1", 1.5, 3, 400, ax=1.5) + .5 * fbm("wt2", 1.2, 20)
    return np.ones((SIZE, SIZE, 3)) * np.array(lin("#16323a")), .035 * a, np.full((SIZE, SIZE), .05)


def grime():
    """Weather for everything: blotches (red), what the rain drew down a wall (green), fine dust (blue). From 0 to 1, .5 is clean. Laid over in metres, a few times bigger."""
    a = fbm("gm1", 1.7, 1, 80, n=1024)
    b = fbm("gm2", 1.5, 2, None, ay=.09, n=1024) * .7 + fbm("gm3", 1.2, 12, None, ay=.06, n=1024) * .5
    c = fbm("gm4", 1.0, 8, n=1024)
    return np.clip(np.stack([a, b, c], 2) * .3 + .5, 0, 1)


# how much of each: blotches, streaks, dust
WEAR = {"ashlar": (.30, .42, .1), "stone": (.25, .4, .1), "rock": (.3, .3, .1), "lime": (.14, .3, .05), "brown": (.28, .3, .12), "crimson": (.22, .3, .12), "tan": (.25, .3, .1), "setts": (.4, 0, .2), "asphalt": (.34, 0, .22),
        "walk": (.42, 0, .22), "concrete": (.34, .16, .2), "gravel": (.35, 0, .2), "slate": (.25, .3, .1), "plaster": (.2, .1, .08), "wood": (.2, 0, .2), "bark": (.2, 0, .1)}


def normal(h, metres):
    k = SIZE / metres
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k / 2
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k / 2
    n = np.stack([-dx, -dy, np.ones_like(h)], 2)
    return n / np.linalg.norm(n, axis=2, keepdims=True)


def make(name, folder):
    """{colour, normal, rough, height (0 to 1), metres}. Row 0 is the bottom."""
    f = os.path.join(folder, f"{name}.{SIZE}.npz")
    if os.path.exists(f):
        z = np.load(f)
        return {k: z[k] for k in z.files}
    fn, m = ALL[name]
    c, h, r = fn()
    c, h, r = np.broadcast_to(c, (SIZE, SIZE, 3)), np.broadcast_to(h, (SIZE, SIZE)), np.broadcast_to(r, (SIZE, SIZE))
    lo, hi = np.percentile(h, 1), np.percentile(h, 99)
    # what lies deep gets less of the sky
    deep = np.clip(blur(h, SIZE / m * .012) - h, 0, None)
    c = c * np.clip(1 - deep * 45, .55, 1)[..., None]
    out = dict(colour=np.clip(c, 0, 1).astype("f2"), normal=normal(h, m).astype("f2"), rough=np.clip(r, .02, 1).astype("f2"), height=np.clip((h - lo) / max(hi - lo, 1e-9), 0, 1).astype("f2"), metres=np.float32(m), relief=np.float32(hi - lo))
    os.makedirs(folder, exist_ok=True)
    np.savez(f, **out)
    return out


if __name__ == "__main__":
    import sys
    from concurrent.futures import ProcessPoolExecutor
    from PIL import Image
    folder, shot = sys.argv[1], sys.argv[2]
    names = sys.argv[3:] or list(ALL)
    with ProcessPoolExecutor(3) as e:
        list(e.map(make, names, [folder] * len(names)))
    ims = []
    for q in names:
        z = make(q, folder)
        k = SIZE // 2
        l = np.clip(z["normal"].astype("f4") @ np.array([-.75, .35, .56], "f4"), 0, 1)[..., None] * 1.5 + .25
        im = np.clip(z["colour"].astype("f4") * l, 0, 1) ** (1 / 2.2)
        ims.append(Image.fromarray((im[::-1][:k, :k] * 255).astype("u1")).resize((500, 500), 1))
    cols = 5
    s = Image.new("RGB", (cols * 500, (len(ims) + cols - 1) // cols * 500))
    for i, im in enumerate(ims):
        s.paste(im, (i % cols * 500, i // cols * 500))
    s.save(shot)
