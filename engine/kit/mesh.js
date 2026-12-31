// Meshes from code: mesh.py again, for a device. A Mesh is triangles: place, normal, uv in metres, colour with paint, and what each is made of. Axes: x to the right along a wall
// (or east), y up, z out of a wall (or south). The colour's fourth number is paint: 0 is the material itself times the colour, more is a coat of that colour on it, worn where it's thin.
// No library and nothing of the browser's: it runs in a worker, and in a build step for the light and for the reference.
//
// What there are many of (a window, a bracket) is a shared shape: `shared` makes it once for each choice and each detail, and `put` only notes where a copy goes. `flat()` puts them all in.

// how finely everything is made: 2 is what you see from two metres, 1 from the other side of the street, 0 from the end of it. most: for the reference, with nothing saved
export const Now = { detail: 2, most: false };
export const few = (n, least = 4) => (Now.detail === 2 ? (Now.most ? n : Math.max(least, Math.round(n * .8))) : Math.max(least, Math.round(n * (Now.detail === 1 ? .72 : .4))));

// ---- colour, chance
const LIN = new Map();
export const lin = (h) => { let c = LIN.get(h); if (!c) LIN.set(h, c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4))); return c; };
export const mul = (c, k) => (Array.isArray(k) ? [c[0] * k[0], c[1] * k[1], c[2] * k[2]] : [c[0] * k, c[1] * k, c[2] * k]);
// a row of numbers for each name, so that one choice never moves another
export function dice(...name) {
  let h = 2166136261; for (const c of name.join("|")) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const r = () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  r.from = (a, b) => a + (b - a) * r(); r.of = (list) => list[Math.floor(r() * list.length)]; r.bell = (m = 0, s = 1) => m + s * Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  return r;
}
export const number = (name, of = 97) => { let h = 2166136261; for (const c of String(name)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; return (h >>> 0) % of; };

// ---- frames: twelve numbers, three rows of x y z and where it stands
export const HERE = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
export const move = (x = 0, y = 0, z = 0) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z];
export const size = (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0];
export function turn(deg, axis = "y") { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), m = [...HERE], [i, k] = { y: [2, 0], x: [1, 2], z: [0, 1] }[axis]; m[i * 4 + i] = m[k * 4 + k] = c; m[i * 4 + k] = -s; m[k * 4 + i] = s; return m; }
export const times = (a, b) => { const o = new Array(12); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o[r * 4 + c] = a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0); return o; };
export const chain = (...m) => m.reduce(times);
// a wall's own frame, from p to q (x, z) as you see them from outside: p left, q right
export const frame = (p, q, y = 0) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), a = (q[0] - p[0]) / l, b = (q[1] - p[1]) / l; return [a, 0, -b, p[0], 0, 1, 0, y, b, 0, a, p[1]]; };
const det = (m) => m[0] * (m[5] * m[10] - m[6] * m[9]) - m[1] * (m[4] * m[10] - m[6] * m[8]) + m[2] * (m[4] * m[9] - m[5] * m[8]);

// ---- small sums
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const span = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));

// names of materials, in the order they're first used; the player finds its pictures by name
export const MATS = []; const KNOWN = new Map();
export const mat = (n) => { let k = KNOWN.get(n); if (k === undefined) { k = MATS.length; MATS.push(n); KNOWN.set(n, k); } return k; };

const WHITE = [1, 1, 1], SIDES = [["f", 2, 1], ["k", 2, -1], ["r", 0, 1], ["l", 0, -1], ["t", 1, 1], ["b", 1, -1]];

export class Mesh {
  constructor(n = 64, k = 64) { n = Math.max(n, 4); k = Math.max(k, 4); this.v = new Float32Array(12 * n); this.t = new Uint32Array(3 * k); this.m = new Uint8Array(k); this.n = 0; this.k = 0; this.copies = []; }

