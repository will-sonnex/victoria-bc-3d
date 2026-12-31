// The ladder with made-up machines, on the way through made-up streets: does each get to a rung that suits it, draw in time there, and stay?
import test from "node:test"; import assert from "node:assert/strict"; import { Ease } from "../player/ease.js"; import { Ladder, RUNGS } from "../player/ladder.js"; import { dice } from "../../engine/kit/mesh.js";
const COST = [.45, .62, .84, 1, 1.25];
// full: ms for all the dots on the fourth rung. says: whether the chip tells what it took (Chrome) or not (Safari)
const go = (full, seconds, says, at = 1) => { const e = new Ease({ getExtension: () => null }), L = new Ladder(at), r = dice("ladder", full, says), S = []; let gap = 16.7, hard = 1, moves = 0; for (let t = 0; t < seconds; t += gap / 1000) { if (r() < .004) hard = .6 + .5 * r(); e.begin(gap); const all = full * hard * COST[L.at], ms = all * (e.scale ** 2 * .7 + .3) * (.95 + .1 * r()); gap = Math.max(Math.ceil((ms + 3) / 16.7), 1) * 16.7; if (says) e.know(all); else e.end(false); if (L.tell(e.scale, says ? e.ms : 0, gap / 1000)) { moves++; e.anew(); } S.push([t, L.at, e.scale, gap]); } const end = S.filter(([t]) => t > seconds / 2), late = end.filter((q) => q[3] > 20).length / end.length, mid = (k) => end.map((q) => q[k]).sort((a, b) => a - b)[end.length >> 1]; return { rung: mid(1), dots: mid(2), late, moves }; };
for (const says of [true, false]) {
  const who = says ? "the chip says" : "only late pictures say";
  test(`a quick machine gets everything: ${who}`, () => { const q = go(4, 240, says); assert.equal(q.rung, RUNGS.length - 1, JSON.stringify(q)); assert(q.dots > .97 && q.late < .01, JSON.stringify(q)); });
  test(`one like an M1 draws in time: ${who}`, () => { for (const full of [14, 18, 22]) { const q = go(full, 400, says); assert(q.late < .05 && q.dots >= .7, `${full} ms: ${JSON.stringify(q)}`); assert(q.moves <= 12, `goes up and down: ${full} ms ${JSON.stringify(q)}`); } });
  test(`one that was quick yesterday and is slow today comes down: ${who}`, () => { const q = go(26, 300, says, 4); assert(q.rung <= 1 && q.late < .08, JSON.stringify(q)); });
}
