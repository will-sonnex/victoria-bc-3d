// The left thumb walks, the right one looks. On a computer: W A S D or the arrows, and drag, or click once and move, to look.
export function controls(canvas, W) {
  const L = W.line, keys = new Set(), fingers = new Map(), ask = new URLSearchParams(location.search), TALL = 1.62, H = [...W.heights["along z"]].sort((a, b) => b[0] - a[0]), rise = W.heights.rises;
  const line = (s) => { const i = Math.min(Math.max(Math.floor(s), 0), L.length - 2), f = s - i, a = (L[i][3] + (L[i + 1][3] - L[i][3]) * f) * Math.PI / 180; return [s, L[i][1] + (L[i + 1][1] - L[i][1]) * f, L[i][2] + (L[i + 1][2] - L[i][2]) * f, Math.sin(a), Math.cos(a)]; };
  const at = (s, t) => { const p = line(s); return [p[1] + p[3] * t, p[2] + p[4] * t]; };
  // where on the street that is: exactly the other way round from at(), or whoever stands still would creep along with each picture, and faster the more pictures there are
  const st = (x, z) => { let k = 0, best = 1e9; for (let i = 0; i < L.length; i++) { const d = (L[i][1] - x) ** 2 + (L[i][2] - z) ** 2; if (d < best) { best = d; k = i; } } let s = k; for (let i = 0; i < 60; i++) { const p = line(s), e = (x - p[1]) * p[4] - (z - p[2]) * p[3]; s = Math.min(Math.max(s + e, 0), L.length - 1.001); if (Math.abs(e) < 1e-9) break; } const p = line(s); return [s, (x - p[1]) * p[3] + (z - p[2]) * p[4]]; };
  const level = (x, z) => { let y = H[0][1]; for (let i = 1; i < H.length; i++) { y = H[i][1]; if (z >= H[i][0]) { const t = Math.min(Math.max((H[i - 1][0] - z) / (H[i - 1][0] - H[i][0]), 0), 1); y = H[i - 1][1] + (H[i][1] - H[i - 1][1]) * t; break; } } return y + (rise && z < rise["north of z"] ? Math.min(Math.max((x - rise["east of"]) / rise.over, 0), 1) * rise.by : 0); };
  const ground = (x, z) => { const [, t] = st(x, z), up = Math.min(Math.max((W.road[0] + .2 - t) / .35, 0), 1) + Math.min(Math.max((t - W.road[1] + .2) / .35, 0), 1); return level(x, z) + W.kerb * up; };
  // round things you can't walk through, and cars
  const posts = W.posts, cars = W.cars.map(([x, z, a]) => [x, z, Math.sin(a * Math.PI / 180), Math.cos(a * Math.PI / 180)]);
  const start = at(...(ask.has("at") ? ask.get("at").split(",").map(Number) : [W.from + 34, -4.2])), me = { x: start[0], z: start[1], yaw: 0, pitch: .02, vx: 0, vz: 0, y: ground(...start) + TALL, walked: 0 };
  { const p = line(st(me.x, me.z)[0]); me.yaw = Math.atan2(p[4], p[3]) + .06; }
  const push = (s, t) => { const i = Math.min(Math.max(s - W.from, 0), W.right.length - 1.001), a = Math.floor(i), r = Math.min(W.right[a], W.right[a + 1]); return [Math.min(Math.max(s, W.from), W.to), Math.min(Math.max(t, W.left), r)]; };

  // looking: with the right thumb, by dragging the mouse, or after one click by just moving it, until Esc
  const look = (dx, dy, k) => { me.yaw += dx * k; me.pitch = Math.min(Math.max(me.pitch - dy * k * .8, -1.1), 1.2); }, locked = () => document.pointerLockElement === canvas, began = () => document.body.classList.add("begun");
  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return; began(); if (locked()) { document.exitPointerLock(); return; }
    try { canvas.setPointerCapture(e.pointerId); } catch { /* it's gone already */ } fingers.set(e.pointerId, { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, far: 0, mouse: e.pointerType === "mouse", walk: e.pointerType !== "mouse" && e.clientX < innerWidth * .45 });
  });
  canvas.addEventListener("pointermove", (e) => {
    if (locked()) { if (Math.abs(e.movementX) < 300 && Math.abs(e.movementY) < 300) look(e.movementX, e.movementY, .0022); return; }          // now and then a browser says it leapt right across
    const f = fingers.get(e.pointerId); if (!f) return; if (f.mouse && !(e.buttons & 1)) { fingers.delete(e.pointerId); return; }          // let go outside the window
    const dx = e.clientX - f.x, dy = e.clientY - f.y; f.far += Math.abs(dx) + Math.abs(dy); if (!f.walk) look(dx, dy, f.mouse ? .003 : .0042 * 1180 / Math.max(innerWidth, 700)); f.x = e.clientX; f.y = e.clientY;
  });
  const up = (e) => { const f = fingers.get(e.pointerId); fingers.delete(e.pointerId); if (f?.mouse && f.far < 4 && e.type === "pointerup") { const p = canvas.requestPointerLock?.(); p?.catch?.(() => {}); } };
  for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) canvas.addEventListener(n, up);
  // nothing may stay pressed: not when the window goes, nor with Cmd, as a Mac then never says that the other key was let go
  const drop = () => { keys.clear(); fingers.clear(); me.vx = me.vz = 0; }, OURS = /^(Key[WASD]|Arrow(Up|Down|Left|Right)|Shift(Left|Right))$/;
  addEventListener("keydown", (e) => { if (e.metaKey || e.ctrlKey || e.altKey) { keys.clear(); return; } if (OURS.test(e.code)) { keys.add(e.code); began(); e.preventDefault(); } }); addEventListener("keyup", (e) => { if (/^(Meta|Control|Alt)/.test(e.code)) keys.clear(); else keys.delete(e.code); });
  addEventListener("blur", drop); addEventListener("pagehide", drop); document.addEventListener("visibilitychange", () => { if (document.hidden) drop(); });
  for (const n of ["gesturestart", "touchmove", "contextmenu"]) addEventListener(n, (e) => e.preventDefault(), { passive: false });
  const knob = document.querySelector("#knob"), ring = document.querySelector("#ring"), how = document.querySelector("#how"); if (how && matchMedia("(hover: hover) and (pointer: fine)").matches) how.innerHTML = "<span>W A S D or \u2191 \u2193: walk \u00a0 \u2190 \u2192: turn \u00a0 Shift: faster</span><span>Drag to look, or click once and just move</span>";

  return {
    me, at, st, level, ground, line,
    dir: () => [Math.sin(me.yaw) * Math.cos(me.pitch), Math.sin(me.pitch), -Math.cos(me.yaw) * Math.cos(me.pitch)],
    eye: () => [me.x, me.y, me.z],
    step(dt) {
      // in steps of a sixtieth at the most, so that a slow device goes just as far
      for (let left = Math.min(dt, .25); left > 1e-6;) { const d = Math.min(left, 1 / 60); this.move(d); left -= d; }
    },
    move(dt) {
      let fx = 0, fy = 0;
      const k = (...c) => +c.some((q) => keys.has(q));
      fy += k("KeyW", "ArrowUp") - k("KeyS", "ArrowDown"); fx += k("KeyD") - k("KeyA"); me.yaw += (k("ArrowRight") - k("ArrowLeft")) * dt * 1.6;
      let stick = null;
      for (const f of fingers.values()) if (f.walk) { stick = f; const R = 62; let dx = f.x - f.x0, dy = f.y - f.y0; const l = Math.hypot(dx, dy); if (l > R) { f.x0 = f.x - dx / l * R; f.y0 = f.y - dy / l * R; dx *= R / l; dy *= R / l; } fx += dx / R; fy -= dy / R; }
      ring.hidden = !stick; if (stick) { ring.style.transform = `translate(${stick.x0}px,${stick.y0}px)`; knob.style.transform = `translate(${stick.x - stick.x0}px,${stick.y - stick.y0}px)`; }
      const l = Math.hypot(fx, fy); if (l > 1) { fx /= l; fy /= l; }
      const v = k("ShiftLeft", "ShiftRight") ? 5 : 2.3, s = Math.sin(me.yaw), c = Math.cos(me.yaw), e = 1 - Math.exp(-dt * 7);
      me.vx += ((s * fy + c * fx) * v - me.vx) * e; me.vz += ((-c * fy + s * fx) * v - me.vz) * e;
      let x = me.x + me.vx * dt, z = me.z + me.vz * dt;
      for (const [a, b, r] of posts) { const dx = x - a, dz = z - b, d = Math.hypot(dx, dz), R = r + .55; if (d < R && d > 1e-3) { x = a + dx / d * R; z = b + dz / d * R; } }
      for (const [a, b, ux, uz] of cars) { const dx = x - a, dz = z - b, f = dx * ux + dz * uz, q = dx * uz - dz * ux; if (Math.abs(f) < 2.9 && Math.abs(q) < 1.6) { const o = (1.6 - Math.abs(q)) * Math.sign(q || 1); x += uz * o; z -= ux * o; } }
      const p = st(x, z), q = push(...p); if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) > 1e-4) [x, z] = at(...q);          // only at the edge
      me.walked += Math.hypot(x - me.x, z - me.z); me.x = x; me.z = z;
      me.y += (ground(x, z) + TALL - me.y) * (1 - Math.exp(-dt * 12));
    },
  };
}
