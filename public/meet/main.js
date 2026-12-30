// The Meet me halfway page.
import { $, el, save, toast } from '../shared/ui.js';
import { busy, done, held } from '../shared/press.js';
import { party } from '../party/page.js';
import { sound } from '../party/sounds.js';
import { CITIES } from './cities.js';
import { card, words } from './card.js';
import { GAP, Game, WHOM } from './game.js';

const NAME = { kabir: 'Kabir', avni: 'Avni' }, still = matchMedia('(prefers-reduced-motion:reduce)');
const as = (who) => T.S.players.find((p) => T.S.trip?.[p.id]?.who === who), cityOf = (p) => CITIES[T.S.trip?.[p?.id]?.city]?.name || '', left = () => (T.S.km ? `${Math.round(T.S.km * T.S.gap / GAP).toLocaleString('en-IN')} km` : T.S.gap ? 'Same city' : 'Together');
const story = () => { const [a, b] = WHOM.map((w) => ({ name: as(w)?.name || NAME[w], city: cityOf(as(w)) })); return { a, b, km: T.S.km, near: T.S.result.near, at: T.S.at, same: T.S.same }; };
const other = () => T.S.players.find((p) => p.id !== T.me)?.name || 'your partner', mine = () => T.S.trip?.[T.me] || {};
let kept = null, link = '';   // the finished card and its address

export const T = party({
  kind: 'meet', invite: 'Get your person in', min: 2, points: false, make: (out) => new Game(out),
  lobby: () => (T.S.players.length < 2 ? 'Send the link to your person. Pick your city while you wait.' : T.S.set ? 'Both of you are ready.' : 'Both of you pick a city, then you can start.'),
  state: (p) => (T.S.ph === 'ask' ? (p.did ? 'Answered' : 'Thinking') : [NAME[T.S.trip?.[p.id]?.who], cityOf(p)].filter(Boolean).join(', ')),
  pose: (p) => T.S.trip?.[p.id]?.who || 'kabir',
  moment(was) {
    const { S } = T; if (S.ph === 'result' && was.ph !== 'result') sound.play(S.result.off ? 'slow' : 'tada'); else if (S.ph === 'show' && was.ph === 'ask') { sound.play(S.match ? 'got' : 'wait'); navigator.vibrate?.(S.match ? [30, 60, 30] : 30); } else if (S.ph === 'ask' && was.ph !== 'ask' && was.ph !== 'show') sound.play('join');
  },
  say() {
    const { S, t, me } = T; if (S.ph === 'ask') return t(S.q.text, S.players.find((p) => p.id === me)?.did ? `Waiting for ${other()}. You can still change your answer.` : 'Answer in secret. No hints.', 'explain');
    if (S.ph === 'show') return t(S.match ? 'Same answer' : 'Not the same', !S.gap ? 'And that was the last stretch.' : S.match ? 'A big step closer.' : 'A small step. Explain yourselves.', S.match ? 'thumbs_up' : 'think');
    if (S.ph !== 'result') return []; if (S.result.off) return t('Stopped on the way', 'Someone left. You can set off again.', 'sad', T.again('Start again'));
    const w = words(story()); return t(w.met, `${w.score}.`, 'celebrate', T.button('pic', 'Save picture', keep, 'go'), navigator.canShare ? T.button('send', 'Share', share) : null, T.again('Set off again'));
  },
  show(at) {
    const { S } = T; if (at === 'lobby') trip(); const go = $('[data-k=go]'); if (go && !S.set) go.disabled = true;
    const over = S.ph === 'result' && !S.result.off; $('#road').hidden = at !== 'play' || over; $('#ask').hidden = at !== 'play' || S.ph === 'result'; $('#end').hidden = at !== 'play' || !over; const on = $('#on'); on.hidden = at !== 'play' || S.ph !== 'show'; on.textContent = S.gap ? 'Next question' : 'Meet';
    if (at !== 'play') return; if (over) return finale(); kept = null; road(); ask();
  },
  over() { kept = null; },
});

