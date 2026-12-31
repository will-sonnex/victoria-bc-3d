// What ordinary houses have, as the realistic hand draws it: boards, shingles, casings, bay windows, porches, balconies and pitched roofs (docs/DESCRIBING.md, 2).
// Functions that take the hand (`Building` in real.js), a mesh and a part: `houseWall` in a wall's own frame (x along it, y up, z out), `pitchedRoofs` in the building's. What there is, how many and where, is the description's.
import { arch, overhang, planes, topOf } from "../roof.js";
import { Mesh, Now, chain, cross, dice, dot, frame, lin, move, mul, number, sub, unit } from "../kit/mesh.js";
const over = (a, b) => a.map((v, i) => v / b[i]), X = (v, L) => (typeof v === "string" ? L + (+v.slice(5).replaceAll(" ", "") || 0) : v), ONE = [1, 1, 1];

// Materials houses have and the first buildings hadn't: [picture, what to multiply it with], or null for any other. real.js asks here first
export function houseMaterial(m) {
  const c = lin(m.colour);
  if (m.is === "stucco") return ["plaster", c]; if (m.is === "brick" && m.finish === "bricks") return ["brown", mul(over(c, lin("#6f5143")), .62)];          // a wall with its joints is darker than its bricks: tried against photos of two hotels, in the sun, in the shade and under cloud
  if (m.is === "shingles") return ["slate", over(c, lin("#6b6870"))]; if (m.is === "stone" && /^sawn/.test(m.finish || "")) return ["ashlar", over(c, lin("#a59884"))]; if (m.is === "stone") return [/^rough/.test(m.finish || "") ? "rock" : "stone", over(c, lin("#aaa395"))];
  if (m.is === "painted wood") return ["paint", c]; return null;
}
const of = (b, name) => houseMaterial(b.d.materials[name]) || b.of(name);
// four corners that look to where they're told, whichever way round they come
const area = (a, b, c) => Math.hypot(...cross(sub(b, a), sub(c, a)));
const face = (g, P, n, m, c) => {
  // where two corners fall together it's a triangle, and where three do it's nothing
  P = P.filter((p, i) => Math.hypot(...sub(p, P[(i + 1) % P.length])) > 1e-4); if (P.length < 3 || area(P[0], P[1], P[2]) + (P[3] ? area(P[0], P[2], P[3]) : 0) < 1e-6) return g; if (P.length === 4) { if (area(P[0], P[1], P[2]) < 1e-6) P = [P[0], P[2], P[3]]; else if (area(P[0], P[2], P[3]) < 1e-6) P = P.slice(0, 3); }
   const k = dot(cross(sub(P[1], P[0]), sub(P[2], P[0])), n) < 0 ? [...P].reverse() : P; if (k.length === 4) return g.quad(...k, m, c, { n: unit(n) }); const e = unit(sub(k[1], k[0])), f = cross(unit(n), e); return g.add(k, unit(n), k.map((p) => [dot(p, e), dot(p, f)]), [[0, 1, 2]], m, c); };
// A stretch of wall without its openings: [from, to] at a height
const open = (a, b, y0, y1, holes) => { let v = [[a, b]]; for (const h of holes) if (y1 > h[1] && y0 < h[3]) v = v.flatMap(([c, d]) => [[c, Math.min(d, h[0])], [Math.max(c, h[2]), d]]).filter(([c, d]) => d - c > .03); return v; };

