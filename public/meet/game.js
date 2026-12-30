// The rules of Meet me halfway. Two people start in their own cities. Both answer the same question in secret: the same
// answer is a big step for each, a different one a small step, so they always meet; how well they know each other decides how soon.
import { Table } from '../party/table.js';
import { CITIES, between, km } from './cities.js';
import { PICK, WHO } from './questions.js';
export const GAP = 12, SAME = 2, OTHER = 1, WHOM = ['kabir', 'avni'];
const DECK = [...WHO.map((q) => [q]), ...PICK];

export class Game extends Table {
  constructor(out, opt = {}) { super(out, { ...opt, min: 2 }); this.used = []; }
  get full() { return this.seats.filter((s) => s.here).length >= 2; }
  get set() { return this.seats.length === 2 && this.seats.every((s) => s.here && s.city !== undefined); }
  as(who) { return this.seats.find((s) => s.who === who); }
  view() { return { ...super.view(), full: this.full, set: this.set }; }
  facts(on) {
    const r = this.r, trip = Object.fromEntries(this.seats.map((s) => [s.id, { who: s.who, city: s.city }])); if (!on) return { trip };
    const open = this.ph !== 'ask'; return { trip, gap: r.gap, km: r.km, at: r.at, same: r.same, lap: r.at + this.ph, q: r.q, picks: open ? r.picks : {}, match: open && r.match, result: this.ph === 'result' ? r.result : null };
  }
  did(id) { return this.r.picks[id] !== undefined; }
  // two places. Someone back after a reload has a new key and takes the empty one
  sit(peer, key, name) {
    if (typeof key !== 'string' || key.length < 8 || key.length > 64) return null;
    if (!this.seats.some((s) => s.key === key) && !this.banned.has(key) && !this.shut && !this.of(peer)) { if (this.full) return null; const old = this.seats.length > 1 && this.seats.find((s) => !s.here); if (old) old.key = key; }
    const s = super.sit(peer, key, name); if (s && !s.who) { s.who = WHOM.find((w) => !this.as(w)); this.tell(); } return s;
  }
  start() {
    if (!this.set) return false; const order = this.ready(); if (!order) return false; const [a, b] = WHOM.map((w) => CITIES[this.as(w).city]);
    this.round++; this.r = { order, gap: GAP, km: km(a, b), a, b, at: 0, same: 0, picks: {}, q: null, match: false, result: null }; this.ask(); return true;
  }
  ask() {
    const r = this.r; let left = DECK.filter((d) => !this.used.includes(d[0])); if (!left.length) { this.used = []; left = DECK; }
    const [text, ...own] = this.pick(left); this.used.push(text); r.q = { text, own: own.length > 0, options: own.length ? own : [...WHOM.map((w) => this.as(w).name), 'Both of us'] }; r.at++; r.picks = {}; r.match = false; this.go('ask');
  }
  choose(id, i) {
    const r = this.r; if (this.ph !== 'ask' || !r.order.includes(id) || !Number.isInteger(i) || i < 0 || i >= r.q.options.length) return; r.picks[id] = i;
    if (!r.order.every((x) => this.did(x))) return this.tell(); const [x, y] = r.order; r.match = r.picks[x] === r.picks[y]; if (r.match) r.same++; r.gap = Math.max(0, r.gap - (r.match ? SAME : OTHER)); this.go('show');
  }
  on() { if (this.ph !== 'show') return; if (this.r.gap) return this.ask(); this.end(); }
  end(off = false) { const r = this.r; r.result = { off, near: off ? '' : between(r.a, r.b) }; this.go('result'); }
  tick() { if (this.idle) return this.tidy(); if (this.r.order.some((id) => !this.near(id))) this.end(true); }
  play(id, m) {
    const s = this.seat(id);
    if (m.t === 'pick') this.choose(id, m.i); else if (m.t === 'on' && this.plays(id) && m.at === this.r.at) this.on();
    else if (this.idle && m.t === 'city' && Number.isInteger(m.i) && CITIES[m.i]) { s.city = m.i; this.tell(); }
    else if (this.idle && m.t === 'who' && WHOM.includes(m.who) && s.who !== m.who) { const o = this.as(m.who); if (o) o.who = s.who; s.who = m.who; this.tell(); }
  }
}
