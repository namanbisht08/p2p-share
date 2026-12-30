// The shared paper: 800 by 800 for everyone, fitted to whatever room the screen has. One finger, one line.
import { View } from '../board/view.js';
import { SIZE } from './ink.js';
const EVERY = 40, INK = 7, r = (n) => Math.round(Math.max(0, Math.min(SIZE, n)) * 10) / 10;

export class Sheet extends View {
  // on: may() is it your turn, color(id, c), ink() your colour if there is a choice, send(points), lift()
  constructor(host, on) {
    super(host, () => this.items || []); this.on = on; this.items = []; this.paper = 'white'; this.act = null; this.wait = []; this.timer = 0; this.n = 0;
    host.addEventListener('pointerdown', (e) => { if (this.act || !on.may() || (e.pointerType === 'mouse' && e.button)) return; e.preventDefault(); host.setPointerCapture(e.pointerId); this.act = { id: e.pointerId, it: this.line(on.me(), [], on.ink?.()) }; this.items.push(this.act.it); this.dab(e); });
    host.addEventListener('pointermove', (e) => { if (this.act?.id !== e.pointerId) return; if (!on.may()) return this.stop(); const all = e.getCoalescedEvents?.(); for (const c of all?.length ? all : [e]) this.dab(c); });
    for (const n of ['pointerup', 'pointercancel']) host.addEventListener(n, (e) => { if (this.act?.id !== e.pointerId) return; this.stop(); on.lift(); });
  }
  fit() { super.fit(); this.s = Math.min(this.w, this.h) / SIZE || 1; this.x = (this.w - SIZE * this.s) / 2; this.y = (this.h - SIZE * this.s) / 2; this.redraw(); }
  line(by, p, c) { return { id: 'l' + this.n++, k: 'pen', z: 0, c: this.on.color(by, c), w: INK, p }; }
  dab(e) { const [x, y] = this.at(e).map(r), { p } = this.act.it, n = p.length; if (n && Math.hypot(x - p[n - 2], y - p[n - 1]) * this.s < 1.5) return; p.push(x, y); this.wait.push(x, y); if (!this.timer) this.timer = setTimeout(() => this.flush(), EVERY); this.redraw(this.act.it); }
  flush() { clearTimeout(this.timer); this.timer = 0; if (this.wait.length) this.on.send(this.wait); this.wait = []; }
  stop() { if (!this.act) return; this.act = null; this.flush(); this.redraw(); }
  // from the host: more of the line being drawn, or every line afresh
  more(m) { let it = this.items[m.n - 1]; if (!it) { it = this.line(m.by, [], m.c); this.items.push(it); } it.p.push(...m.p); this.redraw(it); }
  load(list) { this.act = null; clearTimeout(this.timer); this.timer = 0; this.wait = []; this.items = []; for (const l of list) this.items.push(this.line(l.by, l.p.slice(), l.c)); this.redraw(); }
}