  // ---- one corner: place 3, normal 3, uv 2, colour 4
  corner(p, n, u, w, c, paint) {
    if ((this.n + 1) * 12 > this.v.length) { const v = new Float32Array(this.v.length * 2); v.set(this.v); if (this.v.length > 4e4) this.v.buffer.transfer?.(0); this.v = v; }
    const v = this.v, i = this.n * 12; v[i] = p[0]; v[i + 1] = p[1]; v[i + 2] = p[2]; v[i + 3] = n[0]; v[i + 4] = n[1]; v[i + 5] = n[2]; v[i + 6] = u; v[i + 7] = w; v[i + 8] = c[0]; v[i + 9] = c[1]; v[i + 10] = c[2]; v[i + 11] = paint; return this.n++;
  }
  tri(a, b, c, m) { if (this.k >= this.m.length) { const t = new Uint32Array(this.t.length * 2), q = new Uint8Array(this.m.length * 2); t.set(this.t); q.set(this.m); this.t = t; this.m = q; } const k = this.k * 3; this.t[k] = a; this.t[k + 1] = b; this.t[k + 2] = c; this.m[this.k++] = m; }
  // corners with a normal each or one for all, colours the same, and triangles [a, b, c]
  add(P, N, UV, T, m, col = WHITE, paint = 0) {
    if (!P.length || !T.length) return this; if (typeof m === "string") m = mat(m);
    const one = !Array.isArray(N[0]), all = !Array.isArray(col[0]), o = this.n; for (let i = 0; i < P.length; i++) this.corner(P[i], one ? N : N[i], UV[i][0], UV[i][1], all ? col : col[i], paint);
    for (const t of T) this.tri(o + t[0], o + t[1], o + t[2], m); return this;
  }

  // another mesh, somewhere in this one. A shared one is only noted, with its frame and what to multiply its colour with
  put(o, M = HERE, col = null) {
    if (o.shared) { this.copies.push({ of: o, M, col }); return this; }
    this.merge(o, M, col); for (const c of o.copies) this.copies.push({ of: c.of, M: times(M, c.M), col: col ? mul(c.col || WHITE, col) : c.col }); return this;
  }
  merge(o, M, col) {
    const at = this.n, d = det(M), I = [M[5] * M[10] - M[6] * M[9], M[6] * M[8] - M[4] * M[10], M[4] * M[9] - M[5] * M[8], M[2] * M[9] - M[1] * M[10], M[0] * M[10] - M[2] * M[8], M[1] * M[8] - M[0] * M[9], M[1] * M[6] - M[2] * M[5], M[2] * M[4] - M[0] * M[6], M[0] * M[5] - M[1] * M[4]], s = Math.sign(d) || 1;
    if ((at + o.n) * 12 > this.v.length) { const v = new Float32Array(Math.max(this.v.length * 2, (at + o.n) * 12)); v.set(this.v.subarray(0, at * 12)); if (this.v.length > 4e4) this.v.buffer.transfer?.(0); this.v = v; }
    if (this.k + o.k > this.m.length) { const n = Math.max(this.m.length * 2, this.k + o.k), t = new Uint32Array(n * 3), q = new Uint8Array(n); t.set(this.t.subarray(0, this.k * 3)); q.set(this.m.subarray(0, this.k)); if (this.t.length > 4e4) { this.t.buffer.transfer?.(0); this.m.buffer.transfer?.(0); } this.t = t; this.m = q; }
    const a = o.v, b = this.v;
    for (let i = 0, j = at * 12; i < o.n * 12; i += 12, j += 12) {
      const x = a[i], y = a[i + 1], z = a[i + 2], p = a[i + 3], q = a[i + 4], r = a[i + 5];
      b[j] = M[0] * x + M[1] * y + M[2] * z + M[3]; b[j + 1] = M[4] * x + M[5] * y + M[6] * z + M[7]; b[j + 2] = M[8] * x + M[9] * y + M[10] * z + M[11];
      const u = (I[0] * p + I[1] * q + I[2] * r) * s, v = (I[3] * p + I[4] * q + I[5] * r) * s, w = (I[6] * p + I[7] * q + I[8] * r) * s, l = Math.sqrt(u * u + v * v + w * w) || 1; b[j + 3] = u / l; b[j + 4] = v / l; b[j + 5] = w / l;
      b[j + 6] = a[i + 6]; b[j + 7] = a[i + 7]; b[j + 8] = a[i + 8] * (col ? col[0] : 1); b[j + 9] = a[i + 9] * (col ? col[1] : 1); b[j + 10] = a[i + 10] * (col ? col[2] : 1); b[j + 11] = a[i + 11];
    }
    for (let i = 0, j = this.k * 3; i < o.k * 3; i += 3, j += 3) { this.t[j] = o.t[i] + at; this.t[j + 1] = o.t[i + (s < 0 ? 2 : 1)] + at; this.t[j + 2] = o.t[i + (s < 0 ? 1 : 2)] + at; }
    this.m.set(o.m.subarray(0, o.k), this.k); this.n += o.n; this.k += o.k;
  }
  // with every copy put in, as one shape
  flat() { const L = this.copies.map((c) => (c.of.copies.length ? c.of.flat() : c.of)), g = new Mesh(this.n + L.reduce((n, f) => n + f.n, 0), this.k + L.reduce((n, f) => n + f.k, 0)); g.merge(this, HERE, null); L.forEach((f, i) => g.merge(f, this.copies[i].M, this.copies[i].col)); return g; }
  // nobody will look at it again: its memory goes back at once, and not when the browser happens to clear up, as Safari may not for minutes
  gone() { for (const a of [this.v, this.t, this.m]) a.buffer.transfer?.(0); this.n = this.k = 0; this.copies = []; }
  // with no more room than it needs
  snug() { const a = [this.v, this.t, this.m]; this.v = this.v.slice(0, this.n * 12); this.t = this.t.slice(0, this.k * 3); this.m = this.m.slice(0, this.k); for (const q of a) q.buffer.transfer?.(0); return this; }
  get tris() { return this.k + this.copies.reduce((n, c) => n + c.of.tris, 0); }

