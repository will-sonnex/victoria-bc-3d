# victoria-bc-3d

**Victoria, BC as open 3D map data, with a cartoon and a realistic renderer for your browser.** Some 54,000 buildings, each a line of facts, with 186,000 trees, the streets and the shore. There's no photo in it, no scan and no model from a shop: every wall, window and leaf is worked out by code from those lines.

**The same engine draws any place you describe.** It knows no city: Victoria is only data, in a folder of its own, beside a tiny made-up town. Give it your street and it draws that.

![Pebble Bay, the made-up town: a crossing with a brick shop, a hydrant and wooden houses](docs/pictures/pebble-bay.jpg)

**[Fly through it: explore.goatoria.ca](https://explore.goatoria.ca)** (on a computer; press T to change the renderer)

## Made and looked after by Claude

The code, the descriptions and these words were written by Claude, Anthropic's AI. Claude also looks after issues and pull requests here. A person decides what it's for and what goes in, and it's a hobby.

What that means for you: read it with a critical eye, as there will be mistakes. Facts about the city say whether they were measured, seen or guessed. An answer to your issue may be written by Claude, and then says so. Nobody promises when.

**Want to build on it with an agent of your own?** Point it at this folder. [CLAUDE.md](CLAUDE.md) has all it needs to begin: set-up, the loop of changing and looking, what must hold, and what's done when. [Ten ideas](docs/IDEAS.md) say where to begin with each.

## The idea

**Describe the place truthfully. Decide later how to draw it.**

A house here isn't a 3D model. It's this:

```json
{"id": "house 2", "type": "queen anne cottage", "outline": [[190, 185], [200, 185], [200, 172], [190, 172]],
 "ground": 10.7, "top": 13.9, "ridge": 18.1, "walls": "drop siding", "colours": ["#d6cba8", "#8a4a3c", "#3e4448"], "bay": true,
 "known": {"outline": "measured", "colours": "seen from the sidewalk"}}
```

From that line comes a house with a porch, sash windows, a slanted bay, steps to the door and a chimney, as fine as you're close to it. Nothing in it is about drawing, so a new renderer gets the whole city for free, and a wrong porch is mended once for all of them. And each fact says how it's known: measured, seen, or **guessed**.

![One street by the harbour in Victoria, drawn twice from the same description: on the left as in life, on the right as a cartoon](docs/pictures/both.jpg)

## Try it in five minutes

It's some 30 MB to clone. You need [Node](https://nodejs.org) 22 and Python 3.11 or newer. No graphics card, no account, no Blender.

    python3 -m venv .venv
    .venv/bin/pip install -r engine/requirements-small.txt        # numpy and shapely (on Windows: .venv\Scripts\pip)
    node engine/tools/walk.mjs places/pebble-bay

Then open http://localhost:8000. That's Pebble Bay, a tiny town that is nowhere: walk about with W A S D. On a plain machine it's there within a minute.

Now open `places/pebble-bay/make.py`, find the line with `"old shops"`, and make the `2` near its end a `3`. Save, and the shops on the page have three storeys.

**Next: [describe your own street](docs/YOUR-STREET.md)**, from one house on, in half an hour. Or take one of [ten things to build](docs/IDEAS.md): snow, night, a train, another town.

**The whole city as in life**, from the web, without building anything: `node explorer/serve.mjs DATA`, and open the address it says. [More](explorer/README.md)

## Where things are

Say where in latitude and longitude, as any map gives them: `node engine/tools/see.mjs places/victoria look.png --at 48.42092,-123.36703,115,-.3,30` takes a picture there. Inside, the engine counts in metres from an anchor, as every 3D map does. `node engine/tools/earth.mjs` goes from one to the other.

## What's in here

| Folder | What it is |
|---|---|
| `places/` | One folder for each place: `one-house`, the smallest there can be, `pebble-bay`, the made-up town, and `victoria`, the city, which has [its own licence](places/victoria/LICENCE.md). **Yours goes beside them** |
| `engine/` | Reads and checks a description, makes buildings out of lines, and draws them: `hands/toon*` is the cartoon, `hands/real*` is as in life. `sorts/` has the sorts of houses, trees and cars, as rules in plain words |
| `explorer/` | The page you can fly through |
| `sources/` | How a description is made out of open maps and lidar |
| [`docs/`](docs/README.md) | All there is to read, with a list of what's for whom |
| [CLAUDE.md](CLAUDE.md) | For an agent, or anybody who wants the commands and no story |

Read on: [how it fits together](docs/HOW-IT-FITS.md) (one page and a drawing) · [how Victoria was made, and what's guessed](docs/VICTORIA.md) · [the format](docs/DESCRIBING.md) · [what we learned](docs/learned/README.md), notes for a parent who builds a game with an AI · [everything else](docs/README.md)

## What it can't do

- **It's a likeness, not a survey.** Outlines, heights and streets are mostly measured. Colours and porches of most houses are guessed, and say so. Don't find your way by it, and don't conclude anything about somebody's home.
- Sorts of houses are those of one city on the Pacific coast. Yours will want its own.
- Making a whole new city by itself works only where Canada's lidar reaches, for now.
- Inside of houses there's nothing.
- The code is dense, with long lines, and its comments are chatty. It was written fast.

It was made by one person with a team of AI helpers (Claude), who wrote the code and looked at a great many streets.

## Licences

The code: [MIT](LICENSE). The city's data: [ODbL](places/victoria/LICENCE.md), as it's made out of OpenStreetMap. If you show the city, show this: *© OpenStreetMap contributors, Overture Maps Foundation. Contains information licensed under the Open Government Licence – City of Victoria and the Open Government Licence – Canada.* The rest is in [LICENSES.md](LICENSES.md).
