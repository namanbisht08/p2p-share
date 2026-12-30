// Every change to the board goes through here: applied at once, sent on in small batches, and remembered for undo.
// Messages: put (whole items), ext (more points for a stroke being drawn), del, and ack from the host.
import { Items, MAX_P, clean, isPen, okId, okPts, step } from './items.js';

const EVERY = 35, BATCH = 60000;
export class Board {
  // room: the shared room. redraw(item): called after a change, with the item when only that one was drawn over the rest
  constructor(redraw) { this.items = new Items(); this.redraw = redraw; this.room = null; this.undos = []; this.redos = []; this.touched = new Map(); this.puts = new Map(); this.exts = new Map(); this.dels = new Set(); this.timer = 0; this.drawing = ''; this.again = false; }
  get(id) { return this.items.get(id); }

  // ---------- your own changes ----------
  mark(id) { if (!this.touched.has(id)) this.touched.set(id, this.items.get(id) || null); }
  fits(list) { return this.items.room(list.filter((i) => !this.items.get(i.id)).length, list.reduce((n, i) => n + i.p.length - (this.items.get(i.id)?.p.length || 0), 0)); }
  put(list) { for (const it of list) { this.mark(it.id); this.items.put(it); this.puts.set(it.id, it); this.exts.delete(it.id); this.dels.delete(it.id); } this.later(); this.redraw(); }
  extend(id, p) {
    const it = this.items.get(id); if (!it || it.p.length + p.length > MAX_P || !this.items.room(0, p.length)) return false;
    it.p.push(...p); this.items.total += p.length;
    if (!this.puts.has(id)) { const e = this.exts.get(id); if (e) e.push(...p); else this.exts.set(id, p.slice()); }   // a put on its way already carries these points
    this.later(); this.redraw(it); return true;
  }
  del(ids) { for (const id of ids) { if (!this.items.get(id)) continue; this.mark(id); this.items.del(id); this.puts.delete(id); this.exts.delete(id); this.dels.add(id); } this.later(); this.redraw(); }
  // one gesture is one step of undo
  commit() {
    const step = [...this.touched].map(([id, was]) => [id, was, this.items.get(id) || null]).filter(([, a, b]) => a !== b); this.touched.clear();
    if (this.again && this.items.get(this.drawing)) this.puts.set(this.drawing, this.items.get(this.drawing)); this.drawing = ''; this.again = false;
    if (step.length) { this.undos.push(step); if (this.undos.length > 200) this.undos.shift(); this.redos = []; } this.flush(); this.redraw();
  }
  cancel() { const back = [...this.touched]; this.drawing = ''; this.replay(back.map(([id, was]) => [id, was, this.items.get(id) || null]), 1); this.touched.clear(); this.flush(); }
  replay(list, i) {
    const put = [], del = [];
    for (const s of list) { const want = s[i], other = s[3 - i]; if (want && other && !this.items.get(s[0])) continue; if (want) put.push(want); else del.push(s[0]); }   // someone else deleted it since: leave it gone
    if (this.fits(put)) this.put(put); this.del(del);
  }
  undo() { const s = this.undos.pop(); if (!s) return; this.replay(s, 1); this.touched.clear(); this.redos.push(s); this.flush(); }
  redo() { const s = this.redos.pop(); if (!s) return; this.replay(s, 2); this.touched.clear(); this.undos.push(s); this.flush(); }

  // ---------- sending ----------
  later() { if (!this.timer) this.timer = setTimeout(() => this.flush(), EVERY); }
  flush() {
    clearTimeout(this.timer); this.timer = 0; const { room, puts, exts, dels } = this;
    if (room.role && room.ready) {
      const tell = (m, ids) => { if (room.role === 'guest') this.items.sent(ids); room.send(m); };
      let part = [], n = 0; const out = () => { if (part.length) tell({ t: 'put', items: part }, part.map((i) => i.id)); part = []; n = 0; };
      for (const it of puts.values()) { part.push(it); n += it.p.length + 20; if (n > BATCH) out(); } out();
      for (const [id, p] of exts) room.send({ t: 'ext', id, p });
      if (dels.size) tell({ t: 'del', ids: [...dels] }, [...dels]);
    }
    puts.clear(); exts.clear(); dels.clear();
  }

  // ---------- changes from others ----------
  mine(id) { return this.items.wait.has(id) || this.puts.has(id) || this.dels.has(id); }   // yours is still on its way to the host, and will win
  hear(m, from) {
    const { room, items } = this, host = room.role === 'host';
    if (m.t === 'ack') { if (!host && Array.isArray(m.ids)) items.acked(m.ids); return; }
    if (m.t !== 'put' && m.t !== 'ext' && m.t !== 'del') return;
    if (host && room.lock) return room.resync(from);
    // the host's own change to the same item goes out first, or it would reach the others late and undo this one
    if (host && [m.id, ...(Array.isArray(m.ids) ? m.ids : []), ...(Array.isArray(m.items) ? m.items : []).map((i) => i?.id)].some((id) => this.puts.has(id) || this.exts.has(id) || this.dels.has(id))) this.flush();
    let ids;
    if (m.t === 'put') {
      const list = (Array.isArray(m.items) ? m.items : []).map(clean).filter(Boolean); if (host && (list.length !== m.items?.length || !this.fits(list))) return room.resync(from);
      ids = list.map((i) => i.id); m = { t: 'put', items: list };
      for (const it of list) { if (it.id === this.drawing) this.again = true; else if (host || !this.mine(it.id)) items.put(it); }
      this.redraw();
    } else if (m.t === 'ext') {
      const it = okId(m.id) && items.get(m.id); if (!it || !isPen(it) || !okPts(m.p, step(it))) return;
      if (it.p.length + m.p.length > MAX_P || !items.room(0, m.p.length)) return host && room.resync(from);
      if (!host && this.mine(it.id)) return;
      it.p.push(...m.p); items.total += m.p.length; m = { t: 'ext', id: m.id, p: m.p }; this.redraw(it);
    } else {
      ids = (Array.isArray(m.ids) ? m.ids : []).filter(okId); m = { t: 'del', ids }; for (const id of ids) if (host || !this.mine(id)) items.del(id); this.redraw();
    }
    if (host) { room.send(m, { except: from }); if (ids?.length) room.send1(from, { t: 'ack', ids }); }
  }
  snapshot() { this.flush(); return { items: [...this.items.map.values()] }; }
  load(data) { this.items.load(data?.items); this.undos = []; this.redos = []; this.touched.clear(); this.puts.clear(); this.exts.clear(); this.dels.clear(); this.drawing = ''; this.again = false; this.redraw(); }
}
