// What the games for two share: two places, who plays Kabir and who plays Avni, and a question both answer in secret.
// A game adds start(), both() for when the two answers are in, and next() for when someone presses on.
import { Table } from './table.js';
export const WHOM = ['kabir', 'avni'];

export class Pair extends Table {
  constructor(out, opt = {}) { super(out, { ...opt, min: 2 }); this.used = []; }
  fit() { return true; }   // has this player chosen all they must before a start
  get full() { return this.seats.filter((s) => s.here).length >= 2; }
  get set() { return this.seats.length === 2 && this.seats.every((s) => s.here && this.fit(s)); }
  as(who) { return this.seats.find((s) => s.who === who); }
  view() { return { ...super.view(), full: this.full, set: this.set }; }
  facts(on) { const r = this.r, trip = Object.fromEntries(this.seats.map((s) => [s.id, { who: s.who, city: s.city }])); return on ? { trip, at: r.at, lap: r.at + this.ph, q: r.q, picks: this.ph === 'ask' ? {} : r.picks, match: this.ph !== 'ask' && r.match, result: this.ph === 'result' ? r.result : null } : { trip }; }
  did(id) { return this.r.picks[id] !== undefined; }
  // someone back after a reload has a new key and takes the empty place
  sit(peer, key, name) {
    if (typeof key !== 'string' || key.length < 8 || key.length > 64) return null;
    if (!this.seats.some((s) => s.key === key) && !this.banned.has(key) && !this.shut && !this.of(peer)) { if (this.full) return null; const old = this.seats.length > 1 && this.seats.find((s) => !s.here); if (old) old.key = key; }
    const s = super.sit(peer, key, name); if (s && !s.who) { s.who = WHOM.find((w) => !this.as(w)); this.tell(); } return s;
  }
  draw(deck) { let left = deck.filter((d) => !this.used.includes(d[0])); if (!left.length) { this.used = []; left = deck; } const d = this.pick(left); this.used.push(d[0]); return d; }   // none twice until all have been asked
  put(q) { const r = this.r; r.q = q; r.at++; r.picks = {}; r.match = false; this.go('ask'); }
  choose(id, i) {
    const r = this.r; if (this.ph !== 'ask' || !r.order.includes(id) || !Number.isInteger(i) || i < 0 || i >= r.q.options.length) return; r.picks[id] = i;
    if (!r.order.every((x) => this.did(x))) return this.tell(); const [x, y] = r.order; r.match = r.picks[x] === r.picks[y]; this.both(); this.go('show');
  }
  end(result) { this.r.result = result; this.go('result'); }
  tick() { if (this.idle) return this.tidy(); if (this.r.order.some((id) => !this.near(id))) this.end({ off: true }); }
  play(id, m) {
    const s = this.seat(id);
    if (m.t === 'pick') this.choose(id, m.i); else if (m.t === 'on' && this.ph === 'show' && this.plays(id) && m.at === this.r.at) this.next();
    else if (this.idle && m.t === 'who' && WHOM.includes(m.who) && s.who !== m.who) { const o = this.as(m.who); if (o) o.who = s.who; s.who = m.who; this.tell(); }
  }
}
