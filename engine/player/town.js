// Walks about in a tile that tools/walk.mjs has built, and shows it again when it has been built again. As plain as can be: you walk through walls, and the ground carries you.
import { flat } from "./flat.js";
const canvas = document.querySelector("canvas"), say = document.querySelector("#say"), gl = canvas.getContext("webgl2", { antialias: true, preserveDrawingBuffer: true }), HOW = "W A S D: walk. Drag: look. Shift: run. E, Q: up, down", EYE = 1.65;
let app, seen = 0, at = new URLSearchParams(location.search).get("at")?.split(",").map(Number); const keys = new Set(), me = { x: 0, z: 0, up: 0, yaw: 0, pitch: 0 };
// how high the ground is, between the points of the tile's own heights
function ground(x, z) { const h = app.header.heights, i = Math.min(Math.max((x - (h.west ?? 0)) / h.every, 0), h.rows[0].length - 1.001), k = Math.min(Math.max((z - (h.north ?? 0)) / h.every, 0), h.rows.length - 1.001), a = Math.floor(i), b = Math.floor(k), u = i - a, v = k - b, R = h.rows; return (R[b][a] * (1 - u) + R[b][a + 1] * u) * (1 - v) + (R[b + 1][a] * (1 - u) + R[b + 1][a + 1] * u) * v; }
const KEY = "where in the town", kept = JSON.parse(sessionStorage.getItem(KEY) || "null");
async function look() {
  const r = await (await fetch("/round")).json(); if (r.trouble) { say.className = "wrong"; say.textContent = r.trouble; return; }
  if (seen && r.round !== seen) { sessionStorage.setItem(KEY, JSON.stringify(me)); location.reload(); return; }          // built again: a fresh page, on the same spot
  if (!seen && r.round) {
    app = flat(gl, await (await fetch("/town.bin")).arrayBuffer()); window.app = app; seen = r.round;
    const s = app.header.start || [200, 200, 115]; Object.assign(me, kept || (at?.length > 1 ? { x: at[0], z: at[1], yaw: (at[2] || 0) * Math.PI / 180, pitch: at[3] || 0, up: at[4] || 0 } : { x: s[0], z: s[1], yaw: s[2] * Math.PI / 180 })); window.ready = true;
  }
  if (seen) { say.className = ""; say.textContent = HOW; }
}
const size = () => { const d = Math.min(devicePixelRatio, 2); canvas.width = innerWidth * d; canvas.height = innerHeight * d; }; size(); addEventListener("resize", size);
addEventListener("keydown", (e) => { if (!e.metaKey && !e.ctrlKey) keys.add(e.code); }); addEventListener("keyup", (e) => keys.delete(e.code)); addEventListener("blur", () => keys.clear());
canvas.addEventListener("pointerdown", (e) => canvas.setPointerCapture(e.pointerId)); canvas.addEventListener("pointermove", (e) => { if (e.buttons & 1) { me.yaw -= e.movementX * .004; me.pitch = Math.min(Math.max(me.pitch + e.movementY * .004, -1.4), 1.4); } });
const on = (...k) => k.some((c) => keys.has(c)) ? 1 : 0; let last = 0;
function frame(now) {
  const dt = Math.min((now - last) / 1000, .1); last = now;
  if (app) {
    const v = (on("ShiftLeft", "ShiftRight") ? 14 : 4) * (1 + me.up / 12) * dt, f = on("KeyW", "ArrowUp") - on("KeyS", "ArrowDown"), s = on("KeyD") - on("KeyA"); me.yaw += (on("ArrowRight") - on("ArrowLeft")) * 1.6 * dt; me.up = Math.min(Math.max(me.up + (on("KeyE") - on("KeyQ")) * 14 * dt, 0), 200);
    me.x += (Math.sin(me.yaw) * f + Math.cos(me.yaw) * s) * v; me.z += (-Math.cos(me.yaw) * f + Math.sin(me.yaw) * s) * v;
    const eye = [me.x, ground(me.x, me.z) + EYE + me.up, me.z], c = Math.cos(me.pitch), d = [Math.sin(me.yaw) * c, Math.sin(me.pitch), -Math.cos(me.yaw) * c]; app.shadows(eye[0] + d[0] * 35, eye[2] + d[2] * 35, 70 + me.up, eye[1]); app.view(eye, d, 62);
  }
  requestAnimationFrame(frame);
}
await look().catch(() => 0); setInterval(() => look().catch(() => { say.className = "wrong"; say.textContent = "The program has stopped. Start it again: node engine/tools/walk.mjs PLACE"; }), 700); requestAnimationFrame(frame);
