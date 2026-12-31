// A tile's recipe in two parts, so that what one sees from afar can come and be drawn first, and by itself. Nothing of node's or the browser's.
// far: the whole description, the ground as it's drawn from afar, the paint, and the light of the two coarsest levels. close: the ground near by, and the light of the level one sees from some 40 m on.
// Both are made from a recipe there is already (cook.js), so nothing has to be baked again. The light goes through lamp.js. All shapes stay the same: only the ground's corners are listed in another order, as they pack better that way.
import { COARSE, cook, gather } from "./cook.js";
import { kept as remember, light as lamp, lit as shown, many, numbers, write } from "./lamp.js";
export const FAR = [3, 4], CLOSE = [2];
const STEPS = { 2: [10, 6], 3: [6, 6], 4: [6, 6] };          // of the first form: how coarse light is, of 255: how bright, and which colour
const MM = 1000, leafy = (id) => /^(trees|hedges|plant)/.test(id), first = (a) => !!(a.far || a.paint);

// ---- numbers as bytes: small ones in one, others in more
class Out { constructor() { this.a = []; } put(v) { v = v < 0 ? -2 * v - 1 : 2 * v; while (v > 127) { this.a.push(v & 127 | 128); v = Math.floor(v / 128); } this.a.push(v); } }
class In { constructor(u) { this.u = u; this.i = 0; } get() { let v = 0, m = 1, b; do { b = this.u[this.i++]; v += (b & 127) * m; m *= 128; } while (b > 127); return v & 1 ? -(v + 1) / 2 : v / 2; } }
const bundle = (head, streams) => { const j = new TextEncoder().encode(JSON.stringify({ ...head, streams: streams.map((s) => s.length) })), out = new Uint8Array(4 + j.length + streams.reduce((n, s) => n + s.length, 0)); new DataView(out.buffer).setUint32(0, j.length, true); out.set(j, 4); let at = 4 + j.length; for (const s of streams) { out.set(s, at); at += s.length; } return out; };
const open = (u) => { const n = new DataView(u.buffer, u.byteOffset).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + n))); let at = 4 + n; return { head, streams: head.streams.map((m) => u.subarray(at, at += m)) }; };

