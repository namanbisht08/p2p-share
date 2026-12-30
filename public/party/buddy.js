// Cartoon Naman reacting: a move for each face, and a pop-up with every sound someone sets off.
import { el } from '../shared/ui.js';
const still = matchMedia('(prefers-reduced-motion:reduce)');
const hop = [{ transform: 'none' }, { transform: 'translateY(-22%) rotate(-7deg)' }, { transform: 'none' }, { transform: 'translateY(-16%) rotate(7deg)' }, { transform: 'none' }];
const shake = [0, -7, 7, -5, 5, -2, 0].map((x) => ({ transform: `translateX(${x}%)` })), sway = [0, -9, 9, -6, 0].map((d) => ({ transform: `rotate(${d}deg)` }));
const MOVES = { celebrate: [hop, 1000], thumbs_up: [hop, 1000], shocked: [shake, 600], wave: [sway, 1100], magnify: [sway, 1400], explain: [sway, 1100], think: [[{ transform: 'none' }, { transform: 'rotate(8deg)' }, { transform: 'rotate(8deg)' }, { transform: 'none' }], 1600], sad: [[{ transform: 'none' }, { transform: 'translateY(7%) rotate(-5deg)' }, { transform: 'translateY(7%) rotate(-5deg)' }, { transform: 'none' }], 1800], sleep: [[{ transform: 'none' }, { transform: 'rotate(10deg)' }, { transform: 'none' }], 2000] };
const POSE = { got: 'celebrate', fail: 'sad', big: 'shocked', many: 'explain', join: 'wave', wait: 'think', slow: 'sleep', trombone: 'sad' };
export const src = (pose) => `/courier/${pose}.webp?v=3`;

const kept = {};   // one picture per face: it keeps moving while the words around it change
export const face = (pose) => (kept[pose] ??= el('img', { className: 'face', alt: '', src: src(pose), width: 96, height: 96 }));
export function move(img, pose) { const m = MOVES[pose]; if (m && !still.matches) img.animate(m[0], { duration: m[1], easing: 'ease-in-out' }); }
let box = null;
export function react(clip, who, what) {
  const pose = POSE[clip]; box?.remove(); const img = el('img', { alt: '', src: src(pose), width: 150, height: 150 }), b = (box = el('div', { id: 'buddy', 'aria-hidden': 'true' }, el('p', {}, el('b', { textContent: who }), ' ' + what), img)); document.body.append(b);
  const up = { transform: 'none', opacity: 1 }, down = { transform: 'translateY(60%)', opacity: 0 }; b.animate(still.matches ? [up, up] : [down, { ...up, offset: .1 }, { ...up, offset: .88 }, down], { duration: 2200, easing: 'ease-out' }).onfinish = () => b.remove(); move(img, pose);
}
