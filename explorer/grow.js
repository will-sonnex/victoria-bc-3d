// Trees, bushes, lamps, benches: what there are many of, grown on the device from a few numbers each. plants.py and things.py again. A tree grows branch by branch from its number; its leaves are
// real, two triangles each, nowhere see-through. Further off the same tree has fewer and bigger ones that cover as much, and past that a picture of it, taken by the device itself (cards.js).
import { Mesh, Now, dice, lin, mat, move, mul, turn, unit, cross } from "../engine/kit/mesh.js";
import { ONE } from "../engine/kit/pieces.js";
import { boat } from "./boats.js";
import { Shape } from "../engine/hands/toon.js"; import { Scene } from "../engine/hands/toon_street.js"; import { THINGS as LENDER } from "../engine/hands/toon_things.js"; import { BOATS as AFLOAT } from "../engine/hands/toon_boats.js";

// height, half its width, where the crown begins, how long a leaf is, how many it has, colours
export const TREES = { round: [9, 3.4, .28, .085, 26000, ["#5f7d34", "#6d8b3d", "#527030", "#7a9443"]], fir: [18, 3.4, .08, .10, 34000, ["#2f4a2c", "#395632", "#284024"]], broad: [14, 6.0, .22, .11, 44000, ["#4f6b2e", "#5d7a36", "#466129", "#6c8640"]], narrow: [8, 1.9, .2, .08, 14000, ["#66823a", "#557232", "#769147"]], pine: [15, 4.2, .35, .11, 30000, ["#3c5a34", "#48683c", "#33502e"]], plum: [5.5, 2.3, .3, .07, 15000, ["#5b2c33", "#6d3539", "#4a2329", "#7a4543"]] };
const V = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], ball = (r) => unit([r.bell(), r.bell(), r.bell()]);

