// The rules of Draw and guess. One picks a word and draws, the rest type guesses. Being quick scores more.
// lobby -> pick -> draw -> reveal, for each person in turn -> result
import { INKS, okInk } from '../party/ink.js';
import { Table } from '../party/table.js';
import { groups } from '../party/words.js';
export const TIME = { pick: 12000, draw: 75000, reveal: 6000 }, POINTS = [10, 8, 6, 5, 4, 3], ARTIST = 3;
const MAX_LINES = 400, MAX_POINTS = 60000, GAP = 250;
const plain = (s) => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '');
// one letter wrong, missing or extra
export function close(a, b) { if (Math.abs(a.length - b.length) > 1 || a === b) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; const [x, y] = [a.slice(i), b.slice(i)]; return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y; }

export class Game extends Table {
  constructor(out, opt) { super(out, opt); this.used = new Set(); }
  hello(id) { this.secret(id); this.lines(id); }
  moved() { this.enough(); }
  did(id) { return this.r.got.has(id); }
  get artist() { return this.r.order[this.r.at % this.r.order.length]; }
  hint() { const { word } = this.r, half = this.until - this.now() < TIME.draw / 2; return [...word].map((c, i) => (c === ' ' ? ' ' : half && i === 0 ? c : '_')).join(''); }
  facts(on) { const r = this.r; return { turn: on && !this.idle ? this.artist : '', lap: on ? r.at + 1 : 0, laps: on ? r.order.length * r.laps : 0, cat: on && this.ph !== 'pick' ? r.cat : '', hint: this.ph === 'draw' ? this.hint() : '', word: this.ph === 'reveal' || this.ph === 'result' ? r.word : '', got: on ? [...r.got] : [], result: this.ph === 'result' ? r.result : null }; }
  secret(id) { const r = this.r, mine = !!r && !this.idle && id === this.artist; this.out.one(id, { t: 'secret', word: mine && this.ph === 'draw' ? r.word : '', options: mine && this.ph === 'pick' ? r.options.map((o) => o.word) : null }); }
  list() { return this.r ? this.r.lines : []; }
  lines(id) { const m = { t: 'lines', list: this.list() }; if (id) this.out.one(id, m); else this.out.all(m); }

  start(pack) {
    const here = this.ready(); if (!here) return false; this.pack = pack; this.round++; for (const s of this.seats) s.score = 0;
    this.r = { order: this.mix(here), at: 0, laps: here.length < 5 ? 2 : 1, lines: [], got: new Map(), word: '', cat: '', result: null }; this.turn(0); return true;
  }
  turn(at) {
    const r = this.r, all = r.order.length * r.laps; while (at < all && !this.here(r.order[at % r.order.length])) at++; if (at >= all) return this.end(); r.at = at; r.lines = []; r.gone = null; r.open = false; r.got = new Map(); r.said = new Map(); r.word = r.cat = '';
    let words = groups(this.pack).flatMap(([cat, w]) => w.map((word) => ({ cat, word }))), fresh = words.filter((x) => !this.used.has(x.word)); if (fresh.length < 3) { this.used.clear(); fresh = words; } r.options = this.mix(fresh).slice(0, 3);
    this.ph = 'pick'; this.lines(); this.go('pick', TIME.pick); for (const s of this.seats) this.secret(s.id);
  }
  choose(id, word) { const r = this.r; if (this.ph !== 'pick' || id !== this.artist) return; const o = r.options.find((x) => x.word === word); if (!o) return; Object.assign(r, o); this.used.add(o.word); r.half = false; this.go('draw', TIME.draw); for (const s of this.seats) this.secret(s.id); }
  may(id) { return this.ph === 'draw' && id === this.artist; }
  ink(id, p, c) {
    const r = this.r; if (!this.may(id) || !okInk(p)) return; const total = r.lines.reduce((a, l) => a + l.p.length, 0); if (total + p.length > MAX_POINTS) return;
    if (!r.open) { if (r.lines.length >= MAX_LINES) return; r.lines.push({ by: id, c: INKS.includes(c) ? c : INKS[0], p: [] }); r.open = true; } const l = r.lines.at(-1); l.p.push(...p); this.out.all({ t: 'ink', by: id, c: l.c, n: r.lines.length, p }, id);
  }
  undo(id, all, back) { if (!this.may(id)) return; const r = this.r; r.open = false; if (back) { if (r.lines.length || !r.gone) return; r.lines = r.gone; r.gone = null; } else if (all) { if (r.lines.length) r.gone = r.lines; r.lines = []; } else r.lines.pop(); this.lines(); }
  say(id, text) {
    const r = this.r, s = this.seat(id); if (this.ph !== 'draw' || id === this.artist || !r.order.includes(id) || r.got.has(id) || typeof text !== 'string') return; const now = this.now(); if (now - (r.said.get(id) ?? -1e9) < GAP) return; r.said.set(id, now);
    text = text.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').trim().slice(0, 40); const a = plain(text), w = plain(r.word); if (!a) return;
    if (a.includes(w)) { const n = POINTS[Math.min(r.got.size, POINTS.length - 1)]; r.got.set(id, n); s.score += n; const art = this.seat(this.artist); if (art) art.score += ARTIST; this.out.all({ t: 'said', by: id, right: true }); this.tell(); return this.enough(); }
    if (close(a, w)) this.out.one(id, { t: 'near', text }); else this.out.all({ t: 'said', by: id, text });   // "almost" is for the one who typed it, or it would give the word away
  }
  enough() { const r = this.r; if (this.ph !== 'draw') return; const left = r.order.filter((id) => id !== this.artist && this.here(id)); if (left.length && left.every((id) => r.got.has(id))) this.reveal(); }
  reveal() { this.r.open = false; this.go('reveal', TIME.reveal); for (const s of this.seats) this.secret(s.id); }
  end(off = false) { const top = Math.max(...this.seats.map((s) => s.score)); this.r.result = { off, top, names: top > 0 ? this.seats.filter((s) => s.score === top).map((s) => s.name) : [] }; this.go('result'); for (const s of this.seats) this.secret(s.id); }
  tick() {
    if (this.idle) return this.tidy(); const { ph, r } = this; if (r.order.filter((id) => this.near(id)).length < 2) return this.end(true);
    if (ph !== 'reveal' && !this.near(this.artist)) return this.turn(r.at + 1);
    if (ph === 'draw' && !r.half && this.until - this.now() < TIME.draw / 2) { r.half = true; this.tell(); } if (this.now() < this.until) return;
    if (ph === 'pick') this.choose(this.artist, r.options[0].word); else if (ph === 'draw') this.reveal(); else this.turn(r.at + 1);
  }
  play(id, m) { if (m.t === 'ink') this.ink(id, m.p, m.c); else if (m.t === 'lift') { if (this.may(id)) this.r.open = false; } else if (m.t === 'undo') this.undo(id, m.all === true, m.back === true); else if (m.t === 'say') this.say(id, m.text); else if (m.t === 'choose') this.choose(id, m.word); }
}
