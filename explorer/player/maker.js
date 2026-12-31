// A worker: makes shapes from descriptions, and gives each corner its light. It knows tiles and things in them; what it hands back is only numbers for the chip.
import { MATS, Mesh, Now, dice, lin } from "../../engine/kit/mesh.js";
import { letters, rock } from "../../engine/kit/pieces.js";
import { at, lend, open } from "../../engine/light/field.js"; import { open as openFar } from "../../engine/distance/read.js"; import { make as makeFar } from "../../engine/distance/draw.js";
import { height } from "../../engine/height.js";
import { buildings, cut, face, floors, ground, lines, walls } from "../things.js"; import { outline } from "./map.js";
import { shape } from "../grow.js";
import { toonHouse, toonRest } from "../toon.js";

export const STRIDE = 36, CELL = 24;                       // bytes a corner: place 3 f32, uv 2 f32 (repeats), normal 2 i16, colour and paint 4 u8 (roots of a quarter), light 3 u8 (roots of 1/24) and how open 1 u8, material and sort 4 u8
let K = null, layer = new Map(); const tiles = new Map(), made = new Map(), say = (m, t = []) => postMessage(m, t);
const SORT = { wire: 7, glass: 1, blind: 2, leaf: 3, front: 4, "ground water": 6 }, clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);

