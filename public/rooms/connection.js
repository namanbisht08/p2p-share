// A shared room. Whoever starts it is the host: everyone connects to the host's tab, browser to browser, and the host
// passes each change on. The server only introduces the browsers, exactly as it does for files.
import { pack, unpacker } from './wire.js';

const API = '/api/', WS = location.origin.replace(/^http/, 'ws') + '/api/ws/';
const POLICY = new URLSearchParams(location.search).has('relay') ? 'relay' : 'all';   // ?relay=1 forces the relay, for testing
const COLORS = ['#23774a', '#2563c9', '#c2410c', '#8a3fc4', '#b3261e', '#0f7490', '#a3417e', '#6b5b00', '#4a5568'];
const WAITS = [500, 1500, 3000, 5000, 8000, 15000], PATIENCE = 25000;
const post = (path, body) => fetch(API + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const cleanName = (v) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').trim().slice(0, 24) : '');
async function ice(path) { try { const r = await fetch(API + path, { cache: 'no-store' }); if (r.ok) return (await r.json()).iceServers; } catch {} return [{ urls: 'stun:stun.cloudflare.com:3478' }]; }
async function pathKind(pc) {
  try {
    const st = await pc.getStats(); let pair; st.forEach((r) => { if (r.type === 'transport' && r.selectedCandidatePairId) pair = st.get(r.selectedCandidatePairId); });
    if (!pair) st.forEach((r) => { if (r.type === 'candidate-pair' && r.nominated && r.state === 'succeeded') pair = r; });
    const a = st.get(pair.localCandidateId)?.candidateType, b = st.get(pair.remoteCandidateId)?.candidateType;
    return a === 'relay' || b === 'relay' ? 'relay' : a === 'host' && b === 'host' ? 'lan' : 'net';
  } catch { return 'net'; }
}

// on: snapshot() what a newcomer needs, load(data) that snapshot at the other end, message(m, from), changed() for the
// panel and the page, and ended(why): 'closed' | 'gone' | 'left'
export class Room {
  constructor(kind, on) { this.kind = kind; this.on = on; this.name = ''; this.reset(); }
  reset() {
    clearTimeout(this.timer); clearTimeout(this.patience); this.lamp?.release().catch(() => {}); this.lamp = null;
    Object.assign(this, { role: '', id: '', key: '', code: null, codeExp: 0, me: '', people: [], lock: false, ready: false, note: '', peers: new Map(), ws: null, pc: null, dc: null, tries: 0, met: false, timer: 0, patience: 0, outbox: [] });
  }
  get link() { return location.origin + '/' + this.kind + '#' + this.id; }
  get watching() { return this.role === 'guest' && this.lock; }   // the host lets nobody else edit
  get canEdit() { return !this.role || this.role === 'host' || (this.ready && !this.lock); }
  say(note) { if (this.note !== note) { this.note = note; this.on.changed(); } }

  // ---------- both sides ----------
  // host: to everyone, or everyone but one person. guest: to the host. soft: may be dropped when the line is busy (cursors)
  send(m, { except, soft } = {}) {
    const lines = this.role === 'host' ? [...this.peers].filter(([id, p]) => p.ready && id !== except).map(([, p]) => p.dc) : this.ready ? [this.dc] : [];
    if (lines.length) { const parts = pack(m); for (const dc of lines) this.put(dc, parts, soft); }
  }
  // cursors in a big room: everyone's go to everyone, so each is passed on less often as the room fills up
  calm(id) { const p = this.peers.get(id), now = performance.now(); if (!p || now - (p.cur || 0) < this.peers.size * 6) return false; p.cur = now; return true; }
  send1(id, m, soft) { const p = this.peers.get(id); if (p?.ready) this.put(p.dc, pack(m), soft); }
  put(dc, parts, soft) { if (dc.readyState !== 'open' || (soft && dc.bufferedAmount > 65536)) return; try { for (const x of parts) dc.send(x); } catch { dc.close(); } }   // a line that is full is dropped and comes back with a fresh copy
  rename(v) { this.name = cleanName(v); if (this.role === 'host') this.roster(); else this.send({ t: 'name', v: this.name }); }
  signal(to, data) { const s = JSON.stringify({ to, data }); if (this.ws?.readyState === 1) this.ws.send(s); else this.outbox.push(s); }
  async awake() { try { if (this.role && !this.lamp) { this.lamp = await navigator.wakeLock.request('screen'); this.lamp.onrelease = () => { this.lamp = null; }; } } catch {} }
  stop(why) { const role = this.role; const { ws, pc, peers } = this; this.reset(); try { ws?.close(); pc?.close(); for (const p of peers.values()) p.pc?.close(); } catch {} if (role) this.on.ended(why, role); }

  // ---------- host ----------
  async start(lock = false) {
    const r = await post('room', { kind: this.kind }).catch(() => null);
    if (!r?.ok) throw new Error(r?.status === 429 ? 'Too many rooms and links from your network in the last hour. Try again later.' : 'Could not reach the site. Check your connection and try again.');
    const d = await r.json(); this.reset();
    Object.assign(this, { role: 'host', id: d.id, key: d.key, code: d.code, codeExp: d.codeExp, me: 'h', ready: true, lock });
    this.connectHost(); this.roster(); this.awake();
  }
  connectHost() {
    const ws = (this.ws = new WebSocket(WS + this.id + '?key=' + encodeURIComponent(this.key)));
    ws.onopen = () => { for (const s of this.outbox.splice(0)) ws.send(s); this.say(''); };
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === 'join') this.join(m.peer); else if (m.t === 'leave') { const p = this.peers.get(m.peer); if (p?.dc?.readyState !== 'open') this.drop(m.peer); } else if (m.t === 'signal') this.answer(m.from, m.data); };
    ws.onclose = async (e) => {
      if (this.ws !== ws) return; if (e.code === 4004) return this.stop('closed');
      this.say('Reconnecting. People already here can carry on.');
      const r = await fetch(API + 'room/' + this.id, { cache: 'no-store' }).catch(() => null); if (this.ws !== ws) return;
      if (r?.status === 404) return this.stop('closed');
      this.timer = setTimeout(() => this.ws === ws && this.connectHost(), 2000);
    };
  }
  async join(id) {
    if (this.peers.get(id)?.dc?.readyState === 'open') return;
    this.drop(id); const p = { ready: false, name: '', c: '' }; this.peers.set(id, p);
    const servers = await ice('ice/' + this.id + '?key=' + encodeURIComponent(this.key)); if (this.peers.get(id) !== p) return;
    const pc = (p.pc = new RTCPeerConnection({ iceServers: servers, iceTransportPolicy: POLICY })), dc = (p.dc = pc.createDataChannel('room'));
    this.on.wire?.(pc, id);   // a game adds its voice line here, before the two ends agree on what they carry
    pc.onicecandidate = (e) => { if (e.candidate) this.signal(id, { c: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') this.drop(id, p); };
    dc.onclose = () => this.drop(id, p);
    dc.onmessage = (e) => p.read(e.data);
    p.read = unpacker(4e6, (m) => {
      if (m.t === 'name') {
        p.name = cleanName(m.v);
        if (!p.ready) {   // their first message: hand over everything so far, then they are in
          const used = new Set([...this.peers.values()].map((x) => x.c)); p.n = (this.count = (this.count || 0) + 1); p.c = COLORS.slice(1).find((c) => !used.has(c)) || COLORS[1 + (p.n % 8)];
          this.put(dc, pack({ t: 'state', you: id, lock: this.lock, data: this.on.snapshot() })); p.ready = true;
        }
        this.roster();
      } else if (p.ready) this.on.message(m, id);
    });
    await pc.setLocalDescription(await pc.createOffer()); this.signal(id, { sdp: pc.localDescription.toJSON() });
  }
  async answer(id, d) { const pc = this.peers.get(id)?.pc; if (!pc || !d) return; try { if (d.sdp) await pc.setRemoteDescription(d.sdp); else if (d.c) await pc.addIceCandidate(d.c); } catch {} }
  drop(id, only) { const p = this.peers.get(id); if (!p || (only && p !== only)) return; this.peers.delete(id); try { p.pc?.close(); } catch {} if (p.ready) this.roster(); }
  roster() {
    this.people = [{ id: 'h', name: this.name || 'Host', c: COLORS[0], host: true }, ...[...this.peers].filter(([, p]) => p.ready).map(([id, p]) => ({ id, name: p.name || 'Guest ' + p.n, c: p.c }))];
    this.send({ t: 'people', list: this.people, lock: this.lock }); this.on.changed();
  }
  setLock(v) { this.lock = v; this.roster(); }
  // someone's copy went astray, or they changed something they may not: give them the current one again
  resync(id) { const p = this.peers.get(id); if (p) this.put(p.dc, pack({ t: 'state', you: id, lock: this.lock, data: this.on.snapshot() })); }
  async newCode() { const r = await post('newcode/' + this.id, { key: this.key }).catch(() => null); if (!r?.ok) return false; Object.assign(this, await r.json()); this.on.changed(); return true; }
  close() { if (this.role === 'host') navigator.sendBeacon(API + 'close/' + this.id, new Blob([JSON.stringify({ key: this.key })], { type: 'text/plain' })); this.stop('left'); }

  // ---------- guest ----------
  enter(id) { this.reset(); this.role = 'guest'; this.id = id; this.say('Joining the room'); this.attempt(); this.awake(); }
  async attempt() {
    const id = this.id, info = await fetch(API + 'room/' + id, { cache: 'no-store' }).then((r) => (r.status === 404 ? 'gone' : r.ok ? r.json() : null)).catch(() => null);
    if (this.id !== id) return; if (info === 'gone') return this.stop(this.met ? 'closed' : 'gone');
    if (!info) return this.again('Could not reach the site. Trying again.');
    if (info.kind !== this.kind) { location.replace(info.kind ? '/' + info.kind + '#' + id : '/t/' + id); return; }
    let opened = false; const ws = (this.ws = new WebSocket(WS + id));
    this.patience = setTimeout(() => this.again(info.online ? 'Still connecting. One of the networks may block it.' : 'The host seems to be away. Waiting for them.'), PATIENCE);
    ws.onopen = () => { opened = true; ws.send(JSON.stringify(this.met ? { go: 1, again: 1 } : { go: 1 })); };
    ws.onclose = (e) => { if (this.ws !== ws) return; if (e.code === 4004) return this.stop('closed'); if (!this.ready) this.again(!opened && info.online ? 'The room is full. Trying again.' : 'Reconnecting'); };
    ws.onmessage = async (e) => {
      const m = JSON.parse(e.data);
      if (m.t === 'hello') { this.hello = ice('ice/' + id + '?peer=' + m.peer + '&pkey=' + encodeURIComponent(m.pkey)); return; }
      if (m.t !== 'signal' || !m.data) return;
      // one at a time, in the order they came: a candidate must not overtake the offer
      this.order = (m.data.sdp ? Promise.resolve() : this.order || Promise.resolve()).then(() => this.ws === ws && this.offered(ws, m.data)).catch(() => {});
    };
  }
  async offered(ws, d) {
    if (d.c) return this.pc?.addIceCandidate(d.c); if (!d.sdp) return;
    const servers = await this.hello; if (this.ws !== ws) return;
    this.pc?.close(); const pc = (this.pc = new RTCPeerConnection({ iceServers: servers, iceTransportPolicy: POLICY }));
    const lost = () => { if (this.pc === pc) this.again('Connection lost. Reconnecting.'); };
    pc.onicecandidate = (e) => { if (e.candidate && this.ws === ws) this.signal('s', { c: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') lost(); };
    pc.ondatachannel = ({ channel: dc }) => {
      this.dc = dc; const read = unpacker(4e7, (m) => this.heard(m, pc));
      dc.onmessage = (e) => read(e.data); dc.onclose = lost;
      const hi = () => this.put(dc, pack({ t: 'name', v: this.name })); if (dc.readyState === 'open') hi(); else dc.onopen = hi;
    };
    await pc.setRemoteDescription(d.sdp); this.on.wire?.(pc, 'h'); await pc.setLocalDescription(await pc.createAnswer()); this.signal('s', { sdp: pc.localDescription.toJSON() });
  }
  heard(m, pc) {
    if (this.pc !== pc) return;
    if (m.t === 'state') {
      this.me = m.you; this.lock = m.lock === true; const first = !this.ready; this.ready = true; this.tries = 0; clearTimeout(this.patience); this.on.load(m.data, first && !this.met);
      if (first && !this.met) pathKind(pc).then((via) => { try { this.ws?.send(JSON.stringify({ st: 'done', via })); } catch {} });   // for the anonymous daily totals
      this.met = true; this.note = ''; this.on.changed();
    } else if (m.t === 'people' && Array.isArray(m.list)) {
      this.people = m.list.slice(0, 60).filter((p) => p && typeof p.id === 'string').map((p) => ({ id: p.id, name: cleanName(p.name) || 'Guest', c: COLORS.includes(p.c) ? p.c : COLORS[8], host: p.host === true })); this.lock = m.lock === true; this.on.changed();
    } else if (this.ready) this.on.message(m, 'h');
  }
  again(note) {
    if (!this.role || this.timer) return; clearTimeout(this.patience); this.ready = false; const { ws, pc } = this; this.ws = this.pc = this.dc = null; try { ws?.close(); pc?.close(); } catch {}
    this.note = note; this.on.changed();
    this.timer = setTimeout(() => { this.timer = 0; this.attempt(); }, WAITS[Math.min(this.tries++, WAITS.length - 1)]);
  }
}
