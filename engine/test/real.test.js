// Does the realistic hand draw the made-up house, at each detail, with sound numbers, everything facing out, and the same every time?
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { Now, Mesh, MATS } from "../kit/mesh.js";
import { Building } from "../hands/real.js";
const d = JSON.parse(fs.readFileSync(new URL("houses/made-up.json", import.meta.url)));
test("the made-up house at three details", () => {
  let last = Infinity;
  for (const k of [2, 1, 0]) {
    Now.detail = k; const [a, b] = [0, 1].map(() => new Building(d).build().items.map((i) => i.mesh.flat())), n = a.reduce((q, g) => q + g.k, 0); assert(n > 0 && n < last, `detail ${k}: ${n} triangles`); last = n;
    a.forEach((g, i) => { assert.deepEqual(g.v.subarray(0, g.n * 12), b[i].v.subarray(0, g.n * 12)); assert(g.v.subarray(0, g.n * 12).every(Number.isFinite)); for (let t = 0; t < g.k; t++) { assert(g.m[t] < MATS.length); for (let q = 0; q < 3; q++) assert(g.t[t * 3 + q] < g.n); } });
  }
  Now.detail = 2;
});
test("a box faces out on every side, also turned inside out by a mirror", () => {
  for (const M of [[1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]]) { const g = new Mesh().put(new Mesh().box(0, 0, 0, 1, 2, 3, "paint", undefined, { bevel: .1 }), M); let v = 0; const p = (i) => g.v.subarray(g.t[i] * 12, g.t[i] * 12 + 3); for (let t = 0; t < g.k; t++) { const [a, b, c] = [p(t * 3), p(t * 3 + 1), p(t * 3 + 2)]; v += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; } assert(v > 5.7 && v < 6, `${v}`); }
});
