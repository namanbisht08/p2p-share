// The buttons around the board.
import { $, el, icon } from '../shared/ui.js';
import { SIZES } from './tools.js';

export const TOOLS = [
  ['select', 'Select and move', 'V', '<path d="M6 3l12 9-5.500 1.200L16 20l-3 1.300-3-6.800L6 18z"/>'],
  ['hand', 'Move around', 'M', '<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>'],
  ['pen', 'Pen', 'P', '<path d="M4 20l1-4.500L16.500 4l3.500 3.500L8.500 19zM14 6.500l3.500 3.500"/>'],
  ['brush', 'Brush', 'B', '<path d="M20 4c-4 1.500-8 5-10.500 9l2 2C15.500 12.500 19 8.500 20 4zM9.500 13c-2.500 0-3.500 1.500-3.500 3.500S5 20 3.500 20.500C8 21.500 11.500 19 11.500 15"/>'],
  ['mark', 'Highlighter', 'H', '<path d="M9 14l-2-2 9-9 5 5-9 9zM7 12l-2 4 3 3 4-2M3 21h8"/>'],
  ['dash', 'Dashed pen', 'D', '<path d="M4 20l3-3M10 14l3-3M16 8l4-4"/>'],
  ['erase', 'Eraser', 'E', '<path d="M8.500 19L3.500 14 14 3.500l6.500 6.500L11.500 19zM8.500 9l6.500 6.500M8.500 19.500H21"/>'],
  ['line', 'Line', 'L', '<path d="M5 19L19 5"/>'],
  ['arrow', 'Arrow', 'A', '<path d="M5 19L19 5M10 5h9v9"/>'],
  ['rect', 'Rectangle', 'R', '<path d="M4 6h16v12H4z"/>'],
  ['oval', 'Ellipse', 'O', '<ellipse cx="12" cy="12" rx="9" ry="7"/>'],
  ['text', 'Text', 'T', '<path d="M5 7V5h14v2M12 5v14M9 19h6"/>'],
  ['note', 'Sticky note', 'N', '<path d="M4 4h16v10l-6 6H4zM14 20v-6h6"/>'],
  ['laser', 'Laser pointer', 'K', '<circle cx="12" cy="12" r="2.500"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M5.600 18.400l2.100-2.100M16.300 7.700l2.100-2.100"/>'],
].map((t) => (t[3] = t[3].replace(/(\d\.\d)00/g, '$1'), t));
// how they sit in the bar, with a line between the groups
const GROUPS = [['Move', ['select', 'hand']], ['Draw', ['pen', 'brush', 'mark', 'dash', 'erase']], ['Shapes', ['line', 'arrow', 'rect', 'oval']], ['Words', ['text', 'note']], ['Point', ['laser']]];
export const WATCH = new Set(['hand', 'laser']);   // the tools that work without editing
const COLORS = [['', 'Black or white'], ['#d63b2f', 'Red'], ['#e8871e', 'Orange'], ['#f2b632', 'Yellow'], ['#23774a', 'Green'], ['#2563c9', 'Blue'], ['#8a4bc4', 'Purple']];
const PAINTS = new Set(['pen', 'brush', 'mark', 'dash', 'line', 'arrow', 'rect', 'oval', 'text', 'note']);

