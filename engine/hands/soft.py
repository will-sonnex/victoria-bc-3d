"""Soft light for the cartoon: `python -m engine.hands.soft CACHE PLACE` works out how much light comes to each corner of what draw.mjs made (toon.raw), and packs it all for the player (toon.bin):
a header in words, then 24 bytes a corner (place, which way it faces, colour, light) and the triangles."""
import json
import os
import sys

import numpy as np

CACHE = sys.argv[1] if len(sys.argv) > 1 else "."; os.environ.setdefault("LAB_CACHE", CACHE)
from ..beside import beside  # noqa: E402


def lit(folder, coarse=False, flat=False):
    if not flat: from ..kit import light          # only here: a quick look at the shapes needs no library for rays
    place = json.load(open(f"{folder}/place.json"))
    # coarse: only levels 2 and up get light, for a recipe (cook.js): the finer ones borrow it from there
    b = open(f"{CACHE}/toon.raw", "rb").read(); h = int(np.frombuffer(b[:4], "<u4")[0]); d = json.loads(b[4:4 + h]); n, m = d["corners"], d["indices"]
    P, N, C = np.frombuffer(b, "<f4", n * 9, 4 + h).reshape(3, n, 3).astype(float); I = np.frombuffer(b, "<u4", m, 4 + h + n * 36).astype(np.int64); T = I.reshape(-1, 3)
    # small things, but not trees, may be moved one day, so they darken nothing but themselves: the sun's shadow is theirs, and drawn
    # every level is lit by the same town, the one from across the street: so nothing gets lighter or darker as you come nearer
    leafy = lambda c: any(t["is"] == "tree" for t in c.get("things", ())) or c["id"].startswith(("plant", "trees", "hedges")); fixed = [c for c in d["chunks"] if "things" not in c or leafy(c)]
    take = lambda cs: np.concatenate([I[a:a + b] for a, b, *_ in (c["levels"][1] for c in cs)]).reshape(-1, 3)
    l = place["cartoon light"]; sun = np.array(l["sun"]); sun = sun / np.linalg.norm(sun)
    # an even sky, warm low down and a clear blue above
    el = (np.arange(256) + .5) / 256 * np.pi - np.pi / 2; t = np.clip(np.sin(np.maximum(el, 0)), 0, 1)[:, None] ** .6
    sky = np.broadcast_to((np.array(l["sky low"]) * (1 - t) + np.array(l["sky high"]) * t)[:, None], (256, 512, 3)).astype("f4")
    power = np.array(l["bounce"], "f4")
    # what stands next door keeps light out too
    nP, nT, nC, leaves = beside(folder, d["name"], d["corner"]) if not flat else [np.zeros((0, 3))] * 4; nT = nT.astype(int) + n
    def rays(solid, more): solid = np.concatenate([solid, more]); R = light.Rays(np.concatenate([P, nP]), solid, np.clip(np.concatenate([C, nC])[solid].mean(1), 0, .85), sky); R.sun = sun.astype("f4"); R.power = power; R.settle(2, 8); return R
    want = np.ones(n, bool)
    if coarse:
        want[:] = False
        for c in d["chunks"]:
            for _, _, v, q in c["levels"][2:]: want[v:v + q] = True
    W = np.flatnonzero(want)
    step = np.full(n, .015); [step.__setitem__(slice(v, v + q), .17) for c in d["chunks"] for _, _, v, q in c["levels"][max(2, c["first"]):]]
    if flat: E = np.where(N[:, 1:2] > .5, .34, .24) * np.ones((1, 3))          # none worked out, for a quick look at the shapes
    else:
        R = rays(take(fixed), nT); green = [c for c in fixed if leafy(c)]
        # but it's a little bigger than what's drawn from far off, whose corners would lie inside it: they look out from further in front, here and for shadows
        f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); g = np.zeros_like(P); [np.add.at(g, T[:, k], f) for k in range(3)]; g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
        c, q = np.zeros_like(P), np.maximum(np.bincount(T.ravel(), minlength=len(P)), 1); [np.add.at(c, T[:, k], P[T].mean(1)) for k in range(3)]
        o = P + (c / q[:, None] - P) * np.where(q <= 2, .35, .1)[:, None] + g * step[:, None]
        G = np.where(np.einsum("ij,ij->i", g, N)[:, None] < .2, g, N); E, bad = np.full((n, 3), .6, "f4"), np.zeros(n, "f4"); E[W], bad[W] = R.gather(o[W], G[W], 64, 3)
        # still inside something, such as a wall that's drawn without its bay from far off: once more from further out
        for more in (.45, 1.1):
            i = np.flatnonzero(bad >= .3)
            if not len(i): break
            e, w = R.gather(o[i] + g[i] * more, G[i], 64, 3); k = w < .3; E[i[k]], bad[i[k]] = e[k], w[k]
        # a crown is a heap of lumps, and light comes through it: leaves are darkened by houses and the ground, not by leaves
        if green and len(green) < len(fixed):
            w = np.zeros(n, bool); [w.__setitem__(slice(v, v + q), True) for c in green for _, _, v, q in c["levels"]]; w &= want; E[w], bad[w] = rays(take([c for c in fixed if not leafy(c)]), nT[~leaves]).gather(o[w], G[w], 48, 3); E[w] *= .82
        E = np.maximum(light.spread(E, bad, T if not coarse else T[want[T].all(1)]) / np.pi, np.array(l["sky high"]) * l.get("least", .12))             # nothing in a cartoon is black
    byte = lambda a: np.round(np.sqrt(np.clip(a, 0, 1)) * 255).astype("u1")
    v = np.zeros(n, np.dtype([("p", "<f4", 3), ("n", "i1", 4), ("c", "u1", 4), ("l", "u1", 4)])); v["p"] = P; v["n"][:, :3] = np.round(N * 127); v["n"][:, 3] = np.where(step > .1, 110, 38); v["c"][:, :3] = byte(C); v["l"][:, :3] = byte(E / 2)
    d["sun"] = sun.tolist(); head = json.dumps(d, separators=(",", ":")).encode(); head += b" " * (-len(head) % 4)
    with open(f"{CACHE}/toon.bin", "wb") as w: w.write(np.array([len(head)], "<u4").tobytes() + head + v.tobytes() + I.astype("<u4").tobytes())
    print("lit", n, "corners; on average", E.mean(0).round(2))


if __name__ == "__main__": lit(sys.argv[2], "coarse" in sys.argv[3:], "flat" in sys.argv[3:])
