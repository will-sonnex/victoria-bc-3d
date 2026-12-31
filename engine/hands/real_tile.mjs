// `node engine/hands/real_tile.mjs PLACE X Z FAR KIT OUT`: every building within FAR metres of a spot as the realistic hand draws it, with nothing saved (the nearest at its finest), for the heaviest render. And what
// their descriptions say about the ground round them. KIT is the folder tools/kit.py made. OUT.json says what's in OUT.bin: for each building its corners (12 numbers each), triangles and what each is made of.
import fs from "node:fs";
import { MATS, Now } from "../kit/mesh.js";
import * as pieces from "../kit/pieces.js";
import { wrong } from "../check.js";
import { expand } from "../expand.js";
import { lines } from "../lines.js";
import { Building } from "./real.js";
const [place, x, z, far, kit, out] = process.argv.slice(2), read = (f) => JSON.parse(fs.readFileSync(f)), X = +x, Z = +z, list = lines(place), T = { ...read(`${place}/types.json`), sources: list.sources };
const K = read(`${kit}/kit.json`); pieces.rock({ ...K.rock, high: new Uint8Array(fs.readFileSync(`${kit}/rock.bin`)) }); pieces.letters(K.letters);
const near = (P, [a, b] = [0, 0]) => Math.min(...P.map((p) => Math.hypot(p[0] + a - X, p[1] + b - Z)));
const all = [...fs.readdirSync(`${place}/buildings`).map((f) => read(`${place}/buildings/${f}`)).map((d) => ({ d, at: d.frame || [0, 0, 0] })), ...list.houses.map((h) => ({ h, at: [0, 0, 0] }))].map((q) => ({ ...q, m: near(q.d ? q.d.parts[0].outline : q.h.outline, [q.at[0], q.at[2]]) })).filter((q) => q.m < +far).sort((a, b) => a.m - b.m);
const parts = [], index = []; let from = 0; Now.most = true;
for (const q of all) {
  const d = q.d || expand(q.h, T), bad = wrong(d); if (bad.length) throw new Error(`${d.id}: ${bad[0]}`); Now.detail = q.m < 60 ? 2 : q.m < 140 ? 1 : 0;
  for (const i of new Building(d).build().items) { const g = i.mesh.flat(), v = Buffer.from(new Float32Array(g.v.subarray(0, g.n * 12)).buffer), t = Buffer.from(new Int32Array(g.t.subarray(0, g.k * 3)).buffer), m = Buffer.from(new Int32Array(g.m.subarray(0, g.k)).buffer); parts.push(v, t, m); index.push({ id: i.name, corners: g.n, triangles: g.k, from, at: q.at, M: i.M, near: +q.m.toFixed(1), grounds: d.grounds }); from += v.length + t.length + m.length; }
}
fs.writeFileSync(`${out}.bin`, Buffer.concat(parts)); fs.writeFileSync(`${out}.json`, JSON.stringify({ mats: MATS, index })); console.log(index.length, "parts of", all.length, "buildings,", index.reduce((n, i) => n + i.triangles, 0), "triangles");
