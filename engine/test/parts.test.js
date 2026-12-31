// A recipe in two parts is the same tile: the same shapes at every level, light that's only a little coarser, and each part can be cooked by itself.
import { place as open, sorts } from "../place.js"; import { lively } from "./lively.js"; import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { cook, recipe, refine } from "../hands/cook.js";
import { cookBoth, cookClose, cookFar, describe, split } from "../hands/parts.js";
import { lines } from "../lines.js";
const place = process.env.PLACES, read = (f) => JSON.parse(fs.readFileSync(f));
// ground of our own: a cell of squares cut in two, near by and from afar, with a line painted on it, and one triangle that's only a line
function ground(D) {
  const [x, z] = [D.heights.west, D.heights.north], cells = [];
  for (const [a, b] of [[0, 0], [1, 0], [2, 3]]) {
    const area = (of, far, paint, w, from = 0) => { const P = [], T = [], had = new Map(), at = (i, k) => { const n = i * 9 + k; if (!had.has(n)) had.set(n, P.push(+(x + a * 80 + from + i * w + (i % 2) * .137).toFixed(3), +(z + b * 80 + k * w).toFixed(3)) / 2 - 1); return had.get(n); }; for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { const q = [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)]; T.push(q[0], q[2], q[1], q[0], q[3], q[2]); } T.push(0, 0, 2); return { of, up: far ? 0 : .02, at: null, paint, far, P, T }; };
    cells.push({ id: `ground ${a} ${b}`, areas: [area("grass", true, false, 20), area("grass", false, false, 5), area("white", false, true, .4, 7), area("road", false, false, 5, 20), area("road", true, false, 10)] });
  }
  return { cells };
}
test("two parts are the same tile", { skip: !place && "no place given" }, () => {
  const P = open(place), name = lively(place), D = read(`${place}/tiles/${name}.json`), some = (l) => ({ ...l, houses: l.houses.filter((_, i) => i % 6 === 0) }), G = ground(D); for (const k of ["trees", "things", "hedges", "walls"]) if (D[k]) D[k] = D[k].filter((_, i) => i % 5 === 0); D.wires = [];
  const files = () => ({ place: P, tile: structuredClone(D), ground: structuredClone(G), kinds: read(sorts(place, "kinds")), types: read(sorts(place, "types")), houses: some(lines(place, [name])), own: [], street: null });
  const lit = new Map(); let turn = 7; const r = recipe(files(), name, (id, k) => Uint8Array.from({ length: lit.get(`${id} ${k}`) * 3 }, (_, i) => 90 + (turn = (turn * 73 + i) % 101)), (id, k, n) => lit.set(`${id} ${k}`, n)), fresh = () => ({ files: JSON.parse(JSON.stringify(r.files)), light: r.light });
  const old = cook(fresh(), name), { far, close } = split(fresh(), name), done = cookFar(far, name), levels = new Map(done.pieces.map((c) => [c.id, { ...c.levels }]));
  for (const l of levels.values()) assert(!l[2], "from afar there's nothing of the close level");
  const near = cookClose(close, done, name); for (const c of near) { assert.deepEqual(Object.keys(c.levels), "2" in (levels.get(c.id) || {}) ? [] : c.levels[3] || c.levels[4] ? Object.keys(c.levels) : ["2"]); levels.set(c.id, { ...levels.get(c.id), 2: c.levels[2] }); }
  const bag = (s) => { const o = []; for (let i = 0; i < s.I.length; i += 3) { const q = [0, 1, 2].map((k) => { const j = s.I[i + k] * 3; return [...s.P.slice(j, j + 3), ...s.N.slice(j, j + 3), ...s.C.slice(j, j + 3)].join(); }); o.push([0, 1, 2].map((m) => [q[m], q[(m + 1) % 3], q[(m + 2) % 3]].join("|")).sort()[0]); } return o.sort(); };
  let n = 0, off = 0, corners = 0; for (const c of old.pieces) for (const k of [2, 3, 4]) { const a = c.levels[k], b = levels.get(c.id)?.[k]; assert.equal(b?.P.length || 0, a?.P.length || 0, `${c.id}, level ${k}`); if (!a) continue; n++; assert.deepEqual(bag(b), bag(a), `${c.id}, level ${k}: other shapes`);
    if (/^(trees|hedges|plant|ground)/.test(c.id)) continue; a.E.forEach((v, i) => { const e = Math.abs(v - b.E[i]); off += e; corners++; assert(e <= (k === 2 ? 34 : 24), `${c.id}, level ${k}: its light was ${v} and is ${b.E[i]}`); }); }
  assert(off / corners < 8, `light is off by ${off / corners}, and it was thrown with dice`);
  assert(n > 50); assert.deepEqual(done.tile.solid, old.tile.solid);
  // a few at a time, and in any order
  const two = cookFar(far, name), names = near.map((c) => c.id); for (const i of [2, 0, 1]) { const only = new Set(names.filter((_, j) => j % 3 === i)); for (const c of cookClose(close, two, name, { only })) { assert(only.has(c.id)); const s = near.find((q) => q.id === c.id).levels[2]; for (const w of ["P", "I", "E"]) assert.deepEqual(c.levels[2][w], s[w], `${c.id} by itself: ${w}`); } }
  // both at once are the same as one after the other, to the last bit, and in the order that cook() has
  const both = cookBoth(far, close, name), one = []; assert.deepEqual(both.pieces.map((c) => c.id), old.pieces.map((c) => c.id)); assert.deepEqual(both.tile.solid, old.tile.solid);
  for (const c of both.pieces) for (const k of [2, 3, 4]) { const s = c.levels[k], q = levels.get(c.id)?.[k]; assert.equal(!s, !q, `${c.id}, level ${k}`); if (s) for (const w of ["P", "N", "C", "I", "E"]) assert.deepEqual(s[w], q[w], `${c.id}, level ${k}, both at once: ${w}`); }
  cookBoth(far, close, name, { take: (c) => { one.push(c.id); assert(Object.values(c.levels).every((s) => s.E?.length === s.P.length)); } }); assert(one.length && new Set(one).size === one.length, "a building's piece came twice");
  // and the description alone is what those have who drew all of it. It hands over its own each time
  { const d = describe(far, close); assert.deepEqual(d.kept, {}); assert.deepEqual(d, { ...cookBoth(far, close, name).files, kept: {} }); const only = new Set(names.slice(0, 40)), [x, y] = [refine(both, both.files, name, 1, { only }), refine(both, d, name, 1, { only })]; assert(x.length > 5); x.forEach((c, i) => ["P", "I", "E"].forEach((w) => assert.deepEqual(y[i].levels[1][w], c.levels[1][w]))); }
  { const kept = {}, seen = []; const q = cookBoth(far, close, name, { kept, take: () => seen.push(Object.keys(kept).length) }); assert(q.files.kept === kept && seen.at(-1) > 0, "what's kept can be seen while pieces come"); const d = describe(far); assert(d.ground.cells.every((c) => c.areas.every((a) => a.n >= 0 && !a.P)) && d.houses && d.tile.heights); assert.deepEqual(d.houses, JSON.parse(JSON.stringify(r.files.houses))); }
  // finer ones borrow their light from what's there: from afar only, or close by
  for (const d of [cookFar(far, name), done]) assert(refine(d, d.files, name, 1, { only: new Set(names.slice(0, 30)) }).every((c) => c.levels[1].E.every((v) => v >= 0 && v <= 255)));
  // buildings handed over one by one are the same as those that are kept
  const given = []; cookFar(far, name, { take: (c) => given.push(c.id) }); assert(given.length && given.every((id) => levels.has(id)));
  // what whoever draws them has of its own isn't sent light for, and is still lit somehow. All the rest is
  const unlit = { pieces: ["tree"], things: ["bench", "bin", "street light", "bush"], green: true, small: true }, less = split(fresh(), name, { unlit }), all = cookBoth(less.far, less.close, name), then = cookFar(less.far, name); assert(less.far.length + less.close.length < far.length + close.length);
  const after = new Map(cookClose(less.close, then, name).map((c) => [c.id, c])); for (const c of all.pieces) for (const k of [2, 3, 4]) { const s = c.levels[k]; if (!s) continue; assert.equal(s.E.length, s.P.length); assert(s.E.every((v) => v >= 0 && v <= 255)); if (k === 2) assert.deepEqual(after.get(c.id).levels[2].E, s.E); }
});