// ---- the ground: one walk over the triangles of each area, from edge to edge. A corner is new, and then it's how far from the last new one, or it's how many new ones ago. Areas of a cell share theirs
const NEXT = [1, 2, 0], both = (a, b) => a * 1048576 + b;
function walk(cells, part, [x0, z0]) {
  const X = new Out(), Z = new Out(), code = new Out(), bits = [];
  for (const c of cells) {
    const spots = new Map(); let count = 0, lx = 0, lz = 0;
    for (const a of c.areas) {
      if (first(a) !== part) continue;
      const { P, T } = a, id = new Map(), v = [], x = [], z = []; for (let i = 0; i < P.length; i += 2) { const p = Math.round((P[i] - x0) * MM), q = Math.round((P[i + 1] - z0) * MM), k = `${p} ${q}`; if (!id.has(k)) { id.set(k, x.length); x.push(p); z.push(q); } v.push(id.get(k)); }
      const n = T.length / 3, t = Array.from({ length: n }, (_, i) => [v[T[i * 3]], v[T[i * 3 + 1]], v[T[i * 3 + 2]]]), edge = new Map(), done = new Uint8Array(n), wait = []; t.forEach((q, i) => { for (let k = 0; k < 3; k++) { const e = both(q[k], q[NEXT[k]]); if (!edge.has(e)) edge.set(e, []); edge.get(e).push(i); } });
      const say = (i) => { const k = `${x[i]} ${z[i]}`, had = spots.get(k); if (had === undefined) { spots.set(k, count++); code.put(0); X.put(x[i] - lx); Z.put(z[i] - lz); lx = x[i]; lz = z[i]; } else code.put(count - had); };
      const put = (q) => { for (let k = 0; k < 3; k++) wait.push(q[NEXT[k]], q[k]); };
      for (let left = n, next = 0; left; left--) {
        let found = -1, e0, e1; while (wait.length) { e1 = wait.pop(); e0 = wait.pop(); found = (edge.get(both(e0, e1)) || []).find((i) => !done[i]) ?? -1; bits.push(found < 0 ? 0 : 1); if (found >= 0) break; }
        if (found < 0) { while (done[next]) next++; t[next].forEach(say); done[next] = 1; put(t[next]); } else { const q = t[found], k = [0, 1, 2].find((k) => q[k] === e0 && q[NEXT[k]] === e1), o = q[NEXT[NEXT[k]]]; say(o); done[found] = 1; put([e0, e1, o]); }
      }
    }
  }
  const packed = new Uint8Array(Math.ceil(bits.length / 8)); bits.forEach((b, i) => { if (b) packed[i >> 3] |= 1 << (i & 7); }); return [Uint8Array.from(X.a), Uint8Array.from(Z.a), Uint8Array.from(code.a), packed];
}
// fills in P and T of the areas of that part, and leaves the others alone
function unwalk(cells, part, [x0, z0], [sx, sz, sc, bits]) {
  const X = new In(sx), Z = new In(sz), code = new In(sc); let bit = 0;
  for (const c of cells) {
    const px = [], pz = []; let lx = 0, lz = 0;
    for (const a of c.areas) {
      if (first(a) !== part) continue;
      const P = [], T = new Array(a.n * 3), own = new Map(), wait = []; let m = 0;
      const hear = () => { const v = code.get(); let g; if (v) g = px.length - v; else { g = px.length; px.push(lx += X.get()); pz.push(lz += Z.get()); } let i = own.get(g); if (i === undefined) { own.set(g, i = P.length / 2); P.push((x0 * MM + px[g]) / MM, (z0 * MM + pz[g]) / MM) /* divided last, so that it's the very number it was */; } return i; };
      const put = (p, q, r) => { T[m++] = p; T[m++] = q; T[m++] = r; wait.push(q, p, r, q, p, r); };
      for (let left = a.n; left; left--) {
        let e0 = -1, e1; while (wait.length) { const q = wait.pop(), p = wait.pop(), on = bits[bit >> 3] >> (bit & 7) & 1; bit++; if (on) { e0 = p; e1 = q; break; } }
        if (e0 < 0) { const p = hear(), q = hear(); put(p, q, hear()); } else put(e0, e1, hear());
      }
      a.P = P; a.T = T;
    }
  }
}

// ---- light, the first form (files made before there was lamp.js): how bright, and two differences for its colour, each as the step from the corner before
const clip = (v) => (v < 0 ? 0 : v > 255 ? 255 : v), signed = (v) => (v << 24) >> 24;
function* lamps(bytes) { const n = bytes.length / 3, l = [110, 0, 0]; let i = 0, k, m; [k, m] = yield; while (true) { const [a, b] = STEPS[k], E = new Float32Array(m * 3); for (let j = 0; j < m * 3; j += 3, i++) { l[0] += signed(bytes[i]) * a; l[1] += signed(bytes[n + i]) * b; l[2] += signed(bytes[2 * n + i]) * b; E[j] = clip(l[0] + l[1]); E[j + 1] = clip(l[0]); E[j + 2] = clip(l[0] + l[2]); } if (i > n) throw new Error("more corners here than were lit"); [k, m] = yield E; } }
// trees and hedges aren't sent light for their finer levels: what the coarsest has on the average, for corners that look up, down or aside, high up and low down
function shade(from, to) {
  const { P, N, E } = from, u = N instanceof Int8Array ? 127 : 1; let lo = 1e9, hi = -1e9; for (let i = 1; i < P.length; i += 3) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); } const mid = (lo + hi) / 2, S = new Float64Array(24), all = [0, 0, 0, 0], at = (y, n) => ((n > .4 ? 2 : n < -.4 ? 0 : 1) * 2 + (y > mid ? 1 : 0)) * 4;
  for (let i = 0; i < P.length; i += 3) { const s = at(P[i + 1], N[i + 1] / u); for (let a = 0; a < 3; a++) { S[s + a] += E[i + a]; all[a] += E[i + a]; } S[s + 3]++; all[3]++; }
  const out = new Float32Array(to.P.length); for (let i = 0; i < out.length; i += 3) { const s = at(to.P[i + 1], to.N[i + 1]), q = S[s + 3] ? S : all, o = S[s + 3] ? s : 0; for (let a = 0; a < 3; a++) out[i + a] = q[o + a] / q[o + 3]; } return out;
}
const size = (s) => (s ? s.P.length / 3 : 0);

