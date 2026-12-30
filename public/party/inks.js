// The pens under the paper: a few colours, undo and clear. clear() returns { back(), ok() } when there was something to clear.
import { el } from '../shared/ui.js';
import { undo as offer } from '../shared/press.js';
import { INKS } from './ink.js';
const NAMES = ['Black', 'Red', 'Orange', 'Green', 'Blue', 'Purple'];
export function inks(at, { undo, clear }) {
  let now = INKS[0]; const pens = INKS.map((c, i) => { const b = el('button', { type: 'button', className: 'ink', 'aria-label': NAMES[i], title: NAMES[i], 'aria-pressed': String(!i), onclick: () => { now = c; for (const p of pens) p.setAttribute('aria-pressed', String(p === b)); } }, el('i')); b.firstChild.style.background = c; return b; });
  at.append(...pens, el('button', { type: 'button', className: 'btn', id: 'undo', textContent: 'Undo', onclick: undo }), el('button', { type: 'button', className: 'btn', id: 'clear', textContent: 'Clear', onclick: (e) => { const was = clear(); if (was) offer(e.currentTarget, 'clear', was.back, was.ok); } })); return () => now;
}
