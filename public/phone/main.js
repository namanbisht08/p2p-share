// Phone to computer: a room where files have a line of their own (parcel.js). Whoever shows the code is the host, and sends to every device that joined.
import { $, copy, el, guardLeave, icon, save, themeButton, toast } from '../shared/ui.js'; import { busy, done, sure } from '../shared/press.js'; import { size, taking, zip } from '../shared/files.js';
import { Room } from '../rooms/connection.js'; import { invite } from '../rooms/invite.js'; import { MOST, sender, taker } from './parcel.js';
const lines = new Map(), items = [], phone = matchMedia('(pointer:coarse)').matches; let shown = '', more = false, met = false;
const room = new Room('phone', {
  wire(pc, id) {   // both ends open the same numbered line, so neither has to wait to be told of it
    const dc = pc.createDataChannel('files', { negotiated: true, id: 100 }), t = taker({ begin: (f) => add({ ...f, mine: false, k: 0 }), move: (i, k) => { i.k = k; tick(i); }, done: (i, blob) => { i.k = 1; i.blob = blob; draw1(i); all(); }, fail: (i) => { i.bad = true; draw1(i); } });
    dc.binaryType = 'arraybuffer'; dc.onmessage = (e) => t.hear(e.data); lines.get(id)?.drop(); lines.set(id, { dc, send: sender(dc), drop: t.drop }); dc.onclose = () => { t.drop(); if (lines.get(id)?.dc === dc) lines.delete(id); };
  },
  snapshot: () => 0, load() { met = true; },
  message(m) { if (m.t === 'text' && typeof m.v === 'string' && m.v) add({ text: m.v.slice(0, 100000), mine: false, k: 1 }); },
  changed() { for (const [id, l] of lines) if (/clos/.test(l.dc.readyState)) { l.drop(); lines.delete(id); } draw(); },
  ended(why, role) { for (const l of lines.values()) l.drop(); lines.clear(); if (location.hash) history.replaceState(null, '', location.pathname); more = met = false; draw(); toast(why === 'gone' ? 'That code has ended. Show a new one on your computer.' : role === 'host' ? 'Disconnected.' : 'The other device has disconnected.'); },
});
room.name = phone ? 'Phone' : 'Computer'; const others = () => room.people.filter((p) => p.id !== room.me);

// ---------- what was sent and what came ----------
const URLS = /^https?:\/\/[^\s]+$/i, FILE = icon('<path d="M6 3h8l4 4v14H6zM14 3v4h4"/>'), state = (i) => (i.bad ? (i.mine ? 'Not sent' : 'Did not arrive. Send it again from the other device.') : i.text != null ? (i.mine ? 'Sent' : 'Received') : i.k < 1 ? `${size(i.size)}, ${Math.floor(i.k * 100)}%` : `${size(i.size)}, ${i.mine ? 'sent' : i.saved ? 'saved' : 'received'}`);
function add(i) { i.el = el('li'); items.unshift(i); $('#items').prepend(i.el); draw1(i); return i; }
function tick(i) { const p = i.el.querySelector('progress'), s = i.el.querySelector('small'); if (p) p.value = i.k; if (s) s.textContent = state(i); }
function draw1(i) {
  const act = (text, run, go) => el('button', { type: 'button', className: 'btn' + (go ? ' go' : ''), textContent: text, onclick: run }), does = el('div', { className: 'does' }), small = el('small', { textContent: state(i), className: i.bad ? 'bad' : '' });
  if (i.text != null) { const t = i.text.trim(); if (URLS.test(t)) does.append(el('a', { className: 'btn', href: t, target: '_blank', rel: 'noopener noreferrer', textContent: 'Open' })); does.append(act('Copy', (e) => copy(i.text, 'Copied', e.currentTarget), !i.mine)); i.el.replaceChildren(el('div', { className: 'txt', textContent: i.text }), small, does); return; }
  const pic = el('span', { className: 'pic' }), src = i.blob || i.file; pic.innerHTML = FILE;
  if (src && /^image\/(jpeg|png|webp|gif|avif)$/.test(i.type) && src.size < 4e7) { i.url ||= URL.createObjectURL(src); const m = el('img', { src: i.url, alt: '' }); m.onerror = () => { pic.innerHTML = FILE; }; pic.replaceChildren(m); }
  if (i.bad && i.mine) does.append(act('Send again', () => { i.bad = false; i.k = 0; draw1(i); give(i); }, true));
  if (i.blob) { const f = new File([i.blob], i.name, { type: i.type }); if (phone && navigator.canShare?.({ files: [f] })) does.append(act('Share…', () => navigator.share({ files: [f] }).then(() => kept(i)).catch(() => {}))); does.append(act('Save', (e) => { save(i.blob, i.name); kept(i); done(i.el.querySelector('.go') || e.currentTarget, 'Saved'); }, true)); }
  i.el.replaceChildren(pic, el('span', { className: 'nm', textContent: i.name }), small, does, ...(i.k < 1 && !i.bad ? [el('progress', { max: 1, value: i.k, 'aria-label': i.name })] : []));
}
function kept(i) { i.saved = true; tick(i); all(); }
const waiting = () => items.filter((i) => i.blob && !i.saved);
function all() { $('#allrow').hidden = !items.length; $('#all').hidden = waiting().length < 2; }
async function give(i) { const to = [...lines.values()], at = to.map(() => 0); try { if (!to.length) throw new Error('nobody'); await Promise.all(to.map((l, k) => l.send(i.file, (v) => { at[k] = v; i.k = Math.min(.999, ...at); tick(i); }))); i.k = 1; } catch { i.bad = true; } draw1(i); }
function files(list) {
  if (!room.ready || !others().length) return toast(room.role ? 'Not connected yet. Wait a moment, then send again.' : 'Connect your phone first.'); const big = list.filter((f) => f.size > MOST); if (big.length) toast(`${big[0].name} is over 1 GB. Use Send files for that one.`);
  for (const f of list) if (f.size <= MOST) give(add({ name: f.name, size: f.size, type: f.type, file: f, mine: true, k: 0 })); all();
}
function text() { const f = $('#words'), v = f.value; if (!v.trim()) return; if (!room.ready || !others().length) return toast('Not connected yet. Wait a moment, then send again.'); room.send({ t: 'text', v }); add({ text: v, mine: true, k: 1 }); all(); f.value = ''; $('#send').disabled = true; $('#send').classList.remove('go'); if (!phone) f.focus();  done($('#send'), 'Sent'); }

