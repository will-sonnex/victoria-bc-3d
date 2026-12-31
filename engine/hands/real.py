"""The realistic hand: draws a building from its description with everything that `pieces.py` has. What there is, how many and where, is the description's; what's here is only
how it's drawn: profiles, how fine, which picture a material is."""
import json
import zlib

import numpy as np

from ..kit.letters import SERIF, text
from ..kit.mesh import Mesh, Now, ears, frame, lin, move, rng, turn
from ..kit import pieces as q
from ..kit.pieces import console, grid_window, ledge, moulding, pane, panel, rail_glass, rough_wall, sash, seeded, wall_lamp

ONE = (1, 1, 1)


def load(path):
    with open(path) as f: return json.load(f)


def ring(P, d):
    """An outline moved out by d."""
    p, out = np.array(P, float), []
    for i in range(len(p)):
        a, b = p[i] - p[i - 1], p[(i + 1) % len(p)] - p[i]; a, b = a / np.hypot(*a), b / np.hypot(*b); m, n = np.array([-a[1], a[0]]), np.array([-b[1], b[0]]); q = m + n; out.append(p[i] + d * q / (q @ m))
    return np.array(out)


def seed(w):
    """Which panes are dark and so on: chance, but the same for a wall each time."""
    return w["seed"] if "seed" in w else zlib.crc32(w["id"].encode()) % 97


