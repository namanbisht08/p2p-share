// The picture people pass on: cartoon Naman, what happened, and the drawings.
import { font, paint } from '../board/paint.js';
import { save } from '../shared/ui.js';
import { SIZE } from './ink.js';
const PAD = 40, HEAD = 250, FOOT = 80, NOTE = 110;
const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const fit = (c, text, size, width) => { do c.font = font(size).replace('500', '700'); while (c.measureText(text).width > width && (size -= 2) > 14); };
export function paper(c, items, size) { c.save(); c.scale(size / SIZE, size / SIZE); c.fillStyle = '#fff'; c.fillRect(0, 0, SIZE, SIZE); c.beginPath(); c.rect(0, 0, SIZE, SIZE); c.clip(); for (const it of items) paint(c, it, '#17211c'); c.restore(); }
// parts: a drawing { items } or a line of words { by, text }, from top to bottom
export async function sharePicture({ title, sub, src, foot, file: name, parts }) {
  const W = SIZE + PAD * 2, H = HEAD + parts.reduce((a, p) => a + (p.items ? SIZE + (parts.length > 1 ? PAD : 0) : NOTE), 0) + FOOT, can = document.createElement('canvas'), c = can.getContext('2d'); can.width = W; can.height = H;
  c.fillStyle = '#0e1311'; c.fillRect(0, 0, W, H); const i = await load(src), left = i ? 250 : PAD; if (i) c.drawImage(i, 44, HEAD - 230, 172, 230);
  c.textBaseline = 'middle'; c.fillStyle = '#5fd38d'; fit(c, title, 52, W - left - PAD); c.fillText(title, left, 100); c.fillStyle = '#f3f5ef'; fit(c, sub, 34, W - left - PAD); c.fillText(sub, left, 165);
  let y = HEAD; for (const p of parts) if (p.items) { c.save(); c.translate(PAD, y); paper(c, p.items, SIZE); c.restore(); y += SIZE + PAD; } else { c.fillStyle = '#a9b3ac'; c.font = font(24); c.fillText(p.by, PAD, y + 18); c.fillStyle = '#f3f5ef'; fit(c, p.text, 40, SIZE); c.fillText(p.text, PAD, y + 62); y += NOTE; }
  c.fillStyle = '#a9b3ac'; c.font = font(26); c.fillText(foot, PAD, H - FOOT / 2);
  const blob = await new Promise((ok) => can.toBlob(ok, 'image/png')), file = new File([blob], name, { type: 'image/png' });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  save(blob, name);
}
