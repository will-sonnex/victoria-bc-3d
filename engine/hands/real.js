// The realistic hand, for a device: real.py again. Draws a building from its description with everything pieces.js has. What there is, how many and where, is the description's; what's here is
// only how it's drawn: profiles, how fine, which picture a material is. Windows and brackets are shared shapes, noted as copies (kit/mesh.js).
import { HERE, Mesh, Now, Scene, chain, cross, dice, ears, frame, lin, move, mul, number, shared, span, sub, turn } from "../kit/mesh.js";
import { ONE, console_, gridWindow, ledge, moulding, pane, panel, rail, roughWall, sash, text, wallLamp } from "../kit/pieces.js";

import { houseMaterial, houseWall, pitchedRoofs } from "./real_house.js";
import { holed } from "./toon.js";
const STONE = lin("#aaa395"), over = (a, b) => a.map((v, i) => v / b[i]), P3 = (P) => P.map(([x, z]) => [x, 0, z]), far = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const seed = (w) => w.seed ?? number(w.id), shut = (P) => (P[0][0] === P.at(-1)[0] && P[0][1] === P.at(-1)[1] ? P.slice(0, -1) : P);
// a number along a wall: from its left end, or "right - 1"
const along = (v, x0, x1) => (typeof v === "string" ? x1 + (+v.slice(5).replaceAll(" ", "") || 0) : x0 + v);
// an outline moved out by d
const ring = (P, d) => P.map((p, i) => { const q = P[(i + P.length - 1) % P.length], r = P[(i + 1) % P.length], u = (a, b) => { const l = far(a, b); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }, m = u(q, p), n = u(p, r), s = [m[0] + n[0], m[1] + n[1]], k = d / (s[0] * m[0] + s[1] * m[1]); return [p[0] + s[0] * k, p[1] + s[1] * k]; });
function* gaps(x0, x1, holes) { let x = x0; for (const [a, , c] of [...holes].sort((p, q) => p[0] - q[0])) { if (a > x) yield [x, a]; x = c; } if (x < x1) yield [x, x1]; }

const halfRound = shared("half round", (R, petals) => {
  const g = new Mesh(), k = R * 2 / 3; if (Now.detail < 2) return g.quad([-R + .01, 0, .04], [R - .01, 0, .04], [k, k, .04], [-k, k, .04], "stone", [.8, .8, .8]);
  for (const [r0, r1, z0, z1] of [[R, R - .02, 0, .05], [R - .02, R - .06, .05, .05], [R - .06, R - .08, .05, .015]]) for (let i = 0; i < 8; i++) { const a = Math.PI * i / 8, b = Math.PI * (i + 1) / 8, [c, s, d, t] = [-Math.cos(a), Math.sin(a), -Math.cos(b), Math.sin(b)]; g.quad([r0 * d, r0 * t, z0], [r0 * c, r0 * s, z0], [r1 * c, r1 * s, z1], [r1 * d, r1 * t, z1], "stone"); }
  for (let i = 0; i < petals; i++) g.put(new Mesh().box(-.012, .02, 0, .012, R - .08, .03, "stone", ONE, { skip: "k" }), turn(180 * (i + .5) / petals - 90, "z")); return g;
});

// a ring of corners, each side e further out
function grown(P, e) { if (!e) return P; const n = P.length, s = Math.sign(P.reduce((v, p, i) => { const q = P[(i + 1) % n]; return v + p[0] * q[1] - q[0] * p[1]; }, 0)) || 1, out = P.map((p, i) => { const q = P[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / l * s, -(q[0] - p[0]) / l * s]; }); return P.map((p, i) => { const a = out[(i + n - 1) % n], b = out[i], k = e / Math.max(1 + a[0] * b[0] + a[1] * b[1], .4); return [p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k]; }); }
// from where to where an opening is in the way of a ledge that goes from lo up to hi: only if that would run over its glass, and then as far as the boards or stones round it
function across(o, k, lo, hi) {
  if (o.radius) return typeof o.middle[0] === "number" && o.middle[1] - o.radius < lo && o.middle[1] + o.radius > hi ? [[o.middle[0] - o.radius, o.middle[0] + o.radius]] : [];
  if (typeof o.from[0] !== "number" || typeof o.to[0] !== "number") return []; const w = o.to[0] - o.from[0], top = o.to[1] + (k["pointed top"] ? w * k["pointed top"] : k["round top"] || k.top === "round" ? w / 2 : 0), e = k.casing?.wide || 0; return o.from[1] + .1 < lo && top - .1 > hi ? [[o.from[0] - e, o.to[0] + e]] : [];
}
// A ledge goes all round, but not across a window, nor where it says it stops: `gaps` { wall: [[from, to], ...] }, in metres along that wall. [[way, closed?], ...]
function stretches(d, p, q, loop, closed) {
  const Y = q.profile.map((v) => v[1]), lo = Math.min(...Y), hi = Math.max(...Y), G = p.walls.map((w) => [...((q.gaps || {})[w.id] || []), ...(w.openings || []).flatMap((o) => across(o, d.openings[o.is] || {}, lo, hi))].sort((a, b) => a[0] - b[0])); if (!G.some((l) => l.length)) return [[loop, closed]];
  const out = []; let way = []; G.forEach((l, i) => { const a = p.outline[i], b = p.outline[i + 1]; if (!b) return; const L = far(a, b), at = (t) => [a[0] + (b[0] - a[0]) * t / L, a[1] + (b[1] - a[1]) * t / L]; way.push(a); for (const [u, v] of l) { way.push(at(Math.max(u, 0))); out.push(way); way = [at(Math.min(v, L))]; } }); way.push(p.outline.at(-1)); if (closed) out[0] = [...way, ...out[0].slice(1)]; else out.push(way); return out.filter((w) => w.length > 1).map((w) => [w, false]);
}
export class Building {
  constructor(d) { this.d = d; this.colour = Object.fromEntries(Object.entries(d.materials).map(([k, m]) => [k, lin(m.colour)])); }

