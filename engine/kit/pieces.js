// What buildings are put together from: pieces.py again, for a device. All in the frame of a wall: x along it, y up, z out.
import { Mesh, Now, dice, ears, lin, mat, move, mul, shared, span, sub, cross } from "./mesh.js";

export const DARK = lin("#23282a"), INK = lin("#141617"), GREEN = lin("#1d2b27"), ONE = [1, 1, 1];
const mm = (v) => Math.round(v * 1000) / 1000;

// glass, and what's behind it: a blind that somebody pulled down this far, or the dark of a room. Old glass leans a little, each piece its own way
export function pane(g, x0, y0, x1, y1, z, r, blind = .5, tone = null) {
  const a = r.bell(0, .004), b = r.bell(0, .004), l = Math.hypot(a, b, 1), room = mul(tone || lin("#1b1d1e"), r.from(.5, 1.3)), cloth = mul(lin("#9c988c"), r.from(.55, 1)), cut = y1 - (y1 - y0) * Math.min(Math.max(blind, 0), 1), u = r() * 2, v = r() * 2;
  for (const [lo, hi, c, m] of [[y0, cut, room, "glass"], [cut, y1, cloth, "blind"]]) if (hi - lo > .01) g.quad([x0, lo, z], [x1, lo, z], [x1, hi, z], [x0, hi, z], m, c, { n: [a / l, b / l, 1 / l], uv: [[x0 + u, lo + v], [x1 + u, lo + v], [x1 + u, hi + v], [x0 + u, hi + v]] });
}
const HOW = [0, 0, .25, .5, .5, .6, .85, 1];

// a window that slides: two frames, the lower one behind the upper. down: how far its blind is pulled, or else that's chance
const sash_ = shared("sash", (w, h, seed, col, b, split, blinds, down) => {
  const r = dice("sash", w, h, seed), g = new Mesh(), how = down ?? (blinds ? r.of(HOW) : 0), m = h * split;
  if (Now.detail === 0) {
    g.quad([0, 0, -.02], [w, 0, -.02], [w, h, -.02], [0, h, -.02], "paint", col);
    for (const [a, c, q] of split ? [[(split + .02) * h, h - b, how * 2], [b, (split - .02) * h, how * 2 - 1]] : [[b, h - b, how]]) pane(g, b, a, w - b, c, -.005, r, q); return g;
  }
  const o = { bevel: .006, skip: "k" }, i = { bevel: .006, skip: "klr" };
  for (const [x0, x1] of [[0, b], [w - b, w]]) g.box(x0, 0, -.05, x1, h, .03, "paint", col, o);
  g.box(b, 0, -.05, w - b, b * 1.25, .035, "paint", col, i); g.box(b, h - b, -.05, w - b, h, .03, "paint", col, i); if (split) g.box(b, m - .025, -.045, w - b, m + .03, .018, "paint", col, { bevel: .005, skip: "klr" });
  if (split) { pane(g, b, m, w - b, h - b, -.012, r, how * 2); pane(g, b, b, w - b, m, -.034, r, how * 2 - 1); } else pane(g, b, b, w - b, h - b, -.02, r, how);
  return g;
});
export const sash = (w, h, seed, col = GREEN, { bar = .055, split = .5, blinds = true, down = null } = {}) => sash_(mm(w), mm(h), seed, col, bar, split, blinds, down);

// panes in a grid. rows: heights of the rows from below, as parts of the whole
const grid_ = shared("grid", (w, h, nx, ny, seed, col, bar, thick, blinds, tone, rows) => {
  const r = dice("grid", w, h, seed), g = new Mesh(), xs = span(0, w, nx + 1), ys = rows ? [0] : span(0, h, ny + 1); if (rows) for (const q of rows) ys.push(ys.at(-1) + q * h);
  const J = ys.length - 1, how = () => (r() < blinds ? r.of([0, .3, .6, 1]) : 0);
  if (Now.detail === 0) { g.quad([0, 0, 0], [w, 0, 0], [w, h, 0], [0, h, 0], "paint", col); for (let i = 0; i < nx; i++) { const d = how(); for (let j = 0; j < J; j++) pane(g, xs[i] + bar / 2, ys[j] + bar / 2, xs[i + 1] - bar / 2, ys[j + 1] - bar / 2, .012, r, J === 1 ? d : 0, tone); } return g; }
  xs.forEach((x, i) => { const a = i === 0 ? 0 : i < nx ? x - bar / 2 : w - bar; g.box(a, 0, -.04, a + bar, h, thick, "paint", col, { bevel: .006, skip: "k" }); });
  ys.forEach((y, i) => { const a = i === 0 ? 0 : i < ny ? y - bar / 2 : h - bar; g.box(0, a, -.04, w, a + bar, thick - .008, "paint", col, { bevel: .006, skip: "klr" }); });
  for (let i = 0; i < nx; i++) { const d = how(); for (let j = 0; j < J; j++) pane(g, xs[i], ys[j], xs[i + 1], ys[j + 1], 0, r, J === 1 ? d : 0, tone); }
  return g;
});
export const gridWindow = (w, h, nx, ny, seed, col = INK, { bar = .05, thick = .05, blinds = 0, tone = null, rows = null } = {}) => grid_(mm(w), mm(h), nx, ny, seed, col, bar, thick, blinds, tone, rows);

