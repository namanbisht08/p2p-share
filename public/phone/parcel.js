// Files over a line of their own, next to the room's: a few words about the file, then its bytes, then "end".
export const MOST = 1e9, PIECE = 65536;   // shortcut: a file is kept in memory until it is saved, so 1 GB at most; the send page streams bigger ones to disk
const FULL = 4e6, LOW = 1e6, clean = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069/\\]/g, '').trim().slice(0, 200) || 'file';

// waits until the line can take more. It also looks by itself: a line closed on this side tells nobody
const till = (dc, ok) => new Promise((yes, no) => {
  const end = (f, v) => { clearInterval(timer); for (const n of ['open', 'bufferedamountlow', 'close']) dc.removeEventListener(n, see); f(v); }, see = () => { if (/clos/.test(dc.readyState)) end(no, new Error('closed')); else if (dc.readyState === 'open' && ok()) end(yes); }, timer = setInterval(see, 250);
  for (const n of ['open', 'bufferedamountlow', 'close']) dc.addEventListener(n, see); see();
});
// one after another, however many are waiting. move(k): how far along, from 0 to 1
export function sender(dc) {
  let last = Promise.resolve(); dc.bufferedAmountLowThreshold = LOW;
  async function one(file, move) {
    await till(dc, () => true); dc.send(JSON.stringify({ t: 'file', name: file.name, size: file.size, type: file.type }));
    for (let at = 0; at < file.size;) {
      const block = await file.slice(at, at + PIECE * 16).arrayBuffer();
      for (let i = 0; i < block.byteLength; i += PIECE) { if (dc.bufferedAmount > FULL || dc.readyState !== 'open') await till(dc, () => dc.bufferedAmount <= LOW); dc.send(block.slice(i, i + PIECE)); }
      at += block.byteLength; move(Math.max(0, at - dc.bufferedAmount) / file.size);
    }
    dc.send('{"t":"end"}'); await till(dc, () => !dc.bufferedAmount); move(1);
  }
  return (file, move = () => {}) => { const p = last.then(() => one(file, move)); last = p.catch(() => {}); return p; };
}

// on: begin(file) returns what to keep for it, move(it, k), done(it, blob), fail(it)
export function taker(on) {
  let now = null; const drop = () => { if (now) on.fail(now.it); now = null; };
  const hear = (data) => {
    if (typeof data === 'string') {
      let m; try { m = JSON.parse(data); } catch { return; }
      if (m?.t === 'file') { drop(); if (!Number.isSafeInteger(m.size) || m.size < 0 || m.size > MOST) return; const f = { name: clean(m.name), size: m.size, type: /^[\w.+-]+\/[\w.+-]+$/.test(m.type) ? m.type : '' }; now = { ...f, got: 0, parts: [], loose: 0, it: on.begin(f) }; }
      else if (m?.t === 'end' && now) { const f = now; if (f.got !== f.size) return drop(); now = null; on.done(f.it, new Blob(f.parts, { type: f.type })); }
      return;
    }
    if (!now) return; now.got += data.byteLength; if (now.got > now.size) return drop();
    now.parts.push(data); if (++now.loose === 128) { const b = new Blob(now.parts.splice(-128)); now.parts.push(b); now.loose = 0; }   // the browser may move a Blob out of memory
    on.move(now.it, now.got / now.size);
  };
  return { hear, drop };
}
