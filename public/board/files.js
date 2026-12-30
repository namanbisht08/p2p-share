// Saving a picture, and saving the board itself so it can be opened again. Both stay on this device.
import { save } from '../shared/ui.js';
import { clean } from './items.js';
import { PAPER, inkOn, paint } from './paint.js';
import { bounds } from './view.js';

const stamp = () => new Date().toLocaleDateString('en-CA');
export async function savePicture(list, paper) {
  const b = bounds(list), m = 32, w = b[2] - b[0] + 2 * m, h = b[3] - b[1] + 2 * m, s = Math.min(2, 8000 / w, 8000 / h, Math.sqrt(4e7 / (w * h)));   // phones refuse bigger canvases
  const c = document.createElement('canvas'); c.width = Math.ceil(w * s); c.height = Math.ceil(h * s); const x = c.getContext('2d');
  x.fillStyle = PAPER[paper]; x.fillRect(0, 0, c.width, c.height); x.setTransform(s, 0, 0, s, (m - b[0]) * s, (m - b[1]) * s); for (const it of list) paint(x, it, inkOn(paper));
  const blob = await new Promise((r) => c.toBlob(r, 'image/png')); if (!blob) return false; save(blob, `whiteboard-${stamp()}.png`); return true;
}
export function saveBoard(list, paper) { save(new Blob([JSON.stringify({ app: 'simplep2p-board', v: 1, paper, items: list })], { type: 'application/json' }), `whiteboard-${stamp()}.board.json`); }
// returns { items, paper }, or null when it is not one of our files
export async function readBoard(file) {
  if (file.size > 3e7) return null; let d; try { d = JSON.parse(await file.text()); } catch { return null; }
  if (d?.app !== 'simplep2p-board' || !Array.isArray(d.items)) return null;
  return { items: d.items.map(clean).filter(Boolean), paper: d.paper in PAPER ? d.paper : null };
}
