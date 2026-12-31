// Draws a picture again as JPEG, PNG or WebP, at a longest side and under a number of KB if one is given.
import { el } from '../shared/ui.js';
const blobOf = (c, type, q) => new Promise((r) => c.toBlob(r, type, q));
const TOO = 'This picture is too big for this browser. Pick a smaller longest side.';
export async function shrink(b, { type, side, q, kb }) {
  let k = Math.min(1, (side || Infinity) / Math.max(b.width, b.height)); const lossy = type !== 'image/png';
  const at = (k) => { const c = el('canvas', { width: Math.max(1, Math.round(b.width * k)), height: Math.max(1, Math.round(b.height * k)) }), g = c.getContext('2d'); if (!g) throw new Error(TOO); g.imageSmoothingQuality = 'high'; if (type === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); } g.drawImage(b, 0, 0, c.width, c.height); return c; };
  const make = async (c, q) => { const o = await blobOf(c, type, q); if (!o) throw new Error(TOO); if (o.type !== type) throw new Error(`This browser cannot save ${type.split('/')[1].toUpperCase()}. Pick JPEG or PNG.`); return o; };
  for (;;) {
    const c = at(k); let best = await make(c, q); const end = (blob) => ({ blob, w: c.width, h: c.height, over: !!kb && blob.size > kb * 1000 }); if (!kb || best.size <= kb * 1000) return end(best);
    if (lossy) { let lo = .3, hi = q, fit = null; const low = await make(c, lo); if (low.size <= kb * 1000) { fit = low; for (let i = 0; i < 5; i++) { const m = (lo + hi) / 2, o = await make(c, m); if (o.size <= kb * 1000) { fit = o; lo = m; } else hi = m; } return end(fit); } best = low; }
    if (Math.max(c.width, c.height) <= 48) return end(best); k *= Math.max(.5, Math.min(.9, Math.sqrt((kb * 1000) / best.size)));
  }
}
