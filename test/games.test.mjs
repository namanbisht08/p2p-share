import test from 'node:test'; import assert from 'node:assert/strict';
import { Game as Ttt, BOT, THINK, TIME as TT } from '../public/tictactoe/game.js'; import { Game as Tug, TIME as TU } from '../public/tug/game.js'; import { Game as Sketch, close, TIME as SK } from '../public/sketch/game.js'; import { Game as Chain, GRACE, TIME as CH } from '../public/chain/game.js'; import { Game as Walk, TIME as MW } from '../public/moonwalk/game.js'; import { Runner, SIZE, STEP, speed } from '../public/moonwalk/run.js';
let seed = 5; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
function table(Game, n, opt = {}) { let t = 1000; const got = {}, g = new Game({ all: (m, not) => g.seats.forEach((s) => s.id !== not && (got[s.id] ??= []).push(structuredClone(m))), one: (id, m) => (got[id] ??= []).push(structuredClone(m)) }, { now: () => t, rnd, ...opt }), ids = Array.from({ length: n }, (_, i) => (i ? 'g' + i : 'h')); for (const p of ids) g.sit(p, 'secret-key-' + p, 'N' + p); return { g, got, wait: (ms) => { t += ms; g.tick(); }, pass: (ms) => { t += ms; }, people: (l) => g.people(l.map((id) => ({ id, name: 'N' + id }))), last: (id, k) => got[id].filter((m) => m.t === k).at(-1) }; }
const line = [10, 10, 200, 200];

