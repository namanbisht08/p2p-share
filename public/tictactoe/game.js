// The rules of Tic tac toe. Two play, the winner stays on, and whoever has waited longest comes in next.
// On your own you play cartoon Naman, who sees a win or a block most of the time.
import { Table } from '../party/table.js';
export const TIME = 20000, BOT = 'naman', THINK = 900, LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]], SHARP = .8;
export const wins = (b) => LINES.find(([x, y, z]) => b[x] && b[x] === b[y] && b[x] === b[z]) || null;

export class Game extends Table {
  constructor(out, opt = {}) { super(out, { ...opt, min: opt.solo ? 1 : 2 }); this.solo = !!opt.solo; this.line = []; }
  facts(on) { const r = this.r; return { cells: on ? r.cells : [], turn: this.ph === 'play' ? r.order[r.at] : '', lap: on ? r.cells.filter(Boolean).length : 0, pair: on ? r.order : [], result: this.ph === 'result' ? r.result : null }; }
  start() {
    const here = this.ready(); if (!here) return false; let two;
    if (this.solo) two = this.last?.[0] === here[0] ? [BOT, here[0]] : [here[0], BOT];
    else { this.line = this.line.filter((id) => here.includes(id)); for (const id of here) if (!this.line.includes(id)) this.line.push(id); two = this.line.slice(0, 2); if (this.last?.[0] === two[0]) two.reverse(); }
    this.last = two; this.round++; this.r = { order: two, at: 0, cells: Array(9).fill(''), result: null }; this.turn(0); return true;
  }
  turn(at) { this.r.at = at; this.go('play', TIME); if (this.r.order[at] === BOT) this.think = this.now() + THINK; }
  put(id, i) {
    const r = this.r; if (this.ph !== 'play' || r.order[r.at] !== id || !Number.isInteger(i) || i < 0 || i > 8 || r.cells[i]) return; r.cells[i] = r.at ? 'O' : 'X';
    const row = wins(r.cells); if (row) return this.end(id, row); if (r.cells.every(Boolean)) return this.end(''); this.turn(1 - r.at);
  }
  end(won, row = null, off = false) {
    const r = this.r, lost = won ? r.order.find((id) => id !== won) : r.order[0]; const s = this.seat(won); if (s) s.score++;
    if (!this.solo) this.line = [...this.line.filter((id) => id !== lost), lost];   // the loser, or after a draw the one who began, goes to the back
    r.result = { won, row, off, name: won === BOT ? 'Naman' : s?.name || '' }; this.go('result');
  }
  best() {   // Naman's move
    const { cells: c, at } = this.r, me = at ? 'O' : 'X', you = at ? 'X' : 'O', free = c.map((x, i) => (x ? -1 : i)).filter((i) => i >= 0), sees = (m) => free.find((i) => wins(c.with(i, m)));
    if (this.rnd() < SHARP) { const i = sees(me) ?? sees(you) ?? (c[4] ? undefined : 4); if (i !== undefined) return i; } return this.pick(free);
  }
  tick() {
    if (this.idle) return this.tidy(); const r = this.r, gone = r.order.find((id) => id !== BOT && !this.near(id)); if (gone) return this.end(r.order.find((id) => id !== gone), null, true);
    const up = r.order[r.at]; if (up === BOT ? this.now() >= this.think : this.now() >= this.until) this.put(up, up === BOT ? this.best() : this.pick(r.cells.map((x, i) => (x ? -1 : i)).filter((i) => i >= 0)));   // out of time: any free square
  }
  play(id, m) { if (m.t === 'put') this.put(id, m.i); }
}
