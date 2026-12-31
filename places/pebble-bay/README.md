# Pebble Bay, a town that's nowhere

Two streets that cross, a pond, a hill, some shops and about a hundred houses, all made up. It's here to try the engine with, and to show how little a place needs: `place.json`, one tile of ground, one list of houses.

    node engine/tools/walk.mjs places/pebble-bay                          # builds it and lets you walk in it, at http://localhost:8000. Again each time you save make.py

Or step by step:

    python places/pebble-bay/make.py                                      # writes tiles/0_0.json and houses/0_0.json
    LOOK=flat sh engine/tools/bake.sh places/pebble-bay OUT 0_0           # draws it as a cartoon, in some 5 seconds. Without LOOK=flat it's lit too, which takes longer
    sh engine/tools/sheet.sh OUT CAMERAS PICTURES 0_0           # looks at it. CAMERAS/0_0.json: { "the shops": [[196, 6.6, 206], [236, 7, 190], 72] }: from, to, how wide

(all from the folder above). To make it yours, change a number in `make.py`: where a street runs, how high the hill is, which sorts of houses there are. If something is wrong with the description, the engine says what and where.

What a house looks like comes from its sort ("craftsman", "old shops") and its number. The sorts are in the folder that `rest` in `place.json` names: these are the houses of one city on the Pacific coast. Another part of the world would want sorts of its own.