export function toolbar(opt, act) {
  const tools = $('#tools'), opts = $('#opts'), phone = matchMedia('(max-width:640px)'); let shown = '';
  const made = new Map(TOOLS.map(([id, name, key, d]) => { const b = el('button', { type: 'button', title: `${name} (${key})`, 'aria-label': name, 'aria-keyshortcuts': key, onclick: () => act.tool(id) }); b.dataset.tool = id; b.innerHTML = icon(d); return [id, b]; }));
  for (const [label, ids] of GROUPS) tools.append(el('div', { className: 'set' + (ids.some((id) => WATCH.has(id)) ? '' : ' edit'), role: 'group', 'aria-label': label }, ...ids.map((id) => made.get(id))));
  function options() {
    const t = opt.tool, out = [], put = (label, kids) => out.push(el('div', { className: 'grp', role: 'group', 'aria-label': label }, ...kids));
    if (PAINTS.has(t) || (t === 'select' && act.selected())) {
      const inks = [...COLORS.map(([c, n]) => { const b = el('button', { type: 'button', className: 'sw' + (c ? '' : ' auto'), title: n, 'aria-label': n, 'aria-pressed': String(opt.color === c), onclick: () => act.color(c) }); if (c) b.style.setProperty('--c', c); return b; }),
        (() => { const own = !COLORS.some(([c]) => c === opt.color), i = el('input', { type: 'color', value: opt.color || '#0f7490', title: 'Your own colour', 'aria-label': 'Your own colour' }); i.onchange = () => act.color(i.value); return el('span', { className: 'own' + (own ? ' on' : '') }, i); })()];
      // on a phone: the colour in use, and the others under it
      if (phone.matches) { const n = COLORS.find(([c]) => c === opt.color)?.[1] || 'Your own', b = el('button', { type: 'button', id: 'ink', className: 'sw' + (opt.color ? '' : ' auto'), title: 'Colour', 'aria-label': 'Colour: ' + n }), box = el('div', { id: 'inks', role: 'group', 'aria-label': 'Colours' }, ...inks); b.style.setProperty('--c', opt.color); box.popover = 'auto'; b.popoverTargetElement = box; put('Colour', [b, box]); } else put('Colour', inks);
    }
    if (SIZES[t]) put(t === 'erase' ? 'Eraser size' : 'Size', SIZES[t].map((_, i) => { const n = ['Small', 'Medium', 'Large', 'Extra large'][i], b = el('button', { type: 'button', className: 'sz', title: n, 'aria-label': n, 'aria-pressed': String(opt.size === i), onclick: () => act.size(i) }, el('i')); b.style.setProperty('--n', [4, 8, 13, 19][i] + 'px'); return b; }));
    const flip = (name, on, run) => el('button', { type: 'button', className: 'txt', textContent: name, 'aria-pressed': String(on), onclick: run });
    if (t === 'rect' || t === 'oval') put('Fill', [flip('Filled', opt.fill, act.fill)]);
    if (t === 'erase') put('Eraser', phone.matches ? [flip('Whole item', opt.whole, () => act.whole(!opt.whole))] : [flip('Rub out', !opt.whole, () => act.whole(false)), flip('Whole item', opt.whole, () => act.whole(true))]);
    if (t === 'select') put('Selection', act.selected() ? [flip('Duplicate', false, act.twin), flip('Delete', false, act.remove)].map((b) => (b.removeAttribute('aria-pressed'), b)) : [el('span', { className: 'hint', textContent: 'Click an item, or drag a box around several' })]);
    if (t === 'laser') put('Laser', [el('span', { className: 'hint', textContent: 'Hold and move. Everyone sees it, and it fades away.' })]);
    if (t === 'hand') put('Move', [el('span', { className: 'hint' }, 'Drag to move around.', el('span', { className: 'more', textContent: ' Two fingers or the scroll wheel work with any tool.' }))]);
    return out;
  }
  phone.addEventListener('change', () => act.color(opt.color));
  return {
    draw(state) {
      for (const [id, b] of made) b.setAttribute('aria-pressed', String(id === opt.tool));
      const key = JSON.stringify([opt, act.selected(), phone.matches]); if (key !== shown) { shown = key; const at = document.activeElement?.closest('#inks') ? 0 : [...opts.querySelectorAll('button,input')].indexOf(document.activeElement); opts.replaceChildren(...options()); if (at >= 0) opts.querySelectorAll('button,input')[at]?.focus(); }
      $('#undo').disabled = !state.undo; $('#redo').disabled = !state.redo; $('#pct').textContent = state.zoom + '%'; document.body.classList.toggle('watch', state.watching); document.body.classList.toggle('wait', !state.canEdit && !state.watching);
    },
  };
}
