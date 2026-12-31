// The light of a tile, small: for each corner how far it's from a forecast, in steps, through a coder that learns (kit/coder.js). A fifth of what it is zipped. Used by parts.js. Nothing of node's or the browser's.
// The forecast is what the next coarser level of the same piece has near there, on the same side, and how far off that was for the corners it shares a triangle with. After that each corner goes a little nearer to its neighbours, or one would see the steps.
// What's written can be read without any shapes (`numbers`), so a device may draw the pieces in any order, or only some. And the forecast only uses sums that come out the same everywhere.
import { NUM, Reader, Writer, chances, num } from "../kit/coder.js";
// how coarse, for each level: how bright, which colour (of 255), and from what part of a step on it's rounded up: under a half, so that small differences are left out
export const STEPS = { 2: [12, 14, .33], 3: [8, 10, .4], 4: [8, 10, .4] };
const START = [110, 0, 0], LEAN = .7, clip = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);

// ---- which corners need light. unlit, as whoever draws the tile says it: { pieces: ["tree"], things: ["bench", ...], green: true, small: true }: pieces whose names begin so, kinds of things and what's green in a hedge that it draws itself, and small things at the coarsest level. Gives a 1 for each corner that does, or null if all do
export function lit(c, k, unlit) {
  const s = c.levels[k], n = s.P.length / 3; if (!unlit) return null; if (unlit.pieces?.some((p) => c.id.startsWith(p))) return new Uint8Array(n); const small = /^(things|street furniture)/.test(c.id); if (small && k === 4 && unlit.small) return new Uint8Array(n);
  const out = small && s.things && unlit.things ? new Set(unlit.things) : null, gone = out && s.things.some((t) => out.has(t.is)), green = unlit.green && s.green && s.K; if (!gone && !green) return null; const u = new Uint8Array(n), { I } = s;
  if (gone) { s.things.forEach((t, i, l) => { if (!out.has(t.is)) for (let j = t.from, to = l[i + 1]?.from ?? I.length; j < to; j++) if (!green || s.K[I[j]] !== 31) u[I[j]] = 1; }); return u; } for (let j = 0; j < I.length; j++) if (s.K[I[j]] !== 31) u[I[j]] = 1; return u;
}
export const many = (s, u) => { if (!u) return s.P.length / 3; let n = 0; for (let i = 0; i < u.length; i++) n += u[i]; return n; };

// ---- the numbers by themselves. jobs: [[how many corners, has it a coarser level]]. Three for each corner, how bright and two colours
function walk(c, jobs, V) { const t = chances(NUM * 30); let o = 0; for (const [n, coarser] of jobs) { let p = 0, q = 0, r = 0; const b = coarser ? 5 : 0; for (let i = 0; i < n; i++) { let v = num(c, t, (b + (p > 4 ? 4 : p)) * NUM, V[o]); V[o++] = v; p = p + (v < 0 ? -v : v) * 2 >> 1; v = num(c, t, (10 + b + (q > 4 ? 4 : q)) * NUM, V[o]); V[o++] = v; q = q + (v < 0 ? -v : v) * 2 >> 1; v = num(c, t, (20 + b + (r > 4 ? 4 : r)) * NUM, V[o]); V[o++] = v; r = r + (v < 0 ? -v : v) * 2 >> 1; } } return V; }
export const write = (jobs, V) => { const c = new Writer(); walk(c, jobs, V); return c.end(); };
// reading: most of them are 0, and that's worked out here without a call
export function numbers(jobs, bytes) {
  const c = new Reader(bytes), V = new Int8Array(jobs.reduce((n, j) => n + j[0], 0) * 3), t = chances(NUM * 30), m = [0, 0, 0]; let o = 0;
  for (const [n, coarser] of jobs) { m[0] = m[1] = m[2] = 0; const b = coarser ? 5 : 0; for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++, o++) { const p = m[a], k = (a * 10 + b + (p > 4 ? 4 : p)) * NUM, q = t[k], bound = (c.range >>> 16) * q >>> 0; if (c.code >= bound) { c.code -= bound; c.range = c.range - bound >>> 0; t[k] = q - (q >> 4); if (c.range < 16777216) c.more(); m[a] = p >> 1; } else { const v = num(c, t, k); V[o] = v; m[a] = p + (v < 0 ? -v : v) * 2 >> 1; } } } return V;
}

