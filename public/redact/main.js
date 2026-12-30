// Hide private details: labels in place of what is found in text, and solid black boxes over a picture.
import { $, copy, el, guardLeave, save, themeButton, toast } from '../shared/ui.js'; import { busy, done, undo } from '../shared/press.js'; import { choice, stem, taking } from '../shared/files.js'; import { KINDS, hide } from './find.js';
const src = $('#src'), out = $('#out'), off = new Set(), MAX = 2e6; let timer = 0;
for (const [k, name] of KINDS) if (name) $('.kinds').append(el('label', { className: 'chk' }, el('input', { type: 'checkbox', checked: true, onchange(e) { e.target.checked ? off.delete(k) : off.add(k); show(); } }), name, el('i', { id: 'n-' + k })));
function show() {
  const r = hide(src.value, off, $('#words').value.split(',').map((w) => w.trim()).filter(Boolean)); out.value = r.text; for (const [k, name] of KINDS) if (name) $('#n-' + k).textContent = r.count[k] || '';
  $('#found').textContent = !src.value.trim() ? 'Nothing you paste leaves this tab.' : r.total ? `${r.total} hidden. Read it through before you share it: some details have no pattern to find.` : 'Nothing found. Read it through yourself too: names and addresses have no pattern to find.'; $('#copy').disabled = !src.value;
}
src.oninput = $('#words').oninput = () => { clearTimeout(timer); timer = setTimeout(show, 150); }; $('#copy').onclick = (e) => copy(out.value, 'Copied', e.currentTarget);
$('#clear').onclick = (e) => { if (!src.value) return; const was = src.value; src.value = ''; show(); undo(e.currentTarget, 'clear', () => { src.value = was; show(); }, () => !src.value); };
// ---------- the picture ----------
const c = $('#pic'), g = c.getContext('2d'); let bmp = null, name = '', type = '', boxes = [], now = null, saved = true;
function paint() { if (!bmp) return; g.drawImage(bmp, 0, 0, c.width, c.height); g.fillStyle = '#000'; for (const b of now ? [...boxes, now] : boxes) g.fillRect(Math.min(b[0], b[2]), Math.min(b[1], b[3]), Math.abs(b[2] - b[0]), Math.abs(b[3] - b[1])); $('#back').disabled = !boxes.length; $('#keep').disabled = !boxes.length; $('#boxes').textContent = boxes.length ? `${boxes.length} box${boxes.length > 1 ? 'es' : ''}` : 'Drag over what you want to hide'; }
const at = (e) => { const r = c.getBoundingClientRect(); return [Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * c.width), Math.round(Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) * c.height)]; };
c.onpointerdown = (e) => { if (e.button || now) return; e.preventDefault(); c.setPointerCapture(e.pointerId); const [x, y] = at(e); now = [x, y, x, y]; };
c.onpointermove = (e) => { if (!now) return; const [x, y] = at(e); now[2] = x; now[3] = y; paint(); };
c.onpointerup = () => { if (!now) return; const k = c.width / c.getBoundingClientRect().width; if (Math.abs(now[2] - now[0]) > 4 * k && Math.abs(now[3] - now[1]) > 4 * k) { boxes.push(now); saved = false; } now = null; paint(); }; c.onpointercancel = () => { now = null; paint(); };
$('#back').onclick = () => { boxes.pop(); paint(); };
$('#keep').onclick = (e) => { const b = e.currentTarget; busy(b, 'Saving', () => new Promise((r) => c.toBlob((f) => { if (f) { save(f, stem(name) + '-hidden.' + (type === 'image/jpeg' ? 'jpg' : 'png')); saved = true; } else toast('This picture is too big for this browser to save.'); r(f); }, type, .92))).then((f) => f && done(b, 'Saved')); };
const pick = choice($('#mode'));
taking(async ([f]) => {
  if (/^text\/|json|\.(log|txt|csv|env|ya?ml|md)$/i.test(f.type + ' ' + f.name)) { if (f.size > MAX) return toast('That text is too long: 2 MB is the most.'); src.value = await f.text(); pick('text'); return show(); }
  let b; try { b = await createImageBitmap(f); } catch { return toast('This browser cannot open that. Pick a picture or a text file.'); }
  const k = Math.min(1, Math.sqrt(16e6 / (b.width * b.height))); bmp?.close(); bmp = b; name = f.name || 'screenshot.png'; type = f.type === 'image/jpeg' ? 'image/jpeg' : 'image/png'; boxes = []; saved = true; c.width = b.width * k; c.height = b.height * k; $('#work').hidden = false; $('.drop').classList.add('some'); pick('picture'); paint();
});
themeButton(); show(); guardLeave(() => !saved);
