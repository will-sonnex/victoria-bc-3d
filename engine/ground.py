"""The ground of a street, worked out from its description (street.json): where everything along it is, how high, and the shape of each surface. No drawing: both hands start from this.
Along the street everything goes by (s, t): metres along its line, and metres to the right of it."""
import json

import numpy as np
import shapely
import shapely.affinity as aff
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union


def polys(g):
    if g.is_empty: return []
    if g.geom_type == "Polygon": return [g]
    return [p for q in getattr(g, "geoms", []) for p in polys(q)]


def bicycle(back=False):
    """The bicycle that's painted on a bike path, about 1.6 m long."""
    w = .055
    k = [Point(x, 0).buffer(.33).difference(Point(x, 0).buffer(.33 - 2 * w)) for x in (-.5, .5)]
    for a in ([(-.5, 0), (-.15, 0), (.32, .42)], [(-.15, 0), (-.28, .45), (-.5, 0)], [(-.26, .38), (.3, .38)], [(.5, 0), (.28, .55), (.12, .58)], [(-.4, .5), (-.16, .5)]): k.append(LineString(a).buffer(w * .8, cap_style="flat"))
    return aff.rotate(aff.scale(unary_union(k), 1.0, 2.2, origin=(0, 0)), 90 if back else -90, origin=(0, 0))      # painted long, to be read from a saddle


def arrow(l=1.7, back=False):
    g = Polygon([(-l / 2, -.07), (l * .1, -.09), (l * .02, -.3), (l / 2, 0), (l * .02, .3), (l * .1, .09), (-l / 2, .07)])
    return aff.scale(g, -1 if back else 1, 1, origin=(0, 0))


def diamond():
    g = Polygon([(-.75, 0), (0, -.32), (.75, 0), (0, .32)])
    return g.difference(aff.scale(g, .7, .62))


