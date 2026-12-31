// Sign a PDF: pdf.js shows the pages, the marks are pictures laid over them, and pdf-lib writes them into a copy.
import { $, el, guardLeave, icon, save, themeButton } from '../shared/ui.js'; import { busy, done, undo } from '../shared/press.js'; import { stem, taking } from '../shared/files.js';
let doc = null, saved = true, sign = null; const say = (t) => { $('#say').textContent = t; $('#say').classList.toggle('bad', !!t); }, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let lib, view; const need = () => (lib ||= import('../pdf/vendor/pdf-lib.min.js')), draws = () => (view ||= import('../pdf/vendor/pdf.min.mjs').then((m) => { m.GlobalWorkerOptions.workerSrc = '/pdf/vendor/pdf.worker.min.mjs'; return m; }));
const near = new IntersectionObserver((all) => { for (const e of all) if (e.isIntersecting) { near.unobserve(e.target); draw(doc?.pages.find((p) => p.el === e.target)); } }, { rootMargin: '900px' });

async function add([f]) {
  if (doc && !saved && !confirm('Leave this PDF without saving it?')) return;
  await busy($('#pick'), 'Opening', async () => {
    say(''); let L, m; try { [L, m] = await Promise.all([need(), draws()]); } catch { lib = view = null; return say('Could not load the PDF tools. Check your connection and try again.'); }
    try {
      const bytes = new Uint8Array(await f.arrayBuffer()); await L.PDFDocument.load(bytes); const pdf = await m.getDocument({ data: bytes.slice(), useWasm: false, wasmUrl: '/pdf/vendor/', verbosity: 0 }).promise, pages = [];
      for (let n = 1; n <= pdf.numPages; n++) { const page = await pdf.getPage(n), v = page.getViewport({ scale: 1 }), e = el('li', { className: 'pg', 'aria-label': 'Page ' + n }, el('span', { textContent: 'Page ' + n })); e.style.aspectRatio = v.width / v.height; pages.push({ n, page, v, el: e, marks: [] }); }
      near.disconnect(); doc?.pdf.destroy(); doc = { name: f.name, bytes, pages, pdf }; saved = true; $('#pages').replaceChildren(...pages.map((p) => p.el)); for (const p of pages) near.observe(p.el);
    } catch (e) { return say(/encrypt/i.test(e.message) ? `${f.name} is protected, so it cannot be changed. Save a copy without protection first.` : `${f.name} could not be opened. It may be damaged, or not a PDF.`); }
    show();
  });
}
async function draw(p) { if (!p) return; const w = Math.min(1720, p.el.clientWidth * Math.min(2, devicePixelRatio || 1)), v = p.page.getViewport({ scale: w / p.v.width }), c = el('canvas', { width: Math.ceil(v.width), height: Math.ceil(v.height) }); try { await p.page.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: v }).promise; p.el.querySelector('span')?.replaceWith(c); } catch (e) { console.warn('No picture of this page', e); } }
const marks = () => doc?.pages.flatMap((p) => p.marks) || [];
function show() { $('.drop').classList.toggle('some', !!doc); $('#main').classList.toggle('busy', !!doc); $('#hint').textContent = doc ? doc.name : 'or drop a PDF here'; $('#pick').textContent = doc ? 'Another PDF' : 'Choose a PDF'; $('#pick').classList.toggle('go', !doc); $('#bar').hidden = !doc; $('#one').disabled = !marks().length; }