// a mesh as numbers for the chip, cut into pieces: cell(x, z) says which piece a triangle belongs to, by its middle
// light where nobody worked any out: an open field, a little brighter where the sun comes from
const field = (a, b, c, out) => { const u = .5 + .5 * b, s = Math.max(a * K.sun[0] + b * K.sun[1] + c * K.sun[2], 0); out[0] = 7.7 * u + (1 - u) * 3.6 + s * 3.4; out[1] = 11 * u + (1 - u) * 3.7 + s * 2.6; out[2] = 16 * u + (1 - u) * 3.3 + s * 1.7; return true; };
// rows of numbers that are used again and again, and only grow
const SKY = [7.7, 11, 16], ROWS = [new Int32Array(0), new Int32Array(0)], scratch = (i, n) => { if (ROWS[i].length < n) { ROWS[i].buffer.transfer?.(0); ROWS[i] = new Int32Array(Math.ceil(n * 1.3)); } return ROWS[i]; }, once = (g, ...a) => { const p = pack(g, ...a); g.gone(); return p; }, flat = (g) => { const f = g.flat(); g.gone(); return f; };
// the light that falls on the ground of a tile from above: a sheet with a dot every 2 m
function soft(q) {
  const t = q.t;
    const n = t.size / 2 + 1, land = height(t.heights), F = floors(t), h = (x, z) => F.flat(x, z) ?? land(x, z), o = new Uint8Array(n * n * 4), c = [0, 0, 0], lost = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = t.corner[0] + i * 2, z = t.corner[1] + j * 2, k = (j * n + i) * 4; if (at(q.light, x, Math.max(h(x, z), t.water ?? -99) + .15, z, 0, 1, 0, c) && c[1] > .4) { /* darker than that is inside something, never out of doors */ for (let w = 0; w < 3; w++) o[k + w] = clamp(Math.sqrt(c[w] / 24) * 255 + .5); o[k + 3] = 255; } else lost.push(k); }
    // under houses there's none: take what's beside them, or their walls would get a dark foot
    for (let r = 0; r < 6 && lost.length; r++) { const now = lost.splice(0), had = o.slice(); for (const k of now) { let s = [0, 0, 0], m = 0; for (const d of [-4, 4, -4 * n, 4 * n]) if (had[k + d + 3]) { m++; for (let w = 0; w < 3; w++) s[w] += had[k + d + w]; } if (m) { for (let w = 0; w < 3; w++) o[k + w] = s[w] / m; o[k + 3] = 255; } else lost.push(k); } }
    return { side: n, data: o };
}
function pack(g, light, cell = null, want = null) {
  const by = new Map(), v = g.v, t = g.t, out = [0, 0, 0], two = [0, 0, 0];
  for (let k = 0; k < g.k; k++) { let c = 0; if (cell) { const [a, b, d] = [t[k * 3] * 12, t[k * 3 + 1] * 12, t[k * 3 + 2] * 12]; c = cell((v[a] + v[b] + v[d]) / 3, (v[a + 2] + v[b + 2] + v[d + 2]) / 3); if (want && !want.includes(c)) continue; } let l = by.get(c); if (!l) by.set(c, l = []); l.push(k); }
  const slate = MATS.indexOf("slate"), parts = [], to = scratch(0, g.n).fill(-1, 0, g.n), from = scratch(1, g.n * 2), names = MATS.map((n) => [layer.get(n === "blind" ? "glass" : n === "front" || n === "wire" ? "plaster" : n.replace("ground ", "")) ?? 0, SORT[n] || (n.startsWith("ground ") ? 5 : 0)]), m1 = names.map(([l, s]) => (s === 4 ? 1 : 1 / (K.mats[l]?.metres || 1)));
  for (const [cell_, list] of by) {
    let n = 0; const I = new Uint32Array(list.length * 3); let q = 0; for (const k of list) for (let e = 0; e < 3; e++) { const c = t[k * 3 + e]; if (to[c] < 0) { from[n * 2] = c; from[n * 2 + 1] = g.m[k]; to[c] = n++; } I[q++] = to[c]; }
    const b = new ArrayBuffer(n * STRIDE), f = new Float32Array(b), s = new Int16Array(b), u = new Uint8Array(b), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < n; i++) {
      const c = from[i * 2], j = c * 12, M = from[i * 2 + 1], o = i * 9, x = v[j], y = v[j + 1], z = v[j + 2], a = v[j + 3], d = v[j + 4], e = v[j + 5]; to[c] = -1; f[o] = x; f[o + 1] = y; f[o + 2] = z; f[o + 3] = v[j + 6] * m1[M]; f[o + 4] = v[j + 7] * m1[M]; if (x < lo[0]) lo[0] = x; if (x > hi[0]) hi[0] = x; if (y < lo[1]) lo[1] = y; if (y > hi[1]) hi[1] = y; if (z < lo[2]) lo[2] = z; if (z > hi[2]) hi[2] = z;
      const h = Math.abs(a) + Math.abs(d) + Math.abs(e) || 1; let p = a / h, r = e / h; if (d < 0) { const p0 = p; p = (1 - Math.abs(r)) * (p0 >= 0 ? 1 : -1); r = (1 - Math.abs(p0)) * (r >= 0 ? 1 : -1); } s[o * 2 + 10] = p * 32767; s[o * 2 + 11] = r * 32767;
      const B = o * 4 + 24; for (let w = 0; w < 3; w++) u[B + w] = clamp(Math.sqrt(Math.min(v[j + 8 + w], 4) / 4) * 255 + .5); u[B + 3] = clamp(v[j + 11] * 255 + .5);
      if (light) { if (!(light === "open" ? field(a, d, e, out) : at(light, x, g.dry > y ? g.dry : y, z, a, d, e, out))) { out[0] = out[1] = out[2] = 4; } if (light !== "open" && out[1] < .5 && at(light, x + a * .7, (g.dry > y ? g.dry : y) + d * .7, z + e * .7, a, d, e, two) && two[1] > out[1]) for (let w = 0; w < 3; w++) out[w] = two[w]; /* a thin ledge takes its light from inside the wall it's on: a step further out is what it sees */ if (d > .4 && M === slate) for (let w = 0; w < 3; w++) out[w] = Math.max(out[w], SKY[w] * .3); /* a roof sees some of the sky, also where the nearest light that's known is that of the attic */ for (let w = 0; w < 3; w++) u[B + 4 + w] = clamp(Math.sqrt(out[w] / 24) * 255 + .5); u[B + 7] = 255; } else { u[B + 4] = g.girth?.[c] !== undefined ? Math.min(Math.sqrt(g.girth[c]) * 255, 254) : 255; u[B + 5] = u[B + 6] = 255; u[B + 7] = g.open ? g.open[c] : 255; }
      u[B + 8] = names[M][0]; u[B + 9] = names[M][1]; } parts.push({ cell: cell_, lo, hi, n, k: I.length, v: b, i: I.buffer }); }
  return parts;
}
const send = (job, parts, more = {}) => say({ job, parts, ...more }, parts.flatMap((p) => [p.v, p.i]));

