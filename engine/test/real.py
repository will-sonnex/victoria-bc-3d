"""`python -m engine.test.real`: does the realistic hand draw the made-up house, at each detail, in numbers only?"""
import os

import numpy as np

from ..hands import real
from ..kit.mesh import Now, Scene

d = real.load(os.path.join(os.path.dirname(__file__), "houses", "made-up.json")); last = 1e9
for Now.detail in (2, 1, 0):
    s = Scene(); real.Building(d).build(s); data = [i["mesh"].data() for i in s.items]; n = sum(len(x[0]) for x in data)
    assert data and all(np.isfinite(a).all() for x in data for a in x[:4]) and n < last, "wrong at detail %d" % Now.detail
    last = n; print("detail", Now.detail, n, "corners")