// ---------- marks: x, y and w are parts of the page's width; tall is height over width ----------
const DROP = icon('<path d="M6 6l12 12M18 6L6 18"/>'), SIZE = icon('<path d="M8 16L16 8M16 13v-5h-5M8 11v5h5"/>');
function middle() { let best = doc.pages[0], most = -1; for (const p of doc.pages) { const r = p.el.getBoundingClientRect(), n = Math.min(innerHeight, r.bottom) - Math.max(120, r.top); if (n > most) { most = n; best = p; } } return best; }   // the page being looked at
function put({ url, png, tall, wide, what }) {
  const p = middle(), r = p.el.getBoundingClientRect(), W = r.width, H = p.v.height / p.v.width, m = { p, url, png, tall, w: wide, what, x: .5 - wide / 2, y: clamp(((Math.max(130, r.top) + Math.min(innerHeight, r.bottom)) / 2 - r.top) / W - wide * tall / 2 + (p.marks.length % 5) * .03, 0, H - wide * tall) };
  const drop = el('button', { type: 'button', className: 'off', 'aria-label': 'Remove ' + what }), size = el('button', { type: 'button', className: 'size', 'aria-label': `Size of ${what}. Use the arrow keys` }); drop.innerHTML = DROP; size.innerHTML = SIZE;
  m.el = el('div', { className: 'mk', tabIndex: 0, role: 'group', 'aria-label': `${what}. Move it with the arrow keys` }, el('img', { src: url, alt: '', draggable: false }), drop, size); p.el.append(m.el); p.marks.push(m); place(m); const at = m.el.getBoundingClientRect(); if (at.bottom > innerHeight || at.top < $('#bar').getBoundingClientRect().bottom) m.el.scrollIntoView({ block: 'center' });
  drop.onclick = () => { p.marks = p.marks.filter((x) => x !== m); m.el.remove(); saved = false; show(); undo($('#sign'), 'remove', () => { p.marks.push(m); p.el.append(m.el); show(); }, () => doc.pages.includes(p) && !p.marks.includes(m)); };
  m.el.onpointerdown = (e) => {
    if (e.button || drop.contains(e.target)) return; e.preventDefault(); const big = size.contains(e.target); (big ? size : m.el).focus({ preventScroll: true }); m.el.setPointerCapture(e.pointerId); const at = { x: m.x, y: m.y, w: m.w }, W = p.el.clientWidth, x0 = e.clientX, y0 = e.clientY;
    m.el.onpointermove = (v) => { const dx = (v.clientX - x0) / W, dy = (v.clientY - y0) / W; if (big) m.w = at.w + (dx + dy / m.tall) / 2; else { m.x = at.x + dx; m.y = at.y + dy; } place(m); saved = false; }; m.el.onpointerup = m.el.onpointercancel = () => { m.el.onpointermove = null; };
  };
  m.el.onkeydown = (e) => { const s = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], k = e.shiftKey ? .03 : .004; if (e.key === 'Delete' || (e.key === 'Backspace' && e.target === m.el)) { e.preventDefault(); return drop.click(); } if (!s) return; e.preventDefault(); if (e.target === size) m.w += (s[0] || -s[1]) * k; else { m.x += s[0] * k; m.y += s[1] * k; } place(m); saved = false; };
  saved = false; show(); m.el.focus({ preventScroll: true });
}
function place(m) { const H = m.p.v.height / m.p.v.width; m.w = clamp(m.w, .03, Math.min(1, H / m.tall)); m.x = clamp(m.x, 0, 1 - m.w); m.y = clamp(m.y, 0, H - m.w * m.tall); Object.assign(m.el.style, { left: m.x * 100 + '%', top: m.y / H * 100 + '%', width: m.w * 100 + '%', aspectRatio: 1 / m.tall }); }

