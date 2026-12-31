// The parts of the page that the games for two share: choosing Kabir or Avni, the answers, and the picture they keep.
import { $, el, save, toast } from '../shared/ui.js';
import { busy, done, held } from '../shared/press.js';
import { WHOM } from './pair.js';
export const NAME = { kabir: 'Kabir', avni: 'Avni' };

// T() gives the table, which does not exist yet when the page is being put together
export function duo(T, { kind, title, file, card, alt, tag }) {
  const as = (who) => T().S.players.find((p) => T().S.trip?.[p.id]?.who === who), who = (p) => T().S.trip?.[p?.id]?.who, other = () => T().S.players.find((p) => p.id !== T().me)?.name || 'the other one';
  const people = WHOM.map((w) => el('button', { type: 'button', className: 'who', onclick: () => T().tell({ t: 'who', who: w }) }, el('img', { src: `/courier/${kind}/${w}.webp`, alt: '', width: 120, height: 150 }), el('b', { textContent: NAME[w] }), el('small'))); $('#whom').append(...people);
  $('#on').onclick = () => T().tell({ t: 'on', at: T().S.at });
  const choose = () => WHOM.forEach((w, i) => { const p = as(w), me = !!p && p.id === T().me; people[i].setAttribute('aria-pressed', String(me)); people[i].lastChild.textContent = !p ? 'Free' : me ? 'You' : p.name; });

  // until both answers are in, only your own shows, and only to you
  let sent = ['', -1];
  function answers() {
    const { S } = T(), at = $('#ask'), key = S.round + ':' + S.at, open = S.ph === 'show'; if (!S.q) return; if (sent[0] !== key) sent = [key, -1];
    if (at.dataset.k !== key) { at.dataset.k = key; at.replaceChildren(...S.q.options.map((text, i) => el('button', { type: 'button', onclick: () => { if (T().S.ph !== 'ask') return; sent[1] = i; T().tell({ t: 'pick', i }); answers(); } }, el('span', { textContent: text }), el('i')))); }
    [...at.children].forEach((b, i) => { const by = open ? S.players.filter((p) => S.picks[p.id] === i) : []; b.setAttribute('aria-pressed', String(open ? by.length > 0 : sent[1] === i)); b.setAttribute('aria-disabled', String(open)); b.classList.toggle('same', by.length === 2); b.lastChild.textContent = by.length === 2 ? 'Both of you' : by.map((p) => (tag ? tag(p) : p.id === T().me ? 'You' : p.name)).join(''); });
  }

  // the picture is made once a game, here in the tab
  let kept = null, link = '';
  function finale() {
    if (kept) return; const mark = (kept = { blob: null }), img = $('#card'); img.alt = alt();
    mark.made = card().then((b) => { mark.blob = b; if (kept !== mark) return; URL.revokeObjectURL(link); img.src = link = URL.createObjectURL(b); }).catch(() => { if (kept === mark) toast('This device could not make the picture.'); });
  }
  async function keep() { const b = $('[data-k=pic]'), mark = kept; if (held(b) || !mark) return; if (!mark.blob) await busy(b, 'Making it', () => mark.made); if (!mark.blob) return; save(mark.blob, file); done($('[data-k=pic]'), 'Saved'); }
  async function share() { const f = kept?.blob && new File([kept.blob], file, { type: 'image/png' }); if (!f) return toast('The picture is still being made.'); await navigator.share(navigator.canShare({ files: [f] }) ? { files: [f] } : { title, url: 'https://simplep2p.com/' + kind }).catch(() => {}); }

  return {
    as, who, other, buttons: () => [T().button('pic', 'Save picture', keep, 'go'), navigator.canShare ? T().button('send', 'Share', share) : null], forget: () => { kept = null; },
    // which parts show; board: what stands above the answers; last: what the button says after the last question. True once the picture is up
    show(at, board, last) {
      const { S } = T(), play = at === 'play', over = S.ph === 'result' && !S.result.off, on = $('#on'); if (at === 'lobby') choose(); const go = $('[data-k=go]'); if (go && !S.set) go.disabled = true;
      board.hidden = !play || over; const ask = $('#ask'); if (ask) ask.hidden = !play || S.ph === 'result'; $('#end').hidden = !play || !over; on.hidden = !play || S.ph !== 'show'; on.textContent = last || 'Next question';
      if (play && over) finale(); else if (play) { kept = null; answers(); } return !play || over;
    },
  };
}
