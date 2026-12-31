// What of the city is there: which tiles, which buildings at which detail, and who makes it. Nearest first. It draws nothing: it hands lists of pieces to whoever does.
import { buildings, floors } from "../things.js";
import { LENT, SHAPES, TREES } from "../grow.js";
import { height } from "../../engine/height.js";
import { BOATS, berth } from "../boats.js";
import { COPY, Shape, held, spent } from "./chip.js";
import { lin } from "../../engine/kit/mesh.js";

// metres within which each detail is there. Trees and things: for each detail from the finest down
export const REACH = { fine: 30, middle: 140, tree: [10, 30, 70, 130], thing: [16, 50], bush: [10, 25, 55], boat: [18, 60], gone: 260 };
// a tile comes with a coarse light, good enough from afar. Within CLOSE metres, through the air, it gets the fine one, three times as big as all the rest of it
const CLOSE = 90;
const root = (c, k) => c.map((v) => Math.min(Math.round(Math.sqrt(v * k / 4) * 255), 255)), PLAIN = root([1, 1, 1], 1), BARK = [.1046, .0782, .0571];
const NAMES = ["round", "fir", "broad", "narrow", "pine"], away = (lo, hi, e) => Math.hypot(Math.max(lo[0] - e[0], 0, e[0] - hi[0]), Math.max(lo[1] - e[1], 0, e[1] - hi[1]), Math.max(lo[2] - e[2], 0, e[2] - hi[2]));

export class City {
  constructor(gl, shelves, index, get, kit, rock) {
    Object.assign(this, { gl, shelves, index, get, tiles: new Map(), shapes: new Map(), jobs: new Map(), landed: [], leaves: 1, sea: .2, n: 0, fresh: 0, come: 450, /* how close a tile has to be, in metres, before it comes. It goes again 200 m further off */ errors: [], types: { ...index.types, sources: index.sources } });
    // one core for the picture and one for the browser; four are plenty
    this.workers = Array.from({ length: Math.min(Math.max((navigator.hardwareConcurrency || 4) - 2, 1), 4) }, () => { const w = (globalThis.MAKER ? new Worker(globalThis.MAKER) : new Worker(new URL("./maker.js", import.meta.url), { type: "module" })); w.busy = 0; w.onmessage = (e) => this.back(w, e.data); w.onerror = (e) => this.errors.push(e.message || "a worker stopped"); w.postMessage({ do: "kit", kit: { ...kit, types: this.types, kinds: index.toon, first: index.first, size: index.size }, rock }); return w; });
    this.line = 1; this.free = (w) => w.busy < this.line; this.toon = false; this.era = 0;
  }
  back(w, m) { w.busy--; const j = this.jobs.get(m.job); this.jobs.delete(m.job); if (j?.era !== undefined && j.era !== this.era) return; /* made by the other hand, which has gone */ if (m.wrong) { this.errors.push(m.wrong); console.error(m.wrong); j?.no?.(); return; } j?.yes(m); }
  ask(w, msg, yes, no) { const job = ++this.n; w.busy++; this.jobs.set(job, { yes, no, era: /^(building|ground|lines|walls|around|shape|blades)$/.test(msg.do) ? this.era : undefined }); w.postMessage({ ...msg, job }); }

