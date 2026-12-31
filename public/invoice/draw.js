// Draws the laid out pages: as SVG for the preview, and into a PDF.
import { esc } from '../shared/ui.js'; import { H, RUPEE, W, pieces, wide } from './page.js';
const FACE = 'Helvetica, Arial, "Noto Sans Devanagari", sans-serif', pen = document.createElement('canvas').getContext('2d');
export const other = (s, size, bold) => { pen.font = `${bold ? 700 : 400} 100px ${FACE}`; return pen.measureText(s).width * size / 100; };
const pen1 = (o) => (o.bold ? 10.5 : 7);   // how thick the rupee sign's lines are
export function svg(page, pics) {
  const one = (o) => { if (o.t === 'line') return `<path d="M${o.x1} ${o.y}H${o.x2}" stroke="${o.color}" stroke-width=".7"/>`; if (o.t === 'pic') return `<image href="${esc(pics[o.what])}" x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}"/>`;
    let x = o.x; return pieces(o.s).map((p) => { const w = wide(p.s, o.size, o.bold, other), at = x; x += w; if (p.kind === 'rupee') return `<path transform="translate(${at} ${o.y}) scale(${o.size / 100})" d="${RUPEE.path}" fill="none" stroke="${o.color}" stroke-width="${pen1(o)}"/>`; return `<text x="${at}" y="${o.y}" font-size="${o.size}"${o.bold ? ' font-weight="700"' : ''} fill="${o.color}"${p.s.trim().length > 1 && p.kind === 'text' ? ` textLength="${w.toFixed(2)}" lengthAdjust="spacingAndGlyphs"` : ''} xml:space="preserve">${esc(p.s)}</text>`; }).join(''); };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="${esc(FACE)}"><rect width="100%" height="100%" fill="#fff"/>${page.map(one).join('')}</svg>`;
}
const png = (c) => new Promise((ok, no) => c.toBlob((b) => (b ? b.arrayBuffer().then(ok) : no(new Error('A picture on the invoice could not be made.'))), 'image/png'));
const words = async (s, size, bold, color) => { const k = 5, w = other(s, size, bold), c = document.createElement('canvas'); c.width = Math.ceil((w + 2) * k); c.height = Math.ceil(size * 1.9 * k); const g = c.getContext('2d'); g.font = `${bold ? 700 : 400} ${size * k}px ${FACE}`; g.fillStyle = color; g.fillText(s, k, size * 1.3 * k); return { bytes: await png(c), w: c.width / k, h: c.height / k, up: c.height / k - size * 1.3 }; };
export async function pdf(L, pages, pics, about) {
  const doc = await L.PDFDocument.create(), plain = await doc.embedFont(L.StandardFonts.Helvetica), bold = await doc.embedFont(L.StandardFonts.HelveticaBold), made = new Map(); doc.setTitle(about.title); if (about.author) doc.setAuthor(about.author);
  const ink = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); return L.rgb(r, g, b); }, keep = async (key, make) => { if (!made.has(key)) made.set(key, await make()); return made.get(key); };
  for (const page of pages) { const p = doc.addPage([W, H]);
    for (const o of page) {
      if (o.t === 'line') { p.drawLine({ start: { x: o.x1, y: H - o.y }, end: { x: o.x2, y: H - o.y }, thickness: .7, color: ink(o.color) }); continue; }
      if (o.t === 'pic') { const i = await keep(o.what, async () => doc.embedPng(pics[o.what])); p.drawImage(i, { x: o.x, y: H - o.y - o.h, width: o.w, height: o.h }); continue; }
      let x = o.x; for (const s of pieces(o.s)) { const y = H - o.y;
        if (s.kind === 'text') p.drawText(s.s, { x, y, size: o.size, font: o.bold ? bold : plain, color: ink(o.color) });
        else if (s.kind === 'rupee') p.drawSvgPath(RUPEE.path, { x, y, scale: o.size / 100, borderColor: ink(o.color), borderWidth: pen1(o) });
        else { const m = await keep([s.s, o.size, o.bold, o.color].join('|'), async () => { const m = await words(s.s, o.size, o.bold, o.color); return { ...m, pic: await doc.embedPng(m.bytes) }; }); p.drawImage(m.pic, { x: x - 1, y: y - m.up, width: m.w, height: m.h }); }
        x += wide(s.s, o.size, o.bold, other); }
    } }
  return new Blob([await doc.save()], { type: 'application/pdf' });
}
