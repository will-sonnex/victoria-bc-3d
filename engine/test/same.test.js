// Our own mathematics against the machine's, and that the hand uses nothing else: a tile has to have the same corners on every device.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { Math as Same } from "../kit/same.js";
test("as good as the machine's", () => {
  let s = 1; const r = () => (s = s * 16807 % 2147483647) / 2147483647, near = (a, b, w) => assert(Math.abs(a - b) <= 4e-15 * Math.max(1, Math.abs(b)), `${w}: ${a} and ${b}`);
  for (let i = 0; i < 200000; i++) { const x = (r() - .5) * 400, y = (r() - .5) * 400, u = r() * 50, v = r() * 3; near(Same.sin(x), Math.sin(x), `sin ${x}`); near(Same.cos(x), Math.cos(x), `cos ${x}`); near(Same.atan2(y, x), Math.atan2(y, x), `atan2 ${y} ${x}`); near(Same.hypot(x, y), Math.hypot(x, y), "hypot"); near(Same.cbrt(x), Math.cbrt(x), "cbrt"); near(Same.pow(u, v), u ** v, `${u} ** ${v}`); }
  for (const [y, x] of [[0, 1], [0, -1], [1, 0], [-1, 0], [0, 0]]) near(Same.atan2(y, x), Math.atan2(y, x), `atan2 ${y} ${x}`); assert.equal(Same.pow(0, 2), 0); assert.equal(Same.sin(0), 0);
});
test("the cartoon's hand uses it everywhere", () => {
  for (const f of ["hands/toon.js", "hands/toon_street.js", "hands/toon_house.js", "hands/toon_things.js", "hands/toon_boats.js", "hands/tile.js", "expand.js", "height.js", "roof.js", "light/borrow.js"]) { const t = fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8"); assert(/import \{ Math \} from "\.\.?\/kit\/same\.js"/.test(t), `${f} takes the machine's`); const p = t.match(/\*\* *(\.\d|\d*\.\d|[a-zA-Z(])/); assert(!p, `${f}: a power that isn't whole, ${p?.[0]}`); }
});
