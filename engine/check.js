// The description's format, and what's wrong with one: `wrong(d)` gives a list of sentences, empty if it's all right. The hands may trust whatever comes through here.
// A word that isn't in WORDS is a mistake: something neither hand would draw, and nobody would notice.
// n a number, s text, b yes or no, c a colour, m one of its materials, o one of its openings, p a point [x, z], i the number of a corner, * anything. [x] a list of those, {} words within, ? may be left out
const OPENING = { "round top?": "b", "pointed top?": "n", "casing?": { of: "m", wide: "n", out: "n", "hood?": "b" }, "dressed?": { of: "m", wide: "n", ears: "n", arch: "n", stones: "n", out: "n" }, "stone?": { of: "m", sill: "n", head: "n", out: "n" }, "ring?": { of: "m", wide: "n" }, "wheel?": "n", "wide?": "n", deep: "n", "sill?": "n", "head?": "n", frame: "m", glass: "m", "parts?": [{ from: "n", to: "n", "less?": "n", opens: "s" }], "between?": "m", "bar?": "n", "post?": "n", "two when wider than?": "n", "lintel?": { high: "n", past: "n", out: "n" }, "beside?": { wide: "n", panes: "n" }, "over?": { high: "n", panes: "n", "panes when narrow": "n" }, "leaves?": "n", "rim?": "n", "handles?": "m", "step?": { of: "m", high: "n", out: "n" }, "pane?": "n", "rows?": ["n"], "across?": "n" };
const MATERIAL = { is: "s", "finish?": "s", colour: "c", "tones?": ["c"], "course?": "n", "block?": ["n"], "joint?": "n", "swell?": "n", "years?": "n", "wear?": ["s"], "blind?": "c" };
const LEDGE = { at: "n", high: "n", out: "n" };
const CROWN = { frieze: { from: "n", to: "n", out: "n", of: "m" }, string: { from: "n", to: "n", out: "n" }, "half rounds": { every: "n", radius: "n", at: "n", petals: "n" }, brackets: { every: "n", wide: "n", from: "n", to: "n", out: "n", cap: { wide: "n", high: "n", out: "n" } }, cornice: { from: "n", to: "n", out: "n" }, parapet: { from: "n", to: "n", coping: "n" }, ball: { radius: "n", on: { wide: "n", high: "n" }, cap: { wide: "n", high: "n" }, high: "n" } };
const PIER = { foot: { from: "n", to: "n", out: "n" }, out: "n", banded: { from: "n", to: "n", bands: "n", first: "n", every: "n", high: "n", slit: "n", edge: "n" }, weave: { at: "n", every: "n", arm: "n", thick: "n", out: "n" }, caps: [LEDGE], fluted: { spans: ["*"], flutes: "n", "flutes when narrow": "n", narrow: "n", "beads each": "n", bead: "n" } };
// a stretch of wall, or a wall itself: x is a number from its left end, or "right - 1" from the other (x)
const BOX = { of: "m", from: ["x"], to: ["x"] }, SIGN = { "says?": "s", at: ["x"], out: "n", "high?": "n", "of?": "c", "board?": { of: "c", from: ["x"], to: ["x"] } }, HOLE = { id: "s", is: "o", "from?": ["x"], "to?": ["x"], "middle?": ["x"], "radius?": "n" };
// what ordinary houses have: docs/DESCRIBING.md, 2
const RAIL = { is: "s", of: "m", high: "n" }, PITCHED = { id: "s", is: "s", of: "m", "outline?": ["p"], eave: "n", ridge: "n", "along?": ["p"], out: "n", edge: { of: "m", high: "n" }, "gable of?": "m" };
const HOUSE = { "bay windows?": [{ id: "s", from: "x", to: "x", out: "n", sides: "s", low: "n", high: "n", wall: "m", front: [HOLE], side: [HOLE], roof: { of: "m", high: "n" } }], "decks?": [{ id: "s", from: "x", to: "x", out: "n", at: "n", thick: "n", of: "m", rail: RAIL }],
  "porches?": [{ id: "s", from: "x", to: "x", out: "n", floor: "n", of: "m", "arched?": "*", "posts?": { of: "m", at: ["x"], wide: "n", to: "n" }, "rail?": RAIL, "roof?": { is: "s", of: "m", low: "n", high: "n", out: "n" }, "steps?": { of: "m", from: "x", to: "x", count: "n" } }] };