// ---------- the signature ----------
const pad = $('#pad'), sheet = $('#ink canvas'), g = sheet.getContext('2d'); let lines = [], ink = '#14213d';
const paint = (c, k = 1) => { c.lineCap = c.lineJoin = 'round'; c.strokeStyle = c.fillStyle = ink; c.lineWidth = sheet.width / 130 * k; for (const l of lines) { c.beginPath(); if (l.length < 3) { c.arc(l[0][0], l[0][1], c.lineWidth * .7, 0, 7); c.fill(); continue; } c.moveTo(...l[0]); for (let i = 1; i < l.length - 1; i++) c.quadraticCurveTo(...l[i], (l[i][0] + l[i + 1][0]) / 2, (l[i][1] + l[i + 1][1]) / 2); c.lineTo(...l.at(-1)); c.stroke(); } };
const wash = () => { g.clearRect(0, 0, sheet.width, sheet.height); paint(g); $('#use').disabled = $('#wipe').disabled = !lines.length; };
sheet.onpointerdown = (e) => { if (e.button) return; e.preventDefault(); sheet.setPointerCapture(e.pointerId); const r = sheet.getBoundingClientRect(), k = sheet.width / r.width, at = (v) => [(v.clientX - r.left) * k, (v.clientY - r.top) * k], l = [at(e)]; lines.push(l); wash(); sheet.onpointermove = (m) => { for (const v of m.getCoalescedEvents?.() || [m]) l.push(at(v)); wash(); }; sheet.onpointerup = sheet.onpointercancel = () => { sheet.onpointermove = null; }; };
const toPng = (c) => new Promise((ok) => c.toBlob(ok, 'image/png'));
async function picture(w, h, paintIt, wide, what) { const c = el('canvas', { width: Math.ceil(w), height: Math.ceil(h) }), x = c.getContext('2d'); paintIt(x); const b = await toPng(c); return { png: await b.arrayBuffer(), url: c.toDataURL(), tall: c.height / c.width, wide, what }; }
$('#sign').onclick = () => { if (sign) return put(sign); pad.showModal(); lines = []; fit(); };
// the sheet follows the screen: a phone turned on its side gives more room, and what is drawn so far comes along
function fit() { const w = Math.round(sheet.clientWidth * 2.5), h = Math.round(sheet.clientHeight * 2.5), k = Math.min(w / sheet.width, h / sheet.height); lines = lines.map((l) => l.map(([x, y]) => [x * k, y * k])); sheet.width = w; sheet.height = h; wash(); }
addEventListener('resize', () => { if (pad.open) fit(); });
$('#pen').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; ink = b.value; for (const x of $('#pen').children) x.setAttribute('aria-pressed', String(x === b)); wash(); };
$('#wipe').onclick = () => { const was = lines, left = []; lines = left; wash(); $('#wipe').disabled = false; undo($('#wipe'), 'clear', () => { lines = was; wash(); }, () => lines === left && !left.length); setTimeout(() => { if (!lines.length) $('#wipe').disabled = true; }, 6400); };
$('#no').onclick = () => pad.close();
$('#use').onclick = async () => { const all = lines.flat(), e = sheet.width / 100, x = Math.min(...all.map((q) => q[0])) - e, y = Math.min(...all.map((q) => q[1])) - e, w = Math.max(...all.map((q) => q[0])) + e - x, h = Math.max(...all.map((q) => q[1])) + e - y; sign = await picture(w, h, (c) => { c.translate(-x, -y); paint(c); }, Math.min(.32, .32 * w / h / 2), 'Signature'); pad.close(); put(sign); };
// ---------- words: drawn as a picture too, so any script works ----------
async function words(t) { const f = '500 80px "Mona Sans",system-ui,sans-serif', m = el('canvas').getContext('2d'); await document.fonts.load(f, t).catch(() => {}); m.font = f; const w = m.measureText(t).width + 16; put(await picture(w, 112, (c) => { c.font = f; c.fillStyle = '#14213d'; c.textBaseline = 'middle'; c.fillText(t, 8, 58); }, Math.min(.9, w / 112 * .026), t)); }
$('#date').onclick = () => words(new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }));
$('#words').onclick = () => { $('#line').value = ''; $('#type').returnValue = ''; $('#type').showModal(); }; $('#tno').onclick = () => $('#type').close(''); $('#type').onclose = () => { const t = $('#line').value.trim(); if ($('#type').returnValue === 'ok' && t) words(t); };

$('#one').onclick = (e) => { const b = e.currentTarget; busy(b, 'Saving', async () => {
  try {
    const L = await need(), out = await L.PDFDocument.load(doc.bytes), pics = new Map();
    for (const p of doc.pages) for (const m of p.marks) {   // the page may be turned: its own idea of "up" decides where the picture's lower left corner goes
      if (!pics.has(m.png)) pics.set(m.png, await out.embedPng(m.png)); const W = p.v.width, h = m.w * m.tall * W, [x, y] = p.v.convertToPdfPoint(m.x * W, m.y * W + h); out.getPage(p.n - 1).drawImage(pics.get(m.png), { x, y, width: m.w * W, height: h, rotate: L.degrees(p.v.rotation) });
    }
    save(new Blob([await out.save()], { type: 'application/pdf' }), stem(doc.name) + '-signed.pdf'); saved = true;
  } catch (x) { console.error(x); return say('The PDF could not be saved. It may be damaged.'); } done(b, 'Saved');
}, true); };
taking(add); guardLeave(() => marks().length && !saved); themeButton(); show();
