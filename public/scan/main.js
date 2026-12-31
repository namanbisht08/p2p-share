// Scan to PDF: photos in, found corners to correct by hand, straight pages out. The work on the pixels is in paper.js.
import { $, el, guardLeave, save, themeButton } from '../shared/ui.js'; import { busy, done, undo } from '../shared/press.js'; import { stem, taking } from '../shared/files.js'; import { ALL, clean, convex, corners, shape, straight } from './paper.js';
const LONG = 2600, OUT = 2200, SMALL = 760, LIMIT = 60; let pages = [], now = null, saved = true, lib, turn = 0;
const canvas = (w, h) => el('canvas', { width: w, height: h }), say = (t) => { $('#say').textContent = t; $('#say').classList.toggle('bad', !!t); }, coarse = matchMedia('(pointer:coarse)').matches;
const scaled = (pic, long) => { const k = Math.min(1, long / Math.max(pic.width, pic.height)), c = canvas(Math.max(1, Math.round(pic.width * k)), Math.max(1, Math.round(pic.height * k))); c.getContext('2d', { willReadFrequently: true }).drawImage(pic, 0, 0, c.width, c.height); return c; };
const pixels = (c) => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
const blob = (c, q) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('This photo is too big for this browser.'))), 'image/jpeg', q));
// a page: file (the photo, made smaller and without its details), small (for the screen), q (corners), look, out (the finished small picture)
function make(src, p, most) { const im = pixels(src), [W, H] = shape(p.q, im.width, im.height, most), o = straight(im, p.q, W, H); if (p.look !== 'photo') clean(o, p.look === 'grey'); const c = canvas(W, H); c.getContext('2d').putImageData(new ImageData(o.data, W, H), 0, 0); return c; }
const redo = (p) => { p.out = make(p.small, p, SMALL); };

