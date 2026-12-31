# The format of a description, and what its parts may rely on

**"Describe the scene, choose how to interpret it in a game downstream."** That decides every doubtful case. A fact about the place goes in the description. How one use of it looks, moves or plays goes downstream: in a hand, a player, a game.

If you're new here, read [HOW-IT-FITS.md](HOW-IT-FITS.md) first, and [YOUR-STREET.md](YOUR-STREET.md) to try it. This is the long version. Where it and the code differ, one of them is wrong: please say so.

A **hand** is a renderer. A **game** is whatever uses a place for something of its own.

## 1. Where things are

- Metres. x east, y up, **z south**. y is the real height the map's ground has, not from any street.
- One place has one frame for everything: x = 0, z = 0 is where you like. A file may use a handier middle of its own if it says so: `"frame": [x, y, z]` is where its zero is. 
- **Tiles** are 400 m: tile `i_k` has its north-west corner at `x = 400 i + a, z = 400 k + b`, with `"tile 0 0": [a, b]` in `place.json` (-1400, -2200 for Victoria). Which tiles there are is what lies in the folder `tiles/` (`engine/place.js`). Its `earth`, if the place is on earth: `{ crs, zero }`, which zone of UTM and where in it x 0, z 0 lies; `engine/earth.js` makes latitude and longitude of any spot, and back. Whatever stands in two belongs to the one its first corner is in.
- **The ground's height** is the tile's own grid, 5 m apart, straight between points (`heights`). Everyone asks the same function: `height(x, z)` in `engine/height.js`. Kerbs, steps and porches come on top of it.

## 2. The description of a building

`buildings/ID.json`, or a short line that becomes one (3). Plain data, the most truthful there can be. `engine/check.js` is the exact format; a word it doesn't know is a mistake.

- `id`: never changes. An ordinary building is `house N`, N its place in the map's own list; a tree is `tree N`. Whatever a game remembers hangs on those. Openings, doors, porches have ids too, unique within the building.
- `known`: for each fact or group of facts `measured`, `seen` or `guessed`, and by what.
- `materials`, `openings` by name, and `parts`: each an outline (outside on the right as you go, seen from above, first corner again at the end), `below` and `top`, walls in the same order as the outline's sides.
- A wall is said in one of three ways: storeys with a base and a crown, an even `bay`, or `openings`, `blocks`, `rails` with `patterns` in `rows`. **New buildings use the third.** The first two are only there for the first building.

New for ordinary houses. In `check.js` now, to be drawn by both hands:

- `"pitched roofs"` of a part: `{ id, is, of, outline?, eave, ridge, along?, out, edge: { of, high }, "gable of"? }`. `is`: `gable`, `hip`, `shed`. `eave` and `ridge` are heights, `along` the two ends of the ridge (one spot twice for a pyramid, the high edge for a shed), `out` how far the eaves stick out, `outline` only if it isn't the whole part. Several may stand on one part. A flat roof stays in `roofs`.
- `"bay windows"` of a wall: `{ id, from, to, out, sides, low, high, wall, front: [openings], side: [openings], roof: { of, high } }`. `sides`: `square` or `slanted`.
- `porches` of a wall: `{ id, from, to, out, floor, of, posts?: { of, at: [x], wide, to }, rail?: { is, of, high }, roof?: { is, of, low, high, out }, steps?: { of, from, to, count } , arched?: true }`. `arched`: boards under its roof make an arch between the posts. `floor` is a height; the steps go down to the ground in front, however high that is.
- `decks` of a wall (balconies): `{ id, from, to, out, at, thick, of, rail: { is, of, high } }`. A rail `is` `bars`, `glass` or `solid`.
- `"pointed top"` of an opening: how high its pointed arch rises above its square part, as a part of its width (.87 is the usual one). `"round top"`: half a circle there.
- What fills an opening (`glass`) may be another material, as in a wooden door or louvres: then it has no curtains and no shine.
- `stone` of an opening: `{ of, sill, head, out }`, a pale stone so high under it, and over it a lintel, or an arch if it has a round top.
- `casing` of an opening: `{ of, wide, out, hood? }`, the boards round it. `hood: true`: only over its round or pointed top. `courtyards` of a part: `[{ id, outline, walls }]`, seen from inside the yard, so its outline goes the other way round; the roof leaves it out.
- An opening higher than its wall lies in the gable over it, with `deep: 0`.
- `on: "house N"` in a short line: it stands on the roof of that one, so it has no base and no door.
- `finish` of a material: `lap siding`, `shingles`, `board and batten`, `stucco`, `big bricks`, `bricks`, with `course` as how high one row is. A hand draws the finish by its word.
- Sloping ground: `below` is the lowest ground at the building less half a metre. `"foot"` may say what shows under the ground floor. No wall is ever drawn from the ground up by guess.

