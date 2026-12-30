// Cartoon Naman, dressed for the game: a move for each pose, a pop-up with every sound someone sets off, and a big finish.
import { el } from '../shared/ui.js';
const still = matchMedia('(prefers-reduced-motion:reduce)');
const hop = [{ transform: 'none' }, { transform: 'translateY(-22%) rotate(-7deg)' }, { transform: 'none' }, { transform: 'translateY(-16%) rotate(7deg)' }, { transform: 'none' }];
const shake = [0, -7, 7, -5, 5, -2, 0].map((x) => ({ transform: `translateX(${x}%)` })), sway = [0, -9, 9, -6, 0].map((d) => ({ transform: `rotate(${d}deg)` }));
const MOVES = { celebrate: [hop, 1000], thumbs_up: [hop, 1000], shocked: [shake, 600], wave: [sway, 1100], act: [sway, 1400], explain: [sway, 1100], think: [[{ transform: 'none' }, { transform: 'rotate(8deg)' }, { transform: 'rotate(8deg)' }, { transform: 'none' }], 1600], sad: [[{ transform: 'none' }, { transform: 'translateY(7%) rotate(-5deg)' }, { transform: 'translateY(7%) rotate(-5deg)' }, { transform: 'none' }], 1800], sleep: [[{ transform: 'none' }, { transform: 'rotate(10deg)' }, { transform: 'none' }], 2000] };
const POSE = { got: 'celebrate', fail: 'sad', big: 'shocked', many: 'explain', join: 'wave', wait: 'think', slow: 'sleep', trombone: 'sad' };
let wear = 'faker';   // every game has its own folder with the same poses; 'act' is what he does in that game
export const src = (pose) => `/courier/${wear}/${pose}.webp`;
export const dress = (game) => { wear = game; };
export const pack = () => { for (const pose in MOVES) Object.assign(new Image(), { fetchPriority: 'low', src: src(pose) }); };   // so a reaction never waits for its picture

const kept = {};   // one picture per face: it keeps moving while the words around it change
export const face = (pose) => { const img = (kept[pose] ??= el('img', { className: 'face', alt: '', src: src(pose), width: 72, height: 96 })); img.dataset.pose = pose; return img; };
export function move(img, pose) { const m = MOVES[pose]; if (m && !still.matches) img.animate(m[0], { duration: m[1], easing: 'ease-in-out' }); }
let box = null;
export function react(clip, who, what) {
  const pose = POSE[clip]; box?.remove(); const img = el('img', { alt: '', src: src(pose), width: 165, height: 220 }), b = (box = el('div', { id: 'buddy', 'aria-hidden': 'true' }, el('p', {}, el('b', { textContent: who }), ' ' + what), img)); document.body.append(b);
  const up = { transform: 'none', opacity: 1 }, down = { transform: 'translateY(60%)', opacity: 0 }; b.animate(still.matches ? [up, up] : [down, { ...up, offset: .1 }, { ...up, offset: .88 }, down], { duration: 2200, easing: 'ease-out' }).onfinish = () => b.remove(); move(img, pose);
}
// how a round ends: he fills the lower half of the screen for a moment, once everyone has seen the result; touches go straight through him
export function finish(pose) {
  document.getElementById('finish')?.remove(); box?.remove(); const img = el('img', { id: 'finish', alt: '', src: src(pose), width: 420, height: 560 }); document.body.append(img); const at = { transform: 'none', opacity: 1 }, down = { transform: 'translateY(70%)', opacity: 0 }, up = (y, r) => ({ transform: `translateY(${y}%) rotate(${r}deg)`, opacity: 1 });
  const moves = still.matches ? [at, at] : [down, { ...at, offset: .14 }, ...(pose === 'celebrate' ? [up(-13, -5), at, up(-10, 5), at] : [up(2, -4), up(2, 4), up(2, -3), at]).map((k, i) => ({ ...k, offset: .28 + i * .15 })), { ...at, offset: .86 }, down];
  img.animate(moves, { duration: 2600, delay: 700, fill: 'backwards', easing: 'ease-in-out' }).onfinish = () => img.remove();
}
