// Split the bill: people, what was paid, and who pays whom. The sums are in bill.js.
import { $, copy, el, esc, guardLeave, icon, themeButton, toast } from '../shared/ui.js'; import { undo } from '../shared/press.js'; import { qrSvg } from '../rooms/qr.js';
import { PEOPLE, SPENT, balances, cents, fromLink, okUpi, settle, toLink, upi } from './bill.js';
let n = 0, saved = true, open = ''; const id = () => 'n' + ++n, someone = () => ({ id: id(), name: '', upi: '' }), A = [someone(), someone()];
let bill = { title: '', money: '₹', people: A, spent: [{ what: '', amount: 0, paid: A[0].id, among: A.map((p) => p.id) }] };
const name = (p) => p.name.trim() || 'Person ' + (bill.people.indexOf(p) + 1), who = (i) => bill.people.find((p) => p.id === i), money = (v) => bill.money + (v / 100).toLocaleString(bill.money === '₹' ? 'en-IN' : 'en-US', { minimumFractionDigits: v % 100 ? 2 : 0, maximumFractionDigits: 2 });
const X = icon('<path d="M6 6l12 12M18 6L6 18"/>'), cross = (label, run, off) => { const b = el('button', { type: 'button', className: 'x', 'aria-label': label, title: label, disabled: off, onclick: run }); b.innerHTML = X; return b; };
const changed = () => { saved = false; if (location.hash) history.replaceState(null, '', location.pathname); };

function people() {
  $('#people').replaceChildren(...bill.people.map((p, i) => { const f = el('input', { value: p.name, maxLength: 24, autocomplete: 'off', placeholder: 'Person ' + (i + 1), 'aria-label': 'Name of person ' + (i + 1) }); f.oninput = () => { p.name = f.value; changed(); names(); sum(); }; f.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) $('#addp').click(); }; return el('li', {}, f, cross('Remove ' + name(p), () => gone(p), bill.people.length < 3)); }));
  $('#addp').disabled = bill.people.length >= PEOPLE;
}
function gone(p) {   // their payments go to the first person left, so no money disappears: rather say so than guess
  if (bill.spent.some((s) => s.paid === p.id && s.amount)) return toast(`${name(p)} paid for something. Change that first.`);
  const was = structuredClone(bill); bill.people = bill.people.filter((x) => x !== p); for (const s of bill.spent) { s.among = s.among.filter((i) => i !== p.id); if (s.paid === p.id) s.paid = bill.people[0].id; } const now = bill.people; changed(); all(); undo($('#addp'), 'remove person', () => { bill = was; all(); }, () => bill.people === now);
}
function names() {   // new names in the payments, without touching what is being typed
  for (const o of document.querySelectorAll('#spent option')) o.textContent = name(who(o.value)); for (const b of document.querySelectorAll('.among button')) b.textContent = name(who(b.value));
}
function spent() {
  $('#spent').replaceChildren(...bill.spent.map((s, i) => {
    const what = el('input', { value: s.what, maxLength: 40, autocomplete: 'off', placeholder: 'Dinner' }), sumf = el('input', { value: s.amount ? String(s.amount / 100) : '', inputMode: 'decimal', maxLength: 14, autocomplete: 'off', placeholder: '0' }), by = el('select', {}, ...bill.people.map((p) => el('option', { value: p.id, textContent: name(p) }))); by.value = s.paid;
    what.oninput = () => { s.what = what.value; changed(); }; by.onchange = () => { s.paid = by.value; changed(); sum(); };
    sumf.oninput = () => { s.amount = cents(sumf.value); sumf.setAttribute('aria-invalid', String(!!sumf.value.trim() && !s.amount)); changed(); sum(); };
    const among = el('div', { className: 'among', role: 'group', 'aria-label': 'Shared by' }, el('span', { textContent: 'Shared by' }), ...bill.people.map((p) => { const b = el('button', { type: 'button', value: p.id, textContent: name(p), 'aria-pressed': String(s.among.includes(p.id)) }); b.onclick = () => { const on = !s.among.includes(p.id); s.among = bill.people.map((x) => x.id).filter((x) => (x === p.id ? on : s.among.includes(x))); b.setAttribute('aria-pressed', String(on)); changed(); sum(); }; return b; }));
    return el('li', {}, el('label', { className: 'f what' }, el('span', { textContent: 'What' }), what), el('label', { className: 'f' }, el('span', { textContent: 'Amount' }), sumf), el('label', { className: 'f by' }, el('span', { textContent: 'Paid by' }), by), cross('Remove payment ' + (i + 1), () => { const was = bill.spent, left = was.filter((x) => x !== s); bill.spent = left; changed(); all(); undo($('#adds'), 'remove payment', () => { bill.spent = was; all(); }, () => bill.spent === left); }, bill.spent.length < 2), among);
  }));
  $('#adds').disabled = bill.spent.length >= SPENT;
}
const pays = () => settle(balances(bill.people.map((p) => p.id), bill.spent));
function sum() {
  const list = pays(), lost = bill.spent.find((s) => s.amount && !s.among.length), bad = document.querySelector('#spent [aria-invalid=true]'), total = bill.spent.reduce((t, s) => t + (s.among.length ? s.amount : 0), 0), to = [...new Set(list.map((x) => x.to))]; $('#total').textContent = total ? money(total) : '';
  const note = bad ? 'One amount is not a number. Write it like 1250 or 1250.50.' : lost ? `Nobody shares ${lost.what.trim() || 'one of the payments'} yet, so it is left out.` : !list.length ? (total ? 'All square. Nobody owes anything.' : 'Add an amount and you will see it here.') : '';
  $('#pays').replaceChildren(...(note ? [el('p', { className: 'say', textContent: note })] : []), ...to.map((t) => {
    const p = who(t), box = el('div', { className: 'gets' }), mine = list.filter((x) => x.to === t), rows = mine.map((x) => el('div', { className: 'pay' }, el('span', { textContent: `${name(who(x.from))} pays ${name(p)}` }), el('b', { textContent: money(x.amount) })));
    const codes = () => rows.forEach((r, i) => {
      r.querySelector('.upi')?.remove(); r.querySelector('.btn')?.remove(); if (bill.money !== '₹' || !okUpi(p.upi)) return; const x = mine[i], key = x.from + x.to, url = upi({ to: p.upi, name: name(p), amount: x.amount, note: bill.title.trim() || 'Shared bill' });
      const b = el('button', { type: 'button', className: 'btn', textContent: open === key ? 'Hide code' : 'Show QR code', 'aria-expanded': String(open === key), onclick: () => { open = open === key ? '' : key; sum(); document.querySelector(`[data-k="${key}"]`)?.focus(); } }); b.dataset.k = key; b.style.gridColumn = '1/-1'; r.append(b);
      if (open === key) { const d = el('div', { className: 'upi' }); d.innerHTML = qrSvg(url).replace('QR code for the link', 'UPI QR code: ' + esc(name(p)) + ', ' + money(x.amount)); d.append(el('div', {}, el('span', { textContent: `Scan with any UPI app to pay ${name(p)}, ${p.upi}.` }), matchMedia('(pointer:coarse)').matches && el('a', { className: 'btn go', href: url, textContent: 'Open UPI app' }))); r.append(d); }
    });
    if (bill.money === '₹') { const f = el('input', { value: p.upi, maxLength: 120, inputMode: 'email', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, placeholder: 'name@bank', className: 'code' }); f.dataset.upi = t; f.oninput = () => { p.upi = f.value.trim(); f.setAttribute('aria-invalid', String(!!p.upi && !okUpi(p.upi))); changed(); codes(); }; box.append(el('label', { className: 'f' }, el('span', { textContent: `${name(p)}’s UPI ID, for a QR code` }), f)); }
    codes(); box.prepend(...rows); return box;
  }));
  for (const b of ['link', 'text', 'share']) $('#' + b).disabled = !total;
}
function all() { people(); spent(); sum(); $('#title').value = bill.title; $('#money').value = bill.money; }