// one of a kind: a shape of its own, as plain data. Exactly one of the last five says its shape
const BODY = { id: "s", is: "s", of: "m", at: ["n"], "turned?": "n", "sides?": "n", "spun?": ["p"], "raised?": { outline: ["p"], high: "n", "top?": "n" }, "box?": ["n"], "ball?": ["n"], "cut?": { outline: ["p"], deep: "n" }, "along?": { path: ["*"], radius: "n" } };
const PATTERN = { "out?": "n", "top?": "n", "openings?": [HOLE], "blocks?": [BOX], "rails?": [{ of: "m", from: "x", to: "x", profile: ["p"], "panes?": "n" }], "signs?": [SIGN], "banners?": [{ at: ["x"], stripes: ["c"], first: "n" }] };
const WALL = { ...PATTERN, ...HOUSE, "rows?": [{ of: "s", from: "x", to: "x", "times?": "n" }], "slants?": ["p"], "columns?": [{ of: "m", at: ["n"], from: "n", to: "n", radius: "n" }], "arches?": [{ of: "m", middle: ["n"], half: "n", high: "n", wide: "n", out: "n" }], "dormers?": [{ id: "s", at: "n", wide: "n", high: "n", "finial?": "b" }], "chimneys?": [{ at: "n", wide: "n", deep: "n", top: "n", pots: "n" }],
  id: "s", "is?": "s", "seed?": "n", "taller?": "n", "back?": "*", "bays?": [{ id: "s", at: "n", lights: "n", "panels?": ["s"], "hood?": "b" }], "ground?": [{ id: "s", is: "o", at: "n", wide: "n" }], "piers?": [{ id: "s", "at?": "n", "from right?": "n", wide: "n" }], "gate?": { id: "s", "wide less": "n", head: "n", across: "n", rows: "n", of: "m" }, "balconies?": { out: "n", at: ["n"], seed: "n" } };
const PART = { id: "s", wall: "m", "trim?": "m", below: "n", top: "n", outline: ["p"], walls: [WALL], "courses?": [LEDGE],
  "patterns?": "*", "pitched roofs?": [PITCHED], "bodies?": [BODY], "courtyards?": "*", "ledges?": [{ of: "m", profile: ["p"], "gaps?": "*" }], "foot of stone?": { of: "m", from: "n", to: "n", out: "n" }, "corner stones?": { of: "m", from: "n", to: "n", high: "n", long: ["n"], out: "n" }, "brackets?": { of: "m", "on?": ["s"], every: "n", wide: "n", high: "n", out: "n", at: "n" },
  "steep roof?": { of: "m", from: "n", to: "n", out: "n", in: "n", hollow: "n", edge: { of: "m", high: "n", out: "n" }, top: "m" }, "dormer?": { of: "m", roof: "m", is: "o", at: "n", back: "n", deep: "n" }, "chimney?": { of: "m", from: "n", back: "n", pot: "m" },
  roofs: [{ of: "m", at: "n", "corners?": ["i"], "and?": ["p"] }], "glass floors": [{ id: "s", at: "n", high: "n", pane: "n", out: "n", edge: "n", of: "m", frame: "m", outline: ["p"] }],
  "storeys?": [{ id: "s", sill: "n", head: "n", opening: "o", "grows?": "n" }], "pair?": { gap: "n" }, "sills?": { high: "n", past: "n", out: "n" }, "base?": { to: "n", of: "m", foot: { to: "n", of: "m", out: "n", cap: { from: "n", to: "n", out: "n", of: "m" } }, "lamps?": { at: "n", between: "s", of: "m" } }, "crown?": CROWN, "crowns?": [{ corners: ["i"], "taller?": "n", "balls?": ["p"] }],
  "panel?": { high: "n", single: "n", double: ["n"], apart: "n", button: "n", out: "n", rows: "*" }, "hood?": { half: "n", at: "n", high: "n", out: "n", blocking: { half: "n", to: "n", out: "n" }, consoles: { apart: "n", wide: "n", high: "n", out: "n", at: "n" } }, "pier?": PIER, "back of tower?": { from: "n", to: "n", corners: ["i"], of: "m" },
  "bay?": { about: "n", holds: [{ is: "o", "half?": "n", "sill?": "n", "head?": "n", "sides?": ["n"] }] }, "foot?": { high: "n", out: "n", of: "m" }, "balcony?": { of: "m", floor: "n", rail: "n", "bar every": "n", post: "n", door: { high: "n", less: "n", across: "n", rows: ["n"] } }, "eave?": { at: "n", high: "n", out: "n", of: "m" } };