  // ---- tiles: their files, then what's in them
  async fetchTile(name, close) {
    const t = { name, code: name.split("_").reduce((s, v) => s * 1000 + +v + 100, 0), state: "coming", things: [], stands: [], ground: null, lines: null }; this.tiles.set(name, t);
    try {
      const [json, light, floor, land] = await Promise.all([this.get(`tiles/${name}.json`), this.get(`tiles/${name}.${close ? "near" : "far"}`), this.get(`tiles/${name}.ground`), this.get(`tiles/${name}.land.webp`)]);
      t.json = JSON.parse(new TextDecoder().decode(json)); t.corner = t.json.corner; t.height = height(t.json.heights); t.floors = floors(t.json); this.sea = t.json.water ?? this.sea; t.things = buildings(t.json, this.types).map((b) => ({ ...b, tile: name, far: null, cells: null, asked: new Set() })); t.houses = t.things; for (const b of t.things) if (t.json.buildings.some((d) => d.id === b.id)) for (const P of b.walls) P.off = .85; /* one described by itself has pillars and glass that stand out from its outline: closer than that and you'd look inside */ { const [X, Z] = t.corner, s = t.json.size, Y = t.json.heights.rows.flat(); t.rest = { id: "rest", lo: [X, Y.reduce((a, b) => Math.min(a, b), 99) - 1, Z], hi: [X + s, Y.reduce((a, b) => Math.max(a, b), -99) + 30, Z + s], walls: [], tile: name, far: null, cells: null, asked: new Set() }; if (this.toon) t.things = [...t.houses, t.rest]; } t.near = Infinity;
      this.ask(this.workers[this.n % this.workers.length], { do: "open", light, land }, (m) => { if (t.left) return; t.pictures = [m.land]; t.fine = close || null; for (const q of this.workers) q.postMessage({ do: "tile", tile: t.json, light: m.light, ground: floor }); t.state = "open"; this.stand(t); });
    } catch (e) { this.errors.push(`${name}: ${e.message}`); this.tiles.delete(name); this.wait = performance.now() + 3000; }
  }
  // somebody has come close: the fine light, and all that's looked at from close by is made again with it. What was there stays until then
  async fetchFine(t) {
    t.fine = "coming"; try {
      const light = await this.get(`tiles/${t.name}.near`); if (t.left) return;
      this.ask(this.workers[this.n % this.workers.length], { do: "open", light }, (m) => { if (t.left) return; for (const q of this.workers) q.postMessage({ do: "light", tile: t.name, light: m.light }); t.fine = true; t.stale = { ground: true, lines: !!t.lines, walls: !!t.walls }; for (const b of t.things) { if (b.cells || b.asked.has(1)) b.stale = true; } this.fresh++; });
    } catch (e) { this.errors.push(`${t.name}: ${e.message}`); t.fine = null; this.wait = performance.now() + 3000; }
  }
  // a tile that's far behind goes: what's on the chip, what the workers have of it, all. What's still being made for it is dropped as it lands
  leave(t) {
    const off = (l) => { if (Array.isArray(l)) for (const p of l) this.shelves.drop(p); }; t.left = true; for (const b of new Set([...(t.houses || []), t.rest])) if (b) { off(b.far); b.far = null; if (b.cells) this.loose(b); } for (const k of ["ground", "lines", "walls"]) { off(t[k]); t[k] = null; }
    for (const s of t.sheets || []) { this.gl.deleteTexture(s.x); held.pictures -= s.side * s.side * 5.3; } for (const p of t.pictures || []) spent(p.data); t.sheets = t.pictures = null; if (t.softer) { spent(t.softer.data); t.softer = null; } for (const [k, c] of this.grass || []) if (c.t === t) { if (c.b) { this.gl.deleteBuffer(c.b); this.gl.deleteVertexArray(c.va); } this.grass.delete(k); }
    for (const w of this.workers) w.postMessage({ do: "forget", tile: t.name }); this.show(t, false); t.stands = []; t.data = null; this.tiles.delete(t.name); this.changed();
  }
  // is all of a tile there that's seen from afar? Until then its simple form is, and never both. Close by one sees it being built rather than that
  show(t, on) { if (t.on === on) return; t.on = on; this.fresh++; for (const w of (this.farTrees || new Map()).values()) { const r = w.of.get(t.code); if (r) (w.turned ||= []).push([...r, on]); } }
  // trees and things: where each stands, and which shape it is
  stand(t) {
    const J = t.json, S = t.stands, add = (shape, x, z, deg, k, h, up, leaf = PLAIN, bark = PLAIN) => { const y = t.floors.flat(x, z) ?? t.height(x, z), a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), [nm] = shape.split(" "), kind = TREES[nm] ? "tree" : nm === "shrub" || nm === "hedge" ? "bush" : "thing"; S.push({ shape, kind, tint: [...leaf, ...bark], x, y: y - (kind === "thing" ? 0 : .12), z, m: [c * k, 0, s * k, x, 0, h, 0, y - (kind === "thing" ? 0 : .12), -s * k, 0, c * k, z], tall: up, r: kind === "tree" ? Math.max(TREES[nm][0] * h, TREES[nm][1] * k * 2) * .62 : up * .62 + .5, card: kind === "tree" ? nm : null }); };
    for (const [n, x, z, h, rad, k, trunk] of J.trees) { if (h < 2) continue; const K = this.index.kinds[k] || this.index.kinds.round, nm = K.shape === "round" && h > 11 || !TREES[K.shape] ? "broad" : K.shape, [H, W] = TREES[nm], c = lin(K.colours[n % K.colours.length]), v = (.9 + (n * 7919 % 100) / 500) / .52; const wide = Math.max(rad, 1.2) / W, old = !!K.forks && (trunk || 0) > .2; add(`${nm} ${n % 2}${old ? " old" : ""}${wide > 1.12 ? " big" : ""}`, x, z, n * 137.5 % 360, Math.max(rad, 1.2) / W, h / H, h, root(c, v), K.bark ? root(lin(K.bark).map((q, i) => q / BARK[i]), .8) : PLAIN); S.at(-1).thick = Math.min(Math.max((trunk || Math.min(.35, h * .022)) / ((old ? .036 : .028) * H * Math.max(rad, 1.2) / W), .3), 3.9); }
    const IS = { ...LENT, "globe lamp": ["cluster", 4.7, 2], "street light": ["lamp", 9, 0, -90], bench: ["bench", .9], bin: ["bin", 1], bollard: ["bollard", .6], hydrant: ["hydrant", .7], "bike rack": ["rack", .9], bush: ["shrub", 1.1, 2], "utility pole": ["pole", 9.6], flowers: ["bed", .4, 3] }; for (const [i, q] of J.things.entries()) { const w = IS[q.is]; if (w) add(w[2] ? `${w[0]} ${i % w[2]}` : w[0], q.at[0], q.at[1], (q.turned || 0) + (w[3] || 0), 1, 1, w[1]); if (q.is === "flowers" && q.of) { S.at(-1).shape += ` ${q.of}`; S.at(-1).afar = true; } /* flowers of one colour may be words, which one reads from the air */ }
    for (const q of J.things) if (q.is === "pile") { add("pile", q.at[0], q.at[1], 0, 1, 1, .3); const s = S.at(-1), y = q.top ?? this.sea + 2; s.y = y; s.m[7] = y; }
    for (const q of J.things) if (q.afloat && q.is in BOATS) { const { shape, k } = berth(q); add(shape, q.at[0], q.at[1], q.turned || 0, k, k, q.is === "sailing boat" ? 13 * k : 3); const s = S.at(-1); s.kind = "boat"; s.y = this.sea; s.m[7] = this.sea; s.r = (q.long || 8) * .62; }
    for (const q of J.hedges) for (let i = 1; i < q.way.length; i++) { const [a, b] = [q.way[i - 1], q.way[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 1.4)); for (let j = 0; j < n; j++) add(`hedge ${j % 2}`, a[0] + (b[0] - a[0]) * (j + .5) / n, a[1] + (b[1] - a[1]) * (j + .5) / n, -Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, 1, (q.high || 1.25) / 1.25, q.high || 1.25); }
    const at = new Float32Array(S.length * 3), foot = Float32Array.from(S, (s) => s.y + 1.2), mid = Float32Array.from(S, (s) => s.y + (s.kind === "tree" ? s.tall * .6 : 1.2)); S.forEach((s, i) => { at[i * 3] = s.x; at[i * 3 + 1] = s.y + (s.kind === "tree" ? s.tall + 1 : Math.min(s.tall * .7, 1.2)); at[i * 3 + 2] = s.z; });
    this.ask(this.workers[0], { do: "stand", tile: t.name, at, foot, mid }, (m) => { t.data = new Uint8Array(S.length * COPY); const f = new Float32Array(t.data.buffer); S.forEach((s, i) => { f.set(s.m, i * COPY / 4); f[i * COPY / 4 + 18] = m.low[i]; f[i * COPY / 4 + 19] = Math.min(m.half[i], .99) + Math.round((s.thick || 1) * 16); t.data.set(m.six.subarray(i * 24, i * 24 + 24), i * COPY + 48); s.tint.forEach((v, q) => (t.data[i * COPY + 51 + q * 4] = v)); s.i = i; s.t = t; delete s.m; }); this.changed(); });
  }
  changed(lo, hi) { this.fresh++; this.touched?.(lo, hi); }

  // what's round the tiles, made once and kept
  surround(A, colours) {
    this.land = height(A.land);
    const by = new Map(), h = height(A.land), T = A.trees || []; for (let i = 0; i < T.length; i += 5) { const n = NAMES[T[i + 4]] || "round"; let l = by.get(n); if (!l) by.set(n, l = []); l.push(i); }
    const code = (x, z) => (Math.floor((x - this.index.first[0]) / this.index.size) + 100) * 1000 + Math.floor((z - this.index.first[1]) / this.index.size) + 100; /* tile by tile, so that those of one can be hidden when the real ones are there */ this.farTrees = new Map([...by].map(([n, l]) => { l.sort((a, b) => code(T[a], T[a + 1]) - code(T[b], T[b + 1])); const tint = [...root(lin(this.index.kinds[n].colours[0]), 1 / .52), ...PLAIN]; const data = new Uint8Array(l.length * COPY), f = new Float32Array(data.buffer), [H, W] = TREES[n]; l.forEach((i, j) => { const [x, z, tall, rad] = T.slice(i, i + 4), a = j * 2.4, k = Math.max(rad, 1.2) / W, c = Math.cos(a) * k, s = Math.sin(a) * k; f.set([c, 0, s, x, 0, tall / H, 0, h(x, z) - .2, -s, 0, c, z], j * COPY / 4); f[j * COPY / 4 + 18] = .5; f[j * COPY / 4 + 19] = 16.4; [[160, 175, 195], [175, 200, 215], [160, 175, 190], [185, 190, 185], [100, 100, 95], [160, 175, 190]].forEach((e, q) => { data.set(e.map((v) => v * .85), j * COPY + 48 + q * 4); data[j * COPY + 51 + q * 4] = tint[q]; }); }); const of = new Map(); l.forEach((i, j) => { const c = code(T[i], T[i + 1]), r = of.get(c); if (r) r[1]++; else of.set(c, [j, 1]); }); return [n, { data, n: l.length, of }]; })); for (const t of this.tiles.values()) if (t.on) { t.on = false; this.show(t, true); }
    this.far = { A, colours }; this.faraway();
  }
  // the city as it's seen from afar (afar.js): opened here for where things are, and made by the workers
  async distance(file, open, Afar, soil) {
    const far = await open(file, { sun: soil.towards }); for (const w of this.workers) w.postMessage({ do: "afar", file, colours: { ...this.far.colours, west: this.far.A.land.west, north: this.far.A.land.north, every: this.far.A.land.every } }); this.city = { far, Afar, soil }; this.remake();
  }
  remake() { const { far, Afar, soil } = this.city, toon = this.toon; this.afar?.gone(); this.afar = null; const mine = this.city.job = {}; this.ask(this.workers[0], { do: "marks", toon }, (m) => { if (this.city.job !== mine) return; far.toon = toon; const a = this.afar = new Afar(this.gl, far, m.marks, toon); a.how = { paint: a.d.paint, soil: toon ? {} : soil, toon }; this.fresh++; }); }
  // the next few of its tiles, the nearest first, whenever a worker has nothing better to do
  distant(W, eye) {
    const a = this.afar; if (!a || a.asked.size === a.names.length) return; if (!a.order || Math.hypot(a.order.x - eye[0], a.order.z - eye[2]) > 600) { const s = this.index.size, L = a.names.filter((n) => !a.asked.has(n)).map((n) => { const [i, k] = n.split("_").map(Number); return [Math.hypot(this.index.first[0] + (i + .5) * s - eye[0], this.index.first[1] + (k + .5) * s - eye[2]), n]; }).sort((p, q) => p[0] - q[0]); a.order = { x: eye[0], z: eye[2], L, i: 0 }; }
    for (let k = 0, i = a.order.i; k < this.workers.length && i < a.order.L.length; k++, i++) { const [d, n] = a.order.L[i]; W.push([this.arrived ? 60 + d * .02 : 25 + d * .02, (w) => { a.asked.add(n); a.order.i++; this.ask(w, { do: "distant", name: n, ...a.how }, (m) => { if (this.afar !== a) return; a.put(n, m.made); this.fresh++; }); }]); }
  }
  faraway() {
    const { A, colours } = this.far, toon = this.toon && NAMES.map((n) => lin((this.index.kinds[n] || this.index.kinds.round).colours[0]).map((v) => v * 1.5)); this.ask(this.workers.at(-1), { do: "around", toon, around: A, colours, tiles: this.index.tiles }, (m) => this.landed.push({ parts: m.parts, near: 150, put: (P) => { this.around = P; this.fresh++; } }));
  }

  // the other hand, from the same tiles: all that this one made goes first, so that never both have to fit
  turn(toon) {
    if (toon === this.toon) return; this.toon = toon; this.era++; const S = this.shelves, off = (l) => { if (Array.isArray(l)) for (const p of l) S.drop(p); };
    for (const l of this.landed.splice(0)) off(l.done); for (const w of this.workers) w.postMessage({ do: "clear" });
    for (const t of this.tiles.values()) { for (const b of [...(t.houses || []), ...(t.rest ? [t.rest] : [])]) { off(b.far); b.far = null; if (b.cells) this.loose(b); b.asked.clear(); } for (const k of ["ground", "lines", "walls"]) { off(t[k]); t[k] = null; } if (t.houses) t.things = toon ? [...t.houses, t.rest] : t.houses; }
    for (const t of this.tiles.values()) this.show(t, false); off(this.around); this.around = null; if (this.far) this.faraway(); if (this.city) this.remake(); for (const [k, s] of this.shapes) { s.of?.free(); this.shapes.delete(k); } for (const c of (this.grass || new Map()).values()) if (c.b) { this.gl.deleteBuffer(c.b); this.gl.deleteVertexArray(c.va); } this.grass?.clear(); this.fresh++;
  }

  // ---- what's wanted now, the most pressing first. Asked for only as a worker is free, so nobody waits for what's no longer wanted
  wants(eye, ahead) {
    const lead = this.lead || [0, 0], W = [], reach = this.come + Math.min(Math.max(eye[1] - (this.height(eye[0], eye[2]) ?? 0) - 10, 0) * 3, 450); /* from higher up one sees more of it */ for (const n of this.index.tiles) { const [i, k] = n.split("_").map(Number), s = this.index.size, x = i * s + this.index.first[0], z = k * s + this.index.first[1], off = (X, Z) => Math.hypot(Math.max(x - X, 0, X - x - s), Math.max(z - Z, 0, Z - z - s)), d = Math.min(off(eye[0], eye[2]), off(eye[0] + lead[0], eye[2] + lead[1]) + 20) /* or where one will be in a moment */, t = this.tiles.get(n), back = d > 5 && [[x, z], [x + s, z], [x, z + s], [x + s, z + s]].every(([a, b]) => (a - eye[0]) * ahead[0] + (b - eye[2]) * ahead[2] < 0); const deep = Math.hypot(d, Math.max(eye[1] - (this.height(eye[0], eye[2]) ?? 0) - 10, 0)); if (!t) { if (d < reach) W.push([d + (back ? 300 : 0), () => { this.fetchTile(n, deep < CLOSE); return true; }, "files"]); continue; } if (d > reach + 200 && t.state === "open") { this.leave(t); continue; } t.near = d; t.back = back; /* all of it is behind you: nobody has to wait for it */ if (t.state !== "open") continue; t.deep = deep; if (!t.fine && deep < CLOSE) W.push([deep * .5 + (back ? 100 : 0), () => { this.fetchFine(t); return true; }, "files"]); { const all = t.data && (this.toon || Array.isArray(t.ground)) && t.things.every((b) => b.far); /* data: its trees */ this.show(t, all || d < 60 && !!t.data && (this.toon ? !!t.rest.far : Array.isArray(t.ground))); }
      if (!this.toon) { if (t.stale?.ground && t.fine === true) W.push([d * .5 - 10, (w) => { t.stale.ground = false; this.ask(w, { do: "shade", tile: n }, (m) => { if (t.left) spent(m.soft.data); else { if (t.pictures?.[1]) { spent(t.pictures[1].data); t.pictures[1] = m.soft; } else t.softer = m.soft; this.changed(); } }); }]); const part = (key, what) => { const again = t.stale?.[key] && Array.isArray(t[key]); if (!t[key] || again) W.push([d * .5 - 20 + (again ? 30 : 0), (w) => { const had = again ? t[key] : null; if (again) t.stale[key] = false; else t[key] = "coming"; this.ask(w, { do: what, tile: n }, (m) => { if (m.soft && t.pictures && t.pictures.length < 2) t.pictures.push(m.soft); else if (m.soft) spent(m.soft.data); this.landed.push({ t, parts: m.parts, near: d, put: (P) => { if (had) for (const p of had) this.shelves.drop(p); t[key] = P; this.changed(); } }); }, () => { if (!had) t[key] = []; }); }]); }; part("ground", "ground"); if (d < 200) part("lines", "lines"); else if (d > 300 && Array.isArray(t.lines)) { for (const p of t.lines) this.shelves.drop(p); t.lines = null; } /* kerbs and fences: nobody sees them further off */ if (t.json.walls?.length || t.json.steps?.length || t.json.bridges?.length) part("walls", "walls"); }
      for (const b of t.things) {
        const e = b.d = away(b.lo, b.hi, eye), m = [(b.lo[0] + b.hi[0]) / 2 - eye[0], (b.lo[2] + b.hi[2]) / 2 - eye[2]], behind = e > 12 && m[0] * ahead[0] + m[1] * ahead[2] < 0 ? 1.6 : 1;
        if (!b.far && !b.asked.has(0)) W.push([e * behind * .6, (w) => this.build(w, t, b, 0), 0]);
        const tall = Math.min(Math.max((b.hi[1] - b.lo[1]) / 22, 1), 2.4); b.reach = REACH.middle * tall; if (e < b.reach && (!b.cells || b.stale) && !b.asked.has(1)) W.push([e * behind + 15, (w) => this.build(w, t, b, 1), 1]);
        else if (b.cells && e > b.reach * 1.3) this.loose(b, 1);
        if (b.cells) { let fine = null; for (const c of b.cells.values()) { c.d = away(c.lo, c.hi, eye); if (c.d < REACH.fine && !c.fine && !c.asked) (fine ||= []).push(c); else if (c.fine && c.d > REACH.fine * 1.5) { for (const p of c.fine) this.shelves.drop(p); c.fine = null; } } if (fine && !b.asked.has(2)) W.push([Math.min(...fine.map((c) => c.d)) * behind + 6, (w) => this.build(w, t, b, 2, fine), 2]); }
      } }
    this.distant(W, eye); return W.sort((a, b) => a[0] - b[0]);
  }
  build(w, t, b, level, cells) {
    b.asked.add(level); if (level === 1) b.stale = false; if (cells) for (const c of cells) c.asked = true;
    this.ask(w, { do: "building", toon: this.toon, tile: t.name, id: b.id, level, cells: cells?.map((c) => c.cell) }, (m) => this.landed.push({ t, parts: m.parts, near: b.d, put: (P) => {
      b.asked.delete(level); if (level === 0) b.far = P; else if (level === 1) { if (b.cells) this.loose(b); b.cells = new Map(); for (const p of P) { const c = b.cells.get(p.cell); if (c) { c.parts.push(p); } else b.cells.set(p.cell, { cell: p.cell, lo: p.lo, hi: p.hi, parts: [p], fine: null, asked: false, d: 1e9 }); } }
      else for (const c of cells) { c.asked = false; const f = P.filter((p) => p.cell === c.cell); if (b.cells?.get(c.cell) === c) c.fine = f.length ? f : null; else for (const p of f) this.shelves.drop(p); }
      this.changed(b.lo, b.hi); } }), () => {});
  }
  loose(b, level) { for (const c of b.cells.values()) { for (const p of c.parts) this.shelves.drop(p); for (const p of c.fine || []) this.shelves.drop(p); } b.cells = null; void level; this.changed(b.lo, b.hi); }

  // each frame. most: bytes that may go to the chip now, so that no picture is late for it
  update(eye, ahead, most = 2.5e6) {
    this.at = [eye[0], eye[2]]; this.pace(performance.now());
    // what's there already gets its place, the nearest first
    this.tidy(); if (this.landed.length > 1) this.landed.sort((a, b) => a.near - b.near); let left = most;
    while (this.landed.length && left > 0) { const l = this.landed[0]; if (l.t?.left) { for (const p of l.done || []) this.shelves.drop(p); this.landed.shift(); continue; } if (!l.done) { l.done = []; l.home = this.shelves.own(l.parts); } while (l.parts.length && left > 0) { const p = l.parts.shift(); left -= p.v.byteLength + p.k * 4; l.done.push(Object.assign(this.shelves.put(p, l.home), { cell: p.cell, lo: p.lo, hi: p.hi })); } if (l.parts.length) break; this.landed.shift(); l.put(l.done); }
    if (this.workers.some(this.free) && this.landed.length < 12) { const now = performance.now(), W = this.wants(eye, ahead); let files = [...this.tiles.values()].filter((t) => t.state === "coming" || t.fine === "coming").length; this.waiting = W.length; for (const [, go, what] of W) { if (what === "files") { if (files < (this.arrived ? Math.hypot(...(this.lead || [0, 0])) > 60 ? 4 : 2 : 1) && !(this.wait > now) && (this.arrived || !this.ready)) { files++; go(); } continue; } const w = this.workers.reduce((a, b) => (b.busy < a.busy ? b : a)); if (!this.free(w)) break; go(w); } } else this.eyeOnly(eye);
  }
  // work is only handed out once a picture. Where those are slow to come, each worker gets as much as it can do until the next, or it would stand idle
  pace(now) { const gap = Math.min(now - (this.last ?? now), 2000); this.last = now; this.line = Math.min(Math.max(Math.round(Math.min(gap, this.gap ?? gap) / 60), 1), 6); this.gap = gap; /* of the last two, so that one that's late by chance changes nothing */ }
  eyeOnly(eye) { for (const t of this.tiles.values()) for (const b of t.things) { b.d = away(b.lo, b.hi, eye); if (b.cells && b.d < REACH.fine * 2) for (const c of b.cells.values()) c.d = away(c.lo, c.hi, eye); } }
  // is all there that somebody standing here sees at once?
  // is a tile you stand on, or close to, not even asked for yet? Those that are know by themselves how far they've got
  missing() { if (!this.at) return true; const { first: [x0, z0], size: s, tiles } = this.index, [x, z] = this.at; return tiles.some((n) => { if (this.tiles.has(n)) return false; const [i, k] = n.split("_").map(Number), X = x0 + i * s, Z = z0 + k * s; return Math.hypot(Math.max(X - x, 0, x - X - s), Math.max(Z - z, 0, z - Z - s)) < 60; }); }
  get ready() { if (this.missing()) return false; const T = [...this.tiles.values()].filter((t) => t.near < 60 && !t.back); return /* none at all is fine: somebody may be where nothing is described */ T.every((t) => t.state === "open" && t.data && (this.toon || Array.isArray(t.ground)) && t.things.every((b) => b.far && (b.d > 40 || b.cells && !b.stale)) && ((t.deep ?? 0) > 60 || t.fine === true)); }
  get idle() { return !this.jobs.size && !this.landed.length && !this.waiting; }

  // grass close by, in squares of 4 m: there from `R` metres, gone again a bit further
  lawns(eye, R = 24) {
    const G = this.grass ||= new Map(), a = Math.floor(eye[0] / 4), b = Math.floor(eye[2] / 4), far = (x, z) => Math.hypot(Math.max(x * 4 - eye[0], 0, eye[0] - x * 4 - 4), Math.max(z * 4 - eye[2], 0, eye[2] - z * 4 - 4), Math.max(eye[1] - (this.height(eye[0], eye[2]) ?? eye[1]) - 3, 0));
    for (const [k, c] of G) { c.d = far(c.x, c.z); if (c.d > R * 1.4 && c.n !== undefined) { if (c.b) { this.gl.deleteBuffer(c.b); this.gl.deleteVertexArray(c.va); } G.delete(k); } }
    const L = []; for (let x = a - 6; x <= a + 6; x++) for (let z = b - 6; z <= b + 6; z++) { const k = `${x} ${z}`, d = far(x, z); if (d < R && !G.has(k)) L.push([d, x, z, k]); } L.sort((p, q) => p[0] - q[0]);
    for (const [d, x, z, k] of L) { const w = this.workers[0]; if (!this.free(w)) break; const n = `${Math.floor((x * 4 + 2 - this.index.first[0]) / this.index.size)}_${Math.floor((z * 4 + 2 - this.index.first[1]) / this.index.size)}`, t = this.tiles.get(n); if (!t || t.state !== "open") continue; const c = { x, z, d, t }; G.set(k, c); this.ask(w, { do: "blades", tile: n, x, z }, (m) => { c.n = m.n; c.at = m.at; }, () => (c.n = 0)); }
    return G.values();
  }

  // ---- what to draw: pieces in sight, the nearest first
  pieces(sees, { level = 2, most = 1e9 } = {}) {
    const L = []; for (const t of this.tiles.values()) if (t.on) for (const b of t.things) { if (b.d > most || !sees(b.lo, b.hi)) continue; if (level && b.cells && b.d < b.reach * 1.15) { for (const c of b.cells.values()) if (sees(c.lo, c.hi)) for (const p of level > 1 && c.fine && c.d < REACH.fine * 1.25 ? c.fine : c.parts) L.push([c.d, p]); } else if (b.far) for (const p of b.far) L.push([b.d, p]); }
    for (const t of this.tiles.values()) if (t.on && Array.isArray(t.walls) && t.near < most) for (const p of t.walls) if (sees(p.lo, p.hi)) L.push([0, p]);
    return L.sort((a, b) => a[0] - b[0]).map((q) => q[1]);
  }
  // the ground in sight, tile by tile, as each has pictures of its own; and what lies along lines, close by
  *grounds(sees) { for (const t of this.tiles.values()) if (t.on && Array.isArray(t.ground)) { const l = t.ground.filter((p) => sees(p.lo, p.hi)); if (l.length) yield [t, l]; } }
  // the simple form of all that isn't there
  beyond(sees) { const on = new Set([...this.tiles.values()].filter((t) => t.on).map((t) => t.code)); return (this.around || []).filter((p) => !on.has(p.cell) && sees(p.lo, p.hi)); }
  edges(sees, eye, most = 200) { const l = []; for (const t of this.tiles.values()) if (Array.isArray(t.lines) && t.near < most) for (const p of t.lines) if (away(p.lo, p.hi, eye) < most && sees(p.lo, p.hi)) l.push(p); return l; }

  // trees and things in sight, by shape: { shape: Shape, list: [stand] }, and those that are only a picture now
  copies(sees, eye, { coarser = 0, most = REACH.gone, cards = true } = {}) {
    const by = new Map(), pictures = new Map(); if (this.toon) return [by, pictures];
    for (const t of this.tiles.values()) { if (!t.on || !t.data) continue; const over = t.near > most; if (over && (!cards || most < REACH.gone)) continue; /* further off there are only trees to see, as pictures. Those were left out too, once, and houses stood bare from 260 m on */ for (const s of over ? t.woods ||= t.stands.filter((s) => s.kind === "tree" || s.kind === "boat" || s.afar) : t.stands) {
      const d = Math.hypot(s.x - eye[0], s.y + s.tall * .5 - eye[1], s.z - eye[2]); if ((s.kind !== "tree" || !cards) && d > (s.kind === "boat" || s.afar ? most * 2.5 : most)) continue; if (!sees([s.x - s.r, s.y, s.z - s.r], [s.x + s.r, s.y + s.tall, s.z + s.r])) continue;
      const R = REACH[s.kind], n = SHAPES[s.shape] ?? 3, /* a boat has a shape of its own colours */ near = s.kind === "tree" ? d / this.leaves : d; let k = 0; while (k < R.length && near > R[k]) k++; if (s.kind === "tree" && k >= 4 && cards) { let l = pictures.get(s.card); if (!l) pictures.set(s.card, l = []); l.push(s); continue; }
      let detail = Math.max(n - 1 - k - coarser, 0), g = this.shape(s.shape, detail); if (!g) this.short = (this.short || 0) + 1; for (let e = 1; !g && e < n; e++) g = this.shapes.get(`${s.shape}/${detail - e}`)?.of || this.shapes.get(`${s.shape}/${detail + e}`)?.of; if (!g) continue; let l = by.get(g); if (!l) { by.set(g, l = []); g.used = performance.now(); } l.push(s); } }
    return [by, pictures];
  }
  // what hasn't been drawn for a while makes room: it's made again in a moment
  tidy(now = performance.now()) { if (now - (this.tidied || 0) < 3000) return; this.tidied = now; for (const [k, s] of this.shapes) if (s.of && now - s.of.used > 20000) { s.of.free(); this.shapes.delete(k); } }
  shape(name, detail) { const key = `${name}/${detail}`; let s = this.shapes.get(key); if (!s) { const w = this.workers.reduce((a, b) => (b.busy < a.busy ? b : a)); if (w.busy > 5) return null; /* it's small, so it may wait in line: in flight nobody is ever free, and there'd be no trees */ this.shapes.set(key, s = { of: null }); this.ask(w, { do: "shape", name, detail }, (m) => { s.of = new Shape(this.gl, m.parts[0]); s.of.used = performance.now(); s.of.high = TREES[name.split(" ")[0]]?.[0]; s.of.leafy = /^(shrub|hedge|bed)/.test(name) || !!TREES[name.split(" ")[0]]; this.changed(); }); } return s.of; }
  // where feet are here: on a quay, a dock, a gangway or the ground, whichever they get to from `feet` without climbing. Null in water, or where there's nothing yet
  floor(x, z, feet = 1e9) { const t = this.tile(x, z); if (!t?.height) return null; const h = t.height(x, z), a = t.floors.flat(x, z) ?? (h < this.sea + .15 ? null : h), b = t.floors.over(x, z); if (a === null || b === null) return a ?? b; const [lo, hi] = a < b ? [a, b] : [b, a]; return hi <= feet + 1 ? hi : lo; }
  tile(x, z) { return this.tiles.get(`${Math.floor((x - this.index.first[0]) / this.index.size)}_${Math.floor((z - this.index.first[1]) / this.index.size)}`); }
  // is there a tile for this spot, whether it has come yet or not?
  has(x, z) { return this.index.tiles.includes(`${Math.floor((x - this.index.first[0]) / this.index.size)}_${Math.floor((z - this.index.first[1]) / this.index.size)}`); }
  height(x, z) { const t = this.tiles.get(`${Math.floor((x - this.index.first[0]) / this.index.size)}_${Math.floor((z - this.index.first[1]) / this.index.size)}`); return t?.height ? t.height(x, z) : null; }
}
