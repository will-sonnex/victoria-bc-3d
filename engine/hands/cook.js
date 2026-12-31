// A tile as a recipe, and cooking it: what's sent is the descriptions, the ground cut into triangles, and the light of the coarse levels. A device draws the rest itself, in a worker. Nothing of node's or the browser's.
import { borrow } from "../light/borrow.js";
import { LEVELS } from "./toon.js";
import { draw } from "./tile.js";
export const COARSE = [2, 3, 4];
// what `draw` hands over, by piece: { id, levels: { k: { P, N, C, I, things } } }, in the order it comes
// each(pieces, whose): called with what a building, or all the rest (""), came to, right after it's drawn, and L: the same by level, each in the order it would come by itself. Gives back those to keep
export function gather(files, name, which, clock, only = null, each = null) {
  const all = [], tile = draw(files, name, { levels: which.map((k) => LEVELS[k]), clock, only, add: (whose, L) => { const by = new Map(); L.forEach((t, n) => { for (const p of t.pieces) { const id = whose ? `${whose}/${p.id}` : p.id; let c = by.get(id); if (!c) by.set(id, c = { id, levels: {} }); c.levels[which[n]] = p.s; } }); const l = [...by.values()]; for (const c of each ? each(l, whose, L) : l) all.push(c); } });
  return { tile, pieces: all };
}
const STEP = 3, wrap = (v) => v & 255;
// baked(id, level): the light somebody worked out for that piece, three bytes a corner. Gives { files, light }
export function recipe(files, name, baked, tell = () => {}) {
  const all = gather(files, name, [0], undefined), f = { ...files, big: all.tile.big }, { pieces } = gather(f, name, COARSE); let n = 0; for (const c of pieces) for (const k of COARSE) if (c.levels[k]) n += c.levels[k].P.length / 3;
  // how many corners each piece has: a device that comes to another number can say where
  f.counts = pieces.map((c) => [c.id, ...COARSE.map((k) => (c.levels[k] ? c.levels[k].P.length / 3 : 0))]);
  const light = new Uint8Array(n * 3), last = [0, 0, 0]; let i = 0;
  for (const c of pieces) for (const k of COARSE) { const s = c.levels[k]; if (!s) continue; const m = s.P.length / 3; tell(c.id, k, m); const b = baked(c.id, k); if (b.length !== m * 3) throw new Error(`${c.id}, level ${k}: ${b.length / 3} corners have light, and it has ${m}`); for (let j = 0; j < m; j++) { const [r, g, u] = [b[j * 3], b[j * 3 + 1], b[j * 3 + 2]].map((v) => Math.round(v / STEP)); [g, r - g, u - g].forEach((v, a) => { light[a * n + i] = wrap(v - last[a]); last[a] = v; }); i++; } }
  return { files: f, light };
}
// clock(what) is called as each part is done. take(piece): gets each piece of a building as soon as it's drawn and lit, and then it isn't kept here: so whoever packs them never has them all at once
export function cook({ files, light }, name, clock = () => {}, take = null) {
  const n = light.length / 3, last = [0, 0, 0], C = files.counts, other = [], signed = (v) => (v << 24) >> 24; let i = 0, had = 0;
  const lit = (l, whose) => {
    for (const c of l) {
      if (C) { const q = C[had++], m = [c.id, ...COARSE.map((k) => (c.levels[k] ? c.levels[k].P.length / 3 : 0))]; if (String(m) !== String(q)) { other.push(`${q?.join(" ")} is ${m.join(" ")}`); if (other.length > 11) wrong(); } }
      for (const k of COARSE) { const s = c.levels[k]; if (!s) continue; const m = s.P.length / 3, E = new Float32Array(m * 3); if (i + m > n) { if (other.length) wrong(); throw new Error("more corners here than were lit"); } for (let j = 0; j < m; j++, i++) { for (let a = 0; a < 3; a++) last[a] = a ? signed(last[a] + light[a * n + i]) : (last[0] + light[i]) & 255; E[j * 3] = (last[0] + last[1]) * STEP; E[j * 3 + 1] = last[0] * STEP; E[j * 3 + 2] = (last[0] + last[2]) * STEP; } s.E = E; }
      if (whose && take) take(c);
    }
    return whose && take ? [] : l;
  }, wrong = () => { throw new Error(`other corners here than were lit, in ${other.length} of ${C.length} pieces: ${other.slice(0, 12).join("; ")}`); };
  const { tile, pieces } = gather(files, name, COARSE, clock, null, lit); if (C && (other.length || had !== C.length)) wrong();
  if (i !== n) throw new Error(`${i} corners here, and ${n} were lit`); clock("coarse light");
  return { tile, pieces, by: new Map(pieces.map((c) => [c.id, c])) };
}
// one of the fine levels, lit from what's cooked. only: a Set of names of pieces (as `cook` and the baked file call them), and then nothing else is made.
// Give the same `files` each time, with files.kept = {}: what's worked out once stays in there
export function refine(done, files, name, k, { only = null, clock = () => {} } = {}) {
  const { pieces } = gather(files, name, [k], clock, only); for (const c of pieces) { const s = c.levels[k], q = done.by.get(c.id)?.levels, from = q && (q[2] || q[3] || q[4]); s.E = from ? borrow(from, s) : new Float32Array(s.P.length).fill(110); } clock("fine light");
  return pieces;
}
// Once the coarse levels have been taken away (drawn, packed), what `refine` still needs is small: where the light was, in 18 bytes a corner. From some 90 MB for a tile to 10
export function slim(done) {
  for (const c of done.pieces) { const k = COARSE.find((k) => c.levels[k]?.P.length); if (k === undefined) { c.levels = {}; continue; } const s = c.levels[k]; c.levels = { [k]: { P: Float32Array.from(s.P), N: Int8Array.from(s.N, (v) => Math.round(v * 127)), E: Uint8Array.from(s.E, (v) => Math.min(255, Math.max(0, Math.round(v)))), I: [] } }; }
  delete done.tile.L; return done;
}
