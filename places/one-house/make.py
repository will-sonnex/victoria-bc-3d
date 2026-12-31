"""`python places/one-house/make.py`: writes the smallest place there can be. docs/YOUR-STREET.md goes through it line by line, and on from there."""
import json
import os

os.chdir(os.path.dirname(os.path.abspath(__file__)))
rect = lambda x0, z0, x1, z1: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]          # corners of a rectangle, seen from above: x to the east, z to the SOUTH

# ---- the ground: how high it is every 5 m, and what lies where
hill = lambda x, z: 10
heights = {"west": 0, "north": 0, "every": 5, "rows": [[hill(x * 5, z * 5) for x in range(81)] for z in range(81)]}
surfaces = [
    {"id": "north lawn", "is": "grass", "up": .12, "rings": [rect(0, 0, 400, 193)]},
    {"id": "north walk", "is": "sidewalk", "up": .12, "rings": [rect(0, 193, 400, 195.5)]},
    {"id": "the street", "is": "road", "rings": [rect(0, 195.5, 400, 204.5)]},
    {"id": "south walk", "is": "sidewalk", "up": .12, "rings": [rect(0, 204.5, 400, 207)]},
    {"id": "south lawn", "is": "grass", "up": .12, "rings": [rect(0, 207, 400, 400)]},
]
kerbs = [{"id": "north kerb", "way": [[0, 195.5], [400, 195.5]], "high": .12}, {"id": "south kerb", "way": [[400, 204.5], [0, 204.5]], "high": .12}]          # the way one goes with the road on the right

# ---- what stands on it
houses = [{"id": "house 1", "type": "craftsman", "seed": 1, "outline": rect(190, 172, 200, 185)[::-1], "foot": 9.6, "ground": 10.7, "top": 13.8, "front": 0, "known": {"outline": "made up", "heights": "made up"}}]
trees = [[1, 208, 187, 8, 2.6, "maple"]]          # number, x, z, how high, how wide its crown is from the middle, kind
things = [{"id": "lamp 1", "is": "street light", "at": [184, 194.6], "turned": 0}]

made = {"tile": "0_0", "known": {"everything": "made up"}, "units": "metres", "heights": heights, "water": {"up": .2}, "surfaces": surfaces, "kerbs": kerbs, "trees": trees, "things": things, **{k: [] for k in ("bridges", "paint", "hedges", "wires", "walls", "fences", "steps", "trails")}}
for folder, d in (("tiles", made), ("houses", {"units": "metres", "tile": "0_0", "houses": houses})):
    os.makedirs(folder, exist_ok=True); json.dump(d, open(f"{folder}/0_0.new", "w")); os.replace(f"{folder}/0_0.new", f"{folder}/0_0.json")          # only once it's whole: somebody may be reading
json.dump({"made up": "guessed: made up, like everything here"}, open("houses/sources.json", "w"))
print("houses:", len(houses), "trees:", len(trees))
