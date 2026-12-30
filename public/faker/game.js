// The rules. Runs only in the host's tab: everyone else sends what they did, and is told what they may know.
// With only two there is nobody to vote with: one draws a line at a time, the other guesses, and fewer lines score more.
// lobby -> look (read your word) -> draw (one line each, a few times round) -> vote -> guess (a caught faker's last chance) -> result
import { okPts } from '../board/items.js';
import { groups } from './words.js';

export const SIZE = 800, MIN = 2, MAX = 10, LINES = 5;   // the paper is 800 by 800 on every screen
export const TIME = { look: 9000, draw: 25000, vote: 45000, guess: 20000, pick: 30000 };
export const CLIPS = ['big', 'got', 'fail', 'many', 'wait', 'slow', 'join', 'trombone'];   // what a player may set off
const COLORS = ['#d63b2f', '#2563c9', '#23774a', '#d97706', '#8a3fc4', '#0891a5', '#d1378f', '#7a5a00', '#17211c', '#7f8b84'];
const AWAY = 15000, FORGET = 60000, SHORT = 24, LONG = 3000, GAP = 2500;

export class Game {
  // out: all(m, except) and one(id, m), by player id
  constructor(out, { now = Date.now, rnd = Math.random } = {}) { Object.assign(this, { out, now, rnd, ph: 'lobby', until: 0, seats: [], round: 0, r: null, used: new Set(), n: 0 }); }
  pick(list) { return list[Math.floor(this.rnd() * list.length)]; }
  mix(list) { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  seat(id) { return this.seats.find((s) => s.id === id); }
  of(peer) { return this.seats.find((s) => s.peer === peer); }

  // ---------- who is here ----------
  // key: a secret each tab makes up, so someone whose line dropped gets their own place back
  sit(peer, key, name) {
    if (typeof key !== 'string' || key.length < 8 || key.length > 64) return null;
    let s = this.seats.find((x) => x.key === key);
    if (this.of(peer) && this.of(peer) !== s) return null;   // one place each
    if (!s) {
      if (this.seats.length >= MAX) { const old = this.seats.find((x) => !x.here && !this.plays(x.id)); if (!old) return null; this.seats.splice(this.seats.indexOf(old), 1); }
      s = { id: 'p' + this.n++, key, score: 0, mic: false, hush: false, heard: -1e9, c: COLORS.find((c) => !this.seats.some((x) => x.c === c)) }; this.seats.push(s);
    }
    Object.assign(s, { peer, here: true, gone: 0, name: name || s.name || 'Guest' });
    this.out.one(s.id, { t: 'you', id: s.id }); this.secret(s.id); this.lines(s.id); this.tell(); return s;
  }
  people(list) {   // the room's own list changed
    let same = true;
    for (const s of this.seats) { const p = list.find((x) => x.id === s.peer), here = !!p; if (here !== s.here) { s.here = here; s.gone = here ? 0 : this.now(); if (!here) s.mic = false; same = false; } if (p && p.name !== s.name) { s.name = p.name; same = false; } }
    if (!same) { if (this.ph === 'vote') this.counted(); this.tell(); }
  }
  up(at = this.r.at) { return this.r.duo ? this.r.artist : this.r.order[at % this.r.order.length]; }   // whose line it is
  plays(id) { return !!this.r && this.ph !== 'lobby' && this.ph !== 'result' && this.r.order.includes(id); }

  // ---------- what others get to know ----------
  view() {
    const r = this.r, on = !!r && this.ph !== 'lobby';
    return {
      t: 'game', ph: this.ph, round: this.round, left: this.until ? Math.max(0, this.until - this.now()) : 0, cat: on ? r.cat : '', turn: this.ph === 'draw' ? this.up() : '', duo: on && r.duo, artist: on && r.duo ? r.artist : '', lap: !on ? 0 : r.duo ? r.at + 1 : Math.floor(r.at / r.order.length) + 1, laps: on ? r.laps : 0,
      players: this.seats.map((s) => ({ id: s.id, name: s.name, c: s.c, score: s.score, here: s.here, mic: s.mic, hush: s.hush, in: on && r.order.includes(s.id), voted: on && r.votes.has(s.id), host: s.peer === 'h' })),
      caught: this.ph === 'guess' ? r.faker : '', result: this.ph === 'result' ? r.result : null,
    };
  }
  tell() { this.out.all(this.view()); }
  secret(id) { const r = this.r, inn = this.plays(id); this.out.one(id, { t: 'secret', word: inn && id !== r.faker ? r.word : '', faker: inn && !r.duo && id === r.faker, options: this.ph === 'guess' && id === r.faker ? r.options : null }); }
  list() { return this.r ? this.r.lines.map(({ by, p }) => ({ by, p })) : []; }
  lines(id) { const m = { t: 'lines', list: this.list() }; if (id) this.out.one(id, m); else this.out.all(m); }

  // ---------- a round ----------
  go(ph) { const ms = ph === 'guess' && this.r.duo ? TIME.pick : TIME[ph]; this.ph = ph; this.until = ms ? this.now() + ms : 0; this.tell(); }
  start(pack) {
    if (this.ph !== 'lobby' && this.ph !== 'result') return false;
    const now = this.now(); this.seats = this.seats.filter((s) => s.here || now - s.gone < AWAY); const here = this.seats.filter((s) => s.here).map((s) => s.id); if (here.length < MIN) return false;
    let all = groups(pack).flatMap(([cat, words]) => words.map((word) => ({ cat, word, words }))), fresh = all.filter((x) => !this.used.has(x.word)); if (!fresh.length) { this.used.clear(); fresh = all; }
    const { cat, word, words } = this.pick(fresh), order = this.mix(here), duo = here.length === 2; this.used.add(word); this.round++; if (duo) this.last = order.find((id) => id !== this.last) || order[0];   // they take turns drawing
    this.r = { cat, word, order, duo, artist: duo ? this.last : '', faker: duo ? order.find((id) => id !== this.last) : this.pick(order), laps: duo ? LINES : order.length < 5 ? 3 : 2, at: 0, lines: [], open: false, votes: new Map(), options: this.mix([word, ...this.mix(words.filter((w) => w !== word)).slice(0, 7)]), result: null };
    this.ph = 'look'; this.lines(); for (const s of this.seats) this.secret(s.id); this.go('look'); return true;
  }
  turn(at) {
    const r = this.r; r.open = false; if (r.duo) { r.at = at; return this.go('draw'); } while (at < r.order.length * r.laps && !this.seat(r.order[at % r.order.length])?.here) at++;
    if (at >= r.order.length * r.laps) { r.at = r.order.length * r.laps - 1; return this.go('vote'); } r.at = at; this.go('draw');
  }
  done() { const by = this.up(); if (this.r.duo) { this.r.open = false; this.go('guess'); this.secret(this.r.faker); } else this.turn(this.r.at + 1); this.lines(by); }   // the person who drew gets the line as everyone else has it
  more(id) { const r = this.r; if (this.ph === 'guess' && r.duo && id === r.faker && r.at + 1 < LINES) this.turn(r.at + 1); }
  my(id) { return this.ph === 'draw' && this.up() === id; }
  ink(id, p) {
    if (!this.my(id) || !okPts(p, 2) || p.some((n) => n < 0 || n > SIZE)) return; const r = this.r;
    if (!r.open) { r.lines.push({ by: id, p: [] }); r.open = true; } const l = r.lines.at(-1); if (l.p.length + p.length > LONG) return this.done();
    l.p.push(...p); this.out.all({ t: 'ink', by: id, n: r.lines.length, p }, id);
  }
  lift(id) {
    if (!this.my(id) || !this.r.open) return; const { p } = this.r.lines.at(-1); let d = 0; for (let i = 2; i < p.length; i += 2) d += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
    if (d < SHORT) { this.r.lines.pop(); this.r.open = false; return this.lines(); } this.done();   // a slip of the finger is not a turn
  }
  vote(id, who) { const r = this.r; if (this.ph !== 'vote' || id === who || !this.plays(id) || !this.plays(who)) return; r.votes.set(id, who); if (!this.counted()) this.tell(); }
  counted() { if (!this.r.order.every((id) => this.r.votes.has(id) || !this.seat(id)?.here)) return false; this.count(); return true; }
  count() {
    const r = this.r, n = new Map(); for (const who of r.votes.values()) n.set(who, (n.get(who) || 0) + 1);
    const top = Math.max(0, ...n.values()), most = [...n].filter(([, v]) => v === top).map(([id]) => id);
    if (most.length !== 1 || most[0] !== r.faker) return this.end({ caught: false });   // a tie lets the faker go
    this.go('guess'); this.secret(r.faker);
  }
  guess(id, word) { const r = this.r; if (this.ph === 'guess' && id === r.faker && r.options.includes(word)) this.end({ caught: true, guess: word }); }
  end({ caught, guess = '', off = false }) {
    const r = this.r, won = !caught || guess === r.word;   // did the faker win, or the guesser when there are two
    if (off) ; else if (r.duo) { if (won) for (const id of r.order) { const s = this.seat(id); if (s) s.score += LINES - r.at; } }   // a score they share
    else for (const id of r.order) { const s = this.seat(id); if (!s) continue; if (id === r.faker) s.score += won ? 2 : 0; else s.score += won ? 0 : 1; }
    r.result = { word: r.word, faker: r.faker, name: this.seat(r.faker)?.name || 'The faker', caught, guess, won, off, duo: r.duo, lines: r.at + 1, votes: [...r.votes] }; this.go('result');
  }
  tick() {
    const now = this.now(), { ph, r } = this;
    if (ph === 'lobby' || ph === 'result') { const n = this.seats.length; this.seats = this.seats.filter((s) => s.here || now - s.gone < FORGET); if (this.seats.length !== n) this.tell(); return; }
    const here = r.order.filter((id) => { const s = this.seat(id); return s && (s.here || now - s.gone < AWAY); });
    if (!here.includes(r.faker) || here.length < (r.duo ? 2 : 3)) return this.end({ caught: false, off: true });   // cannot go on
    if (now < this.until) return;
    if (ph === 'look') this.turn(0); else if (ph === 'draw') this.done(); else if (ph === 'vote') this.count(); else if (r.duo && r.at + 1 < LINES) this.more(r.faker); else this.end({ caught: true });
  }

  // ---------- voice and sounds ----------
  mic(id, on) { const s = this.seat(id); if (s && s.mic !== on) { s.mic = on; this.tell(); } }
  hush(id, on) { const s = this.seat(id); if (s && s.peer !== 'h' && s.hush !== on) { s.hush = on; this.tell(); } }
  clip(id, k) { const s = this.seat(id), now = this.now(); if (!s || s.hush || !CLIPS.includes(k) || now - s.heard < GAP) return; s.heard = now; this.out.all({ t: 'clip', k, by: id }); }

  // everything a guest may send
  hear(peer, m) {
    if (m.t === 'sit') return this.sit(peer, m.key, typeof m.name === 'string' ? m.name : ''); const id = this.of(peer)?.id; if (!id) return;
    if (m.t === 'ink') this.ink(id, m.p); else if (m.t === 'lift') this.lift(id); else if (m.t === 'vote') this.vote(id, m.who); else if (m.t === 'guess') this.guess(id, m.word); else if (m.t === 'more') this.more(id); else if (m.t === 'mic') this.mic(id, m.on === true); else if (m.t === 'clip') this.clip(id, m.k);
  }
}