// a profile along a wall; with ret it goes back into the wall at the ends
export const moulding = (g, prof, x0, x1, m = "stone", col = ONE, { ret = true, cut = 2.5 } = {}) => g.sweep(prof, ret ? [[x0, 0, -.02], [x0, 0, 0], [x1, 0, 0], [x1, 0, -.02]] : [[x0, 0, 0], [x1, 0, 0]], m, col, { caps: !ret, cut });
// a plain course that sheds water
export const ledge = (y, h, d) => [[0, y], [d * .75, y + h * .12], [d * .8, y + h * .3], [d, y + h * .38], [d, y + h * .8], [d * .85, y + h * .88], [0, y + h]];

// a bracket with a curl
export const console_ = shared("console", (w, h, d, m = "stone") => {
  const g = new Mesh(); if (Now.detail === 0) return g.box(-w / 2, h * .35, 0, w / 2, h, d * .8, m, ONE, { skip: "k" });
  const prof = [[0, 0], ...span(0, 1, Now.detail === 2 ? 9 : 4).map((q) => [d * (.22 + .78 * q ** 1.6 + .08 * Math.sin(q * 9)), h * (.04 + .8 * q)]), [d, h * .86], [d, h], [0, h]], f = ears(prof);
  for (const [s, x] of [[1, w / 2], [-1, -w / 2]]) { const P = prof.map(([z, y]) => [x, y, z]), n = cross(sub(P[f[0][1]], P[f[0][0]]), sub(P[f[0][2]], P[f[0][0]]))[0]; g.add(P, [s, 0, 0], prof.map(([z, y]) => [y, z]), n * s > 0 ? f : f.map((t) => [t[2], t[1], t[0]]), m); }
  for (let i = 0; i < prof.length - 1; i++) { const [z0, y0] = prof[i], [z1, y1] = prof[i + 1]; if (z0 || z1) g.quad([-w / 2, y0, z0], [w / 2, y0, z0], [w / 2, y1, z1], [-w / 2, y1, z1], m); }
  return g;
});

// a sunk panel with a rough middle
export const panel = shared("panel", (w, h, seed, m = "stone") => {
  const g = new Mesh(), b = .035; if (Now.detail < 2) return g.box(0, 0, 0, w, h, .035, m, ONE, { skip: "k" });
  const o = { bevel: .01, skip: "k" }, i = { bevel: .01, skip: "ktb" }; g.box(0, 0, 0, w, b, .035, m, ONE, o); g.box(0, h - b, 0, w, h, .035, m, ONE, o); g.box(0, b, 0, b, h - b, .035, m, ONE, i); g.box(w - b, b, 0, w, h - b, .035, m, ONE, i);
  const r = dice("panel", w, h, seed), X = span(b * 1.4, w - b * 1.4, Math.max(3, Math.floor(w / .07))), Y = span(b * 1.4, h - b * 1.4, Math.max(3, Math.floor(h / .05)));
  return g.grid(Y.map((y, j) => X.map((x, k) => [x, y, j && k && j < Y.length - 1 && k < X.length - 1 ? r.from(.01, .055) : 0])), m);
});

