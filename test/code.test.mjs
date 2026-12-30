import test from 'node:test'; import assert from 'node:assert/strict';
import * as ot from '../public/code/ot.js'; import { LANGS, colour, langOf } from '../public/code/languages.js'; import { Doc } from '../public/code/doc.js';
let seed = 7; const rnd = (n) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
const edit = (t) => { const op = []; let i = 0; while (i < t.length) { const n = Math.min(t.length - i, 1 + rnd(6)), k = rnd(4); if (k === 0) ot.add(op, 'abcXYZ\n'.slice(rnd(4), 4 + rnd(4)) || 'q'); if (k === 1) ot.add(op, -n); else ot.add(op, n); i += n; } if (rnd(3) === 0) ot.add(op, 'end'); return op; };
// one change in one place, as people type
const typed = (t) => { const s = rnd(t.length + 1), d = Math.min(rnd(5), t.length - s); return ot.diff(t, t.slice(0, s) + 'hello\nthere'.slice(rnd(8), 8 + rnd(3)).slice(0, rnd(6)) + t.slice(s + d)); };
const text = () => Array.from({ length: rnd(30) }, () => String.fromCharCode(97 + rnd(26))).join('');

test('edits: undo, joining and rebasing agree, 5000 random cases', () => {
  for (let i = 0; i < 5000; i++) {
    const t = text(), a = edit(t), b = edit(t), ta = ot.apply(t, a);
    assert.equal(ot.apply(ta, ot.invert(t, a)), t);
    const c = edit(ta); assert.equal(ot.apply(t, ot.compose(a, c)), ot.apply(ta, c));
    const [a2, b2] = ot.transform(a, b); assert.equal(ot.apply(ta, b2), ot.apply(ot.apply(t, b), a2));
    const u = text(); assert.equal(ot.apply(t, ot.diff(t, u)), u);
    const m = ot.move(rnd(t.length + 1), a); assert.ok(m >= 0 && m <= ta.length, `${m} ${ta.length}`);
  }
});
test('undo keeps the language of a step while others type', () => {
  const d = new Doc('abc'); d.local(ot.diff('abc', 'xyz')); d.undo.at(-1).lang = ['json', true]; d.other(ot.diff('xyz', 'xyz!')); const op = d.step('undo'); assert.deepEqual(op.lang, ['json', true]); assert.equal(d.text, 'abc!');
});
test('a host and three guests typing at once, with delays and undo, all end the same', () => {
  for (let run = 0; run < 150; run++) {
    const host = new Doc('start here'), gs = [0, 1, 2].map(() => { const d = new Doc(''); d.reset('start here', 0); return { d, up: [], down: [] }; });
    const send = (g, op) => op && g.up.push({ op, rev: g.d.rev });
    const all = (op, from) => { for (const g of gs) g.down.push(g === from ? null : op); };
    const up = (g) => { const m = g.up.shift(); if (m) all(host.place(m.op, m.rev), g); };
    const down = (g) => { if (!g.down.length) return; const op = g.down.shift(); if (op) g.d.incoming(op); else send(g, g.d.acked()); };
    for (let i = 0; i < 120; i++) {
      const g = gs[rnd(3)], k = rnd(8);
      if (k < 2) { const op = typed(g.d.text); g.d.local(op, undefined, i * 400); send(g, g.d.queue(op)); }
      else if (k === 2) { const op = g.d.step(rnd(2) ? 'undo' : 'redo'); if (op) send(g, g.d.queue(op)); }
      else if (k === 3) { const op = typed(host.text); host.local(op, undefined, i * 400); host.record(op); all(op); }
      else if (k < 6) up(g); else down(g);
    }
    for (let i = 0; i < 2000; i++) for (const g of gs) { up(g); down(g); }
    for (const g of gs) assert.equal(g.d.text, host.text);
  }
});
test('edits that do not fit are refused', () => {
  for (const op of [null, 'x', [1.5], [0], [''], [{}], [5], [1e9], ['x'.repeat(ot.MAX_TEXT + 1), 3]]) assert.equal(ot.valid(op, 3), false);
  assert.equal(ot.valid([1, 'x', -2], 3), true);
  const h = new Doc('abc'); for (const [op, rev] of [[[3, 'x'], 9], [[3, 'x'], -1], [[9, 'x'], 0]]) assert.throws(() => h.place(op, rev)); assert.equal(h.text, 'abc');
});
const SRC = { js: `/* a\n b */ const x = "s\\"q" + 0x1F; f(\'y\') // end`, python: `def f(a):\n  """doc\nmore"""\n  return 'x' # c`, html: `<!-- c --><a href="x">t</a>`, css: `a { color: red; } /* c */`, json: `{"a": [1, true, "b"]}`, md: `# Title\n- one \`code\``, sql: `SELECT * FROM t -- c`, yaml: `a: "b" # c`, bash: `echo "a b" # c` };
test('colouring in steps gives the same as in one go, for every language', () => {
  for (const id of Object.keys(LANGS)) { const t = (SRC[id] || SRC.js).concat('\n').repeat(6), all = []; colour(t, id, all); if (id !== 'text') assert.ok(all.length, id);
    for (let i = 3; i < all.length; i += 3) assert.ok(all[i] >= all[i - 2], id);
    const bits = []; let at = 0; while (at < t.length) at = Math.max(colour(t, id, bits, at, at + 7), at + 0) || t.length; assert.deepEqual(bits, all, id); }
  const kinds = (id) => { const o = [], out = []; colour(SRC[id], id, o); for (let i = 0; i < o.length; i += 3) out.push(o[i + 2] + ':' + SRC[id].slice(o[i], o[i + 1])); return out; };
  assert.deepEqual(kinds('js'), ['1:/* a\n b */', '4:const', '2:"s\\"q"', '3:0x1F', '5:f', "2:'y'", '1:// end']); assert.deepEqual(kinds('json'), ['5:"a"', '3:1', '4:true', '2:"b"']);
  assert.equal(langOf('a.py'), 'python'); assert.equal(langOf('b.tsx'), 'ts'); assert.equal(langOf('x.yml'), 'yaml'); assert.equal(langOf('README'), 'text');
});
