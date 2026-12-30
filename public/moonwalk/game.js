// The rules of Moonwalk run. Everyone runs on their own screen along the same road; the host keeps who fell where.
import { Table } from '../party/table.js';
import { speed } from './run.js';
export const TIME = { ready: 4000, run: 180000 };
const SPARE = 3;   // seconds a slow line may lag

export class Game extends Table {
  constructor(out, opt = {}) { super(out, { ...opt, min: opt.solo ? 1 : 2 }); this.at = new Map(); this.told = 0; }
  facts(on) { const r = this.r; return { seed: on ? r.seed : 0, gone: this.ph === 'run' ? this.now() - r.t0 : 0, out: on ? [...r.out] : [], result: this.ph === 'result' ? r.result : null }; }
  did(id) { return this.r.out.has(id); }
  start() { const here = this.ready(); if (!here) return false; this.round++; this.at = new Map(); this.r = { order: here, seed: 1 + Math.floor(this.rnd() * 1e9), out: new Map(), t0: 0, result: null }; this.go('ready', TIME.ready); return true; }
  most() { let d = 0; const s = Math.max(0, (this.now() - this.r.t0) / 1000 + SPARE); for (let t = 0; t < s; t += .5) d += speed(t) * .5; return Math.ceil(d / 50) + 10; }   // nobody can be further than this
  where(id, y) { if (this.ph !== 'run' || !this.plays(id) || this.r.out.has(id) || !Number.isFinite(y) || y < 0 || y > 600) return; this.at.set(id, Math.round(y)); const now = this.now(); if (now - this.told < 70) return; this.told = now; this.out.all({ t: 'at', at: [...this.at] }, null, true); }
  fell(id, m) { if (this.ph !== 'run' || !this.plays(id) || this.r.out.has(id) || !Number.isInteger(m) || m < 0) return; this.r.out.set(id, Math.min(m, this.most())); this.at.delete(id); if (!this.over()) this.tell(); }
  moved() { if (this.ph === 'run') this.over(); }
  over() { const r = this.r; if (r.order.some((id) => !r.out.has(id) && this.near(id))) return false; this.end(); return true; }
  end() {
    const r = this.r, all = r.order.map((id) => ({ id, name: this.seat(id)?.name || 'Someone', m: r.out.get(id) ?? (this.here(id) ? this.most() : 0) })).sort((a, b) => b.m - a.m), won = all.filter((x) => x.m === all[0].m);
    if (r.order.length > 1) for (const x of won) { const s = this.seat(x.id); if (s) s.score++; } else { const s = this.seat(all[0].id); if (s) s.score = Math.max(s.score, all[0].m); } r.result = { all, won: won.map((x) => x.id) }; this.go('result');
  }
  tick() {
    if (this.idle) return this.tidy(); const r = this.r; if (this.ph === 'ready') { if (this.now() < this.until) return; r.t0 = this.now(); return this.go('run', TIME.run); }
    if (!this.over() && this.now() >= this.until) this.end();
  }
  play(id, m) { if (m.t === 'at') this.where(id, m.y); else if (m.t === 'fell') this.fell(id, m.m); }
}
