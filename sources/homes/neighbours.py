"""What nobody could see in a photo, guessed from the buildings that were seen (read.json).

Houses: each borrows from the read houses most like it, by size, height, pitch, roof and the rules' sort, the near ones before the far ones. All of them together say how old it is: old, middle (1940 to 1980) or new, and a sort of
another age than that is changed. Then dice pick one of them, and its wall, paint and trim go on this house together, as they're somewhere in town. No two painted houses side by side get the same colour.
Tested on 1,522 read houses, each guessed without its own form and those of a quarter of the others (December 29, 2026). Age: right in 68% outside the first map (the rules 44%), 73% on it (67%). The wall: 49% outside (the rules 33%:
they said boards for two in three, and nearly two in three are stucco), 39% on it (38%), and each sort of wall is now as common as it really is. Paint can't be guessed from anything: the commonest, white, is right in 26%, whatever else is known. So it's as often white,
beige or blue as it really is, and no truer. Storeys stay with the rules, which know them as well (74% and 75%).

Shops and offices: the kind's own odds, tipped by the neighbours within some 150 m, the same kind counting four times. Their walls came out right in about 65% (the rules 56%).

What was read, as houses are compared by it, is in alike.json of each place, so that one place can borrow from another."""
import collections

import numpy as np

import read as FORMS

FAR, SAME, OWN, NEXT = 150, 4, .5, 28          # NEXT: so near, in metres, is side by side
WALL = {"drop siding": "drop siding", "bevelled siding": "drop siding", "wide siding": "drop siding", "board and batten": "drop siding", "shingles": "shingles", "fancy shingles": "shingles"}
HOUSES = set(FORMS.HOUSES) | {"upper storey"}
BLOCKS = {"old shops", "shops", "brick hotel", "offices", "new offices", "brick and glass", "sixties flats", "new flats", "hotel", "low hall"}


SHARP = 1.5          # how much dice lean to the likeliest age, where they pick it. In the newest tiles 67% of the read houses are from 1940 to 1980: 1.5 makes 69%, and is right for 60%; 2 is right for 66%, but makes 77%, and streets get dull
AGE = {"stucco box": "middle", "new duplex": "new"}; FROM = {"middle": "stucco box", "new": "new duplex"}
BACK = [(3.6, "worker's cottage"), (5.6, "edwardian cottage"), (99, "foursquare")]          # what an old house is by its height, if the rules took it for a later one


def shape(h, rule):
    """What houses are compared by."""
    x, z = np.array(h["outline"]).T; a = abs(float(np.dot(x, np.roll(z, 1)) - np.dot(z, np.roll(x, 1)))) / 2; roof = h.get("roof") or []; roof = roof if isinstance(roof, list) else [roof]
    return [round(float(x.mean()), 1), round(float(z.mean()), 1), round(a, 1), round(h["top"] - h["ground"], 2), round(h.get("ridge", h["top"]) - h["top"], 2), int(any(isinstance(r, dict) and r.get("is") == "hip" for r in roof)), int(not roof), rule]


def alike(out, forms, rules):
    """The read houses, as alike.json keeps them."""
    return [[h["id"], *shape(h, rules.get(h["id"], h["type"])), {k: f[k] for k in ("age", "wall", "colour", "trim") if k in f and k not in f.get("not agreed", [])}] for h in out if (f := forms.get(h["id"])) and rules.get(h["id"], h["type"]) in HOUSES and h["type"] in HOUSES and f.get("sure") != 0]


