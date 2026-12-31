// `node engine/hands/tile.mjs PLACE TILE GROUND.json OUT.raw`: everything in one tile as the cartoon hand draws it (tile.js): the ground (GROUND.json is what plan.py made of tiles/TILE.json), kerbs, trees, small things, water, and every
// building, ordinary or with a description of its own.
// Metres from the tile's north-west corner, heights as they are.
import fs from "node:fs";
import { LEVELS } from "./toon.js";
import { draw } from "./tile.js";
import { add, write } from "./raw.mjs";
import { lines } from "../lines.js";
import { extra, told } from "../tools/extra.mjs";
const [place, name, ground, out] = process.argv.slice(2), read = (f) => JSON.parse(fs.readFileSync(f)), has = (f) => (fs.existsSync(f) ? read(f) : null);
const files = { ...extra(name), place: read(`${place}/place.json`), tile: read(`${place}/tiles/${name}.json`), ground: read(ground), kinds: read(`${place}/kinds.json`), types: has(`${place}/types.json`), houses: told(name, lines(place, [name])),
  own: fs.readdirSync(`${place}/buildings`).filter((f) => f.endsWith(".json")).map((f) => read(`${place}/buildings/${f}`)) };
const t = draw(files, name, { add });
const n = write(out, { tile: [t.i, t.k], corner: t.corner, name, credit: files.place.credit, without: [...t.without], solid: t.solid, heights: t.heights });
for (const [q, l] of Object.entries(t.count)) console.log(q.padEnd(22), String(l.length).padStart(3), LEVELS.map((_, k) => Math.round(l.reduce((s, q) => s + q[k], 0) / l.length)).join(" "));
const by = {}; t.L.forEach((t, k) => { for (const p of t.pieces) { const q = p.id.replace(/ [-\d ]+$/, ""); (by[q] ??= LEVELS.map(() => 0))[k] += p.s.I.length / 3; } }); for (const [q, v] of Object.entries(by)) console.log(q.padEnd(22), "   ", v.join(" ")); console.log(name, t.buildings, "buildings,", n.corners, "corners,", n.triangles, "triangles in all levels");
