// Pieces in, one file of plain numbers out (toon.raw, for soft.py): all levels of everything, level by level, with a header in words.
import fs from "node:fs";
import { LEVELS } from "./toon.js";
export const all = [], chunks = [];
// name: whose pieces these are. L: for each level what a hand made of it
export function add(name, L) {
  const by = new Map(); for (const p of L.flatMap((t) => t.pieces)) { let c = by.get(p.id); if (!c) { c = { id: name ? `${name}/${p.id}` : p.id, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], first: 0, levels: [] }; by.set(p.id, c); chunks.push(c); } for (let i = 0; i < p.s.P.length; i++) { const k = i % 3; if (p.s.P[i] < c.lo[k]) c.lo[k] = p.s.P[i]; if (p.s.P[i] > c.hi[k]) c.hi[k] = p.s.P[i]; } }
  L.forEach((t, k) => { for (const p of t.pieces) all.push({ level: k, chunk: by.get(p.id), ...p.s }); });
}
// more: whatever else the header should say
export function write(out, more) {
  // level by level, so that neighbours at the same level can be drawn in one go
  all.sort((a, b) => a.level - b.level); for (const a of all) a.was = a.level; let n = 0, m = 0; for (const a of all) { const same = all.find((b) => b.v !== undefined && b.chunk === a.chunk && b.I.length === a.I.length && b.P.length === a.P.length && b.P.every((v, i) => v === a.P[i])); if (same) { a.level = -1; a.chunk.levels[a.was] = a.chunk.levels[same.was]; for (const t of a.chunk.things || []) t.levels[a.was] = t.levels[same.was]; continue; } for (const [k, t] of (a.things || []).entries()) { const l = (a.chunk.things ??= []), q = l.find((x) => x.id === t.id) || (l.push({ id: t.id, is: t.is, at: t.at.map((v) => +v.toFixed(2)), levels: LEVELS.map(() => [0, 0]) }), l[l.length - 1]); q.levels[a.was] = [m + t.from, (a.things[k + 1]?.from ?? a.I.length) - t.from]; } a.v = n; a.i = m; a.chunk.levels[a.level] = [m, a.I.length, n, a.P.length / 3]; n += a.P.length / 3; m += a.I.length; }
  // a piece with nothing in it at some level still has a place in the list
  for (const c of chunks) for (let k = 0; k < LEVELS.length; k++) if (k >= c.first) c.levels[k] ??= [0, 0, 0, 0]; for (const c of chunks) for (let k = 0; k < c.first; k++) c.levels[k] = c.levels[c.first];
  for (let i = all.length - 1; i >= 0; i--) if (all[i].level < 0) all.splice(i, 1);
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), I = new Uint32Array(m); for (const a of all) { P.set(a.P, a.v * 3); N.set(a.N, a.v * 3); C.set(a.C, a.v * 3); for (let k = 0; k < a.I.length; k++) I[a.i + k] = a.I[k] + a.v; }
  for (const a of all) for (const v of [a.P, a.N, a.C]) if (!v.every(Number.isFinite)) throw new Error(`${a.chunk.id}: not a number`);
  let head = JSON.stringify({ format: 1, ...more, corners: n, indices: m, least: LEVELS, chunks }); head += " ".repeat((4 - Buffer.byteLength(head) % 4) % 4);
  fs.writeFileSync(out, Buffer.concat([Buffer.from(new Uint32Array([Buffer.byteLength(head)]).buffer), Buffer.from(head), ...[P, N, C, I].map((a) => Buffer.from(a.buffer))]));
  return { corners: n, triangles: m / 3 };
}