test('tic tac toe: turns, a win, and the winner stays', () => {
  const x = table(Ttt, 3), { g } = x; assert.ok(g.start()); const [a, b] = g.r.order, wait = g.seats.find((s) => ![a, b].includes(s.id)).id; g.put(b, 0); g.put(wait, 0); assert.ok(!g.r.cells[0]); for (const [p, i] of [[a, 0], [b, 0], [b, 3], [a, 1], [b, 4], [a, 9], [a, 2]]) g.put(p, i);
  assert.equal(g.ph, 'result'); assert.deepEqual(g.r.result.row, [0, 1, 2]); assert.equal(g.seat(a).score, 1); g.start(); assert.deepEqual([...g.r.order].sort(), [a, wait].sort());
  x.wait(TT); assert.equal(g.r.cells.filter(Boolean).length, 1);   // out of time: a square is picked
});
test('tic tac toe: Naman plays on his own, legally, to an end', () => { let wins = 0; for (let k = 0; k < 60; k++) { const x = table(Ttt, 1, { solo: true }), { g } = x; assert.ok(g.start()); for (let i = 0; g.ph === 'play' && i < 20; i++) { if (g.r.order[g.r.at] === BOT) x.wait(THINK); else g.put('p0', g.r.cells.findIndex((c) => !c)); } assert.equal(g.ph, 'result'); if (g.r.result.won === BOT) wins++; } assert.ok(wins > 20 && wins < 60, 'wins ' + wins); });
test('tug: sides are fair, taps are capped, time decides', () => {
  const x = table(Tug, 5), { g } = x; g.start(); assert.deepEqual(g.r.sides.map((s) => s.length).sort(), [2, 3]); const [l, r] = g.r.sides; g.tap(l[0], 1); assert.equal(g.r.pos, 0); x.wait(TU.ready); g.tap(l[0], 1e6); assert.ok(g.r.pos < 0 && g.r.pos > -30);
  g.r.pos = 0; for (let i = 0; i < 20; i++) { x.pass(500); for (const id of l) g.tap(id, 3); for (const id of r) g.tap(id, 3); } assert.ok(Math.abs(g.r.pos) < .001); x.pass(500); g.tap(r[0], 5); x.wait(TU.pull); assert.equal(g.r.result.won, 1); for (const id of r) assert.equal(g.seat(id).score, 1);
});
test('draw and guess: the word stays secret, quick guesses score more', () => {
  const x = table(Sketch, 4), { g } = x; g.start('mix'); const art = g.artist, [a, b, c] = g.r.order.filter((id) => id !== art), w = x.last(art, 'secret').options[1]; assert.equal(x.last(a, 'secret').options, null); g.choose(a, w); assert.equal(g.ph, 'pick'); g.choose(art, w); g.ink(a, line); g.ink(art, line, '#d63b2f'); g.ink(art, line, 'red;evil'); assert.equal(g.r.lines.length, 1);
  g.say(art, w); assert.equal(g.r.got.size, 0); g.say(a, 'nope'); assert.equal(x.last(b, 'said').text, 'nope'); x.pass(300); g.say(a, 'is it ' + w.toUpperCase() + '?'); assert.equal(g.seat(a).score, 10); assert.equal(g.seat(art).score, 3);
  for (const id of [b, c]) assert.ok(!JSON.stringify(x.got[id]).includes(`"${w}"`)); g.say(b, w.slice(0, -1) + (w.at(-1) === 'q' ? 'z' : 'q')); assert.ok(x.last(b, 'near')); assert.ok(!x.last(c, 'near')); x.pass(300); g.say(b, w); x.people(['h', 'g1', 'g2', 'g3'].filter((p) => p !== g.seat(c).peer)); assert.equal(g.ph, 'reveal'); x.wait(SK.reveal); assert.notEqual(g.artist, art); assert.equal(g.r.lines.length, 0);
  assert.ok(close('samosa', 'samoa')); assert.ok(close('bat', 'cat')); assert.ok(!close('bat', 'dog'));
  for (let i = 0; i < 40 && g.ph !== 'result'; i++) x.wait(SK.draw); assert.equal(g.ph, 'result');
});
test('draw and guess: a cleared drawing comes back once, for the artist only, and never over new lines', () => {
  const x = table(Sketch, 3), { g } = x; g.start('mix'); const art = g.artist, other = g.r.order.find((id) => id !== art); g.choose(art, x.last(art, 'secret').options[0]); g.ink(art, line); g.undo(art, true); g.undo(art, true); assert.equal(g.r.lines.length, 0);
  g.undo(other, false, true); assert.equal(g.r.lines.length, 0); g.undo(art, false, true); assert.equal(g.r.lines.length, 1); g.undo(art, true); g.ink(art, line); g.undo(art, false, true); assert.equal(g.r.lines.length, 1);
});
test('chain: everyone gets every kind of page, never their own last one', () => {
  for (const n of [3, 4, 7]) { const x = table(Chain, n), { g } = x; assert.ok(g.start()); let k = 0; while (g.working) { const { ph } = g; assert.equal(ph, ['write', 'draw', 'tell', 'draw', 'tell', 'draw'][k++]); if (k === 2) assert.equal(new Set(g.r.order.map((id) => x.last(id, 'secret').from.text)).size, n); for (const id of g.r.order) g.play(id, ph === 'draw' ? { t: 'done', on: true, lines: [{ p: line, c: 'x' }] } : { t: 'done', on: true, text: id + ' at ' + k }); }
    assert.equal(k, Math.min(n, 6)); assert.equal(g.ph, 'show'); for (const c of g.r.chains) assert.equal(new Set(c.pages.map((p) => p.by)).size, Math.min(n, 6)); g.next(g.of('g1').id); assert.equal(g.r.s, 1); let i = 0; while (g.ph === 'show' && i++ < 99) g.next(g.of('h').id); assert.equal(i, n * Math.min(n, 6)); }
  const x = table(Chain, 3), { g } = x; assert.equal(table(Chain, 2).g.start(), false); g.start(); g.draft(g.r.order[0], { text: ' hi\u202e ' }); x.wait(CH.write); assert.equal(g.ph, 'write'); x.wait(GRACE); assert.equal(g.ph, 'draw'); assert.equal(g.r.chains[0].pages[0].text, 'hi'); assert.ok(g.r.chains[1].pages[0].text); g.draft(g.r.order[0], { lines: [{ p: [1e9, 2] }] }); assert.equal(g.r.drafts.size, 0);
});
test('moonwalk: the furthest wins, and nobody can claim too much', () => {
  const x = table(Walk, 3), { g } = x; g.start(); const [a, b, c] = g.r.order; g.fell(a, 5); assert.equal(g.r.out.size, 0); x.wait(MW.ready); x.pass(10000); g.fell(a, 20); g.fell(b, 1e9); assert.ok(g.r.out.get(b) < 110); g.fell(a, 90); assert.equal(g.r.out.get(a), 20); g.fell(c, 10); assert.equal(g.ph, 'result'); assert.deepEqual(g.r.result.won, [b]); assert.equal(g.seat(b).score, 1);
  assert.ok(table(Walk, 1, { solo: true }).g.start()); assert.equal(table(Walk, 1).g.start(), false);
});
test('moonwalk: every road can be run', () => {
  for (let s = 1; s <= 300; s++) { const r = new Runner(s); while (r.t < 100 && !r.down) { const o = r.things(r.d + 2000)[r.i], v = speed(r.t); if (o && r.y === 0) { const to = o.x - r.d - SIZE[0]; if (to < v * .13 && to > 0) r.jump(); } if (r.y > 0 && r.vy < 380) r.let(); r.step(); } assert.ok(!r.down, `road ${s} at ${r.t.toFixed(1)} s, ${r.things(r.d)[r.i]?.k}`); }
  assert.equal(STEP, 1 / 120);
});
test('the host can take anyone out at any moment, and every game goes on or ends', () => {
  for (const [Game, n] of [[Ttt, 3], [Tug, 4], [Sketch, 4], [Chain, 4], [Walk, 3]]) for (let at = 0; at < 8; at++) for (let who = 1; who < n; who++) {
    const x = table(Game, n), { g } = x; g.start('mix'); for (let i = 0; i < at; i++) { x.wait(6000); if (g.ph === 'show') g.next(g.of('h').id); }
    const { id } = g.of('g' + who); assert.equal(g.remove(id), 'g' + who); assert.ok(!g.view().players.some((p) => p.id === id && (p.here || p.cam)));
    for (let i = 0; i < 200 && !g.idle; i++) { x.wait(20000); if (g.ph === 'show') g.next(g.of('h').id); } assert.equal(g.ph, 'result', Game.name + n + at + who); assert.ok(g.start('mix')); assert.ok(!g.r.order.includes(id));
  }
});
