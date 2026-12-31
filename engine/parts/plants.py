"""Trees and hedges. A tree grows branch by branch from its number; its leaves are real, two triangles each, nowhere see-through. Further off the same tree has fewer and
bigger leaves that cover as much."""
import json
import os

import numpy as np

from ..kit.mesh import Mesh, Now, lin, move, mul, rng, size, turn
from ..kit.pieces import *
from .things import leaves

# height, crown radius, where the crown begins, leaf size, colours, shape: what trees are like here is the place's to say
KINDS = {k: (t["high"], t["crown radius"], t["crown from"], t["leaf"], tuple(t["colours"]), t.get("shape", k), t.get("forks")) for k, t in json.load(open(os.path.join(os.path.dirname(__file__), "..", "sorts", "kinds.json")))["trees"].items()}


def limb(g, a, b, r0, r1, r, n, bend=.12):
    L = np.linalg.norm(b - a)
    k = 5 if L > .8 else 3
    t = np.linspace(0, 1, k)[:, None]
    side = r.normal(0, bend * L, 3)
    p = a + (b - a) * t + side * (np.sin(np.pi * t) * .5)
    g.tube(p, np.linspace(r0, r1, k), "bark", n, caps=False)


@seeded
def tree(kind, seed, detail=2, trunk=None, bare=False, aged=None, grown=1):
    # trunk: how thick at the foot (half of that), if somebody knows
    asked, detail = detail, min(detail, Now.detail)
    r = rng("tree", kind, seed)
    H, R, low, leaf, cols, shape, forks = KINDS[kind]
    g = Mesh()
    many = {2: 1., 1: .16, 0: .018}[detail] if not Now.game else {2: 1., 1: .3 if asked == 2 else .2, 0: .03 if asked == 2 else .018}[detail]
    tips = []
    c = np.array([0, H * (low + 1) / 2, 0]); half = np.array([R, H * (1 - low) / 2, R])
    if shape == "fir":
        limb(g, np.zeros(3), np.array([0, H, 0]), trunk or .24, .02, r, 10 if detail else 5, .01)
        y = H * low
        while y < H * .99:
            q = 1 - (y / H - low) / (1 - low)
            for a in np.arange(0, 2 * np.pi, 2 * np.pi / 6) + r.uniform(0, 1, 6) * .7:
                l = R * (q ** .8) * r.uniform(.8, 1.1) + .15
                d = np.array([np.cos(a), -.18 + .25 * (1 - q), np.sin(a)])
                b = np.array([0, y, 0])
                if detail == 2: limb(g, b, b + d * l * .9, .035 * q + .008, .005, r, 5, .06)
                m = max(2, int(l / .16))
                for k in range(m):
                    f = (k + .6) / m
                    side = np.array([-d[2], 0, d[0]])
                    for s in (-1, 1): tips.append((b + d * l * f + side * s * l * .28 * (1 - f * .7) * r.uniform(.2, 1) + [0, -.08 * f * l, 0], .22))
            y += .42 * (.55 + .6 * q)
    else:
        def grow(p, d, L, rad, depth):
            q = p + d * L
            e = (q - c) / half
            o = np.linalg.norm(e)
            if o > 1: q = c + e / o * half * r.uniform(.9, 1)
            if detail == 2 or depth < 3: limb(g, p, q, rad, rad * .62, r, max(4, 11 - depth * 2) if detail == 2 else 4)
            if depth >= 5 or L < .32:
                tips.append((q, .36)); tips.append(((p + q) / 2, .32)); return
            if depth >= 3: tips.append((q, .36)); tips.append(((p + q) / 2, .3))
            for k in range(3 if depth < 4 else 2):
                w = r.normal(0, 1, 3); w -= d * (w @ d); w /= np.linalg.norm(w)
                out = (q - c) / half
                n = d * r.uniform(.55, .9) + w * r.uniform(.55, .95) + out * .25 + [0, .12, 0]
                grow(q, n / np.linalg.norm(n), L * r.uniform(.68, .88), rad * .58, depth + 1)
        # a thick old one of the sort that does so forks low, into a few heavy limbs that lean out and up
        base = trunk or .028 * H; old = forks and (base > .2 if aged is None else aged); t = H * (forks if old else low)
        g.lathe([(base * 1.5, -.3), (base * 1.35, 0), (base * 1.05, .25), (base, .8)], "bark", 14 if detail == 2 else 6)
        lean = r.normal(0, (.12 if old else .06) * H * (forks if old else low), 2)
        top = np.array([lean[0], t, lean[1]])
        limb(g, np.array([0, .7, 0]), top, base, base * .85, r, 14 if detail == 2 else 6, .05)
        if old:
            m = 3 if r.random() < .5 else 2; s0 = r.uniform(0, 6.28)
            for k in range(m):
                a = s0 + 2 * np.pi * (k + r.uniform(-.15, .15)) / m; p = top; d = np.array([np.cos(a) * .6, 1, np.sin(a) * .6]); d /= np.linalg.norm(d); w = base * (.72 if m == 2 else .62)
                for j in range(2):                            # bent, as they grew towards the light
                    q = p + d * H * r.uniform(.13, .19); limb(g, p, q, w, w * .78, r, 12 if detail == 2 else 5, .16); w *= .76; p = q; d = d + r.normal(0, .22, 3) + [0, .1, 0]; d /= np.linalg.norm(d)
                    if j == 0: b = np.array([np.cos(a + r.uniform(-1, 1)), .45, np.sin(a + r.uniform(-1, 1))]); grow(p, b / np.linalg.norm(b), H * .15, w * .6, 2)
                for u in range(3): b = d + r.normal(0, .5, 3); grow(p, b / np.linalg.norm(b), H * (1 - low) * .22, w * .7, 1 if u else 2)
        n0 = 0 if old else 5 if shape == "broad" else 4
        for k in range(n0):
            a = 2 * np.pi * (k + r.uniform(-.2, .2)) / n0
            u = r.uniform(.55, 1.1) if shape != "narrow" else 1.8
            d = np.array([np.cos(a), u, np.sin(a)]); d /= np.linalg.norm(d)
            grow(top, d, H * (1 - low) * .27, base * .6, 1)
        if not old: grow(top, np.array([0, 1., 0]), H * (1 - low) * .3, base * .7, 1)
    if bare: return g                                          # as in winter
    T = np.array([t[0] for t in tips]); W = np.array([t[1] for t in tips])
    total = {"round": 26000, "broad": 52000, "narrow": 14000, "plum": 15000, "fir": 34000, "pine": 30000}["plum" if kind == "plum" else shape]
    if Now.game: many *= min(1, 30000 / total)
    n = int(total * many * grown ** 2 * (2.2 if shape == "fir" else 1))          # grown: how much bigger it will stand than it's made here. More leaves then, and none bigger than they are
    s = leaf / np.sqrt(many) * (1 if detail == 2 else .93) / grown
    i = r.integers(len(T), size=n)
    v = r.normal(size=(n, 3)); v /= np.linalg.norm(v, axis=1, keepdims=True)
    P = T[i] + v * (W[i] * r.random(n) ** .4)[:, None] * (1 if shape == "fir" else H / 11 + .25)
    out = (P - c) / half
    d = np.linalg.norm(out, axis=1)
    face = out / np.maximum(d, .01)[:, None] * .75 + [0, .45, 0] + v * .35
    # what's deep in the crown is seldom seen: fewer there
    keep = r.random(n) < np.clip(.25 + d, 0, 1)
    leaves(g, P[keep], face[keep], s * r.uniform(.7, 1.3, keep.sum()), r, cols, 1.6, shade=np.clip(.72 + .3 * d[keep], .7, 1.05))
    return g


