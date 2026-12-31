// `node engine/tools/parts.mjs IN.recipe.gz OUT_DIR`: a recipe as two files, OUT_DIR/I_K.far.gz and I_K.close.gz (hands/parts.js), after making sure that they open. UNLIT=FILE.json says what whoever draws them doesn't take from the tile, so that no light is sent for it (lamp.js). A tile that was baked with EXTRA (extra.mjs) needs the same EXTRA here.
import fs from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { cookClose, cookFar, split } from "../hands/parts.js";
import "./extra.mjs";
const [file, out] = process.argv.slice(2), name = file.split("/").at(-1).split(".")[0], was = fs.readFileSync(file), u = gunzipSync(was), m = u.readUInt32LE(0), { far, close } = split({ files: JSON.parse(u.subarray(4, 4 + m)), light: new Uint8Array(u.subarray(4 + m)) }, name, { unlit: process.env.UNLIT ? JSON.parse(fs.readFileSync(process.env.UNLIT)) : null });
const done = cookFar(far, name); cookClose(close, done, name); fs.mkdirSync(out, { recursive: true });
const [a, b] = [["far", far], ["close", close]].map(([k, v]) => { const z = gzipSync(v, { level: 9 }); fs.writeFileSync(`${out}/${name}.${k}.gz`, z); return z.length; }); console.log(name, `${(was.length / 1e3).toFixed(0)} kB is ${(a / 1e3).toFixed(0)} far and ${(b / 1e3).toFixed(0)} close, ${(100 * (a + b) / was.length).toFixed(0)}%`);
