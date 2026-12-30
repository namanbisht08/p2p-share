// The host's choice of words.
import { el } from '../shared/ui.js';
import { PACKS } from './words.js';
let now = 'mix'; export const pack = () => now;
export function packs() { const s = el('select', { id: 'pack', 'aria-label': 'Words' }, ...[['mix', 'All words'], ...Object.entries(PACKS).map(([k, [n]]) => [k, n + ' words'])].map(([v, n]) => el('option', { value: v, textContent: n, selected: v === now }))); s.dataset.k = 'pack'; s.onchange = () => { now = s.value; }; return s; }
