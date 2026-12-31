// Eyes get used to the dark: how bright the picture is follows from what's in it, as with a camera (`develop` in engine/kit/daylight.py): by the middle of the lower two thirds, where the sky seldom is.
// The picture is looked at in 48 x 27 dots, a few times a second, and never waited for.
const W = 48, H = 27, AIM = 1.5, MOST = 4;
// how light a grey looks for so much light, and back: the same curve as `tone` in shaders.js
const curve = (x) => { const v = Math.min(Math.max((Math.log2(Math.max(x, 1e-10)) + 12.47393) / 16.5, 0), 1), w = v * v, q = w * w; return Math.min(Math.max(Math.max(15.5 * q * w - 40.14 * q * v + 31.96 * q - 6.868 * w * v + .4298 * w + .1191 * v - .00232, 0) ** 1.22, 0), 1); };
const BACK = (() => { const t = new Float32Array(256); let x = 1e-4; for (let i = 0; i < 256; i++) { while (x < 60 && curve(x) * 255 < i) x *= 1.01; t[i] = x; } return t; })();
export class Eyes {
  constructor(gl, base) { this.gl = gl; this.base = this.now = this.goal = base; this.t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, this.t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, W, H); this.f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.t, 0); this.p = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.p); gl.bufferData(gl.PIXEL_PACK_BUFFER, W * H * 4, gl.STREAM_READ); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.d = new Uint8Array(W * H * 4); this.wait = null; this.since = 0; }
  // after each picture. all: at once, for pictures to compare. Says whether the exposure has changed so much that pictures from before don't fit any more
  see(from, w, h, dt, all) {
    const gl = this.gl; this.since += dt;
    if (this.wait && (all || gl.getSyncParameter(this.wait.s, gl.SYNC_STATUS) === gl.SIGNALED)) { gl.deleteSync(this.wait.s); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.p); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, this.d); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); this.learn(this.wait.e); this.wait = null; }
    if (!this.wait && (all || this.since > .15)) { this.since = 0; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.LINEAR); gl.bindFramebuffer(gl.FRAMEBUFFER, this.f); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.p); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.wait = { s: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), e: this.now }; gl.flush(); }
    // darker or brighter by degrees, in about a second; nothing for a change nobody would see
    const was = this.now, k = all ? 1 : 1 - Math.exp(-dt * 2.2), r = this.goal / this.now; if (Math.abs(Math.log2(r)) > .04 || this.on) { this.on = Math.abs(Math.log2(r)) > .01; this.now *= r ** k; } return Math.abs(this.now / was - 1) > .002;
  }
  learn(e) { let s = 0, n = 0; for (let i = 0; i < W * (H * 2 / 3 | 0); i++) { const o = i * 4, l = .2126 * BACK[this.d[o]] + .7152 * BACK[this.d[o + 1]] + .0722 * BACK[this.d[o + 2]]; s += Math.log(Math.max(l / e, 1e-3)); n++; } this.goal = this.base * Math.min(Math.max(AIM / Math.exp(s / n), 1), MOST); }
}
