"""What the forms say (one for each street front that somebody read from photos, in plain words, with the numbers of the photos), turned into the words of a building's line.
What was measured wins: storeys only count if the measured height has room for them. seen.json, looked up by hand, wins over all of this."""
import colorsys

HEX = {"white": "#dddad0", "cream": "#d6cba8", "light grey": "#c3c1bb", "grey": "#97968f", "dark grey": "#5c5d5c", "beige": "#c4b394", "brown": "#7b5847", "red": "#8a4a3c", "pink": "#c79a8c", "orange": "#b9784f", "yellow": "#c9b06c", "green": "#7f9276", "blue": "#6f8795", "purple": "#7d6c84", "black": "#35373a"}
TRIM = {k: v for k, v in {**HEX, "white": "#ebe9e1", "blue": "#5f7d99"}.items() if k not in ("pink", "orange", "yellow", "purple")}
WALL = {"boards": "drop siding", "shingles": "shingles", "brick": "brick", "painted brick": "brick", "stucco": "stucco", "concrete": "concrete", "wood": "drop siding", "metal or panels": "panels"}
OLD, NEW, FLATS = ("old shops", "brick hotel"), ("shops", "offices", "new offices", "brick and glass", "tower", "glass tower"), ("sixties flats", "new flats", "hotel", "brick and glass", "glass tower", "tower")
HOUSES = ("queen anne cottage", "queen anne house", "edwardian cottage", "foursquare", "craftsman", "italianate", "worker's cottage", "mansard house", "stucco box", "new duplex", "townhouses")


def shade(word, seed):
    """The colour of a word, a little lighter or darker, warmer or cooler from house to house, or a street looks painted from one pot."""
    r, g, b = (int(HEX[word][i:i + 2], 16) / 255 for i in (1, 3, 5)); h, l, s = colorsys.rgb_to_hls(r, g, b); a, c = (seed % 17) / 16 - .5, (seed // 17 % 13) / 12 - .5
    return "#" + "".join(f"{round(max(0, min(1, v)) * 255):02x}" for v in colorsys.hls_to_rgb((h + c * .015) % 1, l * (1 + a * .12), s))


def sort(kind, now, f, high=0):
    """Its sort, if what was seen can't be what the rules say."""
    shops = f.get("shops") is True; n = f.get("storeys") if isinstance(f.get("storeys"), (int, float)) else 2
    if kind == "old block" and now not in OLD: return "old shops"
    if kind == "newer block" and now not in NEW: return "shops" if shops and n < 4 else "new offices" if f.get("wall") in ("glass", "metal or panels") else "offices"
    if kind == "flats or hotel" and now not in FLATS: return "new flats" if f.get("wall") == "brick" else "sixties flats"
    if kind in ("house or row houses", "row houses", "house") and now not in HOUSES: return "townhouses"
    if kind == "other" and now in OLD + NEW + FLATS and high <= 16 and n < 3: return "low hall"          # a hall has two storeys at most; what's higher stays what the rules say
    return now


def facts(f, seed, high, house=False):
    """house: a house in a garden. There one reading only counts if the reader was fairly sure, as light and leaves fool the eye. On 83 houses two readers agreed on the colour in 66, where the rules had 33."""
    o = {}; open_ = f.get("not agreed", []) if house and len(f["photos"]) > 2 else [];          # else the surer reader counts: still right more often than any rule
    f = {k: v for k, v in f.items() if k not in open_ or k == "windows"}; sure = len(f["photos"]) > 1
    w, c = f.get("wall"), f.get("colour")
    if house and not sure and f.get("sure", 1) in (0, "?"): w = c = None
    if w in WALL: o["walls"] = WALL[w]
    if w == "smooth": o["walls"] = "panels" if f.get("age") == "new" and f.get("kind") == "newer block" else "stucco"          # plaster, concrete or panels: nobody can tell from the street
    if w == "stone": o["walls"] = "pale stone" if c in ("white", "cream", "light grey", "beige") else "stone"
    if c in HEX and w != "glass":
        q = shade(c, seed); light = sum(int(q[i:i + 2], 16) for i in (1, 3, 5)) > 480; o["colours"] = [q, TRIM.get(f.get("trim")) or ("#e2ddd0" if light else "#d2cbbb"), ("#42484a", "#4d4a42", "#3e4448", "#4a3f38")[seed % 4]]
        if o.get("walls") == "brick": o["brick"] = q
    n = f.get("storeys")
    if isinstance(n, (int, float)) and 2.7 <= high / max(n, 1) <= (5.8 if n < 4 else 5): o["storeys"] = int(n)
    if f.get("windows") == "pairs": o["pairs"] = .9
    if f.get("windows") == "bands" or f.get("wall") == "glass": f.pop("arched", None)          # bands of glass have no round tops: that's an arch at the door
    for k in ("arched", "awning"):
        if f.get(k) is True: o[k] = True
    if house and sure:
        if f.get("porch") in ("none", "small", "full"): o["porch"] = f["porch"]
        if f.get("bay") in (True, False): o["bay"] = f["bay"]
        if f.get("dormer") is False: o["dormers"] = 0
    if f.get("balconies") in (True, False): o["balconies"] = f["balconies"]          # gather.py keeps it for types that have some
    if f.get("shutters") in HEX: o["shutters"] = HEX[f["shutters"]]
    return o
