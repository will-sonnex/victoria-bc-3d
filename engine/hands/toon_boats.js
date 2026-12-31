// The cartoon hand, for boats that lie at a dock. Each is made as the things in toon_things.js are: x to its left, y up from the water, z towards its bow, 0 in its middle. A description says how long and wide one is,
// its colour (`of`) and that of its canvas or stripe (`trim`); the rest follows from its kind. From afar a mast is what you see of a sailing boat, so it's there at every level, a little thicker each time.
import { dice, shade } from "./toon.js";
import { Math } from "../kit/same.js";
const WHITE = "#f1eee4", GLASS = "#33505e", STEEL = "#cfd3d3", DARK = "#2a2f33", WOOD = "#9a6a3e", TEAK = "#c9ab7c";
const both = (f) => { f(-1); f(1); };
// How each kind is built, as parts of its own length or width. high: from the water to the deck. aft: how wide it still is at the stern. blunt: how round the bow is, from above. rise: how much higher the bow is
export const BUILD = {
  "sailing boat": { long: 10, wide: .31, high: .095, aft: .72, blunt: .85, rise: .35 }, "motor boat": { long: 7.5, wide: .34, high: .115, aft: .92, blunt: .62, rise: .5 }, speedboat: { long: 5.6, wide: .37, high: .11, aft: .92, blunt: .62, rise: .5 }, "cabin cruiser": { long: 11, wide: .33, high: .115, aft: .92, blunt: .58, rise: .7 },
  "motor yacht": { long: 24, wide: .25, high: .095, aft: .9, blunt: .62, rise: .8 }, "tour boat": { long: 18, wide: .29, high: .085, aft: .9, blunt: .6, rise: .5 }, "inflatable boat": { long: 7, wide: .36, high: .09, aft: 1, blunt: .5, rise: .5 },
  "rowing boat": { long: 3.6, wide: .38, high: .13, aft: .6, blunt: .75, rise: .5 }, canoe: { long: 7, wide: .14, high: .06, aft: 0, blunt: .8, rise: .5 },
};
function boat(scene, s, t) {
  const b = BUILD[t.is], L = t.long || b.long, B = t.wide || L * b.wide, F = L * b.high, W = (h) => scene.w(h), see = (v) => scene.see(v), n = see(.05) ? 10 : see(.1) ? 7 : see(.3) ? 4 : 3, wide = (v) => (v > .99 ? .02 : B / 2 * (v < .5 ? b.aft + (1 - b.aft) * Math.sin(Math.PI * v) : Math.pow(Math.cos((v - .5) * Math.PI), b.blunt))), high = (v) => F * (1 + b.rise * Math.pow(Math.max(v - .35, 0), 1.5) * 1.9);
  const T = [...Array(n + 1)].map((_, i) => i / n), Z = (v) => (v - .5) * L, o = { L, B, F, W, see, wide, high, Z, T, r: dice(t.id), white: W(WHITE), glass: W(GLASS), of: W(t.of || WHITE), trim: W(t.trim || "#2f4e74"), R: scene.k.round };
  // its sides, in bands from the water up: [how wide, how high, colour]
  o.hull = (bands) => { for (let k = 1; k < bands.length; k++) for (const q of [1, -1]) for (let j = 0; j < n; j++) { const at = (v, [w, h]) => [q * wide(v) * w, h < 0 ? h : high(v) * h, Z(v) - (v > .99 ? (1 - Math.max(h, 0)) * F * .7 : 0)], P = [at(T[j], bands[k - 1]), at(T[j + 1], bands[k - 1]), at(T[j + 1], bands[k]), at(T[j], bands[k])], N = [j, j + 1, j + 1, j].map((i, u) => { const e = Math.max(T[i] - .5, 0) * 1.5, m = [q, u > 1 ? .25 : -.25, e], l = Math.hypot(...m); return m.map((x) => x / l); }); s.face(q > 0 ? P.reverse() : P, q > 0 ? N.reverse() : N, bands[k][2]); }
    const E = bands.map(([w, h]) => [wide(0) * w, h < 0 ? h : F * h]); if (b.aft) for (let k = 1; k < E.length; k++) s.quad([E[k - 1][0], E[k - 1][1], Z(0)], [-E[k - 1][0], E[k - 1][1], Z(0)], [-E[k][0], E[k][1], Z(0)], [E[k][0], E[k][1], Z(0)], bands[k][2], [0, 0, -1]); };
  o.deck = (c, from = 0, h = 1, w = 1) => { const V = T.filter((v) => v > from + .02); V.unshift(from); for (let j = 0; j < V.length - 1; j++) { const [a, e] = [V[j], V[j + 1]]; s.quad([wide(a) * w, high(a) * h, Z(a)], [-wide(a) * w, high(a) * h, Z(a)], [-wide(e) * w, high(e) * h, Z(e)], [wide(e) * w, high(e) * h, Z(e)], c, [0, 1, 0]); } };
  // an open boat: a floor, and its sides seen from inside
  o.open = (c, floor) => { o.deck(c, 0, floor, .9); if (see(.2)) for (const q of [1, -1]) for (let j = 0; j < n; j++) { const P = [[q * wide(T[j]) * .9, high(T[j]) * floor, Z(T[j])], [q * wide(T[j + 1]) * .9, high(T[j + 1]) * floor, Z(T[j + 1])], [q * wide(T[j + 1]), high(T[j + 1]), Z(T[j + 1])], [q * wide(T[j]), high(T[j]), Z(T[j])]]; s.face(q < 0 ? P.reverse() : P, [-q, 0, 0], shade(c, .85)); } };
  // a cabin from z = a to e: its front leans back, with a band of windows and a roof that sticks out a little
  o.cabin = (a, e, w, y, h, lean = .6) => { const at = (u, out = 0) => { const k = w * (1 - .08 * u) + out; return [[k, y + h * u, a + h * .1 * u - out], [-k, y + h * u, a + h * .1 * u - out], [-k, y + h * u, e - h * lean * u + out], [k, y + h * u, e - h * lean * u + out]]; }, ring = (lo, hi, c) => { for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; s.quad(lo[i], lo[j], hi[j], hi[i], c); } };
    if (!see(.2)) { ring(at(0), at(1), o.white); const u = at(1); s.quad(u[3], u[0], u[1], u[2], o.white, [0, 1, 0]); return; }
    ring(at(0), at(.4), o.white); ring(at(.4), at(.88), o.glass); if (see(.07)) for (const q of [1, -1]) for (const v of [0, .5, 1]) { const p = at(.4, .02), u = at(.88, .02), [i, j] = q > 0 ? [0, 3] : [1, 2], m = (A) => A[i].map((x, k) => x + (A[j][k] - x) * v), [lo, hi] = [m(p), m(u)], d = .05, P = [[lo[0], lo[1], lo[2] + d], [lo[0], lo[1], lo[2] - d], [hi[0], hi[1], hi[2] - d], [hi[0], hi[1], hi[2] + d]]; s.face(q > 0 ? P : P.reverse(), [q, 0, 0], o.white); }
    const u = at(.88); s.box(-w * .97, y + h * .88, a - .12, w * .97, y + h, u[2][2] + .12, o.white, o.R); };
  // a rail round the front, on thin posts
  o.rail = (from, h, c = W(STEEL)) => { if (!see(.03)) return; const V = [from, ...T.filter((v) => v > from + .04)]; both((q) => { const P = V.map((v) => [q * wide(v) * .93, high(v) + h, Z(v) - (v > .99 ? .12 : 0)]); s.pipe(P, .02, 3, c); for (let i = 0; i < P.length - 1; i += 2) s.pipe([[P[i][0], P[i][1] - h, P[i][2]], P[i]], .016, 3, c); }); };
  o.motors = (many) => { if (see(.12)) for (let k = 0; k < many; k++) { const x = (k - (many - 1) / 2) * .62; s.box(x - .2, F * .75, Z(0) - .62, x + .2, F * .75 + .62, Z(0) - .08, W(DARK), o.R, "b"); if (see(.05)) s.box(x - .08, -.3, Z(0) - .42, x + .08, F * .75, Z(0) - .2, W(STEEL), 0, "bt"); } };
  o.fenders = () => { if (see(.05)) both((q) => { for (const v of [.18, .38, .56]) s.pipe([[q * (wide(v) + .08), F * .15, Z(v)], [q * (wide(v) + .08), F * .15 + .55, Z(v)]], .1, 5, o.trim); }); };
  // the ball that hides a radar
  o.radar = (y, z) => { if (see(.09)) { s.pipe([[0, y, z], [0, y + .5, z]], .05, 4, o.white); s.turned([[.2, .5], [.26, .6], [.26, .85], [.12, 1.05], [.01, 1.08]], [0, y, z], see(.05) ? 8 : 5, o.white); } };
  return o;
}
export const BOATS = {
  sailing_boat(s, t) {
    const o = boat(this, s, t), { L, B, F, W, see, of, white, trim, Z, wide, high } = o, m = W("#dfe1df"), h = L * 1.2, zm = L * .08, y = F * 1.05; o.hull(see(.07) ? [[.7, -.2, trim], [.8, .16, trim], [1, .84, of], [1, 1, trim]] : [[.78, -.2, of], [1, 1, of]]); o.deck(W("#e6dfcc"));
    // the cabin is low, and behind it is where you sit and steer
    if (see(.3)) { s.box(-B * .27, F, -L * .13, B * .27, y + .38, L * .2, white, o.R, "b"); if (see(.05)) both((q) => s.box(q * B * .27 - .012, y + .1, -L * .1, q * B * .27 + .012, y + .27, L * .15, o.glass, 0, "kfbt")); } if (see(.09)) { s.box(-B * .2, F + .02, -L * .4, B * .2, F + .03, -L * .16, W(TEAK), 0, "blrkf"); both((q) => s.box(q * B * .22, F, -L * .4, q * B * .3, F + .28, -L * .15, white, o.R, "b")); s.pipe([[0, F, -L * .33], [0, F + .75, -L * .33]], .05, 4, white); }
    s.pipe([[0, F, zm], [0, y + h, zm]], see(.1) ? [.085, .06] : see(.3) ? [.11, .09] : .13, see(.04) ? 7 : 3, m);
    // the big sail lies on its boom under a cover, the one in front is rolled up on its wire
    if (see(.3)) s.pipe([[0, y + 1.3, zm - .1], [0, y + 1.22, zm - L * .2], [0, y + 1.12, zm - L * .38]], [.17, .19, .09], see(.05) ? 7 : 4, trim); if (see(.12)) s.pipe([[0, y + h * .93, zm], [0, high(.97) + .1, Z(.97)]], see(.05) ? .05 : .06, 3, white);
    if (see(.05)) { const a = W("#a9adac"); s.pipe([[0, y + h, zm], [0, F, Z(.01)]], .014, 3, a); both((q) => { for (const [e, d] of [[.75, 0], [.45, -.3]]) s.pipe([[0, y + h * e, zm], [q * wide(.55) * .95, F, zm + d]], .014, 3, a); }); for (const e of [.45, .72]) s.box(-B * .25, y + h * e, zm - .03, B * .25, y + h * e + .05, zm + .03, m, 0); } o.rail(.02, .55); o.fenders();
  },
  motor_boat(s, t) {
    const o = boat(this, s, t), { L, B, F, W, see, of, white, trim, Z } = o; o.hull(see(.07) ? [[.74, -.2, of], [1, .72, of], [1, 1, trim]] : [[.8, -.2, of], [1, 1, of]]); if (see(.2)) { o.deck(white, .52); o.deck(W("#d9cfba"), 0, .55, .92); s.quad([B * .47, F * .5, Z(.52)], [-B * .47, F * .5, Z(.52)], [-B * .47, F * 1.03, Z(.52)], [B * .47, F * 1.03, Z(.52)], white, [0, 0, -1]); } else o.deck(white);
    // a windscreen, seats, and a roof of cloth on a frame
    if (see(.2)) for (const f of [1, -1]) { const P = [[-B * .4, F, L * .06], [B * .4, F, L * .06], [B * .33, F + .62, -L * .03], [-B * .33, F + .62, -L * .03]]; s.quad(...(f > 0 ? P : P.reverse()), o.glass); } if (see(.12)) { both((q) => s.box(q * B * .1, F * .55, -L * .1, q * B * .36, F + .3, -L * .04, white, o.R, "b")); s.box(-B * .38, F * .55, -L * .44, B * .38, F + .12, -L * .36, trim, o.R, "b"); } if (t.trim) { const y = F + 1.35; s.box(-B * .4, y, -L * .3, B * .4, y + .1, L * .02, trim, o.R); if (see(.05)) both((q) => { for (const z of [-L * .28, -L * .02]) s.pipe([[q * B * .42, F, -L * .15], [q * B * .38, y, z]], .022, 3, W(STEEL)); }); }
    o.motors(L > 8 ? 2 : 1); o.rail(.62, .4); o.fenders();
  },
  speedboat(s, t) { this.motor_boat(s, t); },
  cabin_cruiser(s, t) {
    const o = boat(this, s, t), { L, B, F, W, see, of, white, trim, Z } = o, top = L > 12.5; o.hull(see(.07) ? [[.74, -.2, W(DARK)], [.82, .12, W(DARK)], [.99, .74, of], [1, .82, trim], [1, 1, white]] : [[.8, -.2, of], [1, 1, of]]); o.deck(white); if (see(.12)) s.box(-B * .36, F + .01, -L * .46, B * .36, F + .02, -L * .28, W(TEAK), 0, "blrkf");
    o.cabin(-L * .26, L * .2, B * .39, F, 1.5, .95); const y = F + 1.5;
    if (top) { if (see(.3)) { s.box(-B * .34, y, -L * .22, B * .34, y + .55, L * .01, white, o.R, "b"); if (see(.12)) { for (const f of [1, -1]) { const P = [[-B * .32, y + .5, L * .01], [B * .32, y + .5, L * .01], [B * .28, y + .85, -L * .025], [-B * .28, y + .85, -L * .025]]; s.quad(...(f > 0 ? P : P.reverse()), o.glass); } s.box(-B * .28, y + .55, -L * .17, B * .28, y + .8, -L * .12, trim, o.R, "b"); } } s.box(-B * .33, y + 1.75, -L * .24, B * .33, y + 1.86, -L * .03, trim, o.R); if (see(.05)) both((q) => { for (const z of [-L * .22, -L * .05]) s.pipe([[q * B * .32, y + .5, z], [q * B * .3, y + 1.75, z]], .03, 4, white); }); } o.radar(y + (top ? 1.86 : 0), -L * .17);
    if (see(.05)) { both((q) => { for (const v of [.6, .7, .8]) s.box(q * o.wide(v) * .955 - .03, o.high(v) * .5, Z(v) - .22, q * o.wide(v) * .955 + .03, o.high(v) * .5 + .15, Z(v) + .1, o.glass, 0, "bt"); }); s.pipe([[B * .3, y, -L * .2], [B * .36, y + 2.6, -L * .26]], .015, 3, white); } if (see(.2)) s.box(-B * .4, .1, -L * .5 - .7, B * .4, .22, -L * .5, white, o.R); o.rail(.45, .6); o.fenders();
  },
  motor_yacht(s, t) {
    const o = boat(this, s, t), { L, B, F, W, see, white, Z } = o, f = o.of; o.hull(see(.1) ? [[.74, -.2, W(DARK)], [.82, .1, W(DARK)], [1, .8, f], [1, 1, white]] : [[.8, -.2, f], [1, 1, f]]); o.deck(white); if (see(.2)) s.box(-B * .4, F + .01, -L * .48, B * .4, F + .02, -L * .3, W(TEAK), 0, "blrkf");
    o.cabin(-L * .3, L * .2, B * .42, F, 2.1, 1.1); o.cabin(-L * .2, L * .07, B * .36, F + 2.1, 1.8, .8); if (see(.12)) { s.box(-B * .26, F + 3.9, -L * .16, B * .26, F + 4.4, -L * .02, white, o.R, "b"); both((q) => s.box(q * B * .3, F + 3.9, -L * .19, q * B * .22, F + 5.1, -L * .15, white, o.R, "b")); s.box(-B * .32, F + 5.1, -L * .2, B * .32, F + 5.25, -L * .13, white, o.R); } o.radar(F + 5.25, -L * .165);
    if (see(.07)) both((q) => { for (const v of [.42, .5, .58, .66, .74, .82]) s.box(q * o.wide(v) * .97 - .03, o.high(v) * .5, Z(v) - .5, q * o.wide(v) * .97 + .03, o.high(v) * .5 + .3, Z(v) + .2, o.glass, 0, "bt"); }); if (see(.2)) s.box(-B * .42, .1, -L * .5 - 1.2, B * .42, .3, -L * .5, white, o.R); o.rail(.3, .8); o.fenders();
  },
  // a big fast one for looking at the sea: a tube along its edge, a low cabin in front, and seats
  tour_boat(s, t) {
    const o = boat(this, s, t), { L, B, F, W, see, of, white, wide, high, Z, T } = o, g = W("#5b615f"); o.hull(see(.1) ? [[.7, -.2, W(DARK)], [.86, .45, W(DARK)], [1.02, .72, of], [1, 1, of]] : [[.8, -.2, of], [1, 1, of]]); o.deck(g); if (see(.1)) both((q) => s.pipe(T.map((v) => [q * wide(v) * .96, high(v) + .06, Z(v) - (v > .99 ? .3 : 0)]), .3, see(.05) ? 6 : 4, of));
    o.cabin(-L * .1, L * .3, B * .33, F, 1.75, .8); s.box(-B * .33, F + 1.6, -L * .32, B * .33, F + 1.75, -L * .1, white, o.R); if (see(.09)) { both((q) => { for (const z of [-L * .31, -L * .2]) s.pipe([[q * B * .3, F, z], [q * B * .3, F + 1.62, z]], .04, 4, white); }); for (const z of [-.29, -.23, -.17]) s.box(-B * .27, F + .4, L * z, B * .27, F + .52, L * z + .45, W("#2f4e74"), o.R); } o.radar(F + 1.75, L * .05); o.motors(4);
  },
  inflatable_boat(s, t) {
    const o = boat(this, s, t), { L, B, F, W, see, of, wide, high, Z, T } = o, d = Math.min(.3, B * .13); if (see(.3)) { o.hull([[.7, -.2, W(DARK)], [.9, .75, W(DARK)]]); o.deck(W("#565d5e"), 0, .7, .85); both((q) => s.pipe(T.map((v) => [q * Math.max(wide(v) - d, .02), high(v) * .8, Z(v) - (v > .99 ? d : 0)]), d, see(.05) ? 7 : see(.12) ? 5 : 3, of)); } else { o.hull([[.85, -.2, of], [1, 1.2, of]]); o.deck(W("#565d5e")); }
    // rows of seats to sit on as on a horse, and a desk with the wheel
    if (see(.09)) { if (L > 6) for (let z = -.2; z < .3; z += .1) s.box(-B * .27, F * .7, L * z, B * .27, F * .7 + .42, L * z + .22, W("#3a4144"), o.R, "b"); s.box(-.32, F * .7, -L * .32, .32, F * .7 + 1, -L * .26, W(WHITE), o.R, "b"); if (see(.05) && L > 6) { both((q) => s.pipe([[q * B * .3, F * .7, -L * .4], [q * B * .3, F + 1.7, -L * .4]], .035, 4, W(STEEL))); s.box(-B * .32, F + 1.67, -L * .4 - .04, B * .32, F + 1.75, -L * .4 + .04, W(STEEL), 0); } } o.motors(L > 6 ? 2 : 1);
  },
  rowing_boat(s, t) {
    const o = boat(this, s, t), { L, B, F, W, see, of, trim } = o; o.hull(see(.07) ? [[.7, -.12, of], [1, .8, of], [1.03, 1, trim]] : [[.7, -.12, of], [1, 1, of]]); o.open(W(WOOD), .35); if (!see(.09)) return; for (const z of [-.33, -.03, .24]) s.box(-o.wide(z + .5) * .95, F * .72, L * z - .12, o.wide(z + .5) * .95, F * .72 + .04, L * z + .12, W(TEAK), o.R); if (see(.05)) both((q) => { s.pipe([[q * B * .2, F * .8, -L * .38], [q * B * .16, F * .95, L * .3]], .022, 4, W(TEAK)); s.box(q * B * .16 - .06, F * .95, L * .28, q * B * .16 + .06, F * .95 + .02, L * .28 + .42, W(TEAK), 0); });
  },
  // long, pointed at both ends, with a plank for each two who paddle
  canoe(s, t) {
    const o = boat(this, s, t), { L, F, W, see, of, trim } = o; o.hull(see(.07) ? [[.6, -.1, of], [1, .8, of], [1.03, 1, trim]] : [[.6, -.1, of], [1, 1, of]]); o.open(W(WOOD), .4); if (see(.09)) for (let v = .16; v < .9; v += .09) s.box(-o.wide(v) * .95, F * .75, L * (v - .5) - .13, o.wide(v) * .95, F * .75 + .04, L * (v - .5) + .13, W(TEAK), o.R);
  },
};
