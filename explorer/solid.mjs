// `node explorer/solid.mjs DATA CACHE`: what light meets, for the bake: every building at the middle detail and the ground, as plain triangles. solid/I_K.bin: how many corners and triangles, places f32,
// colours f32 (of the thing itself; materials get their mean from the bake), triangles u32, material of each u8. Trees and what else stands about are lists in the tile, and the bake has its own shapes for them.
import fs from "node:fs";
import { MATS, Now } from "../engine/kit/mesh.js";
import { buildings, ground, lines, walls } from "./things.js";
const [data, cache, ...only] = process.argv.slice(2), /* only: these tiles, all in one go, as materials are numbered in the order they come */ I = JSON.parse(fs.readFileSync(`${data}/tiles/index.json`)); fs.mkdirSync(`${cache}/solid`, { recursive: true }); const t0 = performance.now(); let all = 0;
for (const n of only.length ? only : I.tiles) {
  const t = JSON.parse(fs.readFileSync(`${data}/tiles/${n}.json`)), L = []; Now.detail = 1; const G = fs.readFileSync(`${data}/tiles/${n}.ground`); L.push(ground(t, G.buffer.slice(G.byteOffset, G.byteOffset + G.length)), lines(t, { ...I.types, sources: I.sources }).flat(), walls(t).flat()); for (const b of buildings(t, { ...I.types, sources: I.sources })) L.push(b.make().flat());
  const V = L.reduce((s, g) => s + g.n, 0), K = L.reduce((s, g) => s + g.k, 0), P = new Float32Array(V * 3), C = new Float32Array(V * 4), T = new Uint32Array(K * 3), M = new Uint8Array(K); let v = 0, k = 0;
  for (const g of L) { for (let i = 0; i < g.n; i++) { for (let q = 0; q < 3; q++) P[(v + i) * 3 + q] = g.v[i * 12 + q]; for (let q = 0; q < 4; q++) C[(v + i) * 4 + q] = g.v[i * 12 + 8 + q]; } for (let i = 0; i < g.k * 3; i++) T[k * 3 + i] = g.t[i] + v; M.set(g.m.subarray(0, g.k), k); v += g.n; k += g.k; }
  fs.writeFileSync(`${cache}/solid/${n}.bin`, Buffer.concat([new Uint32Array([V, K]), P, C, T, M].map((a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength)))); all += K; console.log(n, V, "corners", K, "triangles");
}
fs.writeFileSync(`${cache}/solid/mats.json`, JSON.stringify(MATS)); console.log(all, "triangles in", Math.round(performance.now() - t0), "ms");
