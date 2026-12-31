"""What stands in a street. Each has its foot at y = 0 and faces z."""
import numpy as np

from ..kit.letters import SANS, text
from ..kit.mesh import Mesh, Now, lin, move, mul, rng, size, turn
from ..kit.pieces import *

BLACK, GALV, IRON = lin("#1b1e1f"), lin("#a9adab"), lin("#232b28")
cross2 = lambda a, b: a[0] * b[1] - a[1] * b[0]
FLOWERS = ["#c2324f", "#d6577f", "#e8e0dc", "#7c3f9a", "#e2b33c", "#d9502e", "#b13a78"]


@seeded
def railing(L=2.4):
    """White-grey iron pipes along the edge of the harbour."""
    g = Mesh()
    for y, r in ((.18, .017), (.39, .017), (.6, .017), (.81, .017), (1.06, .027)):
        g.tube([(0, y, 0), (L, y, 0)], r, "paint", 8, GALV, caps=False)
    g.box(-.028, -.1, -.028, .028, 1.05, .028, "paint", GALV, bevel=.006)
    g.box(-.08, 0, -.08, .08, .015, .08, "paint", mul(GALV, .8), bevel=.004)
    return g


@seeded
def flower(seed):
    """A head of flowers: a few petals."""
    r = rng("flower", seed)
    g = Mesh()
    c = lin(FLOWERS[seed % len(FLOWERS)])
    if Now.game:                                      # four petals are two leaves across each other; further off, one
        n = {2: 5, 1: 5, 0: 3}[Now.detail]
        for k in range(n):
            a = 2 * np.pi * k / n
            d, e = np.array([np.cos(a), .35, np.sin(a)]), np.array([-np.sin(a), 0, np.cos(a)])
            w = {2: .014, 1: .017, 0: .024}[Now.detail]
            q, l, up = mul(c, r.uniform(.8, 1.15)), .04, np.array([0, 1., 0]) + .3 * d
            if Now.detail == 2: g.quad(np.zeros(3), .026 * d + w * e, l * d + [0, -.004, 0], .026 * d - w * e, "leaf", q, n=up / np.linalg.norm(up))
            else: g.add([np.zeros(3), .034 * d + w * e, .034 * d - w * e], [up / np.linalg.norm(up)] * 3, [[0, 0], [.03, .02], [.03, -.02]], [[0, 1, 2]], "leaf", q)
        return g
    for k in range(5):
        a = 2 * np.pi * k / 5
        d, e = np.array([np.cos(a), .35, np.sin(a)]), np.array([-np.sin(a), 0, np.cos(a)])
        p = [np.zeros(3), .026 * d + .014 * e, .04 * d + [0, -.004, 0], .026 * d - .014 * e]
        for f in (1, -1): g.quad(*(p if f > 0 else p[::-1]), "leaf", mul(c, r.uniform(.8, 1.15)))
    return g


def leafy(n, shape, r, small=.05, cols=("#4d6b2f", "#5d7d38", "#3f5a2a"), droop=0.):
    """n leaves on the skin of a shape: shape(unit vectors) says how far out."""
    g = Mesh()
    v = r.normal(size=(n, 3)); v /= np.linalg.norm(v, axis=1, keepdims=True)
    at = v * shape(v)[:, None] * r.uniform(.8, 1.04, (n, 1))
    leaves(g, at, v * .8 + [0, .35 - droop, 0], small * r.uniform(.7, 1.3, n), r, cols)
    return g


