// Compare two texts, side by side. On a phone each changed line is shown as old, then new.
import { $, el, guardLeave, themeButton, toast } from '../shared/ui.js';
import { undo as offer } from '../shared/press.js';
import { diff, rows, words } from './diff.js';
const A = $('#a'), B = $('#b'), out = $('#out'), MAX = 2e6, KEEP = 3, PAGE = 2000; let opt = {}, all = 0, marks = [], here = -1, timer = 0, open = 'a';
const lines = (t) => (t ? t.split('\n') : []);
// the words that differ inside a changed line, unless almost all of them do
function inside(x, y) {
  const a = words(x), b = words(y), d = diff(a, b, 300), L = [[], []]; let same = 0; for (const [k, f, t] of d) if (!k) same += a.slice(f, t).join('').trim().length;
  if (same * 4 < Math.max(x.trim().length, y.trim().length)) return [[x], [y]];
  for (const [k, f, t] of d) { const s = (k > 0 ? b : a).slice(f, t).join(''); if (k <= 0) L[0].push(k ? el('b', { textContent: s }) : s); if (k >= 0) L[1].push(k ? el('b', { textContent: s }) : s); }
  return L;
}
function row([k, i, j], a, b) {
  const left = i >= 0, right = j >= 0, [x, y] = k === 2 ? inside(a[i], b[j]) : [[left ? a[i] : ''], [right ? b[j] : '']], cell = (on, cls, kids) => el('span', { className: on ? cls : 'none' }, ...(on ? kids : []));
  return el('div', { className: 'row' + (k ? '' : ' same') }, el('span', { className: left ? 'n' : 'n gone', textContent: left ? i + 1 : '' }), cell(left, k ? 'del' : '', x), el('span', { className: right ? 'n' : 'n gone', textContent: right ? j + 1 : '' }), cell(right, k ? 'add' : '', y));
}
function show() {
  const a = lines(A.value), b = lines(B.value); marks = []; here = -1; out.scrollTop = 0;
  if (!A.value || !B.value) { $('#sum').textContent = 'Paste a text on each side. Nothing leaves this tab.'; out.replaceChildren(el('p', { className: 'empty', textContent: 'The differences show here as soon as both sides have text.' })); return nav(); }
  const R = rows(a, b, opt), add = R.filter((r) => r[0] > 0).length, del = R.filter((r) => r[0] === -1 || r[0] === 2).length;
  if (!add && !del) { $('#sum').textContent = 'No differences'; out.replaceChildren(el('p', { className: 'empty', textContent: A.value === B.value ? 'Both texts are exactly the same.' : 'The same, apart from what you chose to ignore.' })); return nav(); }
  all = R.filter((r, i) => r[0] && !(i && R[i - 1][0])).length;
  $('#sum').textContent = `${del} removed, ${add} added` + (R.rough ? '. Too different to line up exactly' : '');
  const near = new Uint8Array(R.length); R.forEach((r, i) => { if (r[0]) for (let k = Math.max(0, i - KEEP); k <= Math.min(R.length - 1, i + KEEP); k++) near[k] = 1; });
  const part = (from, all) => {   // long results are drawn a page at a time
    const f = document.createDocumentFragment(); let i = from, n = 0;
    for (; i < R.length && n < PAGE; ) { let z = i; while (!all && z < R.length && !near[z]) z++;
      if (z - i > 4) { const s = i, e = z; f.append(el('button', { className: 'fold', type: 'button', textContent: `Show ${e - s} lines that are the same`, onclick(ev) { ev.target.replaceWith(...R.slice(s, Math.min(e, s + PAGE)).map((r) => row(r, a, b))); } })); i = z; n++; continue; }
      const e = row(R[i], a, b); if (R[i][0] && !(i && R[i - 1][0])) marks.push(e); f.append(e); i++; n++; }
    if (i < R.length) f.append(el('button', { className: 'fold', type: 'button', textContent: 'Show more', onclick(ev) { ev.target.replaceWith(part(i)); nav(); } })); return f;
  };
  out.replaceChildren(part(0)); nav();
}
function nav() { $('#next').disabled = $('#prev').disabled = !marks.length; }
function step(d) { if (!marks.length) return; marks[here]?.classList.remove('here'); here = here < 0 ? (d > 0 ? 0 : marks.length - 1) : (here + d + marks.length) % marks.length; marks[here].classList.add('here'); $('#sum').textContent = `Change ${here + 1} of ${all}`; marks[here].scrollIntoView({ block: 'center' }); }
const soon = () => { clearTimeout(timer); timer = setTimeout(show, 200); }; A.oninput = B.oninput = soon; $('#next').onclick = () => step(1); $('#prev').onclick = () => step(-1);
for (const id of ['space', 'letters']) $('#' + id).onclick = (e) => { opt = { ...opt, [id]: !opt[id] }; e.currentTarget.setAttribute('aria-pressed', opt[id]); show(); };
$('#swap').onclick = () => { [A.value, B.value] = [B.value, A.value]; show(); };
async function read(f, box) { if (!f) return; if (f.size > MAX) return toast('That file is too big: 2 MB is the most.'); const t = (await f.text()).replace(/\r\n?/g, '\n'); if (t.includes('\0')) return toast('That is not a text file.'); const was = box.value; box.value = t; show(); if (was && was !== t) { toast(`Opened ${f.name} in place of the old text.`); offer($(`[data-open=${box.id}]`), 'open', () => { box.value = was; show(); }, () => box.value === t); } }
for (const b of document.querySelectorAll('[data-open]')) b.onclick = () => { open = b.dataset.open; $('#file').click(); };
$('#file').onchange = (e) => { read(e.target.files[0], $('#' + open)); e.target.value = ''; };
for (const box of [A, B]) { box.addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('Files')) e.preventDefault(); }); box.addEventListener('drop', (e) => { if (e.dataTransfer.files.length) { e.preventDefault(); read(e.dataTransfer.files[0], box); } }); }
themeButton(); show(); guardLeave(() => A.value.trim() && B.value.trim());
