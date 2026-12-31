# A city out of open data

Some 54,000 buildings, from open maps, a laser scan from a plane (lidar) and photos that strangers took of their streets. [How it was made](../VICTORIA.md) has the sources and their terms.


## Ask yourself first

- What is it for? To play in, to look at from above, or to be right? Nobody in a game minds a wrong porch. Somebody who lives there might.
- How true must it be, and where? We made one part with care, and the rest by rule.
- Real names of shops, or made-up ones? We took made-up ones.
- Who may see it, and would anybody in it rather not be shown?

## What to believe

- **Write down for each fact how you know it**: measured, seen or guessed. Later you'll want to know which of 54,000 colours somebody has looked at.
- *Measured:* **shapes by rule looked good, colours didn't.** We wrote down what our rules said of 28 small houses nobody had looked at, and only then fetched the photos. Ten could be judged. Roofs: 8 of 8 right. Old or new: 9 of 9. Exact colour: 2 of 8. Ten houses are few, so don't read much into any one of these.
- **Compare with somebody who always says the same.** Our rules said rightly whether a house was light or dark for 7 of the 8 where one could tell, and whether it was wood for 5 of 6. That sounds good. But whoever says "light, and of wood" of every house gets 8 of 8 and 6 of 6. For colours nothing we tried beat always saying white.
- **The photo can be wrong as well.** In one of them the street ran where our map had a house. The camera's place couldn't be trusted, and three houses didn't count.

## The laser

- *Measured:* heights of buildings came out well, but **the highest twentieth of the points over a house is often a tree**. The median says more: on 2,850 pitched roofs without a tree it lies 0.54 of the way from the eave to the ridge.
- What it finds over a shed is mostly a tree. So we gave sheds a usual low height, unless one stands alone or its top is as smooth as a roof.
- **Read big files in blocks.** One big area read in one go was up to a metre off with our tools.
- Our lidar's "bare ground" leaves out bridges, so a street dips by 4 m and comes up again.

## Photos of streets

- **Fit whole drives, not single photos.** A photo's own idea of where it was taken is off by metres. Mapillary also gives the points in space that a whole drive has seen ("structure from motion"): lay those on the lidar's walls, and all its photos fit at once, to a metre or two. This took the most hours, and all else rests on it. Only use the cameras you're sure of.
- **Then cut out one front at a time**, with marks at both its ends, and have it read into a form. "?" is a good answer.
- *Measured:* **about 6 in 10 of those pictures could be read.** The rest is trees, vans and shade.
- *Measured:* **two readers who saw different photos agreed on the wall in 3 of 4 cases, and nearly on the colour in 8 of 10.** Our rules agreed with them in 1 of 3 on the wall. We didn't work out how often two would agree by chance where most houses are alike, so take it as a comparison with the rules and no more.
- **Seldom worth it for us:** a second angle for a front that trees hid. Depending on the area, 25 to 40 in 100 of those could be read, for the same work again.
- **Coverage is uneven.** One village had not a single good photo. In some quarters 1 front in 20 is in one. Plan for guessing, and let a house borrow from those around it that were read.
- Look up what the service lets you do. The photos we used are other people's, under a licence of their own (CC BY-SA), and there may be people in them. We published only facts, no photo and no piece of one.

## Joining it up

- **Curbs, sidewalks and streets come from different maps.** We drew true curbs, and kept an older net of lines that people and cars follow. At traffic lights 370 of the 954 corners where its crossings end then lay in the road, 307 of 767 crossings were more than 3 m beside the painted crosswalk, and people waited for the light in the middle of the street. A drawing looks right long before the place works.
- The edge between two areas made at different times shows everything: make the ground of a whole map in one run, or give each tile its neighbours.
- **Terms first.** Some of the best data had no licence for others. For the public version we had to make a large part of the town again without them. Before you build on something, look whether you may also pass on what you make of it.