def leaves(g, at, face, s, r, cols, long=1.7, shade=None):
    """Many leaves at once: each two triangles, folded a little along the middle. face: which way they look."""
    n = len(at)
    f = face + r.normal(0, .45, (n, 3)); f /= np.linalg.norm(f, axis=1, keepdims=True)
    a = np.cross(f, r.normal(size=(n, 3))); a /= np.linalg.norm(a, axis=1, keepdims=True)
    b = np.cross(f, a)
    s = np.broadcast_to(s, (n,))[:, None]
    P = np.stack([at - a * s * long / 2, at - b * s * .5 + f * s * .1, at + a * s * long / 2, at + b * s * .5 + f * s * .1], 1)
    N = np.stack([f, (f - b * .5), f, (f + b * .5)], 1); N /= np.linalg.norm(N, axis=2, keepdims=True)
    c = np.array([lin(h) for h in cols])[r.integers(len(cols), size=n)] * r.uniform(.75, 1.25, (n, 1))
    if shade is not None: c = c * shade[:, None]
    i = np.arange(n)[:, None] * 4
    T = np.concatenate([i + [0, 1, 2], i + [0, 2, 3]])
    uv = np.tile(np.array([[0, 0], [.05, .05], [.1, 0], [.05, -.05]]), (n, 1)) + np.repeat(r.random((n, 2)), 4, 0)
    if Now.game: return g.add(P.reshape(-1, 3), N.reshape(-1, 3), uv, T, "leaf", np.repeat(c, 4, 0))
    # both sides
    P2, N2, C = P.reshape(-1, 3), N.reshape(-1, 3), np.repeat(c, 4, 0)
    g.add(P2, N2, uv, T, "leaf", C)
    g.add(P2 - np.repeat(f, 4, 0) * .0006, -N2, uv, T[:, ::-1], "leaf", C * .9)
    return g


@seeded
def basket(seed, fine=1.):
    """A hanging basket, more flowers than basket."""
    r = rng("basket", seed)
    g = Mesh()
    if Now.game: fine = (1., .34, .06)[2 - Now.detail]
    grow = min(1 / fine ** .5, 5) if Now.game else 1
    g.lathe([(.05, -.3), (.2, -.24), (.27, -.08), (.27, 0)], "earth", 12)
    shape = lambda v: np.where(v[:, 1] > 0, .36, .4 + .18 * r.random(len(v)) * (1 - np.abs(v[:, 1])))
    g.put(leafy(int(900 * fine), shape, r, .05 * grow))
    g.ball((0, 0, 0), .3, "leaf", 8, lin("#1c2712"))
    n = int(330 * fine)
    v = r.normal(size=(n, 3)); v /= np.linalg.norm(v, axis=1, keepdims=True)
    v[:, 1] = np.where(v[:, 1] < -.75, -v[:, 1], v[:, 1])
    p_ = rng("which flowers", seed); pick = p_.integers(0, 3) + p_.integers(0, 4, n)          # the same ones, however many
    for k in range(n):
        q = v[k] * (.42 + .13 * r.random() * (1 - abs(v[k][1])))
        up = v[k]
        a = np.cross(up, [.3, .2, 1]); a /= np.linalg.norm(a); b = np.cross(a, up)
        M = np.eye(4); M[:3, 0] = a; M[:3, 1] = up; M[:3, 2] = b; M[:3, :3] *= r.uniform(.8, 1.5) * grow * 1.05; M[:3, 3] = q
        g.put(flower(int(pick[k]) % len(FLOWERS)), M)
    for a in range(3):
        t = a * 2.1
        g.tube([(.26 * np.cos(t), 0, .26 * np.sin(t)), (0, .62, 0)], .004, "paint", 4, BLACK, caps=False)
    return g


@seeded
def globe_lamp(seed, baskets=True):
    """Five round globes on a black iron post, with flowers."""
    g = Mesh()
    b = BLACK
    g.box(-.24, 0, -.24, .24, .12, .24, "paint", b, bevel=.02)
    g.lathe([(.21, .12), (.2, .2), (.16, .28), (.15, .62), (.175, .66), (.175, .74), (.12, .82), (.085, .95), (.075, 1.0), (.09, 1.04), (.068, 1.1), (.055, 3.3), (.075, 3.34), (.075, 3.42), (.05, 3.46), (.05, 3.75), (.09, 3.8), (.09, 3.88), (.045, 3.95), (.045, 4.2), (.1, 4.24), (.1, 4.3)], "paint", 16, b)
    for k in range(8 if Now.detail == 2 else 0):                                # ribs round the foot
        a = k * np.pi / 4
        g.put(Mesh().box(.14, .3, -.018, .175, .6, .018, "paint", b, bevel=.008), turn(np.degrees(a)))
    milk = lin("#e6e2d8")
    g.ball((0, 4.47, 0), .19, "plaster", 20, milk)
    for k in range(4):
        a = k * np.pi / 2 + np.pi / 4
        c, s = np.cos(a), np.sin(a)
        g.tube([(c * d, h, s * d) for d, h in ((.04, 3.6), (.2, 3.52), (.33, 3.58), (.36, 3.72))], .022, "paint", 8, b)
        g.lathe([(.05, 3.7), (.09, 3.74), (.09, 3.78)], "paint", 12, b, at=(c * .36, 0, s * .36))
        g.ball((c * .36, 3.93, s * .36), .17, "plaster", 18, milk)
    if baskets:
        for s in (-1, 1):
            g.tube([(0, 3.2, 0), (s * .3, 3.27, 0), (s * .72, 3.2, 0)], .016, "paint", 6, b)
            g.put(basket(seed * 2 + (s > 0), 1.), move(s * .7, 2.56, 0))
    return g