async function add(files) {
  await busy($('#pick'), 'Reading', async () => {
    say(''); const bad = [];
    for (const f of files) {
      if (pages.length >= LIMIT) { bad.push(`${LIMIT} pages is the most for one PDF.`); break; }
      try { const pic = await createImageBitmap(f), big = scaled(pic, LONG); pic.close(); const small = scaled(big, SMALL), q = corners(pixels(scaled(small, 260))), p = { name: f.name, file: await blob(big, .92), small, q: q || ALL.map((x) => [...x]), found: !!q, look: 'clean' }; big.width = 0; redo(p); pages.push(p); now = p; saved = false; }
      catch { bad.push(/\.hei[cf]$/i.test(f.name) ? `${f.name}: this browser cannot open HEIC photos. Safari can.` : `${f.name} could not be opened as a photo.`); }
    }
    say(bad.join(' ')); show();
  });
}
function put(at, c) { at.width = c.width; at.height = c.height; at.getContext('2d').drawImage(c, 0, 0); }
function spots() {   // the corners, over the photo as it is shown
  const f = $('#from'), s = $('#stage'); if (!now || !f.offsetWidth) return; const xy = now.q.map(([x, y]) => [f.offsetLeft + x * f.offsetWidth, f.offsetTop + y * f.offsetHeight]);
  s.querySelectorAll('.dot').forEach((d, i) => { d.style.left = xy[i][0] + 'px'; d.style.top = xy[i][1] + 'px'; }); $('#line polygon').setAttribute('points', xy.join(' '));
}
function show() {
  const n = pages.length, i = pages.indexOf(now); $('.drop').classList.toggle('some', !!n); $('#main').classList.toggle('busy', !!n); $('#hint').textContent = n ? 'Add the next page.' : coarse ? 'Lay the page flat, on something darker than the paper.' : 'or drop photos of your pages here'; $('#edit').hidden = $('#save').hidden = !n;
  if (now) { put($('#from'), now.small); put($('#to'), now.out); $('#which').textContent = `Page ${i + 1}`; for (const b of $('#look').children) b.setAttribute('aria-pressed', String(b.value === now.look)); if (!now.found && !$('#say').textContent) $('#say').textContent = 'The edges of this page were not clear, so all of the photo is used. Drag the corners to fit.'; spots(); }
  $('#pages').replaceChildren(...(n > 1 ? pages.map((p, k) => { const c = scaled(p.out, 200); return el('li', {}, el('button', { type: 'button', 'aria-label': `Page ${k + 1}`, 'aria-current': String(p === now), onclick: () => { now = p; say(''); show(); $('#pages').children[k].firstChild.focus({ preventScroll: true }); } }, c, el('b', { textContent: k + 1 }))); }) : []));
  $('#count').textContent = `${n} page${n === 1 ? '' : 's'}`; $('#back').hidden = $('#on').hidden = n < 2; $('#back').disabled = !i; $('#on').disabled = i === n - 1;
}
const again = () => { cancelAnimationFrame(turn); turn = requestAnimationFrame(() => { redo(now); saved = false; now.found = true; $('#say').textContent = ''; show(); }); };
function move(i, x, y) { const q = now.q.map((c) => [...c]); q[i] = [Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))]; if (convex(q)) { now.q = q; spots(); return true; } }   // corners may not cross
document.querySelectorAll('.dot').forEach((d, i) => {
  d.onpointerdown = (e) => { if (e.button) return; d.setPointerCapture(e.pointerId); const f = $('#from').getBoundingClientRect(), [x, y] = now.q[i], dx = f.left + x * f.width - e.clientX, dy = f.top + y * f.height - e.clientY; let hit = false; d.onpointermove = (m) => { hit = move(i, (m.clientX + dx - f.left) / f.width, (m.clientY + dy - f.top) / f.height) || hit; }; d.onpointerup = d.onpointercancel = () => { d.onpointermove = d.onpointerup = d.onpointercancel = null; if (hit) again(); }; };
  d.onkeydown = (e) => { const s = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!s) return; e.preventDefault(); const k = e.shiftKey ? .03 : .005; if (move(i, now.q[i][0] + s[0] * k, now.q[i][1] + s[1] * k)) again(); };
});
new ResizeObserver(spots).observe($('#stage')); $('#stage').addEventListener('touchstart', (e) => { if (e.target.className === 'dot') e.preventDefault(); }, { passive: false });
$('#look').onclick = (e) => { const b = e.target.closest('button'); if (b) { now.look = b.value; again(); } };
$('#turn').onclick = () => { now.q = [now.q[3], now.q[0], now.q[1], now.q[2]]; again(); }; $('#whole').onclick = () => { now.q = ALL.map((x) => [...x]); again(); };
$('#drop').onclick = () => { const was = pages, p = now, i = pages.indexOf(p), left = pages.filter((x) => x !== p); pages = left; now = left[Math.min(i, left.length - 1)] || null; saved = !left.length; say(''); show(); undo($(left.length ? '#drop' : '#pick'), 'remove page', () => { pages = was; now = p; saved = false; show(); }, () => pages === left); };
const shift = (d) => { const i = pages.indexOf(now); pages.splice(i, 1); pages.splice(i + d, 0, now); saved = false; show(); }; $('#back').onclick = () => shift(-1); $('#on').onclick = () => shift(1);
$('#one').onclick = (e) => { const b = e.currentTarget; busy(b, 'Making the PDF', async () => {
  say(''); try {
    lib ||= import('../pdf/vendor/pdf-lib.min.js').catch(() => { lib = null; throw new Error('Could not load the PDF maker. Check your connection and try again.'); }); const L = await lib, out = await L.PDFDocument.create();
    for (const p of pages) { const pic = await createImageBitmap(p.file), big = scaled(pic, LONG); pic.close(); const c = make(big, p, OUT), j = await out.embedJpg(await (await blob(c, .84)).arrayBuffer()), W = c.width > c.height ? 841.89 : 595.28, H = W * c.height / c.width, page = out.addPage([W, H]); page.drawImage(j, { x: 0, y: 0, width: W, height: H }); big.width = c.width = 0; await new Promise((r) => setTimeout(r)); }
    save(new Blob([await out.save()], { type: 'application/pdf' }), (/^(image|img|dsc|pxl|photo|screenshot)/i.test(pages[0].name) ? 'scan' : stem(pages[0].name)) + '.pdf'); saved = true;
  } catch (x) { console.error(x); return say(x.message.length < 120 ? x.message : 'The PDF could not be made. Try fewer pages.'); } done(b, 'Saved');
}, true); };
$('#snap').hidden = !coarse; if (coarse) { $('#pick').classList.remove('go'); $('#snap').onclick = () => $('#cam').click(); $('#cam').onchange = () => { const f = [...$('#cam').files]; $('#cam').value = ''; if (f.length) add(f); }; }
taking(add); guardLeave(() => pages.length && !saved); themeButton(); show();
