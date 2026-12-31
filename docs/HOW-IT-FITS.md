# How it fits together

![Open maps and people's eyes go into a description. The engine turns it into buildings and ground. Two renderers draw those, and the explorer shows them](pictures/how-it-fits.svg)

**Arrows only go one way.** A description knows nothing of engines or drawing. The engine knows no city: a test looks for the names of places in it. The renderers know no house by name. So any of them can be changed, or thrown away, without touching what's to its left.

## 1. The description

A folder of JSON. The world is cut into tiles of 400 m; metres everywhere; x east, y up, **z south**.

| File | What's in it |
|---|---|
| `place.json` | its name, where on earth it is, its credits. Which tiles there are is what lies in `tiles/` |
| `tiles/I_K.json` | the ground: heights every 5 m, and what lies on it as flat outlines (`road`, `sidewalk`, `grass`), kerbs, paint, trees, benches, lamps |
| `houses/I_K.json` | ordinary buildings, **one line each** |
| `buildings/ID.json` | landmarks, each described in full: every row of windows, every dome |
| `types.json`, `kinds.json` | what a "craftsman" or an "arbutus" is, as rules. They come with the engine (`engine/sorts/`), and a place may have its own |

[DESCRIBING.md](DESCRIBING.md) is the exact format, and `engine/check.js` the program that knows it.

## 2. The engine

- **`engine/expand.js` makes a line into a building.** What the line says wins. What it doesn't say comes from its type, and what the type leaves open is thrown with dice by the building's id. So the same line gives the same house on any device, every time, and nothing has to be stored.
- **`engine/plan.py`** cuts the ground into triangles, with round corners, kerbs and paint.
- **`engine/height.js`** says how high the ground is anywhere.

## 3. Two renderers

Each is a "hand" that gets the same full description, and builds shapes its own way.

| | The cartoon | As in life |
|---|---|---|
| Where | `engine/hands/toon*.js` | `engine/hands/real*.js`, and `explorer/player/` |
| A window | a frame, one flat pane, a white streak | sashes, sill, putty, a curtain, a reflection |
| Colour | brighter than the fact, by rule | the fact, with weather on it |
| Light | soft, stored in the corners | a field of light through each tile, four shadow maps, mirrors |
| Made for | a tablet: 200,000 triangles a view | a computer with a graphics chip |

Neither uses a 3D library: they write WebGL 2 themselves.

## 4. The explorer

A page without a framework. Descriptions travel (some 40 kB a tile), and shapes are made on your device by workers, finer as you come closer. [explorer/README.md](../explorer/README.md) says how to build one.

## Where to begin, if you want to change something

| You'd like to... | Look at |
|---|---|
| see what a word does | `places/one-house/make.py`, with `walk.mjs` running |
| add a sort of house | `engine/sorts/types.json` |
| change how the cartoon draws porches | `engine/hands/toon_house.js` |
| write a third renderer | `engine/hands/tile.js`: everything a tile needs, in order |
| put in your own city | `sources/README.md` |