// who you are and where you start
const people = WHOM.map((w) => { const b = el('button', { type: 'button', className: 'who', onclick: () => T.tell({ t: 'who', who: w }) }, el('img', { src: `/courier/meet/${w}.webp`, alt: '', width: 120, height: 150 }), el('b', { textContent: NAME[w] }), el('small')); return b; }); $('#whom').append(...people);
{ const by = {}; CITIES.forEach((c, i) => (by[c.land === 'India' ? 'India' : 'Rest of the world'] ??= []).push([i, c])); const pick = $('#city'); for (const [land, list] of Object.entries(by)) pick.append(el('optgroup', { label: land }, ...list.sort((a, b) => a[1].name.localeCompare(b[1].name)).map(([i, c]) => el('option', { value: i, textContent: land === 'India' ? c.name : `${c.name}, ${c.land}` })))); pick.onchange = () => T.tell({ t: 'city', i: +pick.value }); }
function trip() { WHOM.forEach((w, i) => { const p = as(w), me = p && p.id === T.me; people[i].setAttribute('aria-pressed', String(!!me)); people[i].lastChild.textContent = !p ? 'Free' : me ? 'You' : p.name; }); const c = mine().city; if (c !== undefined) $('#city').value = c; }

// the line between them: each has come half of what is done
let shown = '', far = null;
function road() {
  const { S } = T, r = $('#road'), k = S.round + ':' + S.gap; WHOM.forEach((w) => { const e = $(`#from-${w}`); e.firstChild.textContent = cityOf(as(w)); e.lastChild.textContent = as(w)?.name || ''; });
  r.style.setProperty('--done', 1 - S.gap / GAP); if (k === shown) return; const moved = shown.startsWith(S.round + ':'); shown = k; count(moved);
  if (moved && !still.matches) for (const i of r.querySelectorAll('img')) i.animate([0, -4, 0, 4, 0].map((d, n) => ({ transform: `translateY(${n % 2 ? -5 : 0}px) rotate(${d / 2}deg)` })), { duration: 420, iterations: 3 });
}
function count(slow) {
  const { S } = T, out = $('#far'), to = S.km * S.gap / GAP, from = far; far = to; if (!slow || !S.km || from === null || still.matches) { out.textContent = left(); return; } const t0 = performance.now(), id = shown;
  const step = (now) => { if (id !== shown) return; const f = Math.min(1, (now - t0) / 1200); out.textContent = f < 1 ? `${Math.round(from + (to - from) * (1 - (1 - f) ** 3)).toLocaleString('en-IN')} km` : left(); if (f < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
}

// the answers. Until both are in, only your own shows, and only to you
let sent = [0, -1];
function ask() {
  const { S } = T, at = $('#ask'), key = S.round + ':' + S.at, open = S.ph === 'show'; if (!S.q) return; if (sent[0] !== key) sent = [key, -1];
  if (at.dataset.k !== key) { at.dataset.k = key; at.replaceChildren(...S.q.options.map((text, i) => el('button', { type: 'button', onclick: () => { if (T.S.ph !== 'ask') return; sent[1] = i; T.tell({ t: 'pick', i }); ask(); } }, el('span', { textContent: text }), el('i')))); }
  [...at.children].forEach((b, i) => { const by = open ? S.players.filter((p) => S.picks[p.id] === i) : []; b.setAttribute('aria-pressed', String(open ? by.length > 0 : sent[1] === i)); b.setAttribute('aria-disabled', String(open)); b.classList.toggle('same', by.length === 2); b.lastChild.textContent = by.length === 2 ? 'Both of you' : by.map((p) => (p.id === T.me ? 'You' : p.name)).join(''); });
}

// the end: one picture, the same one you can keep
async function finale() {
  if (kept?.round === T.S.round) return; const mark = (kept = { round: T.S.round, blob: null }), d = story(), img = $('#card'); const w = words(d); img.alt = `${d.a.name} from ${d.a.city} and ${d.b.name} from ${d.b.city}. ${w.met}. ${w.far}. ${w.score}.`;
  mark.made = card(d).then((b) => { mark.blob = b; if (kept !== mark) return; URL.revokeObjectURL(link); img.src = link = URL.createObjectURL(b); }).catch(() => { if (kept === mark) toast('This device could not make the picture.'); });
}
async function keep() { const b = $('[data-k=pic]'), mark = kept; if (held(b) || !mark) return; if (!mark.blob) await busy(b, 'Making it', () => mark.made); if (!mark.blob) return; save(mark.blob, 'we-met-halfway.png'); done($('[data-k=pic]'), 'Saved'); }
async function share() { const f = kept?.blob && new File([kept.blob], 'we-met-halfway.png', { type: 'image/png' }); if (!f) return toast('The picture is still being made.'); const what = navigator.canShare({ files: [f] }) ? { files: [f] } : { title: 'Meet me halfway', url: 'https://simplep2p.com/meet' }; await navigator.share(what).catch(() => {}); }
$('#on').onclick = () => T.tell({ t: 'on', at: T.S.at });
T.open();
