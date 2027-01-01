// The Moonwalk run page. On a phone less of the road is shown, so he is big enough to see. You run on your own screen; the others show as faint runners, as high as they really are.
import { $, copy, typing } from '../shared/ui.js';
import { party } from '../party/page.js';
import { sound } from '../party/sounds.js';
import { Game } from './game.js';
import { GROUND, H, Runner, STEP, W, X } from './run.js';

const beat = Math.min(99999, Math.max(0, parseInt(new URLSearchParams(location.search).get('beat')) || 0));
let view = W, at0 = X, run = null, zero = 0, told = 0, at = new Map(), best = 0, key = '';
const res = () => T.S.result, mineM = () => new Map(T.S.out || []).get(T.me);
export const T = party({
  kind: 'moonwalk', min: 2, solo: true, pose: (p) => (T.S.ph === 'run' && p.did ? 'sad' : ''), make: (out) => new Game(out, { solo: T.alone }), message(m) { if (m.t === 'at') at = new Map(m.at); }, over() { run = null; at = new Map(); },
  lobby: (n) => (n < 2 ? 'Waiting for someone to join.' : `${n} are in. Everyone runs the same road, and the last one standing wins.`), state(p) { const m = new Map(T.S.out || []).get(p.id); return m === undefined ? (T.S.ph === 'run' && p.in ? 'Running' : '') : 'Fell at ' + m + ' m'; },
  before() { const { S } = T, k = S.round + S.ph; if (S.ph === 'ready' && k !== key) { run = new Runner(S.seed); at = new Map(); } if (S.ph === 'run' && k !== key) { zero = performance.now() - S.gone; run ??= new Runner(S.seed); if (S.gone > 3000) run.down = true; } if (S.ph !== 'ready') { const m = mineM(); if (m !== undefined) best = Math.max(best, m); } key = k; },
  moment(was) { const { S } = T; if (S.ph === was.ph) return; if (S.ph === 'ready') sound.play('join'); if (S.ph === 'run') sound.play('sent'); if (S.ph === 'result' && !T.alone) sound.play(res().won.includes(T.me) ? 'tada' : 'trombone'); },
  say() {
    const { S, t } = { S: T.S, t: T.t }, how = 'Tap anywhere or press space to jump. Hold for a higher one.'; if (S.ph === 'ready') return t('Get ready', how, 'wave'); if (S.ph === 'run') return !T.my()?.in ? t('A race is on', 'You are in the next one.', 'wave') : mineM() !== undefined ? t(`You fell at ${mineM()} m`, 'Watch the others.', 'sad') : t('Moonwalk!', beat ? `Get past ${beat} m.` : how, 'explain'); if (S.ph !== 'result') return [];
    const r = res(), m = mineM() ?? r.all.find((x) => x.id === T.me)?.m ?? 0, dare = m > 0 && T.button('dare', 'Dare a friend', () => share(m)); if (T.alone) return t(`${m} m`, beat && m > beat ? `You beat ${beat} m. Send it back.` : beat ? `${beat} m is still standing.` : best > m ? `Your best so far is ${best} m.` : 'Your best so far.', beat ? (m > beat ? 'celebrate' : 'sad') : m >= best ? 'celebrate' : 'thumbs_up', T.again('Run again'), dare);
    const won = r.won.includes(T.me); return t(won ? 'You win' : r.won.map((id) => T.name(id)).join(' and ') + (r.won.length > 1 ? ' win' : ' wins'), r.all.slice(0, 3).map((x) => `${x.name} ${x.m} m`).join(', '), won ? 'celebrate' : 'sad', T.again(), dare);
  },
});
async function share(m) { const url = `${location.origin}/moonwalk?beat=${m}`, text = `I moonwalked ${m} m. Can you beat that?`; if (matchMedia('(pointer:coarse)').matches && navigator.share) { try { await navigator.share({ text, url }); } catch {} } else copy(text + ' ' + url, 'Dare copied. Paste it to a friend.'); }
if (beat) { $('.lead').textContent = `A friend moonwalked ${beat} m. Can you beat that?`; $('#solo').classList.add('go'); $('#start').classList.remove('go'); }

const jump = () => { if (T.S.ph === 'run' && run && T.my()?.in) run.jump(); }, let1 = () => run?.let(), road = $('#road'), c = road.getContext('2d'), pic = (s) => { const i = new Image(); i.src = `/courier/moonwalk/${s}.webp`; return i; }, body = pic('body'), legs = pic('legs'), fall = pic('act');
// anywhere under the top bar will do: a thumb rests low on the screen, not on the road
$('#hall').addEventListener('pointerdown', (e) => { if (e.button || T.S.ph !== 'run' || e.target.closest('button,a,input,#bar')) return; e.preventDefault(); jump(); }); addEventListener('pointerup', let1); addEventListener('pointercancel', let1); addEventListener('blur', let1);
addEventListener('keydown', (e) => { if (e.key !== ' ' && e.key !== 'ArrowUp') return; if (typing(e) || T.S.ph !== 'run' || e.target.closest?.('button')) return; e.preventDefault(); if (!e.repeat) jump(); }); addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'ArrowUp') let1(); });
new ResizeObserver(() => { const d = Math.min(2, devicePixelRatio || 1), w = road.clientWidth; if (!w) return; view = Math.min(W, Math.round((H * w) / road.clientHeight)); at0 = view < 700 ? 90 : X; road.width = Math.round(w * d); road.height = Math.round((w * H * d) / view); }).observe(road);