const WORDS = { id: "s", name: "s", "type?": "s", "seed?": "n", "frame?": ["n"], units: "s", known: "*", "blinds?": "*", materials: "*", openings: "*", parts: [PART], "grounds?": { "surfaces?": [{ id: "s", is: "s", "up?": "n", rings: [["p"]] }], "fences?": [{ id: "s", is: "s", way: ["p"], high: "n", wide: "n", of: "c", "posts?": "c", "gates?": "*" }] } };
// how anything is known. The first word of each line in `known` is one of these
const KNOWN = ["measured", "seen", "guessed"];

// what an opening at the ground is, by what it has and never by what it's called
const SORTS = [["lintel", "post", "two when wider than", "bar"], ["pane", "rows"], ["leaves", "beside", "over", "rim", "handles", "step"]], sort = (o) => SORTS.some((s) => s[0] in o && s.every((w) => w in o));

export function wrong(d) {
  const out = [], say = (at, what) => out.push(`${at || "the whole of it"}: ${what}`), M = d.materials || {}, O = d.openings || {};
  const plain = (v) => v && typeof v === "object" && !Array.isArray(v);
  const see = (v, w, at, part) => {
    if (w === "*") return;
    if (Array.isArray(w)) { if (!Array.isArray(v)) return say(at, "should be a list"); v.forEach((x, i) => see(x, w[0], `${at}/${x?.id ?? i + 1}`, part)); return; }
    if (typeof w === "object") {
      if (!plain(v)) return say(at, "should have words of its own");
      for (const k of Object.keys(w)) { const may = k.endsWith("?"), n = may ? k.slice(0, -1) : k; if (n in v) see(v[n], w[k], at ? `${at}/${n}` : n, part); else if (!may) say(at, `"${n}" is missing`); }
      for (const k of Object.keys(v)) if (!(k in w) && !(`${k}?` in w)) say(at, `nobody knows the word "${k}"`);
      return;
    }
    const ok = { n: () => Number.isFinite(v), s: () => typeof v === "string" && v !== "", x: () => Number.isFinite(v) || typeof v === "string" && /^right( [-+] [\d.]+)?$/.test(v), b: () => typeof v === "boolean", c: () => /^#[0-9a-f]{6}$/.test(v), m: () => typeof v === "string" && Object.hasOwn(M, v), o: () => typeof v === "string" && Object.hasOwn(O, v), p: () => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite), i: () => Number.isInteger(v) && v >= 0 && v < (part?.outline?.length ?? 0) }[w]();
    if (!ok) say(at, `${JSON.stringify(v)} isn't ${{ n: "a number", x: "a number or 'right - 1'", s: "text", b: "yes or no", c: "a colour like #a0b1c2", m: "one of its materials", o: "one of its openings", p: "a point [x, z]", i: "one of its corners" }[w]}`);
  };
  see(d, { ...WORDS, parts: "*" }, ""); if (!Array.isArray(d.parts)) { say("parts", "should be a list"); return out; }
  for (const [k, m] of Object.entries(M)) see(m, MATERIAL, `materials/${k}`);
  for (const [k, o] of Object.entries(O)) see(o, OPENING, `openings/${k}`);
  d.parts.forEach((p, i) => see(p, PART, `parts/${p?.id ?? i + 1}`, p));
  for (const p of d.parts) for (const [k, q] of Object.entries(p?.patterns || {})) see(q, PATTERN, `parts/${p.id}/patterns/${k}`, p);
  for (const [k, v] of Object.entries(d.known || {})) if (typeof v !== "string" || !KNOWN.includes(v.split(/[ :,]/)[0])) say(`known/${k}`, `should begin with ${KNOWN.join(", ")}`);
  if (!M.glass) say("materials", '"glass" is missing'); else if (!M.glass.blind) say("materials/glass", '"blind" is missing');
  if (out.length) return out;

  // what each word means fits: from here on they're all there
  const lights = new Set(), ids = new Map(), id = (v, at) => { ids.has(v) ? say(at, `the id "${v}" is also ${ids.get(v)}`) : ids.set(v, at); };
  for (const p of d.parts) {
    const at = `parts/${p.id}`, P = p.outline; id(p.id, at); for (const f of p["glass floors"]) id(f.id, `${at}/${f.id}`);
    if (p.walls.length !== P.length - 1) say(at, `${P.length} corners need ${P.length - 1} walls, and there are ${p.walls.length}`);
    if (p.top <= p.below) say(at, "its top is under its foot");
    for (const w of ["trim", "base", "crown", "pair", "sills", "pier", "panel", "hood"]) if (p.storeys && !p[w]) say(at, `with storeys it needs "${w}"`);
    if (!p.patterns && !p.storeys && !p.bay && !p.walls.some((w) => w.openings)) say(at, "it has neither storeys, nor a bay, nor patterns, nor openings");
    for (const w of ["foot", "courses"]) if (p.bay && !p[w]) say(at, `with a bay it needs "${w}"`);
    if (p.storeys && !p.courses) say(at, 'with storeys it needs "courses"');
    (p.storeys || []).forEach((s, i, a) => { if (s.head <= s.sill) say(`${at}/storeys/${s.id}`, "its head is under its sill"); if (i && s.sill < a[i - 1].head) say(`${at}/storeys/${s.id}`, "it begins in the one below"); if (s.head > p.top) say(`${at}/storeys/${s.id}`, "it goes over the top"); if (!O[s.opening].parts || !O[s.opening].wide) say(`${at}/storeys/${s.id}`, `the opening "${s.opening}" needs "wide" and "parts"`); });
    for (const w of p.walls) for (const b of w.bays || []) for (const s of p.storeys || []) for (let k = 1; k <= b.lights; k++) lights.add(`${b.id}/${s.id}/${k}`);
    for (const y of p.courtyards || []) { see(y, { id: "s", outline: ["p"], walls: [WALL] }, `${at}/${y?.id}`, p); if (out.length) return out; id(y.id, `${at}/${y.id}`); if (y.walls.length !== y.outline.length - 1) say(`${at}/${y.id}`, `${y.outline.length} corners need ${y.outline.length - 1} walls`); for (const w of y.walls) { id(w.id, `${at}/${y.id}/${w.id}`); for (const o of w.openings || []) id(o.id, `${at}/${y.id}/${o.id}`); } }
    for (const b of p.bodies || []) { const q = `${at}/${b.id}`, n = ["spun", "raised", "box", "ball", "cut", "along"].filter((k) => k in b); id(b.id, q); if (n.length !== 1) say(q, "it needs one shape: spun, raised, box, ball, cut or along"); if (b.at.length !== 3) say(q, '"at" is [x, y, z]'); if (b.spun?.some((v, i, a) => v[0] < 0 || (i && v[1] < a[i - 1][1]))) say(q, "a profile goes from the bottom up, and no radius is under 0"); for (const k of ["box", "ball"]) if (b[k] && (b[k].length !== 3 || b[k].some((v) => v <= 0))) say(q, `"${k}" is three sizes`); if (b.along && !(b.along.path.length > 1 && b.along.path.every((v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite)))) say(q, "a path is points [x, y, z]"); }
    for (const r of p["pitched roofs"] || []) { const q = `${at}/${r.id}`; id(r.id, q); if (!["gable", "hip", "shed"].includes(r.is)) say(q, `nobody can draw a ${r.is} roof`); if (r.ridge <= r.eave) say(q, "its ridge is under its eaves"); if (r.along && r.along.length !== 2) say(q, '"along" is the two ends of the ridge'); if (r.is !== "hip" && !r.along) say(q, `a ${r.is} needs "along"`); }
    p.walls.slice(0, P.length - 1).forEach((w, i) => {
      const L = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]), q = `${at}/${w.id}`; id(w.id, q); if (L < .05) say(q, "it has no length");
      const row = (list, name) => list.filter(Boolean).sort((a, b) => a[0] - b[0]).forEach(([a, b, n], k, all) => { if (a < 0 || b > L) say(`${q}/${n}`, `${name} from ${a.toFixed(2)} to ${b.toFixed(2)}, on a wall of ${L.toFixed(2)}`); if (k && a < all[k - 1][1]) say(`${q}/${n}`, `it runs into ${all[k - 1][2]}`); });
      for (const x of [...(w.bays || []), ...(w.ground || []), ...(w.piers || []), ...(w.gate ? [w.gate] : [])]) id(x.id, `${q}/${x.id}`);
      if (!p.storeys && (w.bays || w.ground || w.piers)) say(q, "bays, ground and piers are for a part with storeys");
      // patterns: they're there, on the wall, and don't run into each other. Their openings are named after the place, so those names are never the same twice
      const X = (v, W) => (typeof v === "string" ? W + (+v.slice(5).replaceAll(" ", "") || 0) : v), inside = (q, W, at) => { for (const o of q.openings || []) { if (!o.radius === !(o.from && o.to)) { say(`${at}/${o.id}`, 'it needs "from" and "to", or "middle" and "radius"'); continue; } const [a, b] = o.radius ? [X(o.middle[0], W) - o.radius, X(o.middle[0], W) + o.radius] : [X(o.from[0], W), X(o.to[0], W)]; if (a < -.01 || b > W + .01 || a >= b) say(`${at}/${o.id}`, `from ${a.toFixed(2)} to ${b.toFixed(2)}, on ${W.toFixed(2)}`); if (!O[o.is].across || !O[o.is].rows) say(`${at}/${o.id}`, `the opening "${o.is}" needs "across" and "rows"`); } };
      inside(w, L, q); for (const o of w.openings || []) { id(o.id, `${q}/${o.id}`); lights.add(o.id); } for (const o of w.dormers || []) id(o.id, `${q}/${o.id}`); if ((w.dormers && !p.dormer) || (w.chimneys && !p.chimney)) say(q, 'dormers and chimneys need "dormer" and "chimney" in their part');
      row((w.rows || []).map((r) => [X(r.from, L), X(r.to, L), r.of]).map(([a, b, n]) => [a + .02, b - .02, n]), "a pattern"); (w.rows || []).forEach((r) => { const t = p.patterns?.[r.of]; if (!t) return say(q, `there's no pattern "${r.of}"`); if (t.out && !t.top) say(q, `the pattern "${r.of}" steps out, so it needs "top"`); inside(t, (X(r.to, L) - X(r.from, L)) / (r.times || 1), `${q}/${r.of}`); });
      for (const o of w["bay windows"] || []) { id(o.id, `${q}/${o.id}`); for (const h of [...o.front, ...o.side]) { id(h.id, `${q}/${h.id}`); lights.add(h.id); } if (!["square", "slanted"].includes(o.sides)) say(`${q}/${o.id}`, "its sides are square or slanted"); if (o.high <= o.low) say(`${q}/${o.id}`, "it's upside down"); }
      for (const o of w.blocks || []) if (o.from.length !== 3 || o.to.length !== 3) say(q, "a block goes from [x, y, z] to [x, y, z]: along the wall, up, and how far it stands out");
      for (const o of [...(w.porches || []), ...(w.decks || [])]) { id(o.id, `${q}/${o.id}`); if (o.rail && !["bars", "glass", "solid"].includes(o.rail.is)) say(`${q}/${o.id}`, "a rail is bars, glass or solid"); }
      for (const k of ["bay windows", "porches"]) { const all = (w[k] || []).map((o) => [X(o.from, L), X(o.to, L), o]); for (const [a, b, o] of all) if (a < -3 || b > L + 3 || a >= b) say(`${q}/${o.id}`, `from ${a.toFixed(2)} to ${b.toFixed(2)}, on a wall of ${L.toFixed(2)}`); }
      if (w.balconies && !p.balcony) say(q, 'balconies need the word "balcony" in its part');
      for (const s of p.storeys || []) row((w.bays || []).map((b) => { const t = b.lights * O[s.opening].wide + (b.lights - 1) * p.pair.gap; return [b.at - t / 2, b.at + t / 2, b.id]; }), "windows");
      row((w.ground || []).map((g) => [g.at - g.wide / 2, g.at + g.wide / 2, g.id]), "an opening"); for (const g of w.ground || []) if (O[g.is].sill === undefined || O[g.is].head === undefined) say(`${q}/${g.id}`, `the opening "${g.is}" needs "sill" and "head"`); else if (!sort(O[g.is])) say(`${q}/${g.id}`, `the opening "${g.is}" is no window with a lintel, no shop window (pane, rows) and no door (leaves)`);
      for (const r of w.piers || []) if ((r.at === undefined) === (r["from right"] === undefined)) say(`${q}/${r.id}`, 'it needs "at" or "from right", and only one');
    });
  }
  for (const [k, v] of Object.entries(d.blinds || {})) { if (!lights.has(k)) say(`blinds/${k}`, "there's no such window"); if (!(v >= 0 && v <= 1)) say(`blinds/${k}`, "how far down goes from 0 to 1"); }
  return out;
}

