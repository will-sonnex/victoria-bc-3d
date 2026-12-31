// What the landmarks' own files (christchurch.mjs and the like) share: a building in a frame of its own, u to the right, v away, heights above its ground, made into parts of the description (docs/DESCRIBING.md, 2).
// the maple leaf of a flag, round its middle: an outline with eleven points, as simple as one can still read
const HALF = [[0, .5], [.1, .3], [.21, .36], [.17, .08], [.3, .2], [.34, .13], [.48, .14], [.42, -.02], [.46, -.06], [.22, -.24], [.25, -.32], [.03, -.29], [.03, -.5]];
export const leaf = (x, y, high) => [...HALF, ...HALF.slice(1).reverse().map(([a, b]) => [-a, b])].map(([a, b]) => [+(x + a * high).toFixed(3), +(y + b * high).toFixed(3)]);
export const r = (v) => +v.toFixed(3), SIDES = ["s", "e", "n", "w"];
export function site(x0, z0, deg, ground, foot) {
  const a = deg * Math.PI / 180, C = Math.cos(a), S = Math.sin(a), y = (h) => r(ground + h), world = (u, v) => [r(x0 + u * C - v * S), r(z0 - u * S - v * C)], parts = [];
  // a part with walls. corners: [u, v]; holes: [[side, kind, where its middle is along u or v, from, to, wide]], side n, e, s or w is the way the wall looks; o: anything else a part may have, with heights already real
  function part(id, corners, low, high, wall, holes = [], o = {}) {
    const W = corners.map((p) => world(...p)), turn = W.reduce((k, [x, z], i) => { const [p, q] = W[(i + 1) % W.length]; return k + x * q - p * z; }, 0) > 0, uv = turn ? [...corners].reverse() : corners, P = turn ? [...W].reverse() : W, used = {};
    const walls = uv.map((p, i) => {
      const q = uv[(i + 1) % uv.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], n = [d[1], -d[0]], side = Math.abs(n[0]) > Math.abs(n[1]) ? (n[0] > 0 ? "e" : "w") : n[1] > 0 ? "n" : "s", k = `${id} ${side}${(used[side] = (used[side] || 0) + 1) > 1 ? used[side] : ""}`;
      const mine = holes.filter((h) => h[0] === side || h[0] === i).map(([, is, at, h0, h1, wide], j) => [is, at, h0, h1, wide, j]);
      const openings = mine.map(([is, at, h0, h1, wide, j]) => { const x = ((side === "n" || side === "s" ? at - p[0] : at - p[1]) / (side === "n" || side === "s" ? d[0] : d[1])); return wide === undefined ? { id: `${k}/${j + 1}`, is, middle: [r(x), y(h0)], radius: h1 } : { id: `${k}/${j + 1}`, is, from: [r(x - wide / 2), y(h0)], to: [r(x + wide / 2), y(h1)] }; }).filter((q) => (q.radius ? q.middle[0] - q.radius > .02 && q.middle[0] + q.radius < L - .02 : q.from[0] > .02 && q.to[0] < L - .02));
      return { id: k, ...(openings.length ? { openings } : {}) };
    });
    const made = { id, wall, trim: "trim", below: low === null ? r(foot) : y(low), top: y(high), outline: [...P, P[0]], walls, ...(walls.some((w) => w.openings) ? {} : { patterns: {} }), roofs: [], "glass floors": [], ...o }; parts.push(made); return made;
  }
  const box = (u0, v0, u1, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], round = (u, v, R, n, from = .5) => Array.from({ length: n }, (_, i) => [u + R * Math.cos((i + from) * 2 * Math.PI / n), v + R * Math.sin((i + from) * 2 * Math.PI / n)]);
  const band = (of, h, high, out) => ({ of, profile: [[0, y(h)], [r(out * .8), y(h + high * .15)], [out, y(h + high * .35)], [out, y(h + high * .8)], [0, y(h + high)]] });
  const pitched = (id, is, of, eave, ridge, [a, b], o = {}) => ({ id, is, of, eave: y(eave), ridge: y(ridge), along: [world(...a), world(...b)], out: .3, edge: { of: "trim", high: .2 }, ...o });
  // bodies: whatever isn't a wall. Each gets a number, so that its id stays when others are added at the end of its kind
  const count = {}, body = (name, of, u, v, h, shape, turned = deg) => { const [x, z] = world(u, v); count[name] = (count[name] || 0) + 1; return { id: `${name} ${count[name]}`, is: name, of, at: [x, y(h), z], ...(turned ? { turned: r(turned) } : {}), ...shape }; };
  // facing n, e, s or w: x of a shape goes to the right for whoever stands before it
  const facing = { s: deg, e: deg + 90, n: deg + 180, w: deg - 90 };
  return { y, world, parts, part, box, round, band, pitched, body, facing,
    // an outline as a roof wants it, and the wall of a many-sided part that looks most nearly a certain way (degrees, u towards v)
    outline: (corners) => { const W = corners.map((p) => world(...p)), t = W.reduce((k, [x, z], i) => { const [p, q] = W[(i + 1) % W.length]; return k + x * q - p * z; }, 0) > 0, P = t ? W.reverse() : W; return [...P, P[0]]; },
    windows(p, u, v, R, list) { for (const [angle, is, h0, h1, wide] of list) { const t = angle * Math.PI / 180, [x, z] = world(u + R * Math.cos(t), v + R * Math.sin(t)), d = p.walls.map((w, i) => Math.hypot((p.outline[i][0] + p.outline[i + 1][0]) / 2 - x, (p.outline[i][1] + p.outline[i + 1][1]) / 2 - z)), i = d.indexOf(Math.min(...d)), w = p.walls[i], L = Math.hypot(p.outline[i + 1][0] - p.outline[i][0], p.outline[i + 1][1] - p.outline[i][1]), b = Math.min(wide, L - .06); (w.openings ||= []).push({ id: `${w.id}/${w.openings.length + 1}`, is, from: [r(L / 2 - b / 2), y(h0)], to: [r(L / 2 + b / 2), y(h1)] }); } delete p.patterns; return p; },
    slab: (name, of, corners, h0, h1) => { const c = [0, 1].map((k) => corners.reduce((t, p) => t + p[k], 0) / corners.length); return body(name, of, ...c, h0, { raised: { outline: corners.map(([u, v]) => [r(u - c[0]), r(c[1] - v)]), high: r(h1 - h0) } }); },
    line: (name, of, points, radius) => { const [a] = points; return body(name, of, a[0], a[1], 0, { along: { path: points.map(([u, v, h]) => [r(u - a[0]), r(h), r(a[1] - v)]), radius } }); },
    block: (name, of, u0, v0, u1, v1, h0, h1) => body(name, of, (u0 + u1) / 2, (v0 + v1) / 2, h0, { box: [r(u1 - u0), r(h1 - h0), r(v1 - v0)] }),
    cap: (name, of, u0, v0, u1, v1, h, high, top = 0) => { const a = (u1 - u0) / 2, b = (v1 - v0) / 2; return body(name, of, (u0 + u1) / 2, (v0 + v1) / 2, h, { raised: { outline: [[-a, -b], [a, -b], [a, b], [-a, b]].map((p) => p.map(r)), high: r(high), top } }); },
    spun: (name, of, u, v, h, profile, sides) => body(name, of, u, v, h, { ...(sides ? { sides } : {}), spun: profile.map((p) => p.map(r)) }, sides ? deg : 0),
    cut: (name, of, u, v, side, outline, deep) => body(name, of, u, v, 0, { cut: { outline: outline.map((p) => p.map(r)), deep } }, facing[side]),
    pipe: (name, of, u, v, side, path, radius) => body(name, of, u, v, 0, { along: { path: path.map((p) => p.map(r)), radius } }, facing[side]) };
}
// the curve of an arch, from its left foot over the top to its right one. rise: how high, as a part of how wide; .5 is a round one, more is pointed
export function arch(x, half, foot, rise = .87, n = 10) { const h = 2 * half * rise, c = Math.max(0, (h * h - half * half) / (2 * half)), R = half + c, most = Math.atan2(h, c); return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = most * (t <= .5 ? 2 * t : 2 - 2 * t), m = t <= .5 ? -1 : 1; return [x + m * (Math.cos(a) * R - c), foot + Math.sin(a) * R]; }); }
export const file = (d) => JSON.stringify(d).replaceAll(',{"id":', ',\n{"id":').replace(',"parts":[', ',\n"parts":[\n');
