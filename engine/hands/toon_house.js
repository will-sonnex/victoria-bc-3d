// What ordinary houses have, as the cartoon hand draws it: pitched roofs, bay windows, porches and balconies (docs/DESCRIBING.md, 2). Functions that take the hand (`Toon` in toon.js), a part and a wall, and add to its shape.
// They go by the same few rules as the rest: `round`, `depth`, `frames` and `least`. Like all of the cartoon they leave out nothing that could be counted, until it's too small to see.
import { Math } from "../kit/same.js";
import { arch, move, overhang, planes, topOf } from "../roof.js";
import { shade } from "./toon.js";
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, shut = (P) => (P[0][0] === P.at(-1)[0] && P[0][1] === P.at(-1)[1] ? P.slice(0, -1) : P);
// a face that looks where it's told to, whichever way round its corners come: what turns its back isn't drawn
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
function look(s, ps, ns, cs) {
  const many = Array.isArray(ns[0]), [a, b, c, d] = ps, u0 = b[0] - a[0], u1 = b[1] - a[1], u2 = b[2] - a[2], v0 = c[0] - a[0], v1 = c[1] - a[1], v2 = c[2] - a[2]; let m0 = 0, m1 = 0, m2 = 0, g0 = u1 * v2 - u2 * v1, g1 = u2 * v0 - u0 * v2, g2 = u0 * v1 - u1 * v0;
  if (many) for (const n of ns) { m0 += n[0]; m1 += n[1]; m2 += n[2]; } else [m0, m1, m2] = ns; if (d) { const w0 = d[0] - a[0], w1 = d[1] - a[1], w2 = d[2] - a[2]; g0 += v1 * w2 - v2 * w1; g1 += v2 * w0 - v0 * w2; g2 += v0 * w1 - v1 * w0; }
  if (g0 * m0 + g1 * m1 + g2 * m2 < 0) { ps = [...ps].reverse(); if (many) ns = [...ns].reverse(); if (Array.isArray(cs[0])) cs = [...cs].reverse(); } return s.face(ps, ns, cs);
}
const X = (v, L) => (typeof v === "string" ? L + (+v.slice(5).replaceAll(" ", "") || 0) : v);

