// The worker that cooks a tile from its recipe (hands/cook.js) and says how long each part took. For the page build.html.
import { cook, refine } from "../hands/cook.js";
const print = (pieces, ks) => { let h = 2166136261, n = 0, t = 0; for (const c of pieces) for (const k of ks) { const s = c.levels[k]; if (!s) continue; n += s.P.length / 3; t += s.I.length / 3; for (let i = 0; i < s.P.length; i += 7) h = Math.imul(h ^ Math.round(s.P[i] * 100), 16777619); } return { corners: n, triangles: t, print: h >>> 0 }; };
onmessage = async ({ data: { url, name } }) => {
  const parts = []; let t = performance.now(); const clock = (what) => { const q = performance.now(); parts.push([what, Math.round(q - t)]); t = q; postMessage({ at: what }); };
  try {
    const r = await fetch(url); if (!r.ok) throw new Error(`${r.status}`); const z = await r.arrayBuffer(); clock("download");
    const u = new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()), m = new DataView(u.buffer).getUint32(0, true), read = () => JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + m))); clock("unpack");
    const done = cook({ files: read(), light: u.slice(4 + m) }, name, clock), coarse = print(done.pieces, [2, 3, 4]); clock("(count)");
    const fine = []; for (const k of [1, 0]) { const p = refine(done, read(), name, k, { clock: (w) => clock(`level ${k}: ${w}`) }); fine.push(print(p, [k])); clock("(count)"); }
    // and as it would really be done: 16 squares of 50 m, one after another, as somebody walks up to them. A piece belongs where its first corner is
    const files = { ...read(), kept: {} }, bits = [], squares = new Map(); for (const c of done.pieces) { const p = (c.levels[2] || c.levels[3])?.P; if (!p || c.id.startsWith("ground")) continue; const q = `${Math.floor(p[0] / 50)} ${Math.floor(p[2] / 50)}`; squares.set(q, [...squares.get(q) || [], c.id]); } for (const [q, l] of squares) squares.set(q, new Set(l)); for (const k of [1, 0]) for (let i = 0; i < 16; i++) { const q = performance.now(); refine(done, files, name, k, { only: squares.get(`${2 + i % 4} ${2 + (i >> 2)}`) || new Set() }); bits.push([k, Math.round(performance.now() - q)]); } clock("32 squares of 50 m");
    postMessage({ done: { bytes: z.byteLength, parts, coarse, fine, bits } });
  } catch (e) { postMessage({ wrong: `${e?.message}\n${e?.stack}`.slice(0, 2500), parts }); }
};
