// Light for the finest levels, from a coarser one that has it baked: each corner takes that of the corners near it, in the same piece, that face the same way. So a tile can be drawn on a device, and only the
// coarse light has to be sent. Nothing of node's or the browser's.
// from: { P, N, E } of the piece where it's baked. to: { P, N } of the same piece, finer. Three numbers a corner. Gives the light of `to`.
import { Math } from "../kit/same.js";
const key = (x, y, z) => (x + 2048) * 16777216 + (y + 2048) * 4096 + z + 2048;
// which corners lie in each cube of space: tables of numbers that are used again each time. FIRST: by where a cube falls in the table, its first corner. NEXT: the corner after each one, in the order they came
let size = 0, KEY = null, FIRST = null, NEXT = new Int32Array(0);
const spot = (k) => { let i = (k % 2147483647) * 1.6180339887 % size | 0; while (FIRST[i] >= 0 && KEY[i] !== k) if (++i === size) i = 0; return i; };
export function borrow(from, to, cell = 1.5) {
  const { P, N, E } = from, n = P.length / 3, p = to.P, m = to.N, out = new Float32Array(p.length), mean = [0, 0, 0], least = N instanceof Int8Array ? 50.8 : .4; if (!n) return out.fill(.6);
  if (n * 2 > size) { size = Math.max(4096, n * 3); KEY = new Float64Array(size); FIRST = new Int32Array(size); } FIRST.fill(-1); if (n > NEXT.length) NEXT = new Int32Array(Math.ceil(n * 1.3));
  for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) mean[a] += E[i * 3 + a] / n;
  for (let i = n - 1; i >= 0; i--) { const k = key(Math.floor(P[i * 3] / cell), Math.floor(P[i * 3 + 1] / cell), Math.floor(P[i * 3 + 2] / cell)), s = spot(k); KEY[s] = k; NEXT[i] = FIRST[s]; FIRST[s] = i; }
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i], y = p[i + 1], z = p[i + 2], u = m[i], v = m[i + 1], w = m[i + 2], gx = Math.floor(x / cell), gy = Math.floor(y / cell), gz = Math.floor(z / cell); let W = 0, e0 = 0, e1 = 0, e2 = 0;
    for (let r = 1; r <= 3 && !W; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let e = -r; e <= r; e++) {
      if (r > 1 && Math.max(Math.abs(a), Math.abs(b), Math.abs(e)) < r) continue;
      for (let c = FIRST[spot(key(gx + a, gy + b, gz + e))]; c >= 0; c = NEXT[c]) { const j = c * 3, f = u * N[j] + v * N[j + 1] + w * N[j + 2]; if (f < least) continue; const f2 = f * f, q = f2 * f2 / ((P[j] - x) ** 2 + (P[j + 1] - y) ** 2 + (P[j + 2] - z) ** 2 + .02); W += q; e0 += q * E[j]; e1 += q * E[j + 1]; e2 += q * E[j + 2]; }
    }
    if (W) { out[i] = e0 / W; out[i + 1] = e1 / W; out[i + 2] = e2 / W; } else for (let a = 0; a < 3; a++) out[i + a] = mean[a];
  }
  return out;
}