As general as possible, but no more general: a new word is welcome when it names something real buildings have and whoever describes houses would understand it (a mansard roof, quoins, a porch). Don't bend an old word to save a new one, and don't invent clever ones.
**Some architecture is one of a kind.** Then a part has `bodies`, shapes of its own, as plain data that every hand draws like all the rest: `{ id, is, of, at: [x, y, z], turned?: degrees, ...one of these }`. `is` says in everyday words what it is ("dome", "statue").
- `"spun": [[radius, up], ...]` a profile from the bottom up, turned round; `sides` if it has corners (8 for an eight-sided turret).
- `"raised": { outline: [[x, z], ...], high, "top"?: 0 to 1 }` an outline pulled up, getting smaller to `top` of its size (0 is a point).
- `"box": [wide, high, deep]`, or `"ball": [rx, ry, rz]`.
- `"along": { path: [[x, y, z], ...], radius }` a pipe.
- `"cut": { outline: [[x, up], ...], deep }` a shape standing upright, cut from a slab that deep: an arch, a leaning arm of a church, a stepped gable. `at` is in the middle of the slab.

### What isn't a building

- **Every thing has a kind, by the word people use for it**: `bin`, `bench`, `parking meter`, never `post` or `box` if it's really something else. What a bin does when somebody drives into it isn't said here: whoever uses the engine works that out from its kind, once for all bins.
- A tile's own file, `tiles/I_K.json`: `{ tile, heights, surfaces, kerbs, paint, trees, things, water }`.
  - `surfaces`: `[{ id, is, rings }]`, flat areas seen from above that don't overlap: `road`, `sidewalk`, `driveway`, `path`, `grass`, `earth`, `gravel`, `paving`, `parking lot`, `dock`. `up` if it's above the ground's height (a sidewalk: .12). `rings`: the outline, then its holes.
  - `kerbs`: `[{ id, way, high, painted? }]`, with the road on the right as you go.
  - `hedges` and `fences`: `[{ id, is, way, high, wide, of?, posts? }]` (`posts`: their colour, if it's another; they stand a little higher then): `picket fence`, `board fence`, `iron fence`, `hedge`, `low wall` (also a solid parapet), `chain fence`, `pipe railing`. A house brings its own, in `grounds: { fences }`, marked as guessed if it is.
  - `bridges`: `[{ id, is, way, heights, wide, road? }]`. `road`: how much of a bridge's deck is road; the rest is a sidewalk along each edge. Paint with `on` lies on that bridge, not on the ground.
  - `walls`: `[{ id, is: "sea wall", way, low, high: [...] }]`: upright, from one height to another (`high` has one for each point of the way). A surface with `at` lies flat at that height whatever the heights say, as docks and quays do, and what stands on it stands there. A thing with `top` ends at that height, however deep its foot is: a dock's piles.
  - Boats are things that are `afloat`: `sailing boat`, `motor boat`, `speedboat`, `cabin cruiser`, `motor yacht`, `tour boat`, `inflatable boat`, `rowing boat`, `canoe`, with `long` and `wide`, the hull's colour `of` and that of its stripe and canvas, `trim`. `turned`: where the bow points. How each kind is built is a hand's.
  - `steps`: `[{ id, is: "steps", way, heights, wide, below?, of?, rail?: { high, of } }]`: stairs along a way, with a height at each point, solid down to `below` (else to their lowest step); between two that are as high is a landing. How many steps there are follows from the heights (some 16 cm each).
  - `wires`: `[{ id, is: "wire", from, to }]`, between two things by their ids. A tree's kind is the word people use for it (`oak`, `plum`); what each looks like is in `kinds.json`, with the `shape` a hand may start from, and `forks`: how far up a thick old one of that kind forks into heavy limbs. A path from a front door to the sidewalk is a surface `path`: `expand.js` gives it with the house (`grounds: { surfaces }`), as it knows where the door is.
  - `paint`: `[{ id, is, of, rings }]` or a line `{ id, is, of, way, wide, up? }` (`up`: on a floor that lies higher than the road): `play line` (courts, hopscotch), `crossing`, `centre line`, `lane line`, `stop line`, `arrow`, `bicycle`.
  - `trees`: `[[number, x, z, high, crown radius, kind, trunk?]]` (`trunk`: half as wide as it is thick, in metres, if somebody has measured it). `things`: `[{ id, is, at: [x, z], turned, ... }]`.
- `water` in a tile's file: surfaces again, `[{ id, is: "water", at, rings }]`. `at` is a height of its own, for what doesn't lie on the ground (docks have it too); `up` is always above the ground. Beside a road everything is `up` .12, so only the road's edge has a step.
  - `bridges`: `[{ id, is: "bridge" or "gangway", way, heights: one for each point of the way, wide }]`. They belong to the tile their first point is in, and may stick out of it.
  - Paint may have `dashes: [painted, not]` along its way, or `bars: [painted, not]`, as wide as the crossing. Playgrounds have a surface `rubber`; `gravel` is also what's left over, and lies under houses, which aren't cut out.
- **The streets are a network**, `streets.json`: `junctions`, `streets` (`from`, `to`, `way`, `wide` from curb to curb, `name`, `rank`, `one way`, `bridge`) and `walks` (`sidewalk`, `path`, `crossing`, `over grass`). Traffic and people can go by it.
  - `trails` in a tile: its paths as lines with their true width, for a hand that wants them to stand out.
- Junctions need nothing special: they're where surfaces meet.

## 2b. How a description gets written

**Describe, render in the highest quality, compare like for like with a photo, and again.** Stand the view next to a photo from the same place, height, direction and lens, and write down every difference and where it comes from: something wrong in the description, or in a hand. Mend it there. Fix the camera first, by at least three things that aren't being checked: a photo's own place can be 10 m off.

Photos are only looked at: never in the repository or a texture, and never to make out people, faces or plates. Where there's none, say "not checked".

## 3. The short form

`houses/I_K.json`: a file for each tile (engine/lines.js and lines.py read them; a building is in the tile its first corner is in), a line each, `{ id, type, outline, foot, top, ridge?, ...facts, seed }`. `types.json`: what each type is, as rules with ranges; both belong to the place. `engine/expand.js` makes the full description out of a line and its type, always the same one: a pure function, no drawing, no place. Chance comes from the id and a word for what's being chosen, so that one choice never moves another.
Full descriptions of ordinary houses aren't committed. A building with a file of its own in `buildings/` isn't expanded.

## 4. What a hand gives back for a tile

One file for each tile and hand, the same whether made beforehand or on the device. Cartoon, `format: 1`, as `engine/hands/soft.py` writes and `engine/player/flat.js` reads:

- 4 bytes: how long the header is. The header, as JSON. Then 24 bytes a corner: place 3 x f32, from the tile's north-west corner and y as it is; the way it faces 3 x i8 and one byte for the shadow's offset; colour 3 x u8 and light 3 x u8, each a square root (light of half its value), with a byte to spare. Then triangles, u32.
- `chunks`: `{ id, lo, hi, first, levels: [[first index, how many, first corner, corners]] }`. A piece belongs to one thing, or to a few small ones close together. Its id begins with that of its building (`house 376/w2`), so whatever sticks to it is a piece's id and a spot. `least`: for each level the size in metres that it leaves out; a level will do while that's under two and a half dots.
- Small and loose things (bins, benches, signs, planters) may share a piece, so that they don't cost a draw each, but never lose themselves in it: such a chunk has `things: [{ id, is, at, levels: [[first index, how many]] }]`, so one can be taken out or drawn elsewhere. Nothing of theirs is baked into the ground: their shadow is drawn, and the soft light leaves them out.
- The same description gives the same corners in the same order every time, on any device.
- `solid`: what you bump into and walk on, from the description and never from triangles: `outlines: [{ id, low, high, points }]`, `posts: [[x, z, radius, high]]`, `strips: [{ id, from, to, half, y0, y1 }]` (steps, porches, ramps). A house's own are `house N/porch` or `house N/door steps` for the floor before its door, and the same with `/steps` for the stairs down from it.
- `heights`: `{ every, rows }`.
- `without`: what was left out on purpose. For now `["cars"]`: they stay in the description. Moored boats are scenery and stay in the picture.
- Light is worked out beforehand. A tile made on the device has none: `light` is then `"none"`, and the player gives it a plain sky, or reads the tile's light field.
- **The light field**, `I_K.light`: how much light arrives from the sky, and from sunlight on what's round it, at points 2 m apart near surfaces, on each side of a tiny cube. Never the sun itself. Any shape can ask it, whoever makes it and however fine, so shapes and light don't depend on each other. `explorer/field.py` writes it, `engine/light/field.js` reads it: `open(bytes)`, then `at(field, x, y, z, nx, ny, nz, out)` gives red, green and blue as light (0 to 24 or so, an open lawn gets about 8, 11, 17 from above); it says `false` where nobody worked any out.
  - The file: gzip of a u32 with the length of the header, the header as JSON (`{ v: 1, step, x, y, z, nx, nz, count, runs, scale, chroma }`, places in steps on the map's own frame), then for each column, from north to south and west to east, how many runs it has (u8); each run's lowest point (i16, in steps) and its length (u8); then for all points, run by run from the bottom up: how open it is (u8, 0 inside a wall), and for each side (+x +y +z -x -y -z) `255 sqrt(Y / scale)`, `128 + chroma (R - Y) / Y`, `128 + chroma (B - Y) / Y`, a u8 each. Those last nineteen rows are each stored as the difference from the point before.
  - A dense tile is about 2.5 MB and takes some 20 s to bake on 4 cores, after a minute for the whole section. It has to be baked again when buildings, ground or trees change; as long as it isn't, new shapes get the old light, which is only a little wrong.
  - It can't see what's smaller than a metre or so: a recess, under a sill, the foot of a wall come out too bright (the worst 1% by two stops and more). Whoever draws adds that shade.
- **The realistic tiles** are the descriptions themselves: `explorer/tiles.mjs` packs a tile as short lines, its ground as triangles (2 cm steps) and its light, some 3 MB in all. Shapes are made on the device, by building, in cells of 24 m, at three details; nothing of theirs is stored, so there's no format for it.
- **Whose is it?** Whatever begins where there's no tile goes to the first of the tiles in `place.json` that it touches. Else it's nobody's: a long curb was missing that way.
- How a game packs a tile for its own device is its own business (16 bytes a corner in cells of 50 m has worked well).

The realistic shapes are made on the device from the description, by `hands/real.js`.

## 5. What it may cost

In any view, for the city alone. The rest stays free for people, animals, vehicles and quests.

| | On the iPad | |
|---|---|---|
| triangles | 200,000 | |
| draws | 90 | up to 109 did no harm |
| the town on the chip | 35 MB | whatever the screen is |
| the screen and shadows | 105 MB | 1770 x 1230 dots with 4 samples is 87 by our count (40 bytes a dot), shadows 15 |
| a picture | 11 ms of 16.7 | |
| a dot | four look-ups at the shadow, no pictures | |

Measured on an iPad (A16, on battery, December 28): Wharf Street with cars took 2.3 to 2.8 ms at 1770 across and 3.0 to 3.5 at 2360, 60 a second with no picture late, for 40 s at each. That was with one look-up. Memory is the one to watch.

On a desktop (an M1) the same third stays free: 11 ms. And 1 GB for the whole page, measured from outside: the first realistic page counted 444 MB and really took 3 GB.
`hands/look.mjs` fails when a cartoon view is over.

## Two layers: the place, and what a game adds

    game  <-  data (places/) + engine (engine/)  ->  explorer (explorer/)

Nothing knows what's at the tip of its arrow: the data has no word of a game's, and no program here reads its files. 

If a corner feels flat in a game, add to it, but never here. There are two layers, and they don't mix:

1. **The place** (places/victoria/): what's there in reality, measured, seen, or guessed and marked as such.
2. **A game's own things**, in that game's folder: a file for each tile, `I_K.json` with `things` and `fences` in the same words (`{ "id", "is", "at": [x, z], "turned", "of", "why" }`), and shapes.js for kinds the place doesn't have: awnings, pots, washing on a line, chalk on a sidewalk, bunting, a cat on a porch. `houses` and `fence`: words to add to one line of the place or to change, by its id, such as a lower wall. `leave`: a list of ids of buildings that a game keeps in a model of its own. `lines`: words over those of a house's line that aren't so in the place, put into the line itself as a recipe is made: `{ "house 12": { "shops": [{ "says", "colour", "open" }] } }`, one for each shopfront the line has. Without words of its own a shop has an empty board, and a paint from the types (`shopfronts`). `EXTRA=FOLDER` (or more, with colons between) before tile.mjs or bake.sh takes them in, as `extra` in the recipe. Their pieces are called "extra X Z", so a game can leave them out on a slow device.
   A tile's file there may also have `leave` (ids of buildings a game draws itself) and `without` (words of a house's line that it has things of its own for: `["awning"]`), and `houses`: words added to a line, `{ "house 12": { "shutters": "#a33b32" } }`.

The explorer never loads the second layer. Take it away and the true city is left: the same corners as without it (test/extra.test.js).
Rules that dress a whole street by its kind come before single things. Nothing may hide someone or something the player looks for, or stand in their way.

## Cooking: a tile drawn on the device

What travels is a recipe (engine/tools/recipe.mjs, `sh engine/tools/bake.sh PLACE OUT I_K ...`): the descriptions, the ground cut into triangles, and the light of levels 2 to 4. 0.4 to 1.8 MB for a tile, where the finished one is 9 to 14. In a worker, `cook(recipe, name)` (engine/hands/cook.js) draws levels 2 to 4 of all of it, and `refine(done, files, name, k, { only })` the pieces you name at level 1 or 0, with light borrowed from level 2 (light/borrow.js). `slim(done)` once the coarse levels have been taken away.
An iPad (A16) takes 0.45 s for a tile and 2 to 63 ms for a square of 50 m. Here it's three times as long.

- Every device has to come to the same corners in the same order, or the light doesn't fit. So a hand takes its sin, cos, hypot and powers from kit/same.js, sorts by nothing that's nearly equal, and uses no chance but `dice`. test/same.test.js looks, and `jsc` (apt-get install libjavascriptcoregtk-bin) runs it in Safari's engine.
- Hand and recipe belong together: whoever changes a hand or a description bakes again and puts both up under one version. `cook` stops with the names of the pieces that differ.
- A piece is asked for by its name, so its name mustn't depend on what else is made.

## Reporting a fault

Say first where it lives, as that decides who gets the mend: **the place** (places/victoria/: every game and the explorer have it), **a hand** (engine/hands: the cartoon or the realistic one has it, everywhere), or **a game's own things** (only that game). Then the spot in metres on the map, what's wrong, and how bad it is.