  // ---- flat things. Seen from the front, a b c d go against the clock, from below left. The uv are metres along a-b and a-d, anchored in space, so that neighbours go on where this stops
  quad(a, b, c, d, m, col = WHITE, { paint = 0, uv, n } = {}) {
    n ||= unit(cross(sub(c, a), sub(d, b)));
    if (!uv) { const e = unit(sub(b, a)); let f = sub(d, a); const k = dot(f, e); f = unit([f[0] - e[0] * k, f[1] - e[1] * k, f[2] - e[2] * k]); uv = [a, b, c, d].map((p) => [dot(p, e), dot(p, f)]); }
    return this.add([a, b, c, d], n, uv, [[0, 1, 2], [0, 2, 3]], m, col, paint);
  }

  // skip: letters of the sides to leave out: l r b t (bottom, top) k (back) f (front)
  box(x0, y0, z0, x1, y1, z1, m, col = WHITE, { paint = 0, bevel = 0, skip = "" } = {}) {
    const lo = [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)], hi = [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)]; if (Now.detail < 2) bevel = 0;
    const w = Math.min(bevel, ...lo.map((v, i) => (hi[i] - v) * .45)), L = lo.map((v) => v + w), H = hi.map((v) => v - w);
    for (const [name, ax, sg] of SIDES) {
      if (skip.includes(name)) continue;
      const u = (ax + 1) % 3, v = (ax + 2) % 3; let c = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([s, t]) => { const p = [0, 0, 0]; p[ax] = sg > 0 ? hi[ax] : lo[ax]; p[u] = (s ? H : L)[u]; p[v] = (t ? H : L)[v]; return p; });
      if (sg < 0) c = [c[0], c[3], c[2], c[1]]; if (ax === 0 && sg > 0) c = [c[1], c[2], c[3], c[0]];
      const n = [0, 0, 0]; n[ax] = sg; this.quad(...c, m, col, { paint, n });
    }
    if (w > 0) this.bevels(lo, hi, L, H, m, col, paint, skip); return this;
  }
  bevels(lo, hi, L, H, m, col, paint, skip) {
    const E = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], names = ["lr", "bt", "kf"], off = (a, s) => skip.includes(names[a][s > 0 ? 1 : 0]), by = (e, s) => e.map((v) => v * s);
    for (let c = 0; c < 3; c++) { const a = (c + 1) % 3, b = (c + 2) % 3; for (const s of [-1, 1]) for (const t of [-1, 1]) {
      if (off(a, s) || off(b, t)) continue;
      const pt = (on, end) => { const p = [0, 0, 0]; p[c] = (end ? H : L)[c]; p[a] = on === 0 ? (s > 0 ? hi : lo)[a] : (s > 0 ? H : L)[a]; p[b] = on === 1 ? (t > 0 ? hi : lo)[b] : (t > 0 ? H : L)[b]; return p; };
      let P = [pt(0, 0), pt(1, 0), pt(1, 1), pt(0, 1)], N = [by(E[a], s), by(E[b], t), by(E[b], t), by(E[a], s)]; if (s * t < 0) { P = [P[1], P[0], P[3], P[2]]; N = [N[1], N[0], N[3], N[2]]; }
      const x = P[0][c], l = H[c] - L[c]; this.add(P, N, [[x, 0], [x, .02], [x + l, .02], [x + l, 0]], [[0, 1, 2], [0, 2, 3]], m, col, paint);
    } }
    for (const s of [-1, 1]) for (const t of [-1, 1]) for (const r of [-1, 1]) {
      if (off(0, s) || off(1, t) || off(2, r)) continue;
      const g = [s, t, r], o = g.map((v, i) => (v > 0 ? H : L)[i]), w = Math.abs(hi[0] - H[0]); let P = E.map((e, k) => o.map((v, i) => v + e[i] * g[k] * w)), N = E.map((e, k) => by(e, g[k])); if (s * t * r < 0) { P.reverse(); N.reverse(); }
      this.add(P, N, [[0, 0], [.02, 0], [0, .02]], [[0, 1, 2]], m, col, paint);
    }
  }

  // ---- a flat wall with openings [x0, y0, x1, y1, deep], and the sides of each. cut: no piece is longer than this, so light can change along it
  wall(x0, y0, x1, y1, holes, m, col = WHITE, { z = 0, depth = .25, paint = 0, reveal = null, cut = 2.5 } = {}) {
    const in_ = (v, a, b) => Math.min(Math.max(v, a), b), X = fill([x0, x1, ...holes.flatMap((h) => [in_(h[0], x0, x1), in_(h[2], x0, x1)])], cut), Y = fill([y0, y1, ...holes.flatMap((h) => [in_(h[1], y0, y1), in_(h[3], y0, y1)])], cut), w = X.length, o = this.n, k = typeof m === "string" ? mat(m) : m;
    for (const y of Y) for (const x of X) this.corner([x, y, z], [0, 0, 1], x, y, col, paint);
    for (let j = 0; j < Y.length - 1; j++) { const cy = (Y[j] + Y[j + 1]) / 2, row = holes.filter((h) => h[1] < cy && cy < h[3]); for (let i = 0; i < w - 1; i++) { const cx = (X[i] + X[i + 1]) / 2; if (row.some((h) => h[0] < cx && cx < h[2])) continue; const a = o + j * w + i; this.tri(a, a + 1, a + w + 1, k); this.tri(a, a + w + 1, a + w, k); } }
    const r = reveal || m;
    for (const [a, b, c, e, d = depth] of holes) { const q = z - d, p = { paint }; this.quad([a, b, z], [a, b, q], [a, e, q], [a, e, z], r, col, p); this.quad([c, b, q], [c, b, z], [c, e, z], [c, e, q], r, col, p); this.quad([a, e, q], [c, e, q], [c, e, z], [a, e, z], r, col, p); this.quad([a, b, z], [c, b, z], [c, b, q], [a, b, q], r, col, p); }
    return this;
  }

  // ---- things drawn along a line. A profile [out, up] from the bottom up, taken along a path with mitred corners. `out` is to the right of the way you go, seen from above
  sweep(prof, path, m, col = WHITE, { paint = 0, closed = false, caps = true, smooth = 40, up = [0, 1, 0], cut = 0 } = {}) {
    const W = cut ? resample(path, cut) : path, n = W.length, ways = closed ? n : n - 1, D = [], S = [], soft = Math.cos(smooth * Math.PI / 180), K = prof.length; if (typeof m === "string") m = mat(m);
    for (let i = 0; i < ways; i++) { D.push(unit(sub(W[(i + 1) % n], W[i]))); S.push(unit(cross(D[i], up))); }
    const A = W.map((_, i) => { const a = closed || i ? S[(i - 1 + ways) % ways] : S[0], b = closed || i < n - 1 ? S[i % ways] : S[ways - 1], q = unit([a[0] + b[0], a[1] + b[1], a[2] + b[2]]), k = 1 / Math.max(dot(q, b), .3); return [q[0] * k, q[1] * k, q[2] * k]; });
    const P = W.map((w, i) => prof.map(([o, y]) => [w[0] + A[i][0] * o + up[0] * y, w[1] + A[i][1] * o + up[1] * y, w[2] + A[i][2] * o + up[2] * y])), en = [], arc = [0], ln = [0];
    for (let k = 0; k < K - 1; k++) { const x = prof[k + 1][0] - prof[k][0], y = prof[k + 1][1] - prof[k][1], l = Math.max(Math.hypot(x, y), 1e-9); en.push([y / l, -x / l]); arc.push(arc[k] + l); }
    for (let i = 0; i < n; i++) ln.push(ln[i] + Math.hypot(...sub(W[(i + 1) % n], W[i])));
    const like = (a, b) => a[0] * b[0] + a[1] * b[1] > soft, add2 = (a, b) => [a[0] + b[0], a[1] + b[1]];
    for (let k = 0; k < K - 1; k++) {
      const n0 = k && like(en[k], en[k - 1]) ? add2(en[k], en[k - 1]) : en[k], n1 = k < K - 2 && like(en[k], en[k + 1]) ? add2(en[k], en[k + 1]) : en[k];
      for (let i = 0; i < ways; i++) {
        const j = (i + 1) % n, side = S[i], bend = (x) => { if (!closed && (x < 0 || x >= ways)) return side; const t = S[(x + ways) % ways]; return dot(t, side) > soft ? unit([side[0] + t[0], side[1] + t[1], side[2] + t[2]]) : side; }, a = bend(i - 1), b = bend(i + 1), N = (s, q) => unit([s[0] * q[0] + up[0] * q[1], s[1] * q[0] + up[1] * q[1], s[2] * q[0] + up[2] * q[1]]);
        this.add([P[i][k], P[j][k], P[j][k + 1], P[i][k + 1]], [N(a, n0), N(b, n0), N(b, n1), N(a, n1)], [[ln[i], arc[k]], [ln[i + 1], arc[k]], [ln[i + 1], arc[k + 1]], [ln[i], arc[k + 1]]], [[0, 1, 2], [0, 2, 3]], m, col, paint);
      }
    }
    if (caps && !closed) { const f = ears(prof); if (f.length) for (const [i, g] of [[0, D[0].map((v) => -v)], [n - 1, D[ways - 1]]]) { const Q = P[i], c = cross(sub(Q[f[0][1]], Q[f[0][0]]), sub(Q[f[0][2]], Q[f[0][0]])); this.add(Q, g, prof, dot(c, g) < 0 ? f.map((t) => [t[2], t[1], t[0]]) : f, m, col, paint); } }
    return this;
  }

  // [radius, height] from the bottom up, turned round the y axis
  lathe(prof, m, n = 16, col = WHITE, { paint = 0, smooth = 50, at = [0, 0, 0], squash = [1, 1] } = {}) {
    n = few(n, 5); const soft = Math.cos(smooth * Math.PI / 180), en = [], arc = [0]; if (typeof m === "string") m = mat(m);
    for (let k = 0; k < prof.length - 1; k++) { const x = prof[k + 1][0] - prof[k][0], y = prof[k + 1][1] - prof[k][1], l = Math.max(Math.hypot(x, y), 1e-9); en.push([y / l, -x / l]); arc.push(arc[k] + l); }
    const join = (a, b) => { if (!b || a[0] * b[0] + a[1] * b[1] <= soft) return a; const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y); return [x / l, y / l]; };
    for (let k = 0; k < prof.length - 1; k++) {
      const o = this.n, wide = Math.max(prof[k][0], prof[k + 1][0]);
      for (const [[r, y], q, v] of [[prof[k], join(en[k], en[k - 1]), arc[k]], [prof[k + 1], join(en[k], en[k + 1]), arc[k + 1]]]) for (let i = 0; i <= n; i++) { const t = i / n * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t); this.corner([c * r * squash[0] + at[0], y + at[1], -s * r * squash[1] + at[2]], [c * q[0], q[1], -s * q[0]], t * wide, v, col, paint); }
      for (let i = 0; i < n; i++) { if (prof[k + 1][0] > 1e-6) this.tri(o + i, o + i + n + 2, o + i + n + 1, m); if (prof[k][0] > 1e-6) this.tri(o + i, o + i + 1, o + i + n + 2, m); }
    }
    return this;
  }

  // a round pipe. r: a number, or one for each point
  tube(W, r, m, n = 8, col = WHITE, { paint = 0, caps = true } = {}) {
    n = few(n, 3); const K = W.length, R = (i) => (Array.isArray(r) ? r[i] : r), D = W.map((_, i) => unit(sub(W[Math.min(i + 1, K - 1)], W[Math.max(i - 1, 0)]))), o = this.n; let u = Math.abs(D[0][1]) < .9 ? [0, 1, 0] : [1, 0, 0], l = 0; if (typeof m === "string") m = mat(m);
    for (let i = 0; i < K; i++) { const s = unit(cross(D[i], u)); u = cross(s, D[i]); if (i) l += Math.hypot(...sub(W[i], W[i - 1])); for (let k = 0; k <= n; k++) { const t = k / n * 2 * Math.PI, c = Math.cos(t), e = Math.sin(t), q = [s[0] * c + u[0] * e, s[1] * c + u[1] * e, s[2] * c + u[2] * e]; this.corner([W[i][0] + q[0] * R(i), W[i][1] + q[1] * R(i), W[i][2] + q[2] * R(i)], q, t * R(i), l, col, paint); } }
    // seen from the end you go to, the ring goes against the clock, so this way round they face out
    for (let i = 0; i < K - 1; i++) { const a = o + i * (n + 1), b = a + n + 1; for (let k = 0; k < n; k++) { this.tri(a + k, b + k + 1, a + k + 1, m); this.tri(a + k, b + k, b + k + 1, m); } }
    if (caps) for (const [i, s] of [[0, -1], [K - 1, 1]]) { const a = o + i * (n + 1), g = D[i].map((v) => v * s), c = this.n; for (let k = 0; k < n; k++) { const v = this.v, q = (a + k) * 12; this.corner([v[q], v[q + 1], v[q + 2]], g, v[q], v[q + 1], col, paint); } for (let k = 1; k < n - 1; k++) s < 0 ? this.tri(c, c + k, c + k + 1, m) : this.tri(c, c + k + 1, c + k, m); }
    return this;
  }

  // a sheet of points [rows][columns], smooth
  grid(P, m, col = WHITE, { paint = 0, uv = null, flip = false } = {}) {
    const h = P.length, w = P[0].length, o = this.n, f = flip ? -1 : 1; if (typeof m === "string") m = mat(m); let U = null;
    if (!uv) { U = P.map((r) => { let s = 0; return r.map((p, i) => (s += i ? Math.hypot(...sub(p, r[i - 1])) : 0)); }); const V = P.map((r) => r.map(() => 0)); for (let j = 1; j < h; j++) for (let i = 0; i < w; i++) V[j][i] = V[j - 1][i] + Math.hypot(...sub(P[j][i], P[j - 1][i])); uv = P.map((r, j) => r.map((_, i) => [U[j][i], V[j][i]])); }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = sub(P[j][Math.min(i + 1, w - 1)], P[j][Math.max(i - 1, 0)]), b = sub(P[Math.min(j + 1, h - 1)][i], P[Math.max(j - 1, 0)][i]), n = unit(cross(a, b)); this.corner(P[j][i], [n[0] * f, n[1] * f, n[2] * f], ...uv[j][i], Array.isArray(col[0]) ? col[j * w + i] : col, paint); }
    for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const a = o + j * w + i; flip ? (this.tri(a + w + 1, a + 1, a, m), this.tri(a + w, a + w + 1, a, m)) : (this.tri(a, a + 1, a + w + 1, m), this.tri(a, a + w + 1, a + w, m)); }
    return this;
  }

  // a flat shape on the ground, [x, z]. y: a number, or what gives the height at x, z
  poly(p, y, m, col = WHITE, { paint = 0, down = false, tris = null, uv = null } = {}) {
    const P = p.map(([x, z]) => [x, typeof y === "function" ? y(x, z) : y, z]), T = (tris || ears(p)).map((t) => { const [a, b, c] = t.map((i) => p[i]), n = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]); return (n < 0) !== down ? [t[2], t[1], t[0]] : t; });
    return this.add(P, [0, down ? -1 : 1, 0], uv || p, T, m, col, paint);
  }

  ball(at, r, m, n = 12, col = WHITE, { paint = 0, squash = [1, 1, 1] } = {}) {
    n = Math.max(6, few(n, 6)); n += n % 2; const h = n / 2, o = this.n; if (typeof m === "string") m = mat(m);
    for (let j = 0; j <= h; j++) for (let i = 0; i <= n; i++) { const a = Math.PI * j / h, t = 2 * Math.PI * i / n, N = [Math.sin(a) * Math.cos(t), -Math.cos(a), -Math.sin(a) * Math.sin(t)]; this.corner(N.map((v, k) => v * r * squash[k] + at[k]), unit(N.map((v, k) => v / squash[k])), t * r, a * r, col, paint); }
    for (let j = 0; j < h; j++) for (let i = 0; i < n; i++) { const a = o + j * (n + 1) + i, b = a + n + 1; if (j) this.tri(a, a + 1, b + 1, m); if (j < h - 1) this.tri(a, b + 1, b, m); }
    return this;
  }
}

