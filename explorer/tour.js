// Paste this into the console of an open explorer, or run it from a script: ten minutes across all of its first 63 tiles, low through streets and high up, twice round, and each time back to where it began.
// It moves the visitor as the keys would, a bit each frame, so the page does all it does for anyone. window.tour then says where it is; "rest 0", "rest 1" and "rest 2" are a minute each at the start, standing still: that's when to weigh the page. They should weigh the same.
(async () => {
  const { fly, city } = window.app, me = fly.me, wait = (s) => new Promise((f) => setTimeout(f, s * 1000)), start = [-585, -470], round = [[-560, -900, 0], [-1150, -1900, 60], [0, -1900, 45], [1150, -1900, 60], [1150, -900, 45], [100, -850, 0], [300, -500, 80], [1150, 100, 60], [850, 900, 45], [200, 350, 80], [-250, 900, 45], [-950, 250, 60], start.concat(0)];
  const say = (at) => { window.tour = { at, tiles: city.tiles.size, errors: city.errors.length, held: Math.round(["shapes", "pictures", "screen", "shadows"].reduce((a, k) => a + window.stats.held[k], 0) / 1e6) }; console.log(JSON.stringify(window.tour)); };
  const go = (x, z, up, v) => new Promise((done) => { let last = performance.now(); const step = (now) => { const dt = Math.min((now - last) / 1000, .1), dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz); last = now; if (d < 3) return done(); me.yaw = Math.atan2(dx, -dz); me.y += (up - me.y) * dt; me.x += dx / d * Math.min(v * dt, d); me.z += dz / d * Math.min(v * dt, d); requestAnimationFrame(step); }; requestAnimationFrame(step); });
  fly.go(...start, 1.35, .06, 0); await wait(5); say("rest 0"); await wait(60);
  for (const n of [1, 2]) { let legs = 0; for (const [x, z, up] of round) { say(`round ${n}, leg ${++legs}`); await go(x, z, up || 40, 45); if (!up) { fly.go(x, z, me.yaw, .02, 0); await wait(8); } } fly.go(...start, 1.35, .06, 0); await wait(5); say(`rest ${n}`); await wait(60); }
  say("done");
})();