// rough blocks, really pushed out. How high the stone is where comes from its picture: rock({ side, metres, relief, high }), a square of bytes. Without it the wall is flat
let ROCK = null; export const rock = (r) => { ROCK = r; };
export function roughWall(g, x0, y0, x1, y1, holes, tint = () => ONE, { z = 0, depth = .3, swell = 1, step } = {}) {
  step ||= Now.most ? .03 : [50, .27, .105][Now.detail];
  const cut = (s) => { s = [...s].sort((a, b) => a - b); const o = [s[0]]; for (let i = 1; i < s.length; i++) { const a = s[i - 1], b = s[i]; if (b - a < 1e-6) continue; const k = Math.max(1, Math.round((b - a) / step)); for (let j = 1; j <= k; j++) o.push(a + (b - a) * j / k); } return o; }, X = cut([x0, x1, ...holes.flatMap((h) => [h[0], h[2]])]), Y = cut([y0, y1, ...holes.flatMap((h) => [h[1], h[3]])]), w = X.length, o = g.n, m = mat("rock"), R = ROCK, at = (v) => ((Math.floor(v / R.metres * R.side) % R.side) + R.side) % R.side;
  for (const y of Y) for (const x of X) { let e = Math.min(x - x0, x1 - x, y1 - y, y - y0 + 1); for (const h of holes) e = Math.min(e, Math.max(h[0] - x, x - h[2], h[1] - y, y - h[3], 0)); g.corner([x, y, z + (R ? R.high[at(y) * R.side + at(x)] / 255 * R.relief * swell * Math.min(Math.max(e / .03, 0), 1) : 0)], [0, 0, 1], x, y, tint(x, y), 0); }
  for (let j = 0; j < Y.length - 1; j++) for (let i = 0; i < w - 1; i++) { const cx = (X[i] + X[i + 1]) / 2, cy = (Y[j] + Y[j + 1]) / 2; if (holes.some((h) => cx > h[0] && cx < h[2] && cy > h[1] && cy < h[3])) continue; const a = o + j * w + i; g.tri(a, a + 1, a + w + 1, m); g.tri(a, a + w + 1, a + w, m); }
  for (const [a, b, c, e, d = depth] of holes) { const q = z - d, t = tint(a, b); g.quad([a, b, z], [a, b, q], [a, e, q], [a, e, z], "stone", t); g.quad([c, b, q], [c, b, z], [c, e, z], [c, e, q], "stone", t); g.quad([a, e, q], [c, e, q], [c, e, z], [a, e, z], "stone", t); g.quad([a, b, z], [c, b, z], [c, b, q], [a, b, q], "stone", t); }
  return g;
}

// a balcony's railing: posts, a rail, thin bars
export function rail(g, x0, x1, y, h = 1, z = 0, col = INK) {
  if (Now.detail === 0) return g.box(x0, y + h - .05, z - .02, x1, y + h, z + .02, "paint", col, { skip: "lr" });
  g.box(x0, y + h - .05, z - .025, x1, y + h, z + .025, "paint", col); g.box(x0, y + .08, z - .015, x1, y + .11, z + .015, "paint", col);
  for (let x = x0, gap = Now.detail === 2 ? .115 : .23; x < x1; x += gap) g.box(x, y + .1, z - .007, x + .014, y + h - .05, z + .007, "paint", col, { skip: "tb" }); return g;
}
export const wallLamp = shared("wall lamp", () => new Mesh().ball([0, 0, .12], .13, "paint", 12, lin("#3b3f3c"), { squash: [1, .75, .8] }).box(-.04, -.04, 0, .04, .04, .06, "paint", DARK));

// ---- words as shapes, sharp from any distance. letters({ unit, of: { a: { wide, t: [x, y, ...], r: [[x, y, ...], ...] } } }): triangles and rims, cut beforehand (tools/letters.py)
let FONT = null; export const letters = (f) => { FONT = f; };
export function text(words, high, m = "paint", col = ONE, deep = 0) {
  const g = new Mesh(); if (!FONT) return g; const k = high / FONT.unit; let x = 0; const set = [];
  for (const c of words) { if (c === " ") { x += .32 / k * high; continue; } const l = FONT.of[c]; if (!l) continue; set.push([l, x]); x += l.wide; }
  for (const [l, at] of set) { const X = (v) => (v + at - x / 2) * k; for (let i = 0; i < l.t.length; i += 6) { const p = [0, 2, 4].map((j) => [X(l.t[i + j]), l.t[i + j + 1] * k]); g.add(p.map((q) => [...q, deep]), [0, 0, 1], p, [[0, 1, 2]], m, col); }
    if (deep && Now.detail === 2) for (const r of l.r) for (let i = 0; i < r.length - 2; i += 2) { const a = [X(r[i]), r[i + 1] * k], b = [X(r[i + 2]), r[i + 3] * k]; g.quad([...a, 0], [...b, 0], [...b, deep], [...a, deep], m, col); } }
  return g;
}
