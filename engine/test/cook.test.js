// A tile cooked bit by bit is the tile cooked at once: the same pieces at the fine levels, whichever are asked for together.
import { place as open, sorts } from "../place.js"; import { lively } from "./lively.js"; import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { cook, recipe, refine, slim, COARSE } from "../hands/cook.js";
import { lines } from "../lines.js";
const place = process.env.PLACES, read = (f) => JSON.parse(fs.readFileSync(f));
test("a few pieces at a time and all at once", { skip: !place && "no place given" }, () => {
  const P = open(place), name = lively(place), D = read(`${place}/tiles/${name}.json`), some = (l) => ({ ...l, houses: l.houses.filter((_, i) => i % 6 === 0) }), files = () => ({ place: P, tile: structuredClone(D), ground: { cells: [] }, kinds: read(sorts(place, "kinds")), types: read(sorts(place, "types")), houses: some(lines(place, [name])), own: [], street: null });
  for (const k of ["trees", "things", "hedges", "walls"]) if (D[k]) D[k] = D[k].filter((_, i) => i % 5 === 0); D.wires = [];          // a part of it will do
  const lit = new Map(), r = recipe(files(), name, (id, k) => { const n = lit.get(`${id} ${k}`); return new Uint8Array(n * 3).fill(90); }, (id, k, n) => lit.set(`${id} ${k}`, n)), done = cook(r, name), kept = { ...files(), big: r.files.big, kept: {} };
  for (const k of [1, 0]) {
    const all = new Map(refine(done, { ...files(), big: r.files.big }, name, k).map((c) => [c.id, c.levels[k]])), names = [...all.keys()], bits = new Map(); for (let i = 0; i < 6; i++) { const only = new Set(names.filter((_, j) => (j * 7 + (j >> 3)) % 6 === i)); for (const c of refine(done, kept, name, k, { only })) { assert(only.has(c.id), `${c.id} wasn't asked for`); bits.set(c.id, c.levels[k]); } }
    assert.deepEqual([...bits.keys()].sort(), [...names].sort()); for (const [id, s] of all) for (const w of ["P", "N", "C", "I", "E"]) { const a = bits.get(id)[w], b = s[w]; assert(a.length === b.length && !b.some((v, i) => v !== a[i]), `${id}: ${w}`); };
  }
  const before = refine(done, { ...files(), big: r.files.big }, name, 0), after = refine(slim(done), { ...files(), big: r.files.big }, name, 0); before.forEach((c, i) => c.levels[0].E.forEach((v, j) => assert(Math.abs(v - after[i].levels[0].E[j]) < 1.5, `${c.id}: ${v} is ${after[i].levels[0].E[j]}`)));
  assert(COARSE.length === 3);
});
