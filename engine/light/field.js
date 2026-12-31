// The light of a tile, as a field: how much arrives on each side of a tiny cube, at points `step` apart, only near surfaces (written by explorer/field.py, which says how it's stored).
// open(bytes) gives it back; at(f, P, N, out) says how much light a corner gets that faces N: red, green, blue, as light (not a square root). No drawing, and nothing of the browser's but unzipping.
import { packed, read } from "./lamp.js";
export async function open(bytes) {
  if (packed(new Uint8Array(bytes, 0, 3))) return read(new Uint8Array(bytes));
  const b = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()), h = new DataView(b.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + h))), { nx, nz, count, runs } = head; let p = 4 + h;
  const each = b.subarray(p, p += nx * nz), y0 = new Int16Array(b.buffer.slice(p, p += runs * 2)), len = b.slice(p, p += runs), first = new Uint32Array(nx * nz + 1), start = new Uint32Array(runs + 1); for (let i = 0; i < nx * nz; i++) first[i + 1] = first[i] + each[i]; for (let i = 0; i < runs; i++) start[i + 1] = start[i] + len[i];
  if (head.v > 1) return { ...head, y0, len, first, start, v: coloured(b, p, head, y0, len, first, start) };
  // by point: open, then three numbers for each side
  const v = new Uint8Array(count * 19); for (let k = 0; k < 19; k++) for (let i = 0, a = 0, o = k; i < count; i++, o += 19) v[o] = a = (a + b[p++]) & 255; return { ...head, y0, len, first, start, v };
}
// from version 2 on the colour is only at points twice as far apart (field.py): each point gets a blend of those round it. What comes out is as if it had been there for each
function coloured(b, p, { nx, nz, x, z, count }, y0, len, first, start) {
  const v = new Uint8Array(count * 19); for (const k of [0, 1, 4, 7, 10, 13, 16]) for (let i = 0, a = 0, o = k; i < count; i++, o += 19) v[o] = a = (a + b[p++]) & 255;
  let lo = 1e9, hi = -1e9; for (let r = 0; r < y0.length; r++) { if (y0[r] < lo) lo = y0[r]; if (y0[r] + len[r] - 1 > hi) hi = y0[r] + len[r] - 1; }
  const X = x >> 1, Y = lo >> 1, Z = z >> 1, W = ((x + nx - 1) >> 1) - X + 2, D = ((z + nz - 1) >> 1) - Z + 2, H = (hi >> 1) - Y + 2, id = new Int32Array(W * D * H);
  // each point, and the one, two, four or eight round it
  const each = (f) => { for (let c = 0; c < nx * nz; c++) { const u = x + c % nx, w = z + (c / nx | 0), i = (u >> 1) - X, k = (w >> 1) - Z; for (let r = first[c]; r < first[c + 1]; r++) for (let m = 0; m < len[r]; m++) { const y = y0[r] + m, j = (y >> 1) - Y; f(start[r] + m, ((i * D) + k) * H + j, u & 1, y & 1, w & 1); } } };
  each((n, a, u, h, w) => { for (let i = 0; i <= u; i++) for (let k = 0; k <= w; k++) for (let j = 0; j <= h; j++) id[a + (i * D + k) * H + j] = 1; });
  let m = 0; for (let i = 0; i < id.length; i++) id[i] = id[i] ? m++ : -1; const col = new Uint8Array(m * 12); for (let k = 0; k < 12; k++) for (let i = 0, a = 0; i < m; i++) col[i * 12 + k] = a = (a + b[p++]) & 255;
  const s = new Uint16Array(12); each((n, a, u, h, w) => { const t = (u + 1) * (h + 1) * (w + 1), o = n * 19 + 1; s.fill(t >> 1); for (let i = 0; i <= u; i++) for (let k = 0; k <= w; k++) for (let j = 0; j <= h; j++) { const q = id[a + (i * D + k) * H + j] * 12; for (let e = 0; e < 12; e++) s[e] += col[q + e]; } for (let e = 0; e < 6; e++) { v[o + e * 3 + 1] = s[e * 2] / t; v[o + e * 3 + 2] = s[e * 2 + 1] / t; } });
  if (p !== b.length) throw new Error(`the light has another shape than it says: ${p} of ${b.length}, ${m} colours, ${count} points`); return v;
}
// for sending to several workers at once: the same memory where that's allowed, or else copies
export const lend = (f) => { if (typeof SharedArrayBuffer === "undefined" || !globalThis.crossOriginIsolated) return f; const s = (a) => { const q = new a.constructor(new SharedArrayBuffer(a.byteLength)); q.set(a); return q; }; return { ...f, y0: s(f.y0), len: s(f.len), first: s(f.first), start: s(f.start), v: s(f.v) }; };

const SQ = new Float32Array(256).map((_, i) => (i / 255) ** 2);
export function at(f, x, y, z, a, b, c, out) {
  const s = f.step, U = (x + a * s * .35) / s, V = (y + b * s * .35) / s, W = (z + c * s * .35) / s, i = Math.floor(U), j = Math.floor(V), k = Math.floor(W), u = U - i, v = V - j, w = W - k, X = a * a, Y = b * b, Z = c * c, sx = a > 0 ? 1 : 10, sy = b > 0 ? 4 : 13, sz = c > 0 ? 7 : 16, D = f.v, K = f.scale, q = f.chroma; let R = 0, G = 0, B = 0, T = 0;
  for (let n = 0; n < 4; n++) {
    const di = n & 1, dk = n >> 1, cx = i + di - f.x, cz = k + dk - f.z; if (cx < 0 || cz < 0 || cx >= f.nx || cz >= f.nz) continue; const col = cz * f.nx + cx, h = (di ? u : 1 - u) * (dk ? w : 1 - w) + 1e-3;
    for (let r = f.first[col], e = f.first[col + 1]; r < e; r++) { const d = j - f.y0[r], L = f.len[r]; if (d < -1 || d >= L) continue; for (let g = 0; g < 2; g++) { const m = d + g; if (m < 0 || m >= L) continue; const o = (f.start[r] + m) * 19, t = h * ((g ? v : 1 - v) + 1e-3) * (D[o] / 255 + 5e-4);
      for (let e = 0; e < 3; e++) { const p = o + (e === 0 ? sx : e === 1 ? sy : sz), l = SQ[D[p]] * K * (e === 0 ? X : e === 1 ? Y : Z) * t, dr = 1 + (D[p + 1] - 128) / q, db = 1 + (D[p + 2] - 128) / q; R += l * dr; B += l * db; G += l * (1 - .2126 * dr - .0722 * db) / .7152; } T += t; } }
  }
  if (T > 0) { out[0] = Math.max(R / T, 0); out[1] = Math.max(G / T, 0); out[2] = Math.max(B / T, 0); return true; } return false;
}