// ---- the forecast from a coarser level: what it has on the average in the same bit of space, 1.2 m wide, on the same side. One look, or a second one 4 m wide, or all of it
// A bit of space and a side are one whole number. The tables are used again for each piece: ROUND says which entries are this one's
const SIZE = 1 << 16, table = () => ({ key: new Int32Array(SIZE), round: new Int32Array(SIZE), sum: new Float64Array(SIZE * 4), now: 0 }), NEAR = table(), WIDER = table();
const side = (x, y, z) => { const a = x < 0 ? -x : x, b = y < 0 ? -y : y, c = z < 0 ? -z : z; return b > a && b > c ? (y > 0 ? 0 : 1) : a > c * 2.4142 ? (x > 0 ? 2 : 6) : c > a * 2.4142 ? (z > 0 ? 4 : 8) : x > 0 ? (z > 0 ? 3 : 9) : z > 0 ? 5 : 7; };
const cell = (x, y, z, s, w) => (Math.floor(x / w) + 256 & 1023) << 22 | (Math.floor(z / w) + 256 & 1023) << 12 | (Math.floor(y / w) + 64 & 255) << 4 | s;
const spot = (t, k) => { let i = Math.imul(k, 0x9E3779B1) >>> 16; const { key, round, now } = t; while (round[i] === now && key[i] !== k) i = i + 1 & SIZE - 1; return i; };
function fill(t, K, E, n) { t.now++; const { key, round, sum, now } = t; for (let i = 0, j = 0; i < n; i++, j += 3) { const q = spot(t, K[i]), o = q * 4; if (round[q] !== now) { round[q] = now; key[q] = K[i]; sum[o] = E[j]; sum[o + 1] = E[j + 1]; sum[o + 2] = E[j + 2]; sum[o + 3] = 1; } else { sum[o] += E[j]; sum[o + 1] += E[j + 1]; sum[o + 2] += E[j + 2]; sum[o + 3]++; } } }
// from: what `kept` gave
function forecast(from, s, u, o) {
  const { near, wide, E, n: lit_ } = from; if (lit_ > SIZE * .7) throw new Error("a piece has more corners than this table holds"); fill(NEAR, near, E, lit_); let more = false, all = null; const m = s.P.length, { P: p, N: n } = s;
  for (let j = 0, c = 0; j < m; j += 3, c++) { if (u && !u[c]) continue; const x = p[j], y = p[j + 1], z = p[j + 2], d = side(n[j], n[j + 1], n[j + 2]); let S = NEAR.sum, q = spot(NEAR, cell(x, y, z, d, 1.2)); if (NEAR.round[q] !== NEAR.now) { if (!more) { fill(WIDER, wide, E, lit_); more = true; } S = WIDER.sum; q = spot(WIDER, cell(x, y, z, d, 4)); if (WIDER.round[q] !== WIDER.now) { if (!all) { all = [0, 0, 0, lit_]; for (let i = 0; i < lit_ * 3; i += 3) for (let a = 0; a < 3; a++) all[a] += E[i + a]; } S = all; q = 0; } } q *= 4; const k = S[q + 3], g = S[q + 1] / k; o[j] = g; o[j + 1] = S[q] / k - g; o[j + 2] = S[q + 2] / k - g; } return o;
}
// rows of numbers that are used again, as each piece needs some for a moment
const rows = {}, row = (name, Kind, n, v) => { let a = rows[name]; if (!a || a.length < n) a = rows[name] = new Kind(Math.ceil(n * 1.5)); if (v !== undefined) a.fill(v, 0, n); return a; };
// for each corner two that come before it and share a triangle with it, or -1
function before(I, m) { const a = row("one", Int32Array, m, -1), b = row("two", Int32Array, m, -1); for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) { const c = I[i + k]; for (let e = 1; e < 3; e++) { const d = I[i + (k + e) % 3]; if (d < c) { if (a[c] < 0 || a[c] === d) a[c] = d; else if (b[c] < 0) b[c] = d; } } } return [a, b]; }
// each corner nearer to those it shares a triangle with, if they face the same way and are no more than a step apart, in brightness and in colour: real edges stay
function smooth(s, u, D, step, hue) { const m = s.P.length / 3, { I, N } = s, S = row("sums", Float64Array, m * 3, 0), W = row("many", Uint16Array, m, 0); for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) { const a = I[i + k], b = I[i + (k + 1) % 3]; if (u && (!u[a] || !u[b])) continue; const p = a * 3, q = b * 3, d = D[p] - D[q]; if (N[p] * N[q] + N[p + 1] * N[q + 1] + N[p + 2] * N[q + 2] < .95 || d > step || -d > step) continue; const r = D[p + 1] - D[q + 1], l = D[p + 2] - D[q + 2]; if (r > hue || -r > hue || l > hue || -l > hue) continue; for (let e = 0; e < 3; e++) { S[p + e] += D[q + e]; S[q + e] += D[p + e]; } W[a]++; W[b]++; } for (let i = 0; i < m; i++) if (W[i]) for (let e = 0; e < 3; e++) D[i * 3 + e] = D[i * 3 + e] * .4 + S[i * 3 + e] / W[i] * .6; }