@seeded
def hedge(L, h, w, seed, detail=2, cols=("#40592a", "#4c6731", "#5a763a", "#354c24")):
    """Clipped, but not lately."""
    detail = min(detail, Now.detail)
    if Now.game: detail -= 1
    r = rng("hedge", seed, L)
    g = Mesh()
    n = int((2 * L * h + L * w + 2 * w * h) * {2: 520, 1: 90, 0: 28, -1: 9}[detail])
    u = r.random((n, 3))
    P = (u - [.5, 0, .5]) * [L, h, w]
    k = r.choice(3, n, p=np.array([2 * L * h, L * w, 2 * w * h]) / (2 * L * h + L * w + 2 * w * h))
    f = np.zeros((n, 3))
    s = np.where(r.random(n) < .5, -1, 1)
    P[k == 0, 2] = s[k == 0] * w / 2; f[k == 0, 2] = s[k == 0]
    P[k == 1, 1] = h; f[k == 1, 1] = 1
    P[k == 2, 0] = s[k == 2] * L / 2; f[k == 2, 0] = s[k == 2]
    bump = .09 * np.sin(P[:, 0] * 2.1 + seed) + .06 * np.sin(P[:, 0] * 5.3 + P[:, 1] * 4) + r.normal(0, .05, n)
    P += f * bump[:, None]
    leaves(g, P, f + [0, .4, 0], .075 * {2: 1, 1: 2.2, 0: 3.8, -1: 6.5}[detail] * r.uniform(.7, 1.3, n), r, cols, 1.6)
    g.box(-L / 2 + .12, 0, -w / 2 + .12, L / 2 - .12, h - .14, w / 2 - .12, "leaf", lin("#1c2712"), skip="b")
    return g


@seeded
def bush(seed, detail=2, cols=("#4c6731", "#5a763a", "#6a8544", "#3f5829")):
    detail = min(detail, Now.detail)
    if Now.game: detail -= 1
    r = rng("bush", seed)
    g = Mesh()
    blobs = [(r.uniform(-.5, .5), r.uniform(.3, .7), r.uniform(-.5, .5), r.uniform(.4, .7)) for _ in range(6)]
    for x, y, z, q in blobs:
        n = int(1400 * q * {2: 1, 1: .16, 0: .05, -1: .018}[detail])
        v = r.normal(size=(n, 3)); v /= np.linalg.norm(v, axis=1, keepdims=True)
        leaves(g, np.array([x, y, z]) + v * q * r.uniform(.8, 1.05, (n, 1)), v + [0, .4, 0], .075 * {2: 1, 1: 2.4, 0: 4, -1: 6}[detail], r, cols, 1.6)
        g.ball((x, y, z), q * .72, "leaf", 8, lin("#1c2712"))
    return g