// ---- boards and shingles, each a real one that leans a little over the one below. Only close by: further off the wall behind them does
function clad(b, g, m, y0, y1, span, holes, name, z = 0) {
  const M = b.d.materials[m]; if (Now.detail < 2 || !M) return; const [t, c] = of(b, m), e = M.course, r = dice(name, m), lip = .014;
  if (M.finish === "board and batten") { const [a, d] = span(y0); for (let x = a + e / 2; x < d; x += e) for (const [p, q] of open(y0, y1, x - .03, x + .03, holes.map((h) => [h[1], h[0], h[3], h[2]]))) g.box(x - .025, p, z, x + .025, q, z + .02, t, c, { skip: "k" }); return; }
  if (M.finish !== "lap siding" && M.finish !== "shingles") return; const small = M.finish === "shingles";
  for (let y = y0, j = 0; y < y1 - .02; y += e, j++) { const top = Math.min(y + e, y1), [a, d] = span(y), [a1, d1] = span(top); for (const [p, q] of open(a, d, y + .002, top - .002, holes)) {
    const one = (u, v, tone, k = 0) => { if (v - u < 1e-3) return;  const U = u === a ? a1 : u, V = v === d ? d1 : v, col = mul(c, tone); face(g, [[u, y - k, z + lip], [v, y - k, z + lip], [Math.max(V, U), top, z + .002], [U, top, z + .002]], [0, .1, 1], t, col); g.quad([v, y - k, z + lip], [u, y - k, z + lip], [u, y - k, z], [v, y - k, z], t, mul(col, .6)); };
    if (!small) { one(p, q, .97 + r() * .06); continue; }
    for (let x = p; x < q - 1e-4;) { const w = Math.min(.1 + r() * .16, q - x), v = q - x - w < .06 ? q : x + w; one(x, v - (v < q ? .004 : 0), .9 + r() * .18, r() * .012); x = v; } } }
}
const holesOf = (w, L, more = .0) => [...(w.openings || []).filter((o) => !o.radius).map((o) => [X(o.from[0], L) - more, o.from[1] - more, X(o.to[0], L) + more, o.to[1] + more]), ...(w["bay windows"] || []).map((q) => [X(q.from, L), q.low, X(q.to, L), q.high + q.roof.high]), ...(w.blocks || []).map((q) => [X(q.from[0], L), q.from[1], X(q.to[0], L), q.to[1]])];

function casing(b, g, o, x0, x1) {
  const k = b.d.openings[o.is].casing; if (!k || k.hood || Now.detail < 1) return; const [t, c] = of(b, k.of), y0 = o.from[1], y1 = o.to[1], w = k.wide, z = k.out, v = { bevel: .006, skip: "k" }, door = /door/.test(o.is);
  g.box(x0 - w, y0 - (door ? 0 : .02), 0, x0, y1, z, t, c, v); g.box(x1, y0 - (door ? 0 : .02), 0, x1 + w, y1, z, t, c, v); if (b.d.openings[o.is]["round top"] || b.d.openings[o.is]["pointed top"]) { g.box(x0 - w - .03, y0 - .06, 0, x1 + w + .03, y0, z + .035, t, c, v); return; } g.box(x0 - w - .02, y1, 0, x1 + w + .02, y1 + w * 1.15, z + .006, t, c, v); g.box(x0 - w - .04, y1 + w * 1.15, 0, x1 + w + .04, y1 + w * 1.15 + .025, z + .04, t, c, v); if (!door) g.box(x0 - w - .03, y0 - .06, 0, x1 + w + .03, y0, z + .035, t, c, v);
}

