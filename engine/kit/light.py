"""Light worked out beforehand, with rays: how much comes to each corner of everything from the sky, and from the sunlight on what's round it."""
import multiprocessing
import os
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh

from . import daylight, stuff
from .mesh import MATS

SMALL = (512, 256)
CORES = int(os.environ.get("LAB_CORES", 4))
_me = None


def _part(job): return getattr(_me, job[0])(*job[1])


def spread_out(do, jobs):
    """Each job in a copy of this process, as many at once as there are cores. If one is killed, as when there's no memory left, this stops with an error: a Pool would wait for it for ever."""
    with ProcessPoolExecutor(CORES, multiprocessing.get_context("fork")) as p: return list(p.map(do, jobs))



def refine(P, N, UV, C, T, m, longest):
    """Cuts every edge that's too long in the middle, on both sides of it alike, so nothing comes apart. longest: metres, or one for each corner."""
    P, N, UV, C, T, m = (np.array(a) for a in (P, N, UV, C, T, m))
    for _ in range(9):
        L = np.broadcast_to(longest(P) if callable(longest) else longest, (len(P),))
        E = np.sort(np.stack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]], 1).reshape(-1, 2), 1)
        d = np.linalg.norm(P[E[:, 0]] - P[E[:, 1]], axis=1)
        cut = d > np.minimum(L[E[:, 0]], L[E[:, 1]]) * 1.0001
        if not cut.any(): break
        key = E[:, 0].astype(np.int64) * len(P) + E[:, 1]
        u, inv = np.unique(key[cut], return_inverse=True)
        a, b = u // len(P), u % len(P)
        mid = np.full(len(E), -1); mid[cut] = inv + len(P)
        q = N[a] + N[b]; q /= np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9)
        P, N, UV, C = np.concatenate([P, (P[a] + P[b]) / 2]), np.concatenate([N, q]), np.concatenate([UV, (UV[a] + UV[b]) / 2]), np.concatenate([C, (C[a] + C[b]) / 2])
        M = mid.reshape(-1, 3)
        k = (M >= 0)
        out, mo = [], []
        for code in range(8):
            s = np.flatnonzero((k * [1, 2, 4]).sum(1) == code)
            if not len(s): continue
            v0, v1, v2 = T[s].T; e0, e1, e2 = M[s].T
            tri = {0: [(v0, v1, v2)], 1: [(v0, e0, v2), (e0, v1, v2)], 2: [(v0, v1, e1), (v0, e1, v2)], 4: [(v0, v1, e2), (e2, v1, v2)],
                   3: [(e0, v1, e1), (v0, e0, e1), (v0, e1, v2)], 6: [(e1, v2, e2), (v0, v1, e1), (v0, e1, e2)], 5: [(v0, e0, e2), (e0, v1, v2), (e0, v2, e2)],
                   7: [(v0, e0, e2), (e0, v1, e1), (e2, e1, v2), (e0, e1, e2)]}[code]
            for t in tri: out.append(np.stack(t, 1)); mo.append(m[s])
        T, m = np.concatenate(out), np.concatenate(mo)
    return P, N, UV, C, T.astype(np.int32), m


def albedos(cache):
    """The mean colour of each thing."""
    return np.array([stuff.make(n, cache)["colour"].astype("f4").mean((0, 1)) for n in MATS])