export function pitchedRoofs(t, p) {
  const s = t.s, round = t.k.round;
  for (const r of p["pitched roofs"] || []) {
    const c = t.c[r.of], trim = t.c[r.edge.of], h = r.edge.high * Math.pow(t.k.frames, .5), g = planes(r, p.outline), out = r.out * (1 + (t.k.depth - 1) * .3), fine = t.see(.1), up = (m, k) => unit([m[0] * k, 1, m[1] * k]);
    // a board along an edge, from one spot to another, and what's under it as far as the wall
    const board = (a, b, m, wa, wb) => { if (!fine) return; const A = [a[0], a[1] - h, a[2]], B = [b[0], b[1] - h, b[2]], n0 = unit([m[0], -.5 * round, m[1]]), n1 = unit([m[0], .7 * round, m[1]]); look(s, [A, B, b, a], [n0, n0, n1, n1], trim); look(s, [wa, wb, B, A], [0, -1, 0], shade(trim, .86)); };
    if (g.shed) {
      const at = g.O.map((q, i) => [q[0], r.eave + g.rise * g.shed[i], q[1]]), n = g.O.length, side = g.O.map((q, i) => { const e = g.O[(i + 1) % n], l = Math.hypot(e[0] - q[0], e[1] - q[1]) || 1; return [-(e[1] - q[1]) / l, (e[0] - q[0]) / l]; }), slope = g.rise / g.most;
      const E = at.map((q, i) => { const a = side[(i + n - 1) % n], b = side[i], w = move(g.O[i], a, out * .7, b, out * .7), o = g.shed[i] < .5 ? 0 : 1; return [w[0], q[1] - (o ? 0 : slope * out * .7) + .04, w[1]]; }), low = g.shed.indexOf(Math.min(...g.shed)), m = side[low];
      look(s, E, up(m, slope), c); look(s, [...E].reverse().map((q) => [q[0], q[1] - .05, q[2]]), [0, -1, 0], shade(trim, .8)); E.forEach((q, i) => { const e = E[(i + 1) % n], m = side[i]; if (fine) look(s, [[q[0], q[1] - h, q[2]], [e[0], e[1] - h, e[2]], e, q], [m[0], 0, m[1]], trim); if (Math.abs(at[i][1] - at[(i + 1) % n][1]) > .05 || g.shed[i] > .5) { const a = at[i], b = at[(i + 1) % n]; look(s, [[a[0], r.eave, a[2]], [b[0], r.eave, b[2]], b, a], [m[0], 0, m[1]], t.c[r["gable of"] || p.wall]); } });
      continue;
    }
    const { O, R, sides } = g, n = O.length, { E, top } = overhang(r, g, out), slope = (q) => g.rise / Math.max(q.run, .3);
    sides.forEach((q, i) => { const j = (i + 1) % n, a = E[i], b = E[j], A = [q.p[0], a[1] - h, q.p[1]], B = [q.q[0], b[1] - h, q.q[1]];
      if (q.wall) {
        look(s, [[q.p[0], r.eave - .02, q.p[1]], [q.q[0], r.eave - .02, q.q[1]], [R[q.e][0], r.ridge, R[q.e][1]]], [q.m[0], 0, q.m[1]], t.c[r["gable of"] || p.wall]); gable(t, p, q, r, R[q.e]); const T = top[q.e], W = [R[q.e][0], r.ridge - h, R[q.e][1]];
        board(b, T, q.m, B, W); board(T, a, q.m, W, A);
      } else {
        const k = slope(q), m = up(q.m, k), hi = unit([m[0] * (1 - .35 * round), m[1], m[2] * (1 - .35 * round)]), lo = unit([m[0] * (1 + .25 * round), m[1], m[2] * (1 + .25 * round)]);
        look(s, q.e === q.f ? [a, b, top[q.e]] : [a, b, top[q.f], top[q.e]], q.e === q.f ? [lo, lo, hi] : [lo, lo, hi, hi], c); board(a, b, q.m, A, B);
      } });
    // a cap along the ridge
    if (t.see(.09) && Math.hypot(top[1][0] - top[0][0], top[1][2] - top[0][2]) > .3) s.pipe(top.map((q) => [q[0], q[1] + .01, q[2]]), .09, 5, shade(c, .93));
  }
}

function gable(t, p, q, r, tip) {
  const m = r["gable of"]; if (!m) return; const s = t.s, u = [(q.q[0] - q.p[0]) / q.l, (q.q[1] - q.p[1]) / q.l], h = r.ridge - r.eave, x = (tip[0] - q.p[0]) * u[0] + (tip[1] - q.p[1]) * u[1], at = ([a, y, z]) => [q.p[0] + u[0] * a + q.m[0] * z, y, q.p[1] + u[1] * a + q.m[1] * z];
  const H = p.walls.flatMap((w, i) => { const a = p.outline[i], v = (a[0] - q.p[0]) * u[0] + (a[1] - q.p[1]) * u[1], d = (a[0] - q.p[0]) * q.m[0] + (a[1] - q.p[1]) * q.m[1]; return Math.abs(d) > .1 ? [] : (w.openings || []).map((o) => (o.radius ? { from: o.middle.map((v) => v - o.radius), to: o.middle.map((v) => v + o.radius) } : o)).filter((o) => o.to[1] > r.eave).map((o) => [v + o.from[0] - .04, o.from[1] - .04, v + o.to[0] + .04, o.to[1] + .04]); });
  rows(t, m, t.c[m], r.eave, r.ridge - .15, (y) => { const k = (y - r.eave) / h; return [x * k + .02, q.l - (q.l - x) * k - .02]; }, H, (c, col) => look(s, c.map(at), [q.m[0], 0, q.m[1]], col));
}

