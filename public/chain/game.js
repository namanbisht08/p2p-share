// The rules of Drawing chain. Everyone writes a line, the next person draws it, the next says what they see, and so on.
// All chains move at once. At the end the host turns the pages for everyone.
import { INKS, okInk } from '../party/ink.js';
import { Table } from '../party/table.js';
import { IDEAS } from './ideas.js';
export const TIME = { write: 45000, draw: 80000, tell: 40000 }, GRACE = 1500, MOST = 6, LONG = 80;
const MAX_LINES = 200, MAX_POINTS = 20000;
const clean = (v) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, LONG) : '');
export const okLines = (v) => (Array.isArray(v) && v.length <= MAX_LINES && v.every((l) => l && okInk(l.p)) && v.reduce((a, l) => a + l.p.length, 0) <= MAX_POINTS ? v.map((l) => ({ p: l.p, c: INKS.includes(l.c) ? l.c : INKS[0] })) : null);

export class Game extends Table {
  constructor(out, opt) { super(out, { ...opt, min: 3 }); }
  hello(id) { this.secret(id); this.book(id); }
  moved() { this.enough(); }
  did(id) { return this.r.done.has(id); }
  facts(on) { const r = this.r; return { lap: on ? r.k + 1 : 0, laps: on ? r.steps : 0, chain: on ? r.c : 0, chains: on ? r.chains.length : 0, last: on && r.c === r.chains.length - 1 && r.s === r.steps, whole: on && r.s === r.steps, result: this.ph === 'result' ? { off: r.off } : null }; }
  get kind() { return this.r.k === 0 ? 'write' : this.r.k % 2 ? 'draw' : 'tell'; }
  mineAt(id) { const r = this.r, i = r.order.indexOf(id), n = r.order.length; return r.chains[(((i - r.k) % n) + n) % n]; }   // the chain in this person's hands
  get working() { return !this.idle && this.ph !== 'show'; }
  secret(id) { const r = this.r, on = !!r && this.working && r.order.includes(id), from = on && r.k ? this.mineAt(id).pages[r.k - 1] : null; this.out.one(id, { t: 'secret', k: on ? r.round + ':' + r.k : '', kind: on ? this.kind : '', did: on && r.done.has(id), from: from ? { text: from.text, lines: from.lines } : null, idea: on && !r.k ? r.ideas[r.order.indexOf(id)] : '', draft: (on && r.drafts.get(id)) || null }); }
  book(id) { const r = this.r, show = !!r && (this.ph === 'show' || this.ph === 'result') && !r.off, m = { t: 'book', c: show ? r.c : -1, pages: show ? r.chains[r.c].pages.slice(0, r.s) : [] }; if (id) this.out.one(id, m); else this.out.all(m); }

  start() {
    const here = this.ready(); if (!here) return false; const order = this.mix(here), ideas = this.mix(IDEAS); this.round++;
    this.r = { round: this.round, order, steps: Math.min(order.length, MOST), k: 0, chains: order.map(() => ({ pages: [] })), ideas, drafts: new Map(), done: new Set(), c: 0, s: 0, off: false }; this.step(0); return true;
  }
  step(k) { const r = this.r; r.k = k; r.drafts = new Map(); r.done = new Set(); const kind = this.kind; this.ph = kind; if (!k) this.book(); for (const s of this.seats) this.secret(s.id); this.go(kind, TIME[kind]); }
  draft(id, m) { if (!this.working || !this.plays(id)) return; if (this.ph === 'draw') { const v = okLines(m.lines); if (v) this.r.drafts.set(id, { lines: v }); } else this.r.drafts.set(id, { text: clean(m.text) }); }
  done(id, on) { const r = this.r; if (!this.working || !this.plays(id) || r.done.has(id) === on) return; if (on) r.done.add(id); else r.done.delete(id); if (!this.enough()) this.tell(); }
  enough() { const r = this.r; if (!r || !this.working) return false; const left = r.order.filter((id) => this.here(id)); if (left.length < 2 || !left.every((id) => r.done.has(id))) return false; this.collect(); return true; }
  collect() {
    const r = this.r; for (const id of r.order) { const d = r.drafts.get(id), by = this.seat(id)?.name || 'Someone who left', c = this.seat(id)?.c; this.mineAt(id).pages.push(this.ph === 'draw' ? { by, c, lines: d?.lines || [] } : { by, c, text: d?.text || (r.k ? 'No idea what this is' : r.ideas[r.order.indexOf(id)]) }); }
    if (r.k + 1 < r.steps) return this.step(r.k + 1); r.c = 0; r.s = 1; this.ph = 'show'; this.book(); this.go('show');
  }
  next(id) {   // only the host turns the pages
    const r = this.r; if (this.ph !== 'show' || this.seat(id)?.peer !== 'h') return; if (r.s < r.steps) r.s++; else if (r.c + 1 < r.chains.length) { r.c++; r.s = 1; } else return this.go('result'); this.book(); this.tell();
  }
  tick() {
    if (this.idle) return this.tidy(); const r = this.r; if (this.ph === 'show') return; if (r.order.filter((id) => this.near(id)).length < 2) { r.off = true; this.book(); return this.go('result'); }
    if (this.now() >= this.until + GRACE) this.collect();   // the last strokes may still be on their way
  }
  play(id, m) { if (m.t === 'draft') this.draft(id, m); else if (m.t === 'done') { this.draft(id, m); this.done(id, m.on === true); } else if (m.t === 'next') this.next(id); }
}