// The light of one level of a piece. from: what a coarser one left (`kept`), or null. V: the numbers, from `at` on. truth: the light it should have, and then the numbers are written there. even: half of what a step leaves out of a colour goes on to the next corner. For the ground, where the small differences that are left out all lie on one side: it was a trace too warm. Reading is the same either way. Gives E, red, green and blue of 255 for each corner; those that aren't lit get an even light, by the way they face
export function light(s, k, u, from, V, at, truth = null, even = false) {
  const owed = [0, 0, 0];
  const m = s.P.length / 3, [g, c, up] = STEPS[k], D = row("light", Float32Array, m * 3, 0), B = from ? forecast(from, s, u, row("forecast", Float32Array, m * 3)) : null, [na, nb] = before(s.I, m), last = [...START], st = [g, c, c]; let o = at * 3;
  for (let i = 0; i < m; i++) { if (u && !u[i]) continue; const j = i * 3, x = na[i], y = nb[i], has = x >= 0 && (!u || u[x]), two = has && y >= 0 && (!u || u[y]); for (let a = 0; a < 3; a++) { let p; if (B) { p = B[j + a]; if (has) { let e = D[x * 3 + a] - B[x * 3 + a]; if (two) e = (e + D[y * 3 + a] - B[y * 3 + a]) / 2; p += e * LEAN; } } else p = has ? two ? (D[x * 3 + a] + D[y * 3 + a]) / 2 : D[x * 3 + a] : last[a];
    if (truth) { const w = a ? truth[j + (a - 1) * 2] - truth[j + 1] : truth[j + 1], e = (w - p) / st[a] + owed[a], v = Math.min(127, Math.floor((e < 0 ? -e : e) + up)); V[o] = e < 0 ? -v : v; if (even && a) owed[a] = Math.max(-1, Math.min(1, (e - V[o]) / 2)); } D[j + a] = last[a] = p + V[o++] * st[a]; } }
  smooth(s, u, D, g * 1.01, c * 1.01); const E = new Float32Array(m * 3); for (let i = 0; i < m; i++) { const j = i * 3; if (u && !u[i]) { const n = s.N[j + 1]; E[j] = E[j + 1] = E[j + 2] = n > .4 ? 150 : n < -.4 ? 80 : 115; continue; } E[j] = clip(D[j] + D[j + 1]); E[j + 1] = clip(D[j]); E[j + 2] = clip(D[j] + D[j + 2]); } return E;
}
// what the next finer level needs of this one: for each corner that's lit where it is and on which side, as two whole numbers, and its light. 11 bytes each
export function kept(s, u, E) { const n = many(s, u), near = new Int32Array(n), wide = new Int32Array(n), e = new Uint8Array(n * 3), { P, N } = s; let o = 0; for (let i = 0, c = 0; i < P.length; i += 3, c++) { if (u && !u[c]) continue; const d = side(N[i], N[i + 1], N[i + 2]); near[o] = cell(P[i], P[i + 1], P[i + 2], d, 1.2); wide[o] = cell(P[i], P[i + 1], P[i + 2], d, 4); for (let a = 0; a < 3; a++) e[o * 3 + a] = Math.round(E[i + a]); o++; } return { near, wide, E: e, n }; }
