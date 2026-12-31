// `node engine/tools/walk.mjs PLACE [TILE]`, from the folder above: builds a tile as a cartoon and opens a door to it, http://localhost:8000, to walk about in. Change anything in PLACE and save: it's built again, and the page shows it.
// If PLACE has a make.py, that's run first. Needs Node 22, Python with numpy and shapely (PYTHON says which; else it looks), and a browser. PORT says where, `--once` builds and stops. No light is worked out, for speed: that's what bake.sh does.
import fs from "node:fs"; import http from "node:http"; import os from "node:os"; import path from "node:path"; import { spawnSync, spawn } from "node:child_process"; import { fileURLToPath } from "node:url"; import { NONE, python } from "./python.mjs"; import { place as open, sorts } from "../place.js";
const TOP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."), args = process.argv.slice(2).filter((a) => !a.startsWith("--")), place = path.resolve(args[0] || ""), once = process.argv.includes("--once"), PORT = +(process.env.PORT || 8000), out = fs.mkdtempSync(path.join(os.tmpdir(), "walk-"));
const stop = (why) => { console.log(why); process.exit(1); };
if (!args[0] || !fs.existsSync(`${place}/place.json`)) stop("which place? There's no place.json in that folder. Try: node engine/tools/walk.mjs places/pebble-bay");
if (+process.versions.node.split(".")[0] < 20) stop(`Node ${process.versions.node} is too old: it takes 20 or newer`);
const PY = python() || stop(NONE);
const tile = args[1] || open(place).tiles[0];
let round = 0, busy = false, again = false, trouble = "";
// most places have no sorts of houses and trees of their own (place.js): both are put together here
function whole() { const all = `${out}/place`, own = fs.readdirSync(place); fs.rmSync(all, { recursive: true, force: true }); fs.mkdirSync(all); const from = [...["types", "kinds"].map((n) => sorts(place, n)), ...own.filter((f) => /\.json$|^(tiles|houses|buildings)$/.test(f)).map((f) => `${place}/${f}`)]; for (const f of from) if (fs.existsSync(f)) fs.cpSync(f, `${all}/${path.basename(f)}`, { recursive: true }); fs.mkdirSync(`${all}/buildings`, { recursive: true }); return all; }
// of all that a program says when it stops, what helps: the line that names the mistake, and where in PLACE it was
const plain = (said) => { const L = said.trim().split("\n"), e = L.filter((l) => /^\s*(\w*Error|Exception)\b.*: /.test(l)).map((l) => l.trim().replace(/^Error: /, "")), at = L.filter((l) => l.includes(place) && /line \d+/.test(l)).pop(); return e.length ? [e.pop(), at?.trim().replace(place + path.sep, "")].filter(Boolean).join("\n") : L.slice(-6).join("\n"); };
const run = (what, ...a) => new Promise((good, bad) => { const p = spawn(what, a, { cwd: TOP, env: { ...process.env, LAB_CACHE: out } }); let said = ""; p.stdout.on("data", (b) => (said += b)); p.stderr.on("data", (b) => (said += b)); p.on("error", bad); p.on("close", (c) => (c ? bad(new Error(plain(said))) : good(said.trim()))); });
async function build() {
  if (busy) { again = true; return; } busy = true; const t = Date.now();
  try {
    let said = ""; if (fs.existsSync(`${place}/make.py`)) said = await run(PY, `${place}/make.py`); const p = whole(), g = `${out}/ground.json`;
    await run(PY, "-m", "engine.plan", p, tile, g); await run(process.execPath, "engine/hands/tile.mjs", p, tile, g, `${out}/toon.raw`); await run(PY, "-m", "engine.hands.soft", out, p, "coarse", "flat"); await run(process.execPath, "engine/tools/recipe.mjs", p, tile, `${out}/toon.bin`, g, `${out}/recipe.gz`); const n = await run(process.execPath, "engine/tools/cooked.mjs", `${out}/recipe.gz`, tile, `${out}/done`);
    fs.renameSync(`${out}/done/toon.bin`, `${out}/town.bin`); trouble = ""; round++; console.log(`${said ? said.split("\n").pop() + ". " : ""}Built in ${((Date.now() - t) / 1000).toFixed(1)} s: ${n.split("\n").pop()}`);
  } catch (e) { trouble = e.message; console.log(`NOT BUILT:\n${e.message}`); if (once) process.exitCode = 1; }
  busy = false; if (again) { again = false; await build(); }
}
await build();
const tidy = () => fs.rmSync(out, { recursive: true, force: true }); if (once) tidy(); else {
  const files = { "/": ["engine/player/town.html", "text/html"], "/town.js": ["engine/player/town.js", "text/javascript"], "/flat.js": ["engine/player/flat.js", "text/javascript"] };
  http.createServer((q, r) => { const u = q.url.split("?")[0]; r.setHeader("cache-control", "no-store"); if (u === "/round") { r.setHeader("content-type", "application/json"); return r.end(JSON.stringify({ round, trouble })); } if (u === "/town.bin" && round) return fs.createReadStream(`${out}/town.bin`).pipe(r); const f = files[u]; if (!f) { r.statusCode = 404; return r.end(); } r.setHeader("content-type", f[1]); fs.createReadStream(`${TOP}/${f[0]}`).pipe(r); })
    .on("error", (e) => stop(e.code === "EADDRINUSE" ? `something else is at ${PORT} already. PORT=8001 in front takes another` : e.message)).listen(PORT, "127.0.0.1", () => console.log(`\n  http://localhost:${PORT}   W A S D or the arrows to walk, drag to look, Shift to run, E and Q up and down\n\nChange something in ${path.relative(process.cwd(), place) || "."} and save, and look again. Ctrl C ends it.`));
  // what the place's own make.py writes isn't a change of yours. Looked at twice a second: a watcher loses a file that an editor saves by putting a new one in its place
  const made = fs.existsSync(`${place}/make.py`), stamp = () => fs.readdirSync(place, { recursive: true }).map(String).filter((f) => /\.(json|py)$/.test(f) && !(made && /^(tiles|houses)[\\/]/.test(f))).map((f) => { try { return `${f} ${fs.statSync(`${place}/${f}`).mtimeMs}`; } catch { return ""; } }).join("\n");
  let was = stamp(); setInterval(() => { const now = stamp(); if (now !== was) { was = now; build(); } }, 500);
  for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => { tidy(); process.exit(0); });
}