// ---- light, by lamp.js. In the head: `lamp: { unlit, some }`: what isn't lit, and [which, how many] for each level of a piece that only has light for some of its corners
const WAY = [4, 3], fine = (c, k, done) => k < 4 && leafy(c.id) && (k === 3 ? size(c.levels[4]) > 0 : done);          // the finer levels of trees and hedges: from the coarsest (shade)
// Whoever lights the pieces of a part, one after the other. counts: corners by piece and level, in the file's order. ks: its levels, the coarsest first
class Lamps {
  constructor(bytes, { unlit, some }, counts, coarser) { this.unlit = unlit; const few = new Map(some), jobs = [], at = []; let n = 0; counts.forEach((m, i) => { const q = m <= 0 ? 0 : few.get(i) ?? m; at.push(n); if (q) jobs.push([q, coarser(i)]); n += q; }); this.at = at; this.V = numbers(jobs, bytes); this.n = n; }
  // i: the number of this level in counts. from: what the coarser one left
  light(c, k, i, from) { const s = c.levels[k], u = shown(c, k, this.unlit); if ((this.at[i + 1] ?? this.n) - this.at[i] !== many(s, u)) other(`the light of ${c.id}, level ${k},`, many(s, u), (this.at[i + 1] ?? this.n) - this.at[i]); s.E = lamp(s, k, u, from, this.V, this.at[i]); return many(s, u) ? remember(s, u, s.E) : from; }
}
// both levels of one piece from afar, `i`: its first number in counts. Gives what the close level needs of it
const FIRST = { 3: 0, 4: 1 }, lightFar = (L, c, i) => { let from = null; for (const k of WAY) { const s = c.levels[k]; if (!size(s)) continue; if (fine(c, k)) { s.E = shade(c.levels[4], s); continue; } from = L.light(c, k, i + FIRST[k], from); } return from; };
// is there a coarser level for number i of the far part's counts?
const above = ({ some }, counts) => { const few = new Map(some), n = (i) => (few.get(i) ?? counts[i]); return (i) => i % 2 === 0 && n(i + 1) > 0; };

