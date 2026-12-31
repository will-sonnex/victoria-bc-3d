"""`python sources/homes/apply.py PLACE [TILE ...]`: for tiles that sources/make.py made: puts what readers saw (PLACE/read.json) into their lines of houses, and everything nobody saw borrows from the read houses most like it, there and in the
other places (neighbours.py). Run make.py first, as it writes the lines afresh: on lines that have this already it stops."""
import collections
import glob
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__)); LAB = f"{HERE}/../.."; sys.path[:0] = [HERE, LAB]; PLACE = os.path.join(LAB, sys.argv[1])
import neighbours  # noqa: E402
import read as FORMS  # noqa: E402

TYPES = json.load(open(f"{LAB}/engine/sorts/types.json"))["types"]; READ = json.load(open(f"{PLACE}/read.json")) if os.path.exists(f"{PLACE}/read.json") else {}; READ.pop("why", None)
ONLY = sys.argv[2:]; files = {f: json.load(open(f)) for f in sorted(glob.glob(f"{PLACE}/houses/*_*.json")) if not ONLY or os.path.basename(f)[:-5] in ONLY}; every = [h for d in files.values() for h in d["houses"]]; n = collections.Counter()
if any(v in ("photos", "neighbours") for h in every for v in h["known"].values()): raise SystemExit("these lines have it already: make them afresh first (sources/make.py)")
out = [h for h in every if h["known"].get("sort") != "plain"]; formed, rules = {}, {h["id"]: h["type"] for h in out}          # plain: shut places, which stay outlines on purpose
for h in out:
    f = READ.get(h["id"][6:]); high = h["top"] - h["ground"]
    if not f or h["type"] == "shed" or high > 25 and f.get("windows") == "none": continue
    s = FORMS.sort(f.get("kind"), h["type"], f, high); formed[h["id"]] = f; n["read"] += 1
    if s != h["type"]: h["type"] = s; h["known"]["sort"] = "photos"; n["another sort"] += 1
    for k, v in FORMS.facts(f, h["seed"], high, s in FORMS.HOUSES).items():
        if k != "balconies" or TYPES.get(s, {}).get("deck"): h[k] = v; h["known"][k] = "photos"
    if h.get("shops") and f.get("shops") is False and f.get("sure") == 2: del h["shops"]; h["known"].pop("shops", None); n["no shops"] += 1
ids = {h["id"] for h in every}; like = neighbours.alike(out, formed, rules) + ([q for q in json.load(open(f"{PLACE}/alike.json"))["read"] if q[0] not in ids] if ONLY and os.path.exists(f"{PLACE}/alike.json") else [])          # with those of the tiles that stay as they are
with open(f"{PLACE}/alike.json", "w") as w: w.write('{\n"why": "the houses that were read, as neighbours.py compares others with them: number, x, z, area, height, how much higher its ridge is, hipped, no roof fitted, the rules\' sort, and what was seen. Only from apply.py",\n"read": [\n' + ",\n".join(map(json.dumps, like)) + "\n]}\n")
for f in sorted(glob.glob(f"{LAB}/places/*/alike.json")):
    if os.path.realpath(f) != os.path.realpath(f"{PLACE}/alike.json"): like += json.load(open(f))["read"]
print(dict(n), "| houses like those that were seen:", dict(neighbours.houses(out, formed, rules, like, mixed=True)))
print("shops and blocks:", dict(neighbours.guess(out, TYPES, formed, {i: f["colour"] for i, f in formed.items() if f.get("colour") in FORMS.HEX})))
s = json.load(open(f"{PLACE}/houses/sources.json")); s.update(photos="seen: in street photos", neighbours="guessed: like what was seen in photos of the buildings near it"); json.dump(s, open(f"{PLACE}/houses/sources.json", "w"), indent=1)
dump = lambda v: json.dumps(v, ensure_ascii=False, separators=(",", ":"))
for f, d in files.items():
    with open(f, "w") as w: w.write("{\n" + ",\n".join(f' "{k}": ' + ("[\n  " + ",\n  ".join(map(dump, v)) + "\n ]" if k == "houses" and v else dump(v)) for k, v in d.items()) + "\n}\n")
print("houses without a colour:", sum("colours" not in h for h in out if h["type"] in FORMS.HOUSES))