// ---------- the page ----------
function draw() {
  const host = room.role === 'host', n = others().length, tray = met || (host && n > 0); if (host && n) { if (!met) more = false; met = true; }
  $('#home').hidden = !!room.role; $('#pair').hidden = !host || (tray && !more); $('#tray').hidden = !room.role || !tray; $('#tray').classList.toggle('off', !n || !room.ready); $('#main').classList.toggle('busy', !!room.role);
  const note = room.note || (room.role === 'guest' && !room.ready ? 'Connecting' : ''); $('#live').textContent = note; $('#live').hidden = !note;
  $('#who').textContent = !room.ready ? 'Reconnecting' : !n ? 'The other device has gone. It can scan the code again.' : n === 1 ? `Connected to your ${others()[0].name === 'Phone' ? 'phone' : others()[0].name === 'Computer' ? 'computer' : 'other device'}` : `Connected to ${n} devices`; $('#more').hidden = !host; $('#more').textContent = more ? 'Hide the code' : 'Add a device';
  const k = room.id + room.code; if (host && k !== shown) { shown = k; $('#invite').replaceChildren(...invite(room, 'Scan this with your phone', 'Anyone with this code can send files here, so show it only to your own devices.')); $('#invite .qr svg')?.setAttribute('aria-label', 'QR code to connect a phone'); } all();
}
$('#start').onclick = (e) => busy(e.currentTarget, 'Making a code', async () => { $('#err').textContent = ''; try { await room.start(); history.replaceState(null, '', '#' + room.id); } catch (x) { $('#err').textContent = x.message; } });
$('#more').onclick = () => { more = !more; draw(); }; $('#end').onclick = (e) => (waiting().length ? sure(e.currentTarget, `${waiting().length} not saved. Disconnect?`, () => room.close()) : room.close());
$('#words').oninput = (e) => { const v = !!e.target.value.trim(); $('#send').disabled = !v; $('#send').classList.toggle('go', v); }; $('#words').onkeydown = (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) text(); }; $('#send').onclick = text;
$('#all').onclick = (e) => { const b = e.currentTarget, list = waiting().reverse(); busy(b, 'Packing', async () => { try { save(await zip(list), 'from-the-other-device.zip'); } catch (x) { return toast(x.message); } list.forEach(kept); }); };
addEventListener('pagehide', (e) => { if (room.role && !e.persisted) room.close(); }); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') room.awake(); });
const fromHash = () => { const id = (location.hash.match(/^#([a-z0-9]{6,16})$/) || [])[1]; if (id && id !== room.id) room.role ? location.reload() : room.enter(id); };
addEventListener('hashchange', fromHash); taking(files); guardLeave(() => waiting().length > 0); themeButton(); draw(); fromHash();
export { room, items, lines };   // for the browser tests