def houses(out, forms, rules, others, sorts=True, mixed=False):
    """others: alike.json of this place and of the others. sorts=False: a house keeps the sort of the rules and the wall that goes with it, and only borrows paint and trim, from houses of the age of its sort. mixed: dice pick its age by the odds, and not always the likeliest: right a little less often, but as many cottages, plain boxes and new houses as there really are."""
    n = collections.Counter(); mine = [h for h in out if h["type"] in HOUSES and "as" not in h]
    if len(others) < 50: return n
    V = lambda q: np.array([[np.log(max(s[2], 1)) / .35, s[3] / 1.2, s[4] / 1.5, 2 * s[5], 2 * s[6]] for s in q], float)
    O = [q[1:9] for q in others]; F = [q[9] for q in others]; S = [shape(h, rules.get(h["id"], h["type"])) for h in mine]; OV, SV = V(O), V(S); OP, SP = (np.array([q[:2] for q in Q], float) for Q in (O, S)); sort = np.array([q[7] for q in O]); num = np.array([q[0] for q in others])
    ages = np.array([f.get("age", "") for f in F]); walls = np.array([f.get("wall", "") for f in F]); paint = np.array([f.get("colour", "") for f in F]); word = {h["id"]: forms[h["id"]].get("colour") for h in mine if h["id"] in forms and "colours" in h}
    usable = np.array([a in FORMS.WALL or a == "smooth" for a in walls]) & np.array([c in FORMS.HEX for c in paint]); beside = [np.argsort(np.hypot(*(SP - p).T))[1:4] for p in SP]
    for j, h in enumerate(mine):
        w = (np.exp(-np.hypot(*(OP - SP[j]).T) / 300) + .05) * np.exp(-((OV - SV[j]) ** 2).sum(1) / 2) * np.where(sort == S[j][7], 3, 1) * (num != h["id"]) + 1e-12; f = forms.get(h["id"], {}); r = np.random.default_rng([h["seed"], int(abs(SP[j][0]) * 10), int(abs(SP[j][1]) * 10)])
        # how old it is
        year = h.get("year"); age = ("old" if year < 1940 else "middle" if year < 1980 else "new") if year else f.get("age") if f.get("sure") != 0 else None; how = "photos"
        if not sorts: age = AGE.get(h["type"], "old")
        if age not in ("old", "middle", "new"):
            t = {a: float(w[ages == a].sum()) for a in ("old", "middle", "new")}; best = max(t, key=t.get); age = best if t[best] > .5 * sum(t.values()) else None; how = "neighbours"
            if mixed: age = list(t)[int(np.searchsorted(np.cumsum([v ** SHARP for v in t.values()]) / sum(v ** SHARP for v in t.values()), np.random.default_rng([h["seed"], int(abs(SP[j][0]) * 10), 7]).random()))]
        if sorts and age and h["known"].get("sort") == "guess" and age != AGE.get(h["type"], "old") and h["type"] not in ("townhouses", "upper storey"):
            h["type"] = FROM.get(age) or next(s for high, s in BACK if S[j][3] < high); h["known"]["sort"] = how; n["another age"] += 1
        # the look of one that was seen
        if "walls" in h and "colours" in h: continue
        k = w * usable * np.where(ages == age, 3, 1)
        if not sorts and h.get("walls") != "brick": k = k * ~np.isin(walls, ["brick", "painted brick"])          # no brick red on boards
        if "walls" in h: like = np.array([FORMS.WALL.get(a, a) == WALL.get(h["walls"], h["walls"]) for a in walls]); k = k * like if (k * like).sum() > 1e-9 else k          # a wall that nobody saw anywhere: then any paint
        near = {word.get(mine[i]["id"]) for i in beside[j] if np.hypot(*(SP[i] - SP[j])) < NEXT} - {None}; other = k * ~np.isin(paint, list(near)) if near else k
        k = other if other.sum() > 1e-9 else k
        if k.sum() <= 0: continue
        q = F[int(min(np.searchsorted(np.cumsum(k / k.sum()), r.random()), len(k) - 1))]; o = FORMS.facts({"wall": q["wall"], "colour": q["colour"], "photos": [0, 0], **({"trim": q["trim"]} if "trim" in q else {})}, h["seed"], 9)
        if sorts and "walls" not in h and "walls" in o: h["walls"] = o["walls"]; h["known"]["walls"] = "neighbours"; n["walls"] += 1
        if "colours" not in h and "colours" in o:
            h["colours"] = o["colours"]; h["known"]["colours"] = "neighbours"; word[h["id"]] = q["colour"]; n["colours"] += 1
            if h.get("walls") == "brick": h["brick"] = o["colours"][0]
    return n


