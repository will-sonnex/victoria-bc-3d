// What stands on a sidewalk or a lawn stands on top of it: not in it, and not over it.
import { place as open, sorts } from "../place.js"; import { lively } from "./lively.js"; import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { draw } from "../hands/tile.js";
import { height } from "../height.js";
const place = process.env.PLACES, read = (f) => JSON.parse(fs.readFileSync(f));
test("a bench stands on the ground", { skip: !place && "no place given" }, () => {
  const P = open(place), name = lively(place), D = read(`${place}/tiles/${name}.json`), H = height(D.heights), at = D.things.find((t) => t.is === "bench" && !("top" in t)).at, up = D.surfaces.find((q) => q.is === "sidewalk").up; for (const k of ["trees", "hedges", "wires", "fences", "bridges"]) D[k] = []; D.things = [{ id: "bench 1", is: "bench", at }];
  let low = 1e9; draw({ place: P, tile: D, ground: { cells: [] }, kinds: read(sorts(place, "kinds")), types: {}, houses: null, own: [], street: null }, name, { levels: [0], add: (w, L) => L[0].pieces.forEach((p) => { if (p.id.startsWith("things")) for (let i = 1; i < p.s.P.length; i += 3) low = Math.min(low, p.s.P[i]); }) });
  assert(Math.abs(low - H(...at) - up) < .03, `${(low - H(...at) - up).toFixed(3)} m off the ground`);
});
