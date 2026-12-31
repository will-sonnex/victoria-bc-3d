// Draws the cartoon, for a tablet. The work for one dot is four looks at the shadow, close together, and a mix of two colours: everything else is worked out in the corners, or was before.
// It all is one list of corners and one of triangles. Each frame picks a level for every piece by how big two dots are where it stands, and neighbours at the same level go in one draw.
const unit = (a) => { const q = Math.hypot(...a); return a.map((x) => x / q); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const BUDGET = { tris: 200000, draws: 90, town: 35 };
const SHADOW = 2560, DOTS = 2.5;

const VERT = `layout(location=0) in vec3 place; layout(location=1) in vec4 n; layout(location=2) in vec4 c; layout(location=3) in vec4 e; uniform mat4 M, L; uniform vec3 sun, eye, O; out vec3 A, B, Q;
  vec3 seen(vec3 c, float fog) { c = mix(c, vec3(.78, .87, .95), fog); c = c * (1. + c * .08) / (1. + c * .32); return mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
  void main() { vec3 p = place + O; vec3 N = normalize(n.xyz), a = c.rgb * c.rgb, l = e.rgb * e.rgb * 2.; float w = smoothstep(-.08, .6, dot(N, sun)), fog = 1. - exp(-length(p - eye) / 900.); A = seen(a * l, fog); B = seen(a * (l + vec3(1., .91, .76) * 1.14 * w), fog); Q = (L * vec4(p + N * n.w * .2, 1.)).xyz * .5 + .5; gl_Position = M * vec4(p, 1.); }`;
const FRAG = `in vec3 A, B, Q; uniform sampler2DShadow S; out vec4 o; const float T = .75 / ${SHADOW}.; void main() { float s = texture(S, Q + vec3(T, 2. * T, 0.)) + texture(S, Q + vec3(-2. * T, T, 0.)) + texture(S, Q + vec3(-T, -2. * T, 0.)) + texture(S, Q + vec3(2. * T, -T, 0.)); o = vec4(mix(A, B, s * .25), 1.); }`;
const SKY = [`uniform mat4 B; uniform vec3 eye; out vec3 d; void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; vec4 a = B * vec4(p, .5, 1.); d = a.xyz / a.w - eye; gl_Position = vec4(p, 1., 1.); }`, `in vec3 d; out vec4 o; void main() { float t = clamp(normalize(d).y, 0., 1.); o = vec4(mix(vec3(.90, .94, .95), vec3(.42, .67, .90), pow(t, .55)), 1.); }`];

// Nothing that's kept may name V or I, or the whole file would stay in memory beside the chip's copy
export function flat(gl, raw) {
  const h = new Uint32Array(raw, 0, 1)[0], d = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, h))), V = new Uint8Array(raw, 4 + h, d.corners * 24), I = new Uint32Array(raw, 4 + h + V.length, d.indices), sent = V.length + I.byteLength, sun = d.sun, stats = {}, multi = gl.getExtension("WEBGL_multi_draw");
  const prog = (v, g) => { const q = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, g]]) { const k = gl.createShader(t); gl.shaderSource(k, `#version 300 es\nprecision highp float; precision highp sampler2DShadow;\n${s}`); gl.compileShader(k); if (!gl.getShaderParameter(k, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(k)); gl.attachShader(q, k); } gl.linkProgram(q); return { q, u: (n) => gl.getUniformLocation(q, n) }; };
  const main = prog(VERT, FRAG), depth = prog(`layout(location=0) in vec3 p; uniform mat4 L; uniform vec3 O; void main() { gl_Position = L * vec4(p + O, 1.); }`, `void main() {}`), sky = prog(...SKY);
  gl.bindVertexArray(gl.createVertexArray()); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, V, gl.STATIC_DRAW);
  [[3, gl.FLOAT, false, 0], [4, gl.BYTE, true, 12], [4, gl.UNSIGNED_BYTE, true, 16], [4, gl.UNSIGNED_BYTE, true, 20]].forEach(([n, t, z, at], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, z, 24, at); });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
  // runs of triangles, with those that follow each other in one
  const draw = (runs) => { runs.sort((a, b) => a[0] - b[0]); const R = []; for (const [a, n] of runs) { const l = R[R.length - 1]; if (!n) continue; if (l && l[0] + l[1] === a) l[1] += n; else R.push([a, n]); } if (multi) multi.multiDrawElementsWEBGL(gl.TRIANGLES, new Int32Array(R.map((r) => r[1])), 0, gl.UNSIGNED_INT, new Int32Array(R.map((r) => r[0] * 4)), 0, R.length); else for (const [a, n] of R) gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, a * 4); return R; };

  // the shadows of what stands still: drawn once for a street with a walk of its own, and anew where shadows(x, z, how far) says for a place without one
  const r = unit(cross([0, 1, 0], sun)), u = cross(sun, r), L = new Float32Array(16), W = d.walk || null;
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT16, SHADOW, SHADOW); for (const [k, v] of [["MIN_FILTER", "LINEAR"], ["MAG_FILTER", "LINEAR"], ["COMPARE_MODE", "COMPARE_REF_TO_TEXTURE"], ["WRAP_S", "CLAMP_TO_EDGE"], ["WRAP_T", "CLAMP_TO_EDGE"]]) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${k}`], gl[v]);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  function shadows(x, z, R, y = 0) {
    const at = [x, y, z]; [r, u, sun].forEach((a, i) => { const s = i < 2 ? 1 / R : -1 / 220; for (let k = 0; k < 3; k++) L[k * 4 + i] = a[k] * s; L[12 + i] = -dot(a, at) * s; }); L[15] = 1;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, SHADOW, SHADOW); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST); gl.scissor(2, 2, SHADOW - 4, SHADOW - 4); /* nothing is ever drawn at its edge: whatever lies past it takes the edge's word, and that has to be sunlight */ gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 4); gl.enable(gl.CULL_FACE);
    gl.useProgram(depth.q); gl.uniformMatrix4fv(depth.u("L"), false, L); /* the ground throws none: a kerb's is as narrow as a dot of this map, and came out as a comb */ draw(d.chunks.filter((c) => !/^(street )?ground /.test(c.id) && Math.hypot(Math.max(c.lo[0] - x, 0, x - c.hi[0]), Math.max(c.lo[2] - z, 0, z - c.hi[2])) < R * 1.8).map((c) => c.levels[/\//.test(c.id) ? 1 : 2].slice(0, 2))); gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(main.q); gl.uniformMatrix4fv(main.u("L"), false, L);
  }
  if (W) { const ends = [W.from, W.to].map((s) => W.line[Math.round(s)]); shadows((ends[0][1] + ends[1][1]) / 2 + 8, (ends[0][2] + ends[1][2]) / 2, Math.min(Math.hypot(ends[0][1] - ends[1][1], ends[0][2] - ends[1][2]) / 2 + 12, 120)); }
  gl.useProgram(main.q); gl.uniformMatrix4fv(main.u("L"), false, L); gl.uniform3fv(main.u("sun"), sun);
  const uM = main.u("M"), uE = main.u("eye"), sB = sky.u("B"), sE = sky.u("eye");

  const inverse = (a) => { const M = [...Array(4)].map((_, r) => [...Array(8)].map((_, c) => (c < 4 ? a[c * 4 + r] : +(c - 4 === r)))); for (let i = 0; i < 4; i++) { let p = i; for (let r = i; r < 4; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; [M[i], M[p]] = [M[p], M[i]]; const q = M[i][i]; M[i] = M[i].map((x) => x / q); for (let r = 0; r < 4; r++) if (r !== i) { const f = M[r][i]; M[r] = M[r].map((x, k) => x - f * M[i][k]); } } return new Float32Array([...Array(16)].map((_, k) => M[k % 4][4 + (k >> 2)])); };
  // fov is from the bottom to the top of the picture. level: always this one, to compare
  function view(eye, dir, fov, level = null) {
    if (extra) extra.shadows(eye);
    const c = gl.canvas, w = c.width, hh = c.height, F = unit(dir), X = unit(cross(F, [0, 1, 0])), U = cross(X, F), q = 1 / Math.tan(fov * Math.PI / 360), a = w / hh, Vw = [X[0], U[0], -F[0], 0, X[1], U[1], -F[1], 0, X[2], U[2], -F[2], 0, -dot(X, eye), -dot(U, eye), dot(F, eye), 1], K = [q / a, 0, 0, 0, 0, q, 0, 0, 0, 0, -1, -1, 0, 0, -.3, 0], M = new Float32Array(16); for (let i = 0; i < 4; i++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) M[i * 4 + r] += K[k * 4 + r] * Vw[i * 4 + k];
    const planes = [[F, 0], [unit(X.map((x, i) => x * q / a + F[i])), 0], [unit(X.map((x, i) => -x * q / a + F[i])), 0], [unit(U.map((x, i) => x * q + F[i])), 0], [unit(U.map((x, i) => -x * q + F[i])), 0]], dots = DOTS * 2 / (q * hh);
    const runs = [], used = {}; let seen = 0;
    for (const p of d.chunks) {
      const hidden = planes.some(([n]) => n.reduce((s, x, i) => s + x * ((x > 0 ? p.hi[i] : p.lo[i]) - eye[i]), 0) < 0);
      const far = Math.hypot(...eye.map((x, i) => Math.max(p.lo[i] - x, 0, x - p.hi[i]))); let k = 0; while (k < p.levels.length - 1 && d.least[k + 1] < far * dots) k++; if (level !== null) k = Math.min(level, p.levels.length - 1);
      runs.push([p.levels[k][0], p.levels[k][1], hidden]); if (!hidden) { used[k] = (used[k] || 0) + 1; seen += p.levels[k][1] / 3; }
    }
    gl.viewport(0, 0, w, hh); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.CULL_FACE); gl.useProgram(main.q); gl.uniformMatrix4fv(uM, false, M); gl.uniform3fv(uE, eye); const one = draw(bridged(runs)); if (extra) extra.draw(main.u("O"));
    gl.disable(gl.CULL_FACE); gl.depthMask(false); gl.useProgram(sky.q); gl.uniformMatrix4fv(sB, false, inverse(M)); gl.uniform3fv(sE, eye); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
    // the screen: four samples of colour and depth, and the picture itself twice
    const mb = (x) => x / 1e6, screen = mb(w * hh * (4 * 8 + 8));
    Object.assign(stats, { tris: one.reduce((n, r) => n + r[1] / 3, 0) + (extra ? extra.tris : 0), seen, draws: one.length + 1 + (extra ? extra.count : 0), levels: used, town: mb(sent), mb: mb(sent) + mb(SHADOW * SHADOW * 2) + screen}); return stats;
  }
  // two runs with only something out of view between them are drawn as one, if that's little: a few triangles more cost less than another draw
  const bridged = (runs) => { runs.sort((a, b) => a[0] - b[0]); const out = []; let gap = 0; for (const [a, n, hidden] of runs) { if (!n) continue; const l = out[out.length - 1], next = l && l[0] + l[1] + gap === a; if (hidden) { gap = next ? gap + n : 1e9; continue; } if (next && gap < 9000) l[1] += gap + n; else out.push([a, n]); gap = 0; } return out; };
  // to measure with: as much as people and cars might cost later. So many things that move, each a draw of its own, and each once more in a small shadow map that's drawn anew for every picture
  let extra = null;
  function load(figures, cars) {
    if (!figures && !cars) { extra = null; return; }
    const big = d.chunks.filter((c) => c.levels[c.first || 0][1] >= 12000).sort((a, b) => Math.hypot(...a.hi.map((v, i) => v - a.lo[i])) - Math.hypot(...b.hi.map((v, i) => v - b.lo[i])))[0], from = big.levels[big.first || 0], c = big.lo.map((v, i) => (i === 1 ? v : (v + big.hi[i]) / 2)), t2 = gl.createTexture(), f2 = gl.createFramebuffer(), S2 = 1024, before = gl.getParameter(gl.TEXTURE_BINDING_2D);
    gl.bindTexture(gl.TEXTURE_2D, t2); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT16, S2, S2); gl.bindFramebuffer(gl.FRAMEBUFFER, f2); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t2, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, before);
    const all = [...Array(figures)].map(() => 1500).concat([...Array(cars)].map(() => 4000)), put = (i, u) => { const q = W.line[Math.round(W.from + (i * 37 % (W.to - W.from)))], a = q[3] * Math.PI / 180, t = (i % 9) * 1.9 - 5; gl.uniform3f(u, q[1] + Math.sin(a) * t - c[0], .4 + .2 * Math.sin(performance.now() / 300 + i) - c[1], q[2] + Math.cos(a) * t - c[2]); }, run = (u) => { all.forEach((n, i) => { put(i, u); gl.drawElements(gl.TRIANGLES, Math.min(n * 3, from[1]), gl.UNSIGNED_INT, from[0] * 4); }); gl.uniform3f(u, 0, 0, 0); };
    extra = { count: all.length * 2, tris: all.reduce((a, b) => a + Math.min(b, from[1] / 3), 0) * 2, draw: run, shadows() { gl.bindFramebuffer(gl.FRAMEBUFFER, f2); gl.viewport(0, 0, S2, S2); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(depth.q); gl.uniformMatrix4fv(depth.u("L"), false, L); run(depth.u("O")); gl.bindFramebuffer(gl.FRAMEBUFFER, null); } };
  }
  return { view, load, shadows, stats, header: d, sent, fixed: SHADOW * SHADOW * 2 };
}
