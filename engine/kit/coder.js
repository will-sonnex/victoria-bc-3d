// Small whole numbers as bits, each with a chance that learns as it goes (an adaptive binary range coder, as LZMA has). Writing and reading are the same walk: `bit` and `num` give back what was written or what's read. Nothing of node's or the browser's.
const TOP = 2 ** 24;
export class Writer {
  constructor() { this.low = 0; this.range = 0xffffffff; this.cache = 0; this.size = 1; this.o = new Uint8Array(1 << 16); this.n = 0; this.writes = true; }
  byte(b) { if (this.n === this.o.length) { const q = new Uint8Array(this.n * 2); q.set(this.o); this.o = q; } this.o[this.n++] = b; }
  shift() { if (this.low < 0xff000000 || this.low >= 2 ** 32) { const c = this.low >= 2 ** 32 ? 1 : 0; let t = this.cache; do { this.byte(t + c & 255); t = 255; } while (--this.size); this.cache = Math.floor(this.low / TOP) & 255; } this.size++; this.low = this.low % TOP * 256; }
  bit(p, i, b) { const q = p[i], bound = (this.range >>> 16) * q >>> 0; if (b) { this.range = bound; p[i] = q + (65536 - q >> p.r); } else { this.low += bound; this.range = this.range - bound >>> 0; p[i] = q - (q >> p.r); } while (this.range < TOP) { this.range = this.range * 256 >>> 0; this.shift(); } return b; }
  end() { for (let i = 0; i < 5; i++) this.shift(); return this.o.slice(1, this.n); }
}
export class Reader {
  constructor(u) { this.u = u; this.i = 0; this.range = 0xffffffff; this.code = 0; this.writes = false; for (let k = 0; k < 4; k++) this.code = this.code * 256 + (u[this.i++] || 0); }
  bit(p, i) { const q = p[i], bound = (this.range >>> 16) * q >>> 0; let b; if (this.code < bound) { this.range = bound; p[i] = q + (65536 - q >> p.r); b = 1; } else { this.code -= bound; this.range = this.range - bound >>> 0; p[i] = q - (q >> p.r); b = 0; } if (this.range < TOP) this.more(); return b; }
  more() { while (this.range < TOP) { this.range = this.range * 256 >>> 0; this.code = (this.code * 256 + (this.u[this.i++] || 0)) >>> 0; } }
}
export const chances = (n, r = 4) => { const p = new Uint16Array(n).fill(32768); p.r = r; return p; };
// one number, small ones cheap: is it nothing, its sign, how many bits it has, and those. Takes NUM chances from o on
export const NUM = 80;
export function num(c, p, o, v) {
  if (c.writes) { if (!c.bit(p, o, v ? 1 : 0)) return 0; c.bit(p, o + 1, v < 0 ? 1 : 0); const a = Math.abs(v), l = 31 - Math.clz32(a); for (let i = 0; i < 24; i++) if (!c.bit(p, o + 2 + i, i < l ? 1 : 0)) break; for (let i = l - 1; i >= 0; i--) c.bit(p, o + 26 + Math.min(l, 11) * 4 + Math.min(l - 1 - i, 3), a >> i & 1); return v; }
  if (!c.bit(p, o)) return 0; const s = c.bit(p, o + 1); let l = 0; while (l < 24 && c.bit(p, o + 2 + l)) l++; let a = 1; for (let i = l - 1; i >= 0; i--) a = a * 2 + c.bit(p, o + 26 + Math.min(l, 11) * 4 + Math.min(l - 1 - i, 3)); return s ? -a : a;
}
// one of 2 ** bits, with chances of its own for each: takes 2 ** bits chances from o on
export function pick(c, p, o, bits, v) { let m = 1; for (let i = bits - 1; i >= 0; i--) m = m * 2 + c.bit(p, o + m, v >> i & 1); return m - (1 << bits); }
