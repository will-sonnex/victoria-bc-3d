// The open set: packed from a DATA, and taken from there again, whole and unbroken; what one has already stays
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import http from "node:http"; import os from "node:os"; import path from "node:path"; import { execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url"; import { open } from "../open.mjs";
test("a set goes out and comes back", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "open-")), A = `${dir}/a`, put = (d, f, s) => { fs.mkdirSync(path.dirname(`${d}/${f}`), { recursive: true }); fs.writeFileSync(`${d}/${f}`, s); }; for (const f of ["once/index.json", "once/city.far", "tiles/around.json", "tiles/land.json", ...["json", "far", "ground", "near", "land.webp"].map((e) => `tiles/0_-1.${e}`)]) put(A, f, `this is ${f}`); put(A, "tiles/index.json", `{"tiles":["0_-1"]}`); put(A, "tiles/0_-1.light", "not wanted"); put(A, "secret.txt", "nor this");
  execFileSync(process.execPath, [fileURLToPath(new URL("../open.mjs", import.meta.url)), "pack", A, `${dir}/out`]); const v = fs.readdirSync(`${dir}/out`)[0], root = `${dir}/out/${v}`; assert.equal(fs.readdirSync(root, { recursive: true }).filter((f) => /light$|secret/.test(f)).length, 0); assert(fs.existsSync(`${root}/LICENCE.md`));
  let spoil = "", asked = []; const s = http.createServer((q, r) => { asked.push(q.url); const f = `${root}/${q.url.slice(3)}`; if (!fs.existsSync(f)) return r.writeHead(404).end(); r.end(q.url.endsWith(spoil || "\0") ? "broken" : fs.readFileSync(f)); }); await new Promise((y) => s.listen(0, "127.0.0.1", y)); const at = `http://127.0.0.1:${s.address().port}/x/`, B = `${dir}/b`;
  try {
    const set = await open(B, at); assert(set.has("tiles/0_-1.near") && !set.has("tiles/0_-1.light") && !set.has("../a")); assert.equal(String(await set.get("tiles/0_-1.near")), "this is tiles/0_-1.near"); assert.equal(fs.readFileSync(`${B}/tiles/0_-1.near`, "utf8"), "this is tiles/0_-1.near");
    spoil = "0_-1.far"; await assert.rejects(set.get("tiles/0_-1.far"), /broken/); assert(!fs.existsSync(`${B}/tiles/0_-1.far`)); spoil = ""; const n = asked.length; await open(B, at); assert.equal(asked.length, n, "the list was asked for twice"); assert.equal(await open(B, null), null);
  } finally { s.close(); fs.rmSync(dir, { recursive: true }); }
});
test("a folder holds one place", async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), "one-")), fits = (name) => { try { execFileSync(process.execPath, [fileURLToPath(new URL("../open.mjs", import.meta.url)), "fits", D, name], { stdio: "pipe" }); return true; } catch { return false; } }; fs.mkdirSync(`${D}/tiles`);
  try {
    assert(fits("My Street")); fs.writeFileSync(`${D}/open.json`, "{}"); assert(!fits("My Street"), "the web's city is in it"); assert(fits("Victoria"));
    fs.rmSync(`${D}/open.json`); fs.writeFileSync(`${D}/tiles/index.json`, '{"name":"My Street","tiles":[]}'); assert(fits("My Street")); assert(!fits("Victoria")); assert.equal(await open(D), null, "the web's city would come into somebody's street");
  } finally { fs.rmSync(D, { recursive: true }); }
});
