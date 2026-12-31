// The engine stands by itself: it takes nothing from outside its folder, and doesn't know any place. `PLACES=../PLACE npm test` also looks for the names each place gives in its place.json.
import test from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
const root = path.resolve(new URL("..", import.meta.url).pathname), files = fs.readdirSync(root, { recursive: true }).filter((f) => /\.(js|mjs|py|json|md|html|txt)$/.test(f) && !/node_modules|__pycache__/.test(f)), read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const PY = new Set("bpy mathutils numpy scipy PIL skimage shapely fontTools embreex OpenEXR astc_encoder".split(" ")), BUILT = new Set("concurrent functools glob gzip hashlib json math multiprocessing os pickle struct subprocess sys tempfile time zlib".split(" ")), JS = new Set(["playwright"]);
test("nothing from outside", () => {
  for (const f of files) {
    const t = read(f), deep = f.split(path.sep).length - 1;
    if (/\.m?js$/.test(f)) for (const [, m] of t.matchAll(/^\s*(?:import|export)\s[^;]*?from "([^"]+)"/gm)) assert(m.startsWith("node:") || JS.has(m) || m.startsWith(".") && path.resolve(root, path.dirname(f), m).startsWith(root + path.sep), `${f} takes ${m}`);
    if (f.endsWith(".py")) for (const [, a, b] of t.matchAll(/^\s*(?:from (\S+) import|import ([\w., ]+?)(?: as \w+)?\s*(?:#.*)?$)/gm)) for (const m of a ? [a] : b.split(",").map((s) => s.trim())) { const up = m.match(/^\.*/)[0].length; assert(up ? up - 1 <= deep : PY.has(m.split(".")[0]) || BUILT.has(m.split(".")[0]), `${f} takes ${m}`); }
  }
});
test("only blender/ knows Blender, so that it can be cut off", () => { for (const f of files) if (f.endsWith(".py") && !f.startsWith("blender/")) assert(!/^\s*(from|import) (bpy|mathutils)|^\s*from \.+blender|\bblend\b.*import|import.*\bblend\b/m.test(read(f)), `${f} needs Blender`); });
test("no place in it", () => {
  const names = (process.env.PLACES || "").split(",").filter(Boolean).flatMap((p) => { const d = path.resolve(p); return [...JSON.parse(fs.readFileSync(`${d}/place.json`)).names, ...fs.readdirSync(`${d}/buildings`).map((f) => f.replace(".json", ""))]; });
  for (const f of files) if (!/^(README|LICENCES)\.md$|^sorts[\\/]/.test(f)) for (const n of names) assert(!read(f).toLowerCase().includes(n.toLowerCase()), `${f} says ${n}`);
});