// ---- making both from a recipe
// Gives { far, close }: bytes, not zipped yet. unlit: what whoever draws the tile doesn't take from it (lamp.js), so it needs no light
export function split({ files, light }, name, { unlit = null } = {}) {
  const old = cook({ files, light }, name), { ground, kept, counts, ...rest } = files, H = files.tile.heights, at = [H.west, H.north]; void kept; void counts;
  const heads = ground.cells.map((c) => ({ ...c, areas: c.areas.map(({ P, T, ...a }) => { void P; return { ...a, n: T.length / 3 }; }) })), parts = [true, false].map((p) => walk(ground.cells, p, at));
  // drawn from the ground as it will arrive, each corner takes the light it had, by where it is and what it's part of
  const back = structuredClone(heads); unwalk(back, true, at, parts[0]); unwalk(back, false, at, parts[1]); const f = { ...rest, ground: { ...ground, cells: back } }, key = (s, j) => `${s.P[j].toFixed(3)} ${s.P[j + 1].toFixed(3)} ${s.P[j + 2].toFixed(3)} ${s.C[j].toFixed(3)} ${s.C[j + 1].toFixed(3)} ${s.C[j + 2].toFixed(3)} ${s.N[j].toFixed(1)} ${s.N[j + 1].toFixed(1)}`;
  const lit = (c, k) => { const s = c.levels[k], q = old.by.get(c.id)?.levels[k]; if (size(q) !== size(s)) throw new Error(`${c.id}, level ${k}: ${size(s)} corners, and it had ${size(q)}`); let same = true; for (let i = 0; same && i < s.P.length; i++) same = s.P[i] === q.P[i]; if (same) return q.E; const by = new Map(), flat = (t, j) => `${t.P[j].toFixed(3)} ${t.P[j + 2].toFixed(3)} ${t.C[j].toFixed(3)}`, under = new Map(); for (let j = 0; j < q.P.length; j += 3) { by.set(key(q, j), j); const u = flat(q, j); (under.get(u) || under.set(u, []).get(u)).push(j); } const E = new Float32Array(s.P.length); for (let j = 0; j < E.length; j += 3) { let o = by.get(key(s, j));
    // the sheet that lies hidden under the fine ground (tile.js, deeper) may come out up to 10 cm deeper or higher, as a triangle that's read from another corner rounds the other way
    if (o === undefined && k === 2 && /^ground/.test(c.id)) o = under.get(flat(s, j))?.reduce((a, b) => (Math.abs(q.P[b + 1] - s.P[j + 1]) < Math.abs(q.P[a + 1] - s.P[j + 1]) ? b : a)); if (o === undefined) throw new Error(`${c.id}, level ${k}: a corner has moved`); E.set(q.E.subarray(o, o + 3), j); } return E; };
  const a = gather(f, name, FAR).pieces, b = gather(f, name, CLOSE).pieces, left = new Map(), at_ = new Set(a.map((c) => c.id)), head = () => ({ unlit, some: [] });
  // counts of the far part: two for each piece, levels 3 and 4. Leaves have none of their own at 3
  const part = () => ({ jobs: [], V: [], n: 0, head: head() }), put = (p, c, k, i, from) => { const s = c.levels[k], u = shown(c, k, unlit), m = many(s, u); if (m !== size(s)) p.head.some.push([i, m]); if (!m) return [from, 0]; const V = new Int8Array(m * 3), E = lamp(s, k, u, from, V, 0, lit(c, k), /^(ground|paths)/.test(c.id)); p.jobs.push([m, !!from, i]); p.V.push(V); return [remember(s, u, E), m]; };
  const join = (p) => { const o = p.jobs.map((j, i) => [j, p.V[i]]).sort((x, y) => x[0][2] - y[0][2]), V = new Int8Array(o.reduce((n, [, v]) => n + v.length, 0)); let q = 0; for (const [, v] of o) { V.set(v, q); q += v.length; } p.head.some.sort((x, y) => x[0] - y[0]); return write(o.map(([[m, up]]) => [m, up]), V); };
  const A = part(), sizes = a.flatMap((c) => FAR.map((k) => size(c.levels[k]))); a.forEach((c, n) => { let from = null; for (const k of WAY) { if (!size(c.levels[k])) continue; const i = n * 2 + FIRST[k]; if (fine(c, k)) { A.head.some.push([i, 0]); continue; } [from] = put(A, c, k, i, from); } if (from) left.set(c.id, from); });
  const far = bundle({ files: rest, ground: { ...ground, cells: heads }, at, counts: sizes, lamp: A.head }, [...parts[0], join(A)]);
  // the names of those pieces that aren't, in the same order, what comes next from afar too
  const dark = (c) => leafy(c.id) && at_.has(c.id), B = part(); b.forEach((c, i) => { if (!dark(c) && size(c.levels[2])) put(B, c, 2, i, left.get(c.id) || null); }); let i = 0; const names = b.map((c) => { const j = a.findIndex((q, n) => n >= i && q.id === c.id); if (j < 0) return c.id; const skip = j - i; i = j + 1; return skip; });
  const close = bundle({ at, names, counts: b.map((c) => (dark(c) ? -1 : 1) * size(c.levels[2])), lamp: B.head }, [...parts[1], join(B)]);
  return { far, close };
}