// ---- a rail along the edge of a floor, from [x, z] to [x, z] in a wall's frame, with what's outside on the right
function rail(b, g, q, y, p, e) {
  const L = Math.hypot(e[0] - p[0], e[1] - p[1]); if (L < .15) return; const m = new Mesh(), [t, c] = of(b, q.of), h = q.high;
  if (q.is === "solid") m.box(0, .02, -.05, L, h - .05, .05, t, c).box(-.02, h - .05, -.08, L + .02, h, .08, t, c, { bevel: .01 });
  else if (q.is === "glass") { m.box(0, h - .04, -.025, L, h, .025, "paint", lin("#8d9294"), { bevel: .008 }); const n = Math.max(1, Math.round(L / 1.2)); for (let i = 0; i < n; i++) { const a = L * i / n + .03, d = L * (i + 1) / n - .03; m.quad([a, .06, .005], [d, .06, .005], [d, h - .06, .005], [a, h - .06, .005], "glass", ONE); m.quad([d, .06, -.005], [a, .06, -.005], [a, h - .06, -.005], [d, h - .06, -.005], "glass", ONE); m.box(L * i / n - .02, 0, -.02, L * i / n + .02, h - .04, .02, "paint", lin("#8d9294")); } }
  else { m.box(0, h - .06, -.045, L, h, .045, t, c, { bevel: .012 }); m.box(0, .08, -.025, L, .13, .025, t, c, { bevel: .006 }); const every = Now.detail === 2 ? .12 : Now.detail === 1 ? .24 : .6, n = Math.max(1, Math.round(L / every)), w = .016 * Math.min(every / .12, 2); for (let i = 0; i < n; i++) { const x = (i + .5) * L / n; m.box(x - w, .13, -w, x + w, h - .06, w, t, c, { skip: "bt" }); } }
  g.put(m, frame(p, e, y));
}

// a window's round top, over its square part: glass set back behind an arch, a frame, and the stones or boards round it
function roundTop(b, g, k, a, e, y, wall) {
  const r = (e - a) / 2, x = (a + e) / 2, n = Now.detail === 2 ? 16 : Now.detail === 1 ? 10 : 6, sharp = k["pointed top"] && topOf(r, k["pointed top"]), high = sharp ? 2 * r * k["pointed top"] : r, at = (i, q, z) => { if (sharp) { const [u, v] = sharp(i / n, q).at; return [x + u, y + v, z]; } const v = Math.PI * i / n; return [x + Math.cos(v) * q, y + Math.sin(v) * q, z]; }, [ft, fc] = of(b, k.frame), c = k.casing;
  g.add([[x, y, .02], ...Array.from({ length: n + 1 }, (_, i) => at(i, r, .02))], [0, 0, 1], [[x, y], ...Array.from({ length: n + 1 }, (_, i) => at(i, r, 0).slice(0, 2))], Array.from({ length: n }, (_, i) => [0, i + 1, i + 2]), ...(b.d.materials[k.glass].is === "glass" ? ["glass", mul(b.colour[k.glass], 1)] : of(b, k.glass)));
  const band = (q0, q1, z, t, col) => { for (let i = 0; i < n; i++) { face(g, [at(i, q0, z), at(i, q1, z), at(i + 1, q1, z), at(i + 1, q0, z)], [0, 0, 1], t, col); const m = Math.PI * (i + .5) / n, u = sharp ? [...sharp((i + .5) / n, r).faces, 0] : [Math.cos(m), Math.sin(m), 0]; face(g, [at(i, q1, z), at(i, q1, 0), at(i + 1, q1, 0), at(i + 1, q1, z)], u, t, col); face(g, [at(i, q0, z), at(i, q0, 0), at(i + 1, q0, 0), at(i + 1, q0, z)], u.map((v) => -v), t, mul(col, .8)); } };
  band(r - .07, r, .04, ft, fc); g.box(x - .03, y, .02, x + .03, y + high - .05, .04, ft, fc, { skip: "k" }); if (c) band(r, r + c.wide, c.out, ...of(b, c.of));
}

