// Voice, both ways at once. Everyone's microphone goes to the host's tab, which sends each person a mix of all the
// others. One line per guest however many play, and a person the host mutes is cut from the mix, whatever their page does.
import { audio } from './audio.js';

const WANT = { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }, LOUD = .015;
export class Voice {
  constructor() { this.lines = new Map(); this.track = null; this.out = new Audio(); this.out.autoplay = true; this.tx = null; this.mine = null; this.busy = false; this.hushed = false; }
  // called from a tap, so that sound is allowed from here on
  wake() { audio(); this.awake = true; if (this.out.srcObject) this.out.play().catch(() => {}); for (const l of this.lines.values()) l.el.play().catch(() => {}); }

  // ---------- your microphone ----------
  // off really lets go of it, so the browser's recording mark goes away too. Returns '' or why it did not work
  async mic(on) {
    if (this.busy) return ''; this.busy = true;
    try {
      if (!on) { this.track?.stop(); this.track = null; }
      else if (!this.track) { this.track = (await navigator.mediaDevices.getUserMedia(WANT)).getAudioTracks()[0]; this.track.onended = () => { this.track = null; this.use(); this.lost?.(); }; }
      this.use(); return '';
    } catch (e) { return e.name === 'NotAllowedError' ? 'The microphone is blocked. Allow it for this site in your browser, then try again.' : 'No microphone was found. You can still play and listen.'; } finally { this.busy = false; }
  }
  hush(v) { this.hushed = v; if (this.track) this.track.enabled = !v; }   // muted by the host: also stop sending
  use() {
    if (this.track) this.track.enabled = !this.hushed;
    if (this.host) { this.mine?.src.disconnect(); this.mine?.gate.disconnect(); this.mine = null; if (this.track) { this.mine = this.voice(new MediaStream([this.track])); for (const l of this.lines.values()) this.mine.gate.connect(l.to); } }
    else this.tx?.sender.replaceTrack(this.track).catch(() => {});
  }

  // ---------- host ----------
  voice(stream) { const c = audio(), src = c.createMediaStreamSource(stream), gate = c.createGain(), ear = c.createAnalyser(); ear.fftSize = 1024; src.connect(gate); gate.connect(ear); return { src, gate, ear }; }
  speaker() { if (!this.spk) { this.spk = audio().createGain(); this.spk.connect(audio().destination); } return this.spk; }
  deaf(v) { this.speaker().gain.value = v ? 0 : 1; }   // the host's tab mixes a call the host is not in
  add(pc, id) {
    const c = audio(), to = c.createMediaStreamDestination(); to.channelCount = 1; const tx = pc.addTransceiver(to.stream.getAudioTracks()[0], { direction: 'sendrecv', streams: [to.stream] });
    const stream = new MediaStream([tx.receiver.track]), el = new Audio(); el.muted = true; el.srcObject = stream; el.play().catch(() => {});   // Chrome only feeds a remote voice into the mix while an element plays it
    const l = { ...this.voice(stream), to, el, pc }; this.cut(id); l.gate.connect(this.speaker()); this.mine?.gate.connect(to);
    for (const o of this.lines.values()) { l.gate.connect(o.to); o.gate.connect(to); } this.lines.set(id, l);
  }
  cut(id) { const l = this.lines.get(id); if (!l) return; this.lines.delete(id); l.src.disconnect(); l.gate.disconnect(); l.el.srcObject = null; for (const o of [...this.lines.values(), this.mine]) try { o?.gate.disconnect(l.to); } catch {} }
  keep(peers) { for (const [id, l] of this.lines) if (peers.get(id)?.pc !== l.pc) this.cut(id); }
  listen(id, may) { const l = this.lines.get(id); if (l) l.to.stream.getAudioTracks()[0].enabled = may; }   // only people at the table hear it
  gate(id, open) { const l = this.lines.get(id); if (l) l.gate.gain.value = open ? 1 : 0; }
  talking() {   // who can be heard right now
    const buf = new Float32Array(1024), loud = (v) => { v.ear.getFloatTimeDomainData(buf); let n = 0; for (const x of buf) n += x * x; return Math.sqrt(n / buf.length) > LOUD; };
    return [...this.lines].filter(([, l]) => loud(l)).map(([id]) => id).concat(this.mine && loud(this.mine) ? 'h' : []);
  }

  // ---------- guest ----------
  join(pc) {
    const tx = pc.getTransceivers().find((t) => t.receiver.track.kind === 'audio'); if (!tx) return; tx.direction = 'sendrecv'; this.tx = tx; if (this.track) this.use();
    this.out.srcObject = new MediaStream([tx.receiver.track]); if (this.awake) this.out.play().catch(() => {});
  }
  close() { this.track?.stop(); this.track = null; for (const id of [...this.lines.keys()]) this.cut(id); this.mine?.src.disconnect(); this.mine?.gate.disconnect(); this.mine = this.tx = null; this.out.srcObject = null; this.host = this.hushed = false; }
}
