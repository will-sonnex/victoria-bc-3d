// As many dots as this machine manages while something moves. Where the chip says how long a picture took (Chrome), that decides; elsewhere it's how often one comes late. It goes down at once
// and up slowly, and remembers what was too much, or it would go up and down for ever. Nobody sees it while standing still: then all dots are there.
const GOAL = 9.5;                                        // ms for the city: under the 11 it may take, as the next view may be a harder one
export class Ease {
  constructor(gl, least = .6) { this.gl = gl; this.X = gl.getExtension("EXT_disjoint_timer_query_webgl2"); this.least = least; this.scale = 1; this.most = 1; this.waiting = []; this.took = []; this.gaps = []; this.calm = 0; this.beat = 16.7; this.ms = 0; this.tries = 1; }
  // what it knew no longer holds: something else is being drawn now
  anew() { this.took = []; this.gaps = []; this.calm = 0; this.most = 1; this.tries = 1; for (const q of this.waiting) this.gl.deleteQuery(q); this.waiting = []; }
  begin(gap) {
    const { gl, X } = this; if (gap > 0 && gap < 250 && !this.still) { this.gaps.push(gap); if (this.gaps.length > 60) this.gaps.shift(); }
    if (X) { while (this.waiting.length && gl.getQueryParameter(this.waiting[0], gl.QUERY_RESULT_AVAILABLE)) { const q = this.waiting.shift(), ns = gl.getQueryParameter(q, gl.QUERY_RESULT); if (!gl.getParameter(X.GPU_DISJOINT_EXT) && ns > 0) this.know(ns / 1e6 / (q.k * q.k * .7 + .3)); gl.deleteQuery(q); } if (this.waiting.length < 6) { this.q = gl.createQuery(); this.q.k = this.scale; gl.beginQuery(X.TIME_ELAPSED_EXT, this.q); } else this.q = null; }
  }
  end(still) { this.still = still; if (this.q) { this.gl.endQuery(this.X.TIME_ELAPSED_EXT); if (still) { this.gl.deleteQuery(this.q); } else this.waiting.push(this.q); this.q = null; } if (!this.X && !still) this.late(); }
  // full: what a picture with all its dots would have taken. Some 70% of it goes by the dots
  know(full) { this.took.push(full); if (this.took.length > 20) this.took.shift(); if (this.took.length < 6) return; const m = [...this.took].sort((a, b) => a - b)[Math.floor(this.took.length * .7)], k = Math.min(Math.max(Math.sqrt(Math.max((GOAL / m - .3) / .7, .05)), this.least), 1); this.ms = m * (this.scale ** 2 * .7 + .3); if (k < this.scale - .02) this.scale = k; else if (k > this.scale + .04) this.scale = Math.min(this.scale + .01, k); }
  late() { const G = this.gaps; if (G.length < 40) return; const s = [...G].sort((a, b) => a - b); this.beat = Math.min(Math.max(s[4], 7), 17); const n = G.filter((g) => g > this.beat * 1.45).length / G.length; if (n > .08 && this.scale > this.least) { this.most = this.scale; this.scale = Math.max(this.scale - .1, this.least); this.gaps = []; this.calm = 0; this.tries = Math.min(this.tries * 1.5, 5); } else if (n < .02) { if (++this.calm > 240 * (this.scale + .05 >= this.most ? this.tries : 1) && this.scale < 1) { if (this.scale + .05 >= this.most) this.tries = Math.max(this.tries * .6, 1); this.scale = Math.min(this.scale + .05, 1); this.calm = 0; } } else this.calm = 0; }
}