export function houseWall(b, g, p, w, L) {
  for (const o of w.openings || []) { const k = b.d.openings[o.is]; if (k["round top"] || k["pointed top"]) roundTop(b, g, k, X(o.from[0], L), X(o.to[0], L), o.to[1], p.wall); }
  const H = holesOf(w, L); if (w.openings || w.blocks || p.patterns) clad(b, g, p.wall, p.below, p.top, () => [0, L], H, w.id);
  for (const o of w.openings || []) if (!o.radius) casing(b, g, o, X(o.from[0], L), X(o.to[0], L));
  for (const q of w["bay windows"] || []) {
    const a = X(q.from, L), e = X(q.to, L), o = q.out, k = q.sides === "slanted" ? o * .8 : 0, P = [[a, 0], [a + k, o], [e - k, o], [e, 0]], [t, c] = of(b, q.wall), y1 = q.high, trim = p.trim || (b.d.materials.trim ? "trim" : q.wall), [tt, tc] = of(b, trim);
    for (let i = 0; i < 3; i++) {
      const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]), m = new Mesh(), list = (i === 1 ? q.front : q.side).map((h) => { const c0 = (h.from[0] + h.to[0]) / 2, x = i === 2 ? l - c0 : c0, r = (h.to[0] - h.from[0]) / 2; return { ...h, from: [x - r, h.from[1]], to: [x + r, h.to[1]] }; });
      m.wall(0, q.low, l, y1, list.map((h) => [h.from[0], h.from[1], h.to[0], h.to[1], .07]), t, c); clad(b, m, q.wall, q.low, y1 - .2, () => [0, l], list.map((h) => [h.from[0], h.from[1], h.to[0], h.to[1]]), `${q.id} ${i}`);
      for (const h of list) { const s = b.d.openings[h.is]; b.pane(m, { ...s, deep: .06 }, h.from[0], h.from[1], h.to[0], h.to[1], 0, number(h.id + i)); casing(b, m, h, h.from[0], h.to[0]); }
      m.box(-.02, y1 - .2, 0, l + .02, y1, .04, tt, tc, { skip: "k", bevel: .01 }); m.box(-.02, q.low, 0, l + .02, q.low + .14, .035, tt, tc, { skip: "k", bevel: .01 }); for (const x of [-.01, l - .08]) m.box(x, q.low + .14, 0, x + .09, y1 - .2, .025, tt, tc, { skip: "k", bevel: .006 });
      g.put(m, frame(P[i], P[i + 1]));
    }
    face(g, P.map(([x, z]) => [x, q.low, z]), [0, -1, 0], tt, mul(tc, .7));
    const f = Math.min((e - a) * .3, o), h = y1 + q.roof.high, [m, rc] = of(b, q.roof.of), W = .16, Q = [[a - W, 0], [a + k - W * (k ? .45 : 1), o + W], [e - k + W * (k ? .45 : 1), o + W], [e + W, 0]], T = [a + f, e - f];
    face(g, [[Q[1][0], y1, Q[1][1]], [Q[2][0], y1, Q[2][1]], [T[1], h, 0], [T[0], h, 0]], [0, o, q.roof.high], m, rc); face(g, [[Q[0][0], y1, 0], [Q[1][0], y1, Q[1][1]], [T[0], h, 0]], [-q.roof.high, f, .01], m, rc); face(g, [[Q[2][0], y1, Q[2][1]], [Q[3][0], y1, 0], [T[1], h, 0]], [q.roof.high, f, .01], m, rc);
    g.sweep([[0, y1 - .1], [.02, y1 - .1], [.04, y1 + .01], [0, y1 + .01]], Q.map(([x, z]) => [x, 0, z]), tt, tc, { caps: false }); face(g, Q.map(([x, z]) => [x, y1 - .08, z]), [0, -1, 0], tt, mul(tc, .8));
  }
  for (const q of w.porches || []) {
    const a = X(q.from, L), e = X(q.to, L), o = q.out, y = q.floor, [t, c] = of(b, q.of), s = q.steps, x0 = s && X(s.from, L), x1 = s && X(s.to, L), low = Math.max(p.below, y - 3), v = q.posts, [pt, pc] = v ? of(b, v.of) : [t, c];
    if (Now.detail === 2) { const n = Math.round((o + .05) / .1), r = dice(q.id, "boards"); for (let i = 0; i < n; i++) g.box(a, y - .03, i * (o + .05) / n + .003, e, y, (i + 1) * (o + .05) / n - .002, t, mul(c, .94 + r() * .1), { skip: "kb" }); } else g.box(a, y - .03, 0, e, y, o + .05, t, c, { skip: "kb" });
    g.box(a + .01, y - .2, .01, e - .01, y - .032, o + .02, pt, pc, { skip: "k" }); if (y - .2 > low) g.box(a + .08, low, 0, e - .08, y - .2, o - .05, "paint", mul(c, .35), { skip: "kbt" });
    // the skirt of the porch: upright slats with the dark between them
    if (Now.detail === 2 && y - .2 > low + .3) for (const [A, B] of [[[a + .05, 0], [a + .05, o - .02]], [[a + .05, o - .02], [e - .05, o - .02]], [[e - .05, o - .02], [e - .05, 0]]]) { const l = Math.hypot(B[0] - A[0], B[1] - A[1]), n = Math.round(l / .13), m = new Mesh(); for (let i = 0; i < n; i++) m.box((i + .12) * l / n, low, -.01, (i + .88) * l / n, y - .2, .01, pt, mul(pc, .92), { skip: "bt" }); g.put(m, frame(A, B)); }
    if (s) { const [st, sc] = of(b, s.of); for (let i = 1; i < s.count; i++) { const h = y - i * .18, z = o + (i - 1) * .28; g.box(x0, h - .04, z - .02, x1, h, z + .3, st, sc, { bevel: .008 }); g.box(x0 + .03, h - .2, z, x1 - .03, h - .04, z + .25, st, mul(sc, .8), { skip: "kb" }); } for (const x of [x0, x1 - .05]) if (s.count > 2) { const n = s.count - 1; g.quad([x + .05, y - .2, o], [x + .05, y - .2 - n * .18, o], [x + .05, y - .2 - n * .18, o + n * .28], [x + .05, y - .2, o + .05], st, mul(sc, .7), { n: [1, 0, 0] }); } }
    const l = q.rail; if (l) { const z = o - .1; rail(b, g, l, y, [a + .07, 0], [a + .07, z]); rail(b, g, l, y, [e - .07, z], [e - .07, 0]); for (const [u, k] of s ? [[a + .07, x0], [x1, e - .07]] : [[a + .07, e - .07]]) rail(b, g, l, y, [u, z], [k, z]); }
    if (v) for (const u of v.at) { const x = X(u, L), h = v.wide / 2, z = o - .1; g.box(x - h, y, z - h, x + h, v.to, z + h, pt, pc, { bevel: .015, skip: "bt" }); g.box(x - h - .03, y, z - h - .03, x + h + .03, y + .16, z + h + .03, pt, pc, { bevel: .01, skip: "b" }); g.box(x - h - .03, v.to - .12, z - h - .03, x + h + .03, v.to, z + h + .03, pt, pc, { bevel: .01, skip: "t" }); }
    if (q.arched && v && q.roof) for (let i = 0; i + 1 < v.at.length; i++) { const Q = arch(X(v.at[i], L), X(v.at[i + 1], L), q.roof.low - .1, .55, [6, 10, 18][Now.detail]), z = o - .1, T = q.roof.low; for (let k = 0; k + 1 < Q.length; k++) { const [x0, y0] = Q[k], [x1, y1] = Q[k + 1]; for (const f of [1, -1]) face(g, [[x0, y0, z + f * .05], [x1, y1, z + f * .05], [x1, T, z + f * .05], [x0, T, z + f * .05]], [0, 0, f], pt, pc); face(g, [[x0, y0, z + .05], [x1, y1, z + .05], [x1, y1, z - .05], [x0, y0, z - .05]], [y1 - y0 ? (x1 + x0) / 2 < (Q[0][0] + Q.at(-1)[0]) / 2 ? .5 : -.5 : 0, -1, 0], pt, pc); } }
    const r = q.roof; if (!r) continue; const A = a - r.out, B = e + r.out, Z = o + r.out, Y = r.low + .16, h = r.high, [rt, rc] = of(b, r.of);
    g.box(a, r.low, 0, e, r.low + .16, o, pt, pc, { skip: "k" }); g.box(A, Y - .05, 0, B, Y + .03, Z, pt, pc, { bevel: .012, skip: "k" });
    if (r.is === "gable") { const m = (A + B) / 2, k = (h - Y) / ((B - A) / 2); face(g, [[A, Y, 0], [A, Y, Z], [m, h, Z], [m, h, 0]], [-k, 1, 0], rt, rc); face(g, [[B, Y, Z], [B, Y, 0], [m, h, 0], [m, h, Z]], [k, 1, 0], rt, rc); face(g, [[A, Y, Z - .06], [B, Y, Z - .06], [m, h, Z - .06]], [0, 0, 1], ...of(b, p.wall)); for (const [u, w] of [[A, 1], [B, -1]]) { const d = Math.hypot(m - A, h - Y); g.put(new Mesh().box(0, -.14, 0, d, 0, .04, pt, pc, { bevel: .008 }), chain(move(w > 0 ? u : m, w > 0 ? Y : h, Z - .05), [Math.abs(m - u) / d, -w * (h - Y) / d, 0, 0, w * (h - Y) / d, Math.abs(m - u) / d, 0, 0, 0, 0, 1, 0])); } }
    else if (r.is === "flat") face(g, [[A, Y + .03, Z], [B, Y + .03, Z], [B, Y + .03, 0], [A, Y + .03, 0]], [0, 1, 0], rt, rc);
    else { const f = r.is === "shed" ? 0 : Math.min(Z, (B - A) * .35); face(g, [[A, Y + .03, Z], [B, Y + .03, Z], [B - f, h, 0], [A + f, h, 0]], [0, Z, h - Y], rt, rc); for (const [u, k] of [[A, -1], [B, 1]]) if (f) face(g, [[u, Y + .03, 0], [u, Y + .03, Z], [u - k * f, h, 0]], [k * (h - Y), f, .01], rt, rc); else face(g, [[u, Y, 0], [u, Y, Z], [u, h, 0]], [k, 0, 0], pt, pc); }
  }
  for (const q of w.decks || []) { const a = X(q.from, L), e = X(q.to, L), o = q.out; g.box(a, q.at - q.thick, 0, e, q.at, o, ...of(b, q.of), { bevel: .015, skip: "k" }); rail(b, g, q.rail, q.at, [a + .06, 0], [a + .06, o - .06]); rail(b, g, q.rail, q.at, [a + .06, o - .06], [e - .06, o - .06]); rail(b, g, q.rail, q.at, [e - .06, o - .06], [e - .06, 0]); }
}