// ---- rails, in a wall's own frame: from (x0, z0) to (x1, z1) along the edge of a floor
function rail(t, q, y, a, b) {
  const s = t.s, c = t.c[q.of], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .15) return; const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], m = [-u[1], u[0]], at = (x, y, z) => [a[0] + u[0] * x + m[0] * z, y, a[1] + u[1] * x + m[1] * z], N = (z) => [m[0] * z, 0, m[1] * z];
  const strip = (y0, y1, w, col) => { for (const z of [1, -1]) look(s, z > 0 ? [at(0, y0, w), at(l, y0, w), at(l, y1, w), at(0, y1, w)] : [at(l, y0, -w), at(0, y0, -w), at(0, y1, -w), at(l, y1, -w)], [0, 1, 2, 3].map((k) => unit([m[0] * z, (k < 2 ? -1 : 1) * t.k.round * .7, m[1] * z])), col); look(s, [at(0, y1, w), at(l, y1, w), at(l, y1, -w), at(0, y1, -w)], [0, 1, 0], col); };
  if (q.is === "solid") return strip(y, y + q.high, .06, c);
  if (!t.see(.09)) { if (t.see(.5)) strip(q.is === "glass" ? y + .02 : y + q.high * .35, q.is === "glass" ? y + q.high : y + q.high * .8, .02, c); return; }
  strip(y + q.high - .07, y + q.high + .02, .05, q.is === "glass" ? shade(c, .42) : c);
  if (q.is === "glass") { for (const z of [1, -1]) look(s, z > 0 ? [at(.03, y + .06, .01), at(l - .03, y + .06, .01), at(l - .03, y + q.high - .08, .01), at(.03, y + q.high - .08, .01)] : [at(l - .03, y + .06, -.01), at(.03, y + .06, -.01), at(.03, y + q.high - .08, -.01), at(l - .03, y + q.high - .08, -.01)], N(z), [shade(c, 1.1), shade(c, 1.1), shade(c, .92), shade(c, .92)]); return; }
  if (t.see(.06)) strip(y + .08, y + .14, .03, c);
  // from further off every other bar, twice as thick
  const k = t.see(.03) ? 1 : 2, e = .15 * k, w = .02 * k * t.k.frames * .7, count = Math.max(1, Math.round(l / e)); for (let i = 0; i < count; i++) { const x = (i + .5) * l / count; for (const z of [1, -1]) look(s, z > 0 ? [at(x - w, y + .1, .012), at(x + w, y + .1, .012), at(x + w, y + q.high - .05, .012), at(x - w, y + q.high - .05, .012)] : [at(x + w, y + .1, -.012), at(x - w, y + .1, -.012), at(x - w, y + q.high - .05, -.012), at(x + w, y + q.high - .05, -.012)], [[-1, z], [1, z], [1, z], [-1, z]].map(([i, z]) => unit([u[0] * i * z * .6 + m[0] * z, 0, u[1] * i * z * .6 + m[1] * z])), c); }
}

// ---- boards and shingles, close by: the shadow under each row, as anyone would draw them. Rows are drawn twice as high as in life, or it would be a haze
const ROWS = { "lap siding": 2, shingles: 1.8, "board and batten": 1 };
function rows(t, m, col, y0, y1, span, holes, put) {
  const f = t.d.materials[m], k = ROWS[f?.finish]; if (!k || !t.see(.045)) return;
  const e = f.course * k, dark = shade(col, .87), line = (a, b, y) => put([[a, y, .008], [b, y, .008], [b, y + .03, .008], [a, y + .03, .008]], dark);
  if (f.finish === "board and batten") { const [a, b] = span(y0); for (let x = a + e; x < b; x += e) { let v = [[y0, y1]]; for (const q of holes) if (x > q[0] - .05 && x < q[2] + .05) v = v.flatMap(([c, d]) => [[c, Math.min(d, q[1])], [Math.max(c, q[3]), d]].filter(([c, d]) => d - c > .1)); for (const [c, d] of v) put([[x - .02, c, .008], [x + .02, c, .008], [x + .02, d, .008], [x - .02, d, .008]], dark); } return; }
  for (let j = 1, y = y0 + e; y < y1 - .05; y += e, j++) { const [a, b] = span(y); let v = [[a, b]]; for (const q of holes) if (y + .03 > q[1] && y < q[3]) v = v.flatMap(([c, d]) => [[c, Math.min(d, q[0])], [Math.max(c, q[2]), d]]).filter(([c, d]) => d - c > .08); for (const [c, d] of v) { line(c, d, y);
    // a gap between two shingles here and there
    if (f.finish === "shingles" && t.see(.02)) for (let x = c + .3 + (j * .37 % .5); x < d - .05; x += .75) put([[x, y - e, .008], [x + .02, y - e, .008], [x + .02, y, .008], [x, y, .008]], dark); } }
}
function finish(t, p, w, L) {
  if (p.storeys || p.bay || w.balconies || !p.patterns && !w.openings && !w.blocks) return; const X2 = (v) => X(v, L), H = [...(w.openings || []).filter((o) => !o.radius).map((o) => [X2(o.from[0]) - .04, o.from[1] - .04, X2(o.to[0]) + .04, o.to[1] + .04]), ...(w["bay windows"] || []).map((b) => [X2(b.from) - .1, b.low, X2(b.to) + .1, b.high + b.roof.high]), ...(w.blocks || []).map((b) => [X2(b.from[0]), b.from[1], X2(b.to[0]), b.to[1]])];
  rows(t, p.wall, t.c[p.wall], p.below, p.top, () => [0, L], H, (q, c) => look(t.s, q, [0, 0, 1], c));
}