// the ground's pictures: three grey ones, one above the other, back to three colours
async function picture(bytes) { const im = await createImageBitmap(new Blob([bytes]), { colorSpaceConversion: "none", premultiplyAlpha: "none" }), w = im.width, h = im.height / 3, c = new OffscreenCanvas(w, im.height), x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, w, im.height).data, o = new Uint8Array(w * h * 4); for (let i = 0; i < w * h; i++) { o[i * 4] = d[i * 4]; o[i * 4 + 1] = d[(i + w * h) * 4]; o[i * 4 + 2] = d[(i + 2 * w * h) * 4]; o[i * 4 + 3] = 255; } return { side: w, data: o }; }

// the city as it's seen from afar: its file, opened once by each worker for each hand
let CITY = null, shown = null; async function city(toon) { if (shown?.toon === toon) return shown.far; const far = await openFar(CITY.file, toon ? {} : { sun: K.sun }); far.toon = toon; shown = { toon, far, tint: null }; return far; }
// The words on the ground have one colour each, but no two lawns or streets do: so each patch of 20 m gets its own colour from the picture of the ground (tint.py)
function tinted(far, name, m) {
  const { side: [W, D], data, west, north, every } = CITY.colours, S = m.side, [x0, z0] = far.corner(name), G = far.tile(name).ground, n = 20, step = S / n, k = new Float32Array(n * n * 3).fill(1), C = new Uint8Array(data), mean = PAINTS;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const s = [0, 0, 0]; let c = 0; for (let b = Math.floor(j * step); b < Math.floor((j + 1) * step); b++) for (let a = Math.floor(i * step); a < Math.floor((i + 1) * step); a++) { const p = mean[G[b * S + a]]; if (!p) continue; for (let e = 0; e < 3; e++) s[e] += p[e]; c++; } if (c < 12) continue; const u = Math.round((x0 + (i + .5) * n - west) / every - .5), v = Math.round((z0 + (j + .5) * n - north) / every - .5); if (u < 0 || v < 0 || u >= W || v >= D) continue; const o = (v * W + u) * 4; for (let e = 0; e < 3; e++) k[(j * n + i) * 3 + e] = Math.max(.6, Math.min(1.7, (C[o + e] / 255) ** 2.2 * .85 / (s[e] / c))); }
  const o = m.data, R = new Float32Array(3); for (let b = 0; b < S; b++) { const v = Math.max(0, Math.min(n - 1.001, b / step - .5)), j = v | 0, t = v - j; for (let a = 0; a < S; a++) { const u = Math.max(0, Math.min(n - 1.001, a / step - .5)), i = u | 0, r = u - i, q = (j * n + i) * 3, d = (b * S + a) * 4; if (!o[d + 3]) continue; for (let e = 0; e < 3; e++) { R[e] = (k[q + e] * (1 - r) + k[q + 3 + e] * r) * (1 - t) + (k[q + n * 3 + e] * (1 - r) + k[q + n * 3 + 3 + e] * r) * t; o[d + e] = clamp(o[d + e] * R[e] ** .4545 + .5); } } }
  return m;
}
let PAINTS = [];
const DO = {
  // file: the city from afar. colours: what each 20 m of it look like
  afar(m) { CITY = m; },
  async marks(m) { const far = await city(m.toon), o = {}; for (const id of far.marks) o[id] = far.mark(id); say({ job: m.job, marks: o }, Object.values(o).flatMap((q) => [q.P.buffer, q.N.buffer, q.C.buffer])); },
  async distant(m) { const far = await city(m.toon), q = makeFar(far, m.name, m.paint, m.soil), out = [q.fine.V, q.fine.I.buffer, q.plain.V, q.plain.I.buffer, ...q.lie.flatMap((l) => [l.V.buffer, l.I.buffer])]; if (!m.toon) { PAINTS = m.paint.map((p, i) => (far.head.soil[i] === "water" ? null : p)); q.soil.side = Math.sqrt(q.soil.data.length / 4); tinted(far, m.name, q.soil); } say({ job: m.job, made: q }, [...new Set([...out, q.soil.data.buffer])].filter((b) => b.byteLength)); },
  kit(m) { K = m.kit; layer = new Map(K.mats.map((q, i) => [q.name, i])); layer.set("ground", 255); rock({ ...K.rock, high: new Uint8Array(m.rock) }); letters(K.letters); },
  // unpacks a tile, for all: what's in it, its light and pictures
  async open(m) { const [light, land] = await Promise.all([open(m.light), m.land && picture(m.land)]); say({ job: m.job, light: lend(light), land }, land ? [land.data.buffer] : []); },
  // the same tile with a finer light
  light(m) { const q = tiles.get(m.tile); if (q) q.light = m.light; },
  shade(m) { const s = soft(tiles.get(m.tile)); say({ job: m.job, soft: s }, [s.data.buffer]); },
  tile(m) { tiles.set(m.tile.tile, { t: m.tile, light: m.light, ground: m.ground, things: new Map(buildings(m.tile, K.types).map((b) => [b.id, b])) }); },
  clear() { for (const g of made.values()) g.gone(); made.clear(); },
  forget(m) { tiles.delete(m.tile); for (const k of made.keys()) if (k.startsWith(`${m.tile}/`)) made.delete(k); },
  building(m) {
    const q = tiles.get(m.tile), b = q.things.get(m.id), key = `${m.tile}/${m.id}/${m.level}${m.toon ? " toon" : ""}`; let g = made.get(key); if (g) made.delete(key); else if (m.toon) g = m.id === "rest" ? toonRest(q.t, q.ground, K.types, K.kinds, m.level) : toonHouse(q.t, m.id, K.types, m.level); else { Now.detail = m.level; g = flat(b.make()); g = cut(g, m.level ? 4 : 10); }
    // big ones come a few cells at a time, so their shape is kept for a while
    if (m.level && g.k > 20000) { made.set(key, g.snug()); let sum = 0; for (const x of made.values()) sum += x.k; for (const [k, x] of made) { if (sum < 25e4 || k === key) break; made.delete(k); sum -= x.k; x.gone(); } }
    const wide = m.level ? CELL : 80; send(m.job, pack(g, q.light, m.level || m.id === "rest" ? (x, z) => Math.floor(x / wide) * 4096 + Math.floor(z / wide) : null, m.cells)); if (!made.has(key)) g.gone();
  },
  // the ground, in squares of 80 m, and the light that falls on it from above as a sheet of its own, a dot every 2 m
  ground(m) {
    const q = tiles.get(m.tile), t = q.t, s = soft(q), parts = once(ground(t, q.ground), "open", (x, z) => Math.floor(x / 80) * 4096 + Math.floor(z / 80)); say({ job: m.job, parts, soft: s }, [...parts.flatMap((p) => [p.v, p.i]), s.data.buffer]);
  },
  // where grass grows in one square of 4 m: [x, y, z, turned and how tall], in no order, so that whoever wants fewer takes the first ones
  blades(m) {
    const q = tiles.get(m.tile), t = q.t, S = 4, W = t.size * S; if (!q.lawn) { const L = q.lawn = new Uint8Array(W * W), H = t.size / 2 * S, R = q.rises = [null]; for (const [of, rise, level, , n, k, from] of t.areas) { if (of !== "grass") continue; const key = `${rise} ${level}`; let w = R.findIndex((r) => r?.key === key); if (w < 0) w = R.push({ key, rise, level }) - 1; if (w > 255) continue; const P = new Int16Array(q.ground, from, n * 2), T = new Uint16Array(q.ground, from + n * 4, k), at = (i) => [P[i * 2] / 50 * S + H, P[i * 2 + 1] / 50 * S + H]; for (let i = 0; i < k; i += 3) { const a = at(T[i]), b = at(T[i + 1]), c = at(T[i + 2]), e = (p, q, x, y) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]), s = Math.sign(e(a, b, ...c)) || 1; for (let y = Math.max(Math.ceil(Math.min(a[1], b[1], c[1]) - .5), 0); y < Math.min(Math.max(a[1], b[1], c[1]), W); y++) for (let x = Math.max(Math.ceil(Math.min(a[0], b[0], c[0]) - .5), 0); x < Math.min(Math.max(a[0], b[0], c[0]), W); x++) if (e(a, b, x + .5, y + .5) * s >= 0 && e(b, c, x + .5, y + .5) * s >= 0 && e(c, a, x + .5, y + .5) * s >= 0) L[y * W + x] = w; } }
      // the lawn goes on under the curb, but nothing grows there
      for (const c of t.kerbs) for (let i = 1; i < c.way.length; i++) { const [a, b] = [c.way[i - 1], c.way[i]], m = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .15) || 1; for (let j = 0; j <= m; j++) { const X = (a[0] + (b[0] - a[0]) * j / m - t.corner[0]) * S, Z = (a[1] + (b[1] - a[1]) * j / m - t.corner[1]) * S; for (let y = Math.floor(Z - .95); y <= Z + .95; y++) for (let x = Math.floor(X - .95); x <= X + .95; x++) if (x >= 0 && y >= 0 && x < W && y < W && Math.hypot(x + .5 - X, y + .5 - Z) < .95) L[y * W + x] = 0; } } }
    const h = height(t.heights), r = dice("grass", m.x, m.z), n = 16 * 200, o = new Float32Array(n * 4); let k = 0; for (let i = 0; i < n; i++) { const x = (m.x + r()) * 4, z = (m.z + r()) * 4, u = Math.floor((x - t.corner[0]) * S), v = Math.floor((z - t.corner[1]) * S), a = r(), b = r(); if (u < 0 || v < 0 || u >= W || v >= W || !q.lawn[v * W + u]) continue; const w = q.rises[q.lawn[v * W + u]]; o.set([x, (w.level ?? h(x, z)) + w.rise, z, Math.floor(a * 63) + .3 + .65 * b], k * 4); k++; }
    const d = o.slice(0, k * 4); say({ job: m.job, n: k, at: d }, [d.buffer]);
  },
  walls(m) { const q = tiles.get(m.tile); const g = flat(walls(q.t)); g.dry = (q.t.water ?? -99) + .6; /* no light was worked out under water, where a wall has its foot */ send(m.job, once(g, q.light, (x, z) => Math.floor(x / 80) * 4096 + Math.floor(z / 80))); },
  lines(m) { const q = tiles.get(m.tile); send(m.job, once(flat(lines(q.t, K.types)), q.light, (x, z) => Math.floor(x / 80) * 4096 + Math.floor(z / 80))); },
  // the city in its simplest form, a piece for each tile: that's what's seen where a tile isn't there. And the hills across the water
  around(m) {
    const A = m.around, L = A.land, W = L.rows[0].length, h = new Mesh(), cell = (x, z) => (Math.floor((x - K.first[0]) / K.size) + 100) * 1000 + Math.floor((z - K.first[1]) / K.size) + 100, by = new Map(), at = (x, z) => { const c = cell(x, z); let q = by.get(c); if (!q) by.set(c, q = new Mesh()); return q; }, cols = (A.walls || []).map(lin), C = new Uint8Array(m.colours.data), S = m.colours.side;
    const mine = new Set(A.houses ? [] : m.tiles.map((n) => { const [i, k] = n.split("_").map(Number); return (i + 100) * 1000 + k + 100; })); /* those that the distance has */ for (const [y0, y1, ridge, w, ...p] of A.houses || []) { const P = []; for (let i = 0; i < p.length; i += 2) P.push([p[i], p[i + 1]]); const g = at(...P[0]), c = cols[w], n = Math.max(1, Math.round((y1 - y0) / 3.3)); P.forEach((a, i) => { const b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > .4) face(g, a, b, y0, y1, Math.floor((l - .8) / 2.9), n, c, .2, 3); }); if (ridge) { const o = P.reduce((s, q) => [s[0] + q[0] / P.length, s[1] + q[1] / P.length], [0, 0]); P.forEach((a, i) => { const b = P[(i + 1) % P.length]; g.quad([a[0], y1, a[1]], [b[0], y1, b[1]], [o[0], ridge, o[1]], [o[0], ridge, o[1]], "slate"); }); } else g.poly(P, y1, "concrete", [.45, .45, .45]); }
    for (let j = 0; j < L.rows.length; j++) for (let i = 0; i < W; i++) { const y = L.rows[j][i], q = (Math.min(j, S[1] - 1) * S[0] + Math.min(i, S[0] - 1)) * 4, dx = L.rows[j][Math.min(i + 1, W - 1)] - L.rows[j][Math.max(i - 1, 0)], dz = L.rows[Math.min(j + 1, L.rows.length - 1)][i] - L.rows[Math.max(j - 1, 0)][i], l = Math.hypot(dx, 40, dz); h.corner([L.west + i * 20, y, L.north + j * 20], [-dx / l, 40 / l, -dz / l], (L.west + i * 20), (L.north + j * 20), [0, 1, 2].map((k) => ((C[q + k] / 255) ** 2.2) * .85), 0); }
    const M = MATS.length && MATS.indexOf("plaster") >= 0 ? MATS.indexOf("plaster") : (h.box(0, -99, 0, 0, -99, 0, "plaster"), MATS.indexOf("plaster")); for (let j = 0; j < L.rows.length - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i; if (Math.max(L.rows[j][i], L.rows[j][i + 1], L.rows[j + 1][i], L.rows[j + 1][i + 1]) < -1.5) continue; if (mine.size && mine.has(cell(L.west + i * 20 + 10, L.north + j * 20 + 10))) continue; h.tri(a, a + W + 1, a + 1, M); h.tri(a, a + W, a + W + 1, M); }
    const far = new Mesh(); [[4600, 60, "#5f7264"], [9000, 260, "#7f9199"], [16000, 720, "#9dafbd"]].forEach(([d, high, c], q) => { const T = [], B = []; for (let i = 0; i < 160; i++) { const a = (170 + 230 * i / 159) * Math.PI / 180, y = high * Math.min(i / 26, (159 - i) / 26, 1) ** 1.5 * (.45 + .3 * Math.sin(a * 5 + q) + .16 * Math.sin(a * 13 + 2 * q) + .08 * Math.sin(a * 31 + q) + .04 * Math.sin(a * 67)); T.push([d * Math.sin(a) - 600, y, -d * Math.cos(a) - 500]); B.push([d * Math.sin(a) - 600, -30, -d * Math.cos(a) - 500]); } far.grid([B, T], "plaster", lin(c)); });
    // a cartoon has no pictures of trees: there each is a lump of its colour, eight triangles
    if (m.toon && A.trees) { const up = height(L), T = A.trees; for (let i = 0; i < T.length; i += 5) { const [x, z, tall, rad, kind] = T.slice(i, i + 5), g = at(x, z), c = m.toon[kind] || m.toon[0], y = up(x, z), R = Math.max(rad, 1.2), low = y + tall * .18, mid = y + tall * .58, a = i * .7, o = g.n; for (const [dx, dy, dz] of [[0, 1, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, -1, 0]]) { const u = dx * Math.cos(a) - dz * Math.sin(a), w = dx * Math.sin(a) + dz * Math.cos(a); g.corner([x + u * R, dy > 0 ? y + tall : dy < 0 ? low : mid, z + w * R], [u, dy || .25, w], 0, 0, c, 0); } for (let k = 1; k < 5; k++) { const n = k % 4 + 1; g.tri(o, o + n, o + k, M); g.tri(o + 5, o + k, o + n, M); } } }
    // where the described city ends: a broken line on the ground, all round. Low, so that it's no wall
    const rim = new Mesh(), lie = height(L), mark = lin("#e0a02b"); for (const w of outline({ tiles: m.tiles, first: K.first, size: K.size })) w.forEach((a, i) => { const b = w[(i + 1) % w.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; for (let s = 3; s + 14 < l; s += 24) for (let j = 0; j < 14; j += 7) { const e = [s + j, s + j + 7].map((d) => { const x = a[0] + u[0] * d, z = a[1] + u[1] * d; return [x, Math.max(lie(x, z), 0) + .9, z]; }), o = [-u[1] * .8, u[0] * .8], c = (p, k, y) => [p[0] + o[0] * k, p[1] + y, p[2] + o[1] * k], [p, q] = e; rim.quad(c(p, 1, 0), c(q, 1, 0), c(q, -1, 0), c(p, -1, 0), "plaster", mark); for (const k of [1, -1]) rim.quad(...(k > 0 ? [c(p, k, -3), c(q, k, -3), c(q, k, 0), c(p, k, 0)] : [c(q, k, -3), c(p, k, -3), c(p, k, 0), c(q, k, 0)]), "plaster", mark); } });
    send(m.job, [...[...by].flatMap(([c, g]) => once(g, "open", () => c)), ...once(rim, "open", (x, z) => -1 - (Math.floor(x / 1600) + 50) * 100 - Math.floor(z / 1600) - 50), ...once(h, "open", cell), ...once(far, "open")]);
  },
  shape(m) { send(m.job, shapeOf(m.name, m.detail)); },
  // the light where each of many things stands: from six sides, over its foot by `up`
  stand(m) { const { light } = tiles.get(m.tile), n = m.at.length / 3, o = new Uint8Array(n * 24), low = new Float32Array(n), half = new Float32Array(n), c = [0, 0, 0], S = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0], [0, -1, 0], [0, 0, -1]]; for (let i = 0; i < n; i++) S.forEach((d, k) => { if (!at(light, m.at[i * 3], m.at[i * 3 + 1], m.at[i * 3 + 2], ...d, c)) c.fill(4); for (let w = 0; w < 3; w++) o[i * 24 + k * 4 + w] = clamp(Math.sqrt(c[w] / 24) * 255 + .5); o[i * 24 + k * 4 + 3] = 255; });
    // at its foot and in its middle, against over its top: light from the sides and above, as nothing there looks down
    for (let i = 0; i < n; i++) { const q = [0, 0, 0]; [m.at[i * 3 + 1], m.foot[i], m.mid[i]].forEach((y, w) => S.forEach((d, k) => { if (k !== 4 && at(light, m.at[i * 3], y, m.at[i * 3 + 2], ...d, c)) q[w] += c[0] + c[1] + c[2]; })); low[i] = q[0] && q[1] ? Math.min(q[1] / q[0], 1.3) : 1; half[i] = q[0] && q[2] ? Math.min(q[2] / q[0], 1) : 1; } say({ job: m.job, six: o, low, half }, [o.buffer, low.buffer, half.buffer]); },
};
if (typeof self !== "undefined" && self.postMessage && !self.document) self.onmessage = async (e) => { try { await DO[e.data.do](e.data); } catch (x) { say({ job: e.data.job, wrong: `${e.data.do} ${e.data.id || e.data.name || e.data.tile?.tile || ""}: ${x.stack || x}` }); } };
// one shape of its own. What a crown knows about each corner (`open`) goes with the mesh it's in, so that one mustn't be copied
export const shapeOf = (name, detail) => { const g = shape(name, detail); return once(g.copies.length ? flat(g) : g, null); };
export { pack, DO };
