# What changed

## 0.1.1

- **One folder for all places, and one for each:** `places/victoria` (it was in three), `places/pebble-bay`, `places/one-house`. A town of your own is a new folder beside them, and `sh sources/fetch.sh places/my-town CACHE` makes it out of open data, anywhere in Canada that has lidar. No place keeps a list of its tiles any more: what lies in `tiles/` counts.
- All that's to be read is in `docs/`, with a list of it in `docs/README.md`.
- The city as in life without baking it: all tiles are on the web, and `node explorer/serve.mjs DATA` takes them from there.
- `explorer/map.py` puts names of equal weight in the same order on every machine. Two machines baked this city by themselves, and that list was the only file that differed.
- `explorer/build.sh` throws away what the light leaves behind, and says beforehand if there's too little room in CACHE.
- A picture of Victoria in the README.

## 0.1.0, the first one

The engine, both renderers, the explorer, Victoria in 517 tiles, Pebble Bay, and how all of it is made from open data.