@seeded
def street_light(double=False, banner=None):
    """A tall black pole that bends over the road."""
    g = Mesh()
    g.lathe([(.17, 0), (.17, .25), (.11, .3), (.105, 1.2), (.07, 7.0)], "paint", 14, BLACK)
    g.box(-.22, 0, -.22, .22, .035, .22, "paint", BLACK, bevel=.01)
    for s in ((-1, 1) if double else (1,)):
        t = np.linspace(0, np.pi / 2, 9)
        g.tube([(s * 2.0 * (1 - np.cos(a)) if False else s * (1.7 - 1.7 * np.cos(a)), 6.9 + 1.5 * np.sin(a), 0) for a in t] + [(s * 2.3, 8.42, 0)], [.06 - .025 * k / 9 for k in range(10)], "paint", 8, BLACK)
        g.box(*sorted((s * 2.2, s * 2.95))[:1], 8.36, -.12, sorted((s * 2.2, s * 2.95))[1], 8.47, .12, "paint", lin("#8d9293"), bevel=.03)
        g.box(sorted((s * 2.3, s * 2.85))[0], 8.34, -.08, sorted((s * 2.3, s * 2.85))[1], 8.36, .08, "plaster", lin("#dcd9cc"))
    if banner is not None:
        for s in (-1, 1):
            for y in (4.0, 5.9): g.tube([(0, y, 0), (s * .75, y, 0)], .014, "paint", 6, BLACK)
            g.put(cloth(banner), move(s * .4, 4.02))
    return g


@seeded
def cloth(k):
    """A street banner: a boat on a wave, with sun behind."""
    import shapely
    from shapely.geometry import Point, Polygon, box
    from .street import polys
    g = Mesh()
    back, sea, sun, hull, sail = [("#b5402f", "#23405c", "#e7b04a", "#e9e1cf", "#e9e1cf"), ("#2b5f7d", "#1f3550", "#e39a45", "#e9e1cf", "#d8584a")][k % 2]
    W, H = .6, 1.84
    left = box(-W / 2, 0, W / 2, H)
    wave = Polygon([(-W / 2, 0)] + [(x, .52 + .045 * np.sin(x * 22)) for x in np.linspace(-W / 2, W / 2, 24)] + [(W / 2, 0)])
    parts = [(Polygon([(-.2, .62), (.2, .62), (.14, .53), (-.15, .53)]), hull), (Polygon([(-.02, .66), (-.02, 1.3), (-.19, .66)]), sail), (Polygon([(.02, .66), (.02, 1.18), (.15, .66)]), sail),
             (Polygon([(-W / 2, .2)] + [(x, .27 + .03 * np.sin(x * 22 + 2)) for x in np.linspace(-W / 2, W / 2, 20)] + [(W / 2, .2)]), hull), (wave, sea), (Point(.05, 1.25).buffer(.2), sun), (left, back)]
    for shape, c in parts:
        q = shape.intersection(left); left = left.difference(shape)
        for p in polys(shapely.segmentize(q, .2)):
            for t in polys(shapely.constrained_delaunay_triangles(p)):
                a = np.array(t.exterior.coords)[:3]
                if cross2(a[1] - a[0], a[2] - a[0]) < 0: a = a[::-1]
                z = .03 * np.sin(a[:, 1] * 2.4 + k) + .02 * np.sin(a[:, 0] * 9)
                P = np.column_stack([a, z])
                g.add(P, [[0, 0, 1]] * 3, a, [[0, 1, 2]], "plaster", lin(c)); g.add(P - [0, 0, .003], [[0, 0, -1]] * 3, a, [[0, 2, 1]], "plaster", lin(c))
    return g


