import test from 'node:test'; import assert from 'node:assert/strict';
import * as items from '../public/board/items.js'; import * as geometry from '../public/board/geometry.js';
const bc = { ...items, ...geometry };
let seed = 7; const rnd = (n) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
const m = (t, s) => t.length * s * .5, pen = (p, k = 'pen') => ({ id: 'a', k, z: 1, c: '', w: 2, p });
test('eraser cuts a stroke exactly and leaves the rest', () => {
  assert.deepEqual(bc.cut(pen([0, 0, 100, 0]), 50, 0, 9), [[0, 0, 40, 0], [60, 0, 100, 0]]);
  assert.equal(bc.cut(pen([0, 0, 100, 0]), 50, 40, 9), null);
  assert.deepEqual(bc.cut(pen([0, 0, 100, 0]), 0, 0, 9), [[10, 0, 100, 0]]);
  assert.deepEqual(bc.cut(pen([0, 0, 5, 0]), 2, 0, 30), []);
  assert.deepEqual(bc.cut(pen([5, 5]), 5, 5, 1), []);
  assert.deepEqual(bc.cut(pen([0, 0, 2, 100, 0, 4], 'brush'), 50, 0, 9), [[0, 0, 2, 40, 0, 2.8], [60, 0, 3.2, 100, 0, 4]]);
  for (let i = 0; i < 3000; i++) {   // nothing left may lie under the eraser
    const p = Array.from({ length: 2 * (2 + rnd(8)) }, () => rnd(200)), x = rnd(200), y = rnd(200), r = 5 + rnd(20);
    for (const q of bc.cut(pen(p), x, y, r) || []) for (let j = 2; j < q.length; j += 2) assert.ok(bc.segDist(x, y, q[j - 2], q[j - 1], q[j], q[j + 1]) > r + 1 - .3);
  }
});
test('picking, moving and growing', () => {
  const s = (k, p, f) => ({ id: 'a', k, z: 1, c: '', w: 2, p, f });
  assert.ok(!bc.hit(s('rect', [0, 0, 100, 100]), 50, 50, 4, m)); assert.ok(bc.hit(s('rect', [0, 0, 100, 100], true), 50, 50, 4, m)); assert.ok(bc.hit(s('rect', [100, 100, 0, 0]), 0, 50, 4, m));
  assert.ok(bc.hit(s('oval', [0, 0, 100, 60]), 100, 30, 4, m)); assert.ok(!bc.hit(s('oval', [0, 0, 100, 60]), 50, 30, 4, m)); assert.ok(!bc.hit(s('oval', [0, 0, 100, 60]), 2, 2, 4, m));
  assert.deepEqual(bc.shift(pen([0, 0, 5], 'brush'), 3, 4).p, [3, 4, 5]); assert.deepEqual(bc.scale(pen([10, 10, 20, 20]), 10, 10, 2).p, [10, 10, 30, 30]);
});
test('items from others are checked', () => {
  const ok = { id: 'a1', k: 'pen', z: 1, c: '#ff0000', w: 2, p: [1, 2], evil: 1 };
  assert.deepEqual(bc.clean(ok), { id: 'a1', k: 'pen', z: 1, c: '#ff0000', w: 2, p: [1, 2] });
  for (const bad of [{ k: 'img' }, { id: '<b>' }, { z: NaN }, { w: 0 }, { c: 'url(x)' }, { p: [1] }, { p: [1, Infinity] }, { p: [] }, { p: [1, '2'] }, { k: 'rect' }, { k: 'text' }, { k: 'text', v: 'x'.repeat(2001) }]) assert.equal(bc.clean({ ...ok, ...bad }), null, JSON.stringify(bad));
  assert.equal(bc.clean(null), null);
});

test('two people changing the same item settle on the host\'s version', () => {
  const at = (x) => ({ id: 'a', k: 'line', z: 1, c: '', w: 2, p: [x, 0, 9, 9] }), A = new bc.Items(), B = new bc.Items();
  const hear = (I, it) => { if (!I.wait.has(it.id)) I.put(it); };
  A.put(at(1)); A.sent(['a']); B.put(at(2)); B.sent(['a']);      // the host hears A first, then B
  A.acked(['a']); hear(B, at(1)); hear(A, at(2)); B.acked(['a']);
  assert.equal(A.get('a').p[0], 2); assert.equal(B.get('a').p[0], 2); assert.equal(A.total, 4);
});

test('board room: whatever order things arrive in, every copy ends the same', async () => {
  const { Board } = await import('../public/board/store.js'); let seed = 7; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let round = 0; round < 300; round++) {
    // a host and two guests, with messages held back by hand so that they cross on the way
    const wires = {}, sides = {}, push = (from, to, m) => (wires[from + to] ??= []).push(JSON.stringify(m));
    for (const me of ['h', 'a', 'b']) {
      const b = (sides[me] = new Board(() => {})); b.later = () => {};
      b.room = me === 'h' ? { role: 'host', ready: true, send: (m, o = {}) => ['a', 'b'].forEach((g) => g !== o.except && push('h', g, m)), send1: (g, m) => push('h', g, m), resync: (g) => push('h', g, { t: 'state', data: b.snapshot() }) } : { role: 'guest', ready: true, send: (m) => push(me, 'h', m) };
      b.items.load([1, 2, 3].map((i) => ({ id: 'x' + i, k: 'line', z: i, c: '', w: 4, p: [i, i, 9, 9] })));
    }
    const deliver = (w) => { const m = JSON.parse(wires[w].shift()), to = sides[w[1]]; if (m.t === 'state') to.load(m.data); else to.hear(m, w[0]); }, waiting = () => Object.keys(wires).filter((w) => wires[w].length);
    for (let n = 0; n < 40; n++) {
      const who = ['h', 'a', 'b'][rnd(3)], b = sides[who], id = 'x' + (1 + rnd(3)), k = rnd(6), w = waiting();
      if (k < 2) b.put([{ id, k: 'line', z: 1, c: '', w: 4, p: [round, n, rnd(99), 5] }]); else if (k === 2) b.del([id]); else if (k === 3) b.flush(); else if (w.length) deliver(w[rnd(w.length)]);
    }
    do { for (const s of Object.values(sides)) s.flush(); for (const w of waiting()) deliver(w); } while (waiting().length);
    const see = (b) => JSON.stringify(b.items.sorted()); assert.equal(see(sides.a), see(sides.h), 'round ' + round); assert.equal(see(sides.b), see(sides.h), 'round ' + round);
  }
});
