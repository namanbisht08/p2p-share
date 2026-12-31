// The invoice's sums, in whole paise (or cents), and the whole invoice in a link.
import { MONEY, okUpi, pack, text, unpack } from '../split/bill.js';
export const KINDS = ['Invoice', 'Tax invoice', 'Bill of supply', 'Quotation', 'Receipt'], TAXES = ['none', 'split', 'igst', 'other'], ROWS = 60;
const div = (a, b, by) => Number((BigInt(a) * BigInt(b) + BigInt(by) / 2n) / BigInt(by));   // rounds half up, exact for any size
const part = (s, most, places) => { const t = String(s).replace(/[,\s]/g, ''); if (!/^(\d+\.?\d*|\.\d+)$/.test(t) || (t.split('.')[1] || '').length > places) return 0; const n = Math.round(+t * 10 ** places); return n <= most * 10 ** places ? n : 0; };
export const qty = (s) => part(s, 999999, 3), rate = (s) => part(s, 100, 2);   // 1.5 is 1500; 18% is 1800
export function sums({ items, tax }) {
  const rows = items.map((i) => div(i.qty, i.price, 1000)), base = rows.reduce((a, b) => a + b, 0), by = new Map(), taxes = [];
  if (tax !== 'none') items.forEach((i, n) => i.tax && by.set(i.tax, (by.get(i.tax) || 0) + rows[n]));
  for (const [r, b] of [...by].sort((x, y) => x[0] - y[0])) { if (!b) continue; if (tax === 'split') { const half = div(b, r, 20000); taxes.push({ name: 'CGST', rate: r / 2, on: b, amount: half }, { name: 'SGST', rate: r / 2, on: b, amount: half }); } else taxes.push({ name: tax === 'igst' ? 'IGST' : 'Tax', rate: r, on: b, amount: div(b, r, 10000) }); }
  return { rows, base, taxes, total: base + taxes.reduce((a, t) => a + t.amount, 0) };
}
// 15 letters and digits, the last one worked out from the rest
export function okGstin(s) { if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/.test(s)) return false; let n = 0; for (let i = 0; i < 14; i++) { const p = parseInt(s[i], 36) * (i % 2 ? 2 : 1); n += Math.floor(p / 36) + p % 36; } return parseInt(s[14], 36) === (36 - n % 36) % 36; }
const lines = (v, n) => (typeof v === 'string' ? v.slice(0, n).split('\n').map((l) => text(l, n)).join('\n') : ''), day = (v) => (typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(Date.parse(v)) ? v : ''), whole = (v, most) => (Number.isSafeInteger(v) && v >= 0 && v <= most ? v : 0);
export const toLink = (v) => pack([1, KINDS.indexOf(v.kind), MONEY.indexOf(v.money), TAXES.indexOf(v.tax), v.no, v.date, v.due, v.place, [v.from.name, v.from.at, v.from.gstin], [v.to.name, v.to.at, v.to.gstin], v.items.map((i) => [i.what, i.code, i.qty, i.price, i.tax]), v.notes, v.upi]);
export function fromLink(s) {
  try {
    const [v, kind, money, tax, no, date, due, place, from, to, items, notes, upi] = unpack(s); if (v !== 1 || !items.length || items.length > ROWS) return null; const who = ([name, at, gstin]) => ({ name: text(name, 80), at: lines(at, 300), gstin: text(gstin, 15) });
    return { kind: KINDS[kind] || KINDS[0], money: MONEY[money] || MONEY[0], tax: TAXES[tax] || 'none', no: text(no, 30), date: day(date), due: day(due), place: text(place, 40), from: who(from), to: who(to), items: items.map(([what, code, q, price, t]) => ({ what: text(what, 200), code: text(code, 12), qty: whole(q, 999999e3), price: whole(price, 1e11), tax: whole(t, 1e4) })), notes: lines(notes, 600), upi: okUpi(upi) ? upi : '' };
  } catch { return null; }
}
