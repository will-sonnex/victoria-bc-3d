# A new piece of a city, from open data alone

Streets, buildings, parks and shore come from [Overture Maps](https://overturemaps.org), which has OpenStreetMap's in it. The ground and the height of whatever stands on it come from the lidar of Canada (HRDEM, 1 m to a dot). No account is needed.

    .venv/bin/pip install pyarrow s3fs rasterio pyproj shapely scipy
    sh sources/fetch.sh places/my-town CACHE                     # fetches, makes, and tidies up: some two minutes for a dozen tiles
    node engine/tools/walk.mjs places/my-town 0_0              # and look

`places/my-town` needs two files first:

- **`place.json`**, all of it:

      {
       "name": "My Town", "names": ["My Town"],
       "units": "metres; x east, y up, z south",
       "earth": {"crs": "EPSG:32619", "zero": [681949, 5093204]},
       "tile 0 0": [-200, -200], "tile size": 400, "without": [],
       "cartoon light": {"sun": [-0.74, 0.56, 0.36], "sky low": [1, 0.93, 0.82], "sky high": [0.62, 0.8, 1.08], "bounce": [4.2, 3.444, 2.436]},
       "credit": "Map data © OpenStreetMap contributors, Overture Maps Foundation. Contains information licensed under the Open Government Licence – Canada"
      }

  `earth` comes from `node engine/tools/earth.mjs LAT,LONG` and says where x = 0, z = 0 is. `tile 0 0` is the north-west corner of the first tile, counted from there: with -200, -200 your spot is in its middle. `names` are words that mustn't get into the engine, by a test.
- **`lots.txt`**: each line a name of your choice, then the tiles that are fetched in one go, a dozen at most and all close together: `middle 0_0 0_1 1_0 1_1`.

One step at a time: `get.py` fetches (40 seconds for a tile, 20 to 40 MB for a dozen), `make.py` writes tiles, houses and streets (two seconds a tile), `order.py` numbers the streets, `homes/apply.py` gives houses that nobody has seen the look of those most like them, and `homes/clear.py` clears doors, paths and fences. `OF=places/my-town python -m sources.homes.faults` says what's still wrong. Each says at its top how it's called.

## For your own town

1. **Where.** `node engine/tools/earth.mjs LAT,LONG` gives the line `"earth"` for your `place.json`: which point is x = 0, z = 0. Each tile is 400 m, and those to the west and north of `0_0` count down.
2. **Heights.** Inside Canada it finds the lidar by itself, says so if some of the land has none, and stops if there's none at all. Elsewhere, put two pictures of heights in place of it, 1 m to a dot: the bare ground, and the top of whatever stands there. Many countries give theirs away.
3. **Rules.** `make.py` decides what sort of house stands where, by size, height and what the map calls it. Those rules are of one city, and yours has others.

Victoria's own lots are in `places/victoria/lots.txt`, and `sh sources/fetch.sh places/victoria CACHE LOT` makes one again. Numbers of houses go by their place in a tile, so that moves none. What isn't in `lots.txt` was made in other ways and stays as it is.

**What a new making loses:** some 750 houses there were read in photos by eye, and that's only noted in their lines (`known` says `photos`). Made again, they get a guess in its place. So look at the change before you keep it, and `git checkout` what you didn't mean.

## What comes out plain or guessed

- **Sort of house**: by size and height. Somebody who reads street photos can say far more.
- **Colours** of walls and roofs: the engine's choice.
- **Sidewalks**: on both sides of main streets, none in small ones, unless the map has them.
- **Sorts of trees**: firs by their slim shape, all others by chance.
- **Yards**: driveways beside four houses in five, and fences along the front, both by rule.
- **Heights** of small houses under trees, where the lidar saw the tree.
- **Playgrounds**: swings and a slide in each bigger one, as nobody lists what's there.
- **Shut places**, such as a naval base: outlines and heights, and nothing else, on purpose.

Two landmarks were described after photos on Wikimedia Commons, which were only looked at: Hatley Castle ("Hatley Palace northern facade 2", "Hatley Palace southern facade 1", "3" and "4", CC BY-SA 4.0; `sources/homes/hatley.mjs`) and Fisgard Lighthouse (`sources/homes/fisgard.mjs`, which names its own).