@seeded
def bench():
    """Iron legs that curl, and slats of brown wood."""
    g = Mesh()
    for s in (-.82, .82):
        for p in ([(.0, 0, .28), (.0, .12, .22), (.0, .25, .25), (.0, .4, .2), (.0, .43, 0), (.0, .4, -.2), (0, .22, -.22), (0, .1, -.27), (0, 0, -.36)], [(0, .42, -.18), (0, .6, -.25), (0, .85, -.33)], [(0, .42, .2), (0, .55, .26), (0, .63, .2), (0, .65, 0), (0, .62, -.24)]):
            g.tube([(s, y, z) for _, y, z in smooth_(p)], .02, "paint", 6, IRON)
    for i in range(6):
        z = .2 - i * .078
        g.box(-.88, .43, z - .032, .88, .46, z + .032, "wood", (.8, .8, .8), bevel=.006)
    for i in range(4):
        y = .54 + i * .09
        z = -.225 - (y - .5) * .28
        g.put(Mesh().box(-.88, -.036, -.014, .88, .036, .014, "wood", (.8, .8, .8), bevel=.006), move(0, y, z + .02) @ turn(-15, "x"))
    return g


def smooth_(p, k=4):
    P = np.array(p, float); out = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for t in np.linspace(0, 1, k, endpoint=False): out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [P[-1]]


@seeded
def bin_():
    g = Mesh()
    b = BLACK
    g.box(-.33, 0, -.33, .33, .09, .33, "paint", b, bevel=.02)
    g.box(-.27, .09, -.27, .27, .8, .27, "paint", b, bevel=.02)
    for k in range(4):
        q = Mesh()
        for x in np.linspace(-.22, .22, 9) if Now.detail == 2 else (): q.box(x - .009, .16, .27, x + .009, .72, .282, "paint", b, skip="k")
        q.box(-.25, .72, .27, .25, .76, .29, "paint", b, skip="k"); q.box(-.25, .12, .27, .25, .16, .29, "paint", b, skip="k")
        g.put(q, turn(90 * k))
    g.box(-.33, .8, -.33, .33, .88, .33, "paint", b, bevel=.02)
    g.box(-.24, .88, -.24, .24, 1.12, .24, "paint", b, bevel=.05); g.box(-.17, .92, .235, .17, 1.06, .243, "paint", lin("#050505"))
    return g


@seeded
def rack():
    g = Mesh()
    t = np.linspace(0, np.pi, 13)
    g.tube([(-.23, 0, 0)] + [(-.23 * np.cos(a), .66 + .23 * np.sin(a), 0) for a in t] + [(.23, 0, 0)], .028, "paint", 10, BLACK, caps=False)
    g.box(-.21, .5, -.006, .21, .66, .006, "paint", BLACK)
    for s in (-.23, .23): g.box(s - .07, 0, -.07, s + .07, .012, .07, "paint", BLACK)
    return g


@seeded
def post():
    """A rubber post with two white stripes."""
    g = Mesh()
    g.lathe([(.1, 0), (.1, .03), (.05, .04), (.048, .68)], "paint", 12, BLACK)
    g.lathe([(.049, .68), (.049, .78)], "paint", 12, lin("#d9d9d4")); g.lathe([(.048, .78), (.048, .88)], "paint", 12, BLACK); g.lathe([(.049, .88), (.049, .98)], "paint", 12, lin("#d9d9d4")); g.lathe([(.048, .98), (.046, 1.05), (0, 1.06)], "paint", 12, BLACK)
    return g


