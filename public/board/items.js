// What can be on the whiteboard, and the copy each person holds.
// Item: { id, k: kind, z: stacking order, c: colour ('' is black or white, whichever shows), w: width, p: numbers, v: text, f: filled }
// p holds x,y pairs (x,y,width for the brush); two corners for shapes and notes; one point for text.
export const PENS = ['pen', 'brush', 'mark', 'dash'], SHAPES = ['line', 'arrow', 'rect', 'oval'];
export const MAX_ITEMS = 5000, MAX_P = 6000, MAX_TOTAL = 800000, MAX_V = 2000;
const KINDS = new Set([...PENS, ...SHAPES, 'text', 'note']);
export const step = (it) => (it.k === 'brush' ? 3 : 2);
export const isPen = (it) => PENS.includes(it.k);
export const r1 = (n) => Math.round(n * 10) / 10;
const okNum = (n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 1e6;
export const okId = (s) => typeof s === 'string' && /^[a-z0-9]{1,16}$/.test(s);
export const okPts = (p, n) => Array.isArray(p) && p.length > 0 && p.length <= MAX_P && p.length % n === 0 && p.every(okNum);

// whatever arrives from someone else or from a file is rebuilt from the parts we know, or refused
export function clean(it) {
  if (!it || typeof it !== 'object' || !KINDS.has(it.k) || !okId(it.id) || !okNum(it.z) || !okNum(it.w) || it.w <= 0 || it.w > 400) return null;
  if (it.c !== '' && !(typeof it.c === 'string' && /^#[0-9a-f]{6}$/i.test(it.c))) return null;
  if (!okPts(it.p, step(it))) return null;
  if (!isPen(it) && it.p.length !== (it.k === 'text' ? 2 : 4)) return null;
  const o = { id: it.id, k: it.k, z: it.z, c: it.c, w: it.w, p: it.p.slice() };
  if (it.k === 'text' || it.k === 'note') { if (typeof it.v !== 'string' || it.v.length > MAX_V) return null; o.v = it.v; }
  if (it.f === true) o.f = true;
  return o;
}

// The items themselves. Puts and deletes go through the host in one order; until the host has answered your own
// change to an item, older news about that item is ignored, so every copy settles on the same thing.
export class Items {
  constructor() { this.map = new Map(); this.wait = new Map(); this.total = 0; this.top = 0; }
  get(id) { return this.map.get(id); }
  put(it) { const old = this.map.get(it.id); this.total += it.p.length - (old ? old.p.length : 0); this.map.set(it.id, it); this.top = Math.max(this.top, it.z); }
  del(id) { const old = this.map.get(id); if (old) { this.total -= old.p.length; this.map.delete(id); } }
  room(add, n) { return this.map.size + add <= MAX_ITEMS && this.total + n <= MAX_TOTAL; }
  sorted() { return [...this.map.values()].sort((a, b) => a.z - b.z || (a.id < b.id ? -1 : 1)); }
  load(list) { this.map.clear(); this.wait.clear(); this.total = this.top = 0; for (const x of Array.isArray(list) ? list : []) { const it = clean(x); if (it && this.room(1, it.p.length)) this.put(it); } }
  sent(ids) { for (const id of ids) this.wait.set(id, (this.wait.get(id) || 0) + 1); }
  acked(ids) { for (const id of ids) { const n = (this.wait.get(id) || 0) - 1; if (n > 0) this.wait.set(id, n); else this.wait.delete(id); } }
}
