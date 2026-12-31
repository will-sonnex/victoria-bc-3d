// `node engine/tools/recipe.mjs PLACE TILE toon.bin GROUND.json OUT.gz`: a tile as a recipe (hands/cook.js), from the baked one, whose coarse light it takes. Cooks it once to see that it opens.
import fs from "node:fs";
import { gzipSync, gunzipSync } from "node:zlib";
import { cook, recipe } from "../hands/cook.js";
import { lines } from "../lines.js";
import { extra, told } from "./extra.mjs";
const [place, name, bin, ground, out] = process.argv.slice(2), read = (f) => JSON.parse(fs.readFileSync(f)), has = (f) => (fs.existsSync(f) ? read(f) : null);
const b = fs.readFileSync(bin), n = b.readUInt32LE(0), d = JSON.parse(b.subarray(4, 4 + n)), o = 4 + n, by = new Map(d.chunks.map((c) => [c.id, c])), P = read(`${place}/place.json`), T = P["tile size"], [i, k] = name.split("_").map(Number), c = [P["tile 0 0"][0] + i * T, P["tile 0 0"][1] + k * T], mine = (p) => p[0] >= c[0] && p[1] >= c[1] && p[0] < c[0] + T && p[1] < c[1] + T;
const H = told(name, lines(place, [name]));
const text = JSON.stringify({ ...extra(name), place: P, tile: read(`${place}/tiles/${name}.json`), ground: read(ground), kinds: read(`${place}/kinds.json`), types: read(`${place}/types.json`), houses: { sources: H.sources, houses: H.houses },
  own: fs.readdirSync(`${place}/buildings`).filter((f) => f.endsWith(".json")).map((f) => read(`${place}/buildings/${f}`)).filter((q) => q.frame && mine([q.parts[0].outline[0][0] + q.frame[0], q.parts[0].outline[0][1] + q.frame[2]])) });
const r = recipe(JSON.parse(text), name, (id, k) => { const [, , v, m] = by.get(id).levels[k], e = new Uint8Array(m * 3); for (let j = 0; j < m; j++) for (let a = 0; a < 3; a++) e[j * 3 + a] = b[o + (v + j) * 24 + 20 + a]; return e; });
const j = Buffer.from(JSON.stringify({ ...JSON.parse(text), big: r.files.big })), h = Buffer.alloc(4); h.writeUInt32LE(j.length); fs.writeFileSync(out, gzipSync(Buffer.concat([h, j, r.light]), { level: 9 }));
const u = gunzipSync(fs.readFileSync(out)), m = u.readUInt32LE(0); cook({ files: JSON.parse(u.subarray(4, 4 + m)), light: new Uint8Array(u.subarray(4 + m)) }, name); console.log(name, (fs.statSync(out).size / 1e6).toFixed(2), "MB");
