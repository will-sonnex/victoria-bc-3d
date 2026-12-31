"""`python sources/order.py PLACE`, a late step of fetch.sh: numbers streets and junctions by where they are, so that PLACE/streets.json comes out the same whichever lot was made first."""
import json
import sys

f = f"{sys.argv[1]}/streets.json"; D = json.load(open(f)); J = {n: i for i, n in enumerate(sorted(D["junctions"], key=lambda n: (D["junctions"][n], int(n))))}
D["junctions"] = {str(i): D["junctions"][n] for n, i in J.items()}
for k, name in (("streets", "street"), ("walks", "walk")):
    D[k].sort(key=lambda q: (q["way"], q.get("name", ""))); D[k] = [{**q, "id": f"{name} {i}", "from": J[str(q["from"])], "to": J[str(q["to"])]} for i, q in enumerate(D[k])]
dump = lambda v: json.dumps(v, separators=(",", ":"), ensure_ascii=False)
with open(f, "w") as w: w.write("{\n" + ",\n".join(f' "{n}": ' + ("[\n  " + ",\n  ".join(map(dump, v)) + "\n ]" if n in ("streets", "walks") and v else dump(v)) for n, v in D.items()) + "\n}\n")
