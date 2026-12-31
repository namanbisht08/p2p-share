// The rules of Finish my drawing. Both start a drawing of a secret word at the same time, swap papers, and finish what
// the other one began without knowing what it was meant to be. Nobody sees the other paper before its time.
// lobby -> first -> second -> show, show -> (again, ROUNDS times) -> result
import { INKS, okInk } from '../party/ink.js';
import { Pair } from '../party/pair.js';
import { groups } from '../party/words.js';
export const ROUNDS = 3, ALL = ROUNDS * 2, TIME = { first: 30000, second: 75000 }, NAME = 24;
const DECK = groups('mix').flatMap(([, words]) => words.map((w) => [w])), MAX_LINES = 200, MAX_POINTS = 16000;

export class Game extends Pair {
  hello(id) { if (!this.r) return; this.r.all.forEach((_, i) => this.reveal(i, id)); if (this.drawing) this.lines(id); }
  get drawing() { return this.ph === 'first' || this.ph === 'second'; }
  facts(on) { const r = this.r; return on ? { ...super.facts(false), at: r.at, lap: r.at, lapNo: r.n, i: r.all.length - 1, result: this.ph === 'result' ? r.result : null } : super.facts(false); }
  did(id) { return this.drawing && this.r.done.has(id); }
  // the paper this player has in front of them: their own first, then the other one's
  mine(id) { return this.r.papers.find((p) => (this.ph === 'first' ? p.by : p.to) === id); }
  lines(id) { const p = this.mine(id); if (!p) return; this.out.one(id, { t: 'secret', word: this.ph === 'first' ? p.word : '' }); this.out.one(id, { t: 'lines', list: p.lines, from: p.from }); }
  reveal(i, id) { const { by, to, word, name, lines, from } = this.r.all[i], m = { t: 'paper', i, by, to, word, name, list: lines, from }; if (id) this.out.one(id, m); else this.out.all(m); }

  start() { if (!this.set) return false; const order = this.ready(); if (!order) return false; this.round++; this.r = { order, at: 0, n: 0, all: [], papers: [], done: new Set(), result: null }; this.begin(); return true; }
  begin() { const r = this.r, [a, b] = r.order; r.n++; r.papers = [[a, b], [b, a]].map(([by, to]) => ({ by, to, word: this.draw(DECK)[0], name: '', lines: [], from: 0, gone: null, open: false })); this.step('first'); }
  step(ph) { const r = this.r; r.at++; r.done = new Set(); this.ph = ph; if (this.drawing) for (const id of r.order) this.lines(id); this.go(ph, TIME[ph]); }
  swap() { for (const p of this.r.papers) Object.assign(p, { from: p.lines.length, open: false, gone: null }); this.step('second'); }
  show() { const r = this.r; r.all.push(r.papers.shift()); this.reveal(r.all.length - 1); this.step('show'); }
  next() { if (this.r.papers.length) this.show(); else if (this.r.n < ROUNDS) this.begin(); else this.end({ off: false }); }
  on() { if (this.ph === 'first') this.swap(); else this.show(); }
  tick() { super.tick(); if (!this.idle && this.until && this.now() >= this.until) this.on(); }

  ink(p, pts, c) {
    if (!okInk(pts) || p.lines.reduce((a, l) => a + l.p.length, 0) + pts.length > MAX_POINTS * (this.ph === 'first' ? 0.4 : 1)) return;
    if (!p.open) { if (p.lines.length >= MAX_LINES) return; p.lines.push({ c: this.ph === 'second' && INKS.includes(c) ? c : INKS[0], p: [] }); p.open = true; } p.lines.at(-1).p.push(...pts);
  }
  undo(id, p, all, back) {
    p.open = false; const own = p.lines.length > p.from;
    if (back) { if (own || !p.gone) return; p.lines.push(...p.gone); p.gone = null; } else if (all) { if (own) p.gone = p.lines.splice(p.from); } else if (own) p.lines.pop(); this.lines(id);
  }
  play(id, m) {
    if (!this.r || !this.drawing) return super.play(id, m);
    const p = this.mine(id); if (!p || m.at !== this.r.at || this.did(id)) return;   // at: a line sent just before the swap must not land on the other paper
    // "title", because "name" is how a room hears that a person changed theirs
    if (m.t === 'ink') this.ink(p, m.p, m.c); else if (m.t === 'lift') p.open = false; else if (m.t === 'undo') this.undo(id, p, m.all === true, m.back === true);
    else if (m.t === 'title' && this.ph === 'second' && typeof m.text === 'string') p.name = m.text.replace(/\p{C}/gu, '').trim().slice(0, NAME);
    else if (m.t === 'done') { this.r.done.add(id); if (this.r.order.every((x) => this.did(x))) this.on(); else this.tell(); }
  }
}