// ---- a house's line (expand.js): which words it may have, and what they may say. T: the types it's for. Gives a list of sentences like `wrong`
const LINE = "id type seed outline holes foot ground top ridge lie roof door front walk against known also as on without year open path steps room paint slices splice brick sources lower bodies window upper".split(" "), FACTS = { walls: "s", colours: "c", "roof colour": "c", storeys: "n", porch: ["none", "small", "full"], "arched porch": "b", bay: "*", "bay sides": "*", balconies: "*", "balcony colour": "c", awning: "b", arched: "b", attic: "b", brackets: "b", finials: "b", chimneys: "*", dormers: "*", "gable over": "b", "gable colour": "c", "half timber": "*", pairs: "n", shutters: "c", shops: "*", "steps colour": "c", "wide windows": "*", fence: "fence", "fence colour": "c", "fence high": "n", "fence posts": "c", "side fence": "n", "front edge": "*", "side edges": "*", drives: "*", "room at the side": "*" }, ALL = new Set([...LINE, ...Object.keys(FACTS)]);
const near = (w, list) => { const d = (a, b) => { let r = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(r[j] + 1, q[j - 1] + 1, r[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); r = q; } return r[b.length]; }; const [n, best] = [...list].map((q) => [d(w, q), q]).sort((a, b) => a[0] - b[0])[0]; return n <= Math.max(2, w.length / 3) ? `. Did you mean "${best}"?` : ""; };
export function wrongLine(h, T) {
  const out = [], hex = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v), say = (s) => out.push(s);
  for (const k of Object.keys(h)) if (!ALL.has(k)) say(`nobody knows the word "${k}"${near(k, ALL)}`);
  for (const k of ["id", "type", "outline", "foot", "ground", "top", "known"]) if (h[k] === undefined) say(k === "known" ? "doesn't say how anything is known (`known`)" : `has no \`${k}\``); if (out.length && !Array.isArray(h.outline)) return out;
  if (h.type !== undefined && !T.types[h.type]) say(`there's no type "${h.type}"${near(h.type, Object.keys(T.types))}`);
  for (const [k, what] of Object.entries(FACTS)) { const v = h[k]; if (v === undefined) continue;
    if (what === "c" && ![v].flat().every(hex)) say(`\`${k}\` wants colours like "#7f9276", and not ${JSON.stringify(v)}`); if (what === "n" && typeof v !== "number") say(`\`${k}\` wants a number, and not ${JSON.stringify(v)}`); if (what === "b" && typeof v !== "boolean") say(`\`${k}\` is true or false, and not ${JSON.stringify(v)}`);
    if (Array.isArray(what) && !what.includes(v)) say(`\`${k}\` is one of ${what.join(", ")}, and not ${JSON.stringify(v)}`); if (what === "fence" && v !== "none" && !T.fences[v]) say(`there's no fence "${v}": ${["none", ...Object.keys(T.fences)].join(", ")}`); }
  if (h.walls !== undefined && !T.materials[h.walls]) say(`there are no walls of "${h.walls}"${near(h.walls, Object.keys(T.materials))}: they're in \`materials\` in types.json`);
  const O = h.outline; if (O.length < 3 || O.some((p) => !Array.isArray(p) || p.length !== 2 || p.some((v) => typeof v !== "number"))) say("its outline isn't a list of three or more corners [x, z]"); else {
    if (h.front !== undefined && !(Number.isInteger(h.front) && h.front >= 0 && h.front < O.length)) say(`its front is side ${h.front}, and it has sides 0 to ${O.length - 1}`); let a = 0; O.forEach((p, i) => { const q = O[(i + 1) % O.length]; a += p[0] * q[1] - q[0] * p[1]; }); if (a > 0) say("its outline goes round the wrong way, so its walls would face in: turn the order of its corners round"); if (h.lie && h.lie.length !== O.length) say(`\`lie\` has ${h.lie.length} heights for ${O.length} corners`); }
  if (h.top <= h.ground) say(`its walls end (${h.top}) under its ground floor (${h.ground})`); if (h.fence && h.fence !== "none" && !h["front edge"]) say("has a `fence`, but no `front edge` to put it along"); return out;
}
