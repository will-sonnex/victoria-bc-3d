// What a game adds is drawn, and changes nothing of the place.
import { place as open, sorts } from "../place.js"; import { lively } from "./lively.js"; import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { draw } from "../hands/tile.js";
import { more } from "../hands/toon_things.js";
const place = process.env.PLACES, read = (f) => JSON.parse(fs.readFileSync(f));
test("a game's own things", { skip: !place && "no place given" }, () => {
  const P = open(place), name = lively(place), D = read(`${place}/tiles/${name}.json`), at = D.things[0].at; for (const k of ["trees", "things", "hedges"]) D[k] = D[k].slice(0, 200); D.wires = [];
  const all = (extra) => { const m = new Map(), t = draw({ extra, place: P, tile: structuredClone(D), ground: { cells: [] }, kinds: read(sorts(place, "kinds")), types: {}, houses: null, own: [], street: null }, name, { add: (w, L) => L.forEach((l, k) => l.pieces.forEach((p) => m.set(`${p.id} ${k}`, p.s.P))) }); return [m, t.solid.posts.length]; };
  more({ paper_star(s) { s.box(-.2, 0, -.2, .2, .4, .2, this.w("#ffcc00"), 0, "b"); } }, { "paper star": .2 });
  const [a, n] = all(), [b, m] = all({ things: [{ id: "star 1", is: "paper star", at }] }); assert(m === n + 1); assert(b.size > a.size); for (const [k, p] of a) assert.deepEqual(b.get(k), p, k); for (const k of b.keys()) assert(a.has(k) || k.startsWith("extra "), k);
  more({ bench() {} }); assert.throws(() => all(), /the place's own/);
});
