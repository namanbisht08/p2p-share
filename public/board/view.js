// The board on screen: where you are looking, and when to redraw. Finished items sit on one canvas and are only
// repainted when they change; strokes being drawn, cursors and the selection live on a second one above it.
import { touches } from './geometry.js';
import { PAPER, boxOf, inkOn, paint } from './paint.js';

const MIN = .1, MAX = 8, SETTLE = 400;
export class View {
  constructor(host, sorted) {
    this.host = host; this.sorted = sorted; [this.base, this.top] = host.querySelectorAll('canvas'); this.b = this.base.getContext('2d'); this.t = this.top.getContext('2d');
    this.x = this.y = 0; this.s = 1; this.paper = 'dots'; this.open = new Map(); this.all = true; this.overlay = () => false; this.moved = () => {};
    new ResizeObserver(() => this.fit()).observe(host); this.fit();
  }
  fit() { const r = this.host.getBoundingClientRect(); this.d = Math.min(3, devicePixelRatio || 1); this.w = r.width; this.h = r.height; for (const c of [this.base, this.top]) { c.width = Math.round(r.width * this.d); c.height = Math.round(r.height * this.d); } this.redraw(); }
  // with an item: a stroke being drawn, which only needs the upper canvas
  redraw(it) { if (it) this.open.set(it.id, performance.now()); else this.all = true; if (!this.raf) this.raf = requestAnimationFrame(() => this.frame()); }
  redraw1() { if (!this.raf) this.raf = requestAnimationFrame(() => this.frame()); }   // only the upper canvas
  at(e) { const r = this.host.getBoundingClientRect(); return [(e.clientX - r.left - this.x) / this.s, (e.clientY - r.top - this.y) / this.s]; }
  zoom(f, cx = this.w / 2, cy = this.h / 2) { const s = Math.max(MIN, Math.min(MAX, this.s * f)); f = s / this.s; this.x = cx - (cx - this.x) * f; this.y = cy - (cy - this.y) * f; this.s = s; this.shift(0, 0); }
  shift(dx, dy) { this.x += dx; this.y += dy; this.redraw(); this.moved(); }
  // everything in sight; an empty board goes back to the start
  showAll() { const b = bounds(this.sorted()); if (!b) { this.x = this.y = 0; this.s = 1; } else { this.s = Math.max(MIN, Math.min(1, (this.w - 60) / (b[2] - b[0] || 1), (this.h - 60) / (b[3] - b[1] || 1))); this.x = (this.w - (b[0] + b[2]) * this.s) / 2; this.y = (this.h - (b[1] + b[3]) * this.s) / 2; } this.shift(0, 0); }
  place(ctx) { ctx.setTransform(this.d * this.s, 0, 0, this.d * this.s, this.d * this.x, this.d * this.y); }
  frame() {
    this.raf = 0; const now = performance.now(), ink = inkOn(this.paper); let busy = false;
    const items = this.all || this.open.size ? this.sorted() : [];
    for (const [id, at] of this.open) if (now - at > SETTLE) { this.open.delete(id); this.all = true; }   // finished: it joins the rest
    if (this.all) {
      this.all = false; const c = this.b; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = PAPER[this.paper]; c.fillRect(0, 0, this.base.width, this.base.height); this.pattern(c); this.place(c);
      const see = [-this.x / this.s, -this.y / this.s, (this.w - this.x) / this.s, (this.h - this.y) / this.s];
      for (const it of items) if (!this.open.has(it.id) && touches(boxOf(it), see)) paint(c, it, ink);
    }
    const t = this.t; t.setTransform(1, 0, 0, 1, 0, 0); t.clearRect(0, 0, this.top.width, this.top.height); this.place(t);
    if (this.open.size) { busy = true; for (const it of items) if (this.open.has(it.id)) paint(t, it, ink); }
    if (this.overlay(t, now)) busy = true;
    if (busy && !this.raf) this.raf = requestAnimationFrame(() => this.frame());
  }
  pattern(c) {
    if (this.paper !== 'dots' && this.paper !== 'grid') return; let g = 24 * this.s; while (g < 14) g *= 4; g *= this.d; const ox = ((this.x * this.d) % g + g) % g, oy = ((this.y * this.d) % g + g) % g, W = this.base.width, H = this.base.height;
    c.fillStyle = c.strokeStyle = this.paper === 'dots' ? '#c3ccc6' : '#e3e8e4'; c.lineWidth = this.d; c.beginPath();
    if (this.paper === 'dots') { const r = 1.1 * this.d; for (let y = oy; y < H; y += g) for (let x = ox; x < W; x += g) c.rect(x - r, y - r, 2 * r, 2 * r); c.fill(); }
    else { for (let x = ox; x < W; x += g) { c.moveTo(x, 0); c.lineTo(x, H); } for (let y = oy; y < H; y += g) { c.moveTo(0, y); c.lineTo(W, y); } c.stroke(); }
  }
}
export function bounds(list) { let b = null; for (const it of list) { const q = boxOf(it); b = b ? [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[2]), Math.max(b[3], q[3])] : q; } return b; }
