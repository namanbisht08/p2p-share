// The Drawing chain page: write, draw, say what you see, and then the big reveal.
import { $, el } from '../shared/ui.js';
import { busy } from '../shared/press.js';
import { face, move, src } from '../party/buddy.js';
import { INKS, SIZE } from '../party/ink.js';
import { inks } from '../party/inks.js';
import { party } from '../party/page.js';
import { paper, sharePicture } from '../party/picture.js';
import { Sheet } from '../party/sheet.js';
import { sound } from '../party/sounds.js';
import { Game, LONG } from './game.js';

let step = '', sent = false, timer = 0, book = { c: -1, pages: [] };
const kind = () => T.S.ph, working = () => ['write', 'draw', 'tell'].includes(kind()) && !!T.my()?.in, items = (lines) => lines.map((l, i) => ({ id: 'p' + i, k: 'pen', z: 0, c: INKS.includes(l.c) ? l.c : INKS[0], w: 7, p: l.p }));
export const T = party({
  kind: 'chain', min: 3, points: false, make: (out) => new Game(out), snapshot: () => null, ticks: working, state: (p) => (p.did && ['write', 'draw', 'tell'].includes(kind()) ? 'Done' : ''),
  lobby: (n) => (n < 3 ? `${n} in. You need 3 or more, and it gets funnier with every player.` : `${n} are in.`), over() { step = ''; book = { c: -1, pages: [] }; $('#book').replaceChildren(); },
  message(m) { if (m.t === 'book') turn(m); }, moment(was) { const { S } = T; if (S.ph === was.ph && S.lap === was.lap) return; if (S.ph === 'write') sound.play('join'); if (S.ph === 'draw' || S.ph === 'tell') sound.play('sent'); if (S.ph === 'result') sound.play(S.result.off ? 'slow' : 'tada'); },
  before() { const { mine, S } = T; if (mine.k && mine.k !== step && mine.kind === S.ph) sent = mine.did; },   // a new step begins
  say() {
    const { S, t, mine } = { S: T.S, t: T.t, mine: T.mine }, inn = T.my()?.in, stage = `Step ${S.lap} of ${S.laps}`, ok = () => T.button('ok', sent ? 'Change it' : 'Done', () => finish(!sent), sent ? '' : 'go');
    if (['write', 'draw', 'tell'].includes(S.ph)) { if (!inn) return t('A round is on', 'You are watching this one. The reveal is the fun part.', 'wave'); if (sent) return t('Waiting for the others', stage, 'think', ok()); return S.ph === 'write' ? t('Write something silly to draw', stage, 'think', ok()) : S.ph === 'draw' ? t('Draw this: ' + (mine.from?.text || ''), stage + '. No letters or numbers.', 'act', ok()) : t('What do you see?', stage + '. Describe it in a few words.', 'explain', ok()); }
    if (S.ph === 'show') return t(`Chain ${S.chain + 1} of ${S.chains}`, T.game ? 'You turn the pages for everyone.' : 'The host turns the pages.', 'explain', T.game && T.button('next', S.last ? 'Finish' : S.whole ? 'Next chain' : 'Next page', () => T.tell({ t: 'next' }), 'go'), S.whole && keep()); if (S.ph !== 'result') return [];
    return S.result.off ? t('Game stopped', 'Not enough players left.', 'sad', T.again('Play again')) : t('That is every chain', 'Which one went the most wrong?', 'celebrate', T.again('Play again'), keep());
  },
  show(at) {
    const on = at === 'play', w = on && working(), k = T.mine.k || ''; if (w && k && k !== step && T.mine.kind === kind()) { step = k; sent = T.mine.did; const d = T.mine.draft; $('#text').value = d?.text || ''; sheet.load(d?.lines || []); if (kind() === 'tell') look(T.mine.from?.lines || []); }
    const may = w && !sent; $('#sheet').hidden = !(w && kind() === 'draw'); $('#sheet').classList.toggle('mine', may); $('#inks').hidden = !(may && kind() === 'draw'); $('#seen').hidden = !(w && kind() === 'tell'); $('#line').hidden = !(w && kind() !== 'draw'); $('#text').disabled = sent; $('#idea').hidden = !(may && kind() === 'write'); $('#book').hidden = !(on && (kind() === 'show' || kind() === 'result')); $('#text').placeholder = kind() === 'write' ? T.mine.idea || '' : 'It looks like…';
  },
});
const draft = () => (kind() === 'draw' ? { lines: sheet.items.map((i) => ({ p: i.p, c: i.c })) } : { text: $('#text').value }), save = () => { clearTimeout(timer); if (working()) T.tell({ t: 'draft', ...draft() }); };
function finish(on) { sent = on; clearTimeout(timer); T.tell({ t: 'done', on, ...draft() }); T.draw(); }
const ink = inks($('#inks'), { undo() { sheet.items.pop(); sheet.redraw(); save(); }, clear() { const was = sheet.items, at = step; if (!was.length) return null; sheet.load([]); save(); return { back() { sheet.items = was; sheet.redraw(); save(); }, ok: () => step === at && !sent && !sheet.items.length }; } });
const sheet = (T.sheet = new Sheet($('#sheet'), { may: () => working() && !sent && kind() === 'draw', me: () => T.me, ink, color: (_, c) => c, send() {}, lift: save }));
const still = (lines) => { const c = el('canvas', { width: SIZE, height: SIZE, role: 'img', 'aria-label': 'A drawing' }); paper(c.getContext('2d'), items(lines), SIZE); return c; };
const look = (lines) => $('#seen').replaceChildren(still(lines));
function turn(m) {   // a page of the chain, for everyone
  const was = book, more = m.c === was.c && m.pages.length === was.pages.length + 1; book = m; if (m.c < 0) return $('#book').replaceChildren();
  const page = (p) => { const d = el('div', { className: 'page' }, el('b', { className: 'by', textContent: p.by + (p.lines ? ' drew' : ' wrote') }), p.lines ? still(p.lines) : el('p', { textContent: p.text })); d.firstChild.style.borderColor = p.c || ''; return d; };
  if (more) $('#book').append(page(m.pages.at(-1))); else $('#book').replaceChildren(...m.pages.map(page)); const last = $('#book').lastElementChild, n = m.pages.length; if (n) sound.play(n === 1 ? 'join' : ['got', 'big', 'fail', 'many'][n % 4]);
  if (n > 1 && !m.pages.at(-1).lines) { const f = face(['shocked', 'celebrate', 'think'][n % 3]); last.append(f); requestAnimationFrame(() => move(f, 'shocked')); } requestAnimationFrame(() => last?.scrollIntoView({ block: 'end', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }));
}
const keep = () => T.button('pic', 'Save picture', (e) => busy(e.currentTarget, 'Making it', () => sharePicture({ title: 'How it went wrong', sub: 'From “' + book.pages[0].text + '”', src: src('shocked'), foot: 'Drawing chain, free at simplep2p.com/chain', file: 'drawing-chain.png', parts: book.pages.map((p) => (p.lines ? { items: items(p.lines) } : { by: p.by + ' wrote', text: p.text })) }), true));
$('#text').maxLength = LONG; $('#text').oninput = () => { clearTimeout(timer); timer = setTimeout(save, 400); }; $('#idea').onclick = () => { $('#text').value = T.mine.idea; save(); $('#text').focus(); };
$('#line').onsubmit = (e) => { e.preventDefault(); if (!sent) finish(true); };
T.open();