class Street:
    def __init__(self, d):
        self.d = json.load(open(d)) if isinstance(d, str) else d
        P, out = np.array(self.d["line"], float), []
        for i in range(len(P) - 1):
            a, b, c, e = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
            for t in np.linspace(0, 1, 24, endpoint=False): out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t * t + (3 * b - a - 3 * c + e) * t ** 3))
        q = np.array(out + [P[-1]]); l = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(q, axis=0).T))]); s = np.arange(0, l[-1], .5)
        from scipy.ndimage import gaussian_filter1d
        self.S, self.C = s, gaussian_filter1d(np.stack([np.interp(s, l, q[:, 0]), np.interp(s, l, q[:, 1])], 1), 6, axis=0, mode="nearest")
        D = np.gradient(self.C, axis=0); self.D = D / np.hypot(D[:, 0], D[:, 1])[:, None]; self.R = np.stack([-self.D[:, 1], self.D[:, 0]], 1)
        h = self.d["heights"]; k = np.array(sorted((-z, y) for z, y in h["along z"])); self.hz, self.hy, self.rise = k[:, 0], k[:, 1], h.get("rises")

    def at(self, s, t):
        """Where that is, in x, z."""
        s, t = np.asarray(s, float), np.asarray(t, float); f = lambda A: np.stack([np.interp(s, self.S, A[:, 0]), np.interp(s, self.S, A[:, 1])], -1)
        return f(self.C) + f(self.R) * t[..., None]

    def along(self, z):
        """The s where the line passes this z."""
        return float(np.interp(-z, -self.C[:, 1], self.S))

    def st(self, x, z):
        k = np.argmin(np.hypot(self.C[:, 0] - x, self.C[:, 1] - z)); d = np.array([x, z]) - self.C[k]
        return self.S[k] + d @ self.D[k], d @ self.R[k]

    def heading(self, s):
        """What turns x along the street, in degrees."""
        return float(np.degrees(np.arctan2(-np.interp(s, self.S, self.D[:, 1]), np.interp(s, self.S, self.D[:, 0]))))

    def level(self, x, z):
        """How high the road is, or would be."""
        x, z = np.asarray(x, float), np.asarray(z, float); y = np.interp(-z, self.hz, self.hy); r = self.rise
        return y + (np.clip((x - r["east of"]) / r["over"], 0, 1) * (z < r["north of z"]) * r["by"] if r else 0)

    def band(self, s0, s1, t0, t1, step=1.0):
        s = np.linspace(s0, s1, max(2, int((s1 - s0) / step) + 1)); return Polygon(np.vstack([self.at(s, np.full(len(s), t0)), self.at(s[::-1], np.full(len(s), t1))])).buffer(0)

    def warp(self, shape, step=.6):
        """A shape drawn in (s, t), laid on the street."""
        return shapely.transform(shapely.segmentize(shape, step), lambda p: self.at(p[:, 0], p[:, 1]))

    def aside(self, at, way, w0, w1, l):
        d = np.array(way); return Polygon([(at[0] + a * d[0] * l - b * d[1], at[1] + a * d[1] * l + b * d[0]) for a, b in ((0, w0), (1, w0), (1, w1), (0, w1))])

    def road(self):
        """What's roadway, its islands, and what's left of it to drive and ride on."""
        r = self.d["road"]; g = unary_union([self.band(r["from"], r["to"], r["left"], r["right"])] + [self.aside(q["at"], q["way"], q["left"], q["right"], q["long"]) for q in self.d["side streets"]])
        g = g.buffer(r["corners"], resolution=8).buffer(-r["corners"], resolution=8)
        isl = unary_union([self.warp(box(i["from"], i["left"], i["to"], i["right"]).buffer(i["round"], resolution=6)) for i in self.d["islands"]])
        return g, isl, g.difference(isl)

    def paint(self):
        """Everything painted on the road: (shape, colour's name, how much of the paint is left)."""
        for p in self.d["paint"]:
            k, one = p["is"], lambda q: (q, p["of"], p["worn"]); w = p.get("wide", 0)
            if k == "dashes":
                for s in np.arange(p["from"], p["to"], p["every"]): yield one(self.warp(box(s, p["at"] - w / 2, s + p["long"], p["at"] + w / 2)))
            elif k == "field": yield one(self.band(p["from"], p["to"], p["left"], p["right"]))
            elif k == "line": yield one(self.warp(box(p["from"], p["at"] - w / 2, p["to"], p["at"] + w / 2)))
            elif k == "slants":
                for s in np.arange(p["from"], p["to"], p["every"]): yield one(self.warp(LineString([(s, p["left"]), (s + p["lean"], p["right"])]).buffer(w / 2, cap_style="flat")))
            elif k == "crossing":
                for t in np.arange(p["from"], p["to"], p["every"]): yield one(self.warp(box(p["along"] - p["long"] / 2, t, p["along"] + p["long"] / 2, t + w)))
            elif k == "stop line": yield one(self.warp(box(p["from"], p["left"], p["to"], p["right"])))
            elif k == "bar": yield one(aff.translate(aff.rotate(box(-p["long"] / 2, -w / 2, p["long"] / 2, w / 2), p["turned"], origin=(0, 0)), *p["middle"]))
            elif k == "side line": yield one(self.aside(p["at"], p["way"], p["left"], p["right"], p["long"]))
            elif k in ("bicycle", "arrow", "diamond"):
                g = bicycle(p.get("back")) if k == "bicycle" else arrow(p.get("long", 1.7), p.get("back")) if k == "arrow" else diamond()
                yield one(self.warp(aff.translate(g, p["along"], p["at"])))
            else: raise ValueError(f"nobody knows how {k!r} is painted")

    def kerbs(self, road, isl):
        """The edges of the road, with the road on the right as you go: (points, whether it comes round again, colour's name or None)."""
        outer = [q.exterior for q in polys(road)]; rings = [r for p in polys(road) for r in (p.exterior, *p.interiors)] + [p.exterior for p in polys(isl)]
        marks = [(self.band(m["from"], m["to"], *((self.d["road"]["left"] - .65, self.d["road"]["left"] + .55) if m["side"] == "left" else (self.d["road"]["right"] - .55, self.d["road"]["right"] + .65))), m["of"]) for m in self.d["kerbs"].get("painted", ())]
        for ring in rings:
            p = np.array(shapely.segmentize(ring, 1.5).coords)[:-1]; a = np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1])
            if (a > 0) != (ring in outer): p = p[::-1]
            n = len(p); kinds = [next((c for g, c in marks if ring in outer and g.contains(Point((p[i] + p[(i + 1) % n]) / 2))), None) for i in range(n)]
            i = 0
            while i < n and kinds[i] == kinds[i - 1]: i += 1
            i %= n; done = 0
            while done < n:
                k, j = kinds[(i + done) % n], done
                while j < n and kinds[(i + j) % n] == k: j += 1
                yield [tuple(p[(i + o) % n]) for o in range(done, j + 1)], len(set(kinds)) == 1, k
                done = j
