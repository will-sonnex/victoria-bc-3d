"""The sky as one picture all round: an evening sky (sky.npz), with thin clouds worked out here. `python -m engine.kit.sky CACHE CACHE/sky.png`. The first column looks a quarter turn west of north; rows go up."""
import math
import os
import sys

import numpy as np

from . import daylight
from .mesh import rng

W, H = 4096, 2048


def clear():
    """The evening sky without clouds, 512 x 1024. sky.npz has it as logarithms at a quarter of that: made once with Blender's sky (blender/sky.py), so that nobody else needs that"""
    from scipy.ndimage import zoom
    a = np.exp2(np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), "sky.npz"))["sky"].astype("f4") / 4096 - 9)      # only what's over the horizon
    up = np.stack([zoom(np.concatenate([a[:, -2:, k], a[..., k], a[:, :2, k]], 1), 4, order=1, grid_mode=True, mode="nearest")[:, 8:-8] for k in range(3)], 2); return np.concatenate([np.repeat(up[:1], 256, 0), up])


def noise(seed, x, y, octaves=6, gain=.5):
    """Noise on a plane without an end."""
    r = rng("sky", seed)
    G = r.random((256, 256))
    out, a, f = 0, 1, 1.
    for _ in range(octaves):
        X, Y = x * f, y * f
        i, j = np.floor(X).astype(int), np.floor(Y).astype(int)
        u, v = X - i, Y - j
        u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
        g = lambda a_, b_: G[a_ & 255, b_ & 255]
        out = out + a * ((g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v)
        a *= gain; f *= 2.03; X, Y = X + 17.1, Y + 5.3
    return out * (1 - gain) / (1 - gain ** octaves)


def make(folder):
    from scipy.ndimage import zoom
    a = clear()
    a = np.stack([zoom(np.concatenate([a[:, -4:, k], a[..., k], a[:, :4, k]], 1), (H / 512, W / 1024), order=1)[:, 16:-16] for k in range(3)], 2)[:H, :W]
    az = ((np.arange(W) + .5) / W - .25) * 2 * np.pi
    el = ((np.arange(H) + .5) / H - .5) * np.pi
    az, el = np.meshgrid(az, el)
    d = np.stack([np.sin(az) * np.cos(el), np.sin(el), -np.cos(az) * np.cos(el)], 2)
    sun = daylight.sun_dir()
    mu = d @ sun
    up = np.maximum(d[..., 1], .004)
    # high thin clouds, drawn out by the wind
    t = 8 / (up + .06)
    x, z = d[..., 0] * t, d[..., 2] * t
    q = math.radians(35)
    u, v = x * math.cos(q) + z * math.sin(q), -x * math.sin(q) + z * math.cos(q)
    w1, w2 = noise(1, u * .05, v * .05, 3), noise(2, u * .05 + 9, v * .05, 3)
    thin = noise(3, u * .055 + 2.2 * w1, v * .28 + 2.2 * w2, 7, .56)
    where = noise(4, u * .022 + 3, v * .03, 3)
    ci = np.clip((thin - .47) * 3.6, 0, 1) ** 1.3 * np.clip((where - .47) * 5, 0, 1)
    ci *= np.clip(d[..., 1] / .05, 0, 1) * .72
    # small heaped ones, low over the hills
    el_, a_ = np.degrees(el), np.degrees(az)
    h = noise(5, a_ * .11, np.zeros_like(a_) + 3, 4) * 8.5 - 1.4
    puff = noise(6, a_ * .42, el_ * .85, 6, .55)
    cu = np.clip((h * .8 - el_ + (puff - .5) * 7) * .55, 0, 1) * np.clip((el_ - 1.2 - 1.2 * noise(7, a_ * .06, a_ * 0, 2)) * 1.6, 0, 1) * np.clip((noise(8, a_ * .035, a_ * 0 + 2, 2) - .42) * 7, 0, 1)
    side = noise(6, a_ * .42 - 1.2 * np.sign(np.sin(np.radians(a_ - daylight.SUN[0]))), el_ * .85 + .5, 6, .55)
    lit = np.clip(.55 + (puff - side) * 3 + el_ * .02, 0, 1.2)
    warm = np.array(daylight.SUN_COLOUR) * daylight.SUN_LIGHT / np.pi
    amb = a[int(H * .75)].mean(0)
    g = .55
    phase = .55 + .9 * (1 - g * g) / (1 + g * g - 2 * g * mu) ** 1.5 * .32
    cc = warm * phase[..., None] * 1.25 + amb * .6
    a = a * (1 - ci[..., None]) + cc * ci[..., None]
    cd = 1.5 * warm * (.12 + .62 * lit * (.55 + .45 * np.clip(-mu, 0, 1)) + .5 * np.clip(mu, 0, 1) ** 6)[..., None] + amb * .75
    a = a * (1 - cu[..., None] * .88) + cd * cu[..., None] * .88
    a = np.where((el < 0)[..., None], a[H // 2 + 2][None] * .5, a)
    out = np.dstack([a, np.ones((H, W), "f4")]).astype("f4")
    np.save(folder + "/sky.npy", out)
    w = np.cos(el) * (np.pi / H) * (2 * np.pi / W)
    lum = out[..., :3]
    print("sky on the ground:", (lum * (w * np.maximum(d[..., 1], 0))[..., None]).sum((0, 1)), "horizon", lum[H // 2 + 30].mean(0), "to the sun", lum[H // 2 + 60, int((daylight.SUN[0] / 360 + .25) % 1 * W)])
    return out


if __name__ == "__main__":
    from PIL import Image
    s = make(sys.argv[1])
    Image.fromarray((daylight.tone(s[H // 2:][::-1][::2, ::2, :3]) * 255).astype("u1")).save(sys.argv[2])
