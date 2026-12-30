// The rules of How well do you know me. The two take turns being asked about: that one answers with the truth, the other
// guesses in secret at the same time. A right guess is a point for the one who guessed.
import { Pair } from '../party/pair.js';
import { DECK } from './questions.js';
export const EACH = 5;

export class Game extends Pair {
  facts(on) { const r = this.r; return on ? { ...super.facts(on), marks: r.marks } : super.facts(on); }
  start() {
    if (!this.set) return false; const order = this.ready(); if (!order) return false; if (++this.round % 2 === 0) order.reverse();   // the other one goes first next time
    this.r = { order, at: 0, marks: Object.fromEntries(order.map((id) => [id, []])), result: null }; this.ask(); return true;
  }
  ask() { const about = this.r.order[this.r.at % 2], [text, ...options] = this.draw(DECK); this.put({ about, text, options }); }
  both() { const r = this.r; r.marks[r.order.find((id) => id !== r.q.about)].push(r.match); }
  next() { if (this.r.at < 2 * EACH) this.ask(); else this.end({ off: false }); }
}
