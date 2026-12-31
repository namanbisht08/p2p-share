import test from 'node:test'; import assert from 'node:assert/strict';
import { fromLink, okGstin, qty, rate, sums, toLink } from '../public/invoice/sums.js'; import { H, layout, money, pieces, wide, wrap } from '../public/invoice/page.js'; import { PAPER, SIZES, dots, placed, sheet } from '../public/passport/sizes.js'; import { clock, kind } from '../public/record/kind.js'; import { pack } from '../public/split/bill.js';
const inv = (o = {}) => ({ kind: 'Tax invoice', money: '₹', tax: 'split', no: 'A-1', date: '2026-12-31', due: '', place: 'Maharashtra', from: { name: 'Asha Studio', at: '12 Lake Road\nPune', gstin: '27AAPFU0939F1ZV' }, to: { name: 'रोहन शर्मा', at: 'Mumbai', gstin: '' }, items: [{ what: 'Logo design', code: '9983', qty: 1500, price: 100000, tax: 1800 }, { what: 'Prints', code: '', qty: 3000, price: 3333, tax: 500 }], notes: 'Thank you\nPay in 7 days', upi: 'asha@okaxis', ...o });
test('an invoice adds up, tax by rate, to the paisa', () => {
  const s = sums(inv()); assert.deepEqual(s.rows, [150000, 9999]); assert.deepEqual(s.taxes.map((t) => [t.name, t.rate, t.amount]), [['CGST', 250, 250], ['SGST', 250, 250], ['CGST', 900, 13500], ['SGST', 900, 13500]]); assert.equal(s.total, 159999 + 27500);
  assert.deepEqual(sums(inv({ tax: 'igst' })).taxes.map((t) => t.amount), [500, 27000]); assert.equal(sums(inv({ tax: 'none' })).total, 159999); assert.equal(sums({ tax: 'none', items: [{ qty: 999999000, price: 99999999999, tax: 0 }] }).total, 99999899999000001);
  assert.deepEqual([qty('1.5'), qty('1,000'), qty('0.0001'), qty('-1'), qty('x'), rate('18'), rate('0.25'), rate('101')], [1500, 1000000, 0, 0, 0, 1800, 25, 0]);
  assert.ok(okGstin('27AAPFU0939F1ZV') && !okGstin('27AAPFU0939F1ZX') && !okGstin('27AAPFU0939F1'));
});
test('an invoice travels in a link, and a bad one is refused', () => {
  assert.deepEqual(fromLink(toLink(inv())), inv()); for (const s of ['', '%%', pack([1]), pack([2, 0, 0, 0]), pack({ a: 1 })]) assert.equal(fromLink(s), null);
  const odd = fromLink(pack([1, 99, 99, 99, 'x\u202e', 'soon', 5, null, ['n', 'a\nb', 7], ['m'], [['w', 'c', -1, 1.5, 99999]], 3, 'javascript:1'])); assert.deepEqual([odd.kind, odd.money, odd.tax, odd.no, odd.date, odd.from.at, odd.items[0].qty, odd.items[0].price, odd.items[0].tax, odd.notes, odd.upi], ['Invoice', '₹', 'none', 'x', '', 'a\nb', 0, 0, 0, '', '']);
});
test('every page stays inside its margins, and long ones carry on', () => {
  assert.deepEqual(pieces('Pay ₹5 to रोहन शर्मा now').map((p) => p.kind), ['text', 'rupee', 'text', 'other', 'text']); assert.equal(wide('AV', 1000), 1334); assert.equal(money('₹', 12345678), '₹1,23,456.78');
  for (const l of wrap('A long line with supercalifragilisticexpialidociousandmore in it', 10, false, 80)) assert.ok(wide(l, 10) <= 80, l);
  const items = Array.from({ length: 60 }, (_, i) => ({ what: 'Row ' + i + ' ' + 'long words here '.repeat(i % 9), code: '998314', qty: 1000, price: 99999999999, tax: 1800 })), { pages } = layout(inv({ items, notes: 'word '.repeat(119) }), { qr: true, logo: { w: 900, h: 100 } }); assert.ok(pages.length > 2);
  for (const p of pages) for (const o of p) { const x2 = o.t === 'line' ? o.x2 : o.x + o.w, y2 = o.y + (o.h || 0); assert.ok((o.x ?? o.x1) >= 30 && x2 <= 552 && o.y >= 30 && y2 <= H - 20, JSON.stringify(o)); }
  const said = pages.flat().filter((o) => o.t === 'text').map((o) => o.s); for (let i = 0; i < 60; i++) assert.ok(said.some((s) => s.startsWith('Row ' + i)), 'row ' + i); assert.equal(layout(inv()).pages.length, 1);
});
test('photos fit the paper, and the frame is always full', async () => {
  assert.equal(sheet(35, 45, PAPER.photo).at.length, 8); assert.equal(sheet(51, 51, PAPER.photo).at.length, 2); assert.ok(sheet(35, 45, PAPER.a4).at.length >= 30); assert.equal(sheet(300, 300, PAPER.a4).at.length, 0);
  for (const s of Object.values(SIZES)) for (const p of Object.values(PAPER)) { const q = sheet(s.w, s.h, p); for (const [x, y] of q.at) assert.ok(x >= 2.9 && y >= 2.9 && x + s.w <= q.W - 2.9 && y + s.h <= q.H - 2.9); }
  for (const [iw, ih] of [[3000, 4000], [4000, 3000], [500, 500]]) for (const turn of [0, 7, -15, 90]) for (const zoom of [1, 2.5]) for (const x of [-99, iw / 2, 9999]) { const tall = 45 / 35, v = placed({ x, y: x, zoom, turn }, iw, ih, tall); for (const [fx, fy] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) { const X = fx, Y = fy * tall, px = v.x + (X * Math.cos(v.a) + Y * Math.sin(v.a)) / v.k, py = v.y + (Y * Math.cos(v.a) - X * Math.sin(v.a)) / v.k; assert.ok(px > -.01 && py > -.01 && px < iw + .01 && py < ih + .01, [iw, ih, turn, zoom, x, px, py].join()); } }
  const j = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]), d = new Uint8Array(await (await dots(new Blob([j]))).arrayBuffer()); assert.deepEqual([...d.slice(13, 18)], [1, 1, 44, 1, 44]);
});
test('a recording picks a format this browser has', () => {
  assert.equal(kind((t) => t.startsWith('video/mp4')).ext, 'mp4'); assert.equal(kind((t) => t.includes('webm')).ext, 'webm'); assert.equal(kind(() => false), null); assert.deepEqual([clock(0), clock(65999), clock(3661000)], ['0:00', '1:05', '1:01:01']);
});
