# Ten things to build

None of them is begun, as far as we know. Each says where to start. Small ones first.

1. **Snow.** White on roofs and lawns, on the tops of hedges and branches, and wet streets. *Begin:* the colours of the ground are one list in `engine/hands/tile.js` (search for `COL`), those of roofs come through `engine/hands/toon_house.js`. What faces up gets white. *See it:* `node engine/tools/see.mjs places/pebble-bay snow.png 260,260,-45,-.4,40`
2. **Autumn.** Maples and cherries in red and yellow, firs as they are, leaves on the sidewalk. *Begin:* `trees` in `engine/sorts/kinds.json` has the colours of each of some forty sorts. A few of them could have a second set.
3. **Night.** Lamps on, windows lit here and there, a moon. *Begin:* `cartoon light` in `places/pebble-bay/place.json` is where the sun stands and what colour the sky has. Then `engine/player/flat.js`, which draws the sky and the shadows. Which windows are lit: dice by the window's id, so that it's the same each night.
4. **Your own street.** *Begin:* [YOUR-STREET.md](YOUR-STREET.md), half an hour.
5. **Sorts of houses from where you live.** Row houses, a farm, a block of flats from Vienna, a tea house. *Begin:* `engine/sorts/types.json`, a copy of the closest sort, and one house of it in `places/pebble-bay/make.py`.
6. **Another hand.** The same town as a woodcut, in crayons, as a blueprint, or in bricks. *Begin:* `engine/hands/tile.js` has everything in a tile, in order; `engine/player/flat.js` draws what comes out of it. A drawing with lines can begin from the outlines and the edges of walls alone.
7. **A train.** Rails, a small station, a train that goes round Pebble Bay. *Begin:* the ground by adding a surface and two rails in `places/pebble-bay/make.py`; the station as a line in `houses`; the train as a thing in `engine/hands/toon_things.js`, moved by the page.
8. **Things that move.** Buses, bicycles and people along the streets. *Begin:* `streets.json` in each part of the city is a network: junctions, streets with their widths, and walks. Nothing in here moves by it yet.
9. **A map to print.** The same description as a flat drawing: a poster of your quarter, a colouring page for children. *Begin:* `tiles/I_K.json` has the outlines of everything on the ground, `houses/I_K.json` those of buildings. No 3D needed: a script that writes an SVG.
10. **Another town, from open data.** *Begin:* [sources/README.md](../sources/README.md). Anywhere in Canada's cities works with a new folder in `places/`, two small files in it and one command. Elsewhere it takes another height model in `sources/get.py`: two pictures, the ground and what stands on it, 1 m to a dot.

**Faults we know of**, if you'd rather mend something: as in life, the strips of board-and-batten walls stick up through some gables, and orange bars stand on the horizon round a small place, and a brown wedge lies on the ground of Victoria at x -400, z -400. In the cartoon's pictures thin white lines show here and there in lawns and along the shore. There's no door as wide as a barn's.

If you've made one, a pull request or a link in an issue would be a joy. If you keep it to yourself, that's fine too.