// ---- what a wall has standing out from it. The hand is in this wall's frame, and is again afterwards
// a window's round top: half a disc of glass over its square part, a frame round it, and the boards or stones round that
function roundTop(t, k, a, b, y) {
  const s = t.s, r = (b - a) / 2, x = (a + b) / 2; if (!t.see(r * .5)) return; const sharp = k["pointed top"] && topOf(r, k["pointed top"]), high = sharp ? 2 * r * k["pointed top"] : r, n = t.see(.05) ? 10 : sharp ? 4 : 5, z = t.on() + .012, at = (i, q, d) => { if (sharp) { const [u, v] = sharp(i / n, q).at; return [x + u, y + v, d]; } const v = Math.PI * i / n; return [x + Math.cos(v) * q, y + Math.sin(v) * q, d]; }, g = t.c[k.glass], f = t.c[k.frame], c = k.casing, w = .06 * t.k.frames;
  look(s, [...Array(n + 1)].map((_, i) => at(i, r, z)), [0, 0, 1], shade(g, .95)); if (!t.see(.07)) return;
  const band = (q0, q1, d, col) => { for (let i = 0; i < n; i++) look(s, [at(i, q0, d), at(i, q1, d), at(i + 1, q1, d), at(i + 1, q0, d)], [0, 0, 1], col); }; band(r - w, r, z + .02, f); look(s, [[x - w * .4, y, z + .015], [x + w * .4, y, z + .015], [x + w * .4, y + high - w, z + .015], [x - w * .4, y + high - w, z + .015]], [0, 0, 1], f);
  if (c) { const o = c.out * t.k.depth + .02, q = r + c.wide * Math.pow(t.k.frames, .4); band(r, q, o, t.c[c.of]); for (let i = 0; i < n; i++) { const m = Math.PI * (i + .5) / n; look(s, [at(i, q, o), at(i, q, 0), at(i + 1, q, 0), at(i + 1, q, o)], sharp ? [...sharp((i + .5) / n, q).faces, 0] : [Math.cos(m), Math.sin(m), 0], shade(t.c[c.of], .96)); } }
}

