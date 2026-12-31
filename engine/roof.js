// A pitched roof's sums, for every hand: which side of its outline slopes and which is a gable's wall, where the ridge is, and how far the eaves reach. Nothing here is drawn.
import { Math } from "./kit/same.js";
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, shut = (P) => (P[0][0] === P.at(-1)[0] && P[0][1] === P.at(-1)[1] ? P.slice(0, -1) : P);
// ---- roofs. Each side of the outline either slopes up to the ridge or, at the end of a gable, is a wall up to it
export function planes(r, outline) {
  const O = shut(r.outline || outline), n = O.length, rise = r.ridge - r.eave;
  if (r.is === "shed") {                                      // `along` is the high edge
    const [a, b] = r.along, u = unit([b[0] - a[0], b[1] - a[1]]), v = [-u[1], u[0]], far = O.map((p) => Math.abs((p[0] - a[0]) * v[0] + (p[1] - a[1]) * v[1])), most = Math.max(...far) || 1; return { O, shed: far.map((d) => 1 - d / most), most, rise };
  }
  const [a, b] = r.along || (() => { const c = [0, 1].map((k) => O.reduce((s, p) => s + p[k], 0) / n); return [c, c]; })(), L2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, end = O.map((p) => (L2 && ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / L2 > .5 ? 1 : 0)), R = [a, b];
  const sides = O.map((p, i) => { const q = O[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, m = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l], e = end[i], f = end[(i + 1) % n], run = Math.max(...[e, f].map((k) => -((R[k][0] - p[0]) * m[0] + (R[k][1] - p[1]) * m[1]))); return { p, q, l, m, e, f, run, wall: r.is === "gable" && e === f && run < .6 }; });
  return { O, R, sides, rise };
}
// a corner moved out by so much from the side before it (a) and the one after (b)
export const move = (p, a, da, b, db) => { const k = a[0] * b[1] - a[1] * b[0]; if (Math.abs(k) < .2) return [p[0] + a[0] * da, p[1] + a[1] * da]; return [p[0] + (da * b[1] - db * a[1]) / k, p[1] + (db * a[0] - da * b[0]) / k]; };


// Where the eaves and the ends of the ridge are, `out` beyond the walls: { E: a corner for each of the outline's, top: the two ends of the ridge }, each [x, y, z]
// the boards under the roof of an arched porch, between two posts: along the bottom of the arch, from one to the other. High at the middle, and down at the posts by `drop`
export const arch = (x0, x1, top, drop, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n * 2 - 1; return [x0 + (x1 - x0) * i / n, top - drop * (1 - Math.sqrt(Math.max(0, 1 - t * t)))]; });
export function overhang(r, { O, R, sides, rise }, out) {
  const n = O.length, rake = r.is === "gable" ? Math.max(out * .7, .15) : 0, slope = (q) => rise / Math.max(q.run, .3);
  const E = O.map((p, i) => { const a = sides[(i + n - 1) % n], b = sides[i], w = move(p, a.m, a.wall ? rake : out, b.m, b.wall ? rake : out), drops = [a, b].filter((q) => !q.wall).map((q) => slope(q) * out); return [w[0], r.eave - (drops.length ? drops.reduce((x, y) => x + y) / drops.length : 0) + .04, w[1]]; });
  return { E, top: R.map((q, k) => { const w = sides.find((v) => v.wall && v.e === k); return [q[0] + (w ? w.m[0] * rake : 0), r.ridge + .04, q[1] + (w ? w.m[1] * rake : 0)]; }) };
}

// The top of an opening, over its square part: how to go along it from right to left (t from 0 to 1), as many metres from its middle line as q says, and which way it faces there. A pointed one is two arcs that meet;
// rise: how high its point is, as a part of how wide it is
export const topOf = (r, rise) => { const h = 2 * r * rise, c = (h * h - r * r) / (2 * r); return (t, q) => { const R = c + q, most = Math.atan2(Math.sqrt(Math.max(R * R - c * c, 0)), c), right = t <= .5, a = most * (right ? 2 * t : 2 - 2 * t), m = right ? 1 : -1; return { at: [m * (Math.cos(a) * R - c), Math.sin(a) * R], faces: [m * Math.cos(a), Math.sin(a)] }; }; };
