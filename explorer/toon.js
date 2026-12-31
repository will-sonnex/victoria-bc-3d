// The other hand: the same tile, the same houses, as a cartoon (engine/hands/toon.js). What it makes is an ordinary mesh with a colour for each corner, so that everything after that is as for the real one.
import { Mesh, lin, mat } from "../engine/kit/mesh.js";
import { height } from "../engine/height.js";
import { Toon } from "../engine/hands/toon.js";
import { expand } from "../engine/expand.js";
import { draw } from "../engine/hands/tile.js";
// what's smaller than this, in metres, is left out: from afar, in the street, close by
const LEAST = [.28, .07, .02];
function mesh(pieces, X = 0, Y = 0, Z = 0) {
  let n = 0, k = 0; for (const { s } of pieces) { n += s.P.length / 3; k += s.I.length / 3; } const g = new Mesh(n, k), m = mat("paint"); let o = 0;
  for (const { s } of pieces) { const { P, N, C, I } = s, v = g.v; for (let i = 0; i < P.length; i += 3) { const j = (o + i / 3) * 12; v[j] = P[i] + X; v[j + 1] = P[i + 1] + Y; v[j + 2] = P[i + 2] + Z; v[j + 3] = N[i]; v[j + 4] = N[i + 1]; v[j + 5] = N[i + 2]; v[j + 6] = v[j + 7] = v[j + 11] = 0; v[j + 8] = C[i]; v[j + 9] = C[i + 1]; v[j + 10] = C[i + 2]; } for (let i = 0; i < I.length; i++) g.t[g.k * 3 + i] = I[i] + o; g.m.fill(m, g.k, g.k + I.length / 3); g.k += I.length / 3; o += P.length / 3; g.n = o; }
  return g;
}
export const toonHouse = (t, id, T, level) => { const h = t.houses.find((q) => q.id === id), d = h ? expand(h, T) : t.buildings.find((q) => q.id === id), [X, Y, Z] = d.frame || [0, 0, 0]; return mesh(new Toon(d, { least: LEAST[level] }).build().pieces, X, Y, Z); };
// all but the houses: the ground, trees, what stands about, walls by the water, docks
export function toonRest(t, bytes, T, kinds, level) {
  const [X, Z] = t.corner, S = t.size / 2, coarse = LEAST[level] > .2, areas = t.areas.map(([of, up, at, paint, n, k, from]) => { const p = new Int16Array(bytes, from, n * 2), P = new Array(n * 2); for (let i = 0; i < n * 2; i++) P[i] = p[i] / 50 + S + (i % 2 ? Z : X); return { of, up, at: at ?? undefined, paint: !!paint, far: coarse, P, T: new Uint16Array(bytes, from + n * 4, k) }; }).filter((a) => a.of !== "water" || a.at !== undefined);
  const paths = [], fences = []; for (const h of t.houses) { const g = expand(h, T).grounds; if (!g) continue; paths.push(...(g.surfaces || [])); fences.push(...(g.fences || []).filter((f) => f.is !== "hedge")); }          // their hedges are in the tile's (tiles.mjs)
  const D = { ...t, surfaces: (t.flats || []).map((q, i) => ({ id: `flat ${i}`, is: q.dock ? "dock" : "paving", at: q.at, rings: q.rings })), water: { up: t.water } }, NAMES = { asphalt: "road", "concrete slabs": "sidewalk", concrete: "sidewalk", "stone setts": "paving" };
  for (const a of areas) a.of = NAMES[a.of] || a.of; const at = t.tile.split("_").map(Number); let made = [];
  draw({ place: { "tile size": t.size, "tile 0 0": [X - at[0] * t.size, Z - at[1] * t.size] }, tile: D, ground: { cells: [{ id: "ground", areas }] }, own: [], types: T, houses: null, kinds, grounds: { surfaces: paths, fences } }, t.tile, { levels: [LEAST[level]], add: (_, L) => { made = made.concat(L[0].pieces); } });
  // from further off there are no kerbs, and one would see the sea through the step they hide: so that gets a plain side
  if (LEAST[level] > .05) { const h = height(t.heights), s = { P: [], N: [], C: [], I: [] }, c = lin("#a9a59b"); for (const k of t.kerbs || []) for (let i = 1; i < k.way.length; i++) { const [a, b] = [k.way[i - 1], k.way[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .01) continue; const u = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l], y = [h(...a), h(...b)], up = k.high || .12; for (const f of [1, -1]) { const o = s.P.length / 3; for (const [p, v] of [[a, y[0] - .1], [b, y[1] - .1], [b, y[1] + up], [a, y[0] + up]]) { s.P.push(p[0] - X, v, p[1] - Z); s.N.push(u[0] * f, 0, u[1] * f); s.C.push(...c); } s.I.push(...(f > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]).map((q) => o + q)); } } made.push({ id: "kerb sides", s }); }
  return mesh(made, X, 0, Z);
}
