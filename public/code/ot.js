// Shared text. An edit is a list: 5 keeps five characters, -2 deletes two, "ab" inserts.
// The host puts all edits in one order. Everyone else rebases their unsent edits onto that order, so all copies end up the same.
export const MAX_TEXT = 200000;
const str = (x) => typeof x === 'string', size = (x) => (str(x) ? x.length : Math.abs(x));

export function add(op, x) {
  if (!x) return op;
  const n = op.length, last = op[n - 1];
  if (str(x)) {
    if (str(last)) op[n - 1] += x;
    else if (last < 0) { if (str(op[n - 2])) op[n - 2] += x; else op.splice(n - 1, 0, x); }   // inserts always stand before deletes
    else op.push(x);
  } else if (n && !str(last) && last > 0 === x > 0) op[n - 1] += x;
  else op.push(x);
  return op;
}
export function apply(text, op) {
  let i = 0, out = '';
  for (const x of op) { if (str(x)) out += x; else { if (x > 0) out += text.slice(i, i + x); i += Math.abs(x); } }
  if (i !== text.length) throw new Error('edit does not fit');
  return out;
}
export function invert(text, op) {
  let i = 0; const out = [];
  for (const x of op) { if (str(x)) add(out, -x.length); else { add(out, x > 0 ? x : text.slice(i, i - x)); i += Math.abs(x); } }
  return out;
}
// reads an edit piece by piece
const reader = (op) => { let i = 0, o = 0; return {
  get cur() { return op[i]; },
  take(n) { const x = op[i], r = str(x) ? x.slice(o, o + n) : Math.sign(x) * n; o += n; if (o >= size(x)) { i++; o = 0; } return r; },
  get left() { return size(op[i]) - o; },
}; };
export function compose(a, b) {
  const A = reader(a), B = reader(b), out = [];
  for (;;) {
    if (A.cur < 0) { add(out, A.take(A.left)); continue; }
    if (str(B.cur)) { add(out, B.take(B.left)); continue; }
    if (A.cur === undefined && B.cur === undefined) return out;
    if (A.cur === undefined || B.cur === undefined) throw new Error('edits do not follow each other');
    const n = Math.min(A.left, B.left), del = B.cur < 0, ins = str(A.cur), x = A.take(n); B.take(n);
    if (!del) add(out, x); else if (!ins) add(out, -n);
  }
}
// two edits of the same text -> [a after b, b after a]. Where both insert at one spot, a's comes first.
export function transform(a, b) {
  const A = reader(a), B = reader(b), a2 = [], b2 = [];
  for (;;) {
    if (str(A.cur)) { const x = A.take(A.left); add(a2, x); add(b2, x.length); continue; }
    if (str(B.cur)) { const x = B.take(B.left); add(b2, x); add(a2, x.length); continue; }
    if (A.cur === undefined && B.cur === undefined) return [a2, b2];
    if (A.cur === undefined || B.cur === undefined) throw new Error('edits do not match');
    const n = Math.min(A.left, B.left), da = A.cur < 0, db = B.cur < 0; A.take(n); B.take(n);
    if (!da && !db) { add(a2, n); add(b2, n); } else if (da && !db) add(a2, -n); else if (db && !da) add(b2, -n);
  }
}
// where a caret ends up after an edit
export function move(pos, op) {
  let i = 0, p = pos;
  for (const x of op) {
    if (i > pos) break;
    if (str(x)) { p += x.length; } else { if (x < 0) p -= Math.min(-x, Math.max(0, pos - i)); i += Math.abs(x); }
  }
  return p;
}
// the edit that turns one text into another, when they differ in one place
export function diff(a, b) {
  let s = 0, e = 0; const m = Math.min(a.length, b.length);
  while (s < m && a.charCodeAt(s) === b.charCodeAt(s)) s++;
  while (e < m - s && a.charCodeAt(a.length - 1 - e) === b.charCodeAt(b.length - 1 - e)) e++;
  const op = []; add(op, s); add(op, b.slice(s, b.length - e)); add(op, -(a.length - s - e)); add(op, e); return op;
}
// edits from others are checked before they touch anything. Without len, only their shape is checked
export function valid(op, len) {
  if (!Array.isArray(op) || op.length > 20000) return false;
  let base = 0, out = 0;
  for (const x of op) {
    if (str(x)) { if (!x) return false; out += x.length; } else if (Number.isSafeInteger(x) && x) { base += Math.abs(x); if (x > 0) out += x; } else return false;
  }
  return (len === undefined || base === len) && out <= MAX_TEXT;
}
