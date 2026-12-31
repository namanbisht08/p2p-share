// Image tools: shrink, resize and convert many pictures at once. Every picture is drawn again, which leaves its position and camera details behind.
import { $, el, icon, save, themeButton, toast } from '../shared/ui.js'; import { busy, done, undo } from '../shared/press.js'; import { size, stem, taking, zip } from '../shared/files.js'; import { hidden } from './meta.js'; import { shrink } from './shrink.js';
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }; let items = [], run = 0, timer = 0;
const opts = () => ({ as: $('#as').value, side: +$('#sidepx').value || 0, q: $('#q').value / 100, kb: Math.max(0, +$('#kb').value || 0) });
async function work(it, o, mine) {
  const type = o.as === 'same' ? (EXT[it.file.type] ? it.file.type : 'image/jpeg') : o.as; let r;
  try {
    const b = await createImageBitmap(it.file).catch(() => { throw new Error(/hei[cf]/i.test(it.file.type + it.file.name) ? 'This browser cannot open HEIC photos. Safari can.' : 'This is not a picture this browser can open.'); });
    try { r = await shrink(b, { ...o, type }); r.from = [b.width, b.height]; } finally { b.close(); }
    if (r.blob.size >= it.file.size && type === it.file.type && r.w === r.from[0] && r.h === r.from[1] && !it.meta.any) { r.blob = it.file; r.kept = true; r.over = !!o.kb && it.file.size > o.kb * 1000; }
  } catch (e) { r = { bad: e.message }; }
  if (mine !== run || !items.includes(it)) return; it.out = r; it.name = r.blob && stem(it.file.name) + '.' + EXT[type]; row(it);
}
async function again() { const mine = ++run, o = opts(); $('#kbnote').hidden = !(o.kb && o.as === 'image/png'); for (const it of items) { it.out = null; row(it); } total(); for (const it of [...items]) { if (mine !== run) return; if (!it.out) await work(it, o, mine); } if (mine === run) total(); }
function row(it) {
  it.el ||= el('li', {}, el('img', { alt: '', width: 72, height: 72, src: it.url }), el('div', { className: 'inf' }, el('b', { textContent: it.file.name }), el('p', { className: 'say nums' }), el('p', { className: 'say notes' })), el('button', { type: 'button', className: 'btn', textContent: 'Save', 'aria-label': 'Save ' + it.file.name, onclick(e) { save(it.out.blob, it.name); done(e.currentTarget, 'Saved'); } }), el('button', { type: 'button', className: 'x', 'aria-label': 'Remove ' + it.file.name, innerHTML: icon('<path d="M6 6l12 12M18 6L6 18"/>'), onclick: () => drop([it]) }));
  const r = it.out, [nums, notes] = it.el.querySelectorAll('.say'), part = r?.blob && Math.round(100 - (100 * r.blob.size) / it.file.size); it.el.querySelector('.btn').disabled = !r?.blob; nums.classList.toggle('bad', !!r?.bad);
  nums.replaceChildren(...(!r ? ['Working'] : r.bad ? [r.bad] : [`${size(it.file.size)} to `, el('b', { textContent: size(r.blob.size) }), part > 0 ? `, ${part}% smaller` : part < 0 ? ', larger than before' : '', `. ${r.w} × ${r.h}`]));
  notes.textContent = !r?.blob ? '' : [it.meta.place ? 'Location removed.' : it.meta.any ? 'Camera and other hidden details removed.' : '', r.kept ? 'Already as small as it gets, so it is unchanged.' : '', r.over ? 'Could not get it that small.' : ''].filter(Boolean).join(' ');
}
function total() { const ok = items.filter((i) => i.out?.blob), a = ok.reduce((n, i) => n + i.file.size, 0), b = ok.reduce((n, i) => n + i.out.blob.size, 0), busy = items.some((i) => !i.out); for (const e of document.querySelectorAll('.has')) e.hidden = !items.length; $('.drop').classList.toggle('some', !!items.length); $('#hint').textContent = items.length ? 'Add more pictures.' : 'or drop pictures here, or paste one'; $('#list').replaceChildren(...items.map((i) => i.el)); $('#sum').textContent = busy ? 'Working' : ok.length ? `${ok.length} picture${ok.length > 1 ? 's' : ''}: ${size(a)} to ${size(b)}` : ''; $('#every').disabled = busy || !ok.length; $('#every').textContent = ok.length > 1 ? 'Save all as a zip' : 'Save'; }
function drop(gone) { const was = items, left = items.filter((i) => !gone.includes(i)); items = left; total(); undo($(left.length ? '#clear' : '#pick'), 'remove', () => { items = was; again(); }, () => items === left); }
async function add(files) { const now = []; for (const file of files.slice(0, 200)) { const it = { file, url: URL.createObjectURL(file), meta: file.size < 1e8 ? hidden(new Uint8Array(await file.arrayBuffer())) : { any: true } }; row(it); now.push(it); } if (files.length > 200) toast('200 pictures at a time is the most. The rest were left out.'); items = [...items, ...now]; again(); }
const soon = () => { clearTimeout(timer); timer = setTimeout(again, 250); }; for (const id of ['as', 'sidepx']) $('#' + id).onchange = again; $('#kb').oninput = soon; $('#q').oninput = () => { $('#qv').textContent = $('#q').value; soon(); };
$('#every').onclick = (e) => { const b = e.currentTarget, ok = items.filter((i) => i.out?.blob); if (ok.length === 1) { save(ok[0].out.blob, ok[0].name); return done(b, 'Saved'); } busy(b, 'Packing', async () => save(await zip(ok.map((i) => ({ name: i.name, blob: i.out.blob }))), 'pictures.zip')).then(() => done(b, 'Saved')); };
$('#clear').onclick = () => items.length && drop(items); taking(add); themeButton(); total();
