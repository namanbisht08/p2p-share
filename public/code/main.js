// The shared code page: puts the parts together.
import { $, copy, el, guardLeave, save, themeButton, toast } from '../shared/ui.js';
import { undo as offer } from '../shared/press.js';
import { setupRoom } from '../rooms/panel.js';
import { Editor } from './editor.js';
import { LANGS, langOf } from './languages.js';
import { MAX_TEXT } from './ot.js';
import { helpers } from './helpers.js';
import { Session } from './session.js';

const pick = $('#lang'), auto = el('option', { value: 'auto', textContent: 'Detect' }); pick.append(auto); for (const [id, l] of Object.entries(LANGS)) pick.append(el('option', { value: id, textContent: l.name }));
const editor = new Editor($('#editor'), { edit: () => session.edited(), caret: (p) => { session.caret(p); where(); }, step: (k) => session.step(k), free: () => session.free() });
const session = new Session(editor, () => { where(); });
const room = setupRoom('code', { what: 'page', together: 'Code together', outfit: 'chain' }, {
  snapshot: () => session.snapshot(), changed: () => { session.people(); where(); }, load: (d) => session.load(d), message: (m, from) => session.hear(m, from),
});
function where() {
  if (!session.room) return; const n = editor.box.selectionStart, [l, c] = editor.at(Math.min(n, session.doc.text.length)); $('#where').textContent = `Line ${l + 1}, column ${c + 1}`; auto.textContent = session.auto && session.lang !== 'text' ? 'Auto: ' + LANGS[session.lang].name : 'Detect'; pick.value = session.auto ? 'auto' : session.lang; pick.disabled = !room.canEdit;
  tools.update();
  editor.box.placeholder = !room.canEdit ? 'The host has not written\nanything yet.' : 'Type or paste code.\n\nChecks JSON and YAML\nPreviews Markdown, HTML\nRuns JavaScript' + (room.role ? '' : '\n\nShare to edit together');
  $('#undo').disabled = !room.canEdit || !session.doc.undo.length; $('#redo').disabled = !room.canEdit || !session.doc.redo.length;
}
session.room = room; pick.onchange = () => { if (pick.value !== 'auto') return session.setLang(pick.value); session.setLang(session.lang, false, true); session.detect(); };
// a whole new text, as one step of undo
const put = (t) => { if (!room.canEdit) return false; if (t.length > MAX_TEXT) { toast('That is too long: a page holds 200,000 characters.'); return false; } editor.box.value = t; session.edited(); return true; };
// the way back, in the button that did it, until something else is changed
const back = (b, what) => { const op = session.doc.undo.at(-1); if (op) offer(b, what, () => session.step('undo'), () => session.doc.undo.at(-1) === op && room.canEdit); };
const tools = helpers({ editor, session, room, put, back });
$('#look').onchange = (e) => { if (e.target.value) $('#editor').dataset.look = e.target.value; else delete $('#editor').dataset.look; tools.theme(); };
let told = false; editor.box.addEventListener('keyup', (e) => { if (e.key === 'Tab' && !told) { told = true; toast('Tab indents here. To leave, press Esc, then Tab.'); } }); $('#undo').onclick = () => session.step('undo'); $('#redo').onclick = () => session.step('redo');
$('#copy').onclick = (e) => (session.doc.text ? copy(session.doc.text, 'Code copied', e.currentTarget) : toast('There is nothing to copy yet.'));
$('#down').onclick = () => (session.doc.text ? save(new Blob([session.doc.text], { type: 'text/plain' }), 'code.' + LANGS[session.lang].ext) : toast('There is nothing to save yet.'));
$('#open').onclick = () => (room.canEdit ? $('#file').click() : toast('The host is showing. You can watch.'));
async function read(f) {
  if (!f || !room.canEdit) return; if (f.size > MAX_TEXT * 4) return toast('That file is too big: a page holds 200,000 characters.');
  const t = (await f.text()).replace(/\r\n?/g, '\n'); if (t.includes('\0')) return toast('That is not a text file.'); if (t.length > MAX_TEXT) return toast('That file is too big: a page holds 200,000 characters.');
  const had = session.doc.text, lang = langOf(f.name); session.swap(lang !== 'text' && lang, () => { editor.box.value = t; session.edited(); }); editor.box.setSelectionRange(0, 0); editor.box.scrollTop = 0; if (had && had !== t) { toast('Opened ' + f.name + ' in place of the old text.'); back($('#open'), 'open'); }
}
$('#file').onchange = (e) => { read(e.target.files[0]); e.target.value = ''; };
editor.box.addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('Files')) e.preventDefault(); }); editor.box.addEventListener('drop', (e) => { if (e.dataTransfer.files.length) { e.preventDefault(); read(e.dataTransfer.files[0]); } });
themeButton(() => tools.theme()); session.people(); where(); guardLeave(() => session.doc.text.trim() && room.role !== 'guest');
export { editor, room, session };   // for the browser tests
