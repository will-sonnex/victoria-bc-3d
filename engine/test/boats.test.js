// Boats: every kind is drawn at every level, looks outwards, costs less from further off, and a mast is there from afar.
import test from "node:test";
import assert from "node:assert";
import { BOATS, BUILD } from "../hands/toon_boats.js";
import { LEVELS, Shape } from "../hands/toon.js";
import { Scene } from "../hands/toon_street.js";
const scene = (least) => new Scene({ street: { heights: { "along z": [[0, 0], [-1, 0]] }, kerbs: { high: .12 }, colours: {} }, kinds: {}, words: {}, buildings: [], without: [] }, { line: [], pieces: [], kerbs: [] }, { least });
const draw = (is, least, more) => { const s = new Shape(); s.stand([0, 0], 0, 0); BOATS[is.replaceAll(" ", "_")].call(Object.assign(scene(least), BOATS), s, { id: "x", is, trim: "#2f4e74", ...more }); return s; };
for (const is of Object.keys(BUILD)) test(`a ${is}`, () => {
  for (const long of [undefined, BUILD[is].long * 1.35]) { let last = 1201; for (const least of LEVELS) { const s = draw(is, least, { long }), n = s.I.length / 3; assert(n <= last, `${n} triangles at ${least}, and ${last} before`); last = n;
    for (const v of [...s.P, ...s.N, ...s.C]) assert(Number.isFinite(v));
    for (let i = 0; i < s.I.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => s.P.slice(s.I[i + k] * 3, s.I[i + k] * 3 + 3)), e = b.map((v, k) => v - a[k]), f = c.map((v, k) => v - a[k]), m = s.N.slice(s.I[i] * 3, s.I[i] * 3 + 3), d = (e[1] * f[2] - e[2] * f[1]) * m[0] + (e[2] * f[0] - e[0] * f[2]) * m[1] + (e[0] * f[1] - e[1] * f[0]) * m[2]; assert(d > -1e-6, `a side looks inwards at ${least}`); } } assert(last <= 60, `${last} from afar`); }
});
test("from afar the mast is still there", () => { const s = draw("sailing boat", LEVELS.at(-1)); let top = 0; for (let i = 1; i < s.P.length; i += 3) top = Math.max(top, s.P[i]); assert(top > 12); });
