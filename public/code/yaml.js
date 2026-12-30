// YAML, with js-yaml, which is fetched only when a page holds YAML.
let lib; const load = () => (lib ??= import('./vendor/js-yaml.min.js').then(() => globalThis.jsyaml).catch((e) => { lib = null; throw e; }));
const tidy = (s) => { s = s.replace(/\s*\([^)]*\)$/, ''); return s[0].toUpperCase() + s.slice(1) + '.'; };
export async function readYaml(text) {
  const y = await load();
  try { const docs = y.loadAll(text); return { docs, bad: null }; } catch (e) { if (!e.mark) throw e; return { bad: { at: Math.min(e.mark.position, text.length), text: tidy(e.reason) } }; }
}
// a few lines of YAML can describe a huge or an endless value, so it is counted before it is written out
function sane(v) { let n = 0, long = false; const on = new Set(); (function go(x) { if (++n > 200000) throw new Error('That becomes too big to convert.'); if (typeof x === 'number' && Number.isInteger(x) && !Number.isSafeInteger(x)) long = true; if (!x || typeof x !== 'object') return; if (on.has(x)) throw new Error('A part of this YAML contains itself, which JSON cannot hold.'); on.add(x); for (const k of Object.values(x)) go(k); on.delete(x); })(v); return long; }
const LONG = 'Very long numbers were rounded. Check them.';
export async function yamlToJson(text) { const { docs, bad } = await readYaml(text); if (bad) throw new Error(bad.text); const v = docs.length === 1 ? docs[0] : docs, long = sane(v); return { text: JSON.stringify(v ?? null, null, 2) + '\n', note: long ? LONG : /(^|\s)#/.test(text) ? 'Converted. JSON has no comments, so they are gone.' : 'Converted to JSON' }; }
export async function jsonToYaml(text) { const y = await load(), v = JSON.parse(text), long = sane(v); return { text: y.dump(v, { lineWidth: -1, noRefs: true }), note: long ? LONG : 'Converted to YAML' }; }
