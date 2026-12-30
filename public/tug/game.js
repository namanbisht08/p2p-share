// The rules of Tug of war. Every tap pulls. A side's pull is shared by the people on it, so 3 against 2 is fair.
import { Table } from '../party/table.js';
export const TIME = { ready: 5000, pull: 30000 }, WIN = 100, RATE = 14, PULL = 4, EVEN = 3, SIDES = ['Team Chai', 'Team Coffee'];
const TELL = 90;

export class Game extends Table {
  constructor(out, opt) { super(out, opt); this.told = 0; }
  facts(on) { const r = this.r; return { sides: on ? r.sides : [[], []], pos: on ? r.pos : 0, result: this.ph === 'result' ? r.result : null }; }
  start() {
    const here = this.ready(); if (!here) return false; const m = this.mix(here), half = Math.ceil(m.length / 2); this.round++;
    this.r = { order: here, sides: this.round % 2 ? [m.slice(0, half), m.slice(half)] : [m.slice(half), m.slice(0, half)], pos: 0, taps: new Map(), left: new Map(), result: null }; this.go('ready', TIME.ready); return true;
  }
  tap(id, n) {
    const r = this.r; if (this.ph !== 'pull' || !this.plays(id) || !Number.isInteger(n) || n < 1) return; const now = this.now(), b = r.left.get(id) || { n: RATE / 2, at: now };
    b.n = Math.min(RATE / 2, b.n + ((now - b.at) / 1000) * RATE); b.at = now; n = Math.min(n, Math.floor(b.n)); b.n -= n; r.left.set(id, b); if (!n) return;   // no faster than fingers can go
    const side = r.sides[1].includes(id) ? 1 : 0; r.taps.set(id, (r.taps.get(id) || 0) + n); r.pos += ((side ? 1 : -1) * n * PULL) / Math.max(1, r.sides[side].filter((x) => this.here(x)).length);
    if (Math.abs(r.pos) >= WIN) return this.end(); if (now - this.told >= TELL) this.rope();
  }
  rope() { this.told = this.now(); this.out.all({ t: 'rope', pos: Math.round(this.r.pos * 10) / 10 }, null, true); }
  end(off = -1) {
    const r = this.r, won = off >= 0 ? off : Math.abs(r.pos) < EVEN ? -1 : r.pos > 0 ? 1 : 0, top = [...r.taps].sort((a, b) => b[1] - a[1])[0];
    if (won >= 0) for (const id of r.sides[won]) { const s = this.seat(id); if (s) s.score++; } r.result = { won, off: off >= 0, best: top ? { name: this.seat(top[0])?.name || 'Someone', n: top[1] } : null }; this.go('result');
  }
  tick() {
    if (this.idle) return this.tidy(); const r = this.r, there = r.sides.map((s) => s.some((id) => this.near(id))); if (!there[0] || !there[1]) return this.end(there[0] ? 0 : 1);
    if (this.now() >= this.until) return this.ph === 'ready' ? this.go('pull', TIME.pull) : this.end(); if (this.ph === 'pull') this.rope();
  }
  play(id, m) { if (m.t === 'tap') this.tap(id, m.n); }
}
