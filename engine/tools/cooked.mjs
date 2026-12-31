// `node engine/tools/cooked.mjs RECIPE.gz TILE OUT_DIR`: cooks a recipe all the way, as a device would, and writes it as a built tile, OUT_DIR/toon.bin, so that look.mjs can take its picture.
import fs from "node:fs";
import { gunzipSync } from "node:zlib";
import { cook, refine } from "../hands/cook.js";
import { LEVELS } from "../hands/toon.js";
import "./extra.mjs";
const [file, name, out] = process.argv.slice(2), u = gunzipSync(fs.readFileSync(file)), m = u.readUInt32LE(0), read = () => JSON.parse(u.subarray(4, 4 + m)), done = cook({ files: read(), light: new Uint8Array(u.subarray(4 + m)) }, name), all = [], chunks = new Map();
const put = (c, k) => { const s = c.levels[k]; if (!s?.I.length) return; let q = chunks.get(c.id); if (!q) chunks.set(c.id, q = { id: c.id, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], first: 0, levels: LEVELS.map(() => [0, 0, 0, 0]) }); for (let i = 0; i < s.P.length; i++) { const a = i % 3; if (s.P[i] < q.lo[a]) q.lo[a] = s.P[i]; if (s.P[i] > q.hi[a]) q.hi[a] = s.P[i]; } all.push([k, q, s]); };
for (const k of [0, 1]) for (const c of refine(done, read(), name, k)) put(c, k); for (const c of done.pieces) for (const k of [2, 3, 4]) put(c, k);
all.sort((a, b) => a[0] - b[0]); let n = 0, t = 0; for (const [k, q, s] of all) { q.levels[k] = [t, s.I.length, n, s.P.length / 3]; t += s.I.length; n += s.P.length / 3; }
const V = Buffer.alloc(n * 24), I = new Uint32Array(t), F = new DataView(V.buffer, V.byteOffset), byte = (v) => Math.round(Math.sqrt(Math.min(Math.max(v, 0), 1)) * 255);
for (const [k, q, s] of all) { const [i0, , v0] = q.levels[k]; for (let j = 0; j < s.I.length; j++) I[i0 + j] = s.I[j] + v0; for (let j = 0; j < s.P.length / 3; j++) { const o = (v0 + j) * 24; for (let a = 0; a < 3; a++) { F.setFloat32(o + a * 4, s.P[j * 3 + a], true); F.setInt8(o + 12 + a, Math.round(s.N[j * 3 + a] * 127)); F.setUint8(o + 16 + a, byte(s.C[j * 3 + a])); F.setUint8(o + 20 + a, Math.min(255, Math.max(0, Math.round(s.E[j * 3 + a])))); } F.setInt8(o + 15, k >= 2 ? 110 : 38); } }
const files = read(), sun = files.place["cartoon light"].sun, l = Math.hypot(...sun); let h = JSON.stringify({ format: 1, name, corners: n, indices: t, least: LEVELS, sun: sun.map((v) => v / l), heights: done.tile.heights, solid: done.tile.solid, without: [], chunks: [...chunks.values()] }); h += " ".repeat((4 - Buffer.byteLength(h) % 4) % 4);
const z = Buffer.alloc(4); z.writeUInt32LE(Buffer.byteLength(h)); fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(`${out}/toon.bin`, Buffer.concat([z, Buffer.from(h), V, Buffer.from(I.buffer)])); console.log(name, n, "corners", t / 3, "triangles");
