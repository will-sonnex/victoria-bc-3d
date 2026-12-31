// The light's packing (hands/lamp.js): the numbers come back as they were, and light that changes slowly comes back nearly as it was, in few bytes
import test from "node:test"; import assert from "node:assert"; import { kept, light, numbers, write } from "../hands/lamp.js"; import { dice } from "../hands/toon.js";
test("numbers come back", () => { const r = dice("lamp"), jobs = [[300, false], [1, true], [2000, true], [40, false]], V = Int8Array.from({ length: 2341 * 3 }, () => Math.round((r() - .5) ** 5 * 4000)); assert.deepEqual(numbers(jobs, write(jobs, V)), V); });
test("a wall and a coarser one", () => {
  const wall = (n) => { const P = [], N = [], I = [], E = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = i / n * 12, y = j / n * 6, g = 90 + y * 12 + 10 * Math.sin(x); P.push(x, y, 3); N.push(0, 0, 1); E.push(g + 8, g, g - 5); } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; I.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1); } return { P: Float32Array.from(P), N: Float32Array.from(N), I, E }; };
  const far = wall(6), near = wall(40), A = new Int8Array(far.P.length), B = new Int8Array(near.P.length), a = light(far, 3, null, null, A, 0, far.E), b = light(near, 2, null, kept(far, null, a), B, 0, near.E); let off = 0, most = 0; b.forEach((v, i) => { const e = Math.abs(v - near.E[i]); off += e / b.length; most = Math.max(most, e); }); assert(off < 5 && most < 18, `off by ${off}, at most ${most}`);
  const jobs = [[49, false], [1681, true]], V = new Int8Array([...A, ...B]), bytes = write(jobs, V); assert(bytes.length < 1700, `${bytes.length} bytes for ${b.length / 3} corners`); const W = numbers(jobs, bytes); assert.deepEqual(light(near, 2, null, kept(far, null, light(far, 3, null, null, W, 0)), W, 49), b);
  // only some of its corners: the others get an even light, and don't count
  const u = Uint8Array.from({ length: 1681 }, (_, i) => +(i % 41 < 20)), C = new Int8Array(u.reduce((n, v) => n + v, 0) * 3), c = light(near, 2, u, null, C, 0, near.E); assert.equal(c[(41 * 3 - 1) * 3], 115); assert(Math.abs(c[1] - near.E[1]) < 18);
});
test("a faint colour isn't lost on the ground", () => {
  const r = dice("ground"), n = 60, P = [], N = [], I = [], E = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const g = 120 + r() * 6; P.push(i, 0, j); N.push(0, 1, 0); E.push(g - 5 + r() * 2, g, g + 5 + r() * 2); } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
  const s = { P: Float32Array.from(P), N: Float32Array.from(N), I }, off = (even) => { const V = new Int8Array(P.length), e = light(s, 3, null, null, V, 0, E, even); assert.deepEqual(light(s, 3, null, null, V, 0), e); let d = 0; for (let i = 0; i < e.length; i += 3) d += (e[i] - e[i + 1] - E[i] + E[i + 1]) / (n + 1) ** 2; return Math.abs(d); };
  assert(off(true) < 1 && off(false) > 2, `${off(true)} and ${off(false)}`);
});
