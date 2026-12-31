// Does the check let a good description through, and notice each way of spoiling it?
import test from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import { wrong } from "../check.js";
const read = () => JSON.parse(fs.readFileSync(new URL("houses/made-up.json", import.meta.url))), wall = (d, i = 0) => d.parts[0].walls[i];
test("a good one", () => assert.deepEqual(wrong(read()), []));
const SPOILT = {
  "a word nobody knows": [(d) => { d.parts[0].turret = 1; }, /nobody knows the word "turret"/], "a word that's missing": [(d) => { delete d.parts[0].top; }, /"top" is missing/],
  "a material that isn't there": [(d) => { d.parts[0].wall = "marble"; }, /marble/], "an opening that isn't there": [(d) => { d.parts[0].storeys[0].opening = "oval"; }, /oval/],
  "a colour": [(d) => { d.materials.brick.colour = "red"; }, /colour like/], "not a number": [(d) => { d.parts[0].top = "8"; }, /isn't a number/], "how it's known": [(d) => { d.known.roof = "probably"; }, /should begin with/],
  "the same id twice": [(d) => { wall(d).bays[1].id = "a1"; }, /the id "a1"/], "a window past the end": [(d) => { wall(d).bays[0].at = 5.9; }, /on a wall of/], "windows in each other": [(d) => { wall(d).bays[1].at = 2.5; }, /runs into/],
  "a wall too many": [(d) => { d.parts[0].walls.push({ id: "e" }); }, /walls, and there are/], "upside down": [(d) => { d.parts[0].storeys[0].head = 3; }, /under its sill/], "a corner that isn't there": [(d) => { d.parts[0].crowns[0].corners = [0, 9]; }, /one of its corners/],
  "a pier with two places": [(d) => { wall(d, 3).piers = [{ id: "p", at: 1, "from right": 1, wide: .5 }]; }, /and only one/], "a word that a list has anyway": [(d) => { d.parts[0].wall = "constructor"; }, /constructor/], "a door without a step": [(d) => { const o = d.openings.shop; delete o.pane; o.leaves = 2; }, /no door/],
  "a blind where no window is": [(d) => { d.blinds = { "a9/1/1": .5 }; }, /no such window/], "a blind too long": [(d) => { d.blinds = { "a1/1/1": 2 }; }, /from 0 to 1/],
  "nothing at all": [(d) => { for (const k in d) delete d[k]; }, /missing/],
};
for (const [name, [spoil, says]] of Object.entries(SPOILT)) test(name, () => { const d = read(); spoil(d); const w = wrong(d); assert(w.length, "it noticed nothing"); assert.match(w.join("\n"), says); });
