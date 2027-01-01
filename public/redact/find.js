// Finds private details in text and swaps each for a label. The same value always gets the same label, so a log still makes sense.
const luhn = (s) => { let n = 0; [...s].reverse().forEach((c, i) => { let d = +c; if (i % 2 && (d *= 2) > 9) d -= 9; n += d; }); return n % 10 === 0; };
const digits = (s) => s.replace(/\D/g, '');
// earlier kinds win where two overlap. A pattern with a group hides only that group, which must come last in the match
export const KINDS = [
  ['key', 'Keys and tokens', /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)|\beyJ[\w-]{8,}\.[\w-]+\.[\w-]*|\b(?:AKIA|ASIA)[0-9A-Z]{16}\b|\bgh[pousr]_\w{30,}|\bgithub_pat_\w{30,}|\bglpat-[\w-]{20,}|\bsk[-_][\w-]{20,}|\bxox[a-z]-[\w-]{10,}|\bAIza[\w-]{35}|\bBearer +([\w.~+/=-]{16,})/g],
  ['password', 'Passwords', /(?:pass(?:word|wd|phrase|code)?|pwd|secret|token|api[_-]?key|access[_-]?key)[\w-]*["']?\s*[:=]\s*("[^"\n]+"|'[^'\n]+'|[^\s,;&"']+)/gi],
  ['password', '', /\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@]*:([^\s@/]+)(?=@)/gi],
  ['email', 'Emails', /[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/gi],
  ['upi', 'UPI IDs', /\b[\w.-]{2,}@[a-z]{3,}\b(?!\.\w)/gi],
  ['card', 'Cards', /\b\d(?:[ -]?\d){12,18}\b/g, (s) => luhn(digits(s)) && !/^0+$/.test(digits(s))],
  ['aadhaar', 'Aadhaar', /\b[2-9]\d{3}([ -]?)\d{4}\1\d{4}\b/g, null, true],
  ['gstin', 'GST numbers', /\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/g],   // holds the owner's PAN
  ['pan', 'PAN', /\b[A-Z]{3}[ABCFGHLJPT][A-Z]\d{4}[A-Z]\b/g],
  ['ip', 'IP addresses', /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b|(?:\b[0-9a-f]{1,4}:){7}[0-9a-f]{1,4}\b|(?:\b[0-9a-f]{1,4}:){1,6}(?::[0-9a-f]{1,4}){1,6}\b/gi],
  ['phone', 'Phones', /(?:\+|\b)\(?\d(?:[ ().-]{0,2}\d){9,14}\b/g, (s) => { const n = digits(s).length; return !/^\d{4}-\d\d-\d\d/.test(s) && (s[0] === '+' ? n <= 15 : n <= 12); }],
];
// off: kinds to leave alone. words: anything else to hide, such as names
export function hide(text, off = new Set(), words = []) {
  const spans = [], add = (kind, from, to) => { if (to > from && !spans.some((s) => from < s.to && to > s.from)) spans.push({ kind, from, to }); };
  for (const [kind, , re, ok, whole] of KINDS) if (!off.has(kind)) for (const m of text.matchAll(re)) { const part = whole ? m[0] : m[1] ?? m[0], to = m.index + m[0].length; if (!ok || ok(part)) add(kind, to - part.length, to); }
  for (const w of words) if (w) for (const m of text.matchAll(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'))) {   // a word inside something found already leaves all of it hidden
    let from = m.index, to = from + m[0].length, kind = 'word'; for (let i = spans.length; i--; ) if (from < spans[i].to && to > spans[i].from) { const [x] = spans.splice(i, 1); from = Math.min(from, x.from); to = Math.max(to, x.to); kind = x.kind; } spans.push({ kind, from, to });
  }
  spans.sort((a, b) => a.from - b.from); const names = new Map(), count = {}, last = {}; let out = '', at = 0;
  for (const s of spans) {
    const v = text.slice(s.from, s.to), k = s.kind + ':' + (s.kind === 'word' ? v.toLowerCase() : v.replace(/^(["'])(.*)\1$/, '$2')); if (!names.has(k)) names.set(k, `[${s.kind === 'word' ? 'hidden' : s.kind} ${(last[s.kind] = (last[s.kind] || 0) + 1)}]`);
    count[s.kind] = (count[s.kind] || 0) + 1; out += text.slice(at, s.from) + names.get(k); at = s.to;
  }
  return { text: out + text.slice(at), count, total: spans.length };
}
