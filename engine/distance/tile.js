// THE DISTANCE: a place as it's seen from far off, from a hill, a valley, down a long street or out of the air. All tiles in one file of a few MB, each packed by itself.
// tile(c, T): one walk that writes T or reads it (coder.js). T: { heights, ground, trees, parts, bridges }, in whole steps from the tile's north-west corner:
//   heights  33 x 33, 12.5 m apart, in steps of UP (.2 m). ground  SIDE x SIDE of SOIL's numbers, 2 m a dot, row by row from the north-west
//   trees    [x, z in half metres, how high in half metres, crown radius in quarter metres, kind (its number in the head's list)]
//   parts    of buildings: { ring: [x, z, ...] in steps of FLAT (.25 m), round as in the descriptions, low, high in UP, wall, toon (two colours: as it is, and as the cartoon paints it), top, toptoon (the roof's), roofs: [{ is, ring, eave, ridge, along: [x, z, x, z], out }], rows: [storey in UP, how far apart windows are in FLAT, how wide and how high one is in 16ths of those (0: none), how high the first sill is over `low` in UP] }
//   bridges  { way: [x, z, ...] in half metres, y: heights in UP, wide in FLAT, road in FLAT }
import { NUM, chances, num, pick } from "../kit/coder.js";
export const SIDE = 200, GRID = 33, UP = .2, FLAT = .25, SOIL = ["grass", "road", "sidewalk", "driveway", "path", "parking lot", "paving", "earth", "gravel", "water", "dock", "rubber"], ROOFS = ["gable", "hip", "shed"];
export function tile(c, T) {
  const w = c.writes, o = w ? T : { heights: new Int16Array(GRID * GRID), ground: new Uint8Array(SIDE * SIDE), trees: [], parts: [], bridges: [] };
  { // heights: the difference from what the three before it would make
    const p = chances(NUM * 3), H = o.heights; let was = 0; for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) { const k = j * GRID + i, a = i ? H[k - 1] : 0, b = j ? H[k - GRID] : 0, g = i && j ? a + b - H[k - GRID - 1] : i ? a : b, d = num(c, p, Math.min(was, 2) * NUM, w ? H[k] - g : 0); H[k] = g + d; was = Math.abs(d); } }
  { // ground: is it as to the west, as to the north, as north-east, or something else
    const p = chances(64 * 4, 5), q = chances(16 * 16), G = o.ground, S = SIDE, n = [0, 0, 0, 0]; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const k = y * S + x, W = x ? G[k - 1] : y ? G[k - S] : 0, N = y ? G[k - S] : W, NW = x && y ? G[k - S - 1] : N, NE = y && x < S - 1 ? G[k - S + 1] : N, WW = x > 1 ? G[k - 2] : W, NN = y > 1 ? G[k - 2 * S] : N, s = ((W === N) | (N === NW) << 1 | (N === NE) << 2 | (W === WW) << 3 | (N === NN) << 4 | (W === NW) << 5) * 4; let v = G[k];
      if (c.bit(p, s, w ? +(v === W) : 0)) v = W; else if (N !== W && c.bit(p, s + 1, w ? +(v === N) : 0)) v = N; else if (NE !== W && NE !== N && c.bit(p, s + 2, w ? +(v === NE) : 0)) v = NE; else v = pick(c, q, W * 16, 4, v); G[k] = v; } void n; }
  { // trees, by squares of 25 m
    const p = chances(NUM * 6), t = chances(64 * 6), L = o.trees; for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) { const l = w ? L.filter((q) => Math.min(q[0] / 50 | 0, 15) === x && Math.min(q[1] / 50 | 0, 15) === z).sort((a, b) => a[1] - b[1] || a[0] - b[0]) : null, n = num(c, p, 0, w ? l.length : 0); let lz = 0, h = 16, r = 12, kind = 0; for (let i = 0; i < n; i++) { const q = w ? l[i] : [0, 0, 0, 0, 0]; lz += num(c, p, NUM, w ? q[1] - z * 50 - lz : 0); q[1] = lz + z * 50; q[0] = x * 50 + pick(c, t, 0, 6, q[0] - x * 50); h += num(c, p, NUM * 2, w ? q[2] - h : 0); q[2] = h; r = Math.round(h * .5) + num(c, p, NUM * 3, w ? q[3] - Math.round(h * .5) : 0); q[3] = r; kind = pick(c, t, 64 + (kind === 0 ? 0 : 64), 6, q[4]); q[4] = kind; if (!w) L.push(q); } } }
  { // buildings
    const p = chances(NUM * 24), b = chances(64), nine = [0, 0, 0, 0].map(() => chances(1024)), n = num(c, p, 0, o.parts.length), last = { x: 0, z: 0, low: 0, rows: [15, 10, 5, 7, 8] }, H = o.heights, lie = (x, z) => H[Math.min(Math.max(Math.round(z * FLAT / 12.5), 0), GRID - 1) * GRID + Math.min(Math.max(Math.round(x * FLAT / 12.5), 0), GRID - 1)];
    // corners: each from the one before. Rings of houses are mostly boxes, so the fourth corner is guessed
    const ring = (R, at, k) => { const m = num(c, p, NUM * k, w ? R.length / 2 - 4 : 0) + 4, O = w ? R : new Array(m * 2); for (let i = 0; i < m; i++) for (let a = 0; a < 2; a++) { const g = !i ? at[a] : i < 3 ? O[i * 2 - 2 + a] : O[i * 2 - 2 + a] - O[i * 2 - 4 + a] + O[i * 2 - 6 + a]; O[i * 2 + a] = g + num(c, p, NUM * (k + (i === 0 ? 1 : i < 3 ? 2 : 3)), w ? R[i * 2 + a] - g : 0); } return O; };
    for (let i = 0; i < n; i++) { const q = w ? o.parts[i] : {}; q.ring = ring(q.ring, [last.x, last.z], 1); last.x = q.ring[0]; last.z = q.ring[1]; const g = lie(last.x, last.z); q.low = g + num(c, p, NUM * 5, w ? q.low - g : 0); q.high = q.low + num(c, p, NUM * 6, w ? q.high - q.low : 0);
      ["wall", "toon", "top", "toptoon"].forEach((k, j) => { q[k] = pick(c, nine[j], 0, 10, q[k]); });
      const R = w ? q.rows : [0, 0, 0, 0, 0]; for (let j = 0; j < 5; j++) R[j] = last.rows[j] + num(c, p, NUM * (j < 3 ? 7 + j : 17 + j), w ? R[j] - last.rows[j] : 0); q.rows = last.rows = R;
      const m = num(c, p, NUM * 10, w ? q.roofs.length : 0); if (!w) q.roofs = []; for (let j = 0; j < m; j++) { const r = w ? q.roofs[j] : {}; r.is = pick(c, b, 0, 2, r.is); r.ring = ring(r.ring, [q.ring[0], q.ring[1]], 11); r.eave = q.high + num(c, p, NUM * 15, w ? r.eave - q.high : 0); r.ridge = r.eave + num(c, p, NUM * 16, w ? r.ridge - r.eave : 0); r.out = num(c, p, NUM * 17, w ? r.out : 0); const A = w ? r.along : new Array(4), G = r.ring; for (let e = 0; e < 4; e++) { const g_ = e < 2 ? Math.round((G[e] + G[2 + e] + G[4 + e] + G[6 + e]) / 4) : 2 * Math.round((G[e - 2] + G[e] + G[2 + e] + G[4 + e]) / 4) - A[e - 2]; A[e] = g_ + num(c, p, NUM * (18 + (e >> 1)), w ? A[e] - g_ : 0); } r.along = A; if (!w) q.roofs.push(r); }
      if (!w) o.parts.push(q); } }
  { // bridges
    const p = chances(NUM * 6), n = num(c, p, 0, o.bridges.length); for (let i = 0; i < n; i++) { const q = w ? o.bridges[i] : { way: [], y: [] }, m = num(c, p, NUM, w ? q.y.length : 0); let x = 0, z = 0, y = 0; for (let j = 0; j < m; j++) { x += num(c, p, NUM * 2, w ? q.way[j * 2] - x : 0); z += num(c, p, NUM * 2, w ? q.way[j * 2 + 1] - z : 0); y += num(c, p, NUM * 3, w ? q.y[j] - y : 0); if (!w) { q.way.push(x, z); q.y.push(y); } } q.wide = num(c, p, NUM * 4, w ? q.wide : 0); q.road = num(c, p, NUM * 5, w ? q.road : 0); if (!w) o.bridges.push(q); } }
  return o;
}
// A landmark, as triangles: { at: [x, y, z] in metres, P: corners in steps of STEP, C: for each triangle its colour (two bytes: the head's list, as it is and as the cartoon paints it), I }
export const STEP = .1;
export function mark(c, M) {
  const w = c.writes, p = chances(NUM * 8), t = chances(2048), n = num(c, p, 0, w ? M.P.length / 3 : 0), m = num(c, p, NUM, w ? M.I.length / 3 : 0), o = w ? M : { P: new Int32Array(n * 3), I: new Uint32Array(m * 3), C: new Uint16Array(m) }, l = [0, 0, 0];
  for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) o.P[i * 3 + a] = l[a] += num(c, p, NUM * (2 + a), w ? o.P[i * 3 + a] - l[a] : 0);
  let had = 0, col = 0; for (let i = 0; i < m; i++) { for (let a = 0; a < 3; a++) had = o.I[i * 3 + a] = had + num(c, p, NUM * (5 + a), w ? o.I[i * 3 + a] - had : 0); if (!c.bit(t, 0, w ? +(o.C[i] === col) : 0)) col = pick(c, t, 1024, 10, o.C[i]); o.C[i] = col; } return o;
}
