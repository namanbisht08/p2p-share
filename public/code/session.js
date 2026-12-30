// Ties the shared text to the editor and the room.
// Messages: op (an edit; from a guest with the revision it was made at), ack, lang and cur (a caret).
import { toast } from '../shared/ui.js';
import { Doc } from './doc.js';
import { guess } from './detect.js';
import { LANGS } from './languages.js';
import { MAX_TEXT, diff, move, valid } from './ot.js';

export class Session {
  constructor(editor, changed) { this.doc = new Doc(); this.editor = editor; this.room = null; this.changed = changed; this.held = []; this.lang = 'text'; this.auto = true; this.sentAt = 0; }
  // ---------- yours ----------
  edited() {
    const now = this.editor.value, { doc, room } = this; if (now === doc.text) return;
    if (!room.canEdit) return this.show(); if (now.length > MAX_TEXT) { toast('That is too long: a page holds 200,000 characters.'); return this.show(); }
    const op = diff(doc.text, now); doc.local(op); this.pass(op); clearTimeout(this.look); this.look = setTimeout(() => this.detect(), 250);
  }
  step(kind) { if (!this.room.canEdit) return; const { doc } = this, op = doc.step(kind); if (op) { this.pass(op); if (op.lang) { doc[kind === 'undo' ? 'redo' : 'undo'].at(-1).lang = [this.lang, this.auto]; this.setLang(op.lang[0], false, op.lang[1]); } let at = 0; for (const x of op) if (x > 0 && at === 0 && op[0] === x) at = x; else if (typeof x === 'string') { at += x.length; break; } this.editor.box.setSelectionRange(at, at); } }
  // a change of text that also changes the language: both come back with one undo
  swap(lang, run) { const { doc } = this, was = [this.lang, this.auto]; doc.at = 0; run(); doc.at = 0; const op = doc.undo.at(-1); if (op && lang && lang !== was[0]) { op.lang = was; this.setLang(lang); } return op; }
  pass(op) {
    const { doc, room } = this; for (const c of this.editor.carets.values()) c.pos = move(c.pos, op);
    if (room.role === 'host') { doc.record(op); room.send({ t: 'op', op }); } else if (room.role === 'guest') this.up(doc.queue(op)); this.show();
  }
  up(op) { if (op) this.room.send({ t: 'op', rev: this.doc.rev, op }); }
  detect() { if (!this.auto || !this.room.canEdit) return; const id = guess(this.doc.text, this.lang); if (id !== this.lang) this.setLang(id, false, true); }
  setLang(id, quiet, auto = false) { if (!Object.hasOwn(LANGS, id)) return; this.lang = id; this.auto = auto; this.editor.setLang(id); if (!quiet) this.room.send({ t: 'lang', v: id, a: auto ? 1 : 0 }); this.changed(); }
  caret(pos) { const now = performance.now(); clearTimeout(this.later); if (!this.room.role) return; if (now - this.sentAt < 60) { this.later = setTimeout(() => this.caret(this.editor.box.selectionStart), 70); return; } this.sentAt = now; this.room.send({ t: 'cur', p: pos }, { soft: true }); }
  show(by) { this.editor.show(this.doc.text, by); this.changed(); }
  // ---------- theirs ----------
  // while a word is being composed (many phone keyboards, and languages such as Hindi or Japanese) the box must not change under it
  hear(m, from) { if (this.editor.composing) this.held.push([m, from]); else this.take(m, from); }
  free() { for (const [m, from] of this.held.splice(0)) this.take(m, from); }
  take(m, from) {
    const { doc, room, editor } = this, host = room.role === 'host';
    if (m.t === 'cur') { if (!Number.isSafeInteger(m.p) || m.p < 0) return; if (host && room.calm(from)) room.send({ t: 'cur', p: m.p, by: from }, { except: from, soft: true }); this.mark(host ? from : m.by || 'h', m.p); return; }
    if (host && room.lock) return room.resync(from);
    if (m.t === 'lang') { if (!Object.hasOwn(LANGS, m.v)) return; this.setLang(m.v, true, m.a === 1); if (host) room.send({ t: 'lang', v: m.v, a: m.a === 1 ? 1 : 0 }, { except: from }); return; }
    if (m.t !== 'op' && m.t !== 'ack') return; let op;
    try { if (host) op = doc.place(m.op, m.rev); else if (m.t === 'ack') return this.up(doc.acked()); else { if (!valid(m.op)) throw new Error('bad edit'); op = doc.incoming(m.op); } }
    catch { return host ? room.resync(from) : room.again('Catching up with the room'); }   // never guess: take a fresh copy
    if (host) { room.send({ t: 'op', op }, { except: from }); room.send1(from, { t: 'ack' }); }
    for (const c of editor.carets.values()) c.pos = move(c.pos, op); this.show((p) => move(p, op));
  }
  mark(id, pos) { const p = this.room.people.find((x) => x.id === id); if (!p || id === this.room.me) return; this.editor.carets.set(id, { pos, name: p.name, color: p.c }); this.editor.draw(); }
  people() { const here = new Map(this.room.people.map((p) => [p.id, p])); for (const [id, c] of this.editor.carets) { const p = here.get(id); if (p) { c.name = p.name; c.color = p.c; } else this.editor.carets.delete(id); } this.editor.box.readOnly = !this.room.canEdit; this.editor.draw(); }
  snapshot() { return { text: this.doc.text, rev: this.doc.rev, lang: this.lang, auto: this.auto }; }
  load(d) { this.held = []; const text = typeof d?.text === 'string' ? d.text.slice(0, MAX_TEXT) : ''; this.doc.reset(text, Number.isSafeInteger(d?.rev) ? d.rev : 0); this.setLang(d?.lang, true, d?.auto === true); const n = text.length; this.show((p) => Math.min(p, n)); }
}
