// A playground's floor in its own colour, and a bridge with a street on it: made of whole numbers all through, facing up, and as high as the description says.
import test from "node:test"; import assert from "node:assert/strict"; import { MEAN, PAVED, cut, ground, walls } from "../things.js"; import { Mesh } from "../../engine/kit/mesh.js";
const heights = { west: 0, north: 0, every: 5, rows: Array.from({ length: 81 }, () => Array(81).fill(3)) }, whole = (g) => { assert(g.n > 0); for (let i = 0; i < g.n * 12; i++) assert(Number.isFinite(g.v[i]), `corner ${i / 12 | 0}`); };
test("a floor of rubber has the colour it's given", () => {
  const P = [0, 0, 500, 0, 0, 500], b = new ArrayBuffer(20); new Int16Array(b, 0, 6).set(P); new Uint16Array(b, 12, 3).set([0, 1, 2]); const t = { corner: [0, 0], size: 400, heights, trees: [], flats: [], bridges: [], steps: [], areas: [["rubber", .12, null, 0, 3, 3, 0, "#647f96"]] }, g = ground(t, b); whole(g);
  const at = (c) => Array.from(ground({ ...t, areas: [["rubber", .12, null, 0, 3, 3, 0, ...c]] }, b).v.subarray(0, 12)); assert.notDeepEqual(at(["#647f96"]), at(["#a8645f"])); assert.notDeepEqual(at(["#647f96"]), at([]));
});
test("a bridge has a street, two sidewalks and its lines, all facing up", () => {
  const bridge = { id: "bridge 1", is: "bridge", way: [[10, 10], [50, 10]], heights: [5, 7], wide: 11 }, tile = (b, decks = []) => ({ bridges: [b], decks, walls: [], steps: [] }), bare = walls(tile(bridge)), g = walls(tile({ ...bridge, road: 8 }, [{ on: "bridge 1", of: "yellow", way: [[10, 10], [50, 10]], wide: .16 }])); whole(g); assert(g.n > bare.n);
  const v = (k) => Array.from(g.v.subarray(k * 12, k * 12 + 3)); let up = 0; for (let i = bare.k * 3; i < g.k * 3; i += 3) { const [a, b, c] = [0, 1, 2].map((q) => v(g.t[i + q])), y = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]); if (Math.abs(y) > 1e-4) { up++; assert(y > 0, "one looks down"); for (const p of [a, b, c]) { const h = 5 + (p[0] - 10) / 20; assert(p[1] - h > 0 && p[1] - h < .13, `${p}`); } } } assert(up > 20, `${up}`);
});
test("a big flat roof is cut into small pieces, just as large together, and walls stay whole", () => {
  const g = new Mesh(); g.poly([[0, 0], [60, 0], [60, 25], [0, 25]], 9, "concrete", [1, 1, 1]); g.quad([0, 0, 0], [60, 0, 0], [60, 9, 0], [0, 9, 0], "concrete", [1, 1, 1]); const area = (m, up) => { let s = 0; for (let k = 0; k < m.k; k++) { const [a, b, c] = [0, 1, 2].map((q) => m.v.subarray(m.t[k * 3 + q] * 12, m.t[k * 3 + q] * 12 + 12)); if (a[4] > .9 !== up) continue; const y = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]); if (up) assert(y > 0); s += up ? y / 2 : 1; } return s; }, walls = area(g, false), o = cut(g); near(area(o, true), 1500, .01); assert.equal(area(o, false), walls); assert(o.k > 150 && o.k < 1500, `${o.k}`); whole(o);
  for (let k = 0; k < o.k; k++) { const p = [0, 1, 2].map((q) => o.v.subarray(o.t[k * 3 + q] * 12, o.t[k * 3 + q] * 12 + 12)); if (p[0][4] > .9) for (let q = 0; q < 3; q++) assert(Math.hypot(p[q][0] - p[(q + 1) % 3][0], p[q][2] - p[(q + 1) % 3][2]) < 4.01); }
});
const near = (a, b, e) => assert(Math.abs(a - b) < e, `${a}, not ${b}`);
test("every sort of ground can be given a colour of its own", () => { for (const [k, [m]] of Object.entries(PAVED)) assert(MEAN[m]?.length === 3, `${k} lies on ${m}, whose mean colour nobody knows`); });