class Rays:
    def __init__(self, P, T, colour, sky):
        self.P, self.T = P.astype("f4"), T.astype(np.int32)
        self.scene = rtcore_scene.EmbreeScene()
        self.mesh = TriangleMesh(self.scene, self.P, self.T)
        self.scene.run(np.array([[0, 1e6, 0]], "f4"), np.array([[0, 1, 0]], "f4"))          # one ray, so that the tree it looks things up in is made here, once, and not again by every copy
        self.colour = colour.astype("f4")                       # of each triangle
        n = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
        self.n = np.where(np.linalg.norm(n, axis=1, keepdims=True) > 1e-12, n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12), [[0, 1, 0]]).astype("f4")
        h, w = sky.shape[:2]
        self.sky = sky[:, :, :3].reshape(SMALL[1], h // SMALL[1], SMALL[0], w // SMALL[0], 3).mean((1, 3)).astype("f4")
        self.sun = daylight.sun_dir().astype("f4")
        self.power = (np.array(daylight.SUN_COLOUR) * daylight.SUN_LIGHT).astype("f4")
        self.bounce = np.zeros((len(T), 3), "f4")                  # light on each triangle from others, after the first round

    def look(self, d):
        w, h = SMALL
        i = np.clip(((np.arcsin(np.clip(d[:, 1], -1, 1)) / np.pi + .5) * h).astype(int), 0, h - 1)
        j = ((np.arctan2(d[:, 0], -d[:, 2]) / (2 * np.pi) + .25) % 1 * w).astype(int) % w
        c = self.sky[i, j]
        return np.where(d[:, 1:2] < 0, self.sky[h // 2 + 1, j] * .35, c)

    def free(self, o, d, far=1e9):
        """Does nothing stand in the way?"""
        return self.scene.run(o.astype("f4"), d.astype("f4")) < 0

    def sunny(self, o, n=1, r=None, wide=.00463):
        """How much of the sun shows, 0 to 1."""
        got = self.share("sunny", len(o), o, n, r)
        if got is not None: return got
        s = self.sun
        a = np.cross(s, [0, 1, 0]); a /= np.linalg.norm(a); b = np.cross(s, a)
        out = np.zeros(len(o), "f4")
        for k in range(n):
            q, t = np.sqrt((k + .5) / n) * wide * (n > 1), k * 2.39996
            if r is not None: t = t + r
            d = s + a * (q * np.cos(t))[..., None] + b * (q * np.sin(t))[..., None] if r is not None else np.broadcast_to(s + a * q * np.cos(t) + b * q * np.sin(t), o.shape)
            out += self.free(o, d)
        return out / n

    def share(self, what, n, *a, piece=12000):
        """The same sum by as many processes as there are cores: each has the scene already, as they begin as copies of this one."""
        global _me
        if n < piece * 1.5 or multiprocessing.parent_process(): return None
        piece = max(piece, n // (CORES * 6))
        _me = self
        cuts = list(range(0, n, piece)) + [n]
        r = spread_out(_part, [(what, [x[i:j] if isinstance(x, np.ndarray) and len(x) == n else x for x in a]) for i, j in zip(cuts, cuts[1:])])
        return tuple(np.concatenate(q) for q in zip(*r)) if isinstance(r[0], tuple) else np.concatenate(r)

    def gather(self, o, n, rays, seed=0):
        """Light that arrives at points o from the half above n. Also: how many of the rays ended at the back of something."""
        got = self.share("gather", len(o), o, np.array(n), rays, seed)
        if got is not None: return got
        g = np.random.default_rng(seed)
        E, bad = np.zeros((len(o), 3), "f4"), np.zeros(len(o), "f4")
        t = np.where(np.abs(n[:, :1]) > .9, [[0, 1, 0]], [[1, 0, 0]])
        a = np.cross(n, t); a /= np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-9); b = np.cross(n, a)
        turn = g.random(len(o))
        for k in range(rays):
            u, v = (k + .5) / rays, (turn + k * .61803399) % 1
            q = np.sqrt(u) * np.ones(len(o)); p = 2 * np.pi * v
            d = a * (q * np.cos(p))[:, None] + b * (q * np.sin(p))[:, None] + n * np.sqrt(1 - u)
            d = d.astype("f4")
            hit = self.scene.run(o.astype("f4"), d, output=True)
            i = hit["primID"]
            m = i < 0
            L = np.zeros((len(o), 3), "f4")
            L[m] = self.look(d[m])
            j = np.flatnonzero(~m)
            f = i[j]
            nn = self.n[f]
            back = np.einsum("ij,ij->i", nn, d[j]) > 0
            bad[j[back]] += 1
            j, f, nn = j[~back], f[~back], nn[~back]
            c = nn @ self.sun
            light = self.bounce[f].copy()
            lit = np.flatnonzero(c > 0)
            if len(lit):
                p_ = o[j[lit]] + d[j[lit]] * hit["tfar"][j[lit]][:, None] + nn[lit] * .01
                light[lit] += self.power * (c[lit] * self.free(p_, np.broadcast_to(self.sun, p_.shape)))[:, None]
            L[j] = self.colour[f] / np.pi * light
            E += L
        return E * np.pi / rays, bad / rays

    def settle(self, rounds=2, rays=24):
        """Light on every triangle, from the sky and then from each other."""
        c = self.P[self.T].mean(1) + self.n * .02
        for k in range(rounds):
            self.bounce, bad = self.gather(c, self.n, rays, k)
            self.bounce[bad > .5] = 0


def spread(E, bad, T, rounds=40):
    """Corners inside of something take the light of those next to them that aren't."""
    ok = bad < .3
    E = E.copy()
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]])
    for _ in range(rounds):
        if ok.all(): break
        s = ok[e[:, 0]] & ~ok[e[:, 1]]
        if not s.any(): break
        S, W = np.zeros_like(E), np.zeros(len(E))
        np.add.at(S, e[s, 1], E[e[s, 0]]); np.add.at(W, e[s, 1], 1)
        g = W > 0
        E[g] = S[g] / W[g][:, None]; ok[g] = True
    return E
