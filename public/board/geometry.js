// Where items are, what a point touches, and how the eraser cuts. Nothing here knows about the page.
import { isPen, r1, step } from './items.js';

export const lineH = 1.3;
// measure(text, size) -> width in board units
export function box(it, measure) {
  if (it.k === 'text') { const L = it.v.split('\n'); return [it.p[0], it.p[1], it.p[0] + Math.max(it.w / 2, ...L.map((t) => measure(t, it.w))), it.p[1] + L.length * it.w * lineH]; }
  const n = step(it), p = it.p; let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity, m = it.k === 'note' ? 0 : it.w;
  for (let i = 0; i < p.length; i += n) { a = Math.min(a, p[i]); b = Math.min(b, p[i + 1]); c = Math.max(c, p[i]); d = Math.max(d, p[i + 1]); if (n === 3) m = Math.max(m, p[i + 2]); }
  m = it.k === 'arrow' ? headLen(it) : m / 2; return [a - m, b - m, c + m, d + m];
}
export const headLen = (it) => Math.max(12, it.w * 4);
export const touches = (a, b) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
export function segDist(x, y, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0;
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}
// is the point (with some reach around it) on the item?
export function hit(it, x, y, reach, measure) {
  const b = box(it, measure); if (!touches(b, [x - reach, y - reach, x + reach, y + reach])) return false;
  if (it.k === 'text' || it.k === 'note') return true;
  const p = it.p, r = reach + it.w / 2;
  if (isPen(it)) {
    const n = step(it); if (p.length === n) return Math.hypot(x - p[0], y - p[1]) <= r;
    for (let i = n; i < p.length; i += n) if (segDist(x, y, p[i - n], p[i - n + 1], p[i], p[i + 1]) <= r) return true;
    return false;
  }
  if (it.k === 'line' || it.k === 'arrow') return segDist(x, y, p[0], p[1], p[2], p[3]) <= r;
  const x0 = Math.min(p[0], p[2]), x1 = Math.max(p[0], p[2]), y0 = Math.min(p[1], p[3]), y1 = Math.max(p[1], p[3]);
  if (it.k === 'rect') {
    if (it.f && x >= x0 && x <= x1 && y >= y0 && y <= y1) return true;
    return Math.min(segDist(x, y, x0, y0, x1, y0), segDist(x, y, x1, y0, x1, y1), segDist(x, y, x1, y1, x0, y1), segDist(x, y, x0, y1, x0, y0)) <= r;
  }
  const rx = (x1 - x0) / 2 || .1, ry = (y1 - y0) / 2 || .1, u = (x - x0 - rx) / rx, v = (y - y0 - ry) / ry, q = Math.hypot(u, v);
  if (it.f && q <= 1) return true;
  if (!q) return Math.min(rx, ry) <= r;
  return Math.hypot((u / q - u) * rx, (v / q - v) * ry) <= r;
}
// Rub a round eraser out of a pen stroke. Returns null if it was not touched, else the point lists of what is left.
export function cut(it, x, y, r) {
  const n = step(it), p = it.p, R = r + it.w / 2, out = []; let run = [], touched = false;
  const end = () => { if (run.length > n) out.push(run); run = []; };
  const at = (i, t) => { const q = []; for (let j = 0; j < n; j++) q.push(r1(p[i - n + j] + (p[i + j] - p[i - n + j]) * t)); return q; };
  if (p.length === n) return Math.hypot(x - p[0], y - p[1]) <= R ? [] : null;
  if (Math.hypot(x - p[0], y - p[1]) > R) run.push(...p.slice(0, n));
  for (let i = n; i < p.length; i += n) {
    const ax = p[i - n] - x, ay = p[i - n + 1] - y, dx = p[i] - p[i - n], dy = p[i + 1] - p[i - n + 1];
    const A = dx * dx + dy * dy, B = ax * dx + ay * dy, C = ax * ax + ay * ay - R * R, D = B * B - A * C;
    let t0 = 2, t1 = -1;   // the part of this piece that lies under the eraser
    if (A === 0) { if (C <= 0) { t0 = 0; t1 = 1; } } else if (D > 0) { const s = Math.sqrt(D); t0 = (-B - s) / A; t1 = (-B + s) / A; }
    if (t0 >= 1 || t1 <= 0 || t0 >= t1) { if (!run.length) run.push(...p.slice(i - n, i)); run.push(...p.slice(i, i + n)); continue; }
    touched = true;
    if (t0 > 0) { if (!run.length) run.push(...p.slice(i - n, i)); run.push(...at(i, t0)); }
    end();
    if (t1 < 1) run.push(...at(i, t1), ...p.slice(i, i + n));
  }
  end(); return touched ? out : null;
}
export function shift(it, dx, dy) { const n = step(it); return { ...it, p: it.p.map((v, i) => (i % n < 2 ? r1(v + (i % n ? dy : dx)) : v)) }; }
// grow or shrink about a corner; text grows with it, line widths stay
export function scale(it, ox, oy, f) {
  const n = step(it), o = { ...it, p: it.p.map((v, i) => (i % n === 2 ? v : r1(i % n ? oy + (v - oy) * f : ox + (v - ox) * f))) };
  if (it.k === 'text') o.w = Math.max(6, Math.min(400, r1(it.w * f)));
  return o;
}
