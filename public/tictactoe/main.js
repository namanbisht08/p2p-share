// The Tic tac toe page.
import { $, el } from '../shared/ui.js';
import { party } from '../party/page.js';
import { sound } from '../party/sounds.js';
import { BOT, Game } from './game.js';

const mark = (id) => (T.S.pair?.[0] === id ? 'X' : T.S.pair?.[1] === id ? 'O' : ''), called = (id) => (id === BOT ? 'Naman' : T.name(id)), SHAPE = { X: 'M22 22 78 78M78 22 22 78', O: 'M50 20a30 30 0 1 1-.01 0z' };
export const T = party({
  kind: 'tictactoe', min: 2, solo: true, make: (out) => new Game(out, { solo: T.alone }), ticks: () => T.S.turn === T.me,
  lobby: (n) => (n < 2 ? 'Waiting for someone to join.' : n === 2 ? 'Both of you are in.' : `${n} are in. Two play, the winner stays on, and the rest take turns.`),
  state: (p) => (T.S.turn === p.id ? 'Playing ' + mark(p.id) : T.S.ph === 'play' && !mark(p.id) ? 'Up next' : mark(p.id) && T.S.ph === 'play' ? 'Playing ' + mark(p.id) : ''),
  moment(was) { const { S } = T; if (S.ph === 'result' && was.ph !== 'result') { const { won, off } = S.result; sound.play(off ? 'slow' : !won ? 'wait' : won === T.me ? 'tada' : won === BOT ? 'big' : mark(T.me) ? 'trombone' : 'got'); } else if (S.ph === 'play' && was.ph !== 'play') sound.play('join'); else if (S.turn === T.me && was.turn !== T.me) { sound.play('sent'); navigator.vibrate?.(40); } },
  say() {
    const { S, t } = { S: T.S, t: T.t }, m = mark(T.me); if (S.ph === 'play') return S.turn === T.me ? t('Your turn', `You are ${m}. Get three in a row.`) : t(called(S.turn) + ' is thinking', m ? `You are ${m}.` : 'You are watching this one.', S.turn === BOT ? 'think' : null); if (S.ph !== 'result') return [];
    const { won, off } = S.result, title = off ? 'Game stopped' : !won ? 'A draw' : won === T.me ? 'You win' : called(won) + ' wins'; return t(title, off ? 'Someone left.' : S.players.length > 2 ? 'The winner stays on. Next in line comes in.' : won === BOT ? 'Naman saw that coming. Again?' : null, off ? 'sad' : !won ? 'think' : won === T.me ? 'celebrate' : won === BOT ? 'thumbs_up' : m ? 'sad' : 'celebrate', T.again('Play again'));
  },
  show() {
    const { S } = T, may = S.turn === T.me && T.me; cells.forEach((b, i) => { const c = S.cells?.[i] || ''; if (b.dataset.m !== c) { b.dataset.m = c; b.innerHTML = c ? `<svg viewBox="0 0 100 100" aria-hidden="true"><path pathLength="1" d="${SHAPE[c]}"/></svg>` : ''; } b.setAttribute('aria-disabled', String(!may || !!c)); b.classList.toggle('win', !!S.result?.row?.includes(i)); b.setAttribute('aria-label', `Row ${1 + Math.floor(i / 3)}, column ${1 + (i % 3)}: ${c || 'empty'}`); });
    $('#grid').classList.toggle('may', !!may);
  },
});
const cells = Array.from({ length: 9 }, (_, i) => el('button', { type: 'button', onclick: () => T.tell({ t: 'put', i }) })); $('#grid').append(...cells);
T.open();
