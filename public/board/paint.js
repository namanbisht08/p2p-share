// Draws items onto a canvas, on screen and for the saved picture alike.
import { box, headLen, lineH } from './geometry.js';
import { step } from './items.js';

export const PAPER = { white: '#ffffff', dots: '#ffffff', grid: '#ffffff', black: '#17211c' };
export const inkOn = (paper) => (paper === 'black' ? '#f3f5ef' : '#17211c');
const FONT = '"Mona Sans","Mona Backup",system-ui,sans-serif', NOTE = '#ffe08a', PAD = 14;
const pen = document.createElement('canvas').getContext('2d');
export const font = (size) => `500 ${size}px ${FONT}`;
export function measure(text, size) { pen.font = font(100); return (pen.measureText(text).width * size) / 100; }

// shapes and sizes worked out once per item, and again only when a stroke has grown
let cache = new WeakMap();
export const forget = () => { cache = new WeakMap(); };   // when the real font arrives
function of(it) { let c = cache.get(it); if (!c || c.n !== it.p.length) cache.set(it, (c = { n: it.p.length })); return c; }
export const boxOf = (it) => { const c = of(it); return c.box || (c.box = box(it, measure)); };
const pathOf = (it) => { const c = of(it); return c.path || (c.path = it.k === 'brush' ? brush(it) : outline(it)); };

function outline(it) {
  const p = it.p, q = new Path2D();
  if (it.k === 'line' || it.k === 'arrow') {
    q.moveTo(p[0], p[1]); q.lineTo(p[2], p[3]);
    if (it.k === 'arrow') { const a = Math.atan2(p[3] - p[1], p[2] - p[0]), h = Math.min(headLen(it), Math.hypot(p[2] - p[0], p[3] - p[1])); for (const s of [-.45, .45]) { q.moveTo(p[2], p[3]); q.lineTo(p[2] - h * Math.cos(a + s), p[3] - h * Math.sin(a + s)); } }
  } else if (it.k === 'rect') q.rect(Math.min(p[0], p[2]), Math.min(p[1], p[3]), Math.abs(p[2] - p[0]), Math.abs(p[3] - p[1]));
  else if (it.k === 'oval') q.ellipse((p[0] + p[2]) / 2, (p[1] + p[3]) / 2, Math.abs(p[2] - p[0]) / 2, Math.abs(p[3] - p[1]) / 2, 0, 0, 7);
  else {   // a smooth line through the middle of each pair of points
    q.moveTo(p[0], p[1]); if (p.length < 5) q.lineTo(p[2] ?? p[0] + .01, p[3] ?? p[1]);
    else { let i = 2; for (; i < p.length - 2; i += 2) q.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2); q.lineTo(p[i], p[i + 1]); }
  }
  return q;
}
// the brush gets wider and thinner: a chain of discs joined by straight sides, all turning the same way so they never cancel out
function brush(it) {
  const p = it.p, q = new Path2D(), n = step(it);
  for (let i = 0; i < p.length; i += n) {
    const x = p[i], y = p[i + 1], r = p[i + 2] / 2; q.moveTo(x + r, y); q.arc(x, y, r, 0, 7, true);
    if (i) { const a = p[i - 3], b = p[i - 2], s = p[i - 1] / 2, l = Math.hypot(x - a, y - b) || 1, nx = -(y - b) / l, ny = (x - a) / l; q.moveTo(a + nx * s, b + ny * s); q.lineTo(x + nx * r, y + ny * r); q.lineTo(x - nx * r, y - ny * r); q.lineTo(a - nx * s, b - ny * s); q.closePath(); }
  }
  return q;
}
// words onto lines of a given width; a word too long for one line is split
function wrap(text, width, size) {
  const out = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const w of para.split(/(?<=\s)/)) {
      if (measure((line + w).trimEnd(), size) <= width) { line += w; continue; }
      if (line) out.push(line); line = '';
      for (const ch of w) { if (line && measure(line + ch, size) > width) { out.push(line); line = ''; } line += ch; }
    }
    out.push(line);
  }
  return out;
}
function noteText(it) {
  const c = of(it); if (c.lines) return c; const w = Math.abs(it.p[2] - it.p[0]) - PAD * 2, h = Math.abs(it.p[3] - it.p[1]) - PAD * 2; let s = Math.min(it.w, 200);
  for (c.lines = wrap(it.v, w, s); s > 8 && c.lines.length * s * lineH > h; c.lines = wrap(it.v, w, s)) s *= .88;   // a full note writes smaller
  c.size = s; return c;
}
const dark = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 < 140; };

export function paint(ctx, it, ink) {
  const c = it.c || ink, p = it.p; ctx.save();
  if (it.k === 'text') { ctx.fillStyle = c; ctx.font = font(it.w); ctx.textBaseline = 'middle'; it.v.split('\n').forEach((t, i) => ctx.fillText(t, p[0], p[1] + (i + .5) * it.w * lineH)); }
  else if (it.k === 'note') {
    const x = Math.min(p[0], p[2]), y = Math.min(p[1], p[3]), w = Math.abs(p[2] - p[0]), h = Math.abs(p[3] - p[1]), bg = it.c || NOTE, t = noteText(it);
    ctx.fillStyle = bg; ctx.fillRect(x, y, w, h); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.fillStyle = dark(bg) ? '#fff' : '#17211c'; ctx.font = font(t.size); ctx.textBaseline = 'middle'; t.lines.forEach((l, i) => ctx.fillText(l, x + PAD, y + PAD + (i + .5) * t.size * lineH));
  } else if (it.k === 'brush') { ctx.fillStyle = c; ctx.fill(pathOf(it)); }
  else {
    ctx.strokeStyle = c; ctx.lineWidth = it.w; ctx.lineCap = ctx.lineJoin = 'round';
    if (it.k === 'mark') { ctx.globalAlpha = .38; ctx.lineCap = 'butt'; } if (it.k === 'dash') ctx.setLineDash([it.w * 2.5, it.w * 2.5]);
    if (it.f && (it.k === 'rect' || it.k === 'oval')) { ctx.fillStyle = c; ctx.globalAlpha = .22; ctx.fill(pathOf(it)); ctx.globalAlpha = 1; }
    if (it.k === 'rect') ctx.lineJoin = 'miter'; ctx.stroke(pathOf(it));
  }
  ctx.restore();
}
