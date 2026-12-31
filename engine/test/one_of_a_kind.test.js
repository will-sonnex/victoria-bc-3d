// Both hands draw every building that has a description of its own, from close by and from afar, and what they make is whole.
import assert from "node:assert";
import fs from "node:fs";
import test from "node:test";
import { Building } from "../hands/real.js";
import { LEVELS, Toon } from "../hands/toon.js";
import { Now } from "../kit/mesh.js";

// PLACES is the folder of a place; without one there is nothing to draw
const folder = `${process.env.PLACES || ""}/buildings`, all = process.env.PLACES && fs.existsSync(folder) ? fs.readdirSync(folder).filter((f) => f.endsWith(".json")) : [];
const whole = (list) => { for (const v of list) if (!Number.isFinite(v)) return false; return true; };
for (const f of all) test(`${f}: both hands draw all of it`, () => {
  const d = JSON.parse(fs.readFileSync(`${folder}/${f}`));
  LEVELS.forEach((least) => { const t = new Toon(d, { least }); t.build?.(); assert.ok(t.pieces.length); for (const p of t.pieces) assert.ok(whole(p.s.P) && whole(p.s.N), `${p.id}: a broken number at ${least}`); });
  for (const k of [0, 1, 2]) { Now.detail = k; for (const it of new Building(d).build().items) { const g = it.mesh.flat(); assert.ok(whole(g.v.subarray(0, g.n * 12)), `a broken number at detail ${k}`); } }
});
