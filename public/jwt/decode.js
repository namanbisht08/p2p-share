// Base64 (plain or the URL kind) and the readable parts of a JSON Web Token.
export function toBytes(t) {
  const s = t.trim().replace(/^data:[^,]*;base64,/i, '').replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, ''), bad = s.match(/[^A-Za-z0-9+/]/);
  if (bad) throw new Error(`“${String.fromCodePoint(s.codePointAt(bad.index))}” cannot be in Base64.`); if (s.length % 4 === 1) throw new Error('This Base64 is cut short: at least one character is missing.');
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
export const toText = (a) => { try { return new TextDecoder('utf-8', { fatal: true }).decode(a); } catch { return null; } };   // null: not text
export function encode(a, url) { let s = ''; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768)); s = btoa(s); return url ? s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : s; }
const KNOWN = [[/^\x89PNG/, 'png'], [/^\xff\xd8\xff/, 'jpg'], [/^GIF8/, 'gif'], [/^%PDF/, 'pdf'], [/^PK\x03\x04/, 'zip'], [/^RIFF....WEBP/s, 'webp'], [/^\x1f\x8b/, 'gz']];
export const kindOf = (a) => KNOWN.find(([re]) => re.test(String.fromCharCode(...a.subarray(0, 16))))?.[1] || 'bin';
export function token(t) {
  const p = t.trim().replace(/^(authorization:\s*)?bearer\s+/i, '').split('.'); if (p.length === 5) throw new Error('This token is encrypted (JWE). Only the service that made it can read it.');
  if (p.length !== 3) throw new Error(`A token has three parts with dots between them. This has ${p.length}.`);
  const part = (s, name) => { let v; try { v = JSON.parse(toText(toBytes(s))); } catch { v = null; } if (!v || typeof v !== 'object') throw new Error(`The ${name} is not readable. Part of the token may be missing.`); return v; };
  return { header: part(p[0], 'first part'), payload: part(p[1], 'second part'), signed: !!p[2] };
}
export function ago(ms) { const s = Math.round(ms / 1000), a = Math.abs(s), [n, u] = a < 60 ? [s, 'second'] : a < 3600 ? [s / 60, 'minute'] : a < 86400 ? [s / 3600, 'hour'] : a < 86400 * 60 ? [s / 86400, 'day'] : a < 86400 * 730 ? [s / 2629800, 'month'] : [s / 31557600, 'year']; return new Intl.RelativeTimeFormat('en').format(Math.round(n), u); }
