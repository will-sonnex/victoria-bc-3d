// What's on the graphics chip: programs, pictures, and corners and triangles in a few big shelves that pieces come to and go from.
export const STRIDE = 36, SHELF = 28000, BIG = 250000;     // corners on a shelf, about 1 MB, and three triangles' numbers for each; and from how many bytes on something gets a shelf of its own.
// Writing on a shelf that's being drawn from makes some drivers copy all of it (Metal does): with shelves of 8 MB a Mac held 300 MB more than there was
// what's on the chip needn't be in the page as well. Given back at once, as Safari may take minutes to clear up
export const spent = (...l) => { for (const a of l) (a.buffer || a).transfer?.(0); };
export const held = { shapes: 0, pictures: 0, screen: 0, shadows: 0, used: 0 };

export function programs(gl, list, UNITS) {
  const all = Object.entries(list).map(([name, [v, f]]) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); } gl.linkProgram(p); return [name, p]; });
  const X = gl.getExtension("KHR_parallel_shader_compile"), ready = async () => { if (X) while (!all.every(([, p]) => gl.getProgramParameter(p, X.COMPLETION_STATUS_KHR))) await new Promise((r) => setTimeout(r, 4)); };
  return ready().then(() => Object.fromEntries(all.map(([name, p]) => {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${name}: ${gl.getProgramInfoLog(p)} ${gl.getAttachedShaders(p).map((h) => gl.getShaderInfoLog(h)).join("\n")}`);
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k.replace("[0]", "")] = gl.getUniformLocation(p, k); }
    const b = gl.getUniformBlockIndex(p, "Frame"); if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, b, 0); gl.useProgram(p); for (const [k, i] of Object.entries(UNITS)) if (u[k]) gl.uniform1i(u[k], i); return [name, { p, u }]; })));
}
export function texture(gl, unit, target, { wrap = gl.REPEAT, min = gl.LINEAR_MIPMAP_LINEAR, mag = gl.LINEAR, aniso = 1 } = {}) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target, t); for (const [k, v] of [[gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap], [gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, mag]]) gl.texParameteri(target, k, v); const X = gl.getExtension("EXT_texture_filter_anisotropic"); if (aniso > 1 && X) gl.texParameterf(target, X.TEXTURE_MAX_ANISOTROPY_EXT, aniso); return t; }

// room in a row of numbers: first place that's big enough, and neighbours that are free become one again
export class Room { constructor(n) { this.n = n; this.free = [[0, n]]; } take(n) { const i = this.free.findIndex(([, l]) => l >= n); if (i < 0) return -1; const f = this.free[i], at = f[0]; f[0] += n; f[1] -= n; if (!f[1]) this.free.splice(i, 1); return at; } give(at, n) { let i = this.free.findIndex(([a]) => a > at); if (i < 0) i = this.free.length; this.free.splice(i, 0, [at, n]); const F = this.free; if (i + 1 < F.length && F[i][0] + F[i][1] === F[i + 1][0]) { F[i][1] += F[i + 1][1]; F.splice(i + 1, 1); } if (i && F[i - 1][0] + F[i - 1][1] === F[i][0]) { F[i - 1][1] += F[i][1]; F.splice(i, 1); } } get empty() { return this.free.length === 1 && this.free[0][1] === this.n; } }

export class Shelves {
  constructor(gl, size = SHELF) { this.gl = gl; this.size = size; this.all = []; this.multi = gl.getExtension("WEBGL_multi_draw"); }
  // what comes together and is big: a shelf that just fits, filled before it's ever drawn from, and never written on again
  own(parts) { if (this.size === 1) return null; let n = 0, k = 0; for (const p of parts) { n += p.n; k += p.k; } return n * STRIDE + k * 4 < BIG ? null : Object.assign(this.shelf(n, k, 0), { full: true }); }
  shelf(n, k, size = this.size) {
    const gl = this.gl, N = Math.max(size, n), M = Math.max(size * 3, k), s = { corners: new Room(N), numbers: new Room(M), N, M, vb: gl.createBuffer(), ib: gl.createBuffer(), va: gl.createVertexArray(), i: this.all.length };
    gl.bindVertexArray(s.va); gl.bindBuffer(gl.ARRAY_BUFFER, s.vb); gl.bufferData(gl.ARRAY_BUFFER, N * STRIDE, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, s.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, M * 4, gl.STATIC_DRAW); corners(gl); gl.bindVertexArray(null); held.shapes += N * STRIDE + M * 4; const hole = this.all.indexOf(null); if (hole >= 0) { s.i = hole; this.all[hole] = s; } else this.all.push(s); return s;
  }
  // a piece, from a worker's numbers. Gives back where it is
  put({ v, i, n, k }, home = null) {
    if (this.size === 1) return this.alone({ v, i, n, k });
    let s, a = -1, b = -1; for (const q of home ? [home] : this.all) { if (!q || q.full && !home) continue; a = q.corners.take(n); if (a < 0) continue; b = q.numbers.take(k); if (b < 0) { q.corners.give(a, n); a = -1; continue; } s = q; break; } if (a < 0) { s = this.shelf(n, k); a = s.corners.take(n); b = s.numbers.take(k); }
    const gl = this.gl, I = new Uint32Array(i); for (let j = 0; j < k; j++) I[j] += a; gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, s.vb); gl.bufferSubData(gl.ARRAY_BUFFER, a * STRIDE, new Uint8Array(v)); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, s.ib); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, b * 4, I); held.used += n * STRIDE + k * 4; spent(v, I); return { s, a, n, b, k };
  }
  alone({ v, i, n, k }) { const gl = this.gl, s = { corners: new Room(n), numbers: new Room(k), N: n, M: k, vb: gl.createBuffer(), ib: gl.createBuffer(), va: gl.createVertexArray(), i: this.all.length }; gl.bindVertexArray(s.va); gl.bindBuffer(gl.ARRAY_BUFFER, s.vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(v), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, s.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(i), gl.STATIC_DRAW); corners(gl); gl.bindVertexArray(null); held.shapes += n * STRIDE + k * 4; held.used += n * STRIDE + k * 4; const hole = this.all.indexOf(null); if (hole >= 0) { s.i = hole; this.all[hole] = s; } else this.all.push(s); s.corners.take(n); s.numbers.take(k); spent(v, i); return { s, a: 0, n, b: 0, k }; }
  drop(p) { p.s.corners.give(p.a, p.n); p.s.numbers.give(p.b, p.k); held.used -= p.n * STRIDE + p.k * 4; if (p.s.corners.empty && this.all.filter(Boolean).length > 1) { const gl = this.gl; gl.deleteBuffer(p.s.vb); gl.deleteBuffer(p.s.ib); gl.deleteVertexArray(p.s.va); held.shapes -= p.s.N * STRIDE + p.s.M * 4; this.all[p.s.i] = null; } }
  // draws many pieces with as few calls as there are shelves. Pieces keep the order they come in
  draw(list, stats) {
    const gl = this.gl, by = new Map(); for (const p of list) { let l = by.get(p.s); if (!l) by.set(p.s, l = [[], []]); l[0].push(p.k); l[1].push(p.b * 4); stats.tris += p.k / 3; }
    for (const [s, [n, o]] of by) { gl.bindVertexArray(s.va); if (this.multi) { this.multi.multiDrawElementsWEBGL(gl.TRIANGLES, new Int32Array(n), 0, gl.UNSIGNED_INT, new Int32Array(o), 0, n.length); stats.draws++; } else for (let i = 0; i < n.length; i++) { gl.drawElements(gl.TRIANGLES, n[i], gl.UNSIGNED_INT, o[i]); stats.draws++; } }
  }
}
function corners(gl) { const at = (l, n, t, norm, o) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, norm, STRIDE, o); }; at(0, 3, gl.FLOAT, false, 0); at(1, 2, gl.FLOAT, false, 12); at(2, 2, gl.SHORT, true, 20); at(3, 4, gl.UNSIGNED_BYTE, true, 24); at(4, 4, gl.UNSIGNED_BYTE, true, 28); gl.enableVertexAttribArray(5); gl.vertexAttribIPointer(5, 4, gl.UNSIGNED_BYTE, STRIDE, 32); }

// one shape with many copies: 80 bytes each: twelve numbers for where it stands, the light from six sides with two colours beside it, how light it is at its foot and in its middle, against that
export const COPY = 80;
export class Shape {
  constructor(gl, part) { this.gl = gl; this.k = part.k; this.lo = part.lo; this.hi = part.hi; this.vb = gl.createBuffer(); this.ib = gl.createBuffer(); this.va = gl.createVertexArray(); this.room = 0; const small = part.n < 65536; this.type = small ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT;
    gl.bindVertexArray(this.va); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, part.v, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, small ? new Uint16Array(new Uint32Array(part.i)) : new Uint32Array(part.i), gl.STATIC_DRAW); corners(gl);
    copies(gl); gl.bindVertexArray(null); held.shapes += this.bytes = part.v.byteLength + part.k * (small ? 2 : 4); spent(part.v, part.i); }
  free() { const gl = this.gl; for (const b of [this.vb, this.ib]) gl.deleteBuffer(b); gl.deleteVertexArray(this.va); held.shapes -= this.bytes; }
  // places: the buffer that says where copies stand, from which byte on, and how many
  draw(places, from, n, stats) { const gl = this.gl; gl.bindVertexArray(this.va); gl.bindBuffer(gl.ARRAY_BUFFER, places); aim(gl, from); gl.drawElementsInstanced(gl.TRIANGLES, this.k, this.type, 0, n); stats.draws++; stats.tris += this.k / 3 * n; }
}
// from which byte on this shape's copies are
export function aim(gl, o) { for (let k = 0; k < 3; k++) gl.vertexAttribPointer(6 + k, 4, gl.FLOAT, false, COPY, o + k * 16); for (let k = 0; k < 6; k++) gl.vertexAttribPointer(9 + k, 4, gl.UNSIGNED_BYTE, true, COPY, o + 48 + k * 4); gl.vertexAttribPointer(15, 2, gl.FLOAT, false, COPY, o + 72); }
export function copies(gl) { for (let k = 0; k < 3; k++) { gl.enableVertexAttribArray(6 + k); gl.vertexAttribPointer(6 + k, 4, gl.FLOAT, false, COPY, k * 16); gl.vertexAttribDivisor(6 + k, 1); } for (let k = 0; k < 6; k++) { gl.enableVertexAttribArray(9 + k); gl.vertexAttribPointer(9 + k, 4, gl.UNSIGNED_BYTE, true, COPY, 48 + k * 4); gl.vertexAttribDivisor(9 + k, 1); } gl.enableVertexAttribArray(15); gl.vertexAttribPointer(15, 2, gl.FLOAT, false, COPY, 72); gl.vertexAttribDivisor(15, 1); }
