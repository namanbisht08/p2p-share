// Lays an invoice out on A4 pages as a list of things to draw. The preview and the PDF both draw this list, so they cannot differ.
import { sums } from './sums.js';
// Helvetica, built into every PDF reader: how wide each letter is, in thousandths, two base-36 digits each
let CS = ''; for (let i = 32; i < 127; i++) CS += String.fromCharCode(i); for (let i = 0xa1; i < 256; i++) if (i !== 0xad) CS += String.fromCharCode(i); CS += '€‘’“”–—•…™';
const widths = (s) => new Map([...CS].map((c, i) => [c, parseInt(s.slice(i * 2, i * 2 + 2), 36)]));
const PLAIN = widths('7q7q9vfgfgopij5b9999atg87q997q7qfgfgfgfgfgfgfgfgfgfg7q7qg8g8g8fgs7ijijk2k2ijgzlmk27qdwijfgn5k2lmijlmk2ijgzk2ijq8ijijgz7q7q7qd1fg99fgfgdwfgfg7qfgfg6666dw66n5fgfgfgfg99dw7qfgdwk2dwdwdw9a789ag899fgfgfgfg78fg99khaafgg8kh99b4g8999999fgex7q9999a5fgn6n6n6gzijijijijijijrsk2ijijijij7q7q7q7qk2k2lmlmlmlmlmg8lmk2k2k2k2ijijgzfgfgfgfgfgfgopdwfgfgfgfg7q7q7q7qfgfgfgfgfgfgfgg8gzfgfgfgfgdwfgdwfg66669999fgrs9qrsrs'), BOLD = widths('7q99d6fgfgopk26m9999atg87q997q7qfgfgfgfgfgfgfgfgfgfg9999g8g8g8gzr3k2k2k2k2ijgzlmk27qfgk2gzn5k2lmijlmk2ijgzk2ijq8ijijgz997q99g8fg99fggzfggzfg99gzgz7q7qfg7qopgzgzgzgzatfg99gzfglmfgfgdwat7satg899fgfgfgfg7sfg99khaafgg8kh99b4g8999999gzfg7q9999a5fgn6n6n6gzk2k2k2k2k2k2rsk2ijijijij7q7q7q7qk2k2lmlmlmlmlmg8lmk2k2k2k2ijijgzfgfgfgfgfgfgopfgfgfgfgfg7q7q7q7qgzgzgzgzgzgzgzg8gzgzgzgzgzfggzfgfg7q7qdwdwfgrs9qrsrs');
// A line in pieces: 'text' in Helvetica, 'rupee' (not in the font, drawn as lines) and 'other' (Hindi and the like, drawn as a picture). Words of another script stay together, so it still reads the right way
export function pieces(s) {
  const out = [], put = (kind, c) => { const p = out.at(-1); if (p?.kind === kind) p.s += c; else out.push({ kind, s: c }); };
  for (const c of s.normalize('NFC').replace(/[\u00a0\u2007\u202f\t]/g, ' ')) put(c === '₹' ? 'rupee' : PLAIN.has(c) ? 'text' : 'other', c);
  for (let i = 1; i < out.length - 1; i++) if (out[i].s === ' ' && out[i - 1].kind === 'other' && out[i + 1].kind === 'other') { out.splice(i - 1, 3, { kind: 'other', s: out[i - 1].s + ' ' + out[i + 1].s }); i--; }
  return out;
}
export const RUPEE = { path: 'M4 -69H50M4 -51H50M4 -69H17C42 -69 42 -34 17 -34H4L39 0', wide: 556 };   // in hundredths of the letter size
const guess = (s, size) => [...s].length * size * .6;
export const wide = (s, size, bold, other = guess) => pieces(s).reduce((n, p) => n + (p.kind === 'other' ? other(p.s, size, bold) : p.kind === 'rupee' ? RUPEE.wide * p.s.length * size / 1000 : [...p.s].reduce((a, c) => a + (bold ? BOLD : PLAIN).get(c), 0) * size / 1000), 0);
export function wrap(s, size, bold, most, other) {
  const out = []; for (const para of s.split('\n')) { let line = ''; for (let w of para.split(/\s+/).filter(Boolean)) { if (line && wide(line + ' ' + w, size, bold, other) <= most) { line += ' ' + w; continue; } if (line) out.push(line); while (wide(w, size, bold, other) > most) { const l = [...w]; let n = l.length - 1; while (n > 1 && wide(l.slice(0, n).join(''), size, bold, other) > most) n--; out.push(l.slice(0, n).join('')); w = l.slice(n).join(''); if (l.length < 2) break; } line = w; } if (line) out.push(line); } return out;
}
export const money = (sign, v) => sign + (v / 100).toLocaleString(sign === '₹' ? 'en-IN' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const date = (d) => d && new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const count = (n) => String(n / 1000), pct = (n) => n / 100 + '%';
export const W = 595.28, H = 841.89; const M = 44, R = W - M, INK = '#17211d', SOFT = '#55625c', LINE = '#c9d0cc';
// other: how wide words in another script are. logo: { w, h } or null. qr: a UPI code goes on the page
export function layout(inv, { other, logo, qr } = {}) {
  const t = sums(inv), gst = inv.tax === 'split' || inv.tax === 'igst', pages = [[]]; let page = pages[0], y = M; const cash = (v) => money(inv.money, v);
  const put = (s, x, size = 10, o = {}) => { if (!s) return; const w = wide(s, size, o.bold, other); page.push({ t: 'text', s, x: o.end ? x - w : x, y: o.y ?? y, size, bold: !!o.bold, color: o.color || INK, w }); };
  const rule = (at, color = LINE) => page.push({ t: 'line', x1: M, x2: R, y: at, color }), block = (list, x, size, gap, o) => { list.forEach((l, i) => put(l, x, size, { ...o, y: o.y + i * gap })); return o.y + list.length * gap; };
  const room = (h, head) => { if (y + h <= H - M - 18) return; page = []; pages.push(page); y = M + 10; head?.(); };
  // the top: what it is and the numbers, and the logo on the right
  put(inv.kind, M, 24, { bold: true, y: y + 20 }); if (logo) { const k = Math.min(150 / logo.w, 60 / logo.h); page.push({ t: 'pic', what: 'logo', x: R - logo.w * k, y, w: logo.w * k, h: logo.h * k }); } y += 44;
  for (const [k, v] of [['Number', inv.no], ['Date', date(inv.date)], ['Due', date(inv.due)], ['Place of supply', gst && inv.place]]) if (v) { put(k, M, 10, { color: SOFT }); wrap(v, 10, false, 250, other).forEach((l) => { put(l, M + 88); y += 15; }); } y = Math.max(y, M + 72) + 14; rule(y); y += 22;
  const half = (R - M) / 2 - 12, side = (p, x, name) => { put(name, x, 9, { color: SOFT }); let b = block(wrap(p.name, 11, true, half, other), x, 11, 14, { bold: true, y: y + 16 }); b = block(wrap(p.at, 10, false, half, other), x, 10, 14, { y: b }); if (p.gstin) b = block(['GSTIN ' + p.gstin], x, 10, 14, { y: b }); return b; };
  y = Math.max(side(inv.from, M, 'From'), side(inv.to, M + half + 24, inv.kind === 'Receipt' ? 'Received from' : 'To')) + 14;
  // the rows. Columns appear only when something is in them
  const code = inv.items.some((i) => i.code), tax = inv.tax !== 'none' && inv.items.some((i) => i.tax), cols = [['Amount', 92], ['Rate', 84], ...(tax ? [[gst ? 'GST' : 'Tax', 42]] : []), ['Qty', 48], ...(code ? [['HSN/SAC', 58]] : [])]; let at = R; const ends = cols.map(([n, w]) => { const e = at; at -= w; return [n, e]; }), first = at - M - 8;
  const head = () => { rule(y); y += 15; put('Description', M, 9, { color: SOFT }); for (const [n, e] of ends) put(n, e, 9, { color: SOFT, end: true }); y += 8; rule(y); y += 16; }; room(60); head();
  inv.items.forEach((i, n) => { if (!i.what && !i.price) return; const l = wrap(i.what || 'Item', 10, false, first, other).slice(0, 12); room(l.length * 14 + 6, head); const v = { Amount: cash(t.rows[n]), Rate: cash(i.price), GST: pct(i.tax), Tax: pct(i.tax), Qty: count(i.qty), 'HSN/SAC': i.code }; for (const [c, e] of ends) put(v[c], e, c === 'Amount' || c === 'Rate' ? Math.min(10, 10 * (c === 'Amount' ? 88 : 80) / wide(v[c], 10, false, other)) : c === 'HSN/SAC' ? Math.min(10, 540 / wide(v[c], 10, false, other)) : 10, { end: true }); y = block(l, M, 10, 14, { y }) + 6; });
  // what it comes to
  room(40 + t.taxes.length * 16); y -= 6; rule(y); y += 18; const sum = (k, v, o) => { put(k, R - 110, o?.size || 10, { ...o, color: o?.bold ? INK : SOFT, end: true }); put(v, R, o?.size || 10, { ...o, end: true }); y += o?.size ? 20 : 16; };
  if (t.taxes.length) { sum('Before tax', cash(t.base)); for (const x of t.taxes) sum(`${x.name} ${x.rate / 100}% on ${cash(x.on)}`, cash(x.amount)); y += 2; } sum(inv.kind === 'Receipt' ? 'Received' : 'Total', cash(t.total), { bold: true, size: 13 }); y += 14;
  if (inv.notes) { const l = wrap(inv.notes, 10, false, R - M, other); room(30); put('Notes', M, 9, { color: SOFT }); y += 15; for (const x of l) { room(14); put(x, M); y += 14; } y += 12; }
  if (qr) { room(120); page.push({ t: 'pic', what: 'qr', x: M - 6, y: y - 8, w: 104, h: 104 }); put('Pay by UPI', M + 108, 11, { bold: true, y: y + 30 }); put(`Scan with any UPI app to pay ${cash(t.total)}`, M + 108, 10, { y: y + 46 }); put(inv.upi, M + 108, 10, { y: y + 61, color: SOFT }); y += 104; }
  if (inv.kind === 'Tax invoice' || inv.kind === 'Bill of supply') { room(74); const l = wrap('For ' + inv.from.name, 10, false, 220, other); l.forEach((x, i) => put(x, R, 10, { end: true, y: y + 8 + i * 14 })); put('Authorised signatory', R, 9, { end: true, color: SOFT, y: y + 62 }); }
  if (pages.length > 1) pages.forEach((p, i) => { page = p; put([inv.no, `Page ${i + 1} of ${pages.length}`].filter(Boolean).join('  |  '), R, 9, { end: true, color: SOFT, y: H - 26 }); });
  return { pages, total: t.total };
}
