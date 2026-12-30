// PDF tools: every page of every file as a card to move, turn, drop or save. pdf-lib writes the new file; pdf.js draws the small pictures.
import { $, el, guardLeave, icon, save, themeButton, toast } from '../shared/ui.js'; import { busy, done, undo } from '../shared/press.js'; import { size, stem, taking, zip } from '../shared/files.js';
const list = $('#pages'), A4 = [595.28, 841.89], LIMIT = 2000; let pages = [], saved = true, lib, moving = null;
const need = () => (lib ||= import('./vendor/pdf-lib.min.js').catch(() => { lib = null; throw new Error('Could not load the PDF tools. Check your connection and try again.'); }));
let drawer; const draws = () => (drawer ||= import('./vendor/pdf.min.mjs').then((m) => { m.GlobalWorkerOptions.workerSrc = '/pdf/vendor/pdf.worker.min.mjs'; return m; }));
const seen = new IntersectionObserver((all) => { for (const e of all) if (e.isIntersecting) { seen.unobserve(e.target); const p = pages.find((x) => x.el === e.target); if (p) draw(p); } }, { rootMargin: '300px' });
async function draw(p) {
  const box = p.el.querySelector('.sheet'), put = (c) => { p.pic = c; box.replaceChildren(c); turn(p); };
  try {
    if (p.doc.bmp) { const k = Math.min(1, 360 / Math.max(p.doc.bmp.width, p.doc.bmp.height)), c = el('canvas', { width: p.doc.bmp.width * k || 1, height: p.doc.bmp.height * k || 1 }); c.getContext('2d').drawImage(p.doc.bmp, 0, 0, c.width, c.height); return put(c); }
    const view = await (p.doc.view ||= draws().then((m) => m.getDocument({ data: p.doc.bytes.slice(), useWasm: false, wasmUrl: '/pdf/vendor/', verbosity: 0 }).promise)), page = await view.getPage(p.n + 1), one = page.getViewport({ scale: 1 }), v = page.getViewport({ scale: 360 / Math.max(one.width, one.height) }), c = el('canvas', { width: Math.ceil(v.width), height: Math.ceil(v.height) });
    await page.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: v }).promise; page.cleanup(); put(c);
  } catch (e) { console.warn('No picture of this page', e); }   // its number stays in the picture's place, and everything else still works
}
const turn = (p) => { if (p.pic) p.pic.style.transform = p.turn ? `rotate(${p.turn}deg)` : ''; };
const PICS = { back: 'M15 5l-7 7 7 7', on: 'M9 5l7 7-7 7', turn: 'M20 11a8 8 0 1 0-2.3 6M20 5v6h-6', drop: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13' };
function card(p) {
  const act = (k, label, run) => el('button', { type: 'button', 'data-k': k, 'aria-label': label, title: label, innerHTML: icon(`<path d="${PICS[k]}"/>`), onclick: run });
  p.el = el('li', { draggable: true }, el('button', { type: 'button', className: 'sheet', onclick() { p.on = !p.on; show(); } }, el('span', { className: 'big' })), el('div', { className: 'cap' }, el('b'), el('span', { textContent: p.doc.name, title: p.doc.name })),
    el('div', { className: 'does' }, act('back', 'Move earlier', () => shift(p, -1)), act('on', 'Move later', () => shift(p, 1)), act('turn', 'Turn right', () => { p.turn = (p.turn + 90) % 360; saved = false; turn(p); }), act('drop', 'Remove page', () => remove([p]))));
  p.el.ondragstart = (e) => { moving = p; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); p.el.classList.add('moving'); }; p.el.ondragend = () => { p.el.classList.remove('moving'); moving = null; };
  p.el.ondragover = (e) => { if (!moving) return; e.preventDefault(); const to = pages.indexOf(p), from = pages.indexOf(moving); if (to !== from && from >= 0) { pages.splice(to, 0, pages.splice(from, 1)[0]); saved = false; show(); } }; p.el.ondrop = (e) => { if (moving) e.preventDefault(); };
  seen.observe(p.el); return p.el;
}
function shift(p, d) { const i = pages.indexOf(p); pages.splice(i, 1); pages.splice(i + d, 0, p); saved = false; const k = document.activeElement; show(); (k.disabled ? p.el.querySelector(`[data-k=${d < 0 ? 'on' : 'back'}]`) : k).focus(); p.el.scrollIntoView({ block: 'nearest' }); }
function remove(gone) { const was = pages, on = gone.map((p) => p.on), left = pages.filter((p) => !gone.includes(p)); pages = left; for (const p of gone) p.on = false; saved = false; show(); undo($(left.length ? '#take' : '#pick'), gone.length > 1 ? 'remove pages' : 'remove page', () => { pages = was; gone.forEach((p, i) => (p.on = on[i])); show(); }, () => pages === left && !pages.some((p) => p.on)); }
function show() {
  const n = pages.length, on = pages.filter((p) => p.on).length; pages.forEach((p, i) => { p.el.classList.toggle('on', p.on); const s = p.el.querySelector('.sheet'); s.setAttribute('aria-pressed', p.on); s.setAttribute('aria-label', `Page ${i + 1}, ${p.doc.name}. Select`); p.el.querySelector('b').textContent = i + 1; const big = p.el.querySelector('.big'); if (big) big.textContent = p.n + 1; p.el.querySelector('[data-k=back]').disabled = !i; p.el.querySelector('[data-k=on]').disabled = i === n - 1; });
  const now = pages.map((p) => p.el); if (now.length !== list.children.length || now.some((e, i) => e !== list.children[i])) list.replaceChildren(...now);
  for (const e of document.querySelectorAll('.has')) e.hidden = !n; $('.drop').classList.toggle('some', !!n); $('#hint').textContent = n ? 'Add more PDFs or photos. They go at the end.' : 'or drop PDFs and photos here'; $('#paper').hidden = !pages.some((p) => p.doc.bmp);
  $('#count').textContent = on ? `${on} of ${n} selected` : `${n} page${n === 1 ? '' : 's'}`; $('#one').textContent = on ? `Save ${on} page${on > 1 ? 's' : ''} as a PDF` : 'Save as one PDF'; $('#all').textContent = on === n && n ? 'Select none' : 'Select all'; $('#each').disabled = (on || n) < 2;
}
async function add(files) {
  await busy($('#pick'), 'Opening', async () => {
    const bad = []; let L; try { L = await need(); } catch (e) { return say(e.message); } say('');
    for (const f of files) {
      let doc; try {
        if (/pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)) { const bytes = new Uint8Array(await f.arrayBuffer()), pdf = await L.PDFDocument.load(bytes); doc = { name: f.name, bytes, pdf, count: pdf.getPageCount() }; }
        else { doc = { name: f.name, bmp: await createImageBitmap(f), png: f.type === 'image/png' && f, count: 1 }; }
      } catch (e) { bad.push(/encrypt/i.test(e.message) ? `${f.name} is protected, so its pages cannot be changed. Save a copy without protection first.` : /\.hei[cf]$/i.test(f.name) ? `${f.name}: this browser cannot open HEIC photos. Safari can.` : `${f.name} could not be opened. It may be damaged, or not a PDF or a photo.`); continue; }
      if (pages.length + doc.count > LIMIT) { bad.push(`${f.name} was left out: ${LIMIT} pages is the most.`); continue; }
      for (let n = 0; n < doc.count; n++) { const p = { doc, n, turn: 0, on: false }; card(p); pages.push(p); } saved = false;
    }
    say(bad.join(' ')); show();
  });
}
const say = (t) => { const s = $('#say'); s.textContent = t; s.classList.toggle('bad', !!t); };
// a photo becomes a JPEG without its position or camera details; a PNG keeps its sharp edges
async function photo(out, p) {
  const b = p.doc.bmp; if (p.doc.png) return out.embedPng(await p.doc.png.arrayBuffer());
  const k = Math.min(1, 4000 / Math.max(b.width, b.height)), c = el('canvas', { width: Math.round(b.width * k), height: Math.round(b.height * k) }), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0, c.width, c.height);
  const j = await new Promise((r) => c.toBlob(r, 'image/jpeg', .9)); if (!j) throw new Error(`${p.doc.name} is too big a photo for this browser.`); return out.embedJpg(await j.arrayBuffer());
}
async function build(some) {
  const L = await need(), out = await L.PDFDocument.create(), copies = new Map();
  for (const doc of new Set(some.map((p) => p.doc))) if (doc.pdf) { const mine = some.filter((p) => p.doc === doc), c = await out.copyPages(doc.pdf, mine.map((p) => p.n)); mine.forEach((p, i) => copies.set(p, c[i])); }
  for (const p of some) {
    let page = copies.get(p); if (page) out.addPage(page);
    else { const pic = await photo(out, p), a4 = $('#paper select').value === 'a4', wide = pic.width > pic.height, [w, h] = a4 ? (wide ? [A4[1], A4[0]] : A4) : [pic.width * .75, pic.height * .75], k = Math.min(w / pic.width, h / pic.height, a4 ? 9 : 1), pw = pic.width * k, ph = pic.height * k; page = out.addPage([w, h]); page.drawImage(pic, { x: (w - pw) / 2, y: (h - ph) / 2, width: pw, height: ph }); }
    if (p.turn) page.setRotation(L.degrees((page.getRotation().angle + p.turn) % 360));
  }
  return new Blob([await out.save()], { type: 'application/pdf' });
}
const chosen = () => { const on = pages.filter((p) => p.on); return on.length ? on : pages; }, title = () => stem(pages[0].doc.name);
const out = (b, text, run) => busy(b, text, async () => { say(''); try { await run(); } catch (e) { console.error(e); say(e.message.length < 120 ? e.message : 'The PDF could not be made. One of the files may be damaged.'); return; } done(b, 'Saved'); }, true);
$('#one').onclick = (e) => out(e.currentTarget, 'Making the PDF', async () => { const some = chosen(), f = await build(some); save(f, title() + (some.length < pages.length ? '-pages' : '-new') + '.pdf'); if (some.length === pages.length) saved = true; toast(`Saved. ${some.length} page${some.length > 1 ? 's' : ''}, ${size(f.size)}.`); });
$('#each').onclick = (e) => out(e.currentTarget, 'Splitting', async () => { const files = []; for (const p of chosen()) files.push({ name: `${stem(p.doc.name)}-page-${String(pages.indexOf(p) + 1).padStart(String(pages.length).length, '0')}.pdf`, blob: await build([p]) }); const z = await zip(files); save(z, title() + '-pages.zip'); toast(`Saved ${files.length} PDFs in one zip, ${size(z.size)}.`); });
$('#all').onclick = () => { const on = !pages.every((p) => p.on); for (const p of pages) p.on = on; show(); };
const some = () => { const on = pages.filter((p) => p.on); if (!on.length) toast('Press a page first to select it.'); return on; };
$('#turns').onclick = () => { for (const p of some()) { p.turn = (p.turn + 90) % 360; turn(p); } saved = false; }; $('#take').onclick = () => { const on = some(); if (on.length) remove(on); };
taking(add); themeButton(); show(); guardLeave(() => pages.length && !saved);
