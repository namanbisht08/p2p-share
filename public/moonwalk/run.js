// One runner and the road. The road comes from a number, so everyone in a race meets the same things at the same places.
export const W = 800, H = 320, GROUND = 270, X = 150, STEP = 1 / 120, SIZE = [34, 84];   // the runner's body for bumping into things
const JUMP = 760, FALL = 2300, FLOAT = 1250, V0 = 300, GAIN = 7, VMAX = 640;
export const speed = (t) => Math.min(VMAX, V0 + GAIN * t);
export const KINDS = [{ k: 'box', w: 40, h: 40 }, { k: 'cone', w: 30, h: 48 }, { k: 'cup', w: 32, h: 36 }, { k: 'boxes', w: 72, h: 40 }];
export function road(seed) {   // where the things are, as far as anyone asks
  let s = (seed >>> 0) % 2147483646 + 1; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647, list = []; let x = 900;
  return (to) => { while (x < to) { const t = Math.min(50, x / 420), v = speed(t), kind = KINDS[Math.floor(rnd() * KINDS.length)]; list.push({ ...kind, x }); x += v * (1 + rnd() * .9) + 60; } return list; };
}
export class Runner {
  constructor(seed) { this.things = road(seed); this.t = this.d = this.y = this.vy = 0; this.hold = this.finger = false; this.want = -1; this.down = false; this.i = 0; }
  // a tap just before he lands still counts: he goes again as his feet touch the road
  jump() { if (this.down) return false; this.finger = true; if (this.y > 0) { this.want = this.t; return false; } this.vy = JUMP; this.hold = true; return true; }
  let() { this.hold = this.finger = false; }
  get metres() { return Math.floor(this.d / 50); }
  step() {
    if (this.down) return; this.t += STEP; this.d += speed(this.t) * STEP;
    if (this.y > 0 || this.vy > 0) { this.vy -= (this.hold && this.vy > 0 ? FLOAT : FALL) * STEP; this.y += this.vy * STEP; if (this.y <= 0) { this.y = this.vy = 0; if (this.want >= 0 && this.t - this.want < .15) { this.vy = JUMP; this.hold = this.finger; } this.want = -1; } }   // holding on jumps higher
    const list = this.things(this.d + W * 2); while (list[this.i] && list[this.i].x + list[this.i].w < this.d - 40) this.i++;
    const o = list[this.i]; if (o && o.x < this.d + SIZE[0] - 6 && o.x + o.w > this.d + 6 && this.y < o.h - 6) this.down = true;
  }
}
