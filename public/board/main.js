// The whiteboard page: puts the parts together.
import { $, guardLeave, mac, themeButton, toast, typing } from '../shared/ui.js';
import { busy, done, undo as offer } from '../shared/press.js';
import { setupRoom } from '../rooms/panel.js';
import { readBoard, saveBoard, savePicture } from './files.js';
import { forget } from './paint.js';
import { Board } from './store.js';
import { TOOLS, WATCH, toolbar } from './toolbar.js';
import { Tools } from './tools.js';
import { View } from './view.js';

const opt = { tool: 'pen', color: '', size: 1, fill: false, whole: false };
const board = new Board((it) => { view.redraw(it); if (!it) draw(); }), sorted = () => board.items.sorted(), view = new View($('#board'), sorted);
let tools, bar, queued = false;
function draw(why) {
  if (why === 'locked') toast('The host is showing. You can watch and use the laser pointer.'); if (why === 'full') toast('This board is full. Save it and start a new one, or erase something.');
  view.host.dataset.tool = opt.tool;
  if (!bar || queued) return; queued = true; requestAnimationFrame(() => { queued = false; bar.draw({ undo: board.undos.length && room.canEdit, redo: board.redos.length && room.canEdit, zoom: Math.round(view.s * 100), canEdit: room.canEdit, watching: room.watching }); });
}
let first = true, here = 0;
const room = setupRoom('board', { what: 'whiteboard', together: 'Draw together', outfit: 'sketch' }, {
  snapshot: () => ({ ...board.snapshot(), paper: view.paper }), changed: () => { if (room.people.length > here) tools.still(); here = room.people.length; watch(); draw(); view.redraw1(); },
  load(d) { board.load(d); if (first) { first = false; if (typeof d?.paper === 'string') setPaper(d.paper); view.showAll(); } },
  message(m, from) { if (m.t === 'cur') tools.hear(m, from); else board.hear(m, from); },
});
board.room = room; tools = new Tools(view, board, room, opt, draw);
// only watching: put away what cannot be used, and give the tool back afterwards
let before = '';
function watch() {
  if (room.watching && !before) {
    before = opt.tool; if (tools.act && !WATCH.has(opt.tool)) tools.stop(true); if (!WATCH.has(opt.tool)) tools.set('hand');
    if (document.activeElement?.closest('#tools,.strip,#zoom')) view.host.focus({ preventScroll: true });   // its button may be about to go
  } else if (!room.watching && before) { tools.set(before); before = ''; }
}
const pick = (t) => (room.watching && !WATCH.has(t) ? draw('locked') : tools.set(t));
const may = (run) => () => (room.canEdit ? run() : draw('locked'));
const undo = may(() => board.undo()), redo = may(() => board.redo());
bar = toolbar(opt, { tool: pick, selected: () => tools.chosen().length, color(c) { opt.color = c; if (opt.tool === 'select') tools.recolor(c); draw(); }, size(i) { opt.size = i; draw(); view.redraw1(); }, fill() { opt.fill = !opt.fill; draw(); }, whole(v) { opt.whole = v; draw(); }, twin: may(() => tools.twin()), remove: may(() => tools.remove()) });

// where the strip is too narrow, what is done with the whole board goes in a menu
const slim = matchMedia('(max-width:1040px)'), more = $('.strip .end'), fold = () => { more.popover = slim.matches ? 'auto' : null; }; slim.addEventListener('change', fold); fold();
function setPaper(p) { const s = $('#paper'); if (![...s.options].some((o) => o.value === p)) return; s.value = view.paper = p; view.host.classList.toggle('black', p === 'black'); view.redraw(); }
$('#paper').onchange = (e) => setPaper(e.target.value);
$('#undo').onclick = undo; $('#redo').onclick = redo; $('#in').onclick = () => view.zoom(1.25); $('#out').onclick = () => view.zoom(.8); $('#pct').onclick = () => view.showAll();
$('#pic').onclick = async (e) => { const b = e.currentTarget; if (!board.items.map.size) return toast('There is nothing on the board yet.'); if (await busy(b, 'Making it', () => savePicture(sorted(), view.paper), true)) done(b, 'Saved'); else toast('This device could not make the picture. Save the board instead.'); };
$('#keep').onclick = () => { if (!board.items.map.size) return toast('There is nothing on the board yet.'); saveBoard(sorted(), view.paper); done($('#keep'), 'Saved'); };
$('#open').onclick = may(() => $('#file').click());
$('#file').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; const d = await readBoard(f); if (!d) return toast('That is not a saved whiteboard. Look for a file ending in .board.json.');
  let z = board.items.top; const ids = Array.from(crypto.getRandomValues(new Uint32Array(1)), (n) => n.toString(36))[0]; const list = d.items.map((it, i) => ({ ...it, id: ids + i.toString(36), z: ++z }));   // added to what is here, under new names
  if (!board.fits(list)) return draw('full'); board.put(list); board.commit(); if (d.paper) setPaper(d.paper); view.showAll(); const step = board.undos.at(-1); offer($('#open'), 'open', () => board.undo(), () => board.undos.at(-1) === step && room.canEdit);
};
$('#clear').onclick = may(() => { if (!board.items.map.size) return; const n = board.items.map.size; board.del([...board.items.map.keys()]); board.commit(); const step = board.undos.at(-1); toast(n === 1 ? 'Board cleared: 1 item.' : `Board cleared: ${n} items.`); offer($('#clear'), 'clear', () => board.undo(), () => board.undos.at(-1) === step && room.canEdit); });

const KEYS = Object.fromEntries(TOOLS.map(([id, , k]) => [k.toLowerCase(), id]));
addEventListener('keydown', (e) => {
  if (typing(e) || e.altKey) return; const k = e.key.toLowerCase(), cmd = mac ? e.metaKey : e.ctrlKey;
  if (cmd) { if (k === 'z') { e.preventDefault(); (e.shiftKey ? redo : undo)(); } else if (k === 'y') { e.preventDefault(); redo(); } else if (k === 'd') { e.preventDefault(); if (room.canEdit) tools.twin(); } else if (k === 'a') { e.preventDefault(); if (room.watching) return; tools.set('select'); for (const id of board.items.map.keys()) tools.sel.add(id); draw(); view.redraw1(); } return; }
  if (e.ctrlKey || e.metaKey) return;
  if (k === ' ' && e.target === view.host || k === ' ' && e.target === document.body) { e.preventDefault(); tools.space = true; view.host.classList.add('hand'); return; }
  if (k === 'delete' || k === 'backspace') { if (room.canEdit) tools.remove(); return; } if (k === 'escape') { tools.sel.clear(); if (tools.act) tools.stop(true); draw(); view.redraw1(); return; }
  if (k.startsWith('arrow') && e.target === view.host) { const n = e.shiftKey ? 40 : 10, d = { arrowleft: [-n, 0], arrowright: [n, 0], arrowup: [0, -n], arrowdown: [0, n] }[k]; e.preventDefault(); if (!(room.canEdit && opt.tool === 'select' && tools.nudge(...d))) view.shift(-d[0] * 4, -d[1] * 4); return; }
  if (KEYS[k]) pick(KEYS[k]);
});
addEventListener('keyup', (e) => { if (e.key === ' ') { tools.space = false; view.host.classList.remove('hand'); } });
themeButton(); draw(); guardLeave(() => board.items.map.size > 0 && room.role !== 'guest');
document.fonts?.load('500 20px "Mona Sans"').then(() => { forget(); view.redraw(); }).catch(() => {});
export { board, room, view, tools };   // for the browser tests
