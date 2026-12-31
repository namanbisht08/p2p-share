import test from 'node:test'; import assert from 'node:assert/strict';
import { balances, cents, fromLink, okUpi, settle, toLink, upi } from '../public/split/bill.js'; import { clean, corners, shape, straight } from '../public/scan/paper.js'; import { MOST, sender, taker } from '../public/phone/parcel.js';
test('a bill always adds up, with few payments', () => {
  const p = ['a', 'b', 'c', 'd', 'e'], spent = Array.from({ length: 40 }, (_, i) => ({ paid: p[i % 5], amount: 1 + (i * 7919) % 99991, among: p.filter((_, k) => (i >> k) % 2 === 0 || k === i % 5) })), has = balances(p, spent), pays = settle(balances(p, spent));
  assert.equal([...has.values()].reduce((a, b) => a + b, 0), 0); assert.ok(pays.length < p.length); for (const x of pays) { assert.ok(x.amount > 0); has.set(x.from, has.get(x.from) + x.amount); has.set(x.to, has.get(x.to) - x.amount); } assert.ok([...has.values()].every((v) => v === 0));
  assert.deepEqual(settle(balances(['a', 'b', 'c'], [{ paid: 'a', amount: 30000, among: ['a', 'b', 'c'] }])).map((x) => x.amount), [10000, 10000]);
  const odd = balances(['a', 'b', 'c'], [100, 100, 100].map((amount) => ({ paid: 'a', amount, among: ['a', 'b', 'c'] }))); assert.deepEqual([odd.get('b'), odd.get('c')], [-100, -100]);   // the spare paisa goes round
  assert.deepEqual([cents('1,250.50'), cents('.5'), cents('12.'), cents('1.234'), cents('-5'), cents('abc'), cents('')], [125050, 50, 1200, 0, 0, 0, 0]);
});
test('a bill travels in a link, and a bad link is refused', () => {
  const b = { title: 'गोवा trip', money: '₹', people: [{ id: 'p0', name: 'Asha', upi: 'asha@okaxis' }, { id: 'p1', name: 'रोहन', upi: '' }], spent: [{ what: 'Dinner', amount: 125050, paid: 'p1', among: ['p0', 'p1'] }] };
  assert.deepEqual(fromLink(toLink(b)), b); for (const s of ['', '%%%', btoa('[1]'), btoa('[2,"",0,[],[]]'), btoa('{"a":1}')]) assert.equal(fromLink(s), null);
  const odd = fromLink(btoa(JSON.stringify([1, 5, 99, [['x', 'javascript:alert(1)']], [['y', -4, 9, [7, 0, 0]]]]))); assert.deepEqual([odd.title, odd.money, odd.people[0].upi, odd.spent[0]], ['', '₹', '', { what: 'y', amount: 0, paid: 'p0', among: ['p0'] }]);
  assert.ok(okUpi('ravi.k-1@okaxis') && !okUpi('ravi') && !okUpi('a b@c') && !okUpi('ravi@ok&am=1')); assert.equal(upi({ to: 'a.b@ok', name: 'A & B', amount: 1205, note: 'x' }), 'upi://pay?pa=a.b@ok&pn=A%20%26%20B&am=12.05&cu=INR&tn=x');
});
// a pale sheet with a dark square near its top left corner, lying askew on a dark table, half of it in shadow
const Q = [[60, 40], [250, 70], [230, 290], [40, 250]], inside = (x, y, q) => q.every(([a, b], i) => { const [c, d] = q[(i + 1) % 4]; return (c - a) * (y - b) - (d - b) * (x - a) >= 0; });
const photo = () => { const w = 300, h = 330, data = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = inside(x, y, Q) ? (Math.hypot(x - 90, y - 80) < 12 ? 30 : 220) * (1 - y / 1000) : 45; data.set([v, v, v, 255], (y * w + x) * 4); } return { data, width: w, height: h }; };
test('finds the sheet, pulls it straight and takes the shadow away', () => {
  const im = photo(), q = corners(im); assert.ok(q, 'found'); q.forEach(([x, y], i) => assert.ok(Math.hypot(x * 300 - Q[i][0], y * 330 - Q[i][1]) < 4, `corner ${i}: ${x * 300},${y * 330}`));
  const [W, H] = shape(q, 300, 330, 1000), out = clean(straight(im, q, W, H)), at = (x, y) => out.data[(Math.round(y * H) * W + Math.round(x * W)) * 4]; assert.ok(H > W); assert.ok(at(.5, .5) > 245 && at(.9, .9) > 245 && at(.1, .95) > 245, 'paper is white'); 
  let dark = 0, left = 0; for (let y = 4; y < H - 4; y++) for (let x = 4; x < W - 4; x++) if (out.data[(y * W + x) * 4] < 90) { dark++; if (x < W / 2 && y < H / 2) left++; } assert.ok(dark > 200 && left === dark, `the mark stays at the top left: ${left} of ${dark}`);
  const none = { ...im, data: im.data.map((v, i) => (i % 4 === 3 ? 255 : 100)) }; assert.equal(corners(none), null); assert.deepEqual(shape([[0, 0], [1, 0], [1, 1], [0, 1]], 1000, 1400, 700), [495, 700]);
});
test('a file crosses in pieces, in order, and a wrong one is dropped', async () => {
  const got = [], failed = [], t = taker({ begin: (f) => f, move() {}, done: (f, blob) => got.push([f, blob]), fail: (f) => failed.push(f.name) }), dc = Object.assign(new EventTarget(), { readyState: 'open', bufferedAmount: 0, send: (d) => t.hear(d) }), send = sender(dc);
  const bytes = new Uint8Array(PIECES * 65536 + 7).map((_, i) => i * 31), moved = []; await Promise.all([send(new File([bytes], 'a/b\u202e.bin', { type: 'image/png' }), (k) => moved.push(k)), send(new File([], 'empty.txt'))]);
  assert.equal(got.length, 2); assert.equal(got[0][0].name, 'ab.bin'); assert.equal(got[0][1].type, 'image/png'); assert.deepEqual(new Uint8Array(await got[0][1].arrayBuffer()), bytes); assert.equal(got[1][1].size, 0); assert.equal(moved.at(-1), 1);
  const say = (m) => t.hear(JSON.stringify(m)); say({ t: 'file', name: 'short', size: 9 }); say({ t: 'end' }); say({ t: 'file', name: 'long', size: 2 }); t.hear(new ArrayBuffer(3)); say({ t: 'end' }); say({ t: 'file', name: 'huge', size: MOST + 1 }); t.hear(new ArrayBuffer(3)); assert.deepEqual(failed, ['short', 'long']); assert.equal(got.length, 2);
  dc.readyState = 'closed'; await assert.rejects(send(new File(['x'], 'x')));
}); const PIECES = 300;
