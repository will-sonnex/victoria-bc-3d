// The cartoon hand changes nothing you could count or name, whatever its knobs say.
import test from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import { wrong } from "../check.js";
import { KNOBS, LEVELS, SOFT, Toon, warm } from "../hands/toon.js";
const read = () => JSON.parse(fs.readFileSync(new URL("houses/made-up.json", import.meta.url))), draw = (k) => new Toon(read(), k).build();
const where = (t) => t.openings.map((o) => [o.id, o.wall, ...o.at, o.wide, o.high].join());
test("every window is there, once", () => { const d = read(), n = d.parts[0].walls.flatMap((w) => [...(w.bays || []).map((b) => b.lights), ...(w.ground || []).map(() => 1)]).reduce((a, b) => a + b), ids = draw().openings.map((o) => o.id); assert.equal(ids.length, n); assert.equal(new Set(ids).size, n); });
test("no knob moves, adds or takes away a window", () => { const plain = where(draw()); for (const [k, v] of Object.entries(KNOBS)) for (const x of [v * .5, v * 1.6 + .1]) assert.deepEqual(where(draw({ [k]: x })), plain, k); });
const all = (t) => t.pieces.map((p) => p.s);
test("the same each time", () => { const [a, b] = [draw(), draw()].map((t) => all(t).map((s) => [s.P, s.N, s.C, s.I])); assert.deepEqual(a, b); });
test("each level says the same windows, costs less than the one before, and is only numbers", () => {
  let last = Infinity; const plain = where(draw());
  for (const least of LEVELS) { const t = draw({ least }); assert.deepEqual(where(t), plain); let n = 0; for (const { P, N, C, I } of all(t)) { n += I.length; for (const v of [...P, ...N, ...C]) assert(Number.isFinite(v)); assert(Math.max(...I) < P.length / 3); for (let i = 0; i < N.length; i += 3) assert(Math.abs(Math.hypot(N[i], N[i + 1], N[i + 2]) - 1) < .02, `corner ${i / 3} at ${least}`); } assert(n <= last, `${least} costs more`); last = n; }
  assert(last / 3 < 400, `from far off it's still ${last / 3} triangles`);
});
test("every side is seen from outside: light and winding agree", () => { for (const least of LEVELS) for (const { P, N, I } of all(draw({ least }))) for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => P.slice(I[i + k] * 3, I[i + k] * 3 + 3)), u = b.map((v, k) => v - a[k]), v = c.map((x, k) => x - a[k]), g = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], n = [0, 1, 2].map((k) => N[I[i] * 3 + k] + N[I[i + 1] * 3 + k] + N[I[i + 2] * 3 + k]); assert(g[0] * n[0] + g[1] * n[1] + g[2] * n[2] >= -1e-9, `a triangle at ${a} looks the wrong way, at ${least}`); } });
test("warming keeps which colour is lighter, and greys stay nearly grey", () => { let last = -1; for (let i = 0; i <= 40; i++) { const c = warm([i / 40, i / 40, i / 40]), l = c[0] * .21 + c[1] * .72 + c[2] * .07; assert(l > last, `grey ${i}`); last = l; assert(Math.max(...c) - Math.min(...c) < .12, `grey ${i} became ${c}`); } });
test("shapes of its own: each kind is drawn, looks outwards, and none is where it isn't said to be", () => {
  const d = read(), O = { id: "x", of: "stone", at: [10, 20, -30] }, B = [{ ...O, id: "dome", is: "dome", spun: [[3, 0], [2.5, 2], [0, 4]] }, { ...O, id: "turret", is: "turret", sides: 8, spun: [[2, 0], [2, 5], [0, 8]] }, { ...O, id: "spire", is: "spire", raised: { outline: [[-1, -1], [-1, 1], [1, 1], [1, -1]], high: 6, top: 0 } }, { ...O, id: "plinth", is: "plinth", raised: { outline: [[-1, -1], [1, -1], [1, 1], [-1, 1]], high: 2, top: .8 } }, { ...O, id: "block", is: "block", box: [2, 3, 1] }, { ...O, id: "globe", is: "globe", ball: [1, 2, 1] }, { ...O, id: "mast", is: "mast", along: { path: [[0, 0, 0], [0, 9, 0]], radius: .1 } }];
  for (const b of B) { d.parts[0].bodies = [b]; assert.deepEqual(wrong(d), [], b.id); const s = new Toon(d).build().pieces.find((p) => p.id.endsWith("/bodies")).s; let out = 0, vol = 0; const m = [10, 20 + (b.ball ? 0 : 2), -30]; for (let i = 0; i < s.I.length; i += 3) { const [p, q, r] = [0, 1, 2].map((k) => s.P.slice(s.I[i + k] * 3, s.I[i + k] * 3 + 3).map((v, j) => v - m[j])); vol += p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0]); out++; } assert(out > 3 && vol > 0, `${b.id}: ${out} sides, inside out? ${vol}`); for (let i = 0; i < s.P.length; i += 3) assert(Math.hypot(s.P[i] - 10, s.P[i + 2] + 30) < 3.1 && s.P[i + 1] > 17.9 && s.P[i + 1] < 29.1, b.id); }
  d.parts[0].bodies = [{ ...O, is: "nothing" }]; assert.match(wrong(d).join(), /needs one shape/);
});
test("a yard inside: the roof leaves it out, and its walls look into it", () => {
  const d = read(); d.parts[0].courtyards = [{ id: "yard", outline: [[-2, -1], [2, -1], [2, 1], [-2, 1], [-2, -1]], walls: ["a", "b", "c", "d"].map((k) => ({ id: `yard-${k}` })) }]; assert.deepEqual(wrong(d), []);
  const t = new Toon(d).build(), s = t.pieces.find((p) => p.id === "house/round").s; let area = 0; for (let i = 0; i < s.I.length; i += 3) { const p = [0, 1, 2].map((k) => s.P.slice(s.I[i + k] * 3, s.I[i + k] * 3 + 3)); if (p.every((q) => Math.abs(q[1] - 8.12) < .01)) { area += Math.abs((p[1][0] - p[0][0]) * (p[2][2] - p[0][2]) - (p[1][2] - p[0][2]) * (p[2][0] - p[0][0])) / 2; const m = [0, 2].map((k) => (p[0][k] + p[1][k] + p[2][k]) / 3); assert(!(Math.abs(m[0]) < 1.99 && Math.abs(m[1]) < .99), "roof over the yard"); } } assert(Math.abs(area - (48 - 8)) < .01, `the roof is ${area}`);
  const w = t.pieces.find((p) => p.id.endsWith("yard-a")).s; assert(w.N[2] > .9, `it looks ${w.N.slice(0, 3)}`);
});
test("the paint of homes is merry, and nothing else is", () => {
  const strong = (c) => Math.max(...c) - Math.min(...c), light = (c) => c[0] * .2 + c[1] * .7 + c[2] * .1, first = (c) => c.indexOf(Math.max(...c)), draw = (colour, { is = "painted wood", type = "craftsman", seed = 2, clear, trim = "#ebe9e1" } = {}) => { const d = read(); d.type = type; d.seed = seed; d.materials.walls = { ...d.materials.walls, is, finish: undefined, colour }; d.materials.trim = { is: "painted wood", colour: trim }; return new Toon(d, clear === undefined ? {} : { clear }).c; }, wall = (...a) => [...draw(...a).walls];
  // a wall that's only pale has a soft paint, and the house next door another. A colour that was read stays that colour, and is stronger
  assert.equal(new Set(SOFT.map((_, seed) => wall("#dedbd2", { seed }).map((v) => v.toFixed(2)).join())).size, SOFT.length); assert.deepEqual(wall("#dedbd2").map((v) => v.toFixed(4)), wall("#808080").map((v) => v.toFixed(4)));
  for (const c of ["#7a8c70", "#c9ad6c", "#718797"]) { const was = wall(c, { clear: 0 }), is = wall(c); assert.ok(strong(is) > strong(was) * 1.2 && light(is) > light(was) && first(is) === first(was), c); wall(c, { seed: 5 }).forEach((v, i) => assert.ok(Math.abs(v - is[i]) < 1e-6, `${c} was read, whatever the house's number`)); }
  assert.ok(strong(wall("#dedbd2", { type: "sixties flats" })) < strong(wall("#dedbd2")), "flats are softer");
  // a large front that's bare white or grey has a paint as well, and none that's nearly white
  for (let seed = 0; seed < 18; seed++) for (const c of ["#e1ded6", "#9a9a98", "#35373a"]) assert.ok(strong(wall(c, { type: "offices", seed })) > .06, `${c} ${seed}`);
  // brick, and what isn't a home, is as it was read. Pale frames are whiter, dark ones as they were
  for (const [c, o] of [["#dedbd2", { is: "brick" }], ["#7a8c70", { type: "offices" }], ["#dedbd2", { type: "" }]]) { const a = draw(c, o), b = draw(c, { ...o, clear: 0 }); assert.deepEqual([...a.walls], [...b.walls]); assert.deepEqual([...a.trim], [...b.trim]); }
  assert.ok(light(draw("#dedbd2").trim) > light(draw("#dedbd2", { clear: 0 }).trim)); assert.deepEqual([...draw("#dedbd2", { trim: "#35373a" }).trim], [...draw("#dedbd2", { trim: "#35373a", clear: 0 }).trim]);
});
test("the hole of a window with boards round it is as the boards are, not as the wall: or a stripe of wall shows all round the frame", () => {
  const s = new (draw().pieces[0].s.constructor)(), wall = [.5, .1, .1], boards = [.9, .9, .8]; s.wall([0, 0], [6, 0]); s.flat(0, 0, 6, 3, [[2, 1, 3, 2.5, .2, undefined, boards], [4, 1, 5, 2.5, .2]], wall, wall);
  const near = (i, c) => c.every((v, k) => Math.abs(s.C[i * 3 + k] - v) < .02), n = { boards: 0, wall: 0 }; for (let i = 0; i < s.P.length / 3; i++) if (Math.abs(s.N[i * 3 + 2]) < .5) { const first = s.P[i * 3] < 3.5; assert(near(i, first ? boards : wall), `corner ${i}`); n[first ? "boards" : "wall"]++; }
  assert.deepEqual(n, { boards: 16, wall: 16 });
});