// ---- pitched roofs, in the building's own frame
// The wall in a gable, from a to b and up to its tip c, with openings [x0, y0, x1, y1, how deep] cut in it, in strips from one of their edges to the next. Uncut, an attic window was a frame with wall in it
function triangle(g, a, b, c, holes, t, col) {
  const side = (p, y) => p[0] + (c[0] - p[0]) * Math.min(Math.max((y - a[1]) / (c[1] - a[1]), 0), 1), Y = [...new Set([a[1], c[1], ...holes.flatMap((h) => [h[1], h[3]])].map((v) => +Math.min(Math.max(v, a[1]), c[1]).toFixed(4)))].sort((p, q) => p - q);
  for (let j = 0; j + 1 < Y.length; j++) {
    const [y0, y1] = [Y[j], Y[j + 1]], m = (y0 + y1) / 2, H = holes.filter((h) => h[1] < m && m < h[3]).sort((p, q) => p[0] - q[0]); let l = [side(a, y0), side(a, y1)];
    const put = (r) => { if (Math.max(r[0] - l[0], r[1] - l[1]) < .002) return; const P = [[l[0], y0], [Math.max(r[0], l[0]), y0], [Math.max(r[1], l[1]), y1], [l[1], y1]], T = P[2][0] - P[3][0] < .001 ? [[0, 1, 2]] : [[0, 1, 2], [0, 2, 3]]; g.add(P.map((p) => [...p, 0]), [0, 0, 1], P, T, t, col); };
    for (const h of H) { put([h[0], h[0]]); l = [Math.max(h[2], l[0]), Math.max(h[2], l[1])]; } put([side(b, y0), side(b, y1)]);
  }
  for (const [x0, y, x1, e, d] of holes) { const lo = Math.max(y, a[1]), z = -d; g.quad([x0, lo, 0], [x0, lo, z], [x0, e, z], [x0, e, 0], t, col); g.quad([x1, lo, z], [x1, lo, 0], [x1, e, 0], [x1, e, z], t, col); g.quad([x0, e, z], [x1, e, z], [x1, e, 0], [x0, e, 0], t, col); if (y > a[1]) g.quad([x0, y, 0], [x1, y, 0], [x1, y, z], [x0, y, z], t, col); }
}
export function pitchedRoofs(b, g, p) {
  for (const r of p["pitched roofs"] || []) {
    const [t, c] = of(b, r.of), [et, ec] = of(b, r.edge.of), h = r.edge.high, k = planes(r, p.outline), wall = r["gable of"] || p.wall, [wt, wc] = of(b, wall);
    // a board along an edge, and the soffit from it to the wall
    const board = (a, d, m, wa, wd) => { const A = [a[0], a[1] - h, a[2]], D = [d[0], d[1] - h, d[2]]; face(g, [A, D, d, a], [m[0], 0, m[1]], et, ec); face(g, [wa, wd, D, A], [0, -1, 0], et, mul(ec, .92)); if (Now.detail === 2) { const n = [m[0] * .02, 0, m[1] * .02], up = (q, y) => [q[0] + n[0], q[1] - y, q[2] + n[2]]; face(g, [up(a, .05), up(d, .05), up(d, -.01), up(a, -.01)], [m[0], 0, m[1]], et, ec); } };
    if (k.shed) {
      const O = k.O, n = O.length, at = O.map((q, i) => [q[0], r.eave + k.rise * k.shed[i], q[1]]), low = k.shed.indexOf(Math.min(...k.shed)), side = (i) => { const q = O[i], e = O[(i + 1) % n], l = Math.hypot(e[0] - q[0], e[1] - q[1]) || 1; return [-(e[1] - q[1]) / l, (e[0] - q[0]) / l]; }, m = side(low), s = k.rise / k.most, c0 = [0, 1].map((a) => O.reduce((v, q) => v + q[a], 0) / n), E = at.map((q) => { const d = unit([q[0] - c0[0], 0, q[2] - c0[1]]); return [q[0] + d[0] * r.out, q[1] + .04 - (q[1] < r.eave + .01 ? s * r.out * .7 : 0), q[2] + d[2] * r.out]; });
      if (n === 4) face(g, E, [m[0] * s, 1, m[1] * s], t, c); at.forEach((q, i) => { const e = at[(i + 1) % n], v = side(i); board(E[i], E[(i + 1) % n], v, [q[0], q[1] - h, q[2]], [e[0], e[1] - h, e[2]]); if (Math.max(q[1], e[1]) > r.eave + .05) face(g, [[q[0], r.eave, q[2]], [e[0], r.eave, e[2]], e, q], [v[0], 0, v[1]], wt, wc); }); continue;
    }
    const { O, R, sides, rise } = k, n = O.length, { E, top } = overhang(r, k, r.out);
    sides.forEach((q, i) => {
      const j = (i + 1) % n, a = E[i], d = E[j], A = [q.p[0], a[1] - h, q.p[1]], D = [q.q[0], d[1] - h, q.q[1]];
      if (q.wall) {
        const f = frame(q.p, q.q), l = q.l, tip = R[q.e], x = (tip[0] - q.p[0]) * f[0] + (tip[1] - q.p[1]) * f[8], m = new Mesh(), X = (v, W) => (typeof v === "string" ? W + (+v.slice(5).replaceAll(" ", "") || 0) : v), cuts = p.walls.flatMap((w, i) => { const s = p.outline[i], e = p.outline[i + 1], u = (s[0] - q.p[0]) * f[0] + (s[1] - q.p[1]) * f[8]; if (Math.abs((s[0] - q.p[0]) * q.m[0] + (s[1] - q.p[1]) * q.m[1]) > .1 || !e || (e[0] - s[0]) * f[0] + (e[1] - s[1]) * f[8] <= 0) return []; const W = Math.hypot(e[0] - s[0], e[1] - s[1]); return (w.openings || []).map((o) => (o.radius ? [X(o.middle[0], W) - o.radius, o.middle[1] - o.radius, X(o.middle[0], W) + o.radius, o.middle[1] + o.radius, .02] : [X(o.from[0], W), o.from[1], X(o.to[0], W), o.to[1], b.d.openings[o.is].deep])).filter((h) => h[3] > r.eave + .01).map((h) => { if (b.lost) b.lost = b.lost.filter((v) => !(v.part === p.id && v.wall === w.id && Math.abs(v.at[0] - h[0]) < .01 && Math.abs(v.at[1] - h[1]) < .01)); return [u + h[0], h[1], u + h[2], h[3], h[4]]; }); });
        triangle(m, [0, r.eave - .02], [l, r.eave - .02], [x, r.ridge], cuts, wt, wc);
        const H = p.walls.flatMap((w, i) => { const s = p.outline[i], u = (s[0] - q.p[0]) * f[0] + (s[1] - q.p[1]) * f[8]; return Math.abs((s[0] - q.p[0]) * q.m[0] + (s[1] - q.p[1]) * q.m[1]) > .1 ? [] : (w.openings || []).filter((o) => !o.radius && o.to[1] > r.eave && typeof o.from[0] === "number").map((o) => [u + o.from[0], o.from[1], u + o.to[0], o.to[1]]); });
        clad(b, m, wall, r.eave, r.ridge - .05, (y) => { const v = Math.max(0, Math.min((y - r.eave) / rise, 1)); return [x * v, l - (l - x) * v]; }, H, `${r.id} ${i}`); g.put(m, f);
        const T = top[q.e], W = [tip[0], r.ridge - h, tip[1]]; board(d, T, q.m, D, W); board(T, a, q.m, W, A);
      } else { const s = rise / Math.max(q.run, .3), N = [q.m[0] * s, 1, q.m[1] * s]; face(g, q.e === q.f ? [a, d, top[q.e]] : [a, d, top[q.f], top[q.e]], N, t, c); board(a, d, q.m, A, D);
        // the edges of the rows of shingles, close by
        if (Now.detail === 2 && q.e !== q.f) { const e = (b.d.materials[r.of].course || .14) * 1, S = Math.hypot(q.run + r.out, rise * (1 + r.out / Math.max(q.run, .3))), rows = Math.floor(S / e), u = unit(N); for (let v = 1; v < rows; v++) { const f0 = v / rows, mixp = (P, Q, f) => P.map((z, i) => z + (Q[i] - z) * f + u[i] * .006), P0 = mixp(a, top[q.e], f0), P1 = mixp(d, top[q.f], f0), Q0 = mixp(a, top[q.e], f0 + .012 / S), Q1 = mixp(d, top[q.f], f0 + .012 / S); face(g, [P0, P1, Q1, Q0], N, t, mul(c, .55)); } } }
    });
    if (Math.hypot(top[1][0] - top[0][0], top[1][2] - top[0][2]) > .3) g.tube(top.map((q) => [q[0], q[1] - .01, q[2]]), .06, t, 6, mul(c, .9));
  }
}