  // which picture a material is, and what to multiply it with
  of(name) {
    const m = this.d.materials[name], f = m.finish || "", c = lin(m.colour), young = (m.years ?? 99) < 50;
    const h = houseMaterial(m); if (h) return h;
    switch (m.is) {
      case "sandstone": return f.startsWith("sawn") ? ["ashlar", ONE] : f.startsWith("rough") ? ["rock", young ? over(c, STONE) : [1, .97, .93]] : ["stone", young ? over(c, STONE) : ONE];
      case "limestone": return ["lime", ONE];
      case "brick": return f === "painted" ? ["crimson", ONE] : ["brown", ONE];
      case "field stone": return ["rock", over(c, STONE)];
      case "slate": return ["slate", m.colour ? over(c, lin("#6d6470")) : ONE];
      case "concrete": case "gravel": return ["concrete", over(c, lin("#a8a396"))];
      case "plaster": case "metal sheet": case "painted stone": case "painted metal": case "cloth": case "clay": return ["plaster", c];
      default: return ["paint", c];
    }
  }

  // ---- one wall of the kind with storeys, a base and a crown
  lights(b, wide, gap) { const n = b.lights, t = n * wide + (n - 1) * gap; return Array.from({ length: n }, (_, i) => b.at - t / 2 + i * (wide + gap)); }
  storeyed(p, w, L) {
    const g = new Mesh(), up = w.taller || 0, top = p.top + up, wall = this.of(p.wall)[0], trim = this.of(p.trim)[0], f = p.crown.frieze, gap = p.pair.gap, rows = p.storeys.map((s) => [s, s.sill, s.head + up * (s.grows || 0)]), lights = [], base = p.base, bays = w.bays || [];
    for (const b of bays) for (const [s, y0, y1] of rows) { const o = this.d.openings[s.opening]; this.lights(b, o.wide, gap).forEach((a, k) => o.parts.forEach((t, j) => {
      const id = `${b.id}/${s.id}/${k + 1}`, lo = y0 + (y1 - y0) * t.from + (j ? t.less || 0 : 0), hi = t.to < 1 ? y0 + (y1 - y0) * t.to - (j < o.parts.length - 1 ? t.less || 0 : 0) : y1, edge = y1 - (y1 - y0) * (this.d.blinds?.[id] || 0);
      lights.push([id, a, lo, a + o.wide, hi, t.opens === "sash" ? .5 : 0, o, Math.min(Math.max((hi - edge) / (hi - lo), 0), 1)]); })); }
    g.wall(0, base.to + .2, L, top + f.from, lights.map(([, a, b, c, d, , o]) => [a, b, c, d, o.deep]), wall, ONE, { reveal: trim }); g.wall(0, top + f.from, L, top + f.to, [], trim, ONE, { z: f.out });
    lights.forEach(([, a, b, c, d, s, o, k], i) => g.put(sash(c - a, d - b, i * 7 % 11, this.colour[o.frame], { split: s, down: Math.round(k * 100) / 100 }), move(a, b, -.2)));
    const sl = p.sills; for (const b of bays) for (const [s, y0] of rows) { const wide = this.d.openings[s.opening].wide, x = this.lights(b, wide, gap); g.box(x[0] - sl.past, y0 - sl.high, 0, x.at(-1) + wide + sl.past, y0, sl.out, trim, ONE, { bevel: .015, skip: "k" }); }
    for (const c of p.courses) moulding(g, ledge(c.at, c.high, c.out), 0, L, "stone", ONE, { ret: false });
    this.base(g, base, p.below, w, L); for (const r of w.piers || []) this.pier(g, p.pier, r.at ?? L - r["from right"], r.wide, top, seed(w), wall, trim); for (const b of bays) this.ornament(g, p, b, trim);
    return g;
  }
  base(g, base, below, w, L) {
    const foot = base.foot, G = w.ground || [], O = G.map((o) => this.d.openings[o.is]), H = G.map((o, i) => [o.at - o.wide / 2, O[i].sill, o.at + o.wide / 2, O[i].head, O[i].deep]), cut = foot.to, out = foot.out, pale = this.of(foot.of)[1], old = this.of(base.of)[1], tint = (x, y) => (y < cut ? pale : old), hi = H.filter((h) => h[3] > cut).map(([a, b, c, d, e]) => [a, Math.max(b, cut), c, d, e]);
    roughWall(g, 0, cut, L, base.to, hi, tint); roughWall(g, -out, below, L + out, cut, H.map(([a, b, c, d, e]) => [a, b, c, Math.min(d, cut), e]), tint, { z: out });
    const { from: y0, to: y1, out: o } = foot.cap, prof = [[0, y0], [o - .02, y0], [o, y0 + .04], [o - .02, y0 + .09], [0, y1]], c97 = mul(pale, .97); if (!hi.length) moulding(g, prof, -out, L + out, "stone", c97, { ret: false }); else for (const [a, b] of gaps(0, L, hi)) moulding(g, prof, a, b, "stone", c97);
    G.forEach((o, i) => {
      const k = O[i], [a, b, c, d] = H[i];
      if (!("lintel" in k)) return this.shop(g, k, a, b, c, d, seed(w) + Math.floor(o.at));
      const n = o.wide > k["two when wider than"] ? 2 : 1, ww = (c - a - k.post * (n - 1)) / n, l = k.lintel; for (let j = 0; j < n; j++) g.put(gridWindow(ww, d - b, 1, 1, j + Math.floor(o.at * 3), this.colour[k.frame], { bar: k.bar, tone: this.colour[k.glass] }), move(a + j * (ww + k.post), b, -.12));
      if (n > 1) g.box(a + ww, b, -.2, a + ww + k.post, d, .05, "stone", pale); g.box(a - l.past, d, .1, c + l.past, d + l.high, l.out, "stone", pale, { bevel: .02, skip: "k" });
    });
    for (let i = 0; i < G.length - 1; i++) { const o = G[i], n = G[i + 1]; g.put(wallLamp(), move((o.at + o.wide / 2 + n.at - n.wide / 2) / 2, base.lamps.at, .22)); }
  }
  shop(g, k, a, b, c, d, seed) {
    const w = c - a, h = d - b, z = -.36, col = this.colour[k.frame], tone = this.colour[k.glass];
    if ("pane" in k) return g.put(gridWindow(w, h, Math.max(2, Math.round(w / k.pane)), k.rows.length, seed, col, { bar: .07, tone, rows: k.rows }), move(a, b, z));
    const side = k.beside.wide, light = k.over.high, n = k.beside.panes, dw = (w - 2 * side) / k.leaves;
    g.put(gridWindow(w, light, w > 2.5 ? k.over.panes : k.over["panes when narrow"], 1, seed, col, { bar: .08 }), move(a, d - light, z)); g.put(gridWindow(side, h - light, 1, n, seed, col, { bar: .06 }), move(a, b, z)); g.put(gridWindow(side, h - light, 1, n, seed + 1, col, { bar: .06 }), move(c - side, b, z));
    for (let i = 0; i < k.leaves; i++) { g.put(gridWindow(dw, h - light, 1, 1, seed + i, col, { bar: k.rim, tone }), move(a + side + i * dw, b, z + .02)); const x = a + side + dw + (i ? .08 : -.08); g.tube([[x, b + .85, z + .1], [x, b + .85, z + .16], [x, b + 1.25, z + .16], [x, b + 1.25, z + .1]], .014, "paint", 6, this.colour[k.handles]); }
    const s = k.step; g.box(a - .1, b - s.high, -.45, c + .1, b, s.out, this.of(s.of)[0], ONE, { bevel: .01 });
  }
  pier(g, p, x, w, top, seed, wall, trim) {
    const a = x - w / 2, b = x + w / 2, f = p.foot, out = p.out, n = p.banded, e = p.weave, s = p.fluted; g.box(a, f.from, 0, b, f.to, f.out, trim, ONE, { bevel: .02, skip: "k" }); g.box(a, n.from, 0, b, n.to, out, wall, ONE, { bevel: .015, skip: "k" });
    for (let i = 0; i < n.bands; i++) for (const [u, v] of [[a + n.edge, x - n.slit / 2], [x + n.slit / 2, b - n.edge]]) g.put(panel(+(v - u).toFixed(3), n.high, i + seed), move(u, n.first + i * n.every, out));
    if (Now.detail === 2) { const m = Math.max(3, Math.floor(w / e.every)); for (let i = 0; i < m; i++) for (const t of [45, -45]) g.put(weave(e.arm, e.thick, e.out), chain(move(a + .05 + (w - .1) * (i + .5) / m, e.at, out + (t > 0 ? .012 : 0)), turn(t, "z"))); }
    for (const c of p.caps) moulding(g, ledge(c.at, c.high, c.out), a - .04, b + .04);
    for (let [y0, y1] of s.spans) {
      if (typeof y1 === "string") y1 = top + +y1.slice(3).replaceAll(" ", ""); g.box(a, y0, 0, b, y1, out, wall, ONE, { bevel: .015, skip: "k" }); const k = w > s.narrow ? s.flutes : s["flutes when narrow"], m = k * s["beads each"];
      for (let i = 0; i < k; i++) { const u = a + .08 + (w - .16) * i / k; g.box(u + .02, y0 + .12, out, u + (w - .16) / k - .02, y1 - .3, out + .05, trim, ONE, { bevel: .02, skip: "k" }); }
      if (Now.detail === 2) for (let i = 0; i < m; i++) g.put(bead(s.bead, trim), move(a + .1 + (w - .2) * (i + .5) / m, y1 - .12, out + .03));
    }
  }
  ornament(g, p, b, trim) {
    const x = b.at, a = p.panel, h = p.hood;
    if (b.hood) { const c = h.consoles, k = h.blocking; for (const s of [-1, 1]) g.put(console_(c.wide, c.high, c.out), move(x + s * c.apart / 2, c.at, 0)); moulding(g, ledge(h.at, h.high, h.out), x - h.half, x + h.half); g.box(x - k.half, h.at + .22, 0, x + k.half, k.to, k.out, trim, ONE, { bevel: .02, skip: "k" }); }
    for (const r of b.panels || []) { const y = a.rows[r]; if (b.lights === 2) { const [u, v] = a.double, e = a.apart; g.put(panel(u, a.high, Math.floor(x)), move(x - e / 2 - u, y, a.out)); g.put(panel(v, a.high, Math.floor(x) + 1), move(x + e / 2, y, a.out)); g.ball([x, y + .1, a.out - .01], a.button, trim, 10, ONE, { squash: [1, 1, .6] }); } else g.put(panel(a.single, a.high, Math.floor(x)), move(x - a.single / 2, y, a.out)); }
  }

