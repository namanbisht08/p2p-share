// The score card two people keep: how many of the five each one got right about the other.
import { INK, W, sans, sheet } from '../party/card.js';
import { EACH } from './game.js';
export const verdict = (n) => (n === 2 * EACH ? 'One mind, two phones' : n >= 8 ? 'Nothing left to hide' : n >= 5 ? 'Getting there' : n >= 2 ? 'Time for a long talk' : 'Have you two met?');
export const line = (x, y) => `${x.name} knows ${y.name}`;
export const card = ({ a, b }) => sheet({ title: `${b.name} and ${a.name}`, sub: verdict(a.right + b.right), src: '/courier/know/heart.webp', wide: 860, url: 'simplep2p.com/know' }, (put, y) => {
  [[b, a], [a, b]].forEach(([p, q], i) => { put(line(p, q), 80, y + 82 + i * 86, sans(40, 600), INK, 'left', 700); put(`${p.right} of ${EACH}`, W - 80, y + 86 + i * 86, sans(56), INK, 'right'); });
});
