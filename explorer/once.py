"""What every tile shares and a device can't work out quickly: `python explorer/once.py DATA CACHE`. Materials as pictures that repeat, the sky, letters and how high rough stone is.

DATA/once/index.json  the materials in the order of their layers, the light of the day, the air
small.webp            every material 128 dots wide, side by side, so that the first picture needn't wait: colour on top, then (grey) normal x, normal y, roughness, height
NAME.astc              the same two for chips that read them packed (all of Apple's): 6 x 6 dots in 16 bytes, each size down to one dot, largest first. An eighth of the memory
NAME.c.webp, .n.webp  each at SIDE dots: its colour, and those four in grey, one above the other (webp halves the sharpness of colour, so numbers mustn't be colours)
sky.webp, grime.webp, rock.bin, kit.json"""
import json
import os
import shutil
import sys
import time
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE)); os.environ.setdefault("LAB_CACHE", sys.argv[2])
from engine.kit import daylight, stuff
from engine.kit.stuff import fbm, lin, mix, smooth

DATA, CACHE = sys.argv[1:3]
SIDE, SMALL = 1024, 128
NAMES = ["ashlar", "stone", "rock", "lime", "brown", "crimson", "tan", "setts", "asphalt", "walk", "concrete", "gravel", "earth", "grass", "bark", "slate", "wood", "paint", "plaster", "leaf", "glass", "water"]


@stuff.stuff("grass", 2.5)
def grass():
    """A lawn in July, cut last week: blades too fine to see one by one, tufts, and what has gone yellow."""
    a, b, t, d = fbm("gr1", 1.0, 40), fbm("gr2", .7, 120, ax=.6), fbm("gr3", 1.8, 5), fbm("gr4", 2.0, 2)
    c = mix(np.array(lin("#4d6330")), np.array(lin("#7a7d45")), smooth(-.5, 1.4, t + .5 * d)) * (1 + .3 * a + .28 * b)[..., None]
    return np.clip(c, .01, 1), .006 * a + .006 * b + .004 * t, np.full(a.shape, .92)


stuff.WEAR.setdefault("grass", (.35, 0, .1))
u8 = lambda x: np.clip(np.round(x * 255), 0, 255).astype("u1")
srgb = lambda x: np.where(x < .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-6) ** (1 / 2.4) - .055)


def halves(a):
    out = [a]
    while out[-1].shape[0] > 1: q = out[-1]; out.append((q[::2, ::2] + q[1::2, ::2] + q[::2, 1::2] + q[1::2, 1::2]) / 4)
    return out


def packed(c, n, r, h):
    import astc_encoder as A
    def squeeze(a, s):
        k = A.ASTCContext(A.ASTCConfig(A.ASTCProfile.LDR_SRGB if s else A.ASTCProfile.LDR, 6, 6, 1, 60)); return k.compress(A.ASTCImage(A.ASTCType.U8, a.shape[1], a.shape[0], 1, np.ascontiguousarray(a).tobytes()), A.ASTCSwizzle.from_str("RGBA"))
    C = [squeeze(u8(np.dstack([srgb(q), np.ones(q.shape[:2])])), True) for q in halves(c)]; N = []
    for q in halves(np.dstack([n, r ** 2, h])): l = np.clip(np.linalg.norm(q[..., :3], axis=2), .05, 1); m = q[..., :3] / l[..., None]; N.append(squeeze(u8(np.dstack([m[..., 0] * .5 + .5, m[..., 1] * .5 + .5, np.sqrt(np.clip(q[..., 3] + np.clip((1 - l) / l, 0, .3), 0, 1)), q[..., 4]])), False))
    return b"".join(C) + b"".join(N)