// ---- on a device
const other = (id, a, b) => { throw new Error(`other corners here than were lit: ${id} has ${a}, and ${b} were`); };
// far: the bytes, unzipped. Gives what cook() does, but its pieces only have the two coarsest levels, and `files`, the description, which cookClose and refine want back.
// clock(what) as each part is done. take(piece): gets each piece of a building as soon as it's drawn and lit, and then it isn't kept here
export function cookFar(far, name, { clock = () => {}, take = null } = {}) {
  const { head, streams } = open(far), files = { ...head.files, ground: head.ground, kept: {} }, ids = [], C = head.counts, left = new Map(), L = head.lamp && new Lamps(streams[4], head.lamp, C, above(head.lamp, C)), light = L ? null : lamps(streams[4]); light?.next(); unwalk(files.ground.cells, true, head.at, streams); for (const c of files.ground.cells) for (const a of c.areas) if (!first(a)) a.P = [], a.T = []; /* until the close part comes */ clock("far ground"); let i = 0;
  const each = (l, whose) => { for (const c of l) { ids.push(c.id); FAR.forEach((k) => { if (size(c.levels[k]) !== C[i]) other(c.id, size(c.levels[k]), C[i]); i++; }); if (L) { const q = lightFar(L, c, i - 2); if (q) left.set(c.id, q); } else first_(c, light); if (whose && take) take(c); } return whose && take ? [] : l; };
  const { tile, pieces } = gather(files, name, FAR, clock, null, each); if (i !== C.length) other(name, i, C.length); clock("far"); return { tile, pieces, by: new Map(pieces.map((c) => [c.id, c])), files, ids, left };
}
const first_ = (c, light) => { const soft = leafy(c.id) && size(c.levels[4]) > 0; for (const k of FAR) if (size(c.levels[k]) && !(soft && k === 3)) c.levels[k].E = light.next([k, size(c.levels[k])]).value; if (soft && size(c.levels[3])) c.levels[3].E = shade(c.levels[4], c.levels[3]); };
// close: its bytes, unzipped. done: what cookFar gave. Gives the pieces with level 2 and nothing else, by the same names, and puts them with those from afar (done.by), if those are still there.
// only: a Set of names, and then nothing else is made. The same bytes will do again for others
export function cookClose(close, done, name, { only = null, clock = () => {}, take = null } = {}) {
  let c0 = done.close; if (c0?.bytes !== close) { const { head, streams } = open(close); if (!done.near) { unwalk(done.files.ground.cells, false, head.at, streams); done.near = true; } let i = 0, at = 0; const where = new Map(); head.names.forEach((q, n) => { const id = typeof q === "string" ? q : done.ids[(i += q + 1) - 1], m = head.counts[n]; where.set(id, [at, m, n]); if (m > 0) at += m; }); if (head.lamp) { const who = [...where.keys()]; c0 = done.close = { bytes: close, where, L: new Lamps(streams[4], head.lamp, head.counts, (i) => done.left.has(who[i])) }; } else { const light = lamps(streams[4]); light.next(); c0 = done.close = { bytes: close, where, E: at ? light.next([2, at]).value : new Float32Array(0) }; if (at * 3 !== streams[4].length) other(name, at, streams[4].length / 3); } clock("near ground"); }
  let n = 0; const each = (l, whose) => { for (const c of l) { const s = c.levels[2]; if (!s) continue; const w = c0.where.get(c.id); n++; if (!w || Math.abs(w[1]) !== size(s)) other(c.id, size(s), w?.[1]); const q = done.by.get(c.id); if (w[1] >= 0 && c0.L) c0.L.light(c, 2, w[2], done.left.get(c.id) || null); else if (w[1] >= 0) s.E = c0.E.slice(w[0] * 3, (w[0] + w[1]) * 3); else { const from = q && (q.levels[4]?.E || q.levels[3]?.E ? q.levels[4]?.E ? q.levels[4] : q.levels[3] : null); s.E = from ? shade(from, s) : new Float32Array(s.P.length).fill(110); } if (whose && take) { take(c); continue; } if (q) q.levels[2] = s; else done.by.set(c.id, c); } return whose && take ? [] : l; };
  const { pieces } = gather(done.files, name, CLOSE, clock, only, each); if (!only && n !== c0.where.size) other(name, n, c0.where.size); clock("close"); return pieces;
}
// Only the description, as refine wants it, with all of the ground in it: for whoever makes the fine levels from light that was packed elsewhere, and draws nothing here
// Without close there's no ground in it, only how many triangles each area has: quicker, for the houses and heights
export function describe(far, close = null) { const A = open(far), files = { ...A.head.files, ground: A.head.ground, kept: {} }; if (!close) return files; const B = open(close); unwalk(files.ground.cells, true, A.head.at, A.streams); unwalk(files.ground.cells, false, B.head.at, B.streams); return files; }
// Both parts at once, each piece drawn a single time: what cook() gives, { tile, pieces, by }, with levels 2, 3 and 4 in the same piece, and `files` for refine. The same corners and light as cookFar and then cookClose.
// Each part's light goes by the order in which its own levels come when they're drawn alone, and that's another one than when all three are: so each piece looks up its place in that
// kept: what's to be files.kept, for whoever wants to look into it while pieces are still coming
export function cookBoth(far, close, name, { clock = () => {}, take = null, kept = {} } = {}) {
  const A = open(far), B = open(close), files = { ...A.head.files, ground: A.head.ground, kept }, C = A.head.counts, D = B.head.counts, new_ = A.head.lamp, a = new_ ? null : lamps(A.streams[4]), b = new_ ? null : lamps(B.streams[4]), ids = [], left = new Map(); a?.next(); b?.next();
  unwalk(files.ground.cells, true, A.head.at, A.streams); unwalk(files.ground.cells, false, B.head.at, B.streams); clock("ground"); let i = 0, n = 0, at = 0;
  let far_ = null, near = null; if (new_) { const up = above(new_, C), few = new Map(new_.some), has = new Set(), who = []; far_ = new Lamps(A.streams[4], new_, C, up); let j = 0; B.head.names.forEach((q) => { if (typeof q === "string") who.push(-1); else { j += q + 1; who.push(j - 1); } }); for (let q = 0; q < C.length; q += 2) if ((few.get(q) ?? C[q]) > 0 || (few.get(q + 1) ?? C[q + 1]) > 0) has.add(q / 2); near = new Lamps(B.streams[4], B.head.lamp, D, (q) => has.has(who[q])); }
  const each = (l, whose, L) => {
    const of = new Map(l.map((c) => [c.id, c])), mine = (ks) => { const o = new Set(); for (const k of ks) for (const p of L[COARSE.indexOf(k)].pieces) o.add(whose ? `${whose}/${p.id}` : p.id); return [...o].map((id) => of.get(id)); };
    for (const c of mine(FAR)) { ids.push(c.id); for (const k of FAR) { if (size(c.levels[k]) !== C[i]) other(c.id, size(c.levels[k]), C[i]); i++; } if (new_) { const q = lightFar(far_, c, i - 2); if (q) left.set(c.id, q); } else first_(c, a); }
    for (const c of mine(CLOSE)) { const s = c.levels[2], m = D[n], q = B.head.names[n++]; if (m === undefined || Math.abs(m) !== size(s) || typeof q === "string" && q !== c.id) other(c.id, size(s), m); if (m >= 0) { if (new_) { near.light(c, 2, n - 1, left.get(c.id) || null); left.delete(c.id); } else s.E = m ? b.next([2, m]).value : new Float32Array(0); at += m; } else { const from = c.levels[4]?.E ? c.levels[4] : c.levels[3]?.E ? c.levels[3] : null; s.E = from ? shade(from, s) : new Float32Array(s.P.length).fill(110); } }
    if (whose && take) { for (const c of l) take(c); return []; } return l;
  };
  const { tile, pieces } = gather(files, name, COARSE, clock, null, each); if (i !== C.length) other(name, i, C.length); if (n !== D.length || !new_ && at * 3 !== B.streams[4].length) other(name, n, D.length); clock("light");
  return { tile, pieces, by: new Map(pieces.map((c) => [c.id, c])), files, ids };
}
