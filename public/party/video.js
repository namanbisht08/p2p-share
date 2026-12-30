// Small live pictures, sent straight from each camera to each person at the table. They have connections of their own,
// apart from the voices and the game, and never use the relay: if there is no direct way through, there is no picture.
const LOOK = { video: { width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 15, max: 15 }, facingMode: 'user' } }, ICE = { iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] };
const EACH = 220e3, ALL = 800e3, TRIES = 3, AGAIN = 4000, SLOW = 15000;   // bits a second to one person, and to everyone together

export class Video {
  // on: send(to, d) passes a note to that player through the host, changed() when a picture comes or goes, lost() when the camera stops by itself
  constructor(on) { this.on = on; this.out = new Map(); this.in = new Map(); this.track = null; this.n = 0; this.busy = false; }
  // returns '' or why it did not work. Off really lets go of the camera, so its light goes out
  async camera(on) {
    if (!on) { this.track?.stop(); this.track = this.stream = null; for (const id of [...this.out.keys()]) this.drop(this.out, id); return ''; }
    if (this.track || this.busy) return ''; this.busy = true;
    try { this.stream = await navigator.mediaDevices.getUserMedia(LOOK); this.track = this.stream.getVideoTracks()[0]; this.track.onended = () => { this.camera(false); this.on.lost(); }; return ''; }
    catch (e) { return e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it for this site in your browser, then try again.' : 'No camera was found.'; } finally { this.busy = false; }
  }
  // who should see me, and whom I should see, by what the host says
  sync(players, me) {
    const others = players.filter((p) => p.id !== me && p.here), mine = this.track && players.find((p) => p.id === me)?.cam;
    for (const id of [...this.out.keys()]) if (!mine || !others.some((p) => p.id === id)) this.drop(this.out, id);
    for (const id of [...this.in.keys()]) if (!others.some((p) => p.id === id && p.cam)) this.drop(this.in, id);
    if (mine) { let more = false; for (const p of others) if (!this.out.has(p.id)) { more = true; this.call(p.id); } if (more) this.share(); }
  }
  drop(map, id) { const l = map.get(id); if (!l) return; map.delete(id); clearTimeout(l.timer); l.pc.close(); if (map === this.in) this.on.changed(); }
  get rate() { return Math.round(Math.min(EACH, ALL / Math.max(1, this.out.size))); }
  share() { for (const { tx } of this.out.values()) { const p = tx?.sender.getParameters(); if (!p?.encodings?.length) continue; p.encodings[0].maxBitrate = this.rate; tx.sender.setParameters(p).catch(() => {}); } }

  async call(id, tries = 0) {   // from my camera to one person
    const pc = new RTCPeerConnection(ICE), k = ++this.n, l = { pc, k, wait: [] }; this.out.set(id, l); l.tx = pc.addTransceiver(this.track, { direction: 'sendonly', streams: [this.stream], sendEncodings: [{ maxBitrate: this.rate, maxFramerate: 15 }] });
    pc.onicecandidate = (e) => { if (e.candidate) this.on.send(id, { k, own: true, c: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => { if (pc.connectionState !== 'failed' || this.out.get(id) !== l || tries + 1 >= TRIES) return; l.timer = setTimeout(() => { if (this.out.get(id) !== l) return; pc.close(); this.call(id, tries + 1); }, AGAIN); };
    try { await pc.setLocalDescription(await pc.createOffer()); if (this.out.get(id) === l) this.on.send(id, { k, own: true, sdp: pc.localDescription.toJSON() }); } catch {}
  }
  async hear(from, d) {   // a note about a picture. own: it comes from the one with the camera
    if (!d || !Number.isInteger(d.k)) return;
    if (d.own && d.sdp) { this.drop(this.in, from); this.answer(from, d); return; }
    const l = (d.own ? this.in : this.out).get(from); if (!l || l.k !== d.k) return;
    try { if (d.sdp) { await l.pc.setRemoteDescription(d.sdp); l.open = true; for (const c of l.wait.splice(0)) await l.pc.addIceCandidate(c); } else if (d.c) { if (l.open) await l.pc.addIceCandidate(d.c); else l.wait.push(d.c); } } catch {}
  }
  async answer(from, d) {
    const pc = new RTCPeerConnection(ICE), l = { pc, k: d.k, wait: [], state: 'wait' }; this.in.set(from, l); const say = (state) => { if (this.in.get(from) === l && l.state !== state) { l.state = state; this.on.changed(); } };
    pc.onicecandidate = (e) => { if (e.candidate) this.on.send(from, { k: d.k, c: e.candidate.toJSON() }); }; pc.ontrack = (e) => { l.stream = new MediaStream([e.track]); };
    pc.onconnectionstatechange = () => { const s = pc.connectionState; if (s === 'connected') say('on'); else if (s === 'failed') say('no'); }; l.timer = setTimeout(() => { if (l.state === 'wait') say('no'); }, SLOW);
    try { await pc.setRemoteDescription(d.sdp); l.open = true; for (const c of l.wait.splice(0)) await pc.addIceCandidate(c); await pc.setLocalDescription(await pc.createAnswer()); if (this.in.get(from) === l) this.on.send(from, { k: d.k, sdp: pc.localDescription.toJSON() }); } catch { say('no'); }
  }
  close() { this.camera(false); for (const id of [...this.in.keys()]) this.drop(this.in, id); }
}
