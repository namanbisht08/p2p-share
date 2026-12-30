import test from 'node:test'; import assert from 'node:assert/strict';
import { Call, CAMS, MAX } from '../public/call/rules.js';
function room(n) { const all = [], one = [], lines = [], c = new Call({ all: (m) => all.push(structuredClone(m)), one: (id, m) => one.push([id, m]), line: (id) => lines.push(id) }), ids = Array.from({ length: n }, (_, i) => (i ? 'g' + i : 'h')); return { c, all, one, lines, ids, last: () => all.at(-1).list }; }
test('a call is joined by choice, and holds ten', () => {
  const x = room(MAX + 1); x.c.hear('g1', { do: 'mic', on: true }); assert.equal(x.all.length, 0); for (const id of x.ids) x.c.hear(id, { do: 'in' });
  assert.equal(x.last().length, MAX); assert.deepEqual(x.one, [['g' + MAX, { t: 'call', do: 'full' }]]); assert.ok(!x.lines.includes('g' + MAX)); x.c.hear('g1', { do: 'out' }); x.c.hear('g' + MAX, { do: 'in' }); assert.ok(x.c.of('g' + MAX)); assert.ok(!x.c.of('g1'));
});
test('four cameras, and the host can only turn things off', () => {
  const x = room(6); for (const id of x.ids) { x.c.hear(id, { do: 'in' }); x.c.hear(id, { do: 'cam', on: true }); } assert.equal(x.last().filter((p) => p.cam).length, CAMS); x.c.blind('g1', true); assert.equal(x.c.of('g1').cam, false); x.c.hear('g1', { do: 'cam', on: true }); assert.equal(x.c.of('g1').cam, false);
  x.c.blind('g1', false); assert.equal(x.c.of('g1').cam, false); x.c.hush('g2', true); assert.equal(x.last().find((p) => p.id === 'g2').hush, true); x.c.hush('h', true); assert.equal(x.c.of('h').hush, false);
});
test('notes about a picture only pass between people in the call', () => {
  const x = room(3); x.c.hear('h', { do: 'in' }); x.c.hear('g1', { do: 'in' }); x.c.hear('g1', { do: 'cam', on: true }); const d = { k: 1, own: true, sdp: {} }; x.c.hear('g1', { do: 'vid', to: 'g2', d }); x.c.hear('g2', { do: 'vid', to: 'g1', d }); x.c.hear('h', { do: 'vid', to: 'g1', d }); assert.equal(x.one.length, 0); x.c.hear('g1', { do: 'vid', to: 'h', d }); assert.equal(x.one[0][0], 'h');
  x.c.people(['h', 'g2']); assert.deepEqual(x.last().map((p) => p.id), ['h']);
});
