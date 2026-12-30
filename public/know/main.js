// The How well do you know me page.
import { $, el } from '../shared/ui.js';
import { NAME, duo } from '../party/duo.js';
import { party } from '../party/page.js';
import { WHOM } from '../party/pair.js';
import { sound } from '../party/sounds.js';
import { card, line, verdict } from './card.js';
import { EACH, Game } from './game.js';

const mine = () => T.S.q?.about === T.me, ask = () => T.S.q.text.replace('X', mine() ? 'Your' : `${T.name(T.S.q.about)}’s`), right = (p) => (T.S.marks?.[p?.id] || []).filter(Boolean).length;
const story = () => { const [a, b] = WHOM.map((w) => { const p = as(w); return { name: p?.name || NAME[w], right: right(p) }; }); return { a, b }; };
const pair = duo(() => T, { kind: 'know', title: 'How well do you know me?', file: 'how-well-we-know-each-other.png', card: () => card(story()), tag: (p) => (p.id === T.S.q.about ? 'The truth' : p.id === T.me ? 'Your guess' : `${p.name}’s guess`), alt: () => { const { a, b } = story(); return `${verdict(a.right + b.right)}. ${line(b, a)}: ${b.right} of ${EACH}. ${line(a, b)}: ${a.right} of ${EACH}.`; } }), { as } = pair;

export const T = party({
  kind: 'know', invite: 'Get your person in', min: 2, points: false, make: (out) => new Game(out),
  lobby: () => (T.S.players.length < 2 ? 'Send the link to the one who says they know you.' : 'Both of you are in.'),
  state: (p) => (T.S.ph === 'ask' ? (p.did ? 'Answered' : p.id === T.S.q.about ? 'Telling the truth' : 'Guessing') : NAME[pair.who(p)] || ''),
  pose: (p) => pair.who(p) || 'kabir',
  moment(was) {
    const { S } = T; if (S.ph === 'result' && was.ph !== 'result') sound.play(S.result.off ? 'slow' : 'tada'); else if (S.ph === 'show' && was.ph === 'ask') { sound.play(S.match ? 'got' : mine() ? 'fail' : 'trombone'); navigator.vibrate?.(S.match ? [30, 60, 30] : 30); } else if (S.ph === 'ask' && was.ph !== 'ask' && was.ph !== 'show') sound.play('join');
  },
  say() {
    const { S, t } = T, o = pair.other(); if (S.ph === 'ask') return t(ask(), T.my()?.did ? `Waiting for ${o}. You can still change your answer.` : mine() ? `Tell the truth. ${o} is guessing.` : `What will ${o} say?`, `${pair.who(T.my()) || 'kabir'}-${mine() ? 'asked' : 'guess'}`);
    if (S.ph === 'show') return t(S.match ? (mine() ? `${o} knows you` : 'You got it') : mine() ? `${o} got you wrong` : 'Wrong guess', S.match ? 'Right on the first try.' : 'Time to explain.', S.match ? 'thumbs_up' : 'shocked');
    if (S.ph !== 'result') return []; if (S.result.off) return t('Case closed early', 'Someone left. You can start again.', 'sad', T.again('Start again'));
    const { a, b } = story(); return t(verdict(a.right + b.right), a.right === b.right ? 'You know each other equally well.' : `${line(...(a.right > b.right ? [a, b] : [b, a]))} better.`, 'celebrate', ...pair.buttons(), T.again('Play again'));
  },
  show(at) { if (!pair.show(at, $('#duel'), T.S.at === 2 * EACH && 'See the score')) duel(); },
  over: () => pair.forget(),
});

// the two of them: who is being asked about, who is guessing, and every guess so far
function duel() {
  const { S } = T; $('#case').textContent = `${S.at} of ${2 * EACH}`;
  for (const w of WHOM) {
    const p = as(w), at = $(`#of-${w}`), [img, name, what, pips] = at.children, asked = p?.id === S.q?.about, src = `/courier/know/${w}-${asked ? 'asked' : 'guess'}.webp`, marks = S.marks?.[p?.id] || [];
    if (img.getAttribute('src') !== src) img.src = src; at.classList.toggle('asked', asked); name.textContent = p?.name || NAME[w]; what.textContent = asked ? 'Tells the truth' : 'Guesses';
    pips.setAttribute('role', 'img'); pips.setAttribute('aria-label', `${right(p)} right of ${marks.length} guesses`); pips.replaceChildren(...Array.from({ length: EACH }, (_, i) => el('i', { className: marks[i] === undefined ? '' : marks[i] ? 'yes' : 'no' })));
  }
}
T.open();
