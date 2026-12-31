// The cartoon hand: draws a building from the same description as real.py. It changes nothing you could count or name: each window, bracket and ball is there, where it is.
// It has two goals of equal weight, to look like a cartoon and to be quick on a tablet, and a few rules for everything, each with a knob:
//   warm      one pass over every colour: a curve that lightens the dark, deepens the hue, strong ones more than tans and greys, and leans to the sun. Colours keep how they relate
//   round     how far light bends over an edge: 0 is a sharp box, 1 a pillow. That costs nothing, as the box has no more corners than before
//   depth     how much further things stick out and windows sit back
//   frames    how much thicker the thin things are
//   least     in metres: what's smaller becomes flatter, then a bit of colour, then nothing. It follows from how far off the thing is and how many dots there are (LEVELS), never from taste
// No library and nothing of the browser's, so it runs in a build step and on a device alike.
import { Math } from "../kit/same.js";
import { houseWall, pitchedRoofs } from "./toon_house.js";
export const KNOBS = { warm: 1, round: .75, depth: 1.45, frames: 1.75, clear: 1, least: 0 };      // clear: how much merrier the paint of homes is than what somebody read from a photo, 0 to 1
// what each thing is made in: a level is good enough once its `least` is less than two dots on the screen
export const LEVELS = [0, .035, .09, .28, .9];

