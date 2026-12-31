"""`python -m engine.tools.kit CACHE`: what the realistic hand needs on a device besides a description: letters cut into triangles, and how high rough stone is where.
CACHE/kit/kit.json and rock.bin. Letters are from the DejaVu fonts (see LICENCES.md); the stone is worked out from numbers (kit/stuff.py)."""
import json
import os
import sys

import numpy as np
import shapely

from ..kit import stuff
from ..kit.letters import SERIF, font, glyph

SIDE, TEXT = 512, "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,:;!?&'-+/()éèôç"


def letters():
    out = {}
    for ch in TEXT:
        if ord(ch) not in font(SERIF)[2]: continue
        s, wide = glyph(SERIF, ch); t, r = [], []
        for q in shapely.constrained_delaunay_triangles(s).geoms:
            p = np.array(q.exterior.coords)[:3]; a = (p[1] - p[0])[0] * (p[2] - p[0])[1] - (p[1] - p[0])[1] * (p[2] - p[0])[0]
            t += np.round(p if a > 0 else p[::-1]).astype(int).ravel().tolist()
        # rims with the letter on their left, so that their sides face out
        for g in getattr(s, "geoms", [s]):
            g = shapely.geometry.polygon.orient(g)
            for q in (g.exterior, *g.interiors): r.append(np.round(np.array(q.coords)).astype(int).ravel().tolist())
        out[ch] = dict(wide=int(wide), t=t, r=r)
    return dict(unit=font(SERIF)[0]["head"].unitsPerEm, of=out)


def main():
    cache = sys.argv[1]; os.makedirs(f"{cache}/kit", exist_ok=True)
    d = stuff.make("rock", cache); h = d["height"].astype("f4"); k = h.shape[0] // SIDE; h = h[k // 2::k, k // 2::k]
    np.clip(np.round(h * 255), 0, 255).astype("u1").tofile(f"{cache}/kit/rock.bin")
    with open(f"{cache}/kit/kit.json", "w") as f: json.dump(dict(rock=dict(side=SIDE, metres=float(d["metres"]), relief=float(d["relief"])), letters=letters()), f, separators=(",", ":"))
    print(f"rock {h.min():.2f} to {h.max():.2f} of {float(d['relief']):.3f} m; kit.json {os.path.getsize(f'{cache}/kit/kit.json') / 1000:.0f} kB")


if __name__ == "__main__": main()
