# The explorer

The city in a browser: https://explore.goatoria.ca (made from more data than is here). A click takes the mouse (Esc lets go), W A S D go where you look, Space up, C down, Shift faster, M a map, T the other renderer.

**What travels** is descriptions (some 40 kB a tile, and 250 kB for its exact ground), light as a field (1.6 to 2.6 MB a tile), and once for all: materials (27 MB, small versions of 0.3 MB first), the sky, letters. **What's made on your device**: every shape, in workers, finer as you come closer; trees and lamps; shadows; mirrors.

## Build it, and look

    .venv/bin/pip install -r engine/requirements.txt                  # 350 MB, once
    sh explorer/build.sh places/victoria CACHE DATA 1_4 2_4                    # two tiles: some four minutes the first time
    node explorer/serve.mjs DATA                                      # http://localhost:8130

`build.sh` does everything in its order, and says at its top how it's called. What's done stays, so it can be stopped, and only bakes what has changed. CACHE may be the same for all places; DATA is for one, and it says so if you mix them. For a place of your own give its folder in place of `places/victoria`: whatever the explorer wants to know besides, `ready.mjs` puts there once, and it's yours to change then (`explorer.json` says where one arrives). For the whole city name no tiles: some three to four hours on four cores, nearly all of it for the light, and 17 GB of disk in CACHE.

DATA is then a plain website: put it on any host.

    node explorer/look.mjs DATA OUT X,Z,YAW,PITCH,HEIGHT ...          # pictures without a screen, in the folder OUT. -400,-400,2,-.1,40 is in 2_4. YAW and PITCH in radians, HEIGHT over the sea
    node explorer/every.mjs DATA [TILE ...]                           # goes over every tile by program: houses that hang or sink, trees inside of them
    node --test explorer/test/*.test.js

`?measure` in the address says what it costs on a machine, `?count` shows numbers, `?at=X,Z,YAW,PITCH` begins elsewhere, `?rung=0` to `4` fixes how fine it is.

**The city without baking it:** all 517 tiles are on the web, baked already.

    node explorer/serve.mjs DATA                              # DATA may be an empty folder

`serve.mjs` fetches what you look at and keeps it in DATA: some 10 MB for the first picture, 434 MB for all of it. What you've baked yourself always comes first, so change a tile, bake only that one, and it stands in the whole city. `node explorer/open.mjs get DATA` fetches everything, to work without a line. The address stands in `OPEN.json`, and `open.mjs` says how to make such a set of your own.

## How it works

- `things.js` says what's in a tile and makes it: landmarks by `engine/hands/real.js`, ordinary houses out of their line first (`engine/expand.js`). From afar a wall is one flat face, with its windows worked out in the shader. `grow.js` has what there are many of.
- `player/maker.js` is the worker: a shape, cut into pieces of 24 m, each corner with its light.
- `player/city.js` decides what's there: far forms of all tiles, the middle detail within 140 m, the finest within 30 m, the nearest first. At most 2.5 MB goes to the chip for each picture.
- `player/chip.js` keeps pieces on shelves of 8 MB, each drawn in one call.
- `player/main.js` draws: four shadow maps, one side of the mirror, how far things are at half size and from that the shade in corners, the scene with four samples, and, while nothing moves, up to 24 slightly shifted pictures added up.
- `player/ease.js` changes how many dots are drawn from moment to moment, and `player/ladder.js`, slower, how rich the picture is.
- `player/map.js` is the map, `player/visit.js` the places to go to (from `places/victoria/explorer.json`).
- Light: `field.py` writes it and says how, `engine/light/field.js` reads it. Half of it is within 0.10 stops of what rays say, and 90% within 0.5.

**Not yet:** some benches and boats are lent by the cartoon. Light doesn't know about hedges. And beside a path-traced picture you can still tell: big sharp leaves close by, shade under trees that isn't dark enough.
