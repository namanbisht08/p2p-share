// The picture people pass on: the drawing, the word, and who was faking.
import { font, paint } from '../board/paint.js';
import { save } from '../shared/ui.js';
import { SIZE } from './game.js';
const PAD = 40, HEAD = 250, FOOT = 80;
const face = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const fit = (c, text, size, width) => { do c.font = font(size).replace('500', '700'); while (c.measureText(text).width > width && (size -= 2) > 14); };

export async function sharePicture(items, lines, src) {
  const W = SIZE + PAD * 2, H = HEAD + SIZE + FOOT, can = document.createElement('canvas'), c = can.getContext('2d'); can.width = W; can.height = H;
  c.fillStyle = '#0e1311'; c.fillRect(0, 0, W, H); const i = await face(src), left = i ? 250 : PAD; if (i) c.drawImage(i, 20, HEAD - 220, 220, 220);
  c.textBaseline = 'middle'; c.fillStyle = '#5fd38d'; fit(c, lines[0], 52, W - left - PAD); c.fillText(lines[0], left, 100); c.fillStyle = '#f3f5ef'; fit(c, lines[1], 34, W - left - PAD); c.fillText(lines[1], left, 165);
  c.save(); c.translate(PAD, HEAD); c.fillStyle = '#fff'; c.fillRect(0, 0, SIZE, SIZE); c.beginPath(); c.rect(0, 0, SIZE, SIZE); c.clip(); for (const it of items) paint(c, it, '#17211c'); c.restore();
  c.fillStyle = '#a9b3ac'; c.font = font(26); c.fillText('Find the Faker, free at simplep2p.com/faker', PAD, H - FOOT / 2);
  const blob = await new Promise((ok) => can.toBlob(ok, 'image/png')), file = new File([blob], 'find-the-faker.png', { type: 'image/png' });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  save(blob, file.name);
}
