// `node engine/tools/check.mjs PLACE ... [I_K ...]`, from the folder above: is every house, landmark and tile in these places something that can be drawn? Each line is made into its whole building and looked over by check.js. Says what's wrong and where; ends with 1 if anything is. If a place has a make.py, that's run first, and needs Python as walk.mjs does; else there's nothing to install.
import fs from "node:fs"; import { spawnSync } from "node:child_process"; import { wrong, wrongLine } from "../check.js"; import { expand } from "../expand.js"; import { lines } from "../lines.js"; import { sorts } from "../place.js"; import { NONE, python } from "./python.mjs";
const args = process.argv.slice(2), only = args.filter((a) => /^-?\d+_-?\d+$/.test(a)), places = args.filter((a) => !only.includes(a)), read = (f) => { try { return JSON.parse(fs.readFileSync(f)); } catch (e) { throw new Error(`${f}: ${e.message}`); } }; let bad = 0;
if (!places.length) { console.log("which place? Try: node engine/tools/check.mjs places/pebble-bay"); process.exit(1); }
const say = (what, l) => { bad++; if (bad <= 40) console.log(`${what}: ${l.slice(0, 3).join(" | ")}`); };
for (const place of places) {
  if (fs.existsSync(`${place}/make.py`)) { const py = python(); if (!py) { console.log(`${place}/make.py can't be run: ${NONE}`); process.exit(1); } const r = spawnSync(py, [`${place}/make.py`], { encoding: "utf8" }); if (r.status) { console.log(`${place}/make.py stops: ${r.stderr.trim().split("\n").slice(-3).join("\n")}`); process.exit(1); } }
  const kinds = read(sorts(place, "kinds")), tiles = fs.readdirSync(`${place}/tiles`).map((f) => f.slice(0, -5)).filter((t) => !only.length || only.includes(t)); let houses = 0, whole = 0; const ids = new Map(), spots = new Map();
  for (const t of tiles) {
    const { houses: H, sources } = lines(place, [t]), T = { ...read(sorts(place, "types")), sources }, D = read(`${place}/tiles/${t}.json`);
    for (const h of H) { houses++; const at = `${place}/houses/${t}.json, ${h.id}`; if (ids.has(h.id)) say(at, [`there's another one with that id in ${ids.get(h.id)}`]); ids.set(h.id, t); let w = wrongLine(h, T); if (h.outline?.[0]) { const k = h.outline.map((p) => p.map((v) => Math.round(v * 2))).sort().join(" "); if (spots.has(k) && !h.on) w.push(`stands on the very same spot as ${spots.get(k)}`); spots.set(k, h.id); } if (!w.length) try { w = wrong(expand(h, T)); } catch (e) { w = [e.message]; } if (w.length) say(at, w); }
    for (const q of D.trees || []) if (Array.isArray(q) && !(kinds.trees || kinds)[q[5]]) say(`${place}/tiles/${t}.json, tree ${q[0]}`, [`there's no "${q[5]}" in kinds.json`]);
    for (const c of D.ground || D.surfaces || []) if (c.rings?.some((r) => r.length < 3)) say(`${place}/tiles/${t}.json, a surface of ${c.of}`, ["an outline with fewer than three corners"]);
  }
  if (!only.length && fs.existsSync(`${place}/buildings`)) for (const f of fs.readdirSync(`${place}/buildings`).filter((f) => f.endsWith(".json"))) { whole++; let w; try { w = wrong(read(`${place}/buildings/${f}`)); } catch (e) { w = [e.message]; } if (w.length) say(`${place}/buildings/${f}`, w); }
  console.log(`${place}: ${tiles.length} tiles, ${houses} houses, ${whole} landmarks`);
}
console.log(bad ? `${bad} things are wrong${bad > 40 ? ", the first 40 are above" : ""}` : "all right"); process.exitCode = bad ? 1 : 0;