export function houseWall(t, p, w, L) {
  for (const o of w.openings || []) { const k = t.d.openings[o.is]; if (k["round top"] || k["pointed top"]) roundTop(t, k, X(o.from[0], L), X(o.to[0], L), o.to[1]); }
  finish(t, p, w, L);
  const s = t.s, frame = s.at, D = t.k.depth, R = t.k.round, world = ([x, z]) => [frame.p[0] + frame.a[0] * x - frame.a[1] * z, frame.p[1] + frame.a[1] * x + frame.a[0] * z];
  for (const b of w["bay windows"] || []) {
    const a = X(b.from, L), e = X(b.to, L), o = b.out, k = b.sides === "slanted" ? o * .8 : 0, P = [[a, 0], [a + k, o], [e - k, o], [e, 0]], c = t.c[b.wall], y1 = b.high, trim = t.c[p.trim || "trim"] || shade(c, 1.1);
    for (let i = 0; i < 3; i++) { const l = s.wall(world(P[i]), world(P[i + 1])), list = i === 1 ? b.front : b.side; s.flat(0, b.low, l, y1, [], c, c, 0, 40); for (const h of list) { const q = t.d.openings[h.is], id = i === 1 ? h.id : `${h.id} ${i ? "right" : "left"}`, mid = (h.from[0] + h.to[0]) / 2, x = i === 2 ? l - mid : mid, W = (h.to[0] - h.from[0]) / 2; t.panes(id, x - W, h.from[1], x + W, h.to[1], t.on(), { nx: q.across, rows: q.rows, frame: q.frame, glass: q.glass, blind: t.d.blinds?.[h.id] || 0 }); if (q.casing) t.casing(q.casing, x - W, h.from[1], x + W, h.to[1], 0); }
      if (t.see(.1)) for (const [y, d] of [[y1 - .2, .2], [b.low, .16]]) s.strip(-.02, y, l + .02, y + d, .04 * D, trim, R); }
    s.at = frame; if (t.see(.1)) look(s, [...P].reverse().map(([x, z]) => [x, b.low, z]).reverse(), [0, -1, 0], shade(c, .75));
    // its own little roof, leaning on the wall
    const q = .16 * D, Q = [[a - q, 0], [a + k - q * (k ? .45 : 1), o + q], [e - k + q * (k ? .45 : 1), o + q], [e + q, 0]], f = Math.min((e - a) * .3, o), T = [[a + f, 0], [a + f, 0], [e - f, 0], [e - f, 0]], h = y1 + b.roof.high, rc = t.c[b.roof.of];
    for (let i = 0; i < 3; i++) { const A = Q[i], B = Q[i + 1], l = Math.hypot(B[0] - A[0], B[1] - A[1]), m = [-(B[1] - A[1]) / l, (B[0] - A[0]) / l], v = unit([m[0] * b.roof.high, o, m[1] * b.roof.high]); look(s, i === 1 ? [[A[0], y1, A[1]], [B[0], y1, B[1]], [T[2][0], h, 0], [T[1][0], h, 0]] : [[A[0], y1, A[1]], [B[0], y1, B[1]], [T[i ? 2 : 1][0], h, 0]], v, rc); if (t.see(.12)) look(s, [[A[0], y1 - .13, A[1]], [B[0], y1 - .13, B[1]], [B[0], y1, B[1]], [A[0], y1, A[1]]], [m[0], 0, m[1]], trim); }
    if (t.see(.1)) look(s, [...Q].map(([x, z]) => [x, y1 - .13, z]).reverse(), [0, -1, 0], shade(trim, .85));
  }
  for (const q of w.porches || []) {
    const a = X(q.from, L), b = X(q.to, L), o = q.out, y = q.floor, c = t.c[q.of], st = q.steps, x0 = st && X(st.from, L), x1 = st && X(st.to, L);
    s.box(a, y - .16, 0, b, y, o + .05, c, R * .5, "kb"); if (y - .16 > p.below) s.box(a + .06, Math.max(p.below, y - 3), 0, b - .06, y - .16, o - .04, shade(c, .72), 0, "kbt");
    if (st) { const h = .18, d = .28; if (t.see(.12)) for (let k = 1; k < st.count; k++) s.box(x0, y - st.count * h - .15 /* solid down to the ground, or one sees between them from the side */, o + (k - 1) * d, x1, y - k * h, o + k * d, t.c[st.of], R * .6, "kb"); else if (st.count > 1) { const z = o + (st.count - 1) * d; look(s, [[x0, y - st.count * h, z], [x1, y - st.count * h, z], [x1, y, o], [x0, y, o]], unit([0, 1, .6]), t.c[st.of]); } }
    const l = q.rail; if (l) { const z = o - .08; rail(t, l, y, [a + .06, 0], [a + .06, z]); rail(t, l, y, [b - .06, z], [b - .06, 0]); if (st) { rail(t, l, y, [a + .06, z], [x0, z]); rail(t, l, y, [x1, z], [b - .06, z]); } else rail(t, l, y, [a + .06, z], [b - .06, z]); }
    const r = q.roof, v = q.posts; if (v) for (const u of v.at) { const x = X(u, L), h = v.wide / 2 * (t.see(.1) ? 1.15 : 1.3), z = o - .1, pc = t.c[v.of]; s.box(x - h, y, z - h, x + h, v.to, z + h, pc, R, "bt"); if (t.see(.06)) { s.box(x - h * 1.5, v.to - .16, z - h * 1.5, x + h * 1.5, v.to, z + h * 1.5, pc, R, "t"); s.box(x - h * 1.35, y, z - h * 1.35, x + h * 1.35, y + .14, z + h * 1.35, pc, R, "b"); } }
    if (q.arched && v && r && t.see(.12)) for (let i = 0; i + 1 < v.at.length; i++) { const Q = arch(X(v.at[i], L), X(v.at[i + 1], L), r.low - .1, .55, t.see(.03) ? 12 : 6), z = o - .1; for (let k = 0; k + 1 < Q.length; k++) { const [x0, y0] = Q[k], [x1, y1] = Q[k + 1], w = t.c[v.of]; for (const e of [1, -1]) look(s, [[x0, y0, z + e * .05], [x1, y1, z + e * .05], [x1, r.low, z + e * .05], [x0, r.low, z + e * .05]], [0, 0, e], w); look(s, [[x0, y0, z + .05], [x1, y1, z + .05], [x1, y1, z - .05], [x0, y0, z - .05]], [0, -1, 0], w); } }
    if (!r) continue;
    const d = r.out, A = a - d, B = b + d, Z = o + d, h = r.high, lo = r.low, rc = t.c[r.of], tc = t.c[v?.of || p.trim || p.wall], m = (a + b) / 2, e = .2; if (t.see(.12)) { s.box(A + .1, lo - .12, 0, B - .1, lo + .02, Z - .1, tc, 0, "k"); s.box(A, lo, 0, B, lo + e * .8, Z, tc, R * .6, "k"); } const Y = lo + e * .8;
    if (r.is === "gable") { const k = (h - Y) / ((B - A) / 2), n0 = unit([-k, 1, 0]), n1 = unit([k, 1, 0]); look(s, [[A, Y, 0], [A, Y, Z], [m, h, Z], [m, h, 0]], n0, rc); look(s, [[B, Y, Z], [B, Y, 0], [m, h, 0], [m, h, Z]], n1, rc); look(s, [[A, Y, Z - .06], [B, Y, Z - .06], [m, h, Z - .06]], [0, 0, 1], t.c[p.wall]); }
    else if (r.is === "flat") look(s, [[A, Y, Z], [B, Y, Z], [B, Y, 0], [A, Y, 0]], [0, 1, 0], rc);
    else { const f = r.is === "shed" ? 0 : Math.min(Z, (B - A) * .35), n = unit([0, Z, h - Y]); look(s, [[A, Y, Z], [B, Y, Z], [B - f, h, 0], [A + f, h, 0]], n, rc); if (f) { look(s, [[A, Y, 0], [A, Y, Z], [A + f, h, 0]], unit([-(h - Y), f, 0]), rc); look(s, [[B, Y, Z], [B, Y, 0], [B - f, h, 0]], unit([h - Y, f, 0]), rc); } else { look(s, [[A, Y, 0], [A, Y, Z], [A, h, 0]], [-1, 0, 0], tc); look(s, [[B, Y, Z], [B, Y, 0], [B, h, 0]], [1, 0, 0], tc); } }
  }
  for (const q of w.decks || []) { const a = X(q.from, L), b = X(q.to, L), o = q.out; s.box(a, q.at - q.thick, 0, b, q.at, o, t.c[q.of], R * .5, "k"); rail(t, q.rail, q.at, [a + .05, 0], [a + .05, o - .06]); rail(t, q.rail, q.at, [a + .05, o - .06], [b - .05, o - .06]); rail(t, q.rail, q.at, [b - .05, o - .06], [b - .05, 0]); }
  s.at = frame;
}
