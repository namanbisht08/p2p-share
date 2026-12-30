// The Meet me halfway page.
import { $, el } from '../shared/ui.js';
import { NAME, duo } from '../party/duo.js';
import { party } from '../party/page.js';
import { WHOM } from '../party/pair.js';
import { sound } from '../party/sounds.js';
import { CITIES } from './cities.js';
import { card, words } from './card.js';
import { GAP, Game } from './game.js';

const still = matchMedia('(prefers-reduced-motion:reduce)'), cityOf = (p) => CITIES[T.S.trip?.[p?.id]?.city]?.name || '', left = () => (T.S.km ? `${Math.round(T.S.km * T.S.gap / GAP).toLocaleString('en-IN')} km` : T.S.gap ? 'Same city' : 'Together');
const story = () => { const [a, b] = WHOM.map((w) => ({ name: as(w)?.name || NAME[w], city: cityOf(as(w)) })); return { a, b, km: T.S.km, near: T.S.result.near, at: T.S.at, same: T.S.same }; };
const pair = duo(() => T, { kind: 'meet', title: 'Meet me halfway', file: 'we-met-halfway.png', card: () => card(story()), alt: () => { const d = story(), w = words(d); return `${d.a.name} from ${d.a.city} and ${d.b.name} from ${d.b.city}. ${w.met}. ${w.far}. ${w.score}.`; } }), { as } = pair;

export const T = party({
  kind: 'meet', invite: 'Get your person in', min: 2, points: false, make: (out) => new Game(out),
  lobby: () => (T.S.players.length < 2 ? 'Send the link to your person. Pick your city while you wait.' : T.S.set ? 'Both of you are ready.' : 'Both of you pick a city, then you can start.'),
  state: (p) => (T.S.ph === 'ask' ? (p.did ? 'Answered' : 'Thinking') : [NAME[pair.who(p)], cityOf(p)].filter(Boolean).join(', ')),
  pose: (p) => pair.who(p) || 'kabir',
  moment(was) {
    const { S } = T; if (S.ph === 'result' && was.ph !== 'result') sound.play(S.result.off ? 'slow' : 'tada'); else if (S.ph === 'show' && was.ph === 'ask') { sound.play(S.match ? 'got' : 'wait'); navigator.vibrate?.(S.match ? [30, 60, 30] : 30); } else if (S.ph === 'ask' && was.ph !== 'ask' && was.ph !== 'show') sound.play('join');
  },
  say() {
    const { S, t } = T; if (S.ph === 'ask') return t(S.q.text, T.my()?.did ? `Waiting for ${pair.other()}. You can still change your answer.` : 'Answer in secret. No hints.', 'explain');
    if (S.ph === 'show') return t(S.match ? 'Same answer' : 'Not the same', !S.gap ? 'And that was the last stretch.' : S.match ? 'A big step closer.' : 'A small step. Explain yourselves.', S.match ? 'thumbs_up' : 'think');
    if (S.ph !== 'result') return []; if (S.result.off) return t('Stopped on the way', 'Someone left. You can set off again.', 'sad', T.again('Start again'));
    const w = words(story()); return t(w.met, `${w.score}.`, 'celebrate', ...pair.buttons(), T.again('Set off again'));
  },
  show(at) { const c = T.S.trip?.[T.me]?.city; if (at === 'lobby' && c !== undefined) $('#city').value = c; if (!pair.show(at, $('#road'), !T.S.gap && 'Meet')) road(); },
  over: () => pair.forget(),
});

// where you start
{ const by = {}; CITIES.forEach((c, i) => (by[c.land === 'India' ? 'India' : 'Rest of the world'] ??= []).push([i, c])); const pick = $('#city'); for (const [land, list] of Object.entries(by)) pick.append(el('optgroup', { label: land }, ...list.sort((a, b) => a[1].name.localeCompare(b[1].name)).map(([i, c]) => el('option', { value: i, textContent: land === 'India' ? c.name : `${c.name}, ${c.land}` })))); pick.onchange = () => T.tell({ t: 'city', i: +pick.value }); }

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

T.open();
