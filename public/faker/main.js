// The Find the Faker page: its words, its paper and its votes. The rest is the page every game shares.
import { $, el } from '../shared/ui.js';
import { src } from '../party/buddy.js';
import { party } from '../party/page.js';
import { packs, pack } from '../party/packs.js';
import { sharePicture } from '../party/picture.js';
import { Sheet } from '../party/sheet.js';
import { sound } from '../party/sounds.js';
import { Game, LINES, MIN } from './game.js';

let voted = '';
export const T = party({
  kind: 'faker', min: MIN, make: (out) => new Game(out, { video: true }), video: true, pose: (p) => (T.S.turn === p.id ? 'magnify' : T.S.ph === 'vote' ? (p.did ? 'thumbs_up' : 'think') : T.S.ph === 'result' ? 'celebrate' : 'wave'), begin: () => [pack()], extra: packs, say,
  lobby: (n) => (n < MIN ? 'Waiting for someone to join. Best with 4 or more, up to 10.' : n === 2 ? '2 are in: one draws, the other guesses. With 3 or more, one of you is the faker.' : `${n} players are in.`),
  snapshot: () => T.game.list(), load: (list) => sheet.load(list), over: () => sheet.load([]),
  message(m) { if (m.t === 'ink') sheet.more(m); else if (m.t === 'lines') sheet.load(m.list); },
  before() { if (T.S.ph !== 'vote') voted = ''; if (!may()) sheet.stop(); },
  moment(was) {
    const { S } = T; if (S.ph !== was.ph) { if (S.ph === 'look') sound.play('join'); if (S.ph === 'vote') sound.play('many'); if (S.ph === 'guess' && !S.duo) sound.play('big'); if (S.ph === 'result') sound.play(S.result.off ? 'slow' : S.duo ? (S.result.won ? 'tada' : 'trombone') : S.result.won ? 'got' : 'tada'); }
    if (may() && !(was.ph === 'draw' && was.turn === T.me)) { sound.play('sent'); navigator.vibrate?.(80); }
  },
  ticks: () => T.S.ph === 'vote' || T.S.ph === 'draw', show: () => $('#sheet').classList.toggle('mine', may()),
  state(p) { const { S } = T, n = S.ph === 'result' && !S.result.off ? S.result.votes.filter(([, w]) => w === p.id).length : 0; return S.turn === p.id ? 'Drawing' : S.ph === 'vote' && p.did ? 'Voted' : n ? n + (n === 1 ? ' vote' : ' votes') : ''; },
  pick(p) { return T.S.ph === 'vote' && T.my()?.in && p.in && p.id !== T.me && p.here ? { on: voted === p.id, label: 'Vote for ' + p.name, run() { voted = p.id; tell({ t: 'vote', who: p.id }); } } : null; },
});
const { button, name, t, tell } = T, may = () => T.S.ph === 'draw' && T.S.turn === T.me && T.room.ready;
const sheet = (T.sheet = new Sheet($('#sheet'), { may, me: () => T.me, color: (id) => T.who(id)?.c || '#17211c', send: (p) => tell({ t: 'ink', p }), lift: () => tell({ t: 'lift' }) }));

