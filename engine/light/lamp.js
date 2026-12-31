// The light of a tile (field.js), packed to a third: each number is guessed from the points below, west and north of it, and only how far off that is gets written, in steps, by coder.js. And a coarse one, for tiles seen from afar.
// write(field, { sy, so, sc }) gives bytes and read(bytes) the field again, as open() in field.js would. sy, so, sc: how coarse the steps are for brightness, how open and colour, of 255. coarse(field): the same light at points twice as far apart, for whoever is further off than that shows.
import { Dec, Enc, num, table } from "./coder.js";
const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v), ROOM = 24;
// which point lies below, to the west and to the north of each, or -1
function round({ nx, y0, len, first, start }, count) {
  const B = new Int32Array(count).fill(-1), W = new Int32Array(count).fill(-1), N = new Int32Array(count).fill(-1), n = first.length - 1;
  const beside = (A, c, d) => { let q = first[d]; const e = first[d + 1]; for (let r = first[c]; r < first[c + 1]; r++) { const lo = y0[r], hi = lo + len[r]; while (q < e && y0[q] + len[q] <= lo) q++; for (let p = q; p < e && y0[p] < hi; p++) for (let y = Math.max(lo, y0[p]), z = Math.min(hi, y0[p] + len[p]); y < z; y++) A[start[r] + y - lo] = start[p] + y - y0[p]; } };
  for (let c = 0; c < n; c++) { for (let r = first[c]; r < first[c + 1]; r++) for (let m = 1; m < len[r]; m++) B[start[r] + m] = start[r] + m - 1; if (c % nx) beside(W, c, c - 1); if (c >= nx) beside(N, c, c - nx); }
  return { B, W, N };
}
// what a number should be, from its neighbours: as if it went on evenly. w: how many there are for each point, k: which
const guess = (A, { B, W, N }, i, w, k) => {
  const b = B[i], e = W[i], n = N[i], x = e < 0 ? -1 : A[e * w + k], z = n < 0 ? -1 : A[n * w + k]; if (b < 0) return x < 0 ? z : z < 0 ? x : (x + z) / 2;
  const a = A[b * w + k], p = x >= 0 && W[b] >= 0 ? x + a - A[W[b] * w + k] : -999, q = z >= 0 && N[b] >= 0 ? z + a - A[N[b] * w + k] : -999;
  return p > -999 ? q > -999 ? (p + q) / 2 : (p + (a + x) / 2) / 2 : q > -999 ? (q + (a + z) / 2) / 2 : x >= 0 ? (a + x) / 2 : z >= 0 ? (a + z) / 2 : a;
};
// where the points are: for each column how many runs, where each begins and how long it is, told by the column to the west, or north at the edge
function places(c, h, f) {
  const n = h.nx * h.nz, t = table(12), first = new Uint32Array(n + 1), y0 = new Int16Array(h.runs), len = new Uint8Array(h.runs); let r = 0;
  for (let i = 0; i < n; i++) { const o = i % h.nx ? i - 1 : i - h.nx, had = o < 0 ? 0 : first[o + 1] - first[o], u = Math.min(had, 2), m = had + num(c, t, u, f && f.first[i + 1] - f.first[i] - had);
    let top = null; for (let k = 0; k < m; k++, r++) { const q = k < had ? first[o] + k : -1, a = q >= 0 ? y0[q] : top ?? 0, l = q >= 0 ? len[q] : 3, s = q >= 0 ? 3 : top === null ? 4 : 5; y0[r] = a + num(c, t, s, f && f.y0[r] - a); const g = q >= 0 ? Math.max(1, a + l - y0[r]) : l; len[r] = g + num(c, t, s + 3, f && f.len[r] - g); top = y0[r] + len[r] + 1; } first[i + 1] = r; }
  const start = new Uint32Array(h.runs + 1); for (let i = 0; i < h.runs; i++) start[i + 1] = start[i] + len[i]; return { first, y0, len, start };
}
// the points for the colour, twice as far apart: those round any point, as a field of their own. weigh(f): what each of the fine ones takes from them
function wider(h, g) {
  const X = h.x >> 1, Z = h.z >> 1, nx = ((h.x + h.nx - 1) >> 1) - X + 2, nz = ((h.z + h.nz - 1) >> 1) - Z + 2; let lo = 1e9, hi = -1e9; for (let r = 0; r < h.runs; r++) { lo = Math.min(lo, g.y0[r]); hi = Math.max(hi, g.y0[r] + g.len[r] - 1); }
  const Y = lo >> 1, H = (hi >> 1) - Y + 2, id = new Int32Array(nx * nz * H), each = (f) => { for (let c = 0; c < h.nx * h.nz; c++) { const u = h.x + c % h.nx, w = h.z + (c / h.nx | 0), i = (u >> 1) - X, k = (w >> 1) - Z; for (let r = g.first[c]; r < g.first[c + 1]; r++) for (let m = 0; m < g.len[r]; m++) { const y = g.y0[r] + m; f(g.start[r] + m, (k * nx + i) * H + (y >> 1) - Y, u & 1, y & 1, w & 1); } } };
  each((n, a, u, v, w) => { for (let i = 0; i <= u; i++) for (let k = 0; k <= w; k++) for (let j = 0; j <= v; j++) id[a + (k * nx + i) * H + j] = 1; });
  const first = new Uint32Array(nx * nz + 1), y0 = [], len = []; let m = 0; for (let c = 0; c < nx * nz; c++) { for (let j = 0, on = false; j < H; j++) { const o = c * H + j; if (id[o]) { if (!on) { y0.push(Y + j); len.push(0); } len[len.length - 1]++; id[o] = m++; on = true; } else { id[o] = -1; on = false; } } first[c + 1] = y0.length; }
  const start = new Uint32Array(len.length + 1); for (let i = 0; i < len.length; i++) start[i + 1] = start[i] + len[i];
  return { nx, nz, X, Y, Z, H, id, count: m, first, y0, len, start, each: (f) => each((n, a, u, v, w) => { const s = 1 / ((u + 1) * (v + 1) * (w + 1)); for (let i = 0; i <= u; i++) for (let k = 0; k <= w; k++) for (let j = 0; j <= v; j++) f(n, id[a + (k * nx + i) * H + j], s); }) };
}
function run(c, h, g, f) {
  const { count, steps: [sy, so, sc] } = h, R = round({ nx: h.nx, ...g }, count), { B, W, N } = R, O = new Uint8Array(count), D = new Uint8Array(count * 6), to = table(8), ty = table(180), busy = new Uint8Array(count), out = new Uint8Array(count * 19); let last = 255;
  for (let i = 0; i < count; i++) {
    let p = guess(O, R, i, 1, 0); if (p < 0) p = last; const q = Math.round(clamp(p) / so), no = (B[i] >= 0) + (W[i] >= 0) + (N[i] >= 0); O[i] = last = clamp((q + num(c, to, no * 2 + (p > 250 || p < 4 ? 1 : 0), f && Math.round(f.v[i * 19] / so) - q)) * so); out[i * 19] = O[i];
    let a = 0, m = 0; if (B[i] >= 0) { a += busy[B[i]]; m++; } if (W[i] >= 0) { a += busy[W[i]]; m++; } if (N[i] >= 0) { a += busy[N[i]]; m++; } a = m ? a / m : 12; const x = a < 1 ? 0 : a < 3 ? 1 : a < 6 ? 2 : a < 12 ? 3 : a < ROOM ? 4 : 5; let say = 0, was = 0;
    for (let k = 0; k < 6; k++) { let p = guess(D, R, i, 6, k); p = p < 0 ? (k ? D[i * 6 + k - 1] : 90) : clamp(p); if (O[i] >= so) { /* inside something nobody looks, so there it's just the guess */ let e = 0; if (f) { e = (f.v[i * 19 + 1 + k * 3] - p) / sy; e = Math.sign(e) * Math.floor(Math.abs(e) + .4); } e = num(c, ty, (k * 6 + x) * 5 + Math.min(Math.max(was, -2), 2) + 2, e); p = clamp(p + e * sy); say += Math.abs(e); was = e; } out[i * 19 + 1 + k * 3] = D[i * 6 + k] = p; }
    busy[i] = Math.min(say * 2, 255);
  }
  // the colour: red and blue of each side. Where it's told: at points twice as far apart, and between them it's a blend
  const w = wider(h, g), Q = round(w, w.count), C = new Uint8Array(w.count * 12), tc = table(24), T = f && new Float32Array(w.count * 12), sum = f && new Float32Array(w.count * 12); if (f) w.each((n, m, s) => { for (let k = 0; k < 12; k++) { const e = k >> 1, t = s * (f.v[n * 19] / 255 + .002) * (f.v[n * 19 + 1 + e * 3] ** 2 + 9); T[m * 12 + k] += f.v[n * 19 + 2 + e * 3 + (k & 1)] * t; sum[m * 12 + k] += t; } });
  for (let i = 0; i < w.count; i++) { let was = 0; for (let k = 0; k < 12; k++) { let p = guess(C, Q, i, 12, k); p = p < 0 ? (k > 1 ? C[i * 12 + k - 2] : 128) : clamp(p); let e = 0; if (f) { e = (T[i * 12 + k] / sum[i * 12 + k] - p) / sc; e = Math.sign(e) * Math.floor(Math.abs(e) + .4); } e = num(c, tc, k * 2 + +(was !== 0), e); C[i * 12 + k] = clamp(p + e * sc + .5); was = e; } }
  const mix = new Float32Array(count * 12); w.each((n, m, s) => { for (let k = 0; k < 12; k++) mix[n * 12 + k] += C[m * 12 + k] * s; }); for (let i = 0; i < count; i++) for (let k = 0; k < 12; k++) out[i * 19 + 2 + (k >> 1) * 3 + (k & 1)] = mix[i * 12 + k] + .5; return out;
}
const KEYS = ["step", "x", "z", "nx", "nz", "count", "runs", "scale", "chroma"];
export function write(f, { sy = 6, so = 16, sc = 4 } = {}) {
  const h = Object.fromEntries(KEYS.map((k) => [k, f[k]])), c = new Enc(); h.steps = [sy, so, sc]; const g = places(c, h, f); run(c, h, g, f); const body = c.end(), head = new TextEncoder().encode(JSON.stringify(h)), out = new Uint8Array(6 + head.length + body.length); out.set([76, 77, 80, 1, head.length & 255, head.length >> 8]); out.set(head, 6); out.set(body, 6 + head.length); return out;
}
export const packed = (b) => b[0] === 76 && b[1] === 77 && b[2] === 80;
export function read(b) { if (!packed(b) || b[3] !== 1) throw new Error("this isn't packed light"); const n = b[4] | b[5] << 8, h = JSON.parse(new TextDecoder().decode(b.subarray(6, 6 + n))), c = new Dec(b.subarray(6 + n)), g = places(c, h); return { ...h, ...g, v: run(c, h, g) }; }
// Points twice as far apart: each has what those round it have, the closer the more, and more if they're out in the open
export function coarse(f) {
  const w = wider(f, f), A = new Float64Array(w.count * 19), T = new Float64Array(w.count), M = new Float64Array(w.count), v = new Uint8Array(w.count * 19);
  w.each((n, m, s) => { const o = n * 19, t = s * (f.v[o] / 255 + 1e-3); M[m] += s; T[m] += t; A[m * 19] += f.v[o] * s; for (let k = 0; k < 6; k++) { const y = f.v[o + 1 + k * 3] ** 2; A[m * 19 + 1 + k * 3] += y * t; for (const e of [2, 3]) A[m * 19 + e + k * 3] += f.v[o + e + k * 3] * (y + 1) * t; } });
  for (let i = 0; i < w.count; i++) { const o = i * 19; v[o] = A[o] / M[i] + .5; for (let k = 0; k < 6; k++) { const y = A[o + 1 + k * 3]; v[o + 1 + k * 3] = Math.sqrt(y / T[i]) + .5; for (const e of [2, 3]) v[o + e + k * 3] = clamp(A[o + e + k * 3] / (y + T[i]) + .5); } }
  return { step: f.step * 2, x: w.X, z: w.Z, nx: w.nx, nz: w.nz, count: w.count, runs: w.y0.length, scale: f.scale, chroma: f.chroma, first: w.first, y0: Int16Array.from(w.y0), len: Uint8Array.from(w.len), start: w.start, v };
}