// n leaves; put(i) says where, which way it looks, how big, how bright: each folded a little along the middle
// `plain`: further off a leaf is one triangle, and there are twice as many of 7/10 the size: they cover as much, cost as much and look finer
function leaves(g, n, put, r, cols, long = 1.7, plain = false) {
  if (plain) n *= 2;
  const m = mat("leaf"), C = cols.map(lin);
  for (let i = 0; i < n; i++) {
    const [at, face, s_, shade] = put(i), s = plain ? s_ * .707 : s_, f = unit([face[0] + r.bell(0, .45), face[1] + r.bell(0, .45), face[2] + r.bell(0, .45)]), a = unit(cross(f, ball(r))), b = cross(f, a), c = mul(r.of(C), r.from(.75, 1.25) * shade), u = r(), v = r(), h = s * .5, l = s * long / 2, d = s * .1, n1 = unit(V(f, b, -.5)), n2 = unit(V(f, b, .5));
    if (plain) { const o = g.corner([at[0] - a[0] * l - b[0] * h, at[1] - a[1] * l - b[1] * h, at[2] - a[2] * l - b[2] * h], n1, u, v, c, 0); g.corner([at[0] - a[0] * l + b[0] * h, at[1] - a[1] * l + b[1] * h, at[2] - a[2] * l + b[2] * h], n2, u + .05, v, c, 0); g.corner(V(at, a, l), f, u, v + .1, c, 0); g.tri(o, o + 2, o + 1, m); continue; }
    const o = g.corner(V(at, a, -l), f, u, v, c, 0); g.corner([at[0] - b[0] * h + f[0] * d, at[1] - b[1] * h + f[1] * d, at[2] - b[2] * h + f[2] * d], n1, u + .05, v + .05, c, 0); g.corner(V(at, a, l), f, u + .1, v, c, 0); g.corner([at[0] + b[0] * h + f[0] * d, at[1] + b[1] * h + f[1] * d, at[2] + b[2] * h + f[2] * d], n2, u + .05, v - .05, c, 0);
    g.tri(o, o + 1, o + 2, m); g.tri(o, o + 2, o + 3, m);
  }
}
function limb(g, a, b, r0, r1, r, n, bend = .12) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d), k = L > .8 ? 5 : 3, s = [r.bell(0, bend * L), r.bell(0, bend * L), r.bell(0, bend * L)], W = [], R = [];
  for (let i = 0; i < k; i++) { const t = i / (k - 1), q = Math.sin(Math.PI * t) * .5; W.push([a[0] + d[0] * t + s[0] * q, a[1] + d[1] * t + s[1] * q, a[2] + d[2] * t + s[2] * q]); R.push(r0 + (r1 - r0) * t); } const n0 = g.n; g.tube(W, R, "bark", n, ONE, { caps: false }); if (g.girth) { const m = (g.n - n0) / k; for (let i = 0; i < g.n - n0; i++) g.girth[n0 + i] = R[Math.floor(i / m)]; }
}
// How much of the sky each corner sees through the crown. The leaves are counted in a grid of 20 x 20 x 20 boxes, and from each box we look 16 ways, up and to the sides, through how many there are on the way
const WAYS = Array.from({ length: 16 }, (_, k) => { const y = .05 + .95 * (k + .5) / 16, r = Math.sqrt(1 - y * y), a = k * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
function sky(g, c, half) {
  const N = 20, D = new Float32Array(N ** 3), S = new Float32Array(N ** 3), at = (v, k) => Math.min(Math.max(Math.floor((v - c[k]) / (half[k] * 1.12) * N / 2 + N / 2), 0), N - 1), leaf = mat("leaf"), size = half.map((h) => h * 2.24 / N), p = (i, k) => g.v[g.t[i] * 12 + k];
  // half of a leaf's face stands in the way of a look from anywhere
  for (let t = 0; t < g.k; t++) { if (g.m[t] !== leaf) continue; const o = t * 3, a = [0, 1, 2].map((k) => p(o + 1, k) - p(o, k)), b = [0, 1, 2].map((k) => p(o + 2, k) - p(o, k)), n = cross(a, b); D[(at(p(o, 1), 1) * N + at(p(o, 2), 2)) * N + at(p(o, 0), 0)] += Math.hypot(...n) * .25; }
  const box = size[0] * size[1] * size[2], step = Math.min(...size); for (let i = 0; i < D.length; i++) D[i] *= step / box;
  for (let y = 0; y < N; y++) for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { let s = 0, w = 0; for (const d of WAYS) { let q = 0, X = x + .5, Y = y + .5, Z = z + .5; const e = [d[0] * step / size[0], d[1] * step / size[1], d[2] * step / size[2]]; X += e[0]; Y += e[1]; Z += e[2]; while (X > 0 && X < N && Y < N && Z > 0 && Z < N && q < 6) { q += D[((Y | 0) * N + (Z | 0)) * N + (X | 0)]; X += e[0]; Y += e[1]; Z += e[2]; } const k = .4 + d[1]; s += Math.exp(-q) * k; w += k; } S[(y * N + z) * N + x] = s / w; }
  const out = new Uint8Array(g.n); for (let i = 0; i < g.n; i++) { const v = g.v, j = i * 12; out[i] = 255 * Math.min(.06 + .94 * S[(at(v[j + 1], 1) * N + at(v[j + 2], 2)) * N + at(v[j], 0)], 1); } return out;
}
// how many leaves of all there are at each detail: 3 is for close by, 0 the last before the picture
const MANY = [.03, .12, .55, 1];
// a tree's leaves and bark are grey here: each tree brings its own two colours (city.js)
const GREY = ["#bcbcbc", "#c4c4be", "#b2b4b0", "#cac8c0"];
// old: thick, and forks low into a few heavy limbs that lean out and up. big: it will stand a good deal bigger than it's made here, so it has more leaves and not bigger ones
export function tree(kind, seed, detail, { old = false, big = false } = {}) {
  const [H, R, low, leaf, some] = TREES[kind], total = big && detail > 1 ? some * 1.6 : some, grown = big && detail > 1 ? 1.265 : 1, cols = GREY, r = dice("tree", kind, seed), g = Object.assign(new Mesh(), { girth: [] }), tips = [], c = [0, H * (low + 1) / 2, 0], half = [R, H * (1 - low) / 2, R], fine = detail >= 2, was = Now.detail; Now.detail = fine ? 2 : 1;
  if (kind === "fir") {
    limb(g, [0, 0, 0], [0, H, 0], .24, .02, r, fine ? 10 : 5, .01);
    for (let y = H * low; y < H * .99;) { const q = 1 - (y / H - low) / (1 - low); for (let j = 0; j < 6; j++) { const a = Math.PI / 3 * j + r() * .7, l = R * q ** .8 * r.from(.8, 1.1) + .15, d = [Math.cos(a), -.18 + .25 * (1 - q), Math.sin(a)], b = [0, y, 0], m = Math.max(2, Math.floor(l / .16)), s = dice(kind, seed, y, j); if (fine) limb(g, b, V(b, d, l * .9), .035 * q + .008, .005, s, 5, .06); for (let k = 0; k < m; k++) { const f = (k + .6) / m; for (const e of [-1, 1]) { const w = e * l * .28 * (1 - f * .7) * s.from(.2, 1); tips.push([b[0] + d[0] * l * f - d[2] * w, y + d[1] * l * f - .08 * f * l, d[2] * l * f + d[0] * w, .22]); } } } y += .42 * (.55 + .6 * q); }
  } else {
    const grow = (p, d, L, rad, depth, name) => {
      // each branch throws its own dice, so that it grows the same however finely it's drawn
      const s = dice(kind, seed, name); let q = V(p, d, L); const e = [0, 1, 2].map((i) => (q[i] - c[i]) / half[i]), o = Math.hypot(...e); if (o > 1) { const k = s.from(.9, 1) / o; q = [0, 1, 2].map((i) => c[i] + e[i] * half[i] * k); }
      if (fine || depth < 3) limb(g, p, q, rad, rad * .62, dice(name, seed), fine ? Math.max(4, 11 - depth * 2) : 4); const mid = [0, 1, 2].map((i) => (p[i] + q[i]) / 2);
      if (depth >= 5 || L < .32) { tips.push([...q, .36], [...mid, .32]); return; } if (depth >= 3) tips.push([...q, .36], [...mid, .3]);
      for (let k = 0; k < (depth < 4 ? 3 : 2); k++) { let w = [s.bell(), s.bell(), s.bell()]; const t = w[0] * d[0] + w[1] * d[1] + w[2] * d[2]; w = unit(V(w, d, -t)); const u = s.from(.55, .9), v = s.from(.55, .95); grow(q, unit([0, 1, 2].map((i) => d[i] * u + w[i] * v + (q[i] - c[i]) / half[i] * .25 + (i === 1 ? .12 : 0))), L * s.from(.68, .88), rad * .58, depth + 1, name + k); }
    };
    const t = H * (old ? .17 : low), base = (old ? .036 : .028) * H; g.lathe([[base * 1.5, -.3], [base * 1.35, 0], [base * 1.05, .25], [base, .8]], "bark", fine ? 14 : 6); for (let i = 0; i < g.n; i++) g.girth[i] = Math.hypot(g.v[i * 12], g.v[i * 12 + 2]); const top = [r.bell(0, (old ? .12 : .06) * t), t, r.bell(0, (old ? .12 : .06) * t)], n = old ? 0 : kind === "broad" ? 5 : 4; limb(g, [0, .7, 0], top, base, base * .85, r, fine ? 14 : 6, .05);
    for (let k = 0; k < n; k++) { const a = 2 * Math.PI * (k + r.from(-.2, .2)) / n, u = kind === "narrow" ? 1.8 : r.from(.55, 1.1); grow(top, unit([Math.cos(a), u, Math.sin(a)]), H * (1 - low) * .27, base * .6, 1, `${k}`); } if (!old) grow(top, [0, 1, 0], H * (1 - low) * .3, base * .7, 1, "up");
    if (old) { const m = r() < .5 ? 3 : 2, s0 = r.from(0, 6.28); for (let k = 0; k < m; k++) { const a = s0 + 2 * Math.PI * (k + r.from(-.15, .15)) / m; let p = top, d = unit([Math.cos(a) * .6, 1, Math.sin(a) * .6]), w = base * (m === 2 ? .72 : .62);
      // bent, as they grew towards the light
      for (let j = 0; j < 2; j++) { const q = V(p, d, H * r.from(.13, .19)); limb(g, p, q, w, w * .78, r, fine ? 12 : 5, .16); w *= .76; p = q; d = unit([d[0] + r.bell(0, .22), d[1] + r.bell(0, .22) + .1, d[2] + r.bell(0, .22)]); if (j === 0) grow(p, unit([Math.cos(a + r.from(-1, 1)), .45, Math.sin(a + r.from(-1, 1))]), H * .15, w * .6, 2, `${k}low`); }
      for (let u = 0; u < 3; u++) grow(p, unit([d[0] + r.bell(0, .5), d[1] + r.bell(0, .5), d[2] + r.bell(0, .5)]), H * (1 - low) * .22, w * .7, u ? 1 : 2, `${k}${u}`); } }
  }
  const many = MANY[detail], n = Math.round(total * many), s = (detail < 3 ? 1 : .75) / grown * leaf / Math.sqrt(many * some / { round: 26000, fir: 34000, broad: 52000, narrow: 14000, pine: 30000, plum: 15000 }[kind]), wide = kind === "fir" ? 1 : H / 11 + .25, q = dice("leaves", kind, seed);
  leaves(g, n, () => { for (;;) { const t = q.of(tips), v = ball(q), w = t[3] * q() ** .4 * wide, P = [t[0] + v[0] * w, t[1] + v[1] * w, t[2] + v[2] * w], o = P.map((x, i) => (x - c[i]) / half[i]), d = Math.hypot(...o); if (q() > Math.min(.25 + d, 1)) continue; return [P, [0, 1, 2].map((i) => o[i] / Math.max(d, .01) * .75 + v[i] * .35 + (i === 1 ? .45 : 0)), s * q.from(.7, 1.3), Math.min(Math.max(.72 + .3 * d, .7), 1.05)]; } }, q, cols, detail < 3 ? 1.35 : 1.6, detail < 3);
  g.open = sky(g, c, half); Now.detail = was; return g;
}

const GREEN = ["#4c6731", "#5a763a", "#6a8544", "#3f5829"], DEEP = lin("#1c2712"), INNER = lin("#2f431d");
export function bush(seed, detail) {
  const r = dice("bush", seed), g = new Mesh(), k = [.05, .16, .5, 1][detail], big = Math.min(1 / Math.sqrt(k), 4);
  for (let i = 0; i < 6; i++) { const x = r.from(-.5, .5), y = r.from(.3, .7), z = r.from(-.5, .5), q = r.from(.4, .7), s = dice("bush", seed, i); leaves(g, Math.round(1400 * q * k), () => { const v = ball(s), e = q * s.from(.8, 1.05); return [[x + v[0] * e, y + v[1] * e, z + v[2] * e], [v[0], v[1] + .4, v[2]], .075 * big, 1]; }, s, GREEN, 1.6); g.ball([x, y, z], q * .72, "leaf", 8, DEEP); } return g;
}
// clipped, but not lately. A metre and a half of it
export function hedge(seed, detail) {
  const L = 1.5, h = 1.25, w = .8, r = dice("hedge", seed), g = new Mesh(), k = [.05, .17, .5, 1][detail], big = Math.min(1 / Math.sqrt(k), 4), A = [2 * L * h, L * w], n = Math.round((A[0] + A[1]) * 520 * k);
  leaves(g, n, () => { const x = r.from(-L / 2, L / 2); let P, f; if (r() * (A[0] + A[1]) < A[0]) { const s = r() < .5 ? -1 : 1; P = [x, r() * h, s * w / 2]; f = [0, 0, s]; } else { P = [x, h, r.from(-w / 2, w / 2)]; f = [0, 1, 0]; } const e = .09 * Math.sin(P[0] * 2.1 + seed) + .06 * Math.sin(P[0] * 5.3 + P[1] * 4) + r.bell(0, .05); return [V(P, f, e), [f[0], f[1] + .4, f[2]], .075 * big * r.from(.7, 1.3), 1]; }, r, GREEN, 1.6);
  for (const s of [-1, 1]) leaves(g, Math.round(n * .13), () => { const e = .05 * Math.sin(s + seed) + r.bell(0, .05); return [[s * (L / 2 + e), r() * h, r.from(-w / 2, w / 2)], [s, .4, 0], .075 * big * r.from(.7, 1.3), 1]; }, r, GREEN, 1.6);
  return g.box(-L / 2 + .2, 0, -w / 2 + .2, L / 2 - .2, h - .24, w / 2 - .2, "leaf", DEEP, { skip: "b" });
}

const BLACK = lin("#1b1e1f"), GALV = lin("#a9adab"), IRON = lin("#23282b"), MILK = lin("#e6e2d8"), FLOWERS = ["#c2324f", "#d6577f", "#e8e0dc", "#7c3f9a", "#e2b33c", "#d9502e", "#b13a78"].map(lin);
function basket(seed) {
  const k = [.06, .34, 1][Now.detail], big = Math.min(1 / Math.sqrt(k), 5), g = new Mesh(), r = dice("basket", seed), first = Math.floor(r() * 3), p = dice("which", seed), q = mat("leaf"); g.lathe([[.05, -.3], [.2, -.24], [.27, -.08], [.27, 0]], "earth", 12); g.ball([0, 0, 0], .3, "leaf", 8, DEEP);
  leaves(g, Math.round(900 * k), () => { const v = ball(r), e = (v[1] > 0 ? .36 : .4 + .18 * r() * (1 - Math.abs(v[1]))) * r.from(.8, 1.04); return [[v[0] * e, v[1] * e, v[2] * e], [v[0] * .8, v[1] * .8 + .35, v[2] * .8], .05 * big * r.from(.7, 1.3), 1]; }, r, ["#4d6b2f", "#5d7d38", "#3f5a2a"]);
  for (let i = 0, n = Math.round(330 * k); i < n; i++) { const v = ball(r); if (v[1] < -.75) v[1] *= -1; const e = .42 + .13 * r() * (1 - Math.abs(v[1])), at = v.map((x) => x * e), a = unit(cross(v, [.3, .2, 1])), b = cross(a, v), c = FLOWERS[(first + Math.floor(p() * 4)) % 7], s = r.from(.8, 1.5) * big; for (let j = 0; j < 5; j++) { const t = j * 1.2566, d = [0, 1, 2].map((m) => a[m] * Math.cos(t) + b[m] * Math.sin(t) + v[m] * .35), w = [0, 1, 2].map((m) => (b[m] * Math.cos(t) - a[m] * Math.sin(t)) * .017 * s), o = g.corner(at, v, 0, 0, c, 0); g.corner([0, 1, 2].map((m) => at[m] + d[m] * .034 * s + w[m]), v, .03, .02, c, 0); g.corner([0, 1, 2].map((m) => at[m] + d[m] * .034 * s - w[m]), v, .03, -.02, c, 0); g.tri(o, o + 1, o + 2, q); } }
  for (let a = 0; a < 3; a++) g.tube([[.26 * Math.cos(a * 2.1), 0, .26 * Math.sin(a * 2.1)], [0, .62, 0]], .004, "paint", 4, BLACK, { caps: false }); return g;
}
// five round globes on a black iron post, with flowers
function cluster(seed) {
  const g = new Mesh().box(-.24, 0, -.24, .24, .12, .24, "paint", BLACK, { bevel: .02 }); g.lathe([[.21, .12], [.2, .2], [.16, .28], [.15, .62], [.175, .66], [.175, .74], [.12, .82], [.085, .95], [.075, 1], [.09, 1.04], [.068, 1.1], [.055, 3.3], [.075, 3.34], [.075, 3.42], [.05, 3.46], [.05, 3.75], [.09, 3.8], [.09, 3.88], [.045, 3.95], [.045, 4.2], [.1, 4.24], [.1, 4.3]], "paint", 16, BLACK);
  if (Now.detail === 2) for (let k = 0; k < 8; k++) g.put(new Mesh().box(.14, .3, -.018, .175, .6, .018, "paint", BLACK, { bevel: .008 }), turn(k * 45)); g.ball([0, 4.47, 0], .19, "plaster", 20, MILK);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a); g.tube([[.04, 3.6], [.2, 3.52], [.33, 3.58], [.36, 3.72]].map(([d, h]) => [c * d, h, s * d]), .022, "paint", 8, BLACK); g.lathe([[.05, 3.7], [.09, 3.74], [.09, 3.78]], "paint", 12, BLACK, { at: [c * .36, 0, s * .36] }); g.ball([c * .36, 3.93, s * .36], .17, "plaster", 18, MILK); }
  for (const s of [-1, 1]) { g.tube([[0, 3.2, 0], [s * .3, 3.27, 0], [s * .72, 3.2, 0]], .016, "paint", 6, BLACK); g.put(basket(seed * 2 + (s > 0 ? 1 : 0)), move(s * .7, 2.56, 0)); } return g;
}
// a tall one over the road
const lamp = () => { const g = new Mesh().lathe([[.16, 0], [.15, .5], [.1, .6], [.08, 4], [.06, 8.4]], "paint", 12, IRON); return g.tube([[0, 8.2, 0], [.1, 8.7, 0], [.7, 9, 0], [1.9, 9.05, 0]], .035, "paint", 8, IRON).box(1.6, 8.97, -.14, 2.35, 9.09, .14, "paint", mul(IRON, .8), { bevel: .03 }); };
const bench = () => { const g = new Mesh(), w = lin("#8a6a48"), i = lin("#232b28"); for (const x of [-.8, .8]) { g.box(x - .03, 0, -.25, x + .03, .42, -.19, "paint", i); g.box(x - .03, 0, .17, x + .03, .42, .23, "paint", i); g.box(x - .03, .38, -.27, x + .03, .43, .25, "paint", i); g.box(x - .03, .4, -.29, x + .03, .86, -.24, "paint", i); } for (let k = 0; k < 4; k++) g.box(-.95, .43, -.2 + k * .115, .95, .465, -.105 + k * .115, "wood", ONE, { bevel: .006 }); for (let k = 0; k < 3; k++) g.box(-.95, .52 + k * .12, -.245, .95, .62 + k * .12, -.21, "wood", ONE, { bevel: .006 }); void w; return g; };
const bin = () => { const c = lin("#232b28"), g = new Mesh().lathe([[.24, .04], [.27, .1], [.27, .82], [.3, .86], [.3, .92], [.16, .98], [.14, .93]], "paint", 18, c); if (Now.detail) for (let k = 0; k < 16; k++) g.put(new Mesh().box(-.02, .12, .27, .02, .8, .285, "paint", c, { skip: "k" }), turn(k * 22.5)); return g; };
const hydrant = () => { const c = lin("#c23a2c"), g = new Mesh().lathe([[.16, 0], [.16, .06], [.11, .08], [.11, .5], [.14, .53], [.14, .57], [.11, .62], [.05, .7], [0, .72]], "paint", 14, c); for (const a of [0, 90, 180]) g.put(new Mesh().lathe([[.05, .08], [.05, .17], [.065, .17], [.065, .21], [0, .21]], "paint", 10, mul(c, .8)), [1, 0, 0, 0, 0, 0, 1, .42, 0, -1, 0, 0].map((v, i, M) => { const t = turn(a), r = i >> 2, k = i % 4; return t[r * 4] * M[k] + t[r * 4 + 1] * M[4 + k] + t[r * 4 + 2] * M[8 + k]; })); return g; };
const rack = () => { const g = new Mesh(); return g.tube([[-.35, 0, 0], [-.35, .6, 0], [-.28, .78, 0], [-.1, .85, 0], [.1, .85, 0], [.28, .78, 0], [.35, .6, 0], [.35, 0, 0]], .024, "paint", 8, GALV, { caps: false }); };
// a pole of rough wood, with a crossarm, and an arm with a lamp out over the road (z)
const OLD = [.95, 1.45, 2.1];          // wood that has stood in the rain for years has lost its red
const pile = () => new Mesh().lathe([[.19, -8], [.17, -.02], [.2, -.02], [.2, .03], [0, .22]], "bark", 12, [.36, .35, .34]);
const pole = () => { const w = lin("#8a6f55"), i = lin("#6b7f86"), W = 8.6, g = new Mesh().lathe([[.17, 0], [.165, 1], [.12, W + 1]], "bark", 12, [.95, .9, .85]); g.box(-1.1, W + .25, -.06, 1.1, W + .38, .06, "wood", OLD); for (const x of [-1, -.35, .35, 1]) g.box(x - .045, W + .38, -.045, x + .045, W + .55, .045, "paint", i); g.lathe([[.24, W - 1.4], [.26, W - 1.3], [.26, W - .55], [.1, W - .45]], "paint", 14, GALV, { at: [0, 0, .42] }); void w; return g.tube([[0, 6.6, .1], [0, 7.1, 1.2], [0, 7.15, 2.1]], .035, "paint", 6, GALV).box(-.12, 7.05, 1.9, .12, 7.18, 2.6, "paint", GALV, { bevel: .02 }); };
// a clump of garden flowers, low and in one or two colours
const bed = (seed, of) => { const g = new Mesh(), r = dice("bed", seed), k = [.2, .5, 1][Now.detail], big = Math.min(1 / Math.sqrt(k), 2.2), q = mat("leaf"), c = of ? [lin(of), lin(of).map((v) => v * .75)] : [FLOWERS[seed % 7], FLOWERS[(seed * 3 + 2) % 7]]; leaves(g, Math.round(260 * k), () => { const a = r() * 6.283, d = Math.sqrt(r()) * .42; return [[Math.cos(a) * d, r() * .24, Math.sin(a) * d], [Math.cos(a) * .6, .8, Math.sin(a) * .6], .05 * big * r.from(.7, 1.3), 1]; }, r, ["#4d6b2f", "#5d7d38", "#3f5a2a"]); for (let i = 0; i < 70 * k; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * .4, at = [Math.cos(a) * d, r.from(.2, .34), Math.sin(a) * d], col = mul(r.of(c), r.from(.8, 1.15)), s = r.from(.03, .045) * big; for (let j = 0; j < 5; j++) { const t = j * 1.2566 + a, e = [Math.cos(t), .25, Math.sin(t)], w = [-Math.sin(t) * .45, 0, Math.cos(t) * .45], n = [e[0] * .3, .95, e[2] * .3], o = g.corner(at, n, 0, 0, col, 0); g.corner([0, 1, 2].map((m) => at[m] + (e[m] + w[m]) * s), n, .03, .02, col, 0); g.corner([0, 1, 2].map((m) => at[m] + (e[m] - w[m]) * s), n, .03, -.02, col, 0); g.tri(o, o + 1, o + 2, q); } } return g; };
// short, round and heavy, wider at the top, where a rope would lie round it
const bollard = () => new Mesh().lathe([[.27, 0], [.27, .06], [.17, .12], [.15, .34], [.27, .42], [.27, .5], [.12, .6], [0, .62]], "paint", 16, BLACK, { paint: .7 });
// What nobody has made as in life yet is lent by the cartoon's hand, in colours as they are: better a plain slide than none. Its name there, and how high it is
export const LENT = { "lamp post": ["lamp_post", 4.1], statue: ["statue", 2.2], "picnic table": ["picnic_table", .9], chair: ["chair", 1], slide: ["slide", 2.4], swings: ["swings", 2.6], roundabout: ["roundabout", 1], "spring animal": ["spring_animal", 1], "climbing dome": ["climbing_dome", 1.8], "climbing bars": ["climbing_bars", 2.4], "basketball hoop": ["basketball_hoop", 3.6] };
const lent = (k, more = {}) => { const c = new Scene({ street: { heights: { "along z": [[0, 0], [-1, 0]] }, kerbs: { high: .12 }, colours: {} }, kinds: {}, words: {} }, { line: [], pieces: [], kerbs: [] }, { warm: 0, least: [.2, .06, .01][Now.detail] }); Object.assign(c, LENDER, AFLOAT); const s = new Shape(), g = new Mesh(), m = mat("paint"); c[k](s, { id: k, is: k.replaceAll("_", " "), arms: 1, flowers: 0, ...more }, 0); for (let i = 0; i < s.P.length; i += 3) g.corner(s.P.slice(i, i + 3), s.N.slice(i, i + 3), 0, 0, s.C.slice(i, i + 3), .98); /* new paint: with less it's worn, and its colour goes */ for (let i = 0; i < s.I.length; i += 3) g.tri(s.I[i], s.I[i + 1], s.I[i + 2], m); return g; };
const THINGS = { cluster, lamp, bench, bin, hydrant, rack, pole, pile, bollard, bed };
export const SHAPES = { ...Object.fromEntries(Object.keys(TREES).flatMap((k) => [0, 1].flatMap((s) => ["", " big", " old", " old big"].map((w) => [`${k} ${s}${w}`, 4])))), "shrub 0": 4, "shrub 1": 4, "hedge 0": 4, "hedge 1": 4, "cluster 0": 3, "cluster 1": 3, lamp: 3, pole: 3, pile: 3, bollard: 3, ...Object.fromEntries(Object.values(LENT).map(([k]) => [k, 3])), "bed 0": 3, "bed 1": 3, "bed 2": 3, bench: 3, bin: 3, hydrant: 3, rack: 3 };
// one of them, at a detail from 0 up. open: how much of the sky each corner sees by itself, 0 to 255
export function shape(name, detail) {
  const [k, s, ...how] = name.split(" "); if (TREES[k]) return tree(k, +s, detail, { old: how.includes("old"), big: how.includes("big") }); if (k === "shrub") return bush(+s, detail); if (k === "hedge") return hedge(+s, detail);
  const was = Now.detail; Now.detail = detail; const g = THINGS[k] ? THINGS[k](+s || 0, how[0]) : s === undefined ? lent(k) : k in AFLOAT ? lent(k, { of: s, ...(how[0] !== "-" ? { trim: how[0] } : {}), long: +how[1], wide: +how[2] }) : boat(k, s, how[0]); Now.detail = was; return g;
}
