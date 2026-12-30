// The extras a language brings: checking and converting JSON and YAML, previewing Markdown and HTML, running code.
import { $, el, toast } from '../shared/ui.js';
import { busy } from '../shared/press.js';
import { checkJson, layJson } from './json.js';
import { Pane } from './preview.js';
import { jsonToYaml, readYaml, yamlToJson } from './yaml.js';

export function helpers({ editor, session, room, put, back }) {
  const acts = $('#acts'), bar = $('#check'), pane = new Pane($('#pview'), $('#ptitle'), $('#prun')); let shown = '', timer = 0, at = -1, open = '', turn = 0, seen = null;
  const dark = () => getComputedStyle($('#editor')).colorScheme !== 'light', text = () => session.doc.text;
  const swap = async (make, lang) => { const from = text(); try { const r = await make(from); if (text() !== from) return toast('The text changed meanwhile. Try again.'); let ok; session.swap(lang, () => { ok = put(r.text); }); if (ok) { toast(r.note); back(acts.firstElementChild, 'convert'); } } catch (e) { toast(e instanceof TypeError ? 'Could not load the YAML part. Check your connection.' : e.message || 'That could not be converted.'); } };
  const need = (run) => (e) => { if (!room.canEdit) return toast('The host is showing. You can watch.'); const bad = session.lang === 'json' && checkJson(text()); if (!text().trim()) return toast('There is nothing here yet.'); if (bad && !bad.fine) { editor.go(bad.at); return toast('Fix this first: ' + bad.text); } run(e.currentTarget); };
  const lay = (unit, note) => need((b) => { const was = text(); let ok; session.swap('', () => { ok = put(layJson(was, unit) + (unit ? '\n' : '')); }); if (!ok) return; toast(note); if (text() !== was) back(b, note === 'Laid out' ? 'tidy' : 'shrink'); });
  const see = (kind) => () => { if (!text().trim()) return toast('There is nothing here yet.'); open = kind; view(true); };
  const ACTS = { json: [['Tidy', lay('  ', 'Laid out')], ['Shrink', lay('', 'Spaces removed')], ['To YAML', need((b) => busy(b, 'Converting', () => swap(jsonToYaml, 'yaml')))]], yaml: [['To JSON', need((b) => busy(b, 'Converting', () => swap(yamlToJson, 'json')))]], md: [['Preview', see('see')]], html: [['Preview', see('see')], ['Run', see('run')]], js: [['Run', see('run')]] };
  function view(now) {
    const can = ACTS[session.lang]?.some(([n]) => n === (open === 'run' ? 'Run' : 'Preview')); if (open && !can) return shut();
    $('#editor').classList.toggle('split', !!open); $('#pane').hidden = !open; if (open === 'see' || (open && now)) pane.show(session.lang, text(), open === 'run', dark());   // code only runs when you press Run, never because someone typed
  }
  function shut() { open = ''; pane.clear(); view(); }
  async function check() {
    const t = text(), lang = session.lang, mine = ++turn; let bad = null; if ((lang !== 'json' && lang !== 'yaml') || !t.trim()) { bar.hidden = true; return editor.flag(-1); }
    if (lang === 'json') bad = checkJson(t); else try { bad = (await readYaml(t)).bad; } catch { bad = { at: -1, text: 'Could not load the YAML checker. Check your connection.', fine: true }; }
    if (mine !== turn) return; at = bad ? bad.at : -1; const [l, c] = at >= 0 ? editor.at(at) : [];
    bar.hidden = false; bar.className = !bad ? '' : bad.fine ? 'warn' : 'no'; bar.textContent = !bad ? (lang === 'json' ? 'Valid JSON' : 'Valid YAML') : (at >= 0 ? `Line ${l + 1}, column ${c + 1}: ` : '') + bad.text; editor.flag(bad ? at : -1); bar.disabled = at < 0;
  }
  bar.onclick = () => { if (at >= 0) editor.go(at); }; $('#pshut').onclick = shut; $('#prun').onclick = () => view(true);
  return {
    update() {
      if (shown !== session.lang) { shown = session.lang; acts.replaceChildren(...(ACTS[shown] || []).map(([name, run]) => el('button', { type: 'button', textContent: name, onclick: run }))); seen = null; }
      if (seen === text()) return; seen = text(); clearTimeout(timer); timer = setTimeout(() => { check(); view(); }, 300);
    },
    theme() { if (open === 'see') view(); },
  };
}
