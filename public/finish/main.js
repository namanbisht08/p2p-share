// The Finish my drawing page.
import { $ } from '../shared/ui.js';
import { NAME, duo } from '../party/duo.js';
import { INKS } from '../party/ink.js';
import { inks } from '../party/inks.js';
import { party } from '../party/page.js';
import { Sheet } from '../party/sheet.js';
import { sound } from '../party/sounds.js';
import { card } from './card.js';
import { ALL, Game, ROUNDS } from './game.js';

let kept = [], from = 0, shown = '', film = 0, drew = false;   // from: how many lines on the paper are the other one's. drew: since the last clear
const drawing = (S) => S.ph === 'first' || S.ph === 'second', who = (id, you = 'You') => (id === T.me ? you : T.name(id)), title = (p) => (p.name ? `“${p.name}”` : 'It has no name');
const names = () => { const [a, b] = ['kabir', 'avni'].map((w) => as(w)?.name || NAME[w]); return { a, b }; };
const pair = duo(() => T, { kind: 'finish', title: 'Finish my drawing', file: 'we-drew-this-together.png', card: () => card(names(), kept.map((p) => ({ ...p, items: p.list.map((l) => sheet.line('', l.p, l.c)) }))), alt: () => kept.map((p) => `${p.name || 'No name'}, which was meant to be: ${p.word}`).join('. ') }), { as } = pair;

export const T = party({
  kind: 'finish', invite: 'Get your person in', min: 2, points: false, make: (out) => new Game(out), ticks: () => drawing(T.S) && !T.my()?.did,
  lobby: () => (T.S.players.length < 2 ? 'Send the link to the one who will finish what you start.' : 'Both of you are in.'),
  state: (p) => (drawing(T.S) ? (p.did ? 'Done' : T.S.ph === 'first' ? 'Starting a drawing' : 'Finishing a drawing') : NAME[pair.who(p)] || ''), pose: (p) => pair.who(p) || 'kabir',
  message(m) { if (m.t === 'lines') { from = m.from; if (m.list.length <= from) drew = false; sheet.load(m.list); } else if (m.t === 'paper') { if (!m.i) kept = []; kept[m.i] = m; } },
  before() { if (!may()) sheet.stop(); },
  moment(was) { const { S } = T; if (S.at === was.at && S.ph === was.ph) return; if (S.ph === 'first') sound.play('join'); if (S.ph === 'second') { $('#title').value = ''; sound.play('sent'); } if (S.ph === 'show') sound.play('got'); if (S.ph === 'result') sound.play(S.result.off ? 'slow' : 'tada'); },
  say() {
    const { S, t } = T, o = pair.other(), me = pair.who(T.my()) || 'kabir', done = T.button('done', 'Done', () => { sheet.stop(); T.tell({ t: 'done', at: S.at }); }, 'go');
    if (drawing(S) && T.my()?.did) return t('Waiting for ' + o, S.ph === 'first' ? 'Then you swap papers.' : 'Then you see both drawings.', me);
    if (S.ph === 'first') return t('Start drawing: ' + (T.mine.word || ''), `Only the first lines. ${o} has to finish it without knowing the word.`, me, done);
    if (S.ph === 'second') return t(from ? `Finish ${o}’s drawing` : 'An empty page', from ? 'Turn it into anything you like, then name it.' : `${o} drew nothing. Draw anything you like, then name it.`, me, done);
    if (S.ph === 'show') { const p = kept[S.i]; return p ? t(title(p), `${who(p.by)} started it as “${p.word}”. ${who(p.to)} finished it.`, pair.who(T.S.players.find((x) => x.id === p.to)) || 'act') : []; }
    if (S.ph !== 'result') return []; if (S.result.off) return t('Pencils down', 'Someone left. You can start again.', 'sad', T.again('Start again'));
    return t('Your gallery is open', `${ALL} drawings, and both of you are to blame.`, 'celebrate', ...pair.buttons(), T.again('Play again'));
  },
  show(at) {
    const { S } = T, can = at === 'play' && may(), i = S.i + 1; if (S.ph === 'result' && !S.result.off && kept.length < ALL) return;   // back after a reload, and the drawings are still on their way
    pair.show(at, $('#sheet'), i === ALL ? 'See the gallery' : i % 2 ? 'Next drawing' : 'Next round'); $('#sheet').classList.toggle('mine', can); $('#inks').hidden = !can; $('#name').hidden = !(can && S.ph === 'second');
    $('#count').hidden = at !== 'play' || S.ph === 'result'; $('#count').textContent = `Round ${S.lapNo} of ${ROUNDS}`;
    const now = S.ph === 'show' && kept[S.i] ? S.round + ':' + S.at : ''; if (at === 'play' && now !== shown) { shown = now; clearInterval(film); if (now) replay(kept[S.i]); }
  },
  over() { pair.forget(); clearInterval(film); shown = ''; kept = []; sheet.load([]); },
});
const may = () => drawing(T.S) && !!T.my()?.in && !T.my().did && T.room.ready, tell = (m) => T.tell({ ...m, at: T.S.at });
const ink = inks($('#inks'), { undo: () => tell({ t: 'undo' }), clear() { if (sheet.items.length <= from) return null; drew = false; const { at } = T.S; tell({ t: 'undo', all: true }); return { back: () => tell({ t: 'undo', back: true }), ok: () => may() && !drew && T.S.at === at }; } });
const sheet = (T.sheet = new Sheet($('#sheet'), { may, me: () => T.me, ink: () => (T.S.ph === 'first' ? INKS[0] : ink()), color: (_, c) => c, send: (p) => { drew = true; tell({ t: 'ink', p, c: ink() }); }, lift: () => tell({ t: 'lift' }) }));
$('#title').oninput = (e) => tell({ t: 'title', text: e.target.value }); $('#name').onsubmit = (e) => { e.preventDefault(); $('[data-k=done]')?.click(); };

// what was started stands there first, then the rest is drawn again, line by line, in about three seconds
function replay({ list, from: n }) {
  if (n === list.length || matchMedia('(prefers-reduced-motion:reduce)').matches) return sheet.load(list);
  sheet.load(list.slice(0, n)); const step = 2 * Math.ceil(list.slice(n).reduce((a, l) => a + l.p.length, 0) / 2 / 75); let at = n, done = 0, wait = 20;
  film = setInterval(() => { if (wait-- > 0) return; for (let left = step; left > 0 && at < list.length;) { const l = list[at], p = l.p.slice(done, done + left); sheet.more({ n: at + 1, c: l.c, p }); left -= p.length; done += p.length; if (done >= l.p.length) { at++; done = 0; } } if (at >= list.length) clearInterval(film); }, 40);
}
T.open();