// he faces the way he came from, as a moonwalker should
const fell = (x) => { if (fall.complete) c.drawImage(fall, x - 14, GROUND + 6 - 128, 96, 128); };
function man(x, y, step, up, fade = 1) { const w = 74, h = 106, top = GROUND + 4 - h - y; if (!body.complete || !legs.complete) return; c.save(); c.globalAlpha = fade; c.translate(x + w / 2, 0); c.scale(-1, 1); if (up) c.drawImage(body, 264, 0, 264, 378, -w / 2, top, w, h); else { c.drawImage(body, 0, 0, 264, 378, -w / 2, top, w, h); c.drawImage(legs, (step % 16) * 264, 0, 264, 184, -w / 2, top + h * .51323, w, h * .48677); } c.restore(); }
const box = (x, y, w, h) => { c.fillStyle = '#c79a5b'; c.fillRect(x, y, w, h); c.fillStyle = '#a87c40'; c.fillRect(x + w / 2 - 4, y, 8, h); c.strokeStyle = '#0e1311'; c.lineWidth = 2; c.strokeRect(x, y, w, h); };
const DRAW = { box: (x, o) => box(x, GROUND - o.h, o.w, o.h), boxes(x, o) { box(x, GROUND - o.h, o.w / 2, o.h); box(x + o.w / 2, GROUND - o.h, o.w / 2, o.h); }, cone(x, o) { c.fillStyle = '#e0662b'; c.beginPath(); c.moveTo(x + o.w / 2, GROUND - o.h); c.lineTo(x + o.w - 3, GROUND - 5); c.lineTo(x + 3, GROUND - 5); c.fill(); c.fillRect(x, GROUND - 5, o.w, 5); c.fillStyle = '#fffbe9'; c.fillRect(x + 8, GROUND - 24, o.w - 16, 7); }, cup(x, o) { c.fillStyle = '#d9e6df'; c.beginPath(); c.moveTo(x, GROUND - o.h); c.lineTo(x + o.w, GROUND - o.h); c.lineTo(x + o.w - 5, GROUND); c.lineTo(x + 5, GROUND); c.fill(); c.fillStyle = '#a8642c'; c.beginPath(); c.moveTo(x + 2, GROUND - o.h + 8); c.lineTo(x + o.w - 2, GROUND - o.h + 8); c.lineTo(x + o.w - 7, GROUND - 3); c.lineTo(x + 7, GROUND - 3); c.fill(); } };
function paint() {
  const k = road.width / view; c.setTransform(k, 0, 0, k, 0, 0); c.fillStyle = '#0e1311'; c.fillRect(0, 0, W, H); const d = run?.d || 0; c.fillStyle = '#18211d'; for (let i = 0; i < 9; i++) { const x = ((((i * 113 - d * .25) % 1017) + 1017) % 1017) - 100, h = 60 + ((i * 47) % 90); c.fillRect(x, GROUND - h, 84, h); }
  c.fillStyle = '#5fd38d'; c.fillRect(0, GROUND, W, 3); c.fillStyle = '#2b3a33'; for (let x = -(d % 60); x < W; x += 60) c.fillRect(x, GROUND + 18, 30, 3); if (!run) return;
  for (const o of run.things(d + W)) { const x = o.x - d + at0; if (x > -90 && x < W) DRAW[o.k](x, o); }
  if (beat) { const x = beat * 50 - d + at0; if (x > -10 && x < W) { c.fillStyle = '#ffd34d'; c.fillRect(x, 60, 3, GROUND - 60); c.font = '600 16px sans-serif'; c.fillText(beat + ' m', x + 8, 76); } }
  let i = 0; for (const [id, y] of at) if (id !== T.me) { const x = at0 - 20 - 46 * (++i % 4); man(x, y, Math.floor(d / 14), y > 0, .4); c.fillStyle = T.who(id)?.c || '#fff'; c.fillRect(x + 20, GROUND - 118 - y, 34, 4); }
  if (T.my()?.in) run.down ? fell(at0 - 24) : man(at0 - 24, run.y, Math.floor(d / 14), run.y > 0); c.fillStyle = '#f3f5ef'; c.font = '700 26px ui-monospace,monospace'; c.textAlign = 'right'; c.fillText(run.metres + ' m', view - 20, 40); c.textAlign = 'left';
}
(function frame() {
  requestAnimationFrame(frame); if (document.body.dataset.at !== 'play') return; const now = performance.now();
  if (run && T.S.ph === 'run' && T.my()?.in && !run.down && mineM() === undefined) { if (T.alone && now - zero - run.t * 1000 > 300) zero = now - run.t * 1000;   // alone, the run waits when the phone stalls or you look away
    const want = (now - zero) / 1000; while (run.t < want && !run.down) run.step(); if (run.down) { sound.play('fail'); navigator.vibrate?.(200); T.tell({ t: 'fell', m: run.metres }); } else if (now - told > 80) { told = now; if (!T.alone) T.tell({ t: 'at', y: run.y }, true); } }
  paint();
})();
T.run = () => run; T.jump = jump; T.let = let1; T.STEP = STEP; T.open();   // for the browser tests
