import { $, copy, save, themeButton, toast } from '../shared/ui.js'; import { undo } from '../shared/press.js'; import { choice, stem, taking } from '../shared/files.js'; import { toCsv, toJson } from './csv.js';
const src = $('#src'), out = $('#out'), MAX = 2e7, SHOW = 2e6; let json = true, made = '', name = 'data', timer = 0;
const say = (t, bad) => { $('#say').textContent = t; $('#say').classList.toggle('bad', !!bad); };
function show() {
  made = ''; out.value = ''; const t = src.value, n = (k, w) => `${k.toLocaleString('en')} ${w}${k === 1 ? '' : 's'}`; try {
    if (!t.trim()) say('Nothing you paste leaves this tab.'); else if (json) { const r = toJson(t, { sep: $('#sep').value.replace('tab', '\t'), head: $('#head').checked, types: $('#types').checked }); made = JSON.stringify(r.data, null, 2); say(n(r.rows, 'row') + (r.odd ? `. ${n(r.odd, 'row')} did not have as many columns as the first line.` : '')); }
    else { const r = toCsv(t, $('#sep').value.replace('tab', '\t') || ','); made = r.text; say(n(r.rows, 'row')); }
  } catch (e) { say(e instanceof SyntaxError ? 'This is not valid JSON: ' + e.message : e.message, true); }
  out.value = made.length > SHOW ? made.slice(0, SHOW) + '\n… the rest is in the copy and the saved file' : made; $('#copy').disabled = $('#save').disabled = !made;
}
choice($('#mode'), (v) => { const was = made; json = v === 'json'; $('#from').textContent = json ? 'CSV' : 'JSON'; $('#to').textContent = json ? 'JSON' : 'CSV'; src.placeholder = json ? 'name,city\nAsha,Pune' : '[{"name": "Asha", "city": "Pune"}]'; $('#sep').options[0].textContent = json ? 'Work it out' : 'Comma'; if (was) src.value = was; show(); });
src.oninput = () => { clearTimeout(timer); timer = setTimeout(show, src.value.length > 2e5 ? 500 : 120); }; for (const id of ['sep', 'head', 'types']) $('#' + id).onchange = show;
$('#copy').onclick = (e) => copy(made, 'Copied', e.currentTarget); $('#save').onclick = () => save(new Blob([made], { type: json ? 'application/json' : 'text/csv' }), name + (json ? '.json' : '.csv'));
$('#clear').onclick = (e) => { if (!src.value) return; const was = src.value; src.value = ''; show(); undo(e.currentTarget, 'clear', () => { src.value = was; show(); }, () => !src.value); };
taking(async ([f]) => { if (f.size > MAX) return toast('That file is too big: 20 MB is the most.'); const t = await f.text(); if (t.includes('\0')) return toast('That is not a text file.'); name = stem(f.name); made = ''; src.value = t; const want = /\.json$/i.test(f.name) ? 'csv' : 'json'; $(`#mode [value=${want}]`).click(); show(); });
themeButton();