def guess(out, types, forms, colour_of):
    """out: the lines. forms: {id: form} of those that were read. colour_of: the word for a line's colour, if a reader said it."""
    mid = {h["id"]: np.mean(h["outline"], 0) for h in out}; seen = [h for h in out if h["known"].get("walls") == "photos" or h["known"].get("colours") == "photos"]; n = collections.Counter()
    if not seen: return n
    XY = np.array([mid[h["id"]] for h in seen])
    every = [h for h in out if h["type"] in HOUSES | BLOCKS]; at = np.array([mid[h["id"]] for h in every]); word = dict(colour_of)
    for h in out:
        t = h["type"]
        if t not in BLOCKS or "as" in h: continue
        kind = BLOCKS; d = np.hypot(*(XY - mid[h["id"]]).T); close = [(float(np.exp(-d[i] / FAR)) * (SAME if seen[i]["type"] == t else 1), seen[i]) for i in np.where(d < 4 * FAR)[0] if seen[i]["type"] in kind and seen[i]["id"] != h["id"]]
        if len(close) < 3: continue
        r = np.random.default_rng([h["seed"], int(abs(mid[h["id"]][0]) * 10), int(abs(mid[h["id"]][1]) * 10)])
        def pick(odds):
            k = sorted(odds.items()); w = np.array([v for _, v in k]) ** 1.5; return k[int(np.searchsorted(np.cumsum(w / w.sum()), r.random()))][0]          # a little surer than the plain odds, as the most likely is right most often
        if "walls" not in h and kind is BLOCKS:
            odds = collections.Counter(); own = types[t].get("walls", []); z = sum(w for _, w in own) or 1
            for w, q in close:
                if q.get("walls") and q["known"].get("walls") == "photos": odds[WALL.get(q["walls"], q["walls"])] += w
            s = sum(odds.values())
            if s > .3:
                odds = collections.Counter({k: v / s for k, v in odds.items()})
                for k, w in own: odds[WALL.get(k, k)] += OWN * w / z
                w = pick(odds)
                if w not in {WALL.get(k, k) for k, _ in own[:1]} or w != "drop siding": h["walls"] = w; h["known"]["walls"] = "neighbours"; n["walls"] += 1
        if "colours" not in h and "brick" not in h:
            odds = collections.Counter(); trims = collections.Counter(); brick = h.get("walls") == "brick" or "walls" not in h and types[t].get("walls", [[""]])[0][0] == "brick"
            for w, q in close:
                c = colour_of.get(q["id"])
                if c and (q.get("walls") == "brick") == brick: odds[c] += w; trims[forms[q["id"]].get("trim")] += w
            if not brick:
                e = np.hypot(*(at - mid[h["id"]]).T)
                for i in np.argsort(e)[1:4]:
                    if e[i] < NEXT: odds.pop(word.get(every[i]["id"]), None)
            if len(odds) > 1:
                c = word[h["id"]] = pick(odds); trims.pop("?", None); trims.pop(None, None); f = {"wall": "brick" if brick else "stucco", "colour": c, "photos": [0, 0], **({"trim": pick(trims)} if trims else {})}; o = FORMS.facts(f, h["seed"], 9)
                h["colours"] = o["colours"]; h["known"]["colours"] = "neighbours"; n["colours"] += 1
                if brick: h["brick"] = o["brick"]
        if kind is BLOCKS and h.get("shops"):
            for k in ("awning", "arched"):
                v = [(w, bool(q.get(k))) for w, q in close if q["id"] in forms and forms[q["id"]].get(k) in (True, False)]
                if k not in h and (k != "arched" or h["top"] - h["ground"] < 21) and len(v) > 2 and r.random() < sum(w for w, x in v if x) / sum(w for w, _ in v): h[k] = True; h["known"][k] = "neighbours"; n[k] += 1
    return n