def one(name):
    d = stuff.make(name, CACHE); out = {}
    for s in (SIDE, SMALL):
        f = d["colour"].shape[0] // s; down = lambda x: x.astype("f4").reshape(s, f, s, f, -1).mean((1, 3))
        c, n, r, h = down(d["colour"]), down(d["normal"]), down(d["rough"][..., None])[..., 0], down(d["height"][..., None])[..., 0]; l = np.clip(np.linalg.norm(n, axis=2), .05, 1)
        # bumps you can't see any more make it duller
        r = np.sqrt(np.clip(r ** 2 + np.clip((1 - l) / l, 0, .3), 0, 1)); n = n / l[..., None]
        if s == SIDE:
            f = f"{DATA}/once/{name}.astc"
            if not os.path.exists(f) or "again" in sys.argv: b = packed(c, n, r, h); open(f"{f}.new", "wb").write(b); os.replace(f"{f}.new", f)          # only once it's whole: half a file from a run that was broken off would pass for a finished one
        out[s] = u8(srgb(c)), np.concatenate([u8(q) for q in (n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, r, h)])
    c, n = out[SIDE]; Image.fromarray(c).save(f"{DATA}/once/{name}.c.webp", quality=84, method=5); Image.fromarray(np.repeat(n[..., None], 3, 2)).save(f"{DATA}/once/{name}.n.webp", quality=84, method=5)
    print(f"   {name}", flush=True)
    return name, float(d["metres"]), d["colour"].astype("f4").mean((0, 1)).round(4).tolist(), out[SMALL]


def main():
    t = time.time(); os.makedirs(f"{DATA}/once", exist_ok=True)
    with ProcessPoolExecutor(int(os.environ.get("LAB_CORES", 4))) as e: L = list(e.map(one, NAMES))
    C, N = (np.concatenate([q[3][k] for q in L], 1) for k in (0, 1)); Image.fromarray(np.concatenate([C, np.repeat(N[..., None], 3, 2)])).save(f"{DATA}/once/small.webp", quality=88, method=6)
    g = u8(stuff.grime()); Image.fromarray(np.concatenate([g[..., k] for k in range(3)])[::2, ::2]).convert("RGB").save(f"{DATA}/once/grime.webp", quality=85, method=6)
    s = np.load(f"{CACHE}/sky.npy")[..., :3]; H = s.shape[0]; up = s[H // 2 - H // 64:]; lo, hi = 2., 64.; Image.fromarray(u8(np.log2(np.clip(up, lo, hi) / lo) / np.log2(hi / lo))[::-1]).save(f"{DATA}/once/sky.webp", quality=94, method=5)          # as light, in stops: how bright it looks depends on the exposure
    # the sky as light, small, for mirrors: 128 x 64 all round, square roots of a part of 64
    q = s.reshape(64, H // 64, 128, s.shape[1] // 128, 3).mean((1, 3)); q[:32] = q[33] * .35; Image.fromarray(u8(np.sqrt(np.clip(q / 64, 0, 1)))).save(f"{DATA}/once/light.png")
    shutil.copy(f"{CACHE}/kit/rock.bin", f"{DATA}/once/rock.bin"); kit = json.load(open(f"{CACHE}/kit/kit.json"))
    power = (np.array(daylight.SUN_COLOUR) * daylight.SUN_LIGHT).tolist()
    json.dump(dict(side=SIDE, small=SMALL, mats=[dict(name=n, metres=round(m, 3), mean=c, wear=stuff.WEAR.get(n, (0, 0, 0))) for n, m, c, _ in L], sun=daylight.sun_dir().tolist(), power=power, exposure=daylight.EXPOSURE, haze=[daylight.HAZE, *map(float, daylight.AIR), *map(float, daylight.AIR_SUN)], sky=dict(low=-180 / 64, high=90., least=lo, stops=float(np.log2(hi / lo))), **kit), open(f"{DATA}/once/index.json", "w"), separators=(",", ":"))
    size = lambda f: os.path.getsize(f"{DATA}/once/{f}") / 1e6; F = sorted(os.listdir(f"{DATA}/once")); big = [f for f in F if f.endswith((".c.webp", ".n.webp"))]; pack = [f for f in F if f.endswith(".astc")]
    print(f"{time.time() - t:.0f} s; sharp materials {sum(map(size, big)):.1f} MB in {len(big)} files, packed {sum(map(size, pack)):.1f} MB; the rest", {f: round(size(f), 2) for f in F if f not in big + pack})


if __name__ == "__main__": main()
