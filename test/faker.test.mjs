import test from 'node:test'; import assert from 'node:assert/strict';
import { Game, TIME } from '../public/faker/game.js'; import { MAX } from '../public/party/table.js'; import { Channel, LIMIT } from '../public/walkie/channel.js'; import { PACKS, groups } from '../public/party/words.js';
let seed = 5; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
function table(n) {
  let t = 1000; const got = {}, g = new Game({ all: (m, not) => g.seats.forEach((s) => s.id !== not && (got[s.id] ??= []).push(structuredClone(m))), one: (id, m) => (got[id] ??= []).push(structuredClone(m)) }, { now: () => t, rnd });
  const people = (ids) => g.people(ids.map((i) => ({ id: i, name: 'N' + i }))), all = Array.from({ length: n }, (_, i) => (i ? 'g' + i : 'h')); for (const p of all) g.sit(p, 'secret-key-' + p, 'N' + p);
  return { g, got, all, people, wait: (ms) => { t += ms; g.tick(); }, last: (id, k) => got[id].filter((m) => m.t === k).at(-1) };
}
const line = [10, 10, 200, 200], draw = (g) => { const id = g.r.order[g.r.at % g.r.order.length]; g.ink(id, line); g.lift(id); };
const toVote = (x) => { x.wait(TIME.look); while (x.g.ph === 'draw') draw(x.g); };
test('only the faker is kept in the dark, and nobody else can find out', () => {
  const x = table(5); assert.ok(x.g.start('mix')); const { r } = x.g;
  for (const s of x.g.seats) { const m = x.last(s.id, 'secret'); assert.equal(m.word, s.id === r.faker ? '' : r.word); assert.equal(m.faker, s.id === r.faker); }
  toVote(x); assert.equal(x.g.ph, 'vote'); assert.equal(r.lines.length, 10);
  const open = JSON.stringify(Object.values(x.got).flat().filter((m) => m.t !== 'secret')); assert.ok(!open.includes(`"${r.word}"`)); assert.ok(!open.includes('"faker"'));
  assert.ok(!JSON.stringify(x.got[r.faker]).includes(`"${r.word}"`));
});
test('caught, let go, and guessed: who gets the points', () => {
  const play = (votes, guess) => { const x = table(4); x.g.start('desi'); toVote(x); const { r } = x.g, f = r.faker, others = r.order.filter((i) => i !== f); votes(x.g, f, others); if (x.g.ph === 'guess') x.g.guess(f, guess === 'right' ? r.word : r.options.find((w) => w !== r.word)); assert.equal(x.g.ph, 'result'); return [x.g.seat(f).score, x.g.seat(others[0]).score, r.result.caught]; };
  const all = (g, f, o) => { o.forEach((i) => g.vote(i, f)); g.vote(f, o[0]); }, tie = (g, f, o) => { g.vote(o[0], f); g.vote(o[1], f); g.vote(o[2], o[0]); g.vote(f, o[0]); };
  assert.deepEqual(play(all, 'wrong'), [0, 1, true]); assert.deepEqual(play(all, 'right'), [2, 0, true]); assert.deepEqual(play(tie), [2, 0, false]);
});
test('only the right person at the right time', () => {
  const x = table(4), { g } = x; g.start('mix'); const [a, b, c] = g.r.order; g.ink(a, line); assert.equal(g.r.lines.length, 0); g.vote(a, b); x.wait(TIME.look);
  g.ink(b, line); g.lift(b); assert.equal(g.r.lines.length, 0); for (const bad of [[1], [NaN, 1], [-5, 1], [900, 1], 'x', null]) g.ink(a, bad); assert.equal(g.r.lines.length, 0);
  g.ink(a, [5, 5, 6, 6]); g.lift(a); assert.equal(g.r.at, 0, 'a dot is not a turn'); assert.equal(g.r.lines.length, 0); g.ink(a, line); x.wait(TIME.draw); assert.equal(g.r.at, 1, 'time runs out'); assert.equal(g.r.lines.length, 1);
  while (g.ph === 'draw') draw(g); g.vote(a, a); g.vote(a, 'nobody'); assert.equal(g.r.votes.size, 0); g.vote(a, c); g.vote(a, b); assert.equal(g.r.votes.get(a), b); g.guess(g.r.faker, g.r.word); assert.equal(g.ph, 'vote'); x.wait(TIME.vote); assert.notEqual(g.ph, 'vote');
  for (const m of [{ t: 'ink' }, { t: 'vote' }, { t: 'guess', word: {} }, { t: 'sit' }, { t: 'clip', k: '../x' }, { t: 'zz' }]) { g.hear('stranger', m); g.hear('g1', m); }
});
test('people drop out and come back', () => {
  const x = table(4), { g } = x; assert.equal(table(1).g.start('mix'), false); g.start('mix'); x.wait(TIME.look);
  const out = g.seats.find((s) => s.id !== g.r.faker && s.peer !== 'h'), keep = x.all.filter((p) => p !== out.peer); x.people(keep); const n = g.r.order.indexOf(out.id); for (let i = 0; i < 6 && g.ph === 'draw'; i++) { assert.ok(g.r.at % 4 !== n || i === 0); if (g.r.at % 4 === n) x.wait(TIME.draw > 14000 ? 100 : 0), g.done(); else draw(g); }
  g.sit('newpeer', 'secret-key-' + out.peer, 'Back'); assert.equal(g.seats.length, 4); assert.equal(x.last(out.id, 'secret').word, g.r.word);
  x.people([...keep, 'newpeer'].filter((p) => p !== g.seat(g.r.faker).peer)); x.wait(16000); assert.equal(g.ph, 'result'); assert.ok(g.r.result.off); assert.ok(g.seats.every((s) => s.score === 0));
  const full = table(MAX); assert.equal(full.g.sit('one-more', 'secret-key-more', 'X'), null); assert.equal(new Set(full.g.seats.map((s) => s.c)).size, MAX);
});
test('a muted player cannot set off sounds, and nobody can flood them', () => {
  const x = table(3), { g } = x, n = () => x.got.p0.filter((m) => m.t === 'clip').length; g.hear('g1', { t: 'clip', k: 'got' }); g.hear('g1', { t: 'clip', k: 'got' }); assert.equal(n(), 1); g.hush('p1', true); x.wait(5000); g.hear('g1', { t: 'clip', k: 'got' }); assert.equal(n(), 1); g.hush('p0', true); assert.equal(g.seat('p0').hush, false);
});
test('two players: one draws, one guesses, and they take turns', () => {
  const x = table(2), { g } = x; g.start('mix'); const { r } = g, a = r.artist, b = r.faker; assert.equal(x.last(a, 'secret').word, r.word); assert.deepEqual([x.last(b, 'secret').word, x.last(b, 'secret').faker], ['', false]);
  x.wait(TIME.look); g.ink(b, line); assert.equal(r.lines.length, 0); g.ink(a, line); g.lift(a); assert.equal(g.ph, 'guess'); assert.equal(x.last(b, 'secret').options.length, 8); assert.equal(x.last(a, 'secret').options, null); g.guess(a, r.word); g.more(a); assert.equal(g.ph, 'guess');
  g.more(b); assert.equal(g.ph, 'draw'); assert.ok(!JSON.stringify(x.got[b].filter((m) => m.t !== 'secret')).includes(`"${r.word}"`)); g.ink(a, line); g.lift(a); g.guess(b, r.word); assert.deepEqual(g.seats.map((s) => s.score), [4, 4]); assert.equal(g.r.result.lines, 2);
  g.start('mix'); assert.equal(g.r.artist, b); x.wait(TIME.look); for (let i = 0; i < 5; i++) { assert.equal(g.ph, 'draw'); draw({ r: { order: [b], at: 0 }, ink: g.ink.bind(g), lift: g.lift.bind(g) }); g.more(g.r.faker); if (i === 4) assert.equal(g.ph, 'guess'); } x.wait(TIME.pick); assert.equal(g.ph, 'result'); assert.equal(g.r.result.won, false); assert.deepEqual(g.seats.map((s) => s.score), [4, 4]);
  g.sit('g9', 'secret-key-g9', 'Third'); g.start('mix'); assert.equal(g.r.duo, false); assert.equal(g.r.order.length, 3);
});
test('walkie-talkie: one at a time', () => {
  let t = 0; const c = new Channel(() => {}, () => t); c.hear('a', { t: 'ask' }); assert.equal(c.floor, ''); for (const id of ['h', 'a', 'b']) c.hear(id, { t: 'in' }); c.hear('a', { t: 'ask' }); c.hear('b', { t: 'ask' }); c.hear('b', { t: 'over' }); assert.equal(c.floor, 'a');
  t = LIMIT - 1; c.tick(); assert.equal(c.floor, 'a'); t++; c.tick(); assert.equal(c.floor, ''); c.hear('b', { t: 'ask' }); c.people(['h', 'a']); assert.equal(c.floor, ''); assert.deepEqual(c.inn, ['h', 'a']);
});
test('cameras: four at most, the host can only turn them off, and removed means out', () => {
  const x = table(6), { g } = x, [h, a, b, c, d, e] = g.seats.map((s) => s.id), on = () => g.seats.filter((s) => s.cam).map((s) => s.id); g.hear('h', { t: 'cam', on: true }); assert.deepEqual(on(), []);   // off unless the game has them
  g.video = true; for (const id of ['h', 'g1', 'g2', 'g3', 'g4']) g.hear(id, { t: 'cam', on: true }); assert.deepEqual(on(), [h, a, b, c]); assert.ok(x.last(d, 'nocam')); g.blind(a, true); g.hear('g1', { t: 'cam', on: true }); assert.ok(!g.seat(a).cam); g.blind(a, false); assert.ok(!g.seat(a).cam); g.hear('g4', { t: 'cam', on: true }); assert.ok(g.seat(d).cam);
  g.hear('g2', { t: 'vid', to: e, d: { k: 1, own: true, c: {} } }); assert.equal(x.last(e, 'vid').from, b); x.got[e] = []; g.hear('g1', { t: 'vid', to: e, d: { k: 1, own: true } }); g.hear('g2', { t: 'vid', to: e, d: { k: 1, own: true, c: 'x'.repeat(30000) } }); assert.ok(!x.last(e, 'vid'));
  assert.equal(g.remove(h), null); assert.equal(g.remove(b), 'g2'); assert.equal(g.seats.length, 5); assert.equal(g.sit('g9', 'secret-key-g2', 'Back'), null); assert.equal(g.sit('g9', 'another-key-g9', 'New'), null); assert.ok(g.sit('g3', 'secret-key-g3', 'Ng3')); g.door(true); assert.equal(g.sit('g9', 'secret-key-g2', 'Back'), null); assert.ok(g.sit('g9', 'another-key-g9', 'New'));
});
test('words: enough in every group, none twice', () => { for (const p of Object.keys(PACKS)) for (const [cat, w] of groups(p)) { assert.ok(w.length >= 8, cat); assert.equal(new Set(w).size, w.length, cat); } const all = groups('mix').flatMap(([, w]) => w); assert.equal(new Set(all).size, all.length); });
