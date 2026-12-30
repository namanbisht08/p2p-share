// The other people on the board: where each one is, their name, and the tool in their hand.
import { TOOLS } from './toolbar.js';
const IDLE = 15000, FONT = '600 12px "Mona Sans","Mona Backup",sans-serif', signs = new Map();
// a tool's picture from the bar, as a path the canvas can draw
function sign(k) {
  if (!signs.has(k)) { const p = new Path2D(), n = (s, a) => +s.match(new RegExp(`\\b${a}="([\\d.]+)"`))[1]; for (const [tag] of TOOLS[k][3].matchAll(/<[^>]+>/g)) if (tag.startsWith('<path')) p.addPath(new Path2D(tag.match(/ d="([^"]+)"/)[1])); else { const r = tag.startsWith('<circle'), x = n(tag, 'cx'), y = n(tag, 'cy'), rx = n(tag, r ? 'r' : 'rx'); p.moveTo(x + rx, y); p.ellipse(x, y, rx, r ? rx : n(tag, 'ry'), 0, 0, 7); } signs.set(k, p); }
  return signs.get(k);
}
export const toolNo = (id) => TOOLS.findIndex((t) => t[0] === id), okTool = (k) => Number.isInteger(k) && k >= 0 && k < TOOLS.length;
// at: person -> [x, y, when, tool]. Someone out of sight keeps their name at the edge they are beyond
export function pointers(t, view, people, me, at, now) {
  t.save(); t.setTransform(view.d, 0, 0, view.d, 0, 0); t.font = FONT; t.textBaseline = 'middle'; t.lineCap = t.lineJoin = 'round';
  for (const p of people) {
    const c = p.id !== me && at.get(p.id); if (!c) continue; const x = c[0] * view.s + view.x, y = c[1] * view.s + view.y, seen = x >= 0 && y >= 0 && x <= view.w && y <= view.h;
    const icon = okTool(c[3]), w = t.measureText(p.name).width + (icon ? 32 : 12), bx = Math.max(4, Math.min(view.w - w - 4, x + 12)), by = Math.max(4, Math.min(view.h - 26, y + 14));
    t.globalAlpha = now - c[2] > IDLE ? .5 : 1; t.fillStyle = p.c;
    if (seen) { t.strokeStyle = '#fff'; t.lineWidth = 1.5; t.beginPath(); t.moveTo(x, y); t.lineTo(x + 4, y + 16); t.lineTo(x + 8, y + 10); t.lineTo(x + 15, y + 9); t.closePath(); t.fill(); t.stroke(); }
    t.fillRect(bx, by, w, 22); t.fillStyle = t.strokeStyle = '#fff'; t.fillText(p.name, bx + w - 6 - t.measureText(p.name).width, by + 11.5);
    if (icon) { t.save(); t.translate(bx + 5, by + 3); t.scale(16 / 24, 16 / 24); t.lineWidth = 2.4; t.stroke(sign(c[3])); t.restore(); }
  }
  t.restore();
}