  // ---- what goes round the corners
  crown(g, c, path, top, balls) {
    const P = P3(path), t = this.of(c.frieze.of)[0], s = c.string, k = c.cornice, b = c.brackets, r = c["half rounds"], h = c.parapet, a = c.ball, no = { caps: false, cut: 2.5 }; let o = s.out;
    g.sweep([[0, top + s.from], [o * .6, top + s.from + .04], [o, top + s.from + .14], [o * .6, top + s.to - .02], [c.frieze.out, top + s.to]], P, t, ONE, no); const y = top + k.from, e = top + k.to; o = k.out;
    g.sweep([[.03, y], [.12, y + .05], [.16, y + .15], [.16, y + .35], [o - .18, y + .37], [o - .18, y + .51], [o - .12, y + .55], [o - .06, y + .69], [o, y + .75], [o, y + .83], [.3, e - .02], [0, e]], P, t, ONE, { ...no, smooth: 30 });
    for (let i = 0; i < path.length - 1; i++) {
      const M = frame(path[i], path[i + 1]), L = far(path[i], path[i + 1]), n = Math.max(1, Math.round(L / b.every)), m = Now.detail ? Math.max(1, Math.round(L / r.every)) : 0, one = bracket(b, t);
      for (let j = 0; j < n; j++) g.put(one, chain(M, move(L * (j + .5) / n, top))); for (let j = 0; j < m; j++) g.put(halfRound(r.radius, r.petals), chain(M, move(L * (j + .5) / m, top + r.at, .04)));
      const w = new Mesh().quad([0, h.from, 0], [L, h.from, 0], [L, h.to - .15, 0], [0, h.to - .15, 0], t); g.put(w, chain(M, move(0, top)));
    }
    const E = top + h.to; g.sweep([[0, E - .15], [.05, E - .13], [.05, E - .02], [0, E], [-.35, E]], P, t, ONE, no);
    const u = a.on.wide / 2, v = a.cap.wide / 2, y0 = a.on.high, y1 = a.on.high + a.cap.high;
    for (const [x, z] of balls) { const m = new Mesh().box(-u, 0, -u, u, y0, u, t, ONE, { bevel: .02 }).box(-v, y0, -v, v, y1, v, t, ONE, { bevel: .03 }); m.lathe([[.3, y1], [.26, y1 + .08], [.14, y1 + .16], [.14, y1 + .24]], t, 12); m.ball([0, a.high - a.radius, 0], a.radius, t, 16); g.put(m, move(x, top + h.from, z)); }
  }
  glassFloor(g, f) {
    const pts = f.outline, y = f.at, h = f.high, out = f.out, [t, c] = this.of(f.of); pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length], L = far(a, b), n = Math.max(1, Math.round(L / f.pane)); for (let j = 0; j < n; j++) g.put(gridWindow(L / n, h, 1, 1, j, this.colour[f.frame], { bar: .08 }), chain(frame(a, b, y), move(L * j / n))); });
    g.poly(pts, y + h, t, mul(c, .6), { down: true }); g.sweep([[0, y + h], [out, y + h], [out, y + h + .08], [out + .1, y + h + .14], [out + .1, y + h + .34], [0, y + h + f.edge]], P3([...pts, pts[0]]), t, c, { caps: false }); g.poly(pts, y + h + f.edge, t, mul(c, .8));
  }

  // ---- a wall that's the same bay again and again
  even(p, w, L) {
    const g = new Mesh(), n = Math.max(1, Math.round(L / p.bay.about)), u = L / n, W = [], wall = this.of(p.wall)[0];
    for (let i = 0; i < n; i++) { const x = u * (i + .5); for (const h of p.bay.holds) { const k = this.d.openings[h.is], y0 = h.sill ?? k.sill, y1 = h.head ?? k.head, rows = k.rows.length === 2 ? k.rows : null; if ("half" in h) W.push([x - u * h.half, y0, x + u * h.half, y1, k, rows]); else for (const s of [-1, 1]) { const [a, b] = [x + s * u * h.sides[0], x + s * u * h.sides[1]].sort((q, r) => q - r); W.push([a, y0, b, y1, k, rows]); } } }
    g.wall(0, p.below, L, p.top, W.map(([a, b, c, d, k]) => [a, b, c, d, k.deep]), wall); W.forEach(([a, b, c, d, k, rows], i) => g.put(gridWindow(c - a, d - b, k.across, k.rows.length, (i + seed(w)) % 11, this.colour[k.frame], { bar: .06, rows }), move(a, b, -.24)));
    for (const c of p.courses) moulding(g, ledge(c.at, c.high, c.out), 0, L, wall, ONE, { ret: false }); const f = p.foot, [t, c] = this.of(f.of); moulding(g, [[0, 0], [f.out, 0], [f.out, f.high - .05], [0, f.high]], 0, L, t, c, { ret: false }); return g;
  }
  balconied(p, w, L) {
    const g = new Mesh(), k = p.balcony, b = w.balconies, steel = this.colour[k.of], d = k.door, out = b.out; g.wall(0, p.below, L, p.top, [], this.of(p.wall)[0], ONE, { z: -(w.back || 0) });
    for (const y of b.at) { g.box(.1, y - k.floor, 0, L - .05, y, out, "paint", steel, { bevel: .01 }); rail(g, .15, L - .1, y, k.rail, out - .05); g.put(gridWindow(L - d.less, d.high, d.across, d.rows.length, Math.floor(y) + b.seed, steel, { bar: .07, blinds: .4, rows: d.rows }), move(d.less / 2, y + .02, .06)); }
    for (const x of [.18, L - .15]) g.box(x - k.post / 2, 3, out - .2, x + k.post / 2, b.at.at(-1) + 3, out - .06, "paint", steel);
    if (w.gate) { const t = w.gate; g.put(gridWindow(L - t["wide less"], t.head - .1, t.across, t.rows, 3, this.colour[t.of], { bar: .07 }), move(t["wide less"] / 2, .1, -w.back + .2)); } return g;
  }

  // ---- a wall of patterns: stretches with their own openings, blocks and ledges, as many times as they say. What's on the wall itself is put there just the same
  patterned(p, w, L) {
    const g = new Mesh(), holes = [], cut = new Set(), late = [], [wall, tint] = this.of(p.wall), top = w.slants ? Math.min(...w.slants.map((s) => s[1])) : p.top, first = p["foot of stone"]?.to ?? p.below, rows = [];
    const put = (q, x0, x1, name, out, cuts) => {
      const at = (v) => along(v, x0, x1);
      for (const o of q.openings || []) { const k = this.d.openings[o.is], n = number(name + o.id); if (o.radius) { const x = at(o.middle[0]), y = o.middle[1], R = o.radius; cuts.push([x - R, y - R, x + R, y + R, .02]); late.push(() => this.round(g, x, y, out, R, k, n, wall, tint)); continue; } const [a, b, c, d] = [at(o.from[0]), o.from[1], at(o.to[0]), o.to[1]]; cuts.push([a, b, c, d, k.deep]); late.push(() => { this.pane(g, k, a, b, c, d, out, n); if (k["round top"]) this.arch(g, a, c, d, out, k.deep, wall, tint, this.colour[k.frame]); }); }
      for (const b of q.blocks || []) late.push(() => this.block(g, b, at(b.from[0]), at(b.to[0]), out)); for (const r of q.rails || []) late.push(() => this.rail(g, r, at(r.from), at(r.to), out)); for (const s of q.signs || []) late.push(() => this.sign(g, s, at, out)); for (const b of q.banners || []) late.push(() => this.banner(g, b, at(b.at[0]), out));
    };
    put(w, 0, L, "", 0, holes);
    (w.rows || []).forEach((r, j) => {
      const q = p.patterns[r.of], a = along(r.from, 0, L), b = along(r.to, 0, L), n = r.times || 1, u = (b - a) / n;
      if (!q.out) { for (let i = 0; i < n; i++) put(q, a + i * u, a + (i + 1) * u, `${w.id}/${j + 1}/${i + 1}/`, 0, holes); return; }
      const cuts = [], z = q.out, t = q.top; put(q, a, b, `${w.id}/${j + 1}/1/`, z, cuts); g.wall(a, first, b, t, cuts, wall, tint, { z, reveal: wall }); rows.push([a, b]); for (const [e, s] of [[a, -1], [b, 1]]) { const k = [[e, first, 0], [e, first, z], [e, t, z], [e, t, 0]]; g.quad(...(s < 0 ? k : k.reverse()), wall, tint); }
    });
    let x = 0; for (const [a, b] of [...rows.sort((m, n) => m[0] - n[0]), [L, L]]) { if (a - x > .02) g.wall(x, first, a, top, holes.filter((h) => h[0] >= x - .01 && h[2] <= a + .01 && h[1] < top - .01 && (h[3] <= top + .01 || !w.slants)).map((h) => { cut.add(h); return h[3] > top ? [h[0], h[1], h[2], top, h[4]] : h; }) /* one that reaches over the top, into a gable, is cut as far as the wall goes: left out altogether, it was a window with a wall behind it */, wall, tint); x = b; }          // the plain wall, beside whatever steps out
    const S = w.slants || [], LOST = () => { for (const h of holes) if (!cut.has(h)) (this.lost ??= []).push({ part: p.id, wall: w.id, at: h.slice(0, 4) }); }; /* those in a gable are found again there (pitchedRoofs) */ for (let i = 0; i < S.length - 1; i++) {
      const [a, y0] = S[i], [b, y1] = S[i + 1]; if (y0 === y1) g.wall(a, top, b, y0, holes.filter((h) => h[0] >= a && h[2] <= b && h[3] > top && (cut.add(h), true)), wall, tint); else g.quad([a, top, 0], [b, top, 0], [b, y1, 0], [a, y0 + 1e-3, 0], wall, tint, { uv: [[a, top], [b, top], [b, y1], [a, y0]] });
      g.quad([a, y0, .06], [b, y1, .06], [b, y1 + .12, 0], [a, y0 + .12, 0], "paint", lin("#4e4b49")); if (w.back) { const [t, c] = this.of(w.back.of), z = -w.back.deep; g.quad([a, y0 + .12, 0], [b, y1 + .12, 0], [b, y1 + .12, z], [a, y0 + .12, z], t, c); }
    }
    LOST(); for (const f of late) f(); this.trims(g, p, w, L); houseWall(this, g, p, w, L); return g;
  }
  pane(g, k, a, b, c, d, out, n) {
    const col = this.colour[k.frame]; if (k.dressed) { this.dressed(g, k.dressed, a, b, c - a, d - b); g.put(sash(c - a, d - b, n % 11, col, { bar: .06 }), move(a, b, out - k.deep * .6)); return; }
    g.put(gridWindow(c - a, d - b, k.across, k.rows.length, n % 9, col, { bar: .06, rows: k.rows, tone: mul(this.colour[k.glass], .6 + n % 11 / 10) }), move(a, b, out - k.deep * .92));
    if (this.d.materials[k.glass].is !== "glass") { const [t, tint] = this.of(k.glass); g.box(a + .05, b + .02, out - k.deep * .92, c - .05, d - .05, out - k.deep * .92 + .03, t, tint, { skip: "k" }); }          // a door's leaf, or louvres
  }
  arch(g, a, c, top, out, deep, wall, tint, frame_) {
    const R = (c - a) / 2, x = a + R, y = top - R, n = Now.detail === 2 ? 10 : 5, z = out - deep, at = (t, r = R) => [x - Math.cos(t) * r, y + Math.sin(t) * r];
    for (const s of [0, 1]) for (let i = 0; i < n; i++) { const t0 = Math.PI / 2 * (s + i / n), t1 = Math.PI / 2 * (s + (i + 1) / n), p = at(t0), q = at(t1), k = s ? [c, top] : [a, top]; g.add([[...p, out], [...q, out], [...k, out]], [0, 0, 1], [p, q, k], [[0, 1, 2]], wall, tint); g.quad([...p, z], [...q, z], [...q, out], [...p, out], wall, tint); const u = at(t0, R - .07), v = at(t1, R - .07); g.quad([...u, z + .06], [...v, z + .06], [...q, z + .06], [...p, z + .06], "paint", frame_); }
  }
  // stones round a window: long and short up its sides, a low arch over it with a taller one in the middle, ears, a sill
  dressed(g, q, a, b, w, h) { g.put(surround(...this.of(q.of), q.wide, q.stones, q.out, q.arch, q.ears, +w.toFixed(3), +h.toFixed(3)), move(a, b)); }
  // of, tint: what the wall is of, for the corners round it
  round(g, x, y, out, R, k, n, of, tint) {
    const wall = this.of(k.ring.of)[0], q = k.ring.wide, clip = (v) => Math.min(Math.max(v, -1), 1), at = (a, r) => [x + r * Math.cos(a), y + r * Math.sin(a)], sq = (a) => [x + R * clip(Math.cos(a) * 1.5), y + R * clip(Math.sin(a) * 1.5)], grey = [.8, .8, .8], z = out - k.deep, c = this.colour[k.frame];
    for (let i = 0; i < 32; i++) { const a = i / 16 * Math.PI, b = (i + 1) / 16 * Math.PI, P = at(a, R * .98), e = at(b, R * .98), m = at(a, R * .98 - q), o = at(b, R * .98 - q), s = sq(a), t = sq(b); g.quad([...P, out], [...s, out], [...t, out], [...e, out], of, tint, { uv: [P, s, t, e] }); g.quad([...m, out + .03], [...P, out + .03], [...e, out + .03], [...o, out + .03], wall, grey); g.quad([...o, z], [...m, z], [...m, out + .03], [...o, out + .03], wall, grey); }
    if (k.wheel) {                                           // a rose window: a wheel of stone, with so many spokes round a hub, and a small arch between each two
      const f = z + .16, hub = R * .3, w = R * .05, bar = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [-(q[1] - p[1]) / l * w, (q[0] - p[0]) / l * w], [A, B, C, D] = [[p[0] - d[0], p[1] - d[1]], [q[0] - d[0], q[1] - d[1]], [q[0] + d[0], q[1] + d[1]], [p[0] + d[0], p[1] + d[1]]]; g.quad([...A, f], [...B, f], [...C, f], [...D, f], wall, grey, { uv: [A, B, C, D] }); g.quad([...A, z], [...B, z], [...B, f], [...A, f], wall, grey); g.quad([...C, z], [...D, z], [...D, f], [...C, f], wall, grey); }, step = 2 * Math.PI / k.wheel;
      for (let i = 0; i < k.wheel; i++) { const u = (i + .5) * step, v = u + step; bar(at(u, hub), at(u, R * .98 - q)); for (let j = 0; j < 3; j++) bar(at(u + step * j / 3, hub), at(u + step * (j + 1) / 3, hub)); const e = [0, .5, 1].map((t) => at(u + (v - u) * t, (R * .98 - q) * (t === .5 ? .97 : .8))); bar(e[0], e[1]); bar(e[1], e[2]); }
    } else { g.box(x - R, y - .035, z, x + R, y + .035, z + .09, "paint", c); g.box(x - .035, y - R, z, x + .035, y + R, z + .09, "paint", c); }
    pane(g, x - R, y - R, x + R, y + R, z, dice("round", n), 0, this.colour[k.glass]);
  }
  block(g, b, x0, x1, out) {
    const m = this.d.materials[b.of], [t, c] = this.of(b.of), [, y0, z0] = b.from, [, y1, z1] = b.to;
    if (m.finish === "standing on end" && Now.detail === 2) { const u = m.block[0]; for (let i = 0; i < Math.floor((x1 - x0) / u); i++) { const r = dice(b.of, Math.round(y0 * 100), i); g.box(x0 + i * u + .004, y0, 0, x0 + (i + 1) * u - .006, y1, out + z1 - .003 + r() * .006, t, mul(ONE, r.from(.8, 1.25)), { skip: "k", bevel: .004 }); } return; }          // bricks on end, each by itself
    g.box(x0, y0, out + z0, x1, y1, out + z1, t, c, { bevel: Math.min(.03, (y1 - y0) * .1, (z1 - z0) * .1), skip: z0 >= 0 ? "k" : "" });
  }
  rail(g, r, x0, x1, out) {
    const [t, c] = this.of(r.of), kind = this.d.materials[r.of].is, n = r.panes || 1, pr = r.profile.map(([z, y]) => [z + out, y]), o = { caps: false, cut: 2.5 };
    for (let i = 0; i < n; i++) { const e = n > 1 ? .01 : 0, W = [[x0 + (x1 - x0) * i / n + e, 0, 0], [x0 + (x1 - x0) * (i + 1) / n - e, 0, 0]]; g.sweep(pr, W, t, c, o); if (kind === "cloth" || kind === "glass") g.sweep([...pr].reverse(), W, t, mul(c, .7), o); }
    if (pr.length > 2) { const T = ears(pr); for (const [x, s] of [[x0, -1], [x1, 1]]) { const P = pr.map(([z, y]) => [x, y, z]), N = cross(sub(P[T[0][1]], P[T[0][0]]), sub(P[T[0][2]], P[T[0][0]]))[0]; g.add(P, [s, 0, 0], pr.map(([z, y]) => [y, z]), N * s > 0 ? T : T.map((q) => [q[2], q[1], q[0]]), t, c); } }
  }
  sign(g, s, at, out) { const b = s.board; if (b) g.box(at(b.from[0]), b.from[1], out, at(b.to[0]), b.to[1], out + s.out, "paint", lin(b.of), { bevel: .01, skip: "k" }); if (s.says) g.put(text(s.says, s.high, "paint", lin(s.of), .015), move(at(s.at[0]), s.at[1], out + s.out)); }
  banner(g, b, x, out) {
    const c = b.stripes.map(lin), i = b.first, Y = span(0, -1.35, 10), q = new Mesh().tube([[0, 0, 0], [0, .05, .75]], .018, "paint", 6, lin("#141617")), s = (y) => .04 * Math.sin(y * 4 + i) * -y;
    for (let j = 0; j < 9; j++) { const y1 = Y[j], y0 = Y[j + 1], k = [[s(y0), y0, .08], [s(y0), y0, .7], [s(y1), y1 + .045, .7], [s(y1), y1, .08]], col = c[(Math.floor(-y1 / 1.35 * c.length) + i) % c.length]; q.quad(...k, "plaster", col); q.quad(...k.reverse(), "plaster", col); } g.put(q, move(x, b.at[1], out + .04));
  }

  // ---- what goes on every wall of such a house, and what stands on its edge
  trims(g, p, w, L) {
    const f = p["foot of stone"], s = p["corner stones"], b = p.brackets, m = p.chimney;
    if (f) { const k = over(lin(this.d.materials[f.of].colour), STONE); roughWall(g, 0, f.from, L, f.to, [], () => k, { z: f.out, swell: .8, ...(Now.most ? { step: .05 } : {}) }); }
    if (s) { const [t, c] = this.of(s.of); for (let i = 0; i < Math.floor((s.to - s.from) / s.high); i++) { const l = s.long[i % 2], y = s.from + i * s.high; for (const [x0, x1] of [[-.05, l], [L - l, L + .05]]) g.box(x0, y + .01, -.05, x1, y + s.high - .01, s.out, t, c, { bevel: .02, skip: "k" }); } }
    if (b && (!b.on || b.on.includes(w.id))) { const n = Math.max(1, Math.round(L / b.every)), c = over(this.colour[b.of], lin("#ab9f8b")); for (let i = 0; i <= n; i++) g.put(console_(b.wide, b.high, b.out), move(.12 + (L - .24) * i / n, b.at, .08), c); }
    for (const k of w.columns || []) { const [t, c] = this.of(k.of), r = k.radius, h = k.to - k.from; g.lathe([[r * 1.25, 0], [r * 1.25, .2], [r, .25], [r * .94, h - .5], [r * .82, h - .2], [r * 1.25, h - .15], [r * 1.38, h]], t, 14, c, { at: [k.at[0], k.from, k.at[1]] }); }
    for (const k of w.arches || []) { const [t, c] = this.of(k.of), [x, y] = k.middle; g.sweep([[-.1, 0], [k.out, .02], [k.out, k.wide], [-.1, k.wide + .05]], span(0, Math.PI, 13).map((a) => [x - k.half * Math.cos(a), y + k.high * Math.sin(a), 0]), t, c, { up: [0, 0, 1] }); }
    for (const o of w.dormers || []) g.put(this.dormer(p.dormer, o), move(o.at, p.dormer.at, -p.dormer.back));
    for (const o of w.chimneys || []) { const [t, c] = this.of(m.of), [pt, pc] = this.of(m.pot), x = o.at, u = o.wide / 2, z = -m.back, y = o.top; for (const [e, y0, y1, v] of [[0, m.from, y - .05, .03], [.1, y - .25, y, .03], [.05, y - .85, y - .73, .02]]) g.box(x - u - e, y0, z - o.deep - e, x + u + e, y1, z + e, t, c, { bevel: v }); for (let i = 0; i < o.pots; i++) g.lathe([[.17, y - .05], [.14, y + .45], [.17, y + .5]], pt, 10, pc, { at: [x + (i - (o.pots - 1) / 2) * .7, 0, z - o.deep / 2] }); }
  }
  dormer(d, o) {
    const g = new Mesh(), w = o.wide, h = o.high, k = this.d.openings[d.is], [t, c] = this.of(d.of), [m, e] = this.of(d.roof), r = w / 2 + .1, A = span(0, Math.PI, 11).map((a) => [-r * Math.cos(a), h * .8 + r * .75 * Math.sin(a)]);
    g.box(-w / 2 - .22, 0, -d.deep, w / 2 + .22, h * .8, 0, t, c, { skip: "b" }); for (let i = 0; i < 10; i++) { const [x0, y0] = A[i], [x1, y1] = A[i + 1], b = h * .8 - .02; g.quad([x0, b, 0], [x1, b, 0], [x1, y1, 0], [x0, y0, 0], t, c); g.quad([x0, y0 + .1, .16], [x1, y1 + .1, .16], [x1, y1 + .1, -d.deep], [x0, y0 + .1, -d.deep], m, e); }
    g.sweep([[-.05, 0], [.13, 0], [.15, .1], [.08, .2], [-.05, .2]], A.map(([x, y]) => [x, y, 0]), t, c, { up: [0, 0, 1] }); g.put(sash(w * .86, h * .95, 2, this.colour[k.frame], { bar: .06 }), move(-w * .43, .1, k.deep));
    for (const s of [-1, 1]) { const x = s * (w / 2 + .12); g.box(x - .11, 0, 0, x + .11, h * .85, .12, t, c, { bevel: .02 }); g.box(x - .15, h * .82, 0, x + .15, h * .95, .17, t, c, { bevel: .02 }); }
    g.box(-w / 2 - .3, -.12, -.2, w / 2 + .3, 0, .2, t, c, { bevel: .02 }); if (o.finial) g.lathe([[.1, h + .55], [.16, h + .65], [.05, h + .8], [.1, h + .95], [0, h + 1.2]], t, 10, c); return g;
  }
  // a roof that's steep, and a little hollow, with a flat top
  steep(g, r, P) {
    const n = P.length, [t, c] = this.of(r.of), R = span(0, 1, 7).map((q) => [ring(P, r.out - (r.out + r.in) * q ** r.hollow), r.from + (r.to - r.from) * q]);
    for (let k = 0; k < 6; k++) { const [a, y0] = R[k], [b, y1] = R[k + 1], v0 = (y0 - r.from) * 1.13, v1 = (y1 - r.from) * 1.13; for (let i = 0; i < n; i++) { const j = (i + 1) % n, u = far(a[i], a[j]), o = far(a[i], b[i]) * .7; g.quad([a[i][0], y0, a[i][1]], [a[j][0], y0, a[j][1]], [b[j][0], y1, b[j][1]], [b[i][0], y1, b[i][1]], t, c, { uv: [[0, v0], [u, v0], [u - o, v1], [o, v1]] }); } }
    const e = r.edge, top = R[6][0], y = r.to, [m, d] = this.of(e.of); g.sweep([[-.05, y - .1], [e.out * .75, y - .06], [e.out, y + .05], [e.out * .6, y + .18], [-.4, y + .22]], P3(top), m, d, { closed: true }); g.poly(top, y + .2, ...this.of(r.top));
  }

  // a shape of its own: turned round, pulled up, a box, a ball or a pipe
  // e: how much bigger it's made on every side (m). Drawn as they are, many have their front exactly in the wall's, or in another's, and two faces in one plane flicker (explorer/twice.mjs)
  body(g, b, e = 0) {
    const low = (this.foot ??= Math.min(...this.d.parts.map((p) => p.below)));                  // what hangs over somebody's head has an underside
    const [t, c] = this.of(b.of), s = new Mesh(), n = b.sides;
    if (b.spun) { const p = b.spun.map(([r, y]) => [Math.max(r, 0), y]); if (!n) s.lathe(p, t, Math.min(16 + Math.round(Math.max(...p.map((q) => q[0])) * 4), 48), c, { smooth: 45 }); else for (let i = 0; i < n; i++) { const at = (k, [r, y]) => { const a = (k + .5) / n * Math.PI * 2; return [Math.cos(a) * r, y, -Math.sin(a) * r]; }; for (let j = 0; j < p.length - 1; j++) { const [u, v] = [p[j], p[j + 1]]; if (u[0] < .01 && v[0] < .01) continue; u[0] < .01 ? s.add([at(i, u), at(i + 1, v), at(i, v)], cross(sub(at(i + 1, v), at(i, u)), sub(at(i, v), at(i, u))).map((q, _, l) => q / (Math.hypot(...l) || 1)), [[0, 0], [1, 1], [0, 1]], [[0, 1, 2]], t, c) : s.quad(at(i, u), at(i + 1, u), at(i + 1, v), at(i, v), t, c); } } }
    else if (b.box) s.box(-b.box[0] / 2 - e, 0, -b.box[2] / 2 - e, b.box[0] / 2 + e, b.box[1] + e, b.box[2] / 2 + e, t, c, { bevel: .03, skip: b.at[1] > low + 3.5 ? "" : "b" }); else if (b.ball) s.ball([0, 0, 0], 1, t, 20, c, { squash: b.ball }); else if (b.along) s.tube(b.along.path, b.along.radius, t, 9, c);
    else if (b.cut) { const O = shut(b.cut.outline), L = O.reduce((v, p, i) => { const q = O[(i + 1) % O.length]; return v + p[0] * q[1] - q[0] * p[1]; }, 0) > 0 ? O : [...O].reverse(), h = b.cut.deep / 2 + e; for (const z of [h, -h]) for (const T of ears(L)) { const [p, q, r] = T.map((i) => L[i]), up = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) > 0, l = up === z > 0 ? [p, q, r] : [p, r, q]; s.add(l.map((v) => [...v, z]), [0, 0, Math.sign(z)], l, [[0, 1, 2]], t, c); } L.forEach((p, i) => { const q = L[(i + 1) % L.length]; s.quad([...p, h], [...p, -h], [...q, -h], [...q, h], t, c); }); }
    else { const { high, top = 1 } = b.raised, P = grown(shut(b.raised.outline), e), a = P.reduce((v, p, i) => { const q = P[(i + 1) % P.length]; return v + p[0] * q[1] - q[0] * p[1]; }, 0), L = a < 0 ? P : [...P].reverse(), m = [0, 1].map((k) => L.reduce((v, p) => v + p[k], 0) / L.length), up = L.map((p) => p.map((v, k) => m[k] + (v - m[k]) * top)); L.forEach((p, i) => { const j = (i + 1) % L.length, q = L[j]; s.quad([p[0], 0, p[1]], [q[0], 0, q[1]], [up[j][0], high, up[j][1]], [up[i][0], high, up[i][1]], t, c); }); if (top > .01) s.poly(up, high, t, c); if (b.at[1] > low + 3.5) s.poly(L, 0, t, c, { down: true }); }
    g.put(s, chain(move(...b.at), turn(b.turned || 0)));
  }

  // the whole of it, a mesh for each part, in the frame of its place
  build(scene = new Scene(), y = 0) {
    for (const p of this.d.parts) {
      const P = p.outline, g = new Mesh(), loop = shut(P);
      p.walls.forEach((w, i) => { const a = P[i], b = P[i + 1], L = far(a, b); g.put(p.storeys ? this.storeyed(p, w, L) : w.balconies ? this.balconied(p, w, L) : p.bay ? this.even(p, w, L) : this.patterned(p, w, L), frame(a, b)); });
      for (const c of p.crowns || []) this.crown(g, p.crown, P.slice(c.corners[0], c.corners[1] + 1), p.top + (c.taller || 0), c.balls || []);
      const e = p.eave; if (e) { const [t, c] = this.of(e.of), h = e.at, o = e.out; g.sweep([[0, h], [o - .1, h + .02], [o, h + .06], [o, h + .3], [o - .15, h + .36], [0, h + e.high]], P3(P), t, c, { caps: false }); g.poly(P.slice(0, -1), h, t, c, { down: true }); }
      for (const q of p.ledges || []) for (const [way, closed] of stretches(this.d, p, q, loop, loop.length < P.length)) g.sweep(q.profile, P3(way), ...this.of(q.of), { closed, caps: !closed && way !== loop, smooth: 25, cut: 3 }); /* in short lengths: with both ends inside the houses next door it would be as dark as in there all along */ pitchedRoofs(this, g, p); if (p["steep roof"]) this.steep(g, p["steep roof"], loop);
      const yards = p.courtyards || []; for (const y of yards) y.walls.forEach((w, i) => { const a = y.outline[i], b = y.outline[i + 1]; g.put(this.patterned(p, w, far(a, b)), frame(a, b)); }); for (const [i, b] of (p.bodies || []).entries()) this.body(g, b, .01 + .005 * (i % 4));
      for (const r of p.roofs) g.poly(r.corners ? [...r.corners.map((i) => P[i]), ...(r.and || [])] : p.bay ? P.slice(0, -1) : yards.length ? holed(loop, yards.map((y) => shut(y.outline))) : loop, r.at, ...this.of(r.of));
      const k = p["back of tower"]; if (k) { const [i, j] = k.corners, m = new Mesh().wall(0, k.from, far(P[i], P[j]), k.to, [], this.of(k.of)[0]); g.put(m, frame(P[j], P[i])); g.put(m, frame(P[i], P[j])); }
      for (const f of p["glass floors"]) this.glassFloor(g, f); scene.add(`${this.d.id}/${p.id}`, g, move(0, y), "house");
    }
    return scene;
  }
}

