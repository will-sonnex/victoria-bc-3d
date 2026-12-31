// `node engine/hands/draw.mjs PLACE PLAN.json OUT.raw`: a place as the cartoon hand draws it, in all its levels, in one file of plain numbers, with what there is to count.
// PLACE is a folder: street.json, standing.json, kinds.json and so on, buildings/*.json, and cartoon.json with extra lines for the cartoon ({ building: { id: { word: value, why } } }).
import fs from "node:fs";
import { LEVELS, Toon } from "./toon.js";
import { Scene } from "./toon_street.js";
import { all, chunks, add, write } from "./raw.mjs";
import { wrong } from "../check.js";
const [place, plan, out] = process.argv.slice(2), read = (f) => JSON.parse(fs.readFileSync(f)), ids = [], special = read(`${place}/cartoon.json`), P0 = read(plan), words = P0.words, buildings = [];
for (const f of fs.readdirSync(`${place}/buildings`).filter((f) => f.endsWith(".json")).sort()) {
  const d = { ...read(`${place}/buildings/${f}`) }; if (d.frame && String(d.frame) !== String(read(`${place}/place.json`)["frame of street, standing, harbour, land and town"] || d.frame)) continue; /* somewhere else in the place: a tile's, not this street's */ buildings.push(d); const bad = wrong(d); if (bad.length) throw new Error(`${f}\n${bad.join("\n")}`);
  d.words = words; const L = LEVELS.map((least) => new Toon(d, { least }, special[d.id] || {}).build()), used = new Set(L.flatMap((t) => t.used));
  // an extra line that nothing asked for would do nothing, and nobody would know
  for (const [id, e] of Object.entries(special[d.id] || {})) { if (!e.why) throw new Error(`${d.id}, ${id}: an extra line has to say why`); for (const w of Object.keys(e)) if (w !== "why" && !used.has(`${id}.${w}`)) throw new Error(`${d.id}, ${id}: nothing draws by "${w}"`); }
  add(d.id, L);
  ids.push(...L[0].openings.map((o) => `${d.id}/${o.id}`)); console.log(f, L[0].openings.length, "openings,", used.size, "special lines, triangles in each level:", L.map((t) => t.pieces.reduce((n, p) => n + p.s.I.length / 3, 0)).join(" "));
}
const twice = ids.filter((d, i) => ids.indexOf(d) !== i); if (twice.length) throw new Error(`the same id twice: ${twice.slice(0, 5)}`);
// everything that isn't a building
const has = (n) => (fs.existsSync(`${place}/${n}.json`) ? read(`${place}/${n}.json`) : null), without = read(`${place}/place.json`).without || [], d = { buildings, words, without, ...Object.fromEntries(["street", "standing", "kinds", "harbour", "town", "land"].map((n) => [n, has(n)])) }, L = LEVELS.map((least) => new Scene(d, P0, { least }).build());
add("", L); { const by = {}; L.forEach((t, k) => { for (const p of t.pieces) { const n = p.id.replace(/ [-\d ]+$/, ""); (by[n] ??= LEVELS.map(() => 0))[k] += p.s.I.length / 3; } }); for (const [n, v] of Object.entries(by)) console.log(n.padEnd(12), v.join(" ")); }
// people only walk on the street: a piece keeps no level that's finer than anyone will ever see it. (The dots of a big tablet: DOTS in player/flat.js)
{ const W = d.street.walk, line = P0.line.filter(([s]) => s >= W.from && s <= W.to), dots = 2.5 * 2 * Math.tan(26 * Math.PI / 180) / 1300;
  const side = Math.max(-W.left, W.right), step = line.filter((_, i) => i % 4 === 0); for (const c of chunks) c.near = 1e9;
  for (const { chunk: c, P } of all.filter((a) => a.level === 2)) for (let i = 0; i < P.length; i += 9) for (const [, x, z] of step) { const d = (P[i] - x) ** 2 + (P[i + 2] - z) ** 2; if (d < c.near) c.near = d; }
  for (const c of chunks) { const near = c.near > 1e8 ? 0 : Math.max(Math.sqrt(c.near) - side - 3, 0); delete c.near; c.first = 0; while (c.first < LEVELS.length - 1 && LEVELS[c.first + 1] < near * dots) c.first++; }
  for (const a of all) if (a.level < a.chunk.first) a.chunk.levels[a.level] = null; }
for (let i = all.length - 1; i >= 0; i--) if (all[i].level < all[i].chunk.first) all.splice(i, 1);
// what the walk needs: the line, the heights, how far you can go to the right before a wall, and what stands in the way
const st = d.street, W = st.walk, at = (s, t) => { const L = P0.line, i = Math.min(Math.floor(s), L.length - 2), f = s - i, a = (L[i][3] + (L[i + 1][3] - L[i][3]) * f) * Math.PI / 180; return [L[i][1] + (L[i + 1][1] - L[i][1]) * f + Math.sin(a) * t, L[i][2] + (L[i + 1][2] - L[i][2]) * f + Math.cos(a) * t]; };
const inside = new Scene(d, P0), right = []; for (let s = W.from; s <= W.to; s++) { let t = st.road.right; while (t < W.right && !inside.inside(...at(s, t + .7))) t += .2; right.push(+t.toFixed(1)); }
const R = { "globe lamp": .45, "street light": .4, bench: 1, bin: .55, planter: .8, sign: .3, hydrant: .4, "bike rack": .35, post: .3 }, round = (v) => +v.toFixed(2), place_ = (f) => (f["x z"] || at(f.along, f.at)).map(round);
const walk = { from: W.from, to: W.to, left: W.left, right, line: P0.line.map((l) => l.map(round)), heights: st.heights, road: [st.road.left, st.road.right], kerb: st.kerbs.high, posts: d.standing.furniture.map((f) => [...place_(f), R[f.is] || .4]), cars: (without.includes("cars") ? [] : d.standing.parked).map((c) => [...place_(c), round(c.turned + (c["x z"] ? 0 : P0.line[Math.round(c.along)][3]))]) };
write(out, { without, name: st.name, credit: read(`${place}/place.json`).credit, walk });
