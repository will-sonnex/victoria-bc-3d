# How Victoria was made

A real city out of open data, in four steps.

1. **The skeleton is measured.** Streets, outlines of buildings, parks and shore come from open maps. A plane with a laser (lidar) flew over: from that come the height of the ground, of every wall and ridge, the shape of roofs, and the height of trees.
2. **What a house looks like was read by eye.** Readers (AI helpers) looked at photos that people had put on Mapillary, and wrote down plain facts: "wood, sage green, white trim, a porch all along". Some 3,300 buildings have been read like that. The photos themselves are nowhere in here, nor any piece of one.
3. **Landmarks** have a description of their own, worked out part by part from outline, lidar, published history and photos that were only looked at.
4. **The rest is guessed by rule**, mostly by what the neighbours have: a street of old cottages gets old cottages. In the data, each building's `known` says how each fact is known, by a word that `houses/sources.json` explains.

It isn't equally good everywhere. The best are the 63 tiles round the centre (`0_0` to `6_8`), which have the City's own data. The city round them comes next, and the places beyond, named in `places/victoria/lots.txt`, are mostly by rule.

## Every source, and its terms

| Source | What came from it | Terms |
|---|---|---|
| [OpenStreetMap](https://www.openstreetmap.org/copyright), by way of [Overture Maps](https://docs.overturemaps.org/attribution/) | streets, outlines of buildings, parks, shore, piers | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |
| [City of Victoria open data](https://opendata.victoria.ca/pages/open-data-licence) | in the centre: curbs, sidewalks, outlines, trees with their sorts, lamps, benches, land parcels (where a yard meets the street, and what a building is used for), how old some blocks are | Open Government Licence – City of Victoria |
| [HRDEM, Natural Resources Canada](https://open.canada.ca/data/en/dataset/957782bf-847c-4644-a757-e383c0057995) | heights of ground, walls, roofs, trees | [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada) |
| [Mapillary](https://www.mapillary.com) contributors | facts read by eye: sort of house, wall, colours, porch | the photos are CC BY-SA 4.0, and aren't here. Mapillary asks that facts taken from them are published under ODbL, and they are |
| Wikimedia Commons | facts read by eye, for a few landmarks. For Fisgard Lighthouse and Hatley Castle `sources/README.md` names them | the photos are CC BY-SA or public domain, and aren't here |
| Victoria Heritage Foundation, Canada's Historic Places | facts about some old buildings: when, of what, how high. In our own words | facts only, no text and no picture |

## What's guessed, plainly

- **Colours and walls of most ordinary houses.** They're of the kind their street has. The house next to yours may be blue here and white in life.
- **Colours of roofs**, but for the landmarks.
- **Backs and sides**: nobody could see those.
- **Doors, porches, steps** where nobody looked, and windows nearly everywhere: how many and where follows from the sort of house.
- **Yards**: many paths, driveways, hedges and fences are by rule.
- **Sorts of trees** outside the City's own lists.
- **Beyond the centre**: sidewalks are plain, curbs have the usual width, and some 1,600 heights are guessed, mostly small houses under trees.
- **Playgrounds**: what stands in them, where nobody lists it.
- **Shops**: which there are and what they look like is partly seen. Their signs are blank, on purpose.

## What's left out on purpose

No street numbers, no names of people, no real names or signs of shops. Shut places, such as the naval base, are outlines and heights and nothing else. Totem poles aren't drawn: carvings are works that belong to people.