const weave = shared("weave", (arm, thick, out) => new Mesh().box(-arm / 2, -thick / 2, 0, arm / 2, thick / 2, out, "stone", ONE, { bevel: .008, skip: "k" })), bead = shared("bead", (r, m) => new Mesh().ball([0, 0, 0], r, m, 6));
const bracket = shared("bracket", (b, t) => { const m = new Mesh().box(-b.wide / 2, b.from, .1, b.wide / 2, b.to, b.out, t, ONE, { bevel: .03, skip: "kt" }), c = b.cap; if (Now.detail === 2) m.box(-c.wide / 2, b.to - c.high, .1, c.wide / 2, b.to, c.out, t, ONE, { skip: "kt" }); return m; });
const surround = shared("surround", (t, c, s, n, out, arch, ears_, w, h) => {
  const g = new Mesh(), box = (x0, y0, z0, x1, y1, z1, bevel = .012) => g.box(x0, y0, z0, x1, y1, z1, t, c, { skip: "k", bevel }), f = (e) => h + .02 + arch * (1 - e * e), X = (e) => w / 2 + e * (w / 2 + s + .1), v = span(-1, 1, n + 1);
  for (let y = 0, i = 0; y < h - .3; i++) { const u = .3 + .02 * (i % 2), l = s + (i % 2 ? .1 : 0); for (const [x0, x1] of [[-l, 0], [w, w + l]]) box(x0, y, 0, x1, Math.min(y + u, h) - .008, out * .9); y += u; }
  for (let i = 0; i < n; i++) { const key = i === n >> 1 ? .07 : 0; box(X(v[i]) + .004, f(v[i]) - .16, 0, X(v[i + 1]) - .004, f((v[i] + v[i + 1]) / 2) + .24 + key, out * 1.25 + key * .7); }
  for (const [x0, x1] of [[-s - ears_, 0], [w, w + s + ears_]]) box(x0, h - .3, 0, x1, h - .01, out * 1.25); box(-s - .06, -.17, 0, w + s + .06, 0, out * 2, .02); return g;
});