@seeded
def hydrant():
    g = Mesh()
    c = lin("#b3382b")
    g.lathe([(.16, 0), (.16, .04), (.11, .05), (.11, .5), (.14, .52), (.14, .56), (.11, .62), (.06, .7), (.035, .72), (.035, .77), (0, .77)], "paint", 14, c)
    for s, r in ((-1, .045), (1, .045)): g.put(Mesh().lathe([(r, 0), (r, .1), (r * 1.3, .1), (r * 1.3, .14), (0, .14)], "paint", 10, lin("#c9a13f")), move(s * .1, .38, 0) @ turn(-90 * s, "z"))
    g.put(Mesh().lathe([(.065, 0), (.065, .1), (.08, .1), (.08, .15), (0, .15)], "paint", 12, lin("#c9a13f")), move(0, .36, .1) @ turn(90, "x"))
    return g


@seeded
def planter(seed):
    """A black tub full of flowers."""
    r = rng("tub", seed)
    g = Mesh()
    g.lathe([(.42, 0), (.5, .62), (.54, .63), (.54, .7), (.48, .7), (.47, .62), (0, .62)], "paint", 24, lin("#26282a"))
    k_ = 1 if not Now.game else (1., .34, .06)[2 - Now.detail]
    b_ = k_ ** -.5
    q = leafy(int(1500 * k_), lambda v: np.where(v[:, 1] > 0, .5, .36) * np.where(v[:, 1] < -.3, .5, 1), r, .07 * b_)
    g.put(q, move(0, .8, 0) @ size(1, .8, 1))
    g.ball((0, .78, 0), .4, "leaf", 10, lin("#1c2712"), squash=(1, .8, 1))
    for k in range(int(230 * k_)):
        a, d = r.uniform(0, 2 * np.pi), .5 * r.random() ** .5
        g.put(flower(5 if k % 5 < 3 else (4, 0, 2, 6)[k % 4]), move(d * np.cos(a), .82 + .45 * (1 - (d / .56) ** 2) + r.uniform(0, .1), d * np.sin(a)) @ turn(-np.degrees(a)) @ turn(-d / .5 * 62 + r.uniform(-18, 18), "z") @ size(1.4 * b_))
    return g


@seeded
def sign(kind):
    g = Mesh()
    g.lathe([(.027, 0), (.027, 3.0), (0, 3.0)], "paint", 8, GALV)
    if kind == "walk":
        g.box(-.3, 2.2, .03, .3, 2.95, .036, "paint", lin("#e8e8e2")); g.box(-.3, 2.2, .024, .3, 2.95, .03, "paint", GALV)
        w = Mesh()
        w.ball((.02, .62, .002), .055, "paint", 12, INK, squash=(1, 1, .02))
        for p in ([(-.02, .53), (.0, .33)], [(.0, .34), (.1, .2), (.14, .06)], [(.0, .34), (-.06, .2), (-.16, .08)], [(-.02, .5), (-.14, .38), (-.17, .3)], [(.0, .5), (.1, .4), (.18, .4)]):
            for (x0, y0), (x1, y1) in zip(p, p[1:]):
                d = np.array([x1 - x0, y1 - y0]); n = np.array([-d[1], d[0]]) / np.hypot(*d) * .03
                w.quad((x0 + n[0], y0 + n[1], .002), (x0 - n[0], y0 - n[1], .002), (x1 - n[0], y1 - n[1], .002), (x1 + n[0], y1 + n[1], .002), "paint", INK) if cross2(-2 * n, d) > 0 else w.quad((x1 + n[0], y1 + n[1], .002), (x1 - n[0], y1 - n[1], .002), (x0 - n[0], y0 - n[1], .002), (x0 + n[0], y0 + n[1], .002), "paint", INK)
        g.put(w, move(0, 2.24, .038))
    else:
        w = len(kind) * .115 + .16
        g.box(-w / 2, 2.55, .03, w / 2, 2.8, .036, "paint", lin("#1f5a48")); g.box(-w / 2, 2.55, .024, w / 2, 2.8, .03, "paint", GALV)
        g.put(text(kind, .13, "paint", lin("#e8e8e2"), 0, SANS), move(0, 2.61, .038))
    return g