// ---- colour
export const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4)));
const lab = ([r, g, b]) => { const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; };
const rgb = ([L, a, b]) => { const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3; return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map((x) => Math.min(Math.max(x, 0), 1)); };
export function warm(c, k = 1) { const [L, a, b] = lab(c), l = Math.pow(L, .78) * .93 + .055, light = Math.sin(Math.PI * Math.min(Math.max(l, 0), 1)) * (.3 + .7 * Math.min(Math.hypot(a, b) / .03, 1)); const deep = .35 + .65 * Math.min(Math.hypot(a, b) / .11, 1); return rgb([L + (l - L) * k, a * (1 + .34 * k * deep) + .005 * k * light, b * (1 + .3 * k * deep) + .012 * k * light]); }
// a whole wall in a strong colour shouts, where a door or an awning may: what's strong already is strengthened by half as much
const calm = (c) => { const [L, a, b] = lab(c), h = Math.hypot(a, b), k = h > .1 ? (.1 + (h - .1) * .4) / h : 1; return rgb([L, a * k, b * k]); };
// The paint of homes, merry: "This is a cartoon game for kids." The description keeps what somebody read from a photo, and this is how it's painted, by one rule for all.
// Where a real colour was read it stays that colour, lighter and stronger. But three walls in four are the same pale beige or grey, and whole streets would be: those get a soft paint by the number of the house (SOFT), and the one next door is another.
// Shops, offices and towers keep the colour that was read, but no whole front is grey, nearly black or bare white: those get a paint too, or dark grey brick the colour of clay. Else brick and stone aren't paint. Flats are large, so theirs is softer. Pale window frames get whiter, dark ones stay. PALE: with less colour than this a wall is only pale. TOP and LIFT: how light walls get, and how much of the way there, strong colours less. MORE: how strong a colour becomes, on the average, and FULL what's strong enough
const HOMES = /cottage|craftsman|foursquare|italianate|queen anne|edwardian|mansard|duplex|townhouses|stucco box/, FLATS = /flats/, BARE = /brick|stone|concrete|blocks|slate/, PALE = .02, TOP = .93, LIFT = .75, MORE = .085, FULL = .13;
export const SOFT = ["#f0e6cf", "#efd488", "#a6c9dd", "#b3c9a2", "#f4f2ec", "#e4b0a6", "#b2d6c4", "#f0c69c", "#8fb4d0", "#c3b5dc", "#dd957c", "#82b6b2", "#d3dda6", "#dcb05c", "#a3b2d8", "#b8766a", "#e9dfd0", "#7ba3b8"];
// for large walls: those of them that are nearly white would leave a whole block bare
const BOLD = SOFT.filter((_, i) => ![0, 4, 16].includes(i)), SMALL = /hut|silo|top/;
const between = (p, q, k) => p.map((v, i) => v + (q[i] - v) * k);
// seed: the house's number. soft: 1, or less for a large wall. clear: how much of all this, 0 to 1
export function merry(colour, seed = 0, soft = 1, clear = 1, paints = SOFT) {
  if (!clear) return colour; const was = lab(colour), [L, a, b] = was, h = Math.hypot(a, b), l = L + Math.max(0, TOP - L) * LIFT * (1 - .85 * Math.min(1, h / .15)), m = (h < FULL && h > 0 ? Math.max(h, MORE + (h - .05) * .5) / h : 1) * (soft < .7 ? .78 : 1), [P, u, v] = lab(hex(paints[seed % paints.length]));
  return rgb(between(was, between([l, a * m, b * m], [P + (.9 - P) * (1 - soft), u * soft, v * soft], Math.max(0, Math.min(1, (PALE + .004 - h) / .004))), clear));
}
// Large walls: which of them are painted, and with what. Two that stand beside or across from each other never get the same, and only one paint in thirteen is salmon, as that shouts on a whole block. all: the descriptions of a tile. The paint isn't written into the description: TINT keeps it beside. It's a tone softer than a house's. The same each time, but it doesn't look into the tile next door
const LARGE = BOLD.filter((c) => c !== "#dd957c" && c !== "#b8766a"), CLOSE = 45;
const TINT = new WeakMap();
export function tints(all) {
  const done = []; for (const d of all) {
    const skin = d.materials?.walls, o = d.parts?.[0]?.outline; if (!d.type || !skin || !o || /brick|stone|blocks|slate/.test(`${skin.is} ${skin.finish || ""}`) || SMALL.test(d.type)) continue;
    const high = d.parts[0].top - d.parts[0].below, long = Math.max(...o.slice(1).map((p, i) => Math.hypot(p[0] - o[i][0], p[1] - o[i][1]))); if (high < 7 || long < 13) continue;
    const near = done.filter((q) => q.o.some((a) => o.some((b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < CLOSE))).map((q) => q.c), own = lab(hex(skin.colour)), as = (c) => { const [, a, b] = lab(hex(c)); return [a, b]; }; let c = own.slice(1);
    let tint = true; if (Math.hypot(...c) < PALE + .004 || !HOMES.test(d.type) && !FLATS.test(d.type) && Math.hypot(...c) < .03) { const from = (d.seed || 0) % LARGE.length, off = (k) => Math.min(...near.map((q) => Math.hypot(as(k)[0] - q[0], as(k)[1] - q[1])), .05); tint = LARGE.map((_, i) => LARGE[(from + i) % LARGE.length]).reduce((m, k) => (off(k) > off(m) + .004 ? k : m)); c = as(tint); }
    done.push({ o, c }); TINT.set(d, tint);
  }
}
const CLAY = ["#a9583f", "#bb7450", "#c69a6c"];
export const framed = (colour, clear = 1) => { const was = lab(colour), [L, a, b] = was; return L < .72 || !clear ? colour : rgb(between(was, [Math.max(L, .96), a * .6, b * .6], clear)); };
// glass shows the sky, and more of it the darker it is behind
const pane = (c) => { const [L, a, b] = lab(c), [M, d, e] = [.66, -.035, -.055], k = Math.min(Math.max(1.25 - L * 1.9, 0), .72); return rgb([L + (M - L) * k, a + (d - a) * k, b + (e - b) * k]); };
// What a colour is the colour of, for whoever draws it with more than a colour (bricks, turf): a number on the colour itself, `c.is`, which a lighter or darker one keeps and each corner gets (Shape.K). 0: nothing special. It changes no corner and no colour
export const IS = { road: 1, slabs: 2, paving: 3, grass: 4, earth: 5, bricks: 6, "lap siding": 7, shingles: 8, blocks: 9, plaster: 10, roof: 11, "flat roof": 12, glass: 13, planks: 14, battens: 15 };
export const tag = (c, is) => { c.is = IS[is] || 0; return c; };
const made = (m, name) => (m.is === "glass" ? "glass" : /^roof/.test(name) ? (/shingle|slate|clay/.test(m.is) ? "roof" : /gravel|metal/.test(m.is) ? "flat roof" : "") : m.finish === "lap siding" ? "lap siding" : m.finish === "shingles" ? "shingles" : m.finish === "board and batten" ? "battens" : m.is === "brick" ? "bricks" : /blocks|big bricks/.test(m.finish || "") ? "blocks" : /stucco|plaster|concrete|stone/.test(m.is) ? "plaster" : "");
export const shade = (c, f) => { const [L, a, b] = lab(c), o = rgb([L * f, a * (f < 1 ? 1.08 : .96), b * (f < 1 ? 1.08 : .96)]); o.is = c.is; return o; };
// two colours seen as one from far off: so much of a, and the rest of b
export const mix = (a, b, k) => a.map((v, i) => v * k + b[i] * (1 - k));

// ---- chance: a row of numbers for each name, so that one choice never moves another
export const dice = (name) => { let h = 2166136261; for (const c of String(name)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

// ---- shapes
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { if (a.length === 3) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; } const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
// Whatever is made here and thrown away at once weighs, too: a tile has half a million corners, and Safari only clears up when a heap has piled up. So the busiest of these write numbers and no lists
const LISTS = [], again = (l) => { if (LISTS.length < 60) { for (const q of l) q.length = 0; LISTS.push(l); } }, Q = [0, 0, 0], M = [0, 0, 0];      // the lists of shapes that are done, for the next ones to grow in
export class Shape {
  // a frame for a thing that stands somewhere: x along it, turned by this many degrees against the clock as seen from above
  stand([x, z], y, turned = 0) { const t = turned * Math.PI / 180; this.at = { p: [x, z], a: [Math.cos(t), -Math.sin(t)], y }; return this; }
  constructor() { [this.P, this.N, this.C, this.K, this.I] = LISTS.pop() || [[], [], [], [], []]; this.at = null; }
  // It's finished: its lists become packed numbers, a third of the size, so that a device never has a whole tile lying about as lists
  done() { if (Array.isArray(this.P)) { const l = [this.P, this.N, this.C, this.K, this.I]; this.P = new Float32Array(this.P); this.N = new Float32Array(this.N); this.C = new Float32Array(this.C); this.K = new Uint8Array(this.K); this.I = new Uint32Array(this.I); again(l); } return this; }
  // many shapes as one, done at once
  static join(list) {
    const o = new Shape(); o.drop(); let n = 0, m = 0; for (const s of list) { n += s.K.length; m += s.I.length; } o.P = new Float32Array(n * 3); o.N = new Float32Array(n * 3); o.C = new Float32Array(n * 3); o.K = new Uint8Array(n); o.I = new Uint32Array(m); n = m = 0;
    for (const s of list) { o.P.set(s.P, n * 3); o.N.set(s.N, n * 3); o.C.set(s.C, n * 3); o.K.set(s.K, n); const { I } = s; for (let i = 0; i < I.length; i++) o.I[m++] = I[i] + n; n += s.K.length; s.drop(); } return o;
  }
  // nobody needs it any more
  drop() { if (Array.isArray(this.P)) again([this.P, this.N, this.C, this.K, this.I]); this.P = this.N = this.C = this.K = this.I = null; }
  // a wall's own frame: x along it, y up, z out of it
  wall(p, q, y = 0) { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), a = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; this.at = { p, a, y }; return l; }
  world() { this.at = null; return this; }
  // from here on it's this thing, until the next: it keeps its own run of triangles, so it can be taken out later
  thing(id, is, at) { (this.things ??= []).push({ id, is, at, from: this.I.length }); return this; }
  v(p, n, c) { return this.put(p[0], p[1], p[2], n[0], n[1], n[2], c); }
  put(x, y, z, i, j, k, c) { const t = this.at, { P, N } = this; if (t) { const [a, b] = t.a; P.push(t.p[0] + a * x - b * z, y + t.y, t.p[1] + b * x + a * z); N.push(a * i - b * k, j, b * i + a * k); } else { P.push(x, y, z); N.push(i, j, k); } this.C.push(c[0], c[1], c[2]); this.K.push(c.is || 0); return P.length / 3 - 1; }
  tri(a, b, c) { this.I.push(a, b, c); }
  face(ps, ns, cs) { const one = !Array.isArray(ns[0]), same = !Array.isArray(cs[0]), m = ps.length; let f = 0; for (let k = 0; k < m; k++) { const i = this.v(ps[k], one ? ns : ns[k], same ? cs : cs[k]); if (!k) f = i; } for (let k = 1; k < m - 1; k++) this.tri(f, f + k, f + k + 1); return this; }
  quad(a, b, c, d, col, n) {
    if (n || Array.isArray(col[0])) return this.face([a, b, c, d], n || unit(cross(sub(c, a), sub(d, b))), col);
    const u0 = c[0] - a[0], u1 = c[1] - a[1], u2 = c[2] - a[2], w0 = d[0] - b[0], w1 = d[1] - b[1], w2 = d[2] - b[2], x = u1 * w2 - u2 * w1, y = u2 * w0 - u0 * w2, z = u0 * w1 - u1 * w0, l = Math.hypot(x, y, z) || 1, i = x / l, j = y / l, k = z / l;
    const f = this.put(a[0], a[1], a[2], i, j, k, col); this.put(b[0], b[1], b[2], i, j, k, col); this.put(c[0], c[1], c[2], i, j, k, col); this.put(d[0], d[1], d[2], i, j, k, col); this.tri(f, f + 1, f + 2); this.tri(f, f + 2, f + 3); return this;
  }
  // a box, with light that bends over its edges. skip: sides nobody sees (l r b t k f)
  box(x0, y0, z0, x1, y1, z1, col, round = 0, skip = "") {
    const no = skip ? [skip.includes("l"), skip.includes("r"), skip.includes("b"), skip.includes("t"), skip.includes("k"), skip.includes("f")] : null, x = Math.min(x0, x1), y = Math.min(y0, y1), z = Math.min(z0, z1), X = Math.max(x0, x1), Y = Math.max(y0, y1), Z = Math.max(z0, z1), end = (a, up) => (a === 0 ? (up ? X : x) : a === 1 ? (up ? Y : y) : up ? Z : z);
    for (let a = 0; a < 3; a++) for (let s = -1; s < 2; s += 2) {
      if (no?.[a * 2 + (s > 0 ? 1 : 0)]) continue;
      const b = (a + 1) % 3, c = (a + 2) % 3; let f = 0;
      for (let m = 0; m < 4; m++) { const e = s < 0 ? 3 - m : m, i = e === 1 || e === 2 ? 1 : -1, j = e > 1 ? 1 : -1; Q[a] = end(a, s > 0); Q[b] = end(b, i > 0); Q[c] = end(c, j > 0); M[a] = s; M[b] = no?.[b * 2 + (i > 0 ? 1 : 0)] ? 0 : i * round; M[c] = no?.[c * 2 + (j > 0 ? 1 : 0)] ? 0 : j * round; const l = Math.hypot(M[0], M[1], M[2]) || 1, v = this.put(Q[0], Q[1], Q[2], M[0] / l, M[1] / l, M[2] / l, col); if (!m) f = v; }
      this.tri(f, f + 1, f + 2); this.tri(f, f + 2, f + 3);
    }
    return this;
  }
  // a block blown up like a cushion: its sides lean in, so that a dark joint is left all round. e: how much smaller in front
  cushion(x0, y0, x1, y1, z0, z1, e, col, round) {
    const B = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], F = [[x0 + e, y0 + e], [x1 - e, y0 + e], [x1 - e, y1 - e], [x0 + e, y1 - e]], D = [[-1, -1], [1, -1], [1, 1], [-1, 1]], n = D.map(([i, j]) => unit([i * round * .55, j * round * .55, 1])), f = F.map((p, i) => this.v([...p, z1], n[i], col)), b = B.map((p, i) => this.v([...p, z0], unit([D[i][0], D[i][1], .5]), col));
    this.tri(f[0], f[1], f[2]); this.tri(f[0], f[2], f[3]); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.tri(b[i], b[j], f[j]); this.tri(b[i], f[j], f[i]); } return this;
  }
  // a strip on a wall, that light goes over as if it were round. along: which way it runs, x or y
  strip(x0, y0, x1, y1, z, col, round, along = "x") { const at = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; return this.face([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], at.map(([i, j]) => unit(along === "x" ? [0, j * round, 1] : [i * round, 0, 1])), col); }
  // a flat wall with holes [x0, y0, x1, y1, deep], and the sides of each. step: no piece longer, so light can change along it
  flat(x0, y0, x1, y1, holes, col, inner = col, z = 0, step = 1.6) {
    const cut = (a, b, s) => { const q = [...new Set([a, b, ...s.map((v) => Math.min(Math.max(v, a), b))].map((v) => +v.toFixed(5)))].sort((m, n) => m - n), o = [q[0]]; for (let i = 1; i < q.length; i++) { const k = Math.max(1, Math.ceil((q[i] - q[i - 1]) / step)); for (let j = 1; j <= k; j++) o.push(q[i - 1] + (q[i] - q[i - 1]) * j / k); } return o; };
    const X = cut(x0, x1, holes.flatMap((h) => [h[0], h[2]])), Y = cut(y0, y1, holes.flatMap((h) => [h[1], h[3]])), id = new Map(), v = (i, j) => { const k = j * X.length + i; if (!id.has(k)) id.set(k, this.v([X[i], Y[j], z], [0, 0, 1], col)); return id.get(k); };
    for (let j = 0; j < Y.length - 1; j++) for (let i = 0; i < X.length - 1; i++) { const x = (X[i] + X[i + 1]) / 2, y = (Y[j] + Y[j + 1]) / 2; if (holes.some((h) => x > h[0] && x < h[2] && y > h[1] && y < h[3])) continue; const a = v(i, j), b = v(i + 1, j), c = v(i + 1, j + 1), d = v(i, j + 1); this.tri(a, b, c); this.tri(a, c, d); }
    // the sides of a hole. of: their colour, if they aren't of the same stuff as the wall
    for (const [a, b, c, d, e, no, of = inner] of holes) { const f = z - e; this.quad([a, b, z], [a, b, f], [a, d, f], [a, d, z], of); this.quad([c, b, f], [c, b, z], [c, d, z], [c, d, f], of); this.quad([a, d, f], [c, d, f], [c, d, z], [a, d, z], of); if (!no) this.quad([a, b, z], [c, b, z], [c, b, f], [a, b, f], of); }
    return this;
  }
  // a profile [out, up] from the bottom up, taken along a way (x, z) with what's outside on the right. Smooth all along it, and sharp round corners
  run(prof, way, col, { closed = false, step = 2, ends = false } = {}) {
    const W = closed ? [...way, way[0]] : way, D = W.slice(1).map((q, i) => unit([q[0] - W[i][0], q[1] - W[i][1]])), S = D.map(([x, z]) => [-z, x]);
    const mitre = (i) => { const a = S[i - 1] ?? (closed ? S[S.length - 1] : S[0]), b = S[i] ?? (closed ? S[0] : S[S.length - 1]), q = unit([a[0] + b[0], a[1] + b[1]]), k = 1 / Math.max(q[0] * b[0] + q[1] * b[1], .3); return [q[0] * k, q[1] * k]; };
    const slope = prof.map((p, i) => { const a = prof[Math.max(i - 1, 0)], b = prof[Math.min(i + 1, prof.length - 1)]; return unit([b[1] - a[1], -(b[0] - a[0])]); }), sharp = prof.map((p, i) => { if (!i || i === prof.length - 1) return false; const a = unit([p[0] - prof[i - 1][0], p[1] - prof[i - 1][1]]), b = unit([prof[i + 1][0] - p[0], prof[i + 1][1] - p[1]]); return a[0] * b[0] + a[1] * b[1] < .35; });
    for (let i = 0; i < D.length; i++) {
      const L = Math.hypot(W[i + 1][0] - W[i][0], W[i + 1][1] - W[i][1]), k = Math.max(1, Math.ceil(L / step)), A = mitre(i), B = mitre(i + 1);
      const at = (t, [o, y]) => [W[i][0] + (W[i + 1][0] - W[i][0]) * t + (A[0] * (1 - t) + B[0] * t) * o, y, W[i][1] + (W[i + 1][1] - W[i][1]) * t + (A[1] * (1 - t) + B[1] * t) * o];
      for (let j = 0; j < prof.length - 1; j++) { const e = unit([prof[j + 1][1] - prof[j][1], -(prof[j + 1][0] - prof[j][0])]), n0 = sharp[j] || !j ? e : slope[j], n1 = sharp[j + 1] || j + 2 === prof.length ? e : slope[j + 1], n = ([o, y]) => [S[i][0] * o, y, S[i][1] * o];
        for (let q = 0; q < k; q++) this.face([at(q / k, prof[j]), at((q + 1) / k, prof[j]), at((q + 1) / k, prof[j + 1]), at(q / k, prof[j + 1])], [n(n0), n(n0), n(n1), n(n1)], col); }
    }
    if (ends && !closed) for (const [i, s] of [[0, -1], [D.length - 1, 1]]) { const p = prof.map(([o, y]) => { const w = s < 0 ? W[0] : W[W.length - 1]; return [w[0] + S[i][0] * o, y, w[1] + S[i][1] * o]; }); this.face(s < 0 ? p : p.reverse(), [D[i][0] * s, 0, D[i][1] * s], col); }
    return this;
  }
  // the same along a wall, from x0 to x1
  rail(prof, x0, x1, col, o) { return this.run(prof, [[x0, 0], [x1, 0]], col, { ends: true, ...o }); }
  turned(prof, [x, y, z], n, col) { const s = prof.map((p, i) => { const a = prof[Math.max(i - 1, 0)], b = prof[Math.min(i + 1, prof.length - 1)]; return unit([b[1] - a[1], -(b[0] - a[0])]); }); for (let i = 0; i < n; i++) { const [a, b] = [i, i + 1].map((k) => k / n * Math.PI * 2), at = (t, [r, h]) => [x + Math.cos(t) * r, y + h, z - Math.sin(t) * r], m = (t, [o, u]) => [Math.cos(t) * o, u, -Math.sin(t) * o]; for (let j = 0; j < prof.length - 1; j++) this.face([at(a, prof[j]), at(b, prof[j]), at(b, prof[j + 1]), at(a, prof[j + 1])], [m(a, s[j]), m(b, s[j]), m(b, s[j + 1]), m(a, s[j + 1])], col); } return this; }
  ball(c, r, n, col, squash = 1) { const k = n >> 1; return this.turned([...Array(k + 1)].map((_, i) => { const t = -Math.PI / 2 + Math.PI * i / k; return [Math.max(Math.cos(t) * r, 1e-4), Math.sin(t) * r * squash]; }), c, n, col); }
  // a lump: a ball that isn't quite round, in colours of its own. col(up, k) gives one for each corner
  lump([x, y, z], [rx, ry, rz], n, col, rough = 0, r = null) {
    const m = Math.max(2, n >> 1), id = []; for (let i = 0; i <= m; i++) { id.push([]); for (let j = 0; j < (i % m ? n : 1); j++) { const u = -Math.PI / 2 + Math.PI * i / m, t = (j + (i % 2) * .5) / n * Math.PI * 2, d = [Math.cos(u) * Math.cos(t), Math.sin(u), -Math.cos(u) * Math.sin(t)], k = 1 + (r ? (r() - .5) * rough : 0); id[i].push(this.v([x + d[0] * rx * k, y + d[1] * ry * k, z + d[2] * rz * k], unit([d[0] / rx, d[1] / ry, d[2] / rz]), col(d[1]))); } }
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const at = (i, j) => id[i][j % id[i].length], q = (j + 1) % n, odd = i % 2; if (i === 0) this.tri(at(0, 0), at(1, q), at(1, j)); else if (i === m - 1) this.tri(at(i, j), at(i, q), at(m, 0)); else if (odd) { this.tri(at(i, j), at(i, q), at(i + 1, q)); this.tri(at(i, j), at(i + 1, q), at(i + 1, j)); } else { this.tri(at(i, j), at(i, q), at(i + 1, j)); this.tri(at(i, q), at(i + 1, q), at(i + 1, j)); } }
    return this;
  }
  // a pipe along points, with n sides
  pipe(ps, r, n, col) { const R = (i) => (Array.isArray(r) ? r[i] : r); let last = null; ps.forEach((p, i) => { const a = ps[Math.max(i - 1, 0)], b = ps[Math.min(i + 1, ps.length - 1)], d = unit(sub(b, a)), u = unit(cross(Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0], d)), w = cross(d, u), ring = [...Array(n)].map((_, k) => { const t = k / n * Math.PI * 2, q = [0, 1, 2].map((m) => u[m] * Math.cos(t) + w[m] * Math.sin(t)); return this.v(p.map((v, m) => v + q[m] * R(i)), q, col); }); if (last) for (let k = 0; k < n; k++) { const j = (k + 1) % n; this.tri(last[k], last[j], ring[j]); this.tri(last[k], ring[j], ring[k]); } last = ring; }); return this; }
  // a flat shape lying down, seen from above
  lid(ps, y, col, down = false) { const q = ears(ps).map((t) => t.map((i) => [ps[i][0], y, ps[i][1]])); for (const t of q) { const n = cross(sub(t[1], t[0]), sub(t[2], t[0]))[1]; this.face((n > 0) !== down ? t : t.reverse(), [0, down ? -1 : 1, 0], col); } return this; }
}
// an outline without its first corner again at the end
const shut = (P) => (P[0][0] === P[P.length - 1][0] && P[0][1] === P[P.length - 1][1] ? P.slice(0, -1) : P);
// an outline with holes in it as one line: in along a cut, round the hole, and out again
export function holed(P, holes) { const area = (Q) => Q.reduce((s, a, k) => { const b = Q[(k + 1) % Q.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0); let out = P; for (const H of [...holes].sort((a, b) => Math.max(...b.map((p) => p[0])) - Math.max(...a.map((p) => p[0])))) { const h = area(H) * area(P) > 0 ? [...H].reverse() : H; let best = [1e9, 0, 0]; const cuts = (a, b) => out.some((p, i) => { const q = out[(i + 1) % out.length], o = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]); return p !== a && q !== a && o(a, b, p) * o(a, b, q) < 0 && o(p, q, a) * o(p, q, b) < 0; }); out.forEach((a, i) => h.forEach((b, j) => { const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d < best[0] && !cuts(a, b)) best = [d, i, j]; })); const [, i, j] = best; out = [...out.slice(0, i + 1), ...h.slice(j), ...h.slice(0, j + 1), ...out.slice(i)]; } return out; }
export function ears(p) { let i = p.map((_, k) => k); const area = p.reduce((s, a, k) => { const b = p[(k + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0); if (area < 0) i.reverse(); const cr = (a, b, c) => (p[b][0] - p[a][0]) * (p[c][1] - p[a][1]) - (p[b][1] - p[a][1]) * (p[c][0] - p[a][0]), out = []; for (let g = 0; i.length > 3 && g < 999; g++) { const k = i.findIndex((b, n) => { const a = i[(n || i.length) - 1], c = i[(n + 1) % i.length]; return cr(a, b, c) > 1e-9 && !i.some((q) => q !== a && q !== b && q !== c && cr(a, b, q) > 0 && cr(b, c, q) > 0 && cr(c, a, q) > 0); }); if (k < 0) break; out.push([i[(k || i.length) - 1], i[k], i[(k + 1) % i.length]]); i.splice(k, 1); } if (i.length === 3) out.push(i); return out; }

// which way a side looks, also when two of its corners are one
const facing = (a, b, c, d) => { const n = cross(sub(c, a), sub(d, b)); return unit(n); };
// ---- profiles: the same height and reach as the description says, and rounder than life
const roll = (y, h, o) => [[0, y], [o, y + h * .22], [o, y + h * .78], [0, y + h]];

// ---- a building, in pieces: each wall by itself, and what goes round the top. Each can be near while the others are far
export class Toon {
  constructor(d, knobs = {}, special = {}) {
    this.d = d; this.k = { ...KNOBS, ...knobs }; this.special = special; this.pieces = []; this.openings = []; this.used = []; this.s = new Shape();
    const big = TINT.has(d), tint = big && TINT.get(d) !== true && [TINT.get(d)], flats = FLATS.test(d.type || ""), home = flats || HOMES.test(d.type || ""), bare = (m) => BARE.test(`${m.is} ${m.finish || ""}`), raw = (m) => /concrete/.test(`${m.is} ${m.finish || ""}`) /* unlike brick and stone, concrete is painted */, skin = d.materials.walls, off = (c, e) => { const p = lab(hex(c)), q = lab(hex(e)); return Math.hypot(...p.map((v, i) => v - q[i])); }, like = (m) => d.materials.trim && off(skin.colour, d.materials.trim.colour) > .1 && off(m.colour, d.materials.trim.colour) < off(m.colour, skin.colour), dull = (m) => { const [L, a, b] = lab(hex(m.colour)); return Math.hypot(a, b) < .03 && (L < .75 || d.type && !SMALL.test(d.type) && !/brick/.test(m.is)); }, paint = (k, m) => (!home && skin && /walls/.test(k) && this.k.clear && /brick/.test(m.is) && lab(hex(m.colour))[0] >= .75 && Math.hypot(...lab(hex(m.colour)).slice(1)) < .02 ? hex("#dcc6a0") /* pale grey brick, a bit warmer */ : !home && skin && /walls/.test(k) && this.k.clear && dull(m) ? (/brick/.test(m.is) ? hex(CLAY[(d.seed || 0) % CLAY.length]) : /stone/.test(m.is) && lab(hex(m.colour))[0] < .62 ? hex("#aba48f") /* nearly black stone is a light one with a century of soot on it */ : bare(m) && !/concrete/.test(`${m.is} ${m.finish || ""}`) ? hex(m.colour) : merry(d.type ? [.7, .7, .7] : hex(m.colour), tint ? 0 : d.seed, big ? .65 : .85, this.k.clear, tint || BOLD)) : !home || !skin || bare(skin) && !raw(skin) || bare(m) && !raw(m) ? hex(m.colour) : /walls/.test(k) || k === "gables" && !like(m) ? merry(hex(m.colour), tint ? 0 : d.seed, big ? .65 : flats ? .75 : 1, this.k.clear, tint || (flats ? BOLD : SOFT)) : /^(trim|casings|frame|gables)$/.test(k) ? framed(hex(m.colour), this.k.clear) : hex(m.colour));
    this.c = Object.fromEntries(Object.entries(d.materials).map(([k, m]) => [k, tag(m.is === "glass" ? pane(warm(hex(m.colour), this.k.warm)) : /walls|brick/.test(k) ? calm(warm(paint(k, m), this.k.warm)) : warm(paint(k, m), this.k.warm), made(m, k))]));
    this.blind = warm(hex(d.materials.glass.blind), this.k.warm); this.tall = Math.max(...d.parts.map((p) => p.top)) - Math.min(...d.parts.map((p) => p.below)) >= 16;
  }
  // extra lines on one thing, in the cartoon's own layer. Each one asked for is noted, so that they can be counted
  extra(id, name, plain) { const e = this.special[id]; if (!e || !(name in e)) return plain; this.used.push(`${id}.${name}`); return e[name]; }
  see(size) { return size > this.k.least; }
  piece(id, make) { if (this.k.only && !this.k.only(id)) return; const s = this.s = new Shape(); make(s); s.at = null; if (s.I.length) this.pieces.push({ id, s }); }

  build() {
    const { depth: D } = this.k, step = this.see(.05) ? 5 : 40;
    for (const p of this.d.parts) {
      const P = p.outline;
      p.walls.forEach((w, i) => this.piece(`${p.id}/${w.id}`, (s) => { const L = s.wall(P[i], P[i + 1]); this.w = w; p.storeys ? this.storeyed(p, w, L) : w.balconies ? this.balconied(p, w, L) : p.bay ? this.even(p, w, L) : this.patterned(p, w, L); if (this.see(.6) || this.tall) houseWall(this, p, w, L); }));
      for (const y of p.courtyards || []) y.walls.forEach((w, i) => this.piece(`${p.id}/${y.id}/${w.id}`, (s) => { const L = s.wall(y.outline[i], y.outline[i + 1]); this.w = w; this.patterned(p, w, L); }));
      for (const [i, c] of (p.crowns || []).entries()) this.piece(`${p.id}/crown ${i + 1}`, () => this.crown(p.crown, P.slice(c.corners[0], c.corners[1] + 1), p.top + (c.taller || 0), c.balls || []));
      this.piece(`${p.id}/round`, (s) => {
        // ledges go all the way round, or they'd gape at each corner
        if (p.storeys) for (const c of p.courses) this.ledge(c.at, c.high, c.out * D, P, shade(this.c[p.trim], 1.05), step);
        const e = p.eave; if (e) { const o = e.out * 1.08; s.run([[0, e.at], [o - .06, e.at], [o, e.at + e.high * .3], [o - .04, e.at + e.high * .7], [0, e.at + e.high]], P, this.c[e.of], { step }); s.lid(P.slice(0, -1), e.at, shade(this.c[e.of], .8), true); }
        for (const e of p.ledges || []) if (this.see(.12)) s.run(e.profile.map(([o, y]) => [o * (o < 1 ? Math.pow(D, .6) : 1), y]), P, this.c[e.of], { step }); if (p["steep roof"]) this.steep(p, P);
        for (const r of p.roofs) s.lid(r.corners ? [...r.corners.map((i) => P[i]), ...(r.and || [])] : p.bay ? P.slice(0, -1) : holed(shut(P), (r.corners ? [] : p.courtyards || []).map((y) => shut(y.outline))), r.at + .02, this.c[r.of]);
        pitchedRoofs(this, p); const b = p["back of tower"]; if (b) { const [i, j] = b.corners; for (const [m, n] of [[i, j], [j, i]]) { const L = s.wall(P[m], P[n]); s.flat(0, b.from, L, b.to, [], this.c[b.of], undefined, 0, 9); } s.world(); }
      });
      if (p.bodies) this.piece(`${p.id}/bodies`, (s) => { for (const b of p.bodies) this.body(b); });
      for (const f of p["glass floors"]) this.piece(f.id, () => this.glassFloor(f));
    }
    return this;
  }

  // a ledge along a way (or along a wall, from x0 to x1): round, then one flat strip, then nothing
  ledge(y, h, o, way, col, step = 40, more = {}) { if (!this.see(h * .4)) return; this.s.run(this.see(o * .8) ? roll(y, h, o) : [[o * .7, y], [o * .7, y + h]], way, col, { step, ...more }); }

  // a wall of patterns: each a stretch of wall with its own openings, blocks and ledges, as many times as it says. What's on the wall itself is put there just the same
  patterned(p, w, L) {
    // from so far off a low building is its walls, in the one colour that wall and windows make together
    if (!this.see(.6) && !this.tall && !w.slants) { let share = 0; const X = (v, W) => (typeof v === "string" ? W + (+v.slice(5).replaceAll(" ", "") || 0) : v), of = (q, W) => (q.openings || []).reduce((n, o) => n + (o.radius ? 3 * o.radius ** 2 : Math.abs((X(o.to[0], W) - X(o.from[0], W)) * (o.to[1] - o.from[1]))), 0); share += of(w, L); for (const r of w.rows || []) { const n = r.times || 1; share += n * of(p.patterns[r.of], (X(r.to, L) - X(r.from, L)) / n); } const n = Math.ceil(L / 60), far = mix(this.c.glass || this.c[p.wall], this.c[p.wall], Math.min(.5, share / Math.max(1, L * (p.top - p.below))) || 0); for (let i = 0; i < n; i++) this.s.quad([L * i / n, p.below, 0], [L * (i + 1) / n, p.below, 0], [L * (i + 1) / n, p.top, 0], [L * i / n, p.top, 0], far); return; }
    const s = this.s, D = this.k.depth, c = this.c[p.wall], holes = [], late = [], fine = this.see(.05) ? (this.tall ? 6 : 3) : 40, X = (v, W, x0) => x0 + (typeof v === "string" ? W - (+v.slice(5).replaceAll(" ", "") ? -(+v.slice(5).replaceAll(" ", "")) : 0) : v), top = w.slants ? Math.min(...w.slants.map((q) => q[1])) : p.top;
    const put = (q, x0, x1, name, out, cuts) => { const W = x1 - x0, at = (v) => X(v, W, x0);
      for (const o of q.openings || []) { const k = this.d.openings[o.is], id = name + o.id; if (o.radius) { late.push(() => this.round(id, at(o.middle[0]), o.middle[1], out, o.radius, k)); continue; } const [a, b, e, d] = [at(o.from[0]), o.from[1], at(o.to[0]), o.to[1]], deep = this.sunk(k.deep); if (deep) cuts.push([a, b, e, d, deep, undefined, k.casing && !k.casing.hood ? this.c[k.casing.of] : undefined]);      // with boards round it, the wood goes on into the hole: or there's a stripe of wall between them and the frame
        late.push(() => { this.panes(id, a, b, e, d, out + (deep ? -deep * .85 : this.on()), { nx: k.across, rows: k.rows, frame: k.frame, glass: k.glass, blind: this.d.blinds?.[id] || 0 }); if (k.dressed) this.dressed(k.dressed, a, b, e, d); if (k.stone) this.stoned(k.stone, a, b, e, d, out, k["round top"]); if (k.casing) this.casing(k.casing, a, b, e, d, out); }); }
      for (const b of q.blocks || []) { const size = [Math.abs(at(b.to[0]) - at(b.from[0])), b.to[1] - b.from[1], b.to[2] - Math.max(b.from[2], 0)].sort((m, n) => m - n); if (size[1] < .04 || !this.see(size[1] * .5)) continue; late.push(() => s.box(at(b.from[0]), b.from[1], out + b.from[2], at(b.to[0]), b.to[1], out + b.to[2] * (b.to[2] < .5 ? Math.pow(D, .7) : 1) + this.k.least * .05, this.c[b.of], this.k.round * (size[1] > .6 ? .4 : 1), "k")); }
      for (const r of q.rails || []) { const both = /cloth|glass/.test(this.d.materials[r.of].is), way = [[at(r.from), 0], [at(r.to), 0]], pr = r.profile.map(([o, y]) => [o + out, y]); if (!this.see(.1)) continue; late.push(() => { s.rail(pr, ...way.map((v) => v[0]), this.c[r.of], { ends: true, step: 40 }); if (both) s.rail([...pr].reverse(), ...way.map((v) => v[0]), shade(this.c[r.of], .7), { ends: false, step: 40 }); }); }
      for (const g of q.signs || []) late.push(() => { const b = g.board; if (b && this.see(.15)) s.box(at(b.from[0]), b.from[1], out, at(b.to[0]), b.to[1], out + g.out - .02, warm(hex(b.of), this.k.warm), this.k.round * .3, "k"); if (g.says && this.see(g.high * .18)) this.words(g.says, at(g.at[0]), g.at[1], out + g.out + .02, g.high, warm(hex(g.of), this.k.warm)); });
      for (const b of q.banners || []) if (this.see(.2)) late.push(() => { const x = at(b.at[0]), y = b.at[1], n = b.stripes.length, h = 1.35 / n; for (let i = 0; i < n; i++) { const k = warm(hex(b.stripes[(i + b.first) % n]), this.k.warm), y1 = y - i * h, y0 = y1 - h, z0 = out + .08, z1 = out + .7, t = (v) => .05 * Math.sin((v - y) * 4 + b.first); s.quad([x + t(y0), y0, z1], [x + t(y0), y0, z0], [x + t(y1), y1, z0], [x + t(y1), y1 + .045, z1], k); s.quad([x + t(y0), y0, z0], [x + t(y0), y0, z1], [x + t(y1), y1 + .045, z1], [x + t(y1), y1, z0], k); } }); };
    put(w, 0, L, "", 0, holes); let end = 0;
    (w.rows || []).forEach((r, j) => { const q = p.patterns[r.of], a = X(r.from, L, 0), b = X(r.to, L, 0), n = r.times || 1, u = (b - a) / n; end = Math.max(end, b);
      if (q.out) { const cuts = []; put(q, a, b, `${w.id}/${j + 1}/1/`, q.out, cuts); s.flat(a, p.below, b, q.top, cuts, c, shade(c, .95), q.out, fine); this.hint(`${w.id} ${j}`, p.wall, a, Math.max(p.below, 0), b, q.top, cuts, q.out); for (const [x, m] of [[a, -1], [b, 1]]) s.face(m < 0 ? [[x, p.below, 0], [x, p.below, q.out], [x, q.top, q.out], [x, q.top, 0]] : [[x, p.below, q.out], [x, p.below, 0], [x, q.top, 0], [x, q.top, q.out]], [m, 0, 0], c); s.quad([a, q.top, q.out], [b, q.top, q.out], [b, q.top, -.35], [a, q.top, -.35], c); }
      else for (let i = 0; i < n; i++) put(q, a + i * u, a + (i + 1) * u, `${w.id}/${j + 1}/${i + 1}/`, 0, holes); });
    // the plain wall is behind whatever steps out
    const plain = (w.rows || []).filter((r) => p.patterns[r.of].out).map((r) => [X(r.from, L, 0), X(r.to, L, 0)]).sort((m, n) => m[0] - n[0]); let x = 0; for (const [a, b] of [...plain, [L, L]]) { if (a - x > .02) s.flat(x, p.below, a, top, holes.filter((h) => h[0] >= x - .01 && h[2] <= a + .01 && h[3] <= top + .01), c, shade(c, .95), 0, fine); x = b; } this.hint(w.id, p.wall, 0, Math.max(p.below, 0), L, top, [...holes, ...plain.map(([a, b]) => [a, -99, b, 99])], 0);
    if (w.slants) { const q = w.slants; for (let i = 0; i < q.length - 1; i++) { const [[a, y0], [b, y1]] = [q[i], q[i + 1]], hh = holes.filter((h) => h[0] >= a && h[2] <= b && h[3] > top); if (y0 === y1) s.flat(a, top, b, y0, hh, c, c, 0, fine); else s.face(y0 > top ? [[a, top, 0], [b, top, 0], [b, y1, 0], [a, y0, 0]] : [[a, top, 0], [b, top, 0], [b, y1, 0]], [0, 0, 1], c); if (w.back) s.quad([a, y0 + .12, .08], [b, y1 + .12, .08], [b, y1 + .12, -w.back.deep], [a, y0 + .12, -w.back.deep], this.c[w.back.of]); s.quad([a, y0 - .08, .08], [b, y1 - .08, .08], [b, y1 + .12, .08], [a, y0 + .12, .08], shade(this.c[w.back?.of || p.wall], .7)); } }
    for (const f of late) f(); this.trims(p, w, L);
  }
  // one of a kind: whatever shape it says, as round as its size on the screen asks for
  body(b) {
    const s = this.s, c = this.c[b.of], R = this.k.round; s.stand([b.at[0], b.at[2]], b.at[1], b.turned || 0);
    const size = b.spun ? 2 * Math.max(...b.spun.map((v) => v[0])) : b.raised ? Math.sqrt(Math.abs(b.raised.outline.reduce((a, p, i, l) => { const q = l[(i + 1) % l.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2) : b.cut ? Math.sqrt(Math.abs(b.cut.outline.reduce((a, p, i, l) => { const q = l[(i + 1) % l.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2) : b.along ? b.along.radius * 2 : Math.min(...(b.box || b.ball)); if (!this.see(size * .5)) return;
    // one that hangs over somebody's head has an underside: a ledge, a beam, a balcony
    this.foot ??= Math.min(...this.d.parts.map((p) => p.below)); const air = this.see(.05) && b.at[1] > this.foot + 3.5 && (b.box ? Math.min(b.box[0], b.box[2]) > .25 : true);
    const n = b.sides || (this.see(size * .02) ? 20 : this.see(size * .06) ? 12 : this.see(size * .2) ? 7 : 5);
    if (b.spun) { const p = b.spun.map(([r, y]) => [Math.max(r, .001), y]); if (b.sides) for (let i = 0; i < n; i++) { const at = (k, [r, y]) => { const t = (k + .5) / n * Math.PI * 2; return [Math.cos(t) * r, y, -Math.sin(t) * r]; }; for (let j = 0; j < p.length - 1; j++) if (p[j][0] > .01 || p[j + 1][0] > .01) s.quad(at(i, p[j]), at(i + 1, p[j]), at(i + 1, p[j + 1]), at(i, p[j + 1]), c, facing(at(i, p[j]), at(i + 1, p[j]), at(i + 1, p[j + 1]), at(i, p[j + 1]))); } else s.turned(p, [0, 0, 0], n, c); }
    else if (b.box) s.box(-b.box[0] / 2, 0, -b.box[2] / 2, b.box[0] / 2, b.box[1], b.box[2] / 2, c, R * .5, air ? "" : "b");
    else if (b.ball) s.lump([0, 0, 0], b.ball, n, () => c);
    else if (b.cut) { const O = shut(b.cut.outline), L = O.reduce((v, p, i) => { const q = O[(i + 1) % O.length]; return v + p[0] * q[1] - q[0] * p[1]; }, 0) > 0 ? O : [...O].reverse(), h = b.cut.deep / 2, T = ears(L); for (const z of [h, -h]) for (const t of T) { const [p, q, r] = t.map((i) => [...L[i], z]), up = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) > 0; s.face(up === z > 0 ? [p, q, r] : [p, r, q], [0, 0, Math.sign(z)], c); } L.forEach((p, i) => { const q = L[(i + 1) % L.length]; s.quad([...p, h], [...p, -h], [...q, -h], [...q, h], c); }); }
    else if (b.along) s.pipe(b.along.path, b.along.radius, Math.max(4, Math.min(n, 9)), c);
    else { const { outline: O, high, top = 1 } = b.raised, P = shut(O), a = P.reduce((v, p, i) => { const q = P[(i + 1) % P.length]; return v + p[0] * q[1] - q[0] * p[1]; }, 0), L = a > 0 ? P : [...P].reverse(), m = [0, 1].map((k) => L.reduce((v, p) => v + p[k], 0) / L.length), up = L.map((p) => p.map((v, k) => m[k] + (v - m[k]) * top)); for (let i = 0; i < L.length; i++) { const j = (i + 1) % L.length, q = [[L[j][0], 0, L[j][1]], [L[i][0], 0, L[i][1]], [up[i][0], high, up[i][1]], [up[j][0], high, up[j][1]]]; s.face(top < .01 ? q.slice(0, 3) : q, unit(cross(sub(q[1], q[0]), sub(q[2], q[0]))), c); } if (top >= .01) s.lid(up, high, c); if (air) s.lid(L, 0, shade(c, .85), true); }
  }
  // a wall of bricks shows a few of them here and there, two or three beside each other: enough to know what it's made of
  hint(id, m, x0, y0, x1, y1, holes, z) {
    const M = this.d.materials[m]; if (M.is !== "brick" || !this.see(.05)) return; const s = this.s, r = dice(`${id} bricks`), c = this.c[m], h = .14, w = .4, n = Math.round((x1 - x0) * (y1 - y0) * (this.tall ? .06 : .22));
    for (let i = 0; i < n; i++) { const row = Math.floor((y0 + r() * (y1 - y0)) / (h + .02)), y = row * (h + .02), a = Math.round((x0 + r() * (x1 - x0)) / (w + .02)) * (w + .02) + (row % 2) * w / 2, k = 1 + Math.floor(r() * 2.6); for (let j = 0; j < k; j++) { const up = j === 2 ? 1 : 0, l = a + (up ? w / 2 : j * (w + .02)), b = y + up * (h + .02), t = shade(c, r() < .5 ? .86 + r() * .06 : 1.07 + r() * .06); if (l < x0 + .05 || l + w > x1 - .05 || b < y0 || b + h > y1 || holes.some((q) => l + w > q[0] - .12 && l < q[2] + .12 && b + h > q[1] - .12 && b < q[3] + .12)) continue; s.quad([l, b, z + .012], [l + w, b, z + .012], [l + w, b + h, z + .012], [l, b + h, z + .012], t); } }
  }
  words(says, x, y, z, high, col) { const w = this.d.words?.[says], s = this.s; if (!w) return; const n = s.P.length / 3; for (let i = 0; i < w.P.length; i += 2) s.v([x + (w.P[i] - w.wide / 2) * high, y + w.P[i + 1] * high, z], [0, 0, 1], col); for (let i = 0; i < w.T.length; i += 3) s.tri(n + w.T[i], n + w.T[i + 1], n + w.T[i + 2]); }
  round(id, x, y, z, r, k) {
    this.openings.push({ id, wall: this.w?.id, at: [x, y], wide: r * 2, high: r * 2 }); const s = this.s, n = this.see(.05) ? 20 : 10, g = this.c[k.glass], f = this.c[k.frame]; if (!this.see(r * .8)) return; z += this.on();
    s.face([...Array(n)].map((_, i) => [x + r * Math.cos(i / n * 2 * Math.PI), y + r * Math.sin(i / n * 2 * Math.PI), z]), [0, 0, 1], [...Array(n)].map((_, i) => shade(g, 1.02 - .12 * Math.sin(i / n * 2 * Math.PI)))); if (k.wheel && this.see(r * .16)) {         // a rose window: a wheel of stone, with so many spokes
      const c = this.c[(k.ring || {}).of || k.frame], at = (a, q) => [x + q * Math.cos(a), y + q * Math.sin(a), z + .04], hub = r * .3, w = r * .055, near = this.see(.06), m = near ? k.wheel * 2 : k.wheel;
      for (let i = 0; i < k.wheel; i++) { const a = (i + .5) / k.wheel * 2 * Math.PI, d = [-Math.sin(a) * w, Math.cos(a) * w, 0], p = at(a, hub), q = at(a, r); s.face([[p[0] - d[0], p[1] - d[1], p[2]], [q[0] - d[0], q[1] - d[1], q[2]], [q[0] + d[0], q[1] + d[1], q[2]], [p[0] + d[0], p[1] + d[1], p[2]]], [0, 0, 1], c); }
      for (const [R, v] of near ? [[hub, w], [r * .72, w * .8]] : [[hub, w]]) for (let i = 0; i < m; i++) { const a = i / m * 2 * Math.PI, b = (i + 1) / m * 2 * Math.PI; s.face([at(a, R - v), at(a, R + v), at(b, R + v), at(b, R - v)], [0, 0, 1], c); } }
    if (!this.see(.06)) return;
    if (k.ring) { const c = this.c[k.ring.of], A = [], B = []; for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, d = [Math.cos(a), Math.sin(a)]; A.push(s.v([x + d[0] * r * .96, y + d[1] * r * .96, z + .06], unit([-d[0] * .6, -d[1] * .6, 1]), c)); B.push(s.v([x + d[0] * (r + k.ring.wide), y + d[1] * (r + k.ring.wide), z + .02], unit([d[0], d[1], .8]), c)); } for (let i = 0; i < n; i++) { const j = (i + 1) % n; s.tri(A[i], B[i], B[j]); s.tri(A[i], B[j], A[j]); } }
    if (!k.wheel) { s.strip(x - r, y - .05, x + r, y + .05, z + .03, f, this.k.round); s.strip(x - .05, y - r, x + .05, y + r, z + .035, f, this.k.round, "y"); }
  }
  // the boards round a window or door
  casing(q, a, b, e, d, z) { if (q.hood || !this.see(q.wide * .5)) return; const s = this.s, c = this.c[q.of], w = q.wide * Math.pow(this.k.frames, .4), o = z + q.out * this.k.depth, R = this.k.round; for (const [x0, y0, x1, y1] of [[a - w, d, e + w, d + w * 1.15], [a - w, b - w * .8, e + w, b], [a - w, b, a, d], [e, b, e + w, d]]) if (this.see(q.wide) && this.see(q.out * .75)) s.box(x0, y0, z, x1, y1, o, c, R, "k"); else s.strip(x0, y0, x1, y1, o, c, R, x1 - x0 > y1 - y0 ? "x" : "y"); }
  // a pale sill and a lintel, or an arch that follows a round top: two flat strips from across the street, stones from close by
  stoned(q, a, b, e, d, z, round) {
    if (!this.see(.1)) return; const s = this.s, c = this.c[q.of], o = z + q.out * this.k.depth, R = this.k.round, near = this.see(.01), bar = (x0, y0, x1, y1) => (near ? s.box(x0, y0, z, x1, y1, o, c, R * .5, "k") : s.face([[x0, y0, z + .035], [x1, y0, z + .035], [x1, y1, z + .035], [x0, y1, z + .035]], [0, 0, 1], c));
    if (q.sill) bar(a - .08, b - q.sill, e + .08, b); if (!q.head) return; if (!round) return bar(a - .1, d, e + .1, d + q.head);
    const r = (e - a) / 2, x = (a + e) / 2, n = near ? 8 : 4, p = (i, u, y) => { const t = Math.PI * (1 - i / n); return [x + Math.cos(t) * (r + u), d + Math.sin(t) * (r + u), y]; }, h = near ? o : z + .035;
    for (let i = 0; i < n; i++) { s.face([p(i, 0, h), p(i + 1, 0, h), p(i + 1, q.head, h), p(i, q.head, h)], [0, 0, 1], c); if (near) s.quad(p(i, q.head, h), p(i + 1, q.head, h), p(i + 1, q.head, z), p(i, q.head, z), shade(c, 1.04)); }
  }
  // stones round a window: long and short up its sides, a low arch over it, and a sill
  dressed(q, a, b, e, d) {
    if (!this.see(.16)) return; const s = this.s, c = this.c[q.of], R = this.k.round, o = q.out * this.k.depth, near = this.see(.06), n = near ? Math.round((d - b - .3) / .31) : 1, h = (d - b - .3) / n; for (let i = 0; i < n; i++) for (const m of [-1, 1]) { const l = q.wide + (near ? (i % 2 ? .1 : 0) : .05), x = m < 0 ? a - l : e; s.box(x, b + i * h, 0, x + l, b + (i + 1) * h - (near ? .015 : 0), o, c, R, "k"); }
    const m = near ? q.stones : 3, x0 = a - q.wide - q.ears * .8, w = (e - a + 2 * (q.wide + q.ears * .8)) / m, f = (t) => d + q.arch * (1 - t * t); for (let k = 0; k < m; k++) { const t = [k, k + 1].map((v) => v / m * 2 - 1), key = m > 3 && k === (m >> 1) ? .08 : 0, g = near ? .006 : 0, z = o * 1.2 + key; s.face([[x0 + k * w + g, f(t[0]) - .16, z], [x0 + (k + 1) * w - g, f(t[1]) - .16, z], [x0 + (k + 1) * w - g, f(t[1]) + .2 + key, z], [x0 + k * w + g, f(t[0]) + .2 + key, z]], [[-.4, -.5], [.4, -.5], [.4, .5], [-.4, .5]].map(([u, v]) => unit([u * R, v * R, 1])), c); if (near) { s.quad([x0 + k * w + g, f(t[0]) - .16, 0], [x0 + (k + 1) * w - g, f(t[1]) - .16, 0], [x0 + (k + 1) * w - g, f(t[1]) - .16, z], [x0 + k * w + g, f(t[0]) - .16, z], shade(c, .8)); s.quad([x0 + k * w + g, f(t[0]) + .2 + key, z], [x0 + (k + 1) * w - g, f(t[1]) + .2 + key, z], [x0 + (k + 1) * w - g, f(t[1]) + .2 + key, 0], [x0 + k * w + g, f(t[0]) + .2 + key, 0], c); } }
    s.box(a - q.wide - .06, b - .19, 0, e + q.wide + .06, b, o * 2, c, R, "k");
  }
  // what goes on every wall of such a house, and what stands on its edge
  trims(p, w, L) {
    const s = this.s, R = this.k.round, D = this.k.depth, f = p["foot of stone"], q = p["corner stones"], b = p.brackets;
    if (f) this.cushions(`${w.id} foot`, f.of, -f.out, f.from, L + f.out, f.to, [], f.out);
    if (q && this.see(.15)) { const n = Math.floor((q.to - q.from) / q.high); for (let i = 0; i < n; i++) for (const [a, e] of [[-q.out, q.long[i % 2]], [L - q.long[i % 2], L + q.out]]) s.box(a, q.from + i * q.high + .01, 0, e, q.from + (i + 1) * q.high - .01, q.out * D, this.c[q.of], R, "k"); }
    if (b && (!b.on || b.on.includes(w.id)) && L > .24 + b.wide && this.see(b.wide * .8)) { const n = Math.max(1, Math.round(L / b.every)); for (let i = 0; i <= n; i++) { const x = .12 + (L - .24) * i / n; s.box(x - b.wide * .6, b.at, 0, x + b.wide * .6, b.at + b.high, b.out * 1.05, this.c[b.of], R, "kt"); } }
    for (const k of w.columns || []) s.turned([[k.radius * 1.3, 0], [k.radius * 1.3, .2], [k.radius, .28], [k.radius * .88, k.to - k.from - .25], [k.radius * 1.35, k.to - k.from - .15], [k.radius * 1.35, k.to - k.from]], [k.at[0], k.from, k.at[1]], this.see(.05) ? 10 : 5, this.c[k.of]);
    for (const k of w.arches || []) { const n = this.see(.05) ? 9 : 5, c = this.c[k.of], P = (t, r) => [k.middle[0] - Math.cos(t) * (k.half + r), k.middle[1] + Math.sin(t) * (k.high + r)]; for (let i = 0; i < n; i++) { const [a, e] = [i, i + 1].map((v) => v / n * Math.PI); s.quad([...P(a, 0), k.out], [...P(e, 0), k.out], [...P(e, k.wide), k.out], [...P(a, k.wide), k.out], c); s.quad([...P(a, k.wide), k.out], [...P(e, k.wide), k.out], [...P(e, k.wide), 0], [...P(a, k.wide), 0], c); } }
    const d = p.dormer; if (d) for (const o of w.dormers || []) { const c = this.c[d.of], k = this.d.openings[d.is], x = o.at, y = d.at, h = o.high, v = o.wide, z = -d.back, r = v / 2 + .16, n = this.see(.08) ? 8 : 4; s.box(x - v / 2 - .22, y, z - d.deep, x + v / 2 + .22, y + h * .8, z, c, R * .4, "kb"); const A = [...Array(n + 1)].map((_, i) => [x - r * Math.cos(Math.PI * i / n), y + h * .8 + r * .8 * Math.sin(Math.PI * i / n)]); s.face([...A].reverse().map(([a, b]) => [a, b, z + .02]), [0, 0, 1], c); for (let i = 0; i < n; i++) s.quad([A[i][0], A[i][1] + .06, z + .2], [A[i + 1][0], A[i + 1][1] + .06, z + .2], [A[i + 1][0], A[i + 1][1] + .06, z - d.deep - .4], [A[i][0], A[i][1] + .06, z - d.deep - .4], this.c[d.roof]); this.panes(o.id, x - v * .43, y + .1, x + v * .43, y + .1 + h * .95, z + .05, { nx: k.across, rows: k.rows, frame: k.frame, glass: k.glass }); s.box(x - v / 2 - .3, y - .14, z - .2, x + v / 2 + .3, y, z + .22, c, R, "k"); }
    const m = p.chimney; if (m) for (const o of w.chimneys || []) { const c = this.c[m.of]; s.box(o.at - o.wide / 2, m.from, -m.back - o.deep, o.at + o.wide / 2, o.top - .2, -m.back, c, R * .3, "b"); s.box(o.at - o.wide / 2 - .1, o.top - .25, -m.back - o.deep - .1, o.at + o.wide / 2 + .1, o.top, -m.back + .1, c, R); if (this.see(.12)) for (let i = 0; i < o.pots; i++) s.turned([[.18, 0], [.15, .5], [.001, .5]], [o.at + (i - (o.pots - 1) / 2) * .7, o.top, -m.back - o.deep / 2], this.see(.05) ? 9 : 5, this.c[m.pot]); }
  }
  // steep, and a little hollow
  steep(p, P) {
    const s = this.s, q = p["steep roof"], O = shut(P), n = this.see(.1) ? 6 : this.see(.5) ? 3 : 1, c = this.c[q.of], ring = (d) => O.map((a, i) => { const b = O[(i + O.length - 1) % O.length], e = O[(i + 1) % O.length], u = unit([a[0] - b[0], a[1] - b[1]]), v = unit([e[0] - a[0], e[1] - a[1]]), m = [-u[1], u[0]], w = [-v[1], v[0]], t = [m[0] + w[0], m[1] + w[1]], k = d / (t[0] * m[0] + t[1] * m[1]); return [a[0] + t[0] * k, a[1] + t[1] * k]; });
    const at = (t) => [ring(q.out - (q.out + q.in) * Math.pow(t, q.hollow)), q.from + (q.to - q.from) * t]; for (let i = 0; i < n; i++) { const [A, y0] = at(i / n), [B, y1] = at((i + 1) / n); for (let j = 0; j < O.length; j++) { const e = (j + 1) % O.length; s.quad([A[j][0], y0, A[j][1]], [A[e][0], y0, A[e][1]], [B[e][0], y1, B[e][1]], [B[j][0], y1, B[j][1]], c); } }
    const [T, y] = at(1); if (this.see(.2)) s.run([[-.05, y - .1], [q.edge.out, y - .04], [q.edge.out, y + q.edge.high * .7], [-.4, y + q.edge.high]], T, this.c[q.edge.of], { closed: true, step: 40 }); s.lid(T, y + .1, this.c[q.top]);
  }

  // the panes of an opening. A frame is a flat ring with light bent over it, and glass is lighter towards the bottom, as it mirrors the street there
  panes(id, x0, y0, x1, y1, z, { nx = 1, rows = [1], frame, glass, bar = .06, blind = 0 }) {
    this.openings.push({ id, wall: this.w?.id, at: [(x0 + x1) / 2, (y0 + y1) / 2], wide: x1 - x0, high: y1 - y0 });
    const s = this.s, k = this.k, f = this.c[frame], b = bar * k.frames, W = x1 - x0, H = y1 - y0, g = this.c[glass], up = shade(g, .9), low = shade(g, 1.14), r = k.round, bl = this.blind;
    // a tall building is seen from afar, and without its windows it's bald: there they stay as specks
    if (!this.see(this.tall ? Math.sqrt(W * H) * .8 : Math.min(W, H) * .8)) return;
    // so small that frame and glass are one colour
    const bars = Math.min((2 * b * (W + H) + (nx - 1 + rows.length - 1) * b * W) / (W * H), .6);
    if (!this.see(b)) { const c = mix(mix(bl, g, blind), f, 1 - bars); return s.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], shade(c, 1.02)); }
    const cut = y1 - H * blind, front = z + .045 * k.depth, X0 = x0 + b, X1 = x1 - b, Y0 = y0 + b, Y1 = y1 - b;
    if (cut > Y0) s.quad([X0, Y0, z], [X1, Y0, z], [X1, Math.min(cut, Y1), z], [X0, Math.min(cut, Y1), z], [low, low, up, up]);
    if (cut < Y1) s.quad([X0, Math.max(cut, Y0), z + .004], [X1, Math.max(cut, Y0), z + .004], [X1, Y1, z + .004], [X0, Y1, z + .004], [bl, bl, shade(bl, .9), shade(bl, .9)]);
    // a slanting shine: how anyone would draw glass. Not on a wooden door, or on louvres
    const h = Math.min(cut, Y1) - Y0, real = this.d.materials[glass]?.is === "glass"; if (real && W > .5 && h > .4) { const t = dice(id + " shine")(), w = Math.min(W * .16, .3), x = X0 + (X1 - X0) * (.1 + .3 * t), q = Math.min(h * .4, W * .35), y = Y0 + h; if (x + q + w < X1) s.quad([x, Y0, z + .008], [x + w, Y0, z + .008], [x + w + q, y, z + .008], [x + q, y, z + .008], shade(g, 1.22)); }
    // the ring: outside it's flat, and on the inside light goes round the edge into the glass
    const O = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], N = [[X0, Y0], [X1, Y0], [X1, Y1], [X0, Y1]], I = [[1, 1], [-1, 1], [-1, -1], [1, -1]], near = this.see(.04);
    const o = O.map((p) => s.v([...p, front], [0, 0, 1], f)), n = N.map((p, i) => s.v([...p, front], unit([I[i][0] * r, I[i][1] * r, 1]), f)), m = near ? N.map((p, i) => s.v([...p, z], unit([...I[i], .3]), f)) : [];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; s.tri(o[i], o[j], n[j]); s.tri(o[i], n[j], n[i]); if (near) { s.tri(n[i], n[j], m[j]); s.tri(n[i], m[j], m[i]); } }
    let y = y0; rows.forEach((q, i) => { y += q * H; if (i < rows.length - 1) s.strip(X0, y - b * .45, X1, y + b * .45, front - .012, f, r); });
    for (let i = 1; i < nx; i++) { const x = x0 + W * i / nx; s.strip(x - b * .42, Y0, x + b * .42, Y1, front - .018, f, r, "y"); }
  }
  // how deep a window sits, from here: not at all once that can't be seen, and then it lies on the wall and the wall has no hole
  sunk(deep) { return this.see(deep * (this.tall ? .25 : .5)) ? deep * this.k.depth : 0; }
  on() { return .02 + this.k.least * .08; }

  // rough blocks: every one is there, blown up like a cushion. Further off one flat bit of colour each, then one wall
  cushions(id, m, x0, y0, x1, y1, holes, z) {
    const M = this.d.materials[m], c = this.c[m], r = dice(id + " blocks"), s = this.s, n = Math.max(1, Math.round((y1 - y0) / M.course)), H = (y1 - y0) / n, near = this.see(M.swell * .8), some = this.see(.2), out = M.swell * 1.5;
    s.flat(x0, y0 - .02, x1, y1, holes, near ? shade(c, .8) : shade(c, .97), shade(c, .9), z, near ? 3 : 40); if (!some) return;
    for (let j = 0; j < n; j++) { const y = y0 + j * H; let x = x0 - (j % 2) * .45 - r() * .2; while (x < x1) { const w = M.block[0] + r() * (M.block[1] - M.block[0]); let a = Math.max(x, x0), b = x1 - (x + w) < .35 ? x1 : Math.min(x + w, x1); x = b === x1 ? x1 : x + w; if (a - x0 < .3 && a > x0) a = x0; const tone = shade(c, .955 + r() * .09); if (y + H < -.3) continue;
      // a block stops where an opening begins
      let bits = [[a, b]]; for (const q of holes) if (y + H > q[1] + .02 && y < q[3] - .02) bits = bits.flatMap(([m0, m1]) => [[m0, Math.min(m1, q[0])], [Math.max(m0, q[2]), m1]].filter(([u, v]) => v - u > .1));
      for (const [u, v] of bits) if (near) s.cushion(u + .008, y + .008, v - .008, y + H - .008, z, z + out, .035, tone, this.k.round); else s.face([[u, y, z + .025], [v, y, z + .025], [v, y + H, z + .025], [u, y + H, z + .025]], [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, q]) => unit([i * .22, q * .4, 1])), tone); } }
  }

  storeyed(p, w, L) {
    const s = this.s, { depth: D, round: R } = this.k, up = w.taller || 0, top = p.top + up, wall = this.c[p.wall], trim = this.c[p.trim], light = shade(trim, 1.05), O = this.d.openings, gap = p.pair.gap, holes = [], fronts = [], B = this.d.blinds || {};
    const lights = (b, wide) => { const t = b.lights * wide + (b.lights - 1) * gap; return [...Array(b.lights)].map((_, i) => b.at - t / 2 + i * (wide + gap)); };
    for (const b of w.bays || []) for (const q of p.storeys) { const y0 = q.sill, y1 = q.head + up * (q.grows || 0), o = O[q.opening], deep = this.sunk(o.deep); lights(b, o.wide).forEach((a, k) => { const parts = o.parts.map((t, j) => [y0 + (y1 - y0) * t.from + (j ? t.less || 0 : 0), t.to < 1 ? y0 + (y1 - y0) * t.to - (t.less || 0) : y1, t.opens]); if (deep) for (const [l, h] of parts) holes.push([a, l, a + o.wide, h, deep, "b"]); fronts.push([`${b.id}/${q.id}/${k + 1}`, a, parts, o, deep]); }); }
    const f = p.crown.frieze, base = p.base, fine = this.see(.05) ? 2.2 : this.see(.2) ? 6 : 40;
    s.flat(0, base.to + .1, L, top + f.from, holes, wall, shade(wall, .97), 0, fine); s.flat(0, top + f.from, L, top + f.to, [], light, light, f.out, fine);
    for (const [id, a, parts, o, deep] of fronts) {
      // one blind for both lights of a window
      const y0 = parts[0][0], y1 = parts[parts.length - 1][1], edge = y1 - (y1 - y0) * (B[id] || 0), z = deep ? -deep * .8 : this.on();
      parts.forEach(([l, h, opens], j) => this.panes(parts.length > 1 ? `${id}/${j ? "top" : "low"}` : id, a, l, a + o.wide, h, z, { rows: opens === "sash" ? [.5, .5] : [1], frame: o.frame, glass: o.glass, blind: Math.min(Math.max((h - Math.max(edge, l)) / (h - l), 0), 1) }));
    }
    const l = p.sills; if (this.see(l.high * .7)) for (const b of w.bays || []) for (const q of p.storeys) { const x = lights(b, O[q.opening].wide); s.box(x[0] - l.past, q.sill - l.high * 1.1, 0, x[x.length - 1] + O[q.opening].wide + l.past, q.sill, l.out * D * 1.4, light, R, "k"); }
    this.base(p, w, L);
    for (const r of w.piers || []) this.pier(p.pier, r, r.at ?? L - r["from right"], top, wall, light);
    for (const b of w.bays || []) this.ornament(p, b, light);
  }

  base(p, w, L) {
    const s = this.s, { depth: D, round: R } = this.k, base = p.base, foot = base.foot, G = w.ground || [], O = G.map((g) => this.d.openings[g.is]), H = G.map((g, i) => [g.at - g.wide / 2, O[i].sill, g.at + g.wide / 2, O[i].head, this.sunk(O[i].deep)]), out = foot.out * D, cut = foot.to, deep = H.filter((h) => h[4]);
    const clip = (list, y0, y1) => list.filter((h) => h[3] > y0 && h[1] < y1).map(([a, b, c, d, e]) => [a, Math.max(b, y0), c, Math.min(d, y1), e]);
    this.cushions(w.id + " old", base.of, 0, cut, L, base.to, clip(deep, cut, base.to), 0); this.cushions(w.id + " foot", foot.of, -out, Math.max(p.below, -1), L + out, cut, clip(deep, -9, cut).map((h) => [...h.slice(0, 4), h[4] + out]), out);
    const cap = foot.cap, cc = this.c[cap.of], rail = (a, b) => this.ledge(cap.from, cap.to - cap.from, cap.out * D * 1.15, [[a, 0], [b, 0]], cc, 40, { ends: true }); let x = -out; for (const h of clip(H, cap.from, cap.to).sort((a, b) => a[0] - b[0])) { if (h[0] > x) rail(x, h[0]); x = h[2]; } rail(x, L + out);
    G.forEach((g, i) => { const o = O[i], [a, b, c, d, e] = H[i], on = out + this.on(), z = e ? -.12 * D : on, far = e ? -.3 * D : on;
      if (o.lintel) { const n = g.wide > o["two when wider than"] ? 2 : 1, ww = (c - a - o.post * (n - 1)) / n; for (let k = 0; k < n; k++) this.panes(n > 1 ? `${g.id}/${k + 1}` : g.id, a + k * (ww + o.post), b, a + k * (ww + o.post) + ww, d, z, { frame: o.frame, glass: o.glass, bar: o.bar }); if (n > 1 && this.see(o.post)) s.box(a + ww, b, z - .1, a + ww + o.post, d, e ? out * .6 : on + .02, cc, R * .6, "kbt"); const t = o.lintel; if (this.see(t.high * .7)) s.box(a - t.past, d, 0, c + t.past, d + t.high * 1.1, out + (t.out - foot.out) * D + .05, cc, R, "k"); }
      else if (o.pane) this.panes(g.id, a, b, c, d, far, { nx: Math.max(2, Math.round((c - a) / o.pane)), rows: o.rows, frame: o.frame, glass: o.glass, bar: .07 });
      else { const t = o.over, q = o.beside, h = d - t.high; this.panes(`${g.id}/over`, a, h, c, d, far, { nx: c - a > 2.5 ? t.panes : t["panes when narrow"], frame: o.frame, glass: o.glass, bar: .08 });
        for (const [n, u, v] of [["left", a, a + q.wide], ["right", c - q.wide, c]]) this.panes(`${g.id}/${n}`, u, b, v, h, far, { rows: Array(q.panes).fill(1 / q.panes), frame: o.frame, glass: o.glass, bar: .05 });
        const m = (c - a - 2 * q.wide) / o.leaves; for (let k = 0; k < o.leaves; k++) { const u = a + q.wide + k * m; this.panes(`${g.id}/door ${k + 1}`, u, b, u + m, h, far + .02, { frame: o.frame, glass: o.glass, bar: o.rim }); const x = u + (k ? .13 : m - .13); if (this.see(.06)) s.box(x - .03, b + .8, far + .1, x + .03, b + 1.3, far + .17, this.c[o.handles], R, "k"); }
        s.box(a - .1, b - o.step.high, -.45, c + .1, b, out + (o.step.out - foot.out) * D, this.c[o.step.of], R * .5, "kb"); } });
    if (base.lamps && this.see(.2)) for (let i = 0; i < G.length - 1; i++) { const x = (H[i][2] + H[i + 1][0]) / 2, y = base.lamps.at; s.box(x - .14, y - .12, out, x + .14, y + .12, out + .2, this.c[base.lamps.of], R, "k"); }
  }

  pier(p, r, x, top, wall, light) {
    const s = this.s, { depth: D, round: R } = this.k, w = r.wide, a = x - w / 2, b = x + w / 2, o = p.out * D, f = p.foot, n = p.banded, e = p.weave; if (!this.see(.3)) return;
    s.box(a, f.from, 0, b, f.to, f.out * D, light, R * .4, "k"); s.box(a, n.from, 0, b, n.to, o, wall, R * .3, "k");
    if (this.see(.1)) for (let i = 0; i < n.bands; i++) for (const [u, v] of [[a + n.edge, x - n.slit / 2], [x + n.slit / 2, b - n.edge]]) s.cushion(u, n.first + i * n.every, v, n.first + i * n.every + n.high, o, o + .07 * D, .05, light, R);
    if (this.see(e.thick)) { const m = Math.max(3, Math.floor(w / e.every)), t = e.thick * 1.4 / 2, h = e.arm / 2 * .72; for (let i = 0; i < m; i++) { const u = a + .05 + (w - .1) * (i + .5) / m; for (const q of [1, -1]) { const z = o + e.out * D + (q > 0 ? .012 : 0), A = [u - h, e.at - h * q], B = [u + h, e.at + h * q], nx = -q * t * .7, ny = t * .7; s.face([[A[0] - nx, A[1] - ny, z], [B[0] - nx, B[1] - ny, z], [B[0] + nx, B[1] + ny, z], [A[0] + nx, A[1] + ny, z]], [[q, -1], [q, -1], [-q, 1], [-q, 1]].map(([i, j]) => unit([i * R, j * R, 1])), light); } } }
    for (const c of p.caps) this.ledge(c.at, c.high, c.out * D, [[a - .04, 0], [b + .04, 0]], light, 40, { ends: true });
    const q = p.fluted; for (const [y0, e1] of q.spans) { const y1 = typeof e1 === "string" ? top + +e1.slice(3).replaceAll(" ", "") : e1; s.box(a, y0, 0, b, y1, o, wall, R * .3, "k"); if (!this.see(.06)) continue; const k = w > q.narrow ? q.flutes : q["flutes when narrow"]; for (let i = 0; i < k; i++) { const u = a + .08 + (w - .16) * i / k; s.cushion(u + .02, y0 + .12, u + (w - .16) / k - .02, y1 - .3, o, o + .06 * D, .06, light, R); } const m = k * q["beads each"]; if (this.see(q.bead)) for (let i = 0; i < m; i++) { const u = a + .1 + (w - .2) * (i + .5) / m; s.cushion(u - q.bead, y1 - .12 - q.bead, u + q.bead, y1 - .12 + q.bead, o, o + q.bead * 1.4, q.bead * .5, light, 1.4); } }
  }

  ornament(p, b, light) {
    const s = this.s, { depth: D, round: R } = this.k, x = b.at, a = p.panel, h = p.hood;
    if (b.hood && this.see(.12)) { const c = h.consoles; for (const q of [-1, 1]) { const u = x + q * c.apart / 2; s.box(u - c.wide / 2, c.at + c.high * .45, 0, u + c.wide / 2, c.at + c.high, c.out * D, light, R, "k"); if (this.see(.05)) s.box(u - c.wide / 2 + .02, c.at, 0, u + c.wide / 2 - .02, c.at + c.high * .6, c.out * D * .55, light, R, "kt"); } this.ledge(h.at, h.high, h.out * D, [[x - h.half, 0], [x + h.half, 0]], light, 40, { ends: true }); const k = h.blocking; s.box(x - k.half, h.at + .2, 0, x + k.half, k.to, k.out * D, light, R * .6, "k"); }
    if (this.see(a.high * .4)) for (const r of b.panels || []) { const y = a.rows[r], z = .03 * D, one = (u, v) => s.cushion(u, y, v, y + a.high, z, z + .1 * D, .045, light, R); if (b.lights === 2) { one(x - a.apart / 2 - a.double[0], x - a.apart / 2); one(x + a.apart / 2, x + a.apart / 2 + a.double[1]); const q = a.button; s.cushion(x - q, y + a.high / 2 - q, x + q, y + a.high / 2 + q, z, z + q * 1.2, q * .5, light, 1.4); } else one(x - a.single / 2, x + a.single / 2); }
  }

  crown(c, way, top, balls) {
    const s = this.s, { depth: D, round: R } = this.k, light = shade(this.c[c.frieze.of], 1.05), k = c.cornice, o = k.out * (1 + (D - 1) * .45), y = top + k.from, e = top + k.to, b = c.brackets, r = c["half rounds"], h = c.parapet, step = this.see(.05) ? 5 : 40, H = e - y;
    s.world(); this.ledge(top + c.string.from, c.string.to - c.string.from, c.string.out * D * 1.4, way, light, step);
    s.run(this.see(.08) ? [[.03, y], [.16, y + .12], [.18, y + H * .38], [o - .2, y + H * .4], [o - .16, y + H * .56], [o, y + H * .72], [o, y + H * .88], [0, e]] : this.see(.5) ? [[.05, y + H * .3], [o, y + H * .55], [o, y + H * .88], [0, e]] : [[o * .8, y + H * .3], [o * .8, e]], way, light, { step });
    for (let i = 0; i < way.length - 1; i++) { const L = s.wall(way[i], way[i + 1]); let n = Math.max(1, Math.round(L / b.every)); const y0 = top + b.from, y1 = top + b.to;
      if (this.see(b.wide * .6)) for (let j = 0; j < n; j++) { const x = L * (j + .5) / n, w = b.wide * 1.12; s.box(x - w / 2, y0, .1, x + w / 2, y1, b.out * D * .97, light, R, "kt"); if (this.see(b.cap.high * .5)) s.box(x - w / 2 - .03, y1 - b.cap.high * 1.3, .1, x + w / 2 + .03, y1, b.cap.out * D, light, R, "kt"); }
      // too many and too small to see one by one: a band as light as they and their gaps are together
      else if (this.see(.2)) s.strip(0, y0, L, y1, .2, shade(light, .84), 0);
      n = Math.max(1, Math.round(L / r.every)); const m = this.see(.03) ? 8 : 4; if (this.see(r.radius * .4)) for (let j = 0; j < n; j++) { const x = L * (j + .5) / n, yy = top + r.at, z = .03 + .06 * D, at = (u, q, z) => [x - Math.cos(Math.PI * u / m) * q, yy + Math.sin(Math.PI * u / m) * q, z], nn = (u, q) => unit([-Math.cos(Math.PI * u / m) * q, Math.sin(Math.PI * u / m) * q, 1]);
        const A = [...Array(m + 1)].map((_, u) => s.v(at(u, r.radius, z), nn(u, R), light)), B = [...Array(m + 1)].map((_, u) => s.v(at(u, r.radius * .66, z * .8), nn(u, -R), shade(light, .92))), M = s.v([x, yy, z * .8], [0, 0, 1], shade(light, .88)); for (let u = 0; u < m; u++) { s.tri(A[u + 1], A[u], B[u]); s.tri(A[u + 1], B[u], B[u + 1]); s.tri(B[u + 1], B[u], M); } }
      if (this.see(.3)) s.flat(0, top + h.from, L, top + h.to - .1, [], light, light, 0, 40); }
    s.world(); this.ledge(top + h.to - .19, .22, h.coping * .6 * D, way, light, step); s.run([[.02, top + h.to + .01], [-.35, top + h.to + .01]], way, light, { step: 40 });
    const a = c.ball, n = this.see(.06) ? 12 : 7; if (this.see(a.radius * .6)) for (const [x, z] of balls) { const u = a.on.wide / 2, v = a.cap.wide / 2, y0 = top + h.from; s.box(x - u, y0, z - u, x + u, y0 + a.on.high, z + u, light, R * .5, "b"); s.box(x - v, y0 + a.on.high, z - v, x + v, y0 + a.on.high + a.cap.high * 1.3, z + v, light, R, ""); s.ball([x, y0 + a.high - a.radius, z], a.radius * 1.12, n, light); }
  }

  glassFloor(f) {
    const s = this.s, P = f.outline, y = f.at, t = y + f.high, c = this.c[f.of], o = f.out; this.w = null;
    P.forEach((p, i) => { const L = s.wall(p, P[(i + 1) % P.length], y), n = Math.max(1, Math.round(L / f.pane)); for (let j = 0; j < n; j++) this.panes(`${f.id}/${i + 1}/${j + 1}`, L * j / n, 0, L * (j + 1) / n, f.high, 0, { frame: f.frame, glass: "glass", bar: .07 }); });
    s.world(); s.lid(P, t, shade(c, .8), true); s.run([[0, t], [o, t + .02], [o + .1, t + .12], [o + .06, t + .3], [0, t + f.edge]], P, c, { closed: true, step: 40 }); s.lid(P, t + f.edge, shade(c, .95));
  }

  even(p, w, L) {
    const s = this.s, D = this.k.depth, n = Math.max(1, Math.round(L / p.bay.about)), u = L / n, W = [], c = this.c[p.wall];
    for (let i = 0; i < n; i++) { const x = u * (i + .5); p.bay.holds.forEach((h, j) => { const o = this.d.openings[h.is], y0 = h.sill ?? o.sill, y1 = h.head ?? o.head; if (h.half) W.push([`${w.id}/${i + 1}/${j + 1}`, x - u * h.half, y0, x + u * h.half, y1, o]); else for (const q of [-1, 1]) { const [a, b] = [x + q * u * h.sides[0], x + q * u * h.sides[1]].sort((m, v) => m - v); W.push([`${w.id}/${i + 1}/${j + 1}/${q < 0 ? "left" : "right"}`, a, y0, b, y1, o]); } }); }
    const holes = W.map(([, a, b, e, d, o]) => [a, b, e, d, this.sunk(o.deep)]); s.flat(0, p.below, L, p.top, holes.filter((h) => h[4]), c, shade(c, .95), 0, this.see(.05) ? 2.6 : 40);
    W.forEach(([id, a, b, e, d, o], i) => this.panes(id, a, b, e, d, holes[i][4] ? -holes[i][4] * .8 : this.on(), { nx: o.across, rows: o.rows, frame: o.frame, glass: o.glass, blind: this.d.blinds?.[id] || 0 }));
    for (const q of p.courses) this.ledge(q.at, q.high, q.out * D, [[0, 0], [L, 0]], shade(c, 1.03)); const f = p.foot; if (this.see(.2)) s.rail([[f.out * D, -.5], [f.out * D, f.high - .08], [0, f.high]], 0, L, this.c[f.of], { ends: false, step: 40 });
  }

  balconied(p, w, L) {
    const s = this.s, { depth: D, round: R } = this.k, k = p.balcony, b = w.balconies, c = this.c[k.of], back = w.back || 0;
    s.flat(0, p.below, L, p.top, [], this.c[p.wall], undefined, -back, 6);
    b.at.forEach((y, i) => { const o = b.out, d = k.door; s.box(.1, y - k.floor, 0, L - .05, y, o, c, R * .4, back ? "" : "k"); if (this.see(.07)) s.box(.15, y + k.rail - .08, o - .11, L - .1, y + k.rail, o - .01, c, R, "lr");
      // from further off every other bar, twice as thick: as dark as before
      const m = this.see(.03) ? 1 : 3, e = k["bar every"] * m, t = .018 * m * this.k.frames / 2; if (this.see(.08)) for (let x = .2; x < L - .1; x += e) for (const q of [1, -1]) s.face(q > 0 ? [[x - t, y, o - .06], [x + t, y, o - .06], [x + t, y + k.rail - .05, o - .06], [x - t, y + k.rail - .05, o - .06]] : [[x + t, y, o - .06], [x - t, y, o - .06], [x - t, y + k.rail - .05, o - .06], [x + t, y + k.rail - .05, o - .06]], [0, 0, q], c);
      this.panes(`${w.id}/${i + 1}`, d.less / 2, y + .02, L - d.less / 2, y + .02 + d.high, .06, { nx: d.across, rows: d.rows, frame: k.of, glass: "glass" }); });
    for (const x of [.18, L - .15]) s.box(x - k.post / 2, 3, b.out - .2, x + k.post / 2, b.at[b.at.length - 1] + 3, b.out - .06, c, R, "bt");
    const g = w.gate; if (g) this.panes(g.id, g["wide less"] / 2, .1, L - g["wide less"] / 2, g.head, -back + .2, { nx: g.across, rows: Array(g.rows).fill(1 / g.rows), frame: g.of, glass: "glass", bar: .07 });
  }
}
