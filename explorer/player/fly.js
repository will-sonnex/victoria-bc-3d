// Flying, as in a flight simulator: a click into the picture takes the mouse, and from then on it turns you, until Esc. W A S D go where you look, Space goes up and C down, Shift is faster, and a wheel says how fast altogether.
// Close to the ground it's slow, so that one can go along a street at the height of a person's eyes, and higher up it's fast. Ground, water and houses are never entered: you slide along them.
const TURN = .12 * Math.PI / 180 /* for each dot the mouse goes */, EYE = 1.62, LOW = 1, TOP = 600, EDGE = 1000, OURS = /^(Key[WASDC]|Arrow(Up|Down|Left|Right)|Shift(Left|Right)|Space)$/, within = (v, a, b) => Math.min(Math.max(v, a), b);
// metres over the ground, and metres a second there: along a street like a bicycle, high up like a small plane
const PACE = [[0, 7.5], [1.6, 8], [10, 15], [30, 40], [100, 120], [300, 240], [600, 360]], pace = (h) => { let i = 1; while (i < PACE.length - 1 && PACE[i][0] < h) i++; const [a, b] = [PACE[i - 1], PACE[i]]; return a[1] + (b[1] - a[1]) * within((h - a[0]) / (b[0] - a[0]), 0, 1); }, KEPT = "explorer speed";
export function fly(canvas, city, start) {
  const keys = new Set(), me = { x: 0, y: EYE, z: 0, yaw: 0, pitch: .02, v: [0, 0, 0], gear: 1, eye: true, high: EYE, caught: false, end: null }; try { me.gear = within(+localStorage.getItem(KEPT) || 1, .2, 6); } catch { /* not allowed: then it's as fast as for anyone */ } let drag = null, was = 0, when = 0, left = 0;
  const look = (dx, dy, k) => { me.yaw += dx * k; me.pitch = within(me.pitch - dy * k, -1.5, 1.5); }, caught = () => document.pointerLockElement === canvas, began = () => document.body.classList.add("begun");

  // ---- the mouse. Where it can't be taken (a finger, or the browser says no) one drags. A browser says no for about a second after Esc: then the next click does it
  const no = () => {}, take = () => { let p; try { p = canvas.requestPointerLock?.({ unadjustedMovement: true }); } catch { return; } p?.catch?.((e) => { if (e?.name === "NotSupportedError") { try { canvas.requestPointerLock()?.catch?.(no); } catch { /* as below */ } } }); }, free = () => { if (caught()) document.exitPointerLock?.(); };
  canvas.addEventListener("pointerdown", (e) => { if (e.button !== 0 || caught()) return; began(); canvas.focus?.(); drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; if (e.pointerType === "mouse") take(); else try { canvas.setPointerCapture(e.pointerId); } catch { /* gone already */ } });
  addEventListener("pointermove", (e) => { if (caught() || !drag || drag.id !== e.pointerId) return; if (e.pointerType === "mouse" && !(e.buttons & 1)) { drag = null; return; } look(e.clientX - drag.x, e.clientY - drag.y, .0028); drag.x = e.clientX; drag.y = e.clientY; });
  for (const n of ["pointerup", "pointercancel"]) addEventListener(n, () => (drag = null));
  // some browsers now and then report a leap across the whole screen, or one there and one back
  document.addEventListener("mousemove", (e) => { if (!caught()) return; const far = Math.hypot(e.movementX, e.movementY), t = e.timeStamp || performance.now(), ms = within(t - when, 8, 80); when = t;
    // no hand is faster than 14 dots a millisecond. After a pause that says little: then once at the most, or a quick turn would be lost
    if (far > 150 && far > ms * 14) return; if (far > 300 && far > was * 8 && !left) { left = 1; return; } left = 0; was = Math.max(far, 1); look(e.movementX, e.movementY, TURN); });
  document.addEventListener("pointerlockchange", () => { me.caught = caught(); drag = null; was = 0; document.body.classList.toggle("caught", me.caught); me.changed?.(me.caught); }); document.addEventListener("pointerlockerror", no);
  canvas.addEventListener("wheel", (e) => { e.preventDefault(); if (e.ctrlKey) return; /* a mouse wheel goes in big steps and only up and down: that's how fast you fly. Two fingers on a trackpad look around */ const wheel = e.deltaMode !== 0 || !e.deltaX && Math.abs(e.deltaY) >= 50 && Number.isInteger(e.deltaY); if (wheel) { me.gear = within(me.gear * (e.deltaY < 0 ? 1.25 : .8), .2, 6); if (Math.abs(me.gear - 1) < .06) me.gear = 1; try { localStorage.setItem(KEPT, me.gear); } catch { /* as above */ } me.geared?.(me.gear); } else { began(); look(e.deltaX, e.deltaY, .0022); } }, { passive: false }); addEventListener("contextmenu", (e) => e.preventDefault());

  // ---- the keys. None may stay pressed: not when the window goes, nor with Cmd, as a Mac then never says that the other key was let go
  const drop = () => { keys.clear(); drag = null; };
  addEventListener("keydown", (e) => { if (e.metaKey || e.ctrlKey || e.altKey) { keys.clear(); return; } if (!OURS.test(e.code)) return; keys.add(e.code); began(); e.preventDefault(); /* Space would press the button that was clicked last, or scroll */ });
  addEventListener("keyup", (e) => { if (/^(Meta|Control|Alt)/.test(e.code)) keys.clear(); else keys.delete(e.code); if (e.code === "Space") e.preventDefault(); });
  addEventListener("blur", drop); addEventListener("pagehide", drop); document.addEventListener("visibilitychange", () => { if (document.hidden) drop(); });

  // ---- what's in the way. The lowest one may be at a spot: over the ground, a dock, a bridge (or below it, for whoever is there) and the sea. Past the tiles the town is only simple boxes, so there it's over those
  const sea = () => city.sea ?? 0, ground = (x, z) => city.floor(x, z, me.y - LOW) ?? (city.height(x, z) === null ? null : sea());
  const low = (x, z) => { const g = ground(x, z); return g !== null ? g + LOW : Math.max(city.land?.(x, z) ?? 0, sea()) + (city.has(x, z) ? 2 : 32); };
  const near = (x, z) => { const L = []; for (const t of city.tiles.values()) if (t.near < 5) for (const b of t.things) if (x > b.lo[0] - 1 && x < b.hi[0] + 1 && z > b.lo[2] - 1 && z < b.hi[2] + 1) L.push(...b.walls); return L; };
  // out of walls: the nearest way out of any building this spot is in, or too close to. From over a roof one stays over it
  function out(x, y, z, from = y) {
    let roof = -1e9; for (const P of near(x, z)) {
      const r = P.off || .5; if (y > P.top + r || y < P.below - r) continue; let best = 1e9, q = null, c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, az] = P[j], [bx, bz] = P[i], dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1, u = within(((x - ax) * dx + (z - az) * dz) / l, 0, 1), px = ax + dx * u, pz = az + dz * u, d = Math.hypot(x - px, z - pz); if (d < best) { best = d; q = [px, pz]; } if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; }
      if (!c && best >= r) continue; if (from >= P.top + r - .01) { roof = Math.max(roof, P.top + r); continue; } const k = (c ? -(r + best) : r - best) / (best || 1); if (best > 1e-6) { x += (x - q[0]) * k; z += (z - q[1]) * k; } else { /* exactly on the wall: away from the middle of the house */ let u = 0, w = 0; for (const p of P) { u += x - p[0]; w += z - p[1]; } const l = Math.hypot(u, w) || 1; x += u / l * r; z += w / l * r; }
    }
    return [x, z, roof];
  }
  function clear(x, z, y = me.y, from = y) { let roof = -1e9; for (let i = 0; i < 6; i++) { const q = out(x, y, z, from); roof = Math.max(roof, q[2]); if (Math.hypot(q[0] - x, q[1] - z) < 1e-4) break; [x, z] = q; } return [x, z, roof]; }
  const inside = (x, y, z) => near(x, z).some((P) => { if (y >= P.top || y <= P.below) return false; let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, az] = P[j], [bx, bz] = P[i]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; });
  // a big building is made of several that overlap, and the way out of one may lead into the next. Then the nearest spot that's in none
  function leave(x, z, y) { let q = clear(x, z, y); if (!inside(q[0], y, q[1])) return q; for (let r = 1; r < 90; r += r < 20 ? 1 : 3) for (let i = 0; i < 24; i++) { const a = i / 12 * Math.PI, X = x + Math.sin(a) * r, Z = z - Math.cos(a) * r; if (inside(X, y, Z)) continue; q = clear(X, Z, y); if (!inside(q[0], y, q[1])) return q; } return q; }
  // where the land ends: it holds you, softly
  const [X0, Z0, X1, Z1] = (() => { const { first = [0, 0], size = 400, tiles = [] } = city.index, T = tiles.map((n) => n.split("_").map(Number)); if (!T.length) return [-1e9, -1e9, 1e9, 1e9]; const a = (k, f) => first[k] + f(...T.map((t) => t[k])) * size; return [a(0, Math.min) - EDGE, a(1, Math.min) - EDGE, a(0, Math.max) + size + EDGE, a(1, Math.max) + size + EDGE]; })();
  const held = (p, v, a, b) => { const left = v < 0 ? p - a : b - p; return left > 300 ? v : v * Math.max(left, 0) / 300; };

  function move(dt) {
    const k = (...c) => +c.some((q) => keys.has(q)); let f = k("KeyW", "ArrowUp") - k("KeyS", "ArrowDown"), r = k("KeyD") - k("KeyA"), u = k("Space") - k("KeyC"); me.yaw += (k("ArrowRight") - k("ArrowLeft")) * dt * 1.5;
    const s = Math.sin(me.yaw), c = Math.cos(me.yaw), p = Math.cos(me.pitch), D = [s * p * f + c * r, Math.sin(me.pitch) * f + u, -c * p * f + s * r], l = Math.hypot(...D); if (l > 1) for (let i = 0; i < 3; i++) D[i] /= l;
    // how fast: by how high over the ground, which follows gently, so that nothing jerks where it drops
    const base = low(me.x, me.z) - LOW; me.high += (Math.max(me.y - base, 0) - me.high) * (1 - Math.exp(-dt * 3)); const v = pace(me.high) * me.gear * (k("ShiftLeft", "ShiftRight") ? 4 : 1), e = 1 - Math.exp(-dt * (l ? 10 : 7)); for (let i = 0; i < 3; i++) me.v[i] += (D[i] * v - me.v[i]) * e;
    if (!l && Math.hypot(...me.v) < .004) { me.v = [0, 0, 0]; if (me.y >= low(me.x, me.z) - .01) return; } if (l) me.eye = false;
    const vx = held(me.x, me.v[0], X0, X1), vz = held(me.z, me.v[2], Z0, Z1); if (l && Math.hypot(vx, vz) < .1 * Math.hypot(me.v[0], me.v[2]) && Math.hypot(me.v[0], me.v[2]) > 1) me.end?.();
    let x = me.x + vx * dt, z = me.z + vz * dt, y = Math.min(me.y + me.v[1] * dt, TOP); let [ax, az, roof] = clear(x, z, y, me.y); if (inside(ax, Math.max(y, roof), az) && !inside(me.x, me.y, me.z)) { ax = me.x; az = me.z; y = Math.max(y, me.y); } x = ax; z = az; y = Math.max(y, roof);
    // a slope lifts you as you go. Something as high as a wall does too, but first up and then on
    const b = low(x, z); if (b - y > .5) { const up = Math.min(b - y, Math.max(9, (b - y) * 2.5) * dt); y = me.y + up; x = me.x; z = me.z; } else y = Math.max(y, b); if (y > me.y + me.v[1] * dt + 1e-6 && me.v[1] < 0) me.v[1] = 0; me.x = x; me.y = y; me.z = z;
  }
  // straight to a place. up: how high over the sea. Without it one hangs there with one's eyes as high as somebody who stands there
  function go(x, z, yaw = 0, pitch = .02, up = 0) { drop(); Object.assign(me, { x, z, yaw, pitch, v: [0, 0, 0], eye: !up, y: up || me.y }); if (!up) { me.y = (ground(x, z) ?? 0) + EYE; settle(); } }
  // who arrives at a spot shouldn't stand in a tree's fork: then a few steps further, where there's neither a tree nor a wall
  function beside(x, z) {
    const L = []; for (const t of city.tiles.values()) if (t.near < 8) for (const o of t.stands) if (o.kind === "tree" && Math.abs(o.x - x) < 12 && Math.abs(o.z - z) < 12) L.push(o); const room = (X, Z) => Math.min(9, ...L.map((o) => Math.hypot(o.x - X, o.z - Z))); if (room(x, z) > 2.2) return [x, z];
    let best = [x, z], most = 0; for (const r of [2.5, 4, 6]) { for (let i = 0; i < 16; i++) { const a = i / 8 * Math.PI, X = x + Math.sin(a) * r, Z = z - Math.cos(a) * r, [p, q] = clear(X, Z), g = Math.min(room(X, Z), 4); if (Math.hypot(p - X, q - Z) < .01 && city.floor(X, Z) !== null && g > most + .2) { most = g; best = [X, Z]; } } if (most > 2.2) break; } return best;
  }
  // once the ground is there: on it, and out of any house
  function settle() { if (city.height(me.x, me.z) === null) return; if (me.eye) { const stand = () => (city.floor(me.x, me.z) ?? sea()) + EYE; me.y = stand(); [me.x, me.z] = leave(me.x, me.z, me.y); [me.x, me.z] = beside(me.x, me.z); me.y = stand(); me.high = EYE; } else { me.y = Math.max(me.y, low(me.x, me.z)); [me.x, me.z] = leave(me.x, me.z, me.y); me.high = me.y - low(me.x, me.z) + LOW; } }
  go(...start);
  return { me, go, settle, clear, free, take, keys, eye: () => [me.x, me.y, me.z], dir: () => [Math.sin(me.yaw) * Math.cos(me.pitch), Math.sin(me.pitch), -Math.cos(me.yaw) * Math.cos(me.pitch)],
    // in steps of a sixtieth at the most, so that a slow device goes just as far, and of half a metre among houses, so that nobody is on the other side of a wall before it was noticed
    step(dt) { for (let left = Math.min(dt, .25); left > 1e-6;) { const d = Math.min(left, 1 / 60, me.high < 110 ? Math.max(.5 / Math.max(Math.hypot(...me.v), 1), 1 / 1500) : 1); move(d); left -= d; } } };
}
