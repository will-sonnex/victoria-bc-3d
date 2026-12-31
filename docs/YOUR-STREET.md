# Describe your own street

You write down what's there. The engine makes it. This goes from one house to a street in about half an hour, and at the end says how to get your real one out of open maps.

You need what the [front page](../README.md#try-it-in-five-minutes) says. Then:

    cp -r places/one-house places/my-street
    node engine/tools/walk.mjs places/my-street

Open http://localhost:8000. You see one house, a tree and a lamp by a street that goes nowhere:

![One small green house with a porch, a tree and a street lamp](pictures/one-house.jpg)

Leave that running, with the page beside your editor. Each time you save `places/my-street/make.py` the page shows it, a second or two later. If something is wrong, the page says what.

`make.py` only writes two files, `tiles/0_0.json` (the ground) and `houses/0_0.json`. Write them by hand if you like, or with any other language: only the files count.

## 1. Where things are

Everything is in metres. **x goes east, y goes up, z goes SOUTH.** So a bigger z is further down on a map with north at the top. A tile is a square of 400 m, and its north-west corner here is 0, 0.

The street lies along z = 200. Everything on the ground is a surface with a word (`road`, `sidewalk`, `grass`, `path`, `water`, `gravel`, `driveway`...) and an outline. Surfaces shouldn't overlap or leave gaps: each spot of ground is one thing. `up` is how far a surface lies above the ground, and a `kerb` is the little step between the two, given in the direction that has the road on its right.

## 2. One line is a house

```python
{"id": "house 1", "type": "craftsman", "seed": 1, "outline": rect(190, 172, 200, 185)[::-1],
 "foot": 9.6, "ground": 10.7, "top": 13.8, "front": 0, "known": {...}}
```

| Word | What it says |
|---|---|
| `outline` | its corners as seen from above. For the walls to face out, go round with the house on your left as you look at a map |
| `front` | which side looks to the street: 0 is from the first corner to the second |
| `foot`, `ground`, `top` | heights: where its walls begin (a little in the earth), its ground floor, and where the walls end |
| `type` | what sort of house. `engine/sorts/types.json` has some thirty, each with a sentence that says what it's like |
| `seed` | a number to throw dice with, for whatever you don't say. The same number always gives the same house |
| `known` | how you know. More about that in 4 |

Porch, steps, windows, boards and corner posts aren't in there. They come from the type: that's what a craftsman house has. Change `"craftsman"` to `"foursquare"`, or the seed to 2, and save.

## 3. More houses, with roofs

A roof is a box to cover and the height of its ridge. Let's not type that for each house. Put this in place of the line that begins with `houses =`:

<!-- step 3: houses -->
```python
def house(n, kind, x, wide=10, deep=13, high=3.2, **facts):
    """A house on the north side. x: its west corner. high: how high its walls are."""
    o = [[x, 185], [x + wide, 185], [x + wide, 185 - deep], [x, 185 - deep]]; floor = hill(x, 185) + .7; top = floor + high; ridge = top + .42 * min(wide, deep)
    return {"id": f"house {n}", "type": kind, "seed": n, "outline": o, "front": 0, "foot": floor - 1.2, "ground": floor, "top": top, "ridge": ridge,
            "roof": [{"is": "gable", "box": [o[1], o[2], o[3], o[0]], "ridge": ridge}], "known": {"outline": "made up", "heights": "made up"}, **facts}
houses = [
    house(1, "craftsman", 172),
    house(2, "queen anne cottage", 190),
    house(3, "foursquare", 212, high=6.2),
]
```

![Three houses in a row, each of another sort](pictures/three-houses.jpg)

`"is": "hip"` makes a roof that slopes on all four sides.

**The other side of the street:** turn the outline round, so that its first side looks north to the road: `[[x + wide, 215], [x, 215], [x, 215 + deep], [x + wide, 215 + deep]]`. That side is `front` 0 again.

## 4. Say what you know

This is the heart of it. Walk down the street, look, and write down what you see. **Whatever you say wins over the type, and the type wins over chance.** So a description can begin rough and get truer, a word at a time:

<!-- step 4: facts -->
```python
houses[0].update({"walls": "shingles", "colours": ["#7f9276", "#ebe9e1", "#7a3b2e"], "porch": "full"})
houses[1].update({"walls": "drop siding", "colours": ["#d6cba8", "#8a4a3c", "#3e4448"], "bay": True})
houses[2].update({"walls": "stucco", "colours": ["#dddad0", "#5f7d99", "#4d4a42"], "roof colour": "#5b4a42", "dormers": 0})
for h in houses: h["known"].update({"walls": "seen from the sidewalk", "colours": "seen from the sidewalk"})
```

![The same three houses, painted as described](pictures/three-seen.jpg)

(Put it after the houses.) `colours` are the wall, the trim and the front door. Some more words: `storeys`, `balconies`, `awning`, `arched`, `chimneys`, `brick`, and `fence`, which also wants to know where it goes: `front edge`, the two ends of the line where the yard meets the street. [The contract](DESCRIBING.md) has the exact format. If you spell one wrong, `node engine/tools/check.mjs places/my-street` says so.

Don't be surprised if a white house comes out mint or salmon: the cartoon gives pale walls a soft paint, so that a street isn't all beige. As in life they stay white (step 8).

**`known` is not a comment.** Write how you know each fact: measured, seen or guessed. Nothing is drawn differently for it. But in a year, or for somebody else, it's the difference between a fact and an invention. If you guessed, say so: a guess that says it's one can be mended.

And describe what's there, not how it should look in your picture. If the cartoon paints a wall too pale, that's for the cartoon to mend. The description stays true, and every other renderer gets it right too.

## 5. A hill

<!-- step 5: hill -->
```python
hill = lambda x, z: 10 + 4 * math.sin(x / 60)
```

(and `import math` at the top). The street, the walks and the kerbs follow the ground by themselves. A house doesn't bend: it stands level, on a base that's higher on one side, and gets as many steps as its door needs. For that it wants to know how high the ground is at each of its corners. Add to the end of `house`, just before `return`:

<!-- step 5: lie -->
```python
    lie = [hill(*p) for p in o]; floor = max(lie[:2]) + .5; top = floor + high; ridge = top + .42 * min(wide, deep); facts = {"lie": lie, **facts, "foot": min(lie) - .4}
```

![The three houses on a slope, each with its steps](pictures/on-a-hill.jpg)

## 6. Shops, trees, things

<!-- step 6: shops -->
```python
o = [[232, 190], [248, 190], [248, 174], [232, 174]]; lie = [hill(*p) for p in o]
houses.append({"id": "house 4", "type": "old shops", "seed": 4, "outline": o, "front": 0, "foot": min(lie) - .4, "ground": max(lie[:2]) + .15, "top": max(lie) + 8, "lie": lie,
               "shops": [{"wall": 0, "at": 4, "wide": 8}, {"wall": 0, "at": 12, "wide": 8}], "awning": True, "known": {"outline": "made up"}})
trees += [[2, 168, 212, 11, 3.4, "oak"], [3, 186, 214, 7, 2.2, "cherry"], [4, 262, 182, 13, 2.4, "fir"]]
things += [{"id": "bench 1", "is": "bench", "at": [226, 194], "turned": 0}, {"id": "hydrant 1", "is": "hydrant", "at": [229, 194.7], "turned": 0}]
```

![A block of shops beside the houses, with awnings, a bench and trees](pictures/with-shops.jpg)

`engine/sorts/kinds.json` lists the trees. A thing is called what people call it: `bench`, `bin`, `hydrant`, `street light`, `picnic table`, `swings`.

## 7. Where on earth

Right-click your house in any map on the web and take its two numbers. Then

    node engine/tools/earth.mjs 52.0116,4.3571

gives a line for your `place.json`: the anchor that x 0, z 0 stands for. From then on you can say where in latitude and longitude (`see.mjs` with `--at`), and look up any spot's x and z with `node engine/tools/earth.mjs places/my-street LAT,LONG`. A place that's nowhere simply has no such line.

## 8. As in life

Everything so far was the cartoon. This makes the other one, with materials, light and shadows:

    .venv/bin/pip install -r engine/requirements.txt          # 350 MB, once
    sh explorer/build.sh places/my-street CACHE MY-DATA                # the first time 3 minutes on four cores, 12 on one
    node explorer/serve.mjs MY-DATA                           # http://localhost:8130. T changes the renderer

Each place wants a DATA of its own: Victoria's from the web can't lie in the same folder. CACHE does for all.

## 9. Now a real street

You could measure your street and type it in, and for ten houses that's an afternoon. For more, let open maps do it. `sources/` fetches the streets and buildings of any place from [Overture Maps](https://overturemaps.org), which has OpenStreetMap's in it, and the heights of ground, walls, roofs and trees from a lidar survey, and writes the same files as above.

**What works today:** anywhere that Canada's lidar covers (most of its cities). For another country you'd put its height model in place of ours, in `sources/get.py`: it wants one picture of the ground's height and one of the surface's, 1 m to a dot. That's the most useful thing you could send back to us. Read [sources/README.md](../sources/README.md) first.

What comes out is a true skeleton: every house where it is and as high as it is, with a guessed look. Then walk down your street, and do step 4.

**Sorts of houses.** The ones here are those of a city on Canada's Pacific coast. A street in Delft or Osaka wants sorts of its own: `engine/sorts/types.json` is rules in plain words: put a copy of it into the folder of your place, and yours counts there.

**Be a good neighbour.** Describe houses, not the people in them. No names, no numbers of houses, no faces from photos, and nothing that you couldn't see from the sidewalk.
