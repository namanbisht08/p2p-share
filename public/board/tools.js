// What the pointer does with each tool.
import { boxOf, inkOn, measure } from './paint.js';
import { cut, hit, lineH, scale, shift, touches } from './geometry.js';
import { MAX_P, MAX_V, isPen, r1 } from './items.js';
import { okTool, pointers, toolNo } from './pointers.js';
import { bounds } from './view.js';

export const SIZES = { pen: [2, 4, 8, 16], brush: [5, 10, 18, 32], mark: [12, 20, 32, 48], dash: [2, 4, 8, 12], line: [2, 4, 8, 16], arrow: [2, 4, 8, 16], rect: [2, 4, 8, 16], oval: [2, 4, 8, 16], text: [18, 28, 44, 72], note: [16, 22, 30, 42], erase: [6, 14, 28, 56] };
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b % 36).toString(36)).join('');
const TRAIL = 900;

export class Tools {
  // opt: { tool, color, size (0-3), fill, whole }. canEdit() is false while someone else is showing
  constructor(view, board, room, opt, changed) {
    Object.assign(this, { view, board, room, opt, changed, sel: new Set(), fingers: new Map(), act: null, seenPen: false, space: false, cursors: new Map(), trails: new Map(), sentAt: 0, hover: null });
    const h = view.host; view.overlay = (t, now) => this.overlay(t, now); view.moved = () => { this.placeEditor(); changed(); };
    h.addEventListener('pointerdown', (e) => this.down(e)); h.addEventListener('pointermove', (e) => this.move(e));
    for (const n of ['pointerup', 'pointercancel']) h.addEventListener(n, (e) => this.up(e, n === 'pointercancel'));
    h.addEventListener('pointerleave', () => { this.hover = null; view.redraw1(); });
    h.addEventListener('dblclick', (e) => { const it = this.pick(...view.at(e)); if (this.opt.tool === 'select' && it?.v !== undefined && room.canEdit) this.edit(it); });
    h.addEventListener('wheel', (e) => { if (e.target.tagName === 'TEXTAREA') return; e.preventDefault(); const r = h.getBoundingClientRect(), k = e.deltaMode ? 20 : 1; if (e.ctrlKey || e.metaKey) view.zoom(Math.exp(-e.deltaY * k * .01), e.clientX - r.left, e.clientY - r.top); else view.shift(-(e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * k, e.shiftKey && !e.deltaX ? 0 : -e.deltaY * k); }, { passive: false });
    h.addEventListener('contextmenu', (e) => { if (this.act) e.preventDefault(); });
  }
  get width() { return (SIZES[this.opt.tool] || SIZES.pen)[this.opt.size]; }
  set(tool) { this.finishText(); if (this.act) this.stop(false); this.opt.tool = tool; if (tool !== 'select') this.sel.clear(); this.still(); this.changed(); this.view.redraw1(); }
  pick(x, y) { const L = this.board.items.sorted(); for (let i = L.length - 1; i >= 0; i--) if (hit(L[i], x, y, 6 / this.view.s, measure)) return L[i]; return null; }
  chosen() { const out = []; for (const id of this.sel) { const it = this.board.get(id); if (it) out.push(it); else this.sel.delete(id); } return out; }

  // ---------- pointer ----------
  down(e) {
    if (e.target.tagName === 'TEXTAREA' || document.querySelector(':popover-open')) return; const { view, opt } = this, [x, y] = view.at(e);
    if (this.editor) { this.finishText(); if (opt.tool === 'text' || opt.tool === 'note') return; }
    if (e.pointerType === 'pen') this.seenPen = true;
    if (e.pointerType === 'touch') { this.fingers.set(e.pointerId, [e.clientX, e.clientY]); if (this.fingers.size === 2) { if (this.act) this.stop(true); this.act = { kind: 'pinch' }; return; } if (this.fingers.size > 2) return; }
    if (this.act || (e.pointerType === 'mouse' && e.button > 1)) return;
    view.host.setPointerCapture(e.pointerId); view.host.focus({ preventScroll: true });
    // a palm must not draw: once a stylus has been used, fingers only move the board
    const hand = opt.tool === 'hand' || this.space || e.button === 1 || (this.seenPen && e.pointerType === 'touch');
    if (hand) { this.act = { kind: 'pan', id: e.pointerId, x: e.clientX, y: e.clientY }; view.host.classList.add('grab'); return; }
    const a = { kind: opt.tool, id: e.pointerId, x, y, lx: x, ly: y }; if (opt.tool === 'laser') { this.act = a; this.point(x, y, true); return; }
    if (!this.room.canEdit) return this.changed('locked');
    this.act = a; const it = { id: newId(), k: opt.tool, z: r1(this.board.items.top + 1), c: opt.color, w: this.width };
    if (isPen(it)) { this.begin(it, x, y, e); }
    else if (opt.tool === 'erase') this.rub(x, y, x, y);
    else if (opt.tool === 'select') this.grab(x, y, e.shiftKey);
    else if (opt.tool === 'text') { e.preventDefault(); this.act = null; this.edit({ ...it, p: [r1(x), r1(y - this.width * lineH / 2)], v: '' }); }
    else if (opt.tool === 'note') { e.preventDefault(); this.act = null; this.edit({ ...it, p: [r1(x - 90), r1(y - 90), r1(x + 90), r1(y + 90)], v: '' }); }
    else { if (opt.fill && (it.k === 'rect' || it.k === 'oval')) it.f = true; a.it = it; }
  }
  move(e) {
    const { view } = this;
    if (this.fingers.has(e.pointerId)) {
      const old = this.fingers.get(e.pointerId); this.fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (this.act?.kind === 'pinch') { const o = [...this.fingers].find(([id]) => id !== e.pointerId)?.[1]; if (!o) return; const r = view.host.getBoundingClientRect(), n = [e.clientX, e.clientY], d = (p) => Math.hypot(p[0] - o[0], p[1] - o[1]) || 1; view.shift((n[0] - old[0]) / 2, (n[1] - old[1]) / 2); view.zoom(d(n) / d(old), (n[0] + o[0]) / 2 - r.left, (n[1] + o[1]) / 2 - r.top); return; }
    }
    const [x, y] = view.at(e), a = this.act; if (e.pointerType === 'mouse') { this.hover = [x, y]; if (this.opt.tool === 'erase') view.redraw1(); }
    this.point(x, y, a?.kind === 'laser'); if (!a || a.id !== e.pointerId) return;
    if (a.kind === 'pan') { view.shift(e.clientX - a.x, e.clientY - a.y); a.x = e.clientX; a.y = e.clientY; return; }
    if (!this.room.canEdit) return this.stop(true);
    if (a.stroke) { const all = e.getCoalescedEvents?.(); for (const c of all?.length ? all : [e]) this.dab(a, ...view.at(c), c); }   // every point the browser gathered since the last frame
    else if (a.kind === 'erase') { this.rub(a.lx, a.ly, x, y); a.lx = x; a.ly = y; }
    else if (a.kind === 'select') this.drag(a, x, y);
    else if (a.it) {
      let dx = x - a.x, dy = y - a.y;
      if (e.shiftKey) { if (a.kind === 'line' || a.kind === 'arrow') { const t = Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * (Math.PI / 12), l = Math.hypot(dx, dy); dx = l * Math.cos(t); dy = l * Math.sin(t); } else { const m = Math.max(Math.abs(dx), Math.abs(dy)); dx = m * (Math.sign(dx) || 1); dy = m * (Math.sign(dy) || 1); } }
      const it = { ...a.it, p: [r1(a.x), r1(a.y), r1(a.x + dx), r1(a.y + dy)] }; if (Math.hypot(dx, dy) * view.s > 3) { if (this.board.fits([it])) this.board.put([it]); else this.full(); }
    }
  }
  up(e, lost) {
    this.fingers.delete(e.pointerId); const a = this.act; if (!a) return;
    if (a.kind === 'pinch') { if (!this.fingers.size) this.act = null; return; }
    if (a.id === e.pointerId) this.stop(lost && !a.stroke);
  }
  stop(undo) {
    const a = this.act; this.act = null; this.view.host.classList.remove('grab'); if (!a || a.kind === 'pan' || a.kind === 'pinch') return;
    if (a.kind === 'laser') return this.point(a.lx, a.ly, false, true);
    if (a.box) { const b = [Math.min(a.x, a.box[0]), Math.min(a.y, a.box[1]), Math.max(a.x, a.box[0]), Math.max(a.y, a.box[1])]; for (const it of this.board.items.sorted()) if (touches(boxOf(it), b)) this.sel.add(it.id); }
    if (undo) this.board.cancel(); else this.board.commit(); this.changed();
  }
  full() { this.stop(false); this.changed('full'); }

  // ---------- pens ----------
  begin(it, x, y, e) { const a = this.act; a.stroke = it.id; a.lx = x; a.ly = y; a.w = it.k === 'brush' ? it.w * (e.pointerType === 'pen' ? Math.max(.15, e.pressure * 1.6) : .7) : 0; a.t = e.timeStamp; it.p = it.k === 'brush' ? [r1(x), r1(y), r1(a.w)] : [r1(x), r1(y)]; if (!this.board.fits([it])) return this.full(); this.board.drawing = it.id; this.board.put([it]); this.view.redraw(it); }
  dab(a, x, y, e) {
    if (this.act !== a) return; const d = Math.hypot(x - a.lx, y - a.ly); if (d * this.view.s < 1.5) return;   // closer than the eye can see
    let p = [r1(x), r1(y)];
    if (a.w) { const speed = (d * this.view.s) / Math.max(1, e.timeStamp - a.t), aim = this.width * (e.pointerType === 'pen' ? Math.max(.15, e.pressure * 1.6) : Math.max(.3, 1.15 - speed * .28)); a.w += (aim - a.w) * .25; p.push(r1(a.w)); }
    a.t = e.timeStamp; const it = this.board.get(a.stroke); if (!it) return this.stop(false);   // someone rubbed it out
    if (it.p.length + 6 > MAX_P) { const last = it.p.slice(-p.length), next = { ...it, id: newId(), z: this.board.items.top + 1, p: last }; if (!this.board.fits([next])) return this.full(); this.board.put([next]); a.stroke = this.board.drawing = next.id; }   // a very long line carries on as a new one
    if (!this.board.extend(a.stroke, p)) return this.full(); a.lx = x; a.ly = y;
  }

  // ---------- eraser ----------
  rub(ax, ay, x, y) {
    const { board, view, opt } = this, r = SIZES.erase[opt.size] / view.s, n = Math.max(1, Math.ceil(Math.hypot(x - ax, y - ay) / r)), area = [Math.min(ax, x) - r, Math.min(ay, y) - r, Math.max(ax, x) + r, Math.max(ay, y) + r];
    const gone = [], left = [];
    for (const it of board.items.map.values()) {
      if (!touches(boxOf(it), area)) continue; const whole = opt.whole || !isPen(it); let parts = [it], changed = false;
      for (let i = n === 1 ? 1 : 0; i <= n && parts.length; i++) {
        const cx = ax + ((x - ax) * i) / n, cy = ay + ((y - ay) * i) / n;
        if (whole) { if (hit(it, cx, cy, r, measure)) { parts = []; changed = true; } continue; }
        parts = parts.flatMap((q) => { const c = cut(q, cx, cy, r); if (!c) return [q]; changed = true; return c.map((p) => ({ ...it, id: newId(), p })); });
      }
      if (changed) { gone.push(it.id); left.push(...parts); }
    }
    if (!gone.length) return; if (!board.fits(left)) return this.full(); board.del(gone); if (left.length) board.put(left);
  }

  // ---------- select ----------
  handle() { const b = bounds(this.chosen()); return b && [b[2] + 6 / this.view.s, b[3] + 6 / this.view.s, b]; }
  grab(x, y, more) {
    const a = this.act, h = this.handle(); if (h && Math.hypot(x - h[0], y - h[1]) * this.view.s < 16) { a.grow = h[2]; a.from = this.chosen(); return; }
    const it = this.pick(x, y); if (it) { if (more) { if (!this.sel.delete(it.id)) this.sel.add(it.id); } else if (!this.sel.has(it.id)) this.sel = new Set([it.id]); a.from = this.chosen(); }
    else { if (!more) this.sel.clear(); a.box = [x, y]; } this.changed(); this.view.redraw1();
  }
  drag(a, x, y) {
    if (a.box) { a.box = [x, y]; this.view.redraw1(); return; } const live = a.from.filter((i) => this.board.get(i.id));
    if (a.grow) { const [ox, oy, cx, cy] = a.grow, l = Math.hypot(cx - ox, cy - oy) || 1, f = Math.max(.05, ((x - ox) * (cx - ox) + (y - oy) * (cy - oy)) / (l * l)); this.board.put(live.map((i) => scale(i, ox, oy, f))); }
    else if (a.on || Math.hypot(x - a.x, y - a.y) * this.view.s > 3) { a.on = true; this.board.put(live.map((i) => shift(i, x - a.x, y - a.y))); }
  }
  nudge(dx, dy) { const L = this.chosen(); if (!L.length) return false; this.board.put(L.map((i) => shift(i, dx / this.view.s, dy / this.view.s))); this.board.commit(); return true; }
  remove() { if (!this.sel.size) return; this.board.del([...this.sel]); this.board.commit(); this.sel.clear(); this.changed(); }
  twin() { let z = this.board.items.top; const L = this.chosen().map((i) => ({ ...shift(i, 20, 20), id: newId(), z: ++z })); if (!L.length) return; if (!this.board.fits(L)) return this.changed('full'); this.board.put(L); this.board.commit(); this.sel = new Set(L.map((i) => i.id)); this.changed(); }
  recolor(c) { const L = this.chosen(); if (L.length && this.room.canEdit) { this.board.put(L.map((i) => ({ ...i, c }))); this.board.commit(); } }

  // ---------- text ----------
  edit(it) {
    this.finishText(); const t = document.createElement('textarea'); t.value = it.v; t.maxLength = MAX_V; t.setAttribute('aria-label', it.k === 'note' ? 'Note text' : 'Text'); t.className = 'ed ' + it.k;
    this.editor = { t, it }; t.oninput = () => this.placeEditor(); t.onblur = () => this.finishText(); t.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); this.finishText(); this.view.host.focus({ preventScroll: true }); } };
    this.view.host.append(t); this.placeEditor(); t.focus({ preventScroll: true }); t.setSelectionRange(it.v.length, it.v.length);
  }
  placeEditor() {
    if (!this.editor) return; const { t, it } = this.editor, { view } = this, p = it.p, note = it.k === 'note', st = t.style, x = note ? Math.min(p[0], p[2]) : p[0], y = note ? Math.min(p[1], p[3]) : p[1];
    st.left = x * view.s + view.x + 'px'; st.top = y * view.s + view.y + 'px'; st.fontSize = Math.min(it.w, 200) * view.s + 'px'; st.color = note ? '' : it.c || inkOn(view.paper); if (note) st.background = it.c || '';
    const L = t.value.split('\n'); st.width = (note ? Math.abs(p[2] - p[0]) : Math.max(it.w, ...L.map((l) => measure(l, it.w))) + it.w) * view.s + 'px'; st.height = (note ? Math.abs(p[3] - p[1]) : L.length * it.w * lineH) * view.s + 'px'; st.padding = note ? 14 * view.s + 'px' : 0;
  }
  finishText() {
    const ed = this.editor; if (!ed) return; this.editor = null; const v = ed.t.value.trimEnd(), old = this.board.get(ed.it.id); ed.t.remove();
    if (this.room.canEdit && v !== ed.it.v) { if (!v && old) this.board.del([ed.it.id]); else if (v) { const it = { ...(old || ed.it), v }; if (this.board.fits([it])) this.board.put([it]); else this.changed('full'); } this.board.commit(); }
    else if (ed.it.k === 'note' && !old && this.room.canEdit && this.board.fits([ed.it])) { this.board.put([{ ...ed.it, v }]); this.board.commit(); }   // an empty note is still a note
    if (this.opt.tool === 'text' || this.opt.tool === 'note') this.set('select'); this.view.redraw1();
  }

  // ---------- cursors and the laser ----------
  point(x, y, laser, last) {
    const now = performance.now(), a = this.act; if (a?.kind === 'laser') { a.lx = x; a.ly = y; }
    if (laser) { this.glow(this.room.me || 'me', x, y, now); }
    this.last = [x, y]; if (!this.room.role) return; clearTimeout(this.rest); if (!last) this.rest = setTimeout(() => this.still(), 400);   // where it came to rest, which the limits below may have skipped
    if (last || now - this.sentAt > 45) { this.sentAt = now; this.room.send({ t: 'cur', x: r1(x), y: r1(y), l: laser ? 1 : 0, k: toolNo(this.opt.tool) }, { soft: true }); }
  }
  // the same place again: another tool, or somebody new who has not seen you yet
  still() { if (this.last) this.point(...this.last, this.act?.kind === 'laser', true); }
  glow(id, x, y, now) { const t = this.trails.get(id) || []; t.push([x, y, now]); if (t.length > 200) t.shift(); this.trails.set(id, t); this.view.redraw1(); }
  hear(m, from) {
    const host = this.room.role === 'host', id = host ? from : m.by; if (typeof id !== 'string' && host) return; if (![m.x, m.y].every((n) => typeof n === 'number' && Math.abs(n) < 1e6)) return; if (!okTool(m.k)) m.k = -1;
    if (host && this.room.calm(from)) this.room.send({ t: 'cur', x: m.x, y: m.y, l: m.l ? 1 : 0, k: m.k, by: id }, { except: from, soft: true });
    const who = id || 'h', now = performance.now(); this.cursors.set(who, [m.x, m.y, now, m.k]); clearTimeout(this.dim); this.dim = setTimeout(() => this.view.redraw1(), 15100); if (m.l) this.glow(who, m.x, m.y, now); this.view.redraw1();
  }
  overlay(t, now) {
    const { view } = this, u = 1 / view.s; let busy = false;
    for (const [id, L] of this.trails) { while (L.length && now - L[0][2] > TRAIL) L.shift(); if (!L.length) { this.trails.delete(id); continue; } busy = true; t.lineCap = 'round'; t.strokeStyle = '#e5332a'; t.fillStyle = '#e5332a';
      for (let i = 1; i < L.length; i++) { const k = 1 - (now - L[i][2]) / TRAIL; t.lineWidth = 6 * u * k; t.globalAlpha = k; t.beginPath(); t.moveTo(L[i - 1][0], L[i - 1][1]); t.lineTo(L[i][0], L[i][1]); t.stroke(); } const e = L[L.length - 1]; t.globalAlpha = 1; t.beginPath(); t.arc(e[0], e[1], 5 * u, 0, 7); t.fill(); }
    if (this.opt.tool === 'select') { const h = this.handle(); if (h) { const b = h[2]; t.strokeStyle = '#23774a'; t.lineWidth = 1.5 * u; t.strokeRect(b[0] - 6 * u, b[1] - 6 * u, b[2] - b[0] + 12 * u, b[3] - b[1] + 12 * u); if (this.room.canEdit) { t.fillStyle = '#fff'; t.fillRect(h[0] - 6 * u, h[1] - 6 * u, 12 * u, 12 * u); t.strokeRect(h[0] - 6 * u, h[1] - 6 * u, 12 * u, 12 * u); } }
      const a = this.act; if (a?.box) { t.fillStyle = 'rgba(35,119,74,.12)'; t.strokeStyle = '#23774a'; t.lineWidth = u; const r = [a.x, a.y, a.box[0] - a.x, a.box[1] - a.y]; t.fillRect(...r); t.strokeRect(...r); } }
    if (this.opt.tool === 'erase' && this.hover) { t.strokeStyle = '#7f8b84'; t.lineWidth = 1.5 * u; t.beginPath(); t.arc(this.hover[0], this.hover[1], SIZES.erase[this.opt.size] * u, 0, 7); t.stroke(); }
    pointers(t, view, this.room.people, this.room.me, this.cursors, now);
    return busy;
  }
}
