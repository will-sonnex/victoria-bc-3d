// Latitude and longitude, and a place's own metres. From the folder above:
//   node engine/tools/earth.mjs 48.4284,-123.3656             the anchor of a new place there: a line for its place.json
//   node engine/tools/earth.mjs PLACE 48.4284,-123.3656 ...   where that is in PLACE: x, z and which tile
//   node engine/tools/earth.mjs PLACE --xz X,Z ...            the other way round
import fs from "node:fs"; import { anchor, latlong, xz } from "../earth.js";
const args = process.argv.slice(2).join(" ").replace(/,\s+/g, ",").split(" ").filter(Boolean), two = (s) => { const v = (s || "").split(",").map(Number); if (v.length < 2 || v.some(Number.isNaN)) { console.log(`"${s}" isn't two numbers with a comma between them, and no space`); process.exit(1); } return v; };
if (!args.length) { console.log("node engine/tools/earth.mjs LAT,LONG   or   node engine/tools/earth.mjs PLACE LAT,LONG"); process.exit(1); }
process.on("uncaughtException", (e) => { console.log(e.message); process.exit(1); });
if (args.length === 1) console.log(`"earth": ${JSON.stringify(anchor(...two(args[0])))},`); else {
  const P = JSON.parse(fs.readFileSync(`${args[0]}/place.json`)); if (!P.earth) { console.log(`${args[0]} is nowhere on earth: there's no "earth" in its place.json`); process.exit(1); } const back = args[1] === "--xz";
  for (const s of args.slice(back ? 2 : 1)) { const v = two(s), p = back ? { x: v[0], z: v[1] } : xz(P.earth, v[0], v[1]), g = latlong(P.earth, p.x, p.z), t = [p.x, p.z].map((q, i) => Math.floor((q - P["tile 0 0"][i]) / P["tile size"])).join("_"); console.log(`${g.lat.toFixed(6)}, ${g.long.toFixed(6)}   x ${p.x.toFixed(1)}, z ${p.z.toFixed(1)}   tile ${t}${fs.existsSync(`${args[0]}/tiles/${t}.json`) ? "" : " (not there)"}`); }
}
