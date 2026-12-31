"""The light of one evening, and how a picture is made of light: where the sun is, the air, and the curve from light to colours. No drawing, and nothing of Blender's."""
import math

import numpy as np

# where the sun is: from north, clockwise, and how high. A July evening, a good hour before it sets
SUN = (289.0, 17.0)
SUN_LIGHT, SUN_COLOUR = 46.0, (1.0, .75, .49)
SKY = 1.0
AXES = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)


def sun_dir():
    """Towards the sun, in our own axes (x east, y up, z south)."""
    a, h = map(math.radians, SUN)
    return np.array([math.sin(a) * math.cos(h), math.sin(h), -math.cos(a) * math.cos(h)])


EXPOSURE = .115


def tone(x, exposure=None):
    """The curve of a film: a soft shoulder, colours that pale as they get bright, and a little contrast."""
    x = np.maximum(x, 0) * (exposure or EXPOSURE)
    A = np.array([[.842479, .0784336, .0792237], [.0423282, .878468, .0791661], [.0423756, .0784336, .879142]])
    B = np.array([[1.19688, -.0980209, -.0990297], [-.0528969, 1.15190, -.0989612], [-.0529716, -.0980435, 1.15107]])
    v = x @ A.T
    v = np.clip((np.log2(np.maximum(v, 1e-10)) + 12.47393) / 16.5, 0, 1)
    v2 = v * v; v4 = v2 * v2
    v = 15.5 * v4 * v2 - 40.14 * v4 * v + 31.96 * v4 - 6.868 * v2 * v + .4298 * v2 + .1191 * v - .00232
    l = (v @ np.array([.2126, .7152, .0722]))[..., None]
    v = np.maximum(v, 0) ** 1.22
    l = (v @ np.array([.2126, .7152, .0722]))[..., None]
    v = l + 1.14 * (v - l)
    return np.clip(v @ B.T, 0, 1)


def read(exr):
    """The light, and how far away it is."""
    import OpenEXR
    with OpenEXR.File(exr, separate_channels=True) as f:
        c = {k: v for p in f.parts for k, v in p.channels.items()}
        a = np.dstack([next(c[k].pixels for k in c if k.endswith("Combined." + q)) for q in "RGB"]).astype("f4")
        z = next((c[k].pixels for k in c if "Depth" in k), None)
    return np.nan_to_num(a), z


HAZE = 15000.


def haze(a, z, eye, look, fov):
    """Air, seen through a lot of it: the same sums as in a game."""
    from scipy.ndimage import median_filter
    z = median_filter(z, 5)                                    # wires have no single distance: they take that of what's round them
    h, w = z.shape
    f = np.array(look, float) - eye; f /= np.linalg.norm(f)
    r = np.cross(f, [0, 1, 0]); r /= np.linalg.norm(r); u = np.cross(r, f)
    t = math.tan(math.radians(fov) / 2)
    y, x = (1 - (np.arange(h) + .5) / h * 2) * t, ((np.arange(w) + .5) / w * 2 - 1) * t * w / h
    d = f + r * x[None, :, None] + u * y[:, None, None]
    d /= np.linalg.norm(d, axis=2, keepdims=True)
    k = 1 - np.exp(-np.minimum(z, 60000) / HAZE)
    k = np.where(z > 50000, 0, k)[..., None]
    return a * (1 - k) + air(d) * k


def air(d):
    m = np.maximum(d @ sun_dir(), 0)[..., None]
    return np.array(AIR) + np.array(AIR_SUN) * m ** 5


AIR, AIR_SUN = (8.0, 9.4, 10.6), (15., 12.5, 8.)


def develop(exr, png, exposure=None, cam=None):
    from PIL import Image
    a, z = read(exr)
    if cam is not None and z is not None: a = haze(a, z, *cam)
    if exposure == "camera":                                    # as a camera does it: by the middle of all that's in the picture, the sky less. Never so far that night is day
        l = a @ np.array([.2126, .7152, .0722]); low = l[l.shape[0] // 3:]; exposure = EXPOSURE * float(np.clip(1.5 / max(np.exp(np.log(np.maximum(low, 1e-3)).mean()), 1e-3), 1, 4))
    Image.fromarray((tone(a, exposure) * 255 + .5).astype("u1")).save(png)
