// A walk through the cartoon. ?measure tries it out by itself for two minutes and sends what it found; ?wide=1400 draws fewer dots across; # in the corner shows the numbers.
import { flat } from "./flat.js";
import { controls } from "./walk.js";
import { begin, broke, bytes, crumb, holds, left } from "./notes.js";
const $ = (q) => document.querySelector(q), ask = new URLSearchParams(location.search), canvas = $("canvas"), load = $("#load"), MOST = 1770;

async function get(name, size) {
  const r = await fetch(`/data/${name}`); if (!r.ok) throw new Error(`${name}: ${r.status}`); let n = 0;
  const seen = new TransformStream({ transform(c, k) { n += c.length; const i = $("#bar i"); if (i) i.style.width = `${Math.min(n / size, 1) * 100}%`; k.enqueue(c); } });
  return new Response(r.body.pipeThrough(seen).pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}

// A tablet may take the graphics away, mostly just after a heavier page. Then we begin again by ourselves, twice at the most, and wait a little longer each time
let gone = false; const TAKEN = "The browser has taken the graphics away.\nPlease close it completely, with all its pages, and open this again.";
function again() {
  if (gone) return; gone = true; const n = +(sessionStorage.getItem("again") || 0); crumb("the graphics were taken away");
  if (n >= 2) { broke("the graphics were taken away, three times"); return sorry(TAKEN); }
  sessionStorage.setItem("again", n + 1); left(); setTimeout(() => location.reload(), 1500 * (n + 1));
}
const sorry = (what) => { sessionStorage.removeItem("again"); window.failed = what; load.innerHTML = "<h1>It didn't work</h1><div></div>"; load.lastChild.textContent = what; document.body.classList.remove("ready"); };

async function start() {
  await begin(load); const t0 = performance.now(), size = window.SIZES?.["toon.gz"] || 1e7;
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" }); if (!gl) { broke("no context at the start"); return sorry(TAKEN); }
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); again(); });
  crumb("fetching"); let raw = await get("toon.gz", size); holds(raw.byteLength); crumb("unpacked");
  const app = flat(gl, raw), d = app.header; raw = null; gl.finish(); if (gone || gl.isContextLost()) return again(); if (gl.getError()) throw new Error("WebGL isn't happy"); holds(-app.sent, app.sent + app.fixed); crumb("on the chip");
  document.title = d.name; $("#credit").textContent = d.credit || "";
  let wide = +(ask.get("wide") || 0), kept = 0; const size_ = () => { const w = Math.min(wide || MOST, innerWidth * Math.max(devicePixelRatio, wide ? 9 : 1)); canvas.width = Math.round(w); canvas.height = Math.round(w * innerHeight / innerWidth); const s = canvas.width * canvas.height * 40; holds(0, s - kept); kept = s; }; size_(); addEventListener("resize", size_);
  const walk = controls(canvas, d.walk), FOV = 54, view = () => app.view(walk.eye(), walk.dir(), FOV); view(); gl.finish(); crumb("drawn"); document.body.classList.add("ready"); window.ready = true;
  const box = $("#count"); $("#more").onclick = () => (box.hidden = !box.hidden); let last = performance.now(), gaps = [];
  const it = { gl, app, walk, view, canvas, load: Math.round(performance.now() - t0), set wide(w) { wide = w; size_(); }, get wide() { return canvas.width; } }; window.app = it;
  if (ask.has("measure")) { const { gauge } = await import("./gauge.js"); await gauge(it, ask); wide = 0; size_(); last = performance.now(); }
  const frame = (now) => {
    if (gone) return;
    const dt = Math.min(now - last, 100) / 1000; gaps.push(now - last); last = now; walk.step(dt); const s = view(); requestAnimationFrame(frame);
    if (gaps.length >= 60) { const g = gaps.sort((a, b) => a - b); if (!box.hidden) box.textContent = `${Math.round(1000 / (g.reduce((a, b) => a + b) / g.length))} a second, slowest ${Math.round(g[57])} ms\n${Math.round(s.tris / 1000)} thousand triangles, ${s.draws} draws\n${canvas.width} x ${canvas.height}, ${bytes().gpu} MB on the chip`; gaps = []; if (walk.me.walked > 3 && !it.told) { it.told = true; crumb("walking"); sessionStorage.removeItem("again"); } }
  };
  requestAnimationFrame(frame);
}
start().catch((e) => { if (gone || canvas.getContext("webgl2")?.isContextLost()) return again(); broke(e.stack || e.message); sorry(e.message); });