function say() {
  const { S, me, mine } = T, r = S.result, mineNow = S.turn === me, inn = T.my()?.in;
  const card = !inn ? 'You are watching this round. You play from the next one.' : mine.faker ? ['You are the faker. Topic: ', el('b', { textContent: S.cat })] : ['Your word: ', el('b', { textContent: mine.word }), ' (' + S.cat + ')'];
  if (S.duo && S.ph !== 'result') return pair(t, inn, card);
  if (S.ph === 'look') return !inn ? t('A round is starting', card, 'wave') : mine.faker ? t('You are the faker', ['Everyone else knows the word. You only know the topic: ', el('b', { textContent: S.cat }), '. Blend in.'], 'shocked') : t(mine.word, `Everyone knows this word except the faker. Hint at it, but not too clearly. Topic: ${S.cat}`, 'magnify');
  if (S.ph === 'draw') return t(mineNow ? 'Your turn: draw one line' : name(S.turn) + ' is drawing', card);
  if (S.ph === 'vote') return t('Who is the faker?', !inn ? card : voted ? `You picked ${name(voted)}. ${S.players.filter((p) => p.did).length} of ${S.players.filter((p) => p.in && p.here).length} have voted.` : 'Talk it over, then pick a name.');
  if (S.ph === 'guess') return S.caught === me ? t('Caught! What was the word?', 'Get it right and you still win.', 'shocked', ...(mine.options || []).map((w) => button('w' + w, w, () => tell({ t: 'guess', word: w })))) : t(name(S.caught) + ' was the faker', 'One last chance: guessing the word still wins it.', 'magnify');
  if (S.ph !== 'result') return [];
  const [a, b, pose] = ending(r); return t(a, b, pose, T.again(), T.game && packs(), button('pic', 'Save picture', () => sharePicture({ title: a, sub: b, src: src(pose), foot: 'Find the Faker, free at simplep2p.com/faker', file: 'find-the-faker.png', parts: [{ items: sheet.items }] })));
}
// two players: one draws, one guesses
function pair(t, inn, card) {
  const { S, me, mine } = T;
  const draws = S.artist === me, artist = name(S.artist), other = S.players.find((p) => p.in && p.id !== S.artist)?.name, topic = ['Topic: ', el('b', { textContent: S.cat })], worth = LINES + 1 - S.lap;
  if (!inn) return t(artist + ' draws, ' + other + ' guesses', card);
  if (S.ph === 'look') return draws ? t(mine.word, `Draw this for ${other}, one line at a time. Topic: ${S.cat}`, 'magnify') : t(artist + ' has a word for you', ['You see one line at a time. The fewer you need, the more points you both get. ', ...topic], 'think');
  if (S.ph === 'draw') return draws ? t(`Your turn: line ${S.lap} of ${LINES}`, card) : t(`${artist} is drawing line ${S.lap} of ${LINES}`, topic);
  return draws ? t(other + ' is guessing', card) : t('What is it?', `Right now it is worth ${worth} ${worth === 1 ? 'point' : 'points'}. A wrong guess ends the round.`, null, ...(mine.options || []).map((w) => button('w' + w, w, () => tell({ t: 'guess', word: w }))), S.lap < LINES && button('more', 'One more line', () => tell({ t: 'more' }), 'go'));
}
function ending(r) {
  const { me } = T;
  if (r.duo) return r.off ? ['Round stopped', `Someone left. The word was ${r.word}.`, 'sad'] : r.won ? [`Got it in ${r.lines} ${r.lines === 1 ? 'line' : 'lines'}`, `The word was ${r.word}. ${LINES + 1 - r.lines} ${r.lines === LINES ? 'point' : 'points'} each.`, 'celebrate'] : ['Not this time', `The word was ${r.word}` + (r.guess ? `, not ${r.guess}.` : '.'), 'sad'];
  const n = r.faker === me ? 'You' : r.name, was = r.faker === me ? 'were' : 'was'; if (r.off) return ['Round stopped', `Someone left. ${n} ${was} the faker and the word was ${r.word}.`, 'sad'];
  if (!r.caught) return [`${n} got away with it`, `${n} ${was} the faker. The word was ${r.word}.`, r.faker === me ? 'celebrate' : 'shocked'];
  return r.won ? [`Caught, but ${n === 'You' ? 'you' : n} still won`, `${n} ${was} the faker and guessed the word: ${r.word}.`, r.faker === me ? 'celebrate' : 'sad'] : [`${n} got caught`, `The word was ${r.word}.` + (r.guess ? ` ${n} guessed ${r.guess}.` : ''), r.faker === me ? 'sad' : 'celebrate'];
}
T.open();
