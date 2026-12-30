// The rules of Meet me halfway. Two people start in their own cities. Both answer the same question in secret: the same
// answer is a big step for each, a different one a small step, so they always meet; how well they know each other decides how soon.
import { Pair, WHOM } from '../party/pair.js';
import { CITIES, between, km } from './cities.js';
import { PICK, WHO } from './questions.js';
export const GAP = 12, SAME = 2, OTHER = 1;
const DECK = [...WHO.map((q) => [q]), ...PICK];

export class Game extends Pair {
  fit(s) { return s.city !== undefined; }
  facts(on) { const r = this.r; return on ? { ...super.facts(on), gap: r.gap, km: r.km, same: r.same } : super.facts(on); }
  start() {
    if (!this.set) return false; const order = this.ready(); if (!order) return false; const [a, b] = WHOM.map((w) => CITIES[this.as(w).city]);
    this.round++; this.r = { order, gap: GAP, km: km(a, b), a, b, at: 0, same: 0, result: null }; this.ask(); return true;
  }
  ask() { const [text, ...own] = this.draw(DECK); this.put({ text, options: own.length ? own : [...WHOM.map((w) => this.as(w).name), 'Both of us'] }); }
  both() { const r = this.r; if (r.match) r.same++; r.gap = Math.max(0, r.gap - (r.match ? SAME : OTHER)); }
  next() { const r = this.r; if (r.gap) this.ask(); else this.end({ off: false, near: between(r.a, r.b) }); }
  play(id, m) { if (this.idle && m.t === 'city' && Number.isInteger(m.i) && CITIES[m.i]) { this.seat(id).city = m.i; this.tell(); } else super.play(id, m); }
}
