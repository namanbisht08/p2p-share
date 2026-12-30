// Checks JSON and says in plain words what is wrong and where; lays it out without touching any value.
const NUM = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y, WORD = /[A-Za-z_$][\w$]*/y, DEEP = 1000;
// -> null when it is valid, or { at, text }. again: a key given twice, which is allowed but loses the first value
export function checkJson(t) {
  let i = 0, again = null; const fail = (text, at = i) => { throw { at, text }; }, end = () => i >= t.length;
  const space = () => { while (' \n\r\t'.includes(t[i]) && !end()) i++; if (t[i] === '/' && (t[i + 1] === '/' || t[i + 1] === '*')) fail('JSON has no comments. Remove this one.'); };
  const string = () => {
    const from = i++; for (; !end(); i++) { const c = t[i];
      if (c === '"') { i++; return t.slice(from, i); } if (c < ' ') fail(c === '\n' ? 'This text has no closing quote.' : 'A tab or control character must be written as \\t or \\u0000.', c === '\n' ? from : i);
      if (c === '\\') { i++; if (t[i] === 'u') { if (!/^[\da-fA-F]{4}$/.test(t.slice(i + 1, i + 5))) fail('\\u needs four hex digits.', i - 1); i += 4; } else if (!'"\\/bfnrt'.includes(t[i] || ' ')) fail('\\' + (t[i] || '') + ' is not allowed here. For a backslash, write \\\\.', i - 1); } }
    fail('This text has no closing quote.', from);
  };
  const value = (deep) => {
    space(); if (end()) fail('A value is missing at the end.'); if (deep > DEEP) fail('This is nested too deep to check.'); const c = t[i];
    if (c === '"') return void string(); if (c === "'") fail('Use double quotes, not single quotes.');
    if (c === '{') { const from = i++, keys = new Set(); space(); if (t[i] === '}') return void i++;
      for (;;) { space(); if (end()) fail('This { is never closed.', from); if (t[i] === '}') fail('Remove the comma before }.', t.lastIndexOf(',', i)); if (t[i] !== '"') fail(t[i] === "'" ? 'Use double quotes, not single quotes.' : 'A name in double quotes should be here.');
        const at = i, k = string(); if (keys.has(k)) again ??= { at, text: k + ' appears twice. Only the last one counts.' }; keys.add(k); space(); if (t[i] !== ':') fail('A colon is missing after ' + (k.length > 30 ? 'this name' : k) + '.'); i++; value(deep + 1); space();
        if (t[i] === ',') { i++; continue; } if (t[i] === '}') return void i++; fail(end() ? 'This { is never closed.' : 'A comma is missing before this.', end() ? from : i); } }
    if (c === '[') { const from = i++; space(); if (t[i] === ']') return void i++;
      for (;;) { space(); if (end()) fail('This [ is never closed.', from); if (t[i] === ']') fail('Remove the comma before ].', t.lastIndexOf(',', i)); value(deep + 1); space();
        if (t[i] === ',') { i++; continue; } if (t[i] === ']') return void i++; fail(end() ? 'This [ is never closed.' : 'A comma is missing before this.', end() ? from : i); } }
    WORD.lastIndex = i; const w = WORD.exec(t)?.[0]; if (w) { if (w === 'true' || w === 'false' || w === 'null') return void (i += w.length); fail(/^(true|false|null)$/i.test(w) ? 'Write ' + w.toLowerCase() + ' in small letters.' : (w.length > 30 ? 'This' : w) + ' is not a JSON value. Text needs double quotes.'); }
    NUM.lastIndex = i; const n = NUM.exec(t)?.[0]; if (!n) fail(c === ',' ? 'There is a comma too many.' : 'A value should be here.'); if (/[\d.]/.test(t[i + n.length] || '')) fail('This number is not written the JSON way.'); i += n.length;
  };
  try { value(0); space(); if (!end()) fail('There is something after the end. JSON holds one value.'); } catch (e) { if (e.text) return e; throw e; }
  return again && { ...again, fine: true };
}
// works on the pieces as written, so long numbers and escapes stay exactly as they are
export function layJson(t, unit = '  ') {
  let out = '', deep = 0; const L = t.match(/"(?:\\.|[^"\\])*"|[{}[\],:]|[^\s{}[\],:"]+/g) || [], line = () => (unit ? '\n' + unit.repeat(deep) : '');
  L.forEach((x, i) => {
    if (x === '{' || x === '[') { out += x; if (L[i + 1] !== '}' && L[i + 1] !== ']') { deep++; out += line(); } }
    else if (x === '}' || x === ']') { if (L[i - 1] !== '{' && L[i - 1] !== '[') { deep--; out += line(); } out += x; }
    else out += x === ',' ? ',' + line() : x === ':' ? (unit ? ': ' : ':') : x;
  }); return out;
}
