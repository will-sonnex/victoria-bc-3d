// The whole city as it's seen from afar: engine/distance, in this hand's light. Every tile is always there, simply, and gives way where the real one is. Workers make it, tile by tile, the nearest first (maker.js).
import { HEAD, TONE } from "./shaders.js"; import { CARTOON, Distance } from "../../engine/distance/draw.js"; import { lin } from "../../engine/kit/mesh.js";
const f = (l) => `vec3(${l.map((v) => v.toFixed(5)).join(", ")})`, PI = .3183, FADE = .5;      // FADE: seconds in which one takes over from the other
// light from the sky for a side that faces n: an open field, as `field` in maker.js, and eased as all of it is here
export const AMB = { up: [7.7, 11, 16], down: [3.6, 3.7, 3.3], sun: [3.4, 2.6, 1.7] }, eased = (a) => { const g = a[0] * .25 + a[1] * .62 + a[2] * .13; return a.map((v) => g + (v - g) * .62); };
const LIFE = `${HEAD.replace(/#version.*\n/, "")}${TONE}
vec3 amb(vec3 n) { vec3 a = mix(${f(AMB.down)}, ${f(AMB.up)}, .5 + .5 * n.y) + max(dot(n, sun.xyz), 0.) * ${f(AMB.sun)}; return mix(vec3(dot(a, vec3(.25, .62, .13))), a, .62); }
vec3 shine(vec3 c, vec3 n, vec3 p, float up) { float d = dot(n, sun.xyz); return up > 50. ? c * ${PI} * ((power.rgb * max(d, 0.) * .8 + amb(n) * .6) * .62 + vec3(1.5, 1.35, .5) * .09 * (power.rgb * max(-d, 0.) * .5 + amb(n) * .3)) : c * ${PI} * (amb(n) * mix(.72, 1., clamp(up / 6., 0., 1.)) + power.rgb * max(d, 0.)); }
vec3 seen(vec3 c, vec3 p) { vec3 w = p - eye.xyz; float z = length(w); return tone(mix(c, air(w / z), 1. - exp(-z / haze.w))); }
#define LIT ${(2 * 25 * PI).toFixed(4)}
#define SEA true
`;
// for the ground's picture, which has its light in it, 25 being 1
export const soil = (sun, power) => { const flat = Math.max(0, Math.min(1, (sun[1] + .08) / .68)), w = flat * flat * (3 - 2 * flat), up = eased(AMB.up.map((v, i) => v + AMB.sun[i] * sun[1])).map((v) => v / 25); return { shade: .55, low: up.map((v) => v * .92), open: up, sun: 1, warm: power.map((v) => v * sun[1] / w / 25) }; };
// what the words on the ground look like from afar, by the materials they stand for (things.js)
export const PAINT = { grass: [.105, .135, .045], road: [.115, .115, .118], sidewalk: [.33, .32, .29], driveway: [.24, .23, .21], path: [.31, .28, .22], "parking lot": [.125, .125, .127], paving: [.3, .27, .23], earth: [.2, .16, .1], gravel: [.29, .26, .21], water: [.03, .07, .08], dock: [.24, .18, .12], rubber: [.25, .12, .08] };
const TOON = { grass: "#7fb04c", road: "#75777c", sidewalk: "#cfccc2", driveway: "#b9b5aa", path: "#d9cba6", "parking lot": "#808287", paving: "#d3c3ae", earth: "#b79a6d", gravel: "#cdbf9f", water: "#4a9ab4", dock: "#b48c62", rubber: "#c9654a" };
export class Afar {
  constructor(gl, far, marks, toon) {
    this.toon = toon; this.asked = new Set(); this.parts = new Map(); this.gl = gl; this.names = far.names; const life = far.head.soil.map((w) => PAINT[w] || PAINT.gravel), cartoon = far.head.soil.map((w) => lin(TOON[w] || "#cdbf9f"));
    this.d = new Distance(gl, far, { paint: toon ? cartoon : life, trees: far.head.trees.map((k) => lin(k[2]).map((v) => v * (toon ? 1.5 : .72))), look: toon ? `${CARTOON}\n#define SEA true\n` : LIFE, small: true, unit: 13, marks, rest: false });
  }
  get done() { return this.d.tiles.size === this.names.length; }
  // what a worker made of one tile
  put(name, m) { this.d.put(name, m); this.count = (this.count || 0) + 1; if (this.done || this.count % 40 === 0 || this.count === 9) this.d.fresh(); }
  gone() { this.d.gone(); }
  // on(name): is the real one there? While it takes over, or goes, both are there for a moment, in a veil of dots
  draw(view, on, now) {
    const cover = (name) => { let q = this.parts.get(name); const to = on(name) ? 0 : 1; if (!q) this.parts.set(name, q = { v: to, t: now }); if (q.v !== to) { const s = Math.min((now - q.t) / FADE, 1); q.v = Math.max(0, Math.min(1, q.v + Math.sign(to - q.v) * s)); this.moving = now; } q.t = now; return q.v; };
    return this.d.draw({ ...view, cover });
  }
}
