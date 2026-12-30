// The Tug of war page: the rope, the two teams, and the button everyone hammers.
import { $, el, typing } from '../shared/ui.js';
import { party } from '../party/page.js';
import { sound } from '../party/sounds.js';
import { Game, SIDES } from './game.js';

let pos = 0, seen = 0, wait = 0, count = 0, made = '';
const side = (id) => (T.S.sides?.[0].includes(id) ? 0 : T.S.sides?.[1].includes(id) ? 1 : -1);
export const T = party({
  kind: 'tug', min: 2, pose: () => (T.S.ph === 'pull' ? 'shocked' : ''), make: (out) => new Game(out), message(m) { if (m.t === 'rope') pos = m.pos; }, before() { pos = T.S.pos || 0; if (T.S.ph !== 'pull') { wait = 0; if (T.S.ph === 'ready') count = 0; } },
  lobby: (n) => (n < 2 ? 'Waiting for someone to join.' : n === 2 ? '2 are in: one against one.' : `${n} are in. Teams are mixed every round, and a smaller team pulls harder.`),
  state: (p) => SIDES[side(p.id)] || '', ticks: () => T.S.ph === 'pull',
  moment(was) { const { S } = T; if (S.ph === was.ph) return; if (S.ph === 'ready') sound.play('join'); if (S.ph === 'pull') { sound.play('sent'); navigator.vibrate?.(120); } if (S.ph === 'result') { const w = S.result.won; sound.play(S.result.off || w < 0 ? 'wait' : w === side(T.me) || side(T.me) < 0 ? 'tada' : 'trombone'); } },
  say() {
    const { S, t } = { S: T.S, t: T.t }, mine = side(T.me), team = SIDES[mine]; if (S.ph === 'ready') return mine < 0 ? t('A round is starting', 'You are watching this one.', 'wave') : t('You are in ' + team, `Get ready. When it says pull, tap as fast as you can.`, 'wave'); if (S.ph === 'pull') return t('Pull!', mine < 0 ? 'You are watching this one.' : 'Tap fast. Two thumbs work, and so does the space bar.', 'act');
    if (S.ph !== 'result') return []; const { won, off, best } = S.result, top = best ? `Fastest: ${best.name}, ${best.n} taps.` : ''; return t(won < 0 ? 'Nobody moved' : SIDES[won] + ' wins', off ? 'The other side left.' : top, won < 0 ? 'think' : won === mine || mine < 0 ? 'celebrate' : 'sad', T.again());
  },
  show() {
    const { S } = T, key = JSON.stringify([S.sides, S.players.map((p) => [p.id, p.name, p.c])]); if (key !== made) { made = key; [0, 1].forEach((i) => $(i ? '#right' : '#left').replaceChildren(...(S.sides?.[i] || []).map((id) => { const w = el('div', { className: 'who' }, el('b', { textContent: id === T.me ? 'You' : T.name(id) }), el('i', { 'aria-hidden': 'true' })); w.firstChild.style.borderColor = T.who(id)?.c || ''; return w; }))); }
    $('#field').dataset.won = S.ph === 'result' ? (S.result.off ? -1 : S.result.won) : ''; const mine = side(T.me), b = $('#pull'); b.disabled = S.ph !== 'pull' || mine < 0; b.hidden = mine < 0 || S.ph === 'result'; $('#tap').textContent = S.ph === 'pull' ? 'Tap fast' : 'Get ready';
  },
});
function pull() { if (T.S.ph !== 'pull' || side(T.me) < 0) return; count++; wait++; $('#n').textContent = count; const b = $('#pull'); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); }
$('#pull').addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); pull(); }); $('#pull').addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => { if ((e.key !== ' ' && e.key !== 'Enter') || typing(e) || T.S.ph !== 'pull' || side(T.me) < 0) return; if (e.target.closest?.('button') && e.target.id !== 'pull') return; e.preventDefault(); if (!e.repeat) pull(); });
setInterval(() => { if (wait) T.tell({ t: 'tap', n: wait }); wait = 0; }, 80);
(function frame() { requestAnimationFrame(frame); if (!T.S.sides || document.body.dataset.at !== 'play') return; if (T.S.ph === 'ready') $('#n').textContent = ''; seen += (pos - seen) * .18; const f = $('#field'); f.style.setProperty('--pos', (seen / 100).toFixed(4)); f.classList.toggle('go', T.S.ph === 'pull'); })();
T.open();
