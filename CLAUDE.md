# Working on victoria-bc-3d

For an agent that knows nothing of this yet. Everything you need is in this repository, or fetched by a script that's in it.

## What it is

1. **Descriptions**: JSON that says what's in a place, a folder for each in `places/`. `victoria` is the city, `pebble-bay` a tiny made-up town, `one-house` the smallest place there can be.
2. **The engine** (`engine/`) reads a description, checks it, and makes each line into a whole building.
3. **Two renderers** draw that: the cartoon (`engine/hands/toon*.js`) and as in life (`engine/hands/real*.js` with `explorer/`).
4. Arrows only go one way: a description knows nothing of drawing, and the engine knows no city.

[docs/HOW-IT-FITS.md](docs/HOW-IT-FITS.md) is one page more. [DESCRIBING.md](docs/DESCRIBING.md) is the exact format: look words up in it, don't read it through.

## Set-up

Node 22 and Python 3.11 or newer.

    python3 -m venv .venv
    .venv/bin/pip install -r engine/requirements-small.txt     # numpy and shapely: seconds on a quick line
    node engine/tools/walk.mjs places/pebble-bay --once                  # builds the made-up town, to see that all's well: 6 s

To look at pictures without a screen, once:

    npm install playwright && npx playwright install chromium  # some 200 MB. Neither goes into git

`engine/requirements.txt` is only for working out light and for building the explorer. There's nothing to compile, and no account or key is needed for anything.

## The loop

1. Change the description, or the code that draws it.
2. Check: `node engine/tools/check.mjs PLACE` (all of `places/victoria` in 20 s). It runs the place's `make.py` first, if there is one, and says when a word is wrong or an outline goes round the wrong way.
3. Look: `node engine/tools/see.mjs PLACE OUT.png --at LAT,LONG,YAW,PITCH,UP`, or `X,Z,YAW,PITCH,UP` for a place that's nowhere (10 s; 20 for a tile in the middle of the city), then open OUT.png **and really look at it**. For example `node engine/tools/see.mjs places/pebble-bay look.png 200,215,0,-.05,3 260,260,-45,-.4,40`. In the city: `node engine/tools/see.mjs places/victoria look.png --at 48.42092,-123.36703,115,-.3,30`. `node engine/tools/earth.mjs places/victoria LAT,LONG` says which tile and which x and z that is.
4. Test: `PLACES=places/victoria node --test engine/test/*.test.js explorer/test/*.test.js` (3 s).

All that is the cartoon. **As in life** takes the explorer, and that has to be baked: `sh explorer/build.sh PLACE CACHE DATA [TILE ...]`, a minute and a half for `places/pebble-bay` on four cores once the materials are there, and some ten minutes the first time on one. Then `node explorer/look.mjs DATA OUT X,Z,YAW,PITCH,HEIGHT` takes pictures. [explorer/README.md](explorer/README.md) has the rest. If you change `real*.js`, `explorer/` or what a house *is*, look at both.

With a person beside you, let `node engine/tools/walk.mjs PLACE [TILE]` run instead of 3: they walk about at http://localhost:8000, and the page shows each change as you save.

## Where things are

| Folder | |
|---|---|
| `PLACE/place.json` | name, anchor, credits. Which tiles there are is what lies in `tiles/`: no list to keep |
| `PLACE/tiles/I_K.json` | the ground of 400 x 400 m: heights, surfaces, kerbs, trees, things |
| `PLACE/houses/I_K.json` | houses, **one line each**. Change single lines and keep them that way, so that a change can be read |
| `PLACE/buildings/ID.json` | landmarks, described in full |
| `engine/sorts/types.json`, `engine/sorts/kinds.json` | sorts of houses, and of trees and cars. A place that has files of these names itself goes by its own |
| `engine/expand.js` | a line into a building. Its top lists all the words a line may have |
| `engine/check.js` | what words there are in a whole building. One that it doesn't know is a mistake |
| `engine/tools/` | the commands above |
| `sources/` | makes a description out of open maps and lidar |
| [`docs/README.md`](docs/README.md) | a list of all there is to read |

## How to add

**A house.** One line in `PLACE/houses/I_K.json`, or in `make.py` if the place has one (`pebble-bay`, `one-house`): then that writes the files, so change it there. [docs/YOUR-STREET.md](docs/YOUR-STREET.md) goes from one house to a street.

**A sort of house.** An entry in `types` of `engine/sorts/types.json`, with a sentence `like` that says what it's like. Begin with a copy of the closest one. Put a house of that sort into `places/pebble-bay/make.py` and look at it from two sides.

**A place.** Copy `places/one-house` to a new folder beside it, or make a real one from open data: [sources/README.md](sources/README.md). That needs Canada's lidar for now.

**A renderer.** Read `engine/hands/tile.js`: everything there is in a tile, in order. Yours gets the same whole buildings from `expand` as the other two. Keep it in a folder of its own and change nothing in the engine for it.

## What must hold

- **Whatever you describe is true, or says that it isn't.** `known` says of each fact how it's known: measured, seen or guessed. Never make a guess look like a fact, and never change a fact to get a prettier picture: change the renderer.
- **The engine knows no place.** No name of a street or a building in `engine/`. A test looks for them.
- **The same line gives the same house, everywhere and always.** No `Math.random` and no clock in the engine: throw dice with the building's id, as `expand.js` does.
- **No numbers move.** An `id` stays with its building for good, as other things hang on it. What's new gets a new one.
- **Not in here:** photos of streets or houses, names of people, numbers of houses, real names or signs of shops, carvings such as totem poles. Nothing traced from Google, Apple or Bing: their terms forbid it.
- **New data only from sources that everybody may use**, named with their licence in `docs/VICTORIA.md`. The city's data is under ODbL, the code under MIT ([LICENSES.md](LICENSES.md)).
- **No new thing to install** for the engine, unless the person you work for says so.

## What bites

- **z goes south.** A bigger z is further down on a map. Metres everywhere.
- **Outlines go round with the house on your left** as you look at a map with north at the top. The other way round its walls face in.
- `ground` is the height of the ground floor, `foot` where the walls begin (a little in the earth), `top` where they end, `ridge` the highest line of the roof. `lie` is how high the ground is at each corner: on a slope it's needed, or the steps hang.
- The files in `places/pebble-bay/tiles` and `houses` are written by its `make.py`. What you change in them is gone the next time.
- **`look.mjs` isn't `see.mjs`**: its YAW is in radians, and its HEIGHT is over the sea and not over the ground.
- The cartoon repaints pale walls, on purpose: a white house may come out mint. The description is still right.
- `places/pebble-bay/make.py` numbers houses as they come, so a new street there gives others new numbers and moves trees. That's all right in a town that's nowhere, and nowhere else.
- Most tiles of Victoria are written by `sources/`; those named in `places/victoria/lots.txt` can be made again by it. A change there by hand holds as long as nobody makes that tile again: say in your pull request what should become a rule.
- Lines of code here are long. Search for a word instead of scrolling.
- The tools find Python in `.venv` by themselves. If you call `python` yourself, that's `.venv/bin/python`. For another one put `PYTHON=...` in front.

## When is it done

- `check.mjs` says "all right" for each place you've changed.
- All tests pass. Something new has one, if it can break without anybody noticing.
- You've looked at a picture of it from at least two spots, and at one of something you *didn't* mean to change.
- `node engine/tools/private.mjs` finds nothing.
- `CHANGELOG.md` has a line, if somebody who uses this would notice.
- You can say in two sentences what's different and why, and what you haven't tried.
