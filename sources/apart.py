"""`python sources/apart.py PLACE [PLACE ...]`: no two things stand in one another. Cities' lists have some twice, and give a trash can the spot of the bench or lamp it belongs to. What's there twice stays once, the first one, and a can or bike rack moves to the side of what it's in. Changes the tiles of PLACE. Running it again changes nothing."""
import collections
import glob
import json
import math
import re
import sys

LONG = {"bench": .95, "bin": .35, "bike rack": .5, "street light": .2, "lamp post": .2, "globe lamp": .25, "utility pole": .25}          # half as long as it is
SAME = {"bench": .9, "bin": .6, "bike rack": .3, "swings": 1.5, "picnic table": 1, "hydrant": .5, "statue": .5}          # two of a kind can't be closer than this

for place in sys.argv[1:]:
    text = {f: open(f).read() for f in sorted(glob.glob(f"{place}/tiles/*.json"))}; things = [(f, q) for f, v in text.items() for q in json.loads(v)["things"]]; cell = lambda p: (p[0] // 3, p[1] // 3); at = collections.defaultdict(list); gone, moved = collections.Counter(), collections.Counter()
    near = lambda p: [r for a in (-1, 0, 1) for b in (-1, 0, 1) for r in at[cell((p[0] + 3 * a, p[1] + 3 * b))]]; far = lambda p, r: math.dist(p, r["at"])
    # two back to back are two
    twice = lambda q, r: r["is"] == q["is"] and (far(q["at"], r) < .06 and abs(q.get("turned", 0) - r.get("turned", 0)) < 1 or q["is"] in SAME and far(q["at"], r) < SAME[q["is"]] and not (far(q["at"], r) > .5 and abs(abs(q.get("turned", 0) - r.get("turned", 0)) - 180) < 40))

    def cut(f, q, new=None):
        v, n = re.subn(r'(,\s*)?\{"id": ?"' + re.escape(q["id"]) + r'"[^{}]*\}' + ("" if new else r"(?(1)|\s*,\s*)?"), lambda m: (m[1] or "") + new if new else "", text[f], count=1); assert n == 1, (f, q["id"]); text[f] = v

    small = lambda q: q["is"] in ("bin", "bike rack")
    for f, q in sorted(things, key=lambda t: small(t[1])):          # what may move comes last
        if any(twice(q, r) for r in near(q["at"])): cut(f, q); gone[q["is"]] += 1; continue
        if small(q):
            clash = lambda p: next((r for r in near(p) if r["is"] in LONG and far(p, r) < (LONG[r["is"]] + LONG[q["is"]] if r["is"] == "bench" and q["is"] == "bin" else .45)), None)
            r = clash(q["at"])
            if r:
                a, d = math.radians(r.get("turned", 0)), LONG[r["is"]] + LONG[q["is"]] + .15; spots = [[round(r["at"][0] + s * m * d * math.cos(a), 2), round(r["at"][1] - s * m * d * math.sin(a), 2)] for m in (1, 1.6) for s in (1, -1)]; p = next((p for p in spots if not clash(p)), None)
                if p: q = {**q, "at": p}; s = json.dumps(q, ensure_ascii=False); cut(f, q, s if '"id": "' in text[f][:4000] else json.dumps(q, separators=(",", ":"), ensure_ascii=False)); moved[q["is"]] += 1
        at[cell(q["at"])].append(q)
    n = 0
    for f, v in text.items():
        json.loads(v)
        if v != open(f).read(): open(f, "w").write(v); n += 1
    print(f"{place}: {n} tiles. Twice there: {dict(gone)}. Moved aside: {dict(moved)}")
