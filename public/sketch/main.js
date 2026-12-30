// The Draw and guess page.
import { $, el } from '../shared/ui.js';
import { inks } from '../party/inks.js';
import { party } from '../party/page.js';
import { pack, packs } from '../party/packs.js';
import { Sheet } from '../party/sheet.js';
import { sound } from '../party/sounds.js';
import { Game } from './game.js';

const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1)), got = () => new Map(T.S.got || []);
export const T = party({
  kind: 'sketch', min: 2, make: (out) => new Game(out), begin: () => [pack()], extra: packs, snapshot: () => T.game.list(), load: (l) => sheet.load(l), over: () => { sheet.load([]); $('#feed').replaceChildren(); }, ticks: () => T.S.ph === 'draw',
  lobby: (n) => (n < 2 ? 'Waiting for someone to join. 2 to 10 can play.' : `${n} are in. Everyone gets a turn to draw.`), state: (p) => (T.S.ph !== 'result' && T.S.turn === p.id ? 'Drawing' : got().has(p.id) ? 'Got it, +' + got().get(p.id) : ''),
  message(m) { if (m.t === 'ink') sheet.more(m); else if (m.t === 'lines') sheet.load(m.list); else if (m.t === 'said') feed(m.right ? [el('b', { textContent: T.name(m.by) }), ' got it'] : [el('b', { textContent: T.name(m.by) }), ' ' + m.text], m.right); else if (m.t === 'near') feed([`“${m.text}” is very close`], true); if (m.t === 'said' && m.right) sound.play(m.by === T.me ? 'got' : 'sent'); },
  before(was) { if (!may()) sheet.stop(); if (T.S.lap !== was.lap || T.S.round !== was.round) $('#feed').replaceChildren(); },
  moment(was) { const { S } = T; if (S.ph === was.ph && S.lap === was.lap) return; if (S.ph === 'pick') sound.play('join'); if (S.ph === 'draw' && S.turn !== T.me) { sound.play('sent'); if (matchMedia('(hover:hover)').matches) requestAnimationFrame(() => $('#text').focus()); } if (S.ph === 'reveal' && !S.got.length) sound.play('fail'); if (S.ph === 'result') sound.play(S.result.off ? 'slow' : 'tada'); },
  say() {
    const { S, t } = { S: T.S, t: T.t }, mine = S.turn === T.me, count = `Drawing ${S.lap} of ${S.laps}`; if (S.ph === 'pick') return mine ? t('Pick a word to draw', count, 'think', ...(T.mine.options || []).map((w) => T.button('w' + w, w, () => T.tell({ t: 'choose', word: w })))) : t(T.name(S.turn) + ' is picking a word', count, 'think');
    if (S.ph === 'draw') { const word = el('b', { className: 'hint-w', textContent: [...S.hint].join(' ') }), n = S.hint.replace(/ /g, '').length; word.setAttribute('aria-label', n + ' letters'); return mine ? t('Draw: ' + T.mine.word, 'No letters or numbers, and do not say it out loud.', 'act') : got().has(T.me) ? t('You got it: +' + got().get(T.me), 'Keep it to yourself.', 'celebrate') : t(T.name(S.turn) + ' is drawing', [word, ` ${n} letters. Topic: ${S.cat}`], 'think'); }
    if (S.ph === 'reveal') return t('It was ' + S.word, S.got.length ? list(S.got.map(([id]) => T.name(id))) + ' got it.' : 'Nobody got it.', S.got.length ? 'thumbs_up' : 'sad'); if (S.ph !== 'result') return [];
    const { off, names, top } = S.result; return t(off ? 'Game stopped' : names.length ? list(names) + (names.length > 1 ? ' win' : ' wins') : 'Nobody scored', off ? 'Not enough players left.' : top ? top + ' points' : null, off || !names.length ? 'sad' : 'celebrate', T.again('Play again'), T.game && packs());
  },
  show(at) { const m = at === 'play' && may(); $('#sheet').classList.toggle('mine', m); $('#inks').hidden = !m; $('#ask').hidden = !(at === 'play' && T.S.ph === 'draw' && !m && T.my()?.in && !got().has(T.me)); },
});
let drew = false;   // since the last clear
const may = () => T.S.ph === 'draw' && T.S.turn === T.me && T.room.ready, ink = inks($('#inks'), { undo: () => T.tell({ t: 'undo' }), clear() { if (!sheet.items.length) return null; drew = false; const at = T.S.lap; T.tell({ t: 'undo', all: true }); return { back: () => T.tell({ t: 'undo', back: true }), ok: () => may() && !drew && T.S.lap === at }; } });
const sheet = (T.sheet = new Sheet($('#sheet'), { may, me: () => T.me, ink, color: (_, c) => c, send: (p) => { drew = true; T.tell({ t: 'ink', p, c: ink() }); }, lift: () => T.tell({ t: 'lift' }) }));
function feed(kids, good) { const f = $('#feed'); f.append(el('li', { className: good ? 'good' : '' }, ...kids)); while (f.children.length > 40) f.firstChild.remove(); f.scrollTop = f.scrollHeight; }
$('#ask').onsubmit = (e) => { e.preventDefault(); const v = $('#text').value.trim(); $('#text').value = ''; if (v) T.tell({ t: 'say', text: v }); };
T.open();
