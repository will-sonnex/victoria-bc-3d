# The engine

Turns a plain description of a place into buildings, ground and pictures. It knows no place: everything about one is data, in a folder of its own. [How it fits together](../docs/HOW-IT-FITS.md) is the page to read first.

| | |
|---|---|
| `check.js` | the format, and what's wrong with a description. A word it doesn't know is a mistake |
| `expand.js` | a line into a whole building, always the same one |
| `place.js` | opens a place: which tiles it has, and which sorts of houses |
| `sorts/` | those sorts, and the kinds of trees and cars |
| `lines.js`, `lines.py` | read and write lists of houses |
| `plan.py`, `ground.py` | the ground into triangles |
| `height.js` | how high the ground is |
| `hands/toon*.js`, `hands/tile.js` | the cartoon: plain JavaScript that needs no browser |
| `hands/real*.js` | as in life |
| `hands/cook.js` | makes a tile on a device out of a small recipe |
| `hands/soft.py`, `beside.py`, `light/` | light, worked out beforehand |
| `parts/` | shapes of trees and small things that the light needs |
| `kit/` | shapes, materials, words, the parts of a building |
| `player/town.js`, `player/flat.js` | shows a tile in a browser |
| `tools/walk.mjs` | builds a place and lets you walk in it, again each time you save |
| `tools/see.mjs` | a picture from any spot, without a screen |
| `tools/check.mjs` | goes over a whole place and says what's wrong |
| `tools/bake.sh`, `tools/sheet.sh` | many tiles, with light, and pictures of them |

**Python:** `requirements-small.txt` (numpy, shapely) is enough for `walk.mjs`. `requirements.txt` is everything, for light and materials.

**Tests:** `npm test` here, nothing to install. `PLACES=../places/victoria npm test` also makes sure that no name from there is in here.

**Pictures of a tile from the shell**, with light (needs all of `requirements.txt`, and Playwright), from the folder above:

    sh engine/tools/bake.sh places/pebble-bay OUT 0_0
    sh engine/tools/sheet.sh OUT CAMERAS PICTURES 0_0      # CAMERAS/0_0.json: { "the shops": [[196, 6.6, 206], [236, 7, 190], 72] }: from, to, how wide

**What a second city will run into:** the colours of stones and bricks in `kit/stuff.py` are those of one place, cars drive on the right, words are Latin letters, and walls are upright.
