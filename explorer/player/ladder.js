// How much there is to see on this machine. The dots go up and down from moment to moment (ease.js); this is slower, and for what costs whatever the dots are: blades of grass, from how near trees have all
// their leaves, shadows, smooth edges. It starts low, goes up a rung after a good spell with all its dots, and down when it takes many of them away to keep up. What was too much is tried again ever later.
// grass: how many of the blades. leaves: how far off trees stay as fine. shade: the side of a shadow map. dots: how many at the most while something moves, one way. The fourth is what everything is made for, the last is for machines with room to spare.
export const RUNGS = [
  { grass: 0, leaves: .35, shade: 1024, samples: 2, close: false, dots: .8 },
  { grass: .35, leaves: .7, shade: 1024, samples: 2, close: true },
  { grass: .7, leaves: .85, shade: 2048, samples: 4, close: true },
  { grass: 1, leaves: 1, shade: 2048, samples: 4, close: true },
  { grass: 1, leaves: 1.7, shade: 2048, samples: 4, close: true }];
export const FULL = 3;
const GOOD = 6, BAD = 2.5, EASY = 6.5, WAIT = 1.5;       // seconds of either before it moves, ms a picture may take before it goes up, and seconds in which it doesn't look after it has moved
export class Ladder {
  constructor(at = 1) { this.at = Math.min(Math.max(Math.round(at) || 0, 0), RUNGS.length - 1); this.good = this.bad = 0; this.rest = WAIT; this.over = RUNGS.length; this.patience = 1; }
  // scale: how many of its dots it has (one way). ms: what the chip took, if it says so. dt: seconds, and only those in which something moved. True if it's on another rung now
  tell(scale, ms, dt) {
    if ((this.rest -= dt) > 0) return false; this.good = scale > .97 && !(ms > EASY) ? this.good + dt : Math.max(this.good - dt * 3, 0); this.bad = scale < .8 ? this.bad + dt : Math.max(this.bad - dt, 0);
    if (this.bad > BAD && this.at > 0) { if (this.at >= this.over) this.patience = Math.min(this.patience * 3, 60); this.over = this.at; return this.go(-1); }
    if (this.good > GOOD * (this.at + 1 >= this.over ? 4 * this.patience : 1) && this.at < RUNGS.length - 1) return this.go(1);
    return false;
  }
  go(d) { this.at += d; this.good = this.bad = 0; this.rest = WAIT; return true; }
}
