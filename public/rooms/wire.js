// Messages over a data channel. Long ones are cut up, since browsers limit how big a single message may be.
const PART = 16000;   // characters: at most 48 KB
export function pack(m) { const s = JSON.stringify(m), out = []; for (let i = 0; i < s.length; i += PART) out.push((i + PART < s.length ? '+' : '.') + s.slice(i, i + PART)); return out; }
export function unpacker(limit, got) {
  let buf = '';
  return (part) => {
    if (typeof part !== 'string' || buf.length + part.length > limit) { buf = ''; return; }
    buf += part.slice(1); if (part[0] === '+') return;
    const s = buf; buf = ''; let m; try { m = JSON.parse(s); } catch { return; }
    if (m && typeof m === 'object') got(m);
  };
}
