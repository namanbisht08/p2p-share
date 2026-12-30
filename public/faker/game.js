// The rules of Find the Faker.
// With only two there is nobody to vote with: one draws a line at a time, the other guesses, and fewer lines score more.
// lobby -> look (read your word) -> draw (one line each, a few times round) -> vote -> guess (a caught faker's last chance) -> result
import { SIZE, okInk } from '../party/ink.js';
import { Table } from '../party/table.js';
import { groups } from '../party/words.js';

export { SIZE }; export const MIN = 2, LINES = 5;
export const TIME = { look: 9000, draw: 25000, vote: 45000, guess: 20000, pick: 30000 };
const SHORT = 24, LONG = 3000;

export class Game extends Table {
  constructor(out, opt) { super(out, { ...opt, min: MIN }); this.used = new Set(); }
  hello(id) { this.secret(id); this.lines(id); }
  moved() { if (this.ph === 'vote') this.counted(); }
  did(id) { return this.r.votes.has(id); }
  up(at = this.r.at) { return this.r.duo ? this.r.artist : this.r.order[at % this.r.order.length]; }   // whose line it is
  facts(on) { const r = this.r; return { cat: on ? r.cat : '', turn: this.ph === 'draw' ? this.up() : '', duo: on && r.duo, artist: on && r.duo ? r.artist : '', lap: !on ? 0 : r.duo ? r.at + 1 : Math.floor(r.at / r.order.length) + 1, caught: this.ph === 'guess' ? r.faker : '', result: this.ph === 'result' ? r.result : null }; }
  secret(id) { const r = this.r, inn = this.plays(id); this.out.one(id, { t: 'secret', word: inn && id !== r.faker ? r.word : '', faker: inn && !r.duo && id === r.faker, options: this.ph === 'guess' && id === r.faker ? r.options : null }); }
  list() { return this.r ? this.r.lines.map(({ by, p }) => ({ by, p })) : []; }
  lines(id) { const m = { t: 'lines', list: this.list() }; if (id) this.out.one(id, m); else this.out.all(m); }

  // ---------- a round ----------
  start(pack) {
    const here = this.ready(); if (!here) return false;
    let all = groups(pack).flatMap(([cat, words]) => words.map((word) => ({ cat, word, words }))), fresh = all.filter((x) => !this.used.has(x.word)); if (!fresh.length) { this.used.clear(); fresh = all; }
    const { cat, word, words } = this.pick(fresh), order = this.mix(here), duo = here.length === 2; this.used.add(word); this.round++; if (duo) this.last = order.find((id) => id !== this.last) || order[0];   // they take turns drawing
    this.r = { cat, word, order, duo, artist: duo ? this.last : '', faker: duo ? order.find((id) => id !== this.last) : this.pick(order), laps: duo ? LINES : order.length < 5 ? 3 : 2, at: 0, lines: [], open: false, votes: new Map(), options: this.mix([word, ...this.mix(words.filter((w) => w !== word)).slice(0, 7)]), result: null };
    this.ph = 'look'; this.lines(); for (const s of this.seats) this.secret(s.id); this.go('look', TIME.look); return true;
  }
  turn(at) {
    const r = this.r; r.open = false; if (r.duo) { r.at = at; return this.go('draw', TIME.draw); } while (at < r.order.length * r.laps && !this.here(r.order[at % r.order.length])) at++;
    if (at >= r.order.length * r.laps) { r.at = r.order.length * r.laps - 1; return this.go('vote', TIME.vote); } r.at = at; this.go('draw', TIME.draw);
  }
  done() { const by = this.up(); if (this.r.duo) { this.r.open = false; this.go('guess', TIME.pick); this.secret(this.r.faker); } else this.turn(this.r.at + 1); this.lines(by); }   // the person who drew gets the line as everyone else has it
  more(id) { const r = this.r; if (this.ph === 'guess' && r.duo && id === r.faker && r.at + 1 < LINES) this.turn(r.at + 1); }
  my(id) { return this.ph === 'draw' && this.up() === id; }
  ink(id, p) {
    if (!this.my(id) || !okInk(p)) return; const r = this.r;
    if (!r.open) { r.lines.push({ by: id, p: [] }); r.open = true; } const l = r.lines.at(-1); if (l.p.length + p.length > LONG) return this.done();
    l.p.push(...p); this.out.all({ t: 'ink', by: id, n: r.lines.length, p }, id);
  }
  lift(id) {
    if (!this.my(id) || !this.r.open) return; const { p } = this.r.lines.at(-1); let d = 0; for (let i = 2; i < p.length; i += 2) d += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
    if (d < SHORT) { this.r.lines.pop(); this.r.open = false; return this.lines(); } this.done();   // a slip of the finger is not a turn
  }
  vote(id, who) { const r = this.r; if (this.ph !== 'vote' || id === who || !this.plays(id) || !this.plays(who)) return; r.votes.set(id, who); if (!this.counted()) this.tell(); }
  counted() { if (!this.r.order.every((id) => this.r.votes.has(id) || !this.here(id))) return false; this.count(); return true; }
  count() {
    const r = this.r, n = new Map(); for (const who of r.votes.values()) n.set(who, (n.get(who) || 0) + 1);
    const top = Math.max(0, ...n.values()), most = [...n].filter(([, v]) => v === top).map(([id]) => id);
    if (most.length !== 1 || most[0] !== r.faker) return this.end({ caught: false });   // a tie lets the faker go
    this.go('guess', TIME.guess); this.secret(r.faker);
  }
  guess(id, word) { const r = this.r; if (this.ph === 'guess' && id === r.faker && r.options.includes(word)) this.end({ caught: true, guess: word }); }
  end({ caught, guess = '', off = false }) {
    const r = this.r, won = !caught || guess === r.word;   // did the faker win, or the guesser when there are two
    if (off) ; else if (r.duo) { if (won) for (const id of r.order) { const s = this.seat(id); if (s) s.score += LINES - r.at; } }   // a score they share
    else for (const id of r.order) { const s = this.seat(id); if (!s) continue; if (id === r.faker) s.score += won ? 2 : 0; else s.score += won ? 0 : 1; }
    r.result = { word: r.word, faker: r.faker, name: this.seat(r.faker)?.name || 'The faker', caught, guess, won, off, duo: r.duo, lines: r.at + 1, votes: [...r.votes] }; this.go('result');
  }
  tick() {
    if (this.idle) return this.tidy(); const { ph, r } = this, near = r.order.filter((id) => this.near(id));
    if (!near.includes(r.faker) || near.length < (r.duo ? 2 : 3)) return this.end({ caught: false, off: true });   // cannot go on
    if (this.now() < this.until) return;
    if (ph === 'look') this.turn(0); else if (ph === 'draw') this.done(); else if (ph === 'vote') this.count(); else if (r.duo && r.at + 1 < LINES) this.more(r.faker); else this.end({ caught: true });
  }
  play(id, m) { if (m.t === 'ink') this.ink(id, m.p); else if (m.t === 'lift') this.lift(id); else if (m.t === 'vote') this.vote(id, m.who); else if (m.t === 'guess') this.guess(id, m.word); else if (m.t === 'more') this.more(id); }
}
