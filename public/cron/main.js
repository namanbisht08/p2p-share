import { $, el, icon, themeButton } from '../shared/ui.js'; import { ago } from '../jwt/decode.js'; import { describe, next, parse } from './cron.js'; import { moment, offset, place, utcName, wall } from './zone.js';
const here = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', known = Intl.supportedValuesOf?.('timeZone') || ['Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Asia/Tokyo', 'Australia/Sydney', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'America/Chicago', 'America/Los_Angeles'];
const zones = [...new Set(['UTC', here, ...known])].sort((a, b) => (a === 'UTC' ? -1 : b === 'UTC' ? 1 : place(a).localeCompare(place(b)))), options = (s, on) => { s.replaceChildren(...zones.map((z) => el('option', { value: z, textContent: place(z) + (z.includes('/') ? `, ${z.split('/')[0]}` : '') }))); s.value = on; };
const day = (ms, z) => new Intl.DateTimeFormat('en-GB', { timeZone: z, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(ms), clock = (ms, z) => new Intl.DateTimeFormat('en-GB', { timeZone: z, hour: '2-digit', minute: '2-digit' }).format(ms);
// ---------- cron ----------
const expr = $('#expr'), zone = $('#zone');
function show() {
  const w = $('#words'); let c; $('#runs').replaceChildren(); try { c = parse(expr.value); } catch (e) { w.textContent = e.message; w.classList.add('bad'); return; } w.classList.remove('bad'); w.textContent = describe(c);
  const now = Date.now(), list = next(c, now, zone.value); if (!list.length) $('#runs').append(el('li', { textContent: 'It never runs: no such date exists.' }));
  $('#runs').append(...list.map((t) => el('li', {}, el('span', {}, el('b', { textContent: clock(t, zone.value) }), ' ' + day(t, zone.value)), el('small', { className: 'end', textContent: ago(t - now) }))));
}
expr.oninput = zone.onchange = show; $('.chips').onclick = (e) => { const b = e.target.closest('button'); if (b) { expr.value = b.value; show(); } };
// ---------- time zones ----------
const at = $('#at'), from = $('#fromz'), same = (a, b) => place(a) === place(b); let shown = [here, 'UTC', 'Asia/Kolkata', 'Europe/London', 'America/New_York', 'America/Los_Angeles'].filter((z, i, a) => a.findIndex((x) => same(x, z)) === i);
const iso = (w) => new Date(w).toISOString().slice(0, 16);
function there() {
  const w = Date.parse(at.value + 'Z'), t = Number.isNaN(w) ? null : moment(w, from.value); $('#zsay').textContent = Number.isNaN(w) ? 'Pick a date and a time.' : t === null ? 'Clocks skip this time on that day.' : ''; if (t === null) return $('#places').replaceChildren();
  $('#places').replaceChildren(...shown.map((z) => { const d = Math.round((Math.floor(wall(t, z) / 864e5) - Math.floor(w / 864e5))); return el('li', {}, el('span', { className: 'n' }, el('b', { textContent: place(z) }), el('small', { textContent: utcName(offset(t, z)) })), el('span', { className: 'n end' }, el('b', { textContent: clock(t, z) }), el('small', { textContent: day(t, z).replace(/ \d{4}$/, '') + (d ? (d > 0 ? ', next day' : ', day before') : '') })), el('button', { type: 'button', className: 'x', 'aria-label': 'Remove ' + place(z), innerHTML: icon('<path d="M6 6l12 12M18 6L6 18"/>'), onclick() { shown = shown.filter((x) => x !== z); there(); } })); }));
}
const now = () => { at.value = iso(wall(Date.now(), from.value)); there(); }; at.oninput = from.onchange = there; $('#now').onclick = now;
$('#add').onchange = (e) => { const z = e.target.value; if (z && !shown.some((x) => same(x, z))) shown.push(z); e.target.value = ''; there(); };
options(zone, here); options(from, here); options($('#add')); $('#add').prepend(el('option', { value: '', textContent: 'Add a place' })); $('#add').value = ''; themeButton(); show(); now();
