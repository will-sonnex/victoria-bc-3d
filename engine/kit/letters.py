"""Words as shapes, so they're sharp from any distance: outlines from a font, cut into triangles."""
import glob
import os
from functools import lru_cache

import numpy as np
import shapely
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont

from .mesh import Mesh

FONTS = os.environ.get("LAB_FONTS", "/usr/share/fonts/truetype/dejavu")
SERIF, SANS = f"{FONTS}/DejaVuSerif-Bold.ttf", f"{FONTS}/DejaVuSans-Bold.ttf"


@lru_cache(None)
def font(path):
    f = TTFont(path)
    return f, f.getGlyphSet(), f.getBestCmap()


@lru_cache(None)
def glyph(path, ch, steps=5):
    f, gs, cmap = font(path)
    n = cmap[ord(ch)]
    pen = DecomposingRecordingPen(gs)
    gs[n].draw(pen)
    rings, cur = [], []
    for op, a in pen.value:
        if op == "moveTo": cur = [a[0]]
        elif op == "lineTo": cur.append(a[0])
        elif op == "qCurveTo":
            pts = list(a)
            p0 = cur[-1]
            for i in range(len(pts) - 1):
                c = pts[i]
                e = pts[i + 1] if i == len(pts) - 2 else ((pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2)
                for t in np.linspace(0, 1, steps + 1)[1:]:
                    cur.append(tuple((1 - t) ** 2 * np.array(p0) + 2 * t * (1 - t) * np.array(c) + t * t * np.array(e)))
                p0 = e
        elif op == "curveTo":
            p0, c1, c2, e = map(np.array, (cur[-1], *a))
            for t in np.linspace(0, 1, steps + 1)[1:]:
                cur.append(tuple((1 - t) ** 3 * p0 + 3 * t * (1 - t) ** 2 * c1 + 3 * t * t * (1 - t) * c2 + t ** 3 * e))
        elif op in ("closePath", "endPath"):
            if len(cur) > 2: rings.append(cur)
    shape = shapely.Polygon()
    for r in rings:
        shape = shape.symmetric_difference(shapely.Polygon(r).buffer(0))
    return shape, gs[n].width


def text(words, size, m="paint", col=(1, 1, 1), deep=0, path=SERIF, space=0, middle=True):
    """Letters standing on y = 0, facing z."""
    g = Mesh()
    k = size / font(path)[0]["head"].unitsPerEm
    x, parts = 0, []
    for ch in words:
        if ch == " ":
            x += .32 / k * size; continue
        s, w = glyph(path, ch)
        parts.append((s, x)); x += w + space / k
    off = -x / 2 if middle else 0
    for s, x0 in parts:
        for t in shapely.constrained_delaunay_triangles(s).geoms:
            p = np.array(t.exterior.coords)[:3]
            p = (p + [x0 + off, 0]) * k
            a = (p[1] - p[0])[0] * (p[2] - p[0])[1] - (p[1] - p[0])[1] * (p[2] - p[0])[0]
            if a < 0: p = p[::-1]
            g.add(np.column_stack([p, np.full(3, deep)]), [[0, 0, 1]] * 3, p, [[0, 1, 2]], m, col)
        if deep:
            for r in [q for pol in getattr(s, "geoms", [s]) for q in (pol.exterior, *pol.interiors)]:
                c = np.array(r.coords)
                if (r.is_ccw and r in [getattr(pol, "exterior", None) for pol in getattr(s, "geoms", [s])]) is False: pass
                c = (c + [x0 + off, 0]) * k
                for a, b in zip(c, c[1:]):
                    d = b - a
                    if np.hypot(*d) < 1e-6: continue
                    mid = shapely.Point(((a + b) / 2 + np.array([d[1], -d[0]]) / np.hypot(*d) * size * .003) / k - [x0 + off, 0])
                    if s.contains(mid): a, b = b, a
                    g.quad((a[0], a[1], 0), (a[0], a[1], deep), (b[0], b[1], deep), (b[0], b[1], 0), m, col) if False else g.quad((b[0], b[1], deep), (a[0], a[1], deep), (a[0], a[1], 0), (b[0], b[1], 0), m, col)
    return g
