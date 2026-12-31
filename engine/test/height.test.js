import test from "node:test";
import assert from "node:assert";
import { height } from "../height.js";
const h = height({ west: 100, north: -20, every: 5, rows: [[0, 1, 2], [3, 4, 9], [6, 7, 8]] });
test("on the points it's the points", () => { assert.equal(h(100, -20), 0); assert.equal(h(110, -15), 9); assert.equal(h(105, -10), 7); });
test("no steps anywhere, and flat beyond the edge", () => { for (let x = 100; x < 110; x += .37) for (let z = -20; z < -10; z += .41) assert(Math.abs(h(x, z) - h(x + .01, z + .01)) < .04, `${x} ${z}`); assert.equal(h(0, -100), 0); assert.equal(h(999, 999), 8); });
