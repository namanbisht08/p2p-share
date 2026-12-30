// What every game shares: who sits at the table, whose voice is cut, and the sound buttons. Runs only in the host's
// tab: everyone else sends what they did, and is told what they may know. Each game adds its own rounds on top.
export const CLIPS = ['big', 'got', 'fail', 'many', 'wait', 'slow', 'join', 'trombone'], MAX = 10, CAMS = 4;
const COLORS = ['#d63b2f', '#2563c9', '#23774a', '#d97706', '#8a3fc4', '#0891a5', '#d1378f', '#7a5a00', '#17211c', '#7f8b84'];
const AWAY = 15000, FORGET = 60000, GAP = 2500;

export class Table {
  // out: all(m, except, soft) and one(id, m), by player id
  constructor(out, { now = Date.now, rnd = Math.random, min = 2, video = false } = {}) { Object.assign(this, { out, now, rnd, min, video, shut: false, banned: new Set(), ph: 'lobby', until: 0, seats: [], round: 0, r: null, n: 0 }); }
  pick(list) { return list[Math.floor(this.rnd() * list.length)]; }
  mix(list) { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  seat(id) { return this.seats.find((s) => s.id === id); }
  of(peer) { return this.seats.find((s) => s.peer === peer); }
  get idle() { return this.ph === 'lobby' || this.ph === 'result'; }
  plays(id) { return !!this.r && !this.idle && this.r.order.includes(id); }
  here(id) { return !!this.seat(id)?.here; }
  near(id) { const s = this.seat(id); return !!s && (s.here || this.now() - s.gone < AWAY); }   // here, or gone so briefly that they may be back

  // each game fills these in
  facts() { return {}; }   // more for everyone to know
  hello() {}               // what only this player may know, when they sit down
  moved() {}               // someone came or went
  play() {}                // a player did something
  did() { return false; }  // has this player had their say

  // key: a secret each tab makes up, so someone whose line dropped gets their own place back
  sit(peer, key, name) {
    if (typeof key !== 'string' || key.length < 8 || key.length > 64) return null;
    let s = this.seats.find((x) => x.key === key); if (this.banned.has(key) || (!s && this.shut)) return null;
    if (this.of(peer) && this.of(peer) !== s) return null;   // one place each
    if (!s) {
      if (this.seats.length >= MAX) { const old = this.seats.find((x) => !x.here && !this.plays(x.id)); if (!old) return null; this.seats.splice(this.seats.indexOf(old), 1); }
      s = { id: 'p' + this.n++, key, score: 0, mic: false, hush: false, cam: false, cut: false, heard: -1e9, c: COLORS.find((c) => !this.seats.some((x) => x.c === c)) }; this.seats.push(s);
    }
    Object.assign(s, { peer, here: true, gone: 0, name: name || s.name || 'Guest' });
    this.out.one(s.id, { t: 'you', id: s.id }); this.hello(s.id); this.tell(); return s;
  }
  people(list) {   // the room's own list changed
    let same = true;
    for (const s of this.seats) { const p = list.find((x) => x.id === s.peer), here = !!p; if (here !== s.here) { s.here = here; s.gone = here ? 0 : this.now(); if (!here) s.mic = s.cam = false; same = false; } if (p && p.name !== s.name) { s.name = p.name; same = false; } }
    if (!same) { this.moved(); this.tell(); }
  }
  view() {
    const on = !!this.r && this.ph !== 'lobby';
    return {
      t: 'game', ph: this.ph, round: this.round, shut: this.shut, left: this.until ? Math.max(0, this.until - this.now()) : 0,
      players: this.seats.map((s) => ({ id: s.id, name: s.name, c: s.c, score: s.score, here: s.here, mic: s.mic, hush: s.hush, cam: s.cam, cut: s.cut, in: on && this.r.order.includes(s.id), did: on && this.did(s.id), host: s.peer === 'h' })), ...this.facts(on),
    };
  }
  tell() { this.out.all(this.view()); }
  go(ph, ms = 0) { this.ph = ph; this.until = ms ? this.now() + ms : 0; this.tell(); }
  // who can play the next round, or null when it cannot start
  ready() { if (!this.idle) return null; this.seats = this.seats.filter((s) => this.near(s.id)); const ids = this.seats.filter((s) => s.here).map((s) => s.id); return ids.length < this.min ? null : ids; }
  tidy() { const now = this.now(), n = this.seats.length; this.seats = this.seats.filter((s) => s.here || now - s.gone < FORGET); if (this.seats.length !== n) this.tell(); }   // between rounds

  // ---------- voice and sounds ----------
  mic(id, on) { const s = this.seat(id); if (s && s.mic !== on) { s.mic = on; this.tell(); } }
  hush(id, on) { const s = this.seat(id); if (s && s.peer !== 'h' && s.hush !== on) { s.hush = on; this.tell(); } }
  // ---------- cameras, where a game has them ----------
  cam(id, on) { const s = this.seat(id); if (!this.video || !s || s.cam === on) return; if (on && (s.cut || this.seats.filter((x) => x.cam).length >= CAMS)) return this.out.one(id, { t: 'nocam' }); s.cam = on; this.tell(); }
  blind(id, on) { const s = this.seat(id); if (s && s.peer !== 'h' && s.cut !== on) { s.cut = on; if (on) s.cam = false; this.tell(); } }   // the host turns a camera off, or allows it again, but never turns one on
  note(id, to, d) { const a = this.seat(id), b = this.seat(to); if (!this.video || !a || !b?.here || a === b || !d || typeof d !== 'object' || !(d.own ? a.cam : b.cam) || JSON.stringify(d).length > 20000) return; this.out.one(to, { t: 'vid', from: id, d }); }   // two pages agreeing on a picture
  // out of the game. Nobody new gets in after that until the host says so, or they would be back through the link
  remove(id) { const s = this.seat(id); if (!s || s.peer === 'h') return null; const { peer } = s; this.banned.add(s.key); this.shut = true; Object.assign(s, { here: false, gone: -1e9, mic: false, cam: false, peer: '' }); this.moved(); if (this.idle) this.seats = this.seats.filter((x) => x !== s); this.tell(); return peer; }
  door(open) { this.shut = !open; this.tell(); }

  clip(id, k) { const s = this.seat(id), now = this.now(); if (!s || s.hush || !CLIPS.includes(k) || now - s.heard < GAP) return; s.heard = now; this.out.all({ t: 'clip', k, by: id }); }

  // everything a guest may send
  hear(peer, m) {
    if (m.t === 'sit') return this.sit(peer, m.key, typeof m.name === 'string' ? m.name : ''); const id = this.of(peer)?.id; if (!id) return;
    if (m.t === 'mic') this.mic(id, m.on === true); else if (m.t === 'clip') this.clip(id, m.k); else if (m.t === 'cam') this.cam(id, m.on === true); else if (m.t === 'vid') this.note(id, m.to, m.d); else this.play(id, m);
  }
}