function fill(s, cut) { s = [...s].sort((a, b) => a - b); const o = [s[0]]; for (let i = 1; i < s.length; i++) { const a = s[i - 1], b = s[i]; if (b - a < 1e-6) continue; const k = cut ? Math.max(1, Math.ceil((b - a) / cut)) : 1; for (let j = 1; j <= k; j++) o.push(a + (b - a) * j / k); } return o; }
export function resample(W, cut) { const o = [W[0]]; for (let i = 1; i < W.length; i++) { const a = W[i - 1], b = W[i], k = Math.max(1, Math.ceil(Math.hypot(...sub(b, a)) / cut)); for (let j = 1; j <= k; j++) o.push(a.map((v, q) => v + (b[q] - v) * j / k)); } return o; }

// a flat shape cut into triangles
export function ears(p) {
  let A = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; A += p[i][0] * q[1] - q[0] * p[i][1]; }
  const I = p.map((_, i) => i), out = [], cr = (a, b, c) => (p[b][0] - p[a][0]) * (p[c][1] - p[a][1]) - (p[b][1] - p[a][1]) * (p[c][0] - p[a][0]); if (A < 0) I.reverse();
  for (let guard = 0; I.length > 3 && guard < 5000; guard++) {
    let done = false;
    for (let i = 0; i < I.length; i++) { const a = I[(i + I.length - 1) % I.length], b = I[i], c = I[(i + 1) % I.length], k = cr(a, b, c); if (k <= 1e-12) { if (Math.abs(k) <= 1e-12) { I.splice(i, 1); done = true; break; } continue; } if (I.some((q) => q !== a && q !== b && q !== c && cr(a, b, q) > 1e-12 && cr(b, c, q) > 1e-12 && cr(c, a, q) > 1e-12)) continue; out.push([a, b, c]); I.splice(i, 1); done = true; break; }
    if (!done) break;
  }
  if (I.length === 3) out.push([...I]); return out;
}

// made once for each choice and each detail; every use is a copy. When there are too many, it starts afresh: they're quick to make again
const MADE = new Map(); let kept = 0; const MOST = 4e5;
export const shared = (name, f) => (...a) => { const k = `${name} ${Now.detail}${Now.most ? "+" : ""} ${JSON.stringify(a)}`; let g = MADE.get(k); if (!g) { g = f(...a); if (g.copies.length) g = g.flat(); g.snug(); g.shared = k; if ((kept += g.n) > MOST && !Now.most) { MADE.clear(); kept = g.n; } MADE.set(k, g); } return g; };
export const made = (k) => MADE.get(k);

// what stands where. kind says how it's lit and drawn later
export class Scene { constructor() { this.items = []; } add(name, mesh, M = HERE, kind = "still", more = {}) { if (mesh.k || mesh.copies.length) this.items.push({ name, mesh, M, kind, ...more }); return this; } }
