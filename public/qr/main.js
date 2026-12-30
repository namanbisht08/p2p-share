import { $, el, save, themeButton, toast } from '../shared/ui.js'; import { done } from '../shared/press.js'; import { choice } from '../shared/files.js'; import { qrSvg } from '../rooms/qr.js'; import { wifi } from './words.js';
let mode = 'text', svg = '', timer = 0;
function show() {
  const t = mode === 'text' ? $('#text').value.trim() : $('#ssid').value ? wifi({ name: $('#ssid').value, pass: $('#kind').value === 'none' ? '' : $('#pass').value, kind: $('#kind').value, hidden: $('#unseen').checked }) : ''; $('#passf').hidden = $('#kind').value === 'none';
  svg = t ? qrSvg(t).replace('QR code for the link', 'QR code') : ''; if (svg) $('#code').innerHTML = svg; else $('#code').textContent = t ? '' : 'Your QR code shows here.'; const n = new TextEncoder().encode(t).length;
  $('#say').textContent = t && !svg ? 'That is too long for one QR code: about 2,300 letters is the most.' : n > 300 ? 'This much text makes a dense code. Print it large, and try it with a phone first.' : ''; $('#say').classList.toggle('bad', !!t && !svg); for (const id of ['png', 'svg']) $('#' + id).disabled = !svg;
}
choice($('#mode'), (v) => { mode = v; show(); }); $('.fields').oninput = () => { clearTimeout(timer); timer = setTimeout(show, 100); };
$('#svg').onclick = (e) => { save(new Blob([svg], { type: 'image/svg+xml' }), 'qr-code.svg'); done(e.currentTarget, 'Saved'); };
$('#png').onclick = async (e) => {   // whole pixels for every square, at least 1,000 across
  const b = e.currentTarget, n = +svg.match(/viewBox="0 0 (\d+)/)[1], k = Math.ceil(1000 / n), c = el('canvas', { width: n * k, height: n * k }), i = new Image(), u = URL.createObjectURL(new Blob([svg.replace('<svg ', `<svg width="${n * k}" height="${n * k}" `)], { type: 'image/svg+xml' }));
  try { i.src = u; await i.decode(); c.getContext('2d').drawImage(i, 0, 0, n * k, n * k); save(await new Promise((r) => c.toBlob(r, 'image/png')), 'qr-code.png'); done(b, 'Saved'); } catch { toast('Could not make the picture. Save the SVG instead.'); } finally { URL.revokeObjectURL(u); }
};
themeButton(); show();