const link = () => { const b = { ...bill, title: bill.title.trim(), people: bill.people.map((p) => ({ ...p, name: name(p), upi: okUpi(p.upi) ? p.upi : '' })) }; return location.origin + '/split#' + toLink(b); };
const words = () => [bill.title.trim() || 'Shared bill', ...pays().map((x) => { const to = who(x.to); return `${name(who(x.from))} pays ${name(to)} ${money(x.amount)}${bill.money === '₹' && okUpi(to.upi) ? ` (${to.upi})` : ''}`; })].join('\n');
$('#title').oninput = (e) => { bill.title = e.target.value; changed(); if (open) sum(); }; $('#money').onchange = (e) => { bill.money = e.target.value; changed(); sum(); };
$('#addp').onclick = () => { const p = someone(); bill.people.push(p); for (const s of bill.spent) if (s.among.length === bill.people.length - 1) s.among.push(p.id); changed(); all(); $('#people li:last-child input').focus(); };   // shared by all still means all
$('#adds').onclick = () => { bill.spent.push({ what: '', amount: 0, paid: bill.spent.at(-1).paid, among: bill.people.map((p) => p.id) }); changed(); all(); $('#spent li:last-child input').focus(); };
$('#link').onclick = async (e) => { if (await copy(link(), 'Link copied. It holds the whole bill.', e.currentTarget)) saved = true; }; $('#text').onclick = (e) => copy(words(), 'Copied', e.currentTarget);
if (navigator.share) { $('#share').hidden = false; $('#share').onclick = () => navigator.share({ title: bill.title.trim() || 'Shared bill', text: words(), url: link() }).then(() => (saved = true)).catch(() => {}); }
function load() { const h = location.hash.slice(1); if (!h) return; const b = fromLink(h); if (b) { bill = b; saved = true; } else { history.replaceState(null, '', location.pathname); toast('That link is broken or cut short. Ask for it again.'); } all(); }
addEventListener('hashchange', load); guardLeave(() => !saved && bill.spent.some((s) => s.amount)); themeButton(); all(); load();
