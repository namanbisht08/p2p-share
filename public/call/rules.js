// Who is in a room's call, whose microphone and camera are on, and what the host has turned off. Runs only in the host's
// tab. A room holds 50 people, so a call is something you join: nobody hears, or is heard, before that.
export const MAX = 10, CAMS = 4;
export class Call {
  constructor(out) { this.out = out; this.list = []; }   // out: all(m), one(id, m), and line(id): connect that person's voice
  of(id) { return this.list.find((p) => p.id === id); }
  tell() { this.out.all({ t: 'call', do: 'list', list: this.list }); }
  people(ids) { const n = this.list.length; this.list = this.list.filter((p) => ids.includes(p.id)); if (n) this.tell(); }   // someone came or went: newcomers need the list too
  hear(from, m) {
    const p = this.of(from), on = m.on === true;
    if (m.do === 'in') { if (p) return; if (this.list.length >= MAX) return this.out.one(from, { t: 'call', do: 'full' }); this.list.push({ id: from, mic: false, cam: false, hush: false, cut: false }); this.out.line(from); }
    else if (!p) return;
    else if (m.do === 'out') this.list = this.list.filter((x) => x !== p);
    else if (m.do === 'mic') p.mic = on;
    else if (m.do === 'cam') { if (on && (p.cut || this.list.filter((x) => x.cam && x !== p).length >= CAMS)) return this.out.one(from, { t: 'call', do: 'nocam' }); p.cam = on; }
    else if (m.do === 'vid') { const b = this.of(m.to), { d } = m; if (!b || b === p || !d || typeof d !== 'object' || !(d.own ? p.cam : b.cam) || JSON.stringify(d).length > 20000) return; return this.out.one(b.id, { t: 'call', do: 'vid', from, d }); }   // two pages agreeing on a picture
    else return;
    this.tell();
  }
  // the host turns someone's voice or camera off, or allows it again, but never turns one on
  hush(id, on) { const p = this.of(id); if (p && id !== 'h' && p.hush !== on) { p.hush = on; this.tell(); } }
  blind(id, on) { const p = this.of(id); if (p && id !== 'h' && p.cut !== on) { p.cut = on; if (on) p.cam = false; this.tell(); } }
}