class Building:
    def __init__(self, d):
        self.d, self.parts = d, {p["id"]: p for p in d["parts"]}
        self.colour = {k: lin(m["colour"]) for k, m in d["materials"].items()}

    # ---- materials: which picture, and what to multiply it with
    def of(self, name):
        m = self.d["materials"][name]; kind, finish = m["is"], m.get("finish", "")
        if kind == "sandstone":
            if finish.startswith("sawn"): return "ashlar", ONE
            if finish.startswith("rough"): return "rock", np.array(lin(m["colour"])) / np.array(lin("#aaa395")) if m.get("years", 99) < 50 else np.array([1.0, .97, .93])
            return "stone", np.array(lin(m["colour"])) / np.array(lin("#aaa395")) if m.get("years", 99) < 50 else ONE
        if kind == "limestone": return "lime", ONE
        if kind == "concrete": return "concrete", tuple(np.array(lin(m["colour"])) / np.array(lin("#a8a396")))
        if kind == "gravel": return "concrete", tuple(np.array(lin(m["colour"])) / np.array(lin("#a8a396")))
        if kind == "brick": return "crimson" if finish == "painted" else "brown", ONE
        if kind == "slate": return "slate", tuple(np.array(lin(m["colour"])) / np.array(lin("#6d6470"))) if m.get("colour") else ONE
        if kind in ("plaster", "painted stone", "painted metal", "cloth", "clay"): return "plaster", lin(m["colour"])
        if kind == "metal sheet": return "plaster", lin(m["colour"])
        return "paint", lin(m["colour"])

    # ---- one wall of the kind with storeys, a base and a crown
    def storeyed(self, p, w, L):
        g, up = Mesh(), w.get("taller", 0)
        top, wall, trim = p["top"] + up, self.of(p["wall"])[0], self.of(p["trim"])[0]
        cr, gap = p["crown"], p["pair"]["gap"]
        rows = [(s, s["sill"], s["head"] + up * s.get("grows", 0)) for s in p["storeys"]]
        lights = []                                           # (id, left, sill, right, head, how it opens, how deep)
        for b in w.get("bays", ()):
            for s, y0, y1 in rows:
                o = self.d["openings"][s["opening"]]
                for k, a in enumerate(self.lights(b, o["wide"], gap)):
                    for j, t in enumerate(o["parts"]):
                        lo = y0 + (y1 - y0) * t["from"] + (t.get("less", 0) if j else 0); hi = y0 + (y1 - y0) * t["to"] - (t.get("less", 0) if j < len(o["parts"]) - 1 else 0)
                        pull = self.d.get("blinds", {}).get(f'{b["id"]}/{s["id"]}/{k + 1}', 0); edge = y1 - (y1 - y0) * pull; hi = hi if t["to"] < 1 else y1
                        lights.append((f'{b["id"]}/{s["id"]}/{k + 1}', a, lo, a + o["wide"], hi, .5 if t["opens"] == "sash" else 0, o, min(max((hi - edge) / (hi - lo), 0), 1)))
        f = cr["frieze"]
        base = p["base"]
        g.wall(0, base["to"] + .2, L, top + f["from"], [(a, b, c, d, o["deep"]) for _, a, b, c, d, _, o, _ in lights], wall, reveal=trim)
        g.wall(0, top + f["from"], L, top + f["to"], [], trim, z=f["out"])
        for i, (_, a, b, c, d, s, o, k) in enumerate(lights): g.put(sash(round(c - a, 3), round(d - b, 3), i * 7 % 11, self.colour[o["frame"]], split=s, down=round(k, 2)), move(a, b, -.2))
        sl = p["sills"]
        for b in w.get("bays", ()):
            for s, y0, y1 in rows:
                wide = self.d["openings"][s["opening"]]["wide"]; x = self.lights(b, wide, gap)
                g.box(x[0] - sl["past"], y0 - sl["high"], 0, x[-1] + wide + sl["past"], y0, sl["out"], trim, bevel=.015, skip="k")
        for c in p["courses"]: moulding(g, ledge(c["at"], c["high"], c["out"]), 0, L, ret=False)
        self.base(g, base, p["below"], w, L)
        for r in w.get("piers", ()): self.pier(g, p["pier"], r["at"] if "at" in r else L - r["from right"], r["wide"], top, seed(w), wall, trim)
        for b in w.get("bays", ()): self.ornament(g, p, b, trim)
        return g

    def lights(self, b, wide, gap):
        n = b["lights"]; t = n * wide + (n - 1) * gap
        return [b["at"] - t / 2 + i * (wide + gap) for i in range(n)]

    def base(self, g, base, below, w, L):
        foot, G = base["foot"], w.get("ground", ())
        O = [self.d["openings"][o["is"]] for o in G]
        H = [(o["at"] - o["wide"] / 2, k["sill"], o["at"] + o["wide"] / 2, k["head"], k["deep"]) for o, k in zip(G, O)]
        cut, out = foot["to"], foot["out"]
        pale, old = self.of(foot["of"])[1], self.of(base["of"])[1]
        tint = lambda X, Y: np.where((np.asarray(Y) < cut)[..., None], pale, old)
        st = .03 if q.FINE >= 1 else .11
        hi = [(a, max(b, cut), c, d, e) for a, b, c, d, e in H if d > cut]
        rough_wall(g, 0, cut, L, base["to"], hi, st, tint)
        rough_wall(g, -out, below, L + out, cut, [(a, b, c, min(d, cut), e) for a, b, c, d, e in H], st, tint, z=out)
        cap = foot["cap"]; y0, y1, o = cap["from"], cap["to"], cap["out"]
        prof = [(0, y0), (o - .02, y0), (o, y0 + .04), (o - .02, y0 + .09), (0, y1)]
        if not hi: moulding(g, prof, -out, L + out, "stone", pale * .97, ret=False)
        else: [moulding(g, prof, a, b, "stone", pale * .97) for a, b in gaps(0, L, hi)]
        for o, k, (a, b, c, d, _) in zip(G, O, H):
            if "lintel" in k:
                wide = c - a; n = 2 if o["wide"] > k["two when wider than"] else 1; ww = (wide - k["post"] * (n - 1)) / n
                for i in range(n): g.put(grid_window(round(ww, 3), round(d - b, 3), 1, 1, i + int(o["at"] * 3), self.colour[k["frame"]], k["bar"], tone=tuple(self.colour[k["glass"]])), move(a + i * (ww + k["post"]), b, -.12))
                if n > 1: g.box(a + ww, b, -.2, a + ww + k["post"], d, .05, "stone", pale)
                l = k["lintel"]; g.box(a - l["past"], d, .1, c + l["past"], d + l["high"], l["out"], "stone", pale, bevel=.02, skip="k")
            else: self.shop(g, k, a, b, c, d, seed(w) + int(o["at"]))
        for o, n in zip(G, G[1:]): g.put(wall_lamp(), move((o["at"] + o["wide"] / 2 + n["at"] - n["wide"] / 2) / 2, base["lamps"]["at"], .22))

    def shop(self, g, k, a, b, c, d, seed):
        w, h, z, frame_, tone = c - a, d - b, -.36, self.colour[k["frame"]], tuple(self.colour[k["glass"]])
        if "pane" in k:
            g.put(grid_window(round(w, 3), round(h, 3), max(2, round(w / k["pane"])), len(k["rows"]), seed, frame_, .07, tone=tone, rows=tuple(k["rows"])), move(a, b, z)); return
        side, light, n = k["beside"]["wide"], k["over"]["high"], k["beside"]["panes"]
        g.put(grid_window(round(w, 3), light, k["over"]["panes"] if w > 2.5 else k["over"]["panes when narrow"], 1, seed, frame_, .08), move(a, d - light, z))
        g.put(grid_window(side, round(h - light, 3), 1, n, seed, frame_, .06), move(a, b, z)); g.put(grid_window(side, round(h - light, 3), 1, n, seed + 1, frame_, .06), move(c - side, b, z))
        dw = (w - 2 * side) / k["leaves"]
        for i in range(k["leaves"]):
            g.put(grid_window(round(dw, 3), round(h - light, 3), 1, 1, seed + i, frame_, k["rim"], tone=tone), move(a + side + i * dw, b, z + .02))
            x = a + side + dw + (-.08 if i == 0 else .08)
            g.tube([(x, b + .85, z + .1), (x, b + .85, z + .16), (x, b + 1.25, z + .16), (x, b + 1.25, z + .1)], .014, "paint", 6, self.colour[k["handles"]])
        s = k["step"]; g.box(a - .1, b - s["high"], -.45, c + .1, b, s["out"], self.of(s["of"])[0], bevel=.01)

    def pier(self, g, p, x, w, top, seed, wall, trim):
        a, b, f, out = x - w / 2, x + w / 2, p["foot"], p["out"]
        g.box(a, f["from"], 0, b, f["to"], f["out"], trim, bevel=.02, skip="k")
        n = p["banded"]
        g.box(a, n["from"], 0, b, n["to"], out, wall, bevel=.015, skip="k")
        for i in range(n["bands"]):
            for u, v in ((a + n["edge"], x - n["slit"] / 2), (x + n["slit"] / 2, b - n["edge"])): g.put(panel(round(v - u, 3), n["high"], i + seed), move(u, n["first"] + i * n["every"], out))
        e = p["weave"]
        for i in range(max(3, int(w / e["every"])) if Now.detail == 2 else 0):
            m = max(3, int(w / e["every"])); u = a + .05 + (w - .1) * (i + .5) / m
            for t in (45, -45): g.put(Mesh().box(-e["arm"] / 2, -e["thick"] / 2, 0, e["arm"] / 2, e["thick"] / 2, e["out"], "stone", bevel=.008, skip="k"), move(u, e["at"], out + (.012 if t > 0 else 0)) @ turn(t, "z"))
        for c in p["caps"]: moulding(g, ledge(c["at"], c["high"], c["out"]), a - .04, b + .04)
        s = p["fluted"]
        for y0, y1 in s["spans"]:
            y1 = top + float(y1[3:].replace(" ", "")) if isinstance(y1, str) else y1
            g.box(a, y0, 0, b, y1, out, wall, bevel=.015, skip="k")
            k = s["flutes"] if w > s["narrow"] else s["flutes when narrow"]
            for i in range(k):
                u = a + .08 + (w - .16) * i / k
                g.box(u + .02, y0 + .12, out, u + (w - .16) / k - .02, y1 - .3, out + .05, trim, bevel=.02, skip="k")
            m = k * s["beads each"]
            for i in range(m if Now.detail == 2 else 0): g.ball((a + .1 + (w - .2) * (i + .5) / m, y1 - .12, out + .03), s["bead"], trim, 6)

    def ornament(self, g, p, b, trim):
        x, n, a, h = b["at"], b["lights"], p["panel"], p["hood"]
        if b.get("hood"):
            c = h["consoles"]
            for s in (-1, 1): g.put(console(c["wide"], c["high"], c["out"]), move(x + s * c["apart"] / 2, c["at"], 0))
            moulding(g, ledge(h["at"], h["high"], h["out"]), x - h["half"], x + h["half"])
            k = h["blocking"]; g.box(x - k["half"], h["at"] + .22, 0, x + k["half"], k["to"], k["out"], trim, bevel=.02, skip="k")
        for r in b.get("panels", ()):
            y = a["rows"][r]
            if n == 2:
                u, v = a["double"]; e = a["apart"]
                g.put(panel(u, a["high"], int(x)), move(x - e / 2 - u, y, a["out"])); g.put(panel(v, a["high"], int(x) + 1), move(x + e / 2, y, a["out"]))
                g.ball((x, y + .1, a["out"] - .01), a["button"], trim, 10, squash=(1, 1, .6))
            else: g.put(panel(a["single"], a["high"], int(x)), move(x - a["single"] / 2, y, a["out"]))

    # ---- what goes round the corners
    def crown(self, g, c, path, top, balls):
        P, t = [(x, 0, z) for x, z in path], self.of(c["frieze"]["of"])[0]
        s, o = c["string"], c["string"]["out"]
        g.sweep([(0, top + s["from"]), (o * .6, top + s["from"] + .04), (o, top + s["from"] + .14), (o * .6, top + s["to"] - .02), (c["frieze"]["out"], top + s["to"])], P, t, caps=False, cut=2.5)
        k = c["cornice"]; y, e, o = top + k["from"], top + k["to"], k["out"]
        g.sweep([(.03, y), (.12, y + .05), (.16, y + .15), (.16, y + .35), (o - .18, y + .37), (o - .18, y + .51), (o - .12, y + .55), (o - .06, y + .69), (o, y + .75), (o, y + .83), (.3, e - .02), (0, e)], P, t, caps=False, smooth=30, cut=2.5)
        b, r, h = c["brackets"], c["half rounds"], c["parapet"]
        for p0, p1 in zip(path, path[1:]):
            M, L = frame(p0, p1), float(np.hypot(p1[0] - p0[0], p1[1] - p0[1]))
            n = max(1, round(L / b["every"]))
            for i in range(n):
                m = Mesh().box(-b["wide"] / 2, top + b["from"], .1, b["wide"] / 2, top + b["to"], b["out"], t, bevel=.03, skip="kt")
                if Now.detail == 2: m.box(-b["cap"]["wide"] / 2, top + b["to"] - b["cap"]["high"], .1, b["cap"]["wide"] / 2, top + b["to"], b["cap"]["out"], t, skip="kt")
                g.put(m, M @ move(L * (i + .5) / n))
            n = max(1, round(L / r["every"])) if Now.detail else 0
            for i in range(n): g.put(half_round(r["radius"], r["petals"]), M @ move(L * (i + .5) / n, top + r["at"], .04))
            g.quad(*[tuple((M @ [x, y_, .0, 1])[:3]) for x, y_ in ((0, top + h["from"]), (L, top + h["from"]), (L, top + h["to"] - .15), (0, top + h["to"] - .15))], t)
        e = top + h["to"]; g.sweep([(0, e - .15), (.05, e - .13), (.05, e - .02), (0, e), (-.35, e)], P, t, caps=False, cut=2.5)
        a = c["ball"]; u, v = a["on"]["wide"] / 2, a["cap"]["wide"] / 2; y0, y1 = a["on"]["high"], a["on"]["high"] + a["cap"]["high"]
        for x, z in balls:
            m = Mesh().box(-u, 0, -u, u, y0, u, t, bevel=.02).box(-v, y0, -v, v, y1, v, t, bevel=.03)
            m.lathe([(.3, y1), (.26, y1 + .08), (.14, y1 + .16), (.14, y1 + .24)], t, 12); m.ball((0, a["high"] - a["radius"], 0), a["radius"], t, 16)
            g.put(m, move(x, top + h["from"], z))

    def glass_floor(self, g, f):
        pts, y, h, out, edge, frame_ = f["outline"], f["at"], f["high"], f["out"], f["edge"], self.colour[f["frame"]]
        for a, b in zip(pts, pts[1:] + pts[:1]):
            L = float(np.hypot(b[0] - a[0], b[1] - a[1])); n = max(1, round(L / f["pane"])); m = Mesh()
            for i in range(n): m.put(grid_window(round(L / n, 3), h, 1, 1, i, frame_, .08), move(L * i / n, 0, 0))
            g.put(m, frame(a, b, y))
        t, c = self.of(f["of"]); c = np.array(c)
        g.poly(pts, y + h, t, tuple(c * .6), down=True)
        P = [(x, 0, z) for x, z in pts]
        g.sweep([(0, y + h), (out, y + h), (out, y + h + .08), (out + .1, y + h + .14), (out + .1, y + h + .34), (0, y + h + edge)], P + [P[0]], t, tuple(c), caps=False)
        g.poly(pts, y + h + edge, t, tuple(c * .8))

    # ---- a wall that's the same bay again and again
    def even(self, p, w, L):
        g, n = Mesh(), max(1, round(L / p["bay"]["about"])); u = L / n
        W = []
        for i in range(n):
            x = u * (i + .5)
            for h in p["bay"]["holds"]:
                k = self.d["openings"][h["is"]]; y0, y1 = h.get("sill", k.get("sill")), h.get("head", k.get("head"))
                rows = tuple(k["rows"]) if len(k["rows"]) == 2 else None
                if "half" in h: W.append((x - u * h["half"], y0, x + u * h["half"], y1, k, rows))
                else:
                    for s in (-1, 1): a, b = sorted((x + s * u * h["sides"][0], x + s * u * h["sides"][1])); W.append((a, y0, b, y1, k, rows))
        g.wall(0, p["below"], L, p["top"], [(a, b, c, d, k["deep"]) for a, b, c, d, k, _ in W], self.of(p["wall"])[0])
        for i, (a, b, c, d, k, rows) in enumerate(W): g.put(grid_window(round(c - a, 3), round(d - b, 3), k["across"], len(k["rows"]), i + seed(w), self.colour[k["frame"]], .06, rows=rows), move(a, b, -.24))
        for c in p["courses"]: moulding(g, ledge(c["at"], c["high"], c["out"]), 0, L, self.of(p["wall"])[0], ret=False)
        f = p["foot"]; t, c = self.of(f["of"]); moulding(g, [(0, 0), (f["out"], 0), (f["out"], f["high"] - .05), (0, f["high"])], 0, L, t, c, ret=False)
        return g

    def balconied(self, p, w, L):
        g, wall, k, b = Mesh(), self.of(p["wall"])[0], p["balcony"], w["balconies"]
        g.put(Mesh().wall(0, p["below"], L, p["top"], [], wall, z=-w.get("back", 0)))
        steel, d, out = self.colour[k["of"]], k["door"], b["out"]
        for y in b["at"]:
            g.box(.1, y - k["floor"], 0, L - .05, y, out, "paint", steel, bevel=.01)
            rail_glass(g, .15, L - .1, y, k["rail"], out - .05)
            g.put(grid_window(round(L - d["less"], 3), d["high"], d["across"], len(d["rows"]), int(y) + b["seed"], steel, .07, blinds=.4, rows=tuple(d["rows"])), move(d["less"] / 2, y + .02, .06))
        for x in (.18, L - .15): g.box(x - k["post"] / 2, 3, out - .2, x + k["post"] / 2, b["at"][-1] + 3, out - .06, "paint", steel)
        if "gate" in w:
            t = w["gate"]; g.put(grid_window(round(L - t["wide less"], 3), round(t["head"] - .1, 3), t["across"], t["rows"], 3, self.colour[t["of"]], .07), move(t["wide less"] / 2, .1, -w["back"] + .2))
        return g

    # ---- a wall of patterns: stretches with their own openings, blocks and ledges, as many times as they say. What's on the wall itself is put there just the same
    def patterned(self, p, w, L):
        g, holes, late, (wall, tint) = Mesh(), [], [], self.of(p["wall"])
        top = min(y for _, y in w["slants"]) if "slants" in w else p["top"]; first = p["foot of stone"]["to"] if "foot of stone" in p else p["below"]
        def put(q, x0, x1, name, out, cuts):
            at = lambda v: x0 + (v if not isinstance(v, str) else x1 - x0 + float(v[5:].replace(" ", "") or 0))
            for o in q.get("openings", ()):
                k = self.d["openings"][o["is"]]; n = zlib.crc32((name + o["id"]).encode()) % 97
                if "radius" in o: x, y, R = at(o["middle"][0]), o["middle"][1], o["radius"]; cuts.append((x - R, y - R, x + R, y + R, .02)); late.append(lambda a=(x, y, out, R, k, n): self.round(g, *a)); continue
                a, b, c, d = at(o["from"][0]), o["from"][1], at(o["to"][0]), o["to"][1]; cuts.append((a, b, c, d, k["deep"]))
                late.append(lambda a=a, b=b, c=c, d=d, k=k, n=n: self.pane(g, k, a, b, c, d, out, n))
            for b in q.get("blocks", ()): late.append(lambda b=b: self.block(g, b, at(b["from"][0]), at(b["to"][0]), out))
            for r in q.get("rails", ()): late.append(lambda r=r: self.rail(g, r, at(r["from"]), at(r["to"]), out))
            for s in q.get("signs", ()): late.append(lambda s=s: self.sign(g, s, at, out))
            for b in q.get("banners", ()): late.append(lambda b=b: self.banner(g, b, at(b["at"][0]), out))
        put(w, 0, L, "", 0, holes); rows, x = [], 0
        for j, r in enumerate(w.get("rows", ())):
            q, a, b, n = p["patterns"][r["of"]], *(v if not isinstance(v, str) else L + float(v[5:].replace(" ", "") or 0) for v in (r["from"], r["to"])), r.get("times", 1); u = (b - a) / n
            if "out" in q:
                cuts, z, t = [], q["out"], q["top"]; put(q, a, b, f'{w["id"]}/{j + 1}/1/', z, cuts); g.wall(a, first, b, t, cuts, wall, tint, z=z, reveal=wall); rows.append((a, b))
                for e, s in ((a, -1), (b, 1)): k = [(e, first, 0), (e, first, z), (e, t, z), (e, t, 0)]; g.quad(*(k if s < 0 else k[::-1]), wall, tint)
            else:
                for i in range(n): put(q, a + i * u, a + (i + 1) * u, f'{w["id"]}/{j + 1}/{i + 1}/', 0, holes)
        for a, b in [*sorted(rows), (L, L)]:                    # the plain wall, beside whatever steps out
            if a - x > .02: g.wall(x, first, a, top, [h for h in holes if h[0] >= x - .01 and h[2] <= a + .01 and h[3] <= top + .01], wall, tint)
            x = b
        for (a, y0), (b, y1) in zip(w.get("slants", ()), w.get("slants", ())[1:]):
            if y0 == y1: g.wall(a, top, b, y0, [h for h in holes if h[0] >= a and h[2] <= b and h[3] > top], wall, tint)
            else: g.quad((a, top, 0), (b, top, 0), (b, y1, 0), (a, y0 + 1e-3, 0), wall, tint, uv=np.array([[a, top], [b, top], [b, y1], [a, y0]]))
            c = lin("#4e4b49"); g.quad((a, y0, .06), (b, y1, .06), (b, y1 + .12, 0), (a, y0 + .12, 0), "paint", c)
            if "back" in w: t, c = self.of(w["back"]["of"]); z = -w["back"]["deep"]; g.quad((a, y0 + .12, 0), (b, y1 + .12, 0), (b, y1 + .12, z), (a, y0 + .12, z), t, c)
        for f in late: f()
        self.trims(g, p, w, L)
        return g

    def pane(self, g, k, a, b, c, d, out, n):
        tone = tuple(np.array(self.colour[k["glass"]]) * (.6 + n % 11 / 10)); size = round(c - a, 3), round(d - b, 3)
        if "dressed" in k: self.dressed(g, k["dressed"], a, b, *size); g.put(sash(*size, n, self.colour[k["frame"]], .06), move(a, b, out - k["deep"] * .6)); return
        g.put(grid_window(*size, k["across"], len(k["rows"]), n % 9, self.colour[k["frame"]], .06, rows=tuple(k["rows"]), tone=tone), move(a, b, out - k["deep"] * .92))

    def dressed(self, g, q, a, b, w, h):
        """Stones round a window: long and short up its sides, a low arch over it with a taller one in the middle, ears, a sill."""
        t, c = self.of(q["of"]); s, y, i, n = q["wide"], 0, 0, q["stones"]; box = lambda *k, **m: g.box(a + k[0], b + k[1], k[2], a + k[3], b + k[4], k[5], t, c, skip="k", **m)
        while y < h - .3:
            u, l = .3 + .02 * (i % 2), s + (.1 if i % 2 else 0)
            for x0, x1 in ((-l, 0), (w, w + l)): box(x0, y, 0, x1, min(y + u, h) - .008, q["out"] * .9, bevel=.012)
            y += u; i += 1
        f, X, v = lambda e: h + .02 + q["arch"] * (1 - e * e), lambda e: w / 2 + e * (w / 2 + s + .1), np.linspace(-1, 1, n + 1)
        for i in range(n): key = .07 if i == n // 2 else 0; box(X(v[i]) + .004, f(v[i]) - .16, 0, X(v[i + 1]) - .004, f((v[i] + v[i + 1]) / 2) + .24 + key, q["out"] * 1.25 + key * .7, bevel=.012)
        for x0, x1 in ((-s - q["ears"], 0), (w, w + s + q["ears"])): box(x0, h - .3, 0, x1, h - .01, q["out"] * 1.25, bevel=.012)
        box(-s - .06, -.17, 0, w + s + .06, 0, q["out"] * 2, bevel=.02)

    def round(self, g, x, y, out, R, k, n):
        t, wall = np.linspace(0, 2 * np.pi, 33), self.of(k["ring"]["of"])[0]; q = k["ring"]["wide"]
        sq = [(x + R * np.clip(np.cos(a) * 1.5, -1, 1), y + R * np.clip(np.sin(a) * 1.5, -1, 1)) for a in t]; at = lambda a, r: (x + r * np.cos(a), y + r * np.sin(a))
        for i in range(32):
            a, b = t[i], t[i + 1]; p, e, m, o = at(a, R * .98), at(b, R * .98), at(a, R * .98 - q), at(b, R * .98 - q)
            g.quad((*p, out), (*sq[i], out), (*sq[i + 1], out), (*e, out), wall, uv=np.array([p, sq[i], sq[i + 1], e]))
            g.quad((*m, out + .03), (*p, out + .03), (*e, out + .03), (*o, out + .03), wall, (.8, .8, .8)); g.quad((*o, out - k["deep"]), (*m, out - k["deep"]), (*m, out + .03), (*o, out + .03), wall, (.8, .8, .8))
        c = self.colour[k["frame"]]; z = out - k["deep"]; g.box(x - R, y - .035, z, x + R, y + .035, z + .09, "paint", c); g.box(x - .035, y - R, z, x + .035, y + R, z + .09, "paint", c)
        pane(g, x - R, y - R, x + R, y + R, z, rng("round", n), 0, self.colour[k["glass"]])

    def block(self, g, b, x0, x1, out):
        m = self.d["materials"][b["of"]]; t, c = self.of(b["of"]); (_, y0, z0), (_, y1, z1) = b["from"], b["to"]
        if m.get("finish") == "standing on end" and Now.detail == 2:              # bricks on end, each by itself
            u = m["block"][0]
            for i in range(int((x1 - x0) / u)): r = rng(b["of"], round(y0 * 100), i); g.box(x0 + i * u + .004, y0, 0, x0 + (i + 1) * u - .006, y1, out + z1 - .003 + r.random() * .006, t, tuple(np.ones(3) * r.uniform(.8, 1.25)), skip="k", bevel=.004)
            return
        g.box(x0, y0, out + z0, x1, y1, out + z1, t, c, bevel=min(.03, (y1 - y0) * .1, (z1 - z0) * .1), skip="k" if z0 >= 0 else "")

    def rail(self, g, r, x0, x1, out):
        t, c = self.of(r["of"]); kind, n = self.d["materials"][r["of"]]["is"], r.get("panes", 1); pr = [(z + out, y) for z, y in r["profile"]]
        for i in range(n):
            a, b = x0 + (x1 - x0) * i / n + (.01 if n > 1 else 0), x0 + (x1 - x0) * (i + 1) / n - (.01 if n > 1 else 0)
            g.sweep(pr, [(a, 0, 0), (b, 0, 0)], t, c, caps=False, cut=2.5)
            if kind in ("cloth", "glass"): g.sweep(pr[::-1], [(a, 0, 0), (b, 0, 0)], t, tuple(np.array(c) * .7), caps=False, cut=2.5)
        if len(pr) > 2:                                                          # its ends
            q = np.array([(y, z) for z, y in pr]); T = np.array(ears(q[:, ::-1]))
            for x, s in ((x0, -1), (x1, 1)):
                P = np.array([(x, y, z) for y, z in q]); N = np.cross(P[T[0][1]] - P[T[0][0]], P[T[0][2]] - P[T[0][0]])[0]; g.add(P, np.broadcast_to([float(s), 0, 0], P.shape), q, T if N * s > 0 else T[:, ::-1], t, c)

    def sign(self, g, s, at, out):
        b = s.get("board")
        if b: g.box(at(b["from"][0]), b["from"][1], out, at(b["to"][0]), b["to"][1], out + s["out"], "paint", lin(b["of"]), bevel=.01, skip="k")
        g.put(text(s["says"], s["high"], "paint", lin(s["of"]), .015, SERIF), move(at(s["at"][0]), s["at"][1], out + s["out"]))

    def banner(self, g, b, x, out):
        c, i, Y = [lin(v) for v in b["stripes"]], b["first"], np.linspace(0, -1.35, 10); M = move(x, b["at"][1], out + .04); q = Mesh(); q.tube([(0, 0, 0), (0, .05, .75)], .018, "paint", 6, lin("#141617")); s = lambda y: .04 * np.sin(y * 4 + i) * -y
        for y1, y0 in zip(Y, Y[1:]):
            k = [(s(y0), y0, .08), (s(y0), y0, .7), (s(y1), y1 + .045, .7), (s(y1), y1, .08)]
            for f in (1, -1): q.quad(*k[::f], "plaster", c[(int(-y1 / 1.35 * len(c)) + i) % len(c)])
        g.put(q, M)

    # ---- what goes on every wall of such a house, and what stands on its edge
    def trims(self, g, p, w, L):
        f = p.get("foot of stone")
        if f: k = np.array(lin(self.d["materials"][f["of"]]["colour"])) / np.array(lin("#aaa395")); rough_wall(g, 0, f["from"], L, f["to"], [], .05 if q.FINE >= 1 else .2, lambda X, Y: np.stack([np.full(X.shape, v) for v in k], 2), z=f["out"], swell=.8)
        s = p.get("corner stones")
        if s:
            t, c = self.of(s["of"])
            for i in range(int((s["to"] - s["from"]) / s["high"])):
                l, y = s["long"][i % 2], s["from"] + i * s["high"]
                for x0, x1 in ((-.05, l), (L - l, L + .05)): g.box(x0, y + .01, -.05, x1, y + s["high"] - .01, s["out"], t, c, bevel=.02, skip="k")
        b = p.get("brackets")
        if b and ("on" not in b or w["id"] in b["on"]):
            n = max(1, round(L / b["every"])); c = np.array(self.colour[b["of"]]) / np.array(lin("#ab9f8b"))
            for i in range(n + 1): g.put(console(b["wide"], b["high"], b["out"]), move(.12 + (L - .24) * i / n, b["at"], .08), c)
        for k in w.get("columns", ()):
            t, c = self.of(k["of"]); r, h = k["radius"], k["to"] - k["from"]; g.lathe([(r * 1.25, 0), (r * 1.25, .2), (r, .25), (r * .94, h - .5), (r * .82, h - .2), (r * 1.25, h - .15), (r * 1.38, h)], t, 14, c, at=(k["at"][0], k["from"], k["at"][1]))
        for k in w.get("arches", ()):
            t, c = self.of(k["of"]); x, y = k["middle"]; g.sweep([(-.1, 0), (k["out"], .02), (k["out"], k["wide"]), (-.1, k["wide"] + .05)], [(x - k["half"] * np.cos(a), y + k["high"] * np.sin(a), 0) for a in np.linspace(0, np.pi, 13)], t, c, up=(0, 0, 1))
        d = p.get("dormer")
        for o in w.get("dormers", ()): g.put(self.dormer(d, o), move(o["at"], d["at"], -d["back"]))
        m = p.get("chimney")
        for o in w.get("chimneys", ()):
            t, c = self.of(m["of"]); x, u, z, y = o["at"], o["wide"] / 2, -m["back"], o["top"]; g.box(x - u, m["from"], z - o["deep"], x + u, y - .05, z, t, c, bevel=.03); g.box(x - u - .1, y - .25, z - o["deep"] - .1, x + u + .1, y, z + .1, t, c, bevel=.03); g.box(x - u - .05, y - .85, z - o["deep"] - .05, x + u + .05, y - .73, z + .05, t, c, bevel=.02)
            for i in range(o["pots"]): g.lathe([(.17, y - .05), (.14, y + .45), (.17, y + .5)], *self.of(m["pot"])[:1], 10, self.of(m["pot"])[1], at=(x + (i - (o["pots"] - 1) / 2) * .7, 0, z - o["deep"] / 2))

    def dormer(self, d, o):
        g, w, h, k = Mesh(), o["wide"], o["high"], self.d["openings"][d["is"]]; (t, c), (m, e) = self.of(d["of"]), self.of(d["roof"]); r = w / 2 + .1
        g.box(-w / 2 - .22, 0, -d["deep"], w / 2 + .22, h * .8, 0, t, c, skip="b"); A = [(-r * np.cos(a), h * .8 + r * .75 * np.sin(a)) for a in np.linspace(0, np.pi, 11)]
        for (x0, y0), (x1, y1) in zip(A, A[1:]): g.quad((x0, h * .8 - .02, 0), (x1, h * .8 - .02, 0), (x1, y1, 0), (x0, y0, 0), t, c); g.quad((x0, y0 + .1, .16), (x1, y1 + .1, .16), (x1, y1 + .1, -d["deep"]), (x0, y0 + .1, -d["deep"]), m, e)
        g.sweep([(-.05, 0), (.13, 0), (.15, .1), (.08, .2), (-.05, .2)], [(x, y, 0) for x, y in A], t, c, up=(0, 0, 1)); g.put(sash(round(w * .86, 3), round(h * .95, 3), 2, self.colour[k["frame"]], .06), move(-w * .43, .1, k["deep"]))
        for s in (-1, 1): x = s * (w / 2 + .12); g.box(x - .11, 0, 0, x + .11, h * .85, .12, t, c, bevel=.02); g.box(x - .15, h * .82, 0, x + .15, h * .95, .17, t, c, bevel=.02)
        g.box(-w / 2 - .3, -.12, -.2, w / 2 + .3, 0, .2, t, c, bevel=.02)
        if o.get("finial"): g.lathe([(.1, h + .55), (.16, h + .65), (.05, h + .8), (.1, h + .95), (0, h + 1.2)], t, 10, c)
        return g

    def steep(self, g, r, P):
        """A roof that's steep, and a little hollow, with a flat top."""
        t, c = self.of(r["of"]); n = len(P); H = np.linspace(0, 1, 7); R = [(ring(P, r["out"] - (r["out"] + r["in"]) * q ** r["hollow"]), r["from"] + (r["to"] - r["from"]) * q) for q in H]
        for (a, y0), (b, y1) in zip(R, R[1:]):
            for i in range(n):
                j = (i + 1) % n; u, o = np.hypot(*(a[j] - a[i])), np.hypot(*(b[i] - a[i])) * .7; v0, v1 = (y0 - r["from"]) * 1.13, (y1 - r["from"]) * 1.13
                g.quad((a[i][0], y0, a[i][1]), (a[j][0], y0, a[j][1]), (b[j][0], y1, b[j][1]), (b[i][0], y1, b[i][1]), t, c, uv=np.array([[0, v0], [u, v0], [u - o, v1], [o, v1]]))
        e, top, y = r["edge"], R[-1][0], r["to"]; t, c = self.of(e["of"]); g.sweep([(-.05, y - .1), (e["out"] * .75, y - .06), (e["out"], y + .05), (e["out"] * .6, y + .18), (-.4, y + .22)], [(x, 0, z) for x, z in top], t, c, closed=True); g.poly(top, y + .2, *self.of(r["top"]))

    def build(self, scene, y=0):
        name = self.d["id"]
        for p in self.d["parts"]:
            P, rest = p["outline"], Mesh()
            for i, (w, a, b) in enumerate(zip(p["walls"], P, P[1:])):
                L = float(np.hypot(b[0] - a[0], b[1] - a[1]))
                if "storeys" in p: scene.add(f'{name} {w.get("is", w["id"])}', self.storeyed(p, w, L), frame(a, b, y))
                else: rest.put(self.balconied(p, w, L) if "balconies" in w else self.even(p, w, L) if "bay" in p else self.patterned(p, w, L), frame(a, b))
            for c in p.get("crowns", ()): i, j = c["corners"]; self.crown(rest, p["crown"], P[i:j + 1], p["top"] + c.get("taller", 0), c.get("balls", ()))
            e = p.get("eave")
            if e:
                t, c = self.of(e["of"]); h, o = e["at"], e["out"]
                rest.sweep([(0, h), (o - .1, h + .02), (o, h + .06), (o, h + .3), (o - .15, h + .36), (0, h + e["high"])], [(x, 0, z) for x, z in P], t, c, caps=False)
            loop = shut(P)
            for q in p.get("ledges", ()): t, c = self.of(q["of"]); rest.sweep(q["profile"], [(x, 0, z) for x, z in (loop if len(loop) < len(P) else P)], t, c, closed=len(loop) < len(P), caps=False, smooth=25)
            if "steep roof" in p: self.steep(rest, p["steep roof"], loop)
            for r in p["roofs"]: rest.poly([P[i] for i in r["corners"]] + r.get("and", []) if "corners" in r else P[:-1] if "bay" in p else loop, r["at"], *self.of(r["of"]))
            if e: rest.poly(P[:-1], e["at"], t, c, down=True)
            k = p.get("back of tower")
            if k:
                i, j = k["corners"]; m = Mesh().wall(0, k["from"], float(np.hypot(P[j][0] - P[i][0], P[j][1] - P[i][1])), k["to"], [], self.of(k["of"])[0])
                rest.put(m, frame(P[j], P[i])); rest.put(m, frame(P[i], P[j]))
            for f in p["glass floors"]: self.glass_floor(rest, f)
            scene.add(f'{name} {"crown" if "crowns" in p else p["id"]}', rest, move(0, y))


