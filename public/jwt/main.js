import { $, copy, el, save, themeButton, toast } from '../shared/ui.js'; import { choice, taking } from '../shared/files.js'; import { ago, encode, kindOf, toBytes, toText, token } from './decode.js';
const TIMES = { exp: ['Expires', 'Expired'], nbf: ['Valid from', 'Valid from'], iat: ['Issued', 'Issued'], auth_time: ['Signed in', 'Signed in'] }, when = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium' }), t = $('#token'), plain = $('#plain'), b64 = $('#b64');
const say = (id, text, bad) => { $(id).textContent = text; $(id).classList.toggle('bad', !!bad); }; let raw = null;
function read() {
  $('#parts').hidden = $('#times').hidden = true; if (!t.value.trim()) return say('#tsay', 'The token is read in this tab and goes nowhere.'); let r; try { r = token(t.value); } catch (e) { return say('#tsay', e.message, true); }
  $('#head').textContent = JSON.stringify(r.header, null, 2); $('#body').textContent = JSON.stringify(r.payload, null, 2); $('#parts').hidden = false;
  const rows = Object.entries(TIMES).filter(([k]) => Number.isFinite(r.payload[k]) && Math.abs(r.payload[k]) < 8e12).map(([k, [soon, past]]) => { const at = r.payload[k] * 1000, d = at - Date.now(); return el('li', { className: k === 'exp' && d < 0 ? 'bad' : '' }, el('b', { textContent: d < 0 ? past : soon }), ` ${when.format(at)}, ${ago(d)}`); });
  $('#times').replaceChildren(...rows); $('#times').hidden = !rows.length; say('#tsay', r.header.alg === 'none' || !r.signed ? 'This token has no signature, so anyone could have written it.' : `Signed with ${r.header.alg}. The signature is not checked here, so do not take this as proof that the token is real.`);
}
const url = () => $('#url').checked;
function enc() { raw = null; $('#asfile').hidden = true; b64.value = encode(new TextEncoder().encode(plain.value), url()); say('#bsay', ''); }
function dec() { raw = null; $('#asfile').hidden = true; try { const a = toBytes(b64.value), s = toText(a); plain.value = s ?? ''; if (s === null) { raw = a; $('#asfile').hidden = false; $('#asfile').textContent = `Save as a .${kindOf(a)} file`; say('#bsay', `This is a file, not text: ${a.length.toLocaleString('en')} bytes.`); } else say('#bsay', ''); } catch (e) { plain.value = ''; say('#bsay', e.message, true); } }
t.oninput = read; plain.oninput = enc; b64.oninput = dec; $('#url').onchange = () => { if (raw) b64.value = encode(raw, url()); else enc(); };
$('#asfile').onclick = () => raw && save(new Blob([raw]), 'decoded.' + kindOf(raw)); for (const b of document.querySelectorAll('[data-copy]')) b.onclick = () => { const e = $('#' + b.dataset.copy); copy(e.value ?? e.textContent, 'Copied', b); };
const pick = choice($('#mode'));
taking(async ([f]) => { if (f.size > 5e6) return toast('That file is too big: 5 MB is the most.'); const a = new Uint8Array(await f.arrayBuffer()), s = toText(a); pick('base64'); plain.value = s ?? ''; b64.value = encode(a, url()); if (s === null) { raw = a; $('#asfile').hidden = true; } say('#bsay', `${f.name} as Base64: ${b64.value.length.toLocaleString('en')} characters.`); });
themeButton(); read();
