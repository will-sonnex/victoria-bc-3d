"""The short lines of a place, as engine/lines.js reads them: a file for each tile, PLACE/houses/I_K.json. A building is in the tile its first corner is in. If the place has no such tile, as at its edge, in the one its middle is in, or the nearest to that."""
import glob
import json
import os


def tile_of(outline, size, first, there):
    """Which tile a building belongs to. there: the names of all tiles there are."""
    at = lambda p: tuple(int((p[k] - first[k]) // size) for k in (0, 1)); t = at(outline[0])
    if not there or "%d_%d" % t in there: return "%d_%d" % t
    m = at([sum(p[k] for p in outline) / len(outline) for k in (0, 1)]); return min(there, key=lambda n: (sum((int(v) - m[k]) ** 2 for k, v in enumerate(n.split("_"))), n))


def tiles_of(place):
    return {os.path.basename(f)[:-5] for f in glob.glob(f"{place}/tiles/*_*.json")}


def lines(place, tiles=None):
    """All of them, or only those of some tiles."""
    names = [f for f in sorted(glob.glob(f"{place}/houses/*_*.json"))]; return [h for f in names if tiles is None or os.path.basename(f)[:-5] in tiles for h in json.load(open(f))["houses"]]


def write(place, houses, sources, size, first, only=None):
    """Writes the files of these tiles again (all, if only is None), and leaves the others alone."""
    os.makedirs(f"{place}/houses", exist_ok=True); by, there = {}, tiles_of(place)
    for h in houses: by.setdefault(tile_of(h["outline"], size, first, there), []).append(h)
    for f in glob.glob(f"{place}/houses/*_*.json"):
        t = os.path.basename(f)[:-5]
        if t not in by and (only is None or t in only): os.remove(f)
    json.dump(sources, open(f"{place}/houses/sources.json", "w"), indent=1, ensure_ascii=False)
    for t, l in by.items():
        with open(f"{place}/houses/{t}.json", "w") as w: w.write('{"units": "metres; x east, y up, z south, from the middle of a game\'s map", "tile": "' + t + '",\n"houses": [\n' + ",\n".join(json.dumps(h, ensure_ascii=False, separators=(",", ":")) for h in l) + "\n]}\n")
    return {t: len(l) for t, l in by.items()}