def shut(P): return P[:-1] if P[0] == P[-1] else P


def gaps(x0, x1, holes):
    x = x0
    for a, _, c, *_ in sorted(holes):
        if a > x: yield x, a
        x = c
    if x < x1: yield x, x1


@seeded
def half_round(R, petals):
    g = Mesh()
    if Now.detail < 2: return g.quad((-R + .01, 0, .04), (R - .01, 0, .04), (R * 2 / 3, R * 2 / 3, .04), (-R * 2 / 3, R * 2 / 3, .04), "stone", (.8, .8, .8))
    t = np.linspace(0, np.pi, 9)
    for r0, r1, z0, z1 in ((R, R - .02, 0, .05), (R - .02, R - .06, .05, .05), (R - .06, R - .08, .05, .015)):
        for i in range(8):
            c0, s0, c1, s1 = -np.cos(t[i]), np.sin(t[i]), -np.cos(t[i + 1]), np.sin(t[i + 1])
            g.quad((r0 * c1, r0 * s1, z0), (r0 * c0, r0 * s0, z0), (r1 * c0, r1 * s0, z1), (r1 * c1, r1 * s1, z1), "stone")
    for i in range(petals): g.put(Mesh().box(-.012, .02, 0, .012, R - .08, .03, "stone", skip="k"), turn(np.degrees(np.pi * (i + .5) / petals) - 90, "z"))
    return g
