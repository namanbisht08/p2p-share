import { apply, compose, invert, transform, valid } from './ot.js';

// one person's copy, with their own undo
export class Doc {
  constructor(text = '') { this.reset(text, 0); }
  reset(text, rev) { this.text = text; this.rev = rev; this.wait = null; this.buf = null; this.undo = []; this.redo = []; this.at = 0; this.log = []; }
  // your own edit. kind: 'undo' | 'redo' | undefined for typing
  local(op, kind, now = Date.now()) {
    const inv = invert(this.text, op); this.text = apply(this.text, op);
    if (kind === 'undo') this.redo.push(inv);
    else if (kind === 'redo') this.undo.push(inv);
    else { this.redo = [];
      if (now - this.at < 700 && this.undo.length) this.undo.push(compose(inv, this.undo.pop())); else this.undo.push(inv);   // a burst of typing is one step
      if (this.undo.length > 300) this.undo.shift(); this.at = now; }
    if (kind) this.at = 0;
  }
  // someone else's edit, already placed after yours
  other(op) {
    this.text = apply(this.text, op);
    for (const k of ['undo', 'redo']) { let o = op; for (let i = this[k].length - 1; i >= 0; i--) { const { lang } = this[k][i], [mine, next] = transform(this[k][i], o); if (lang) mine.lang = lang; this[k][i] = mine; o = next; } }
    return op;
  }
  step(kind) { const op = this[kind].pop(); if (!op) return null; this.local(op, kind); return op; }
  // guest side: one edit on its way at a time, the rest gathered up. Both return what to send, if anything.
  queue(op) { if (!this.wait) { this.wait = op; return op; } this.buf = this.buf ? compose(this.buf, op) : op; return null; }
  acked() { this.rev++; this.wait = this.buf; this.buf = null; return this.wait; }
  incoming(op) {
    this.rev++;
    if (this.wait) [op, this.wait] = transform(op, this.wait);
    if (this.buf) [op, this.buf] = transform(op, this.buf);
    return this.other(op);
  }
  // host side: put a guest's edit, made at revision rev, after everything since. Throws if it cannot be placed.
  record(op) { this.log.push(op); this.rev++; if (this.log.length > 2000) this.log.splice(0, 1000); }
  place(op, rev) {
    const first = this.rev - this.log.length;
    if (!valid(op)) throw new Error('bad edit');
    if (!Number.isSafeInteger(rev) || rev < first || rev > this.rev) throw new Error('too old');
    for (const done of this.log.slice(rev - first)) op = transform(done, op)[1];
    if (!valid(op, this.text.length)) throw new Error('bad edit');
    this.other(op); this.record(op); return op;
  }
}
