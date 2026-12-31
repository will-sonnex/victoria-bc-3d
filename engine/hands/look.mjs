// `node engine/hands/look.mjs CACHE CAMERAS.json OUT [only]`: pictures of the cartoon in a real browser, drawn by the player's own code, each with what it costs under it. Fails if one costs more than it may.
// `LEVEL=2` draws everything at that level, to compare.
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url), pw = require("playwright"), [cache, cams, out, only = ""] = process.argv.slice(2), here = new URL(".", import.meta.url).pathname, level = process.env.LEVEL ? +process.env.LEVEL : null;
const b = await pw.chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1640, height: 1200 } });
p.on("pageerror", (e) => console.log("error:", e.message)); p.on("console", (m) => m.type() === "error" && console.log(m.text()));
const web = http.createServer((q, r) => { if (q.url === "/data") return fs.createReadStream(`${cache}/toon.bin`).pipe(r); if (q.url === "/flat.js") { r.setHeader("content-type", "text/javascript"); return fs.createReadStream(`${here}../player/flat.js`).pipe(r); } r.setHeader("content-type", "text/html"); r.end("<link rel=icon href=data:,><canvas width=1640 height=1140></canvas>"); }); await new Promise((f) => web.listen(0, "127.0.0.1", f));
await p.goto(`http://localhost:${web.address().port}/`);
await p.evaluate(async (level) => {
  const { flat, BUDGET } = await import("/flat.js"), c = document.querySelector("canvas"), gl = c.getContext("webgl2", { antialias: true, preserveDrawingBuffer: true }), app = flat(gl, await (await fetch("/data")).arrayBuffer()); if (gl.getError()) console.error("WebGL isn't happy");
  window.shoot = (eye, look, fov) => {
    if (!app.header.walk) app.shadows(look[0] * .6 + eye[0] * .4, look[2] * .6 + eye[2] * .4, 80, eye[1]);
    const s = app.view(eye, look.map((x, i) => x - eye[i]), fov, level), over = Object.keys(BUDGET).filter((k) => s[k] > BUDGET[k]), a = document.createElement("canvas"), n = (x) => Math.round(x).toLocaleString("en"); a.width = 1640; a.height = 1200; const g = a.getContext("2d"); g.fillStyle = over.length ? "#7a1f1f" : "#22303a"; g.fillRect(0, 1140, 1640, 60); g.drawImage(c, 0, 0); g.fillStyle = "#fff"; g.font = "600 21px system-ui, sans-serif";
    const words = `${n(s.tris)} triangles, ${s.draws} draws, ${n(s.town)} MB of town (${n(s.mb)} with screen and shadows), 4 look-ups a dot`; g.fillText(`${words}   (may be ${n(BUDGET.tris)}, ${BUDGET.draws}, ${BUDGET.town})`, 24, 1178); return { png: a.toDataURL("image/png"), words, over, levels: s.levels };
  };
}, level);
fs.mkdirSync(out, { recursive: true }); let bad = 0;
for (const [k, c] of Object.entries(JSON.parse(fs.readFileSync(cams)))) { if (only && !only.includes(k[0])) continue; const s = await p.evaluate((c) => shoot(...c), c); fs.writeFileSync(`${out}/${k.replace(" ", "-")}.png`, Buffer.from(s.png.split(",")[1], "base64")); console.log(k, s.words, JSON.stringify(s.levels), s.over.length ? `TOO MUCH: ${s.over}` : ""); bad += s.over.length; }
await b.close(); web.close(); if (bad) process.exit(1);
