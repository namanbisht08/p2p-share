// CSV both ways, following RFC 4180: quotes, doubled quotes, and line breaks inside quotes.
export function guess(t) {   // the separator that splits the first lines into the most columns, outside quotes
  const top = t.slice(0, 20000).replace(/"(?:[^"]|"")*"/g, '').split(/\r\n|\n|\r/).filter(Boolean).slice(0, 10); let best = ',', most = 0;
  for (const s of [',', '\t', ';', '|']) { const n = top.map((l) => l.split(s).length - 1), low = Math.min(...n); if (low > most) { most = low; best = s; } } return best;
}
export function parse(t, sep = guess(t)) {
  const rows = []; let row = [], cell = '', q = false, line = 1, open = 0, was = false; t = t.replace(/^\ufeff/, '');
  const end = () => { row.push(cell); cell = ''; was = false; }, next = () => { if (row.length || cell || was) { end(); rows.push(row); row = []; } };
  for (let i = 0; i < t.length; i++) {
    const c = t[i]; if (c === '\n' || (c === '\r' && t[i + 1] !== '\n')) line++;
    if (q) { if (c !== '"') cell += c; else if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; }
    else if (c === '"' && !cell && !was) { q = was = true; open = line; } else if (c === sep) end(); else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++, line++; next(); } else cell += c;
  }
  if (q) throw new Error(`The quote opened on line ${open} is never closed.`); next(); return rows;
}
const typed = (s) => (/^-?(?:0|[1-9]\d{0,14})(?:\.\d+)?$/.test(s) && String(+s) === s.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '') ? +s : s === 'true' ? true : s === 'false' ? false : s);
export function toJson(t, { sep, head = true, types = true } = {}) {
  const rows = parse(t, sep || undefined), v = (s) => (types ? typed(s) : s); if (!head) return { data: rows.map((r) => r.map(v)), rows: rows.length, odd: 0 };
  const used = new Set(), names = (rows[0] || []).map((h, i) => { const n = h.trim() || 'column_' + (i + 1); let x = n, k = 2; while (used.has(x)) x = n + '_' + k++; used.add(x); return x; }), body = rows.slice(1); let odd = 0;
  const data = body.map((r) => { if (r.length !== names.length) odd++; return Object.fromEntries([...names.map((n, i) => [n, v(r[i] ?? '')]), ...r.slice(names.length).map((x, i) => ['column_' + (names.length + i + 1), v(x)])]); });
  return { data, rows: body.length, odd };
}
function flat(o, pre = '', out = {}) { for (const [k, v] of Object.entries(o)) if (v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length) flat(v, pre + k + '.', out); else Object.defineProperty(out, pre + k, { value: v, enumerable: true, configurable: true, writable: true }); return out; }
export function toCsv(t, sep = ',') {
  let d = JSON.parse(t); if (!Array.isArray(d)) d = d && typeof d === 'object' ? [d] : null; if (!d) throw new Error('This needs a list of things, such as [{"name": "Asha"}].');
  const cell = (v) => { const s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); return /["\r\n]/.test(s) || s.includes(sep) || /^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }, line = (r) => r.map(cell).join(sep);
  if (d.every(Array.isArray)) return { text: d.map(line).join('\r\n'), rows: d.length };
  const list = d.map((x) => (x && typeof x === 'object' && !Array.isArray(x) ? flat(x) : { value: x })), names = [...new Set(list.flatMap((x) => Object.keys(x)))];
  return { text: [line(names), ...list.map((x) => line(names.map((n) => (Object.hasOwn(x, n) ? x[n] : ''))))].join('\r\n'), rows: list.length };
}
