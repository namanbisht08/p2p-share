// How to get people in: the link, the short code and the QR code. For the game and the walkie-talkie.
import { copy, el } from '../shared/ui.js';
import { qrSvg } from './qr.js';
export function invite(room, title, note) {
  const qr = el('div', { className: 'qr' }); qr.innerHTML = qrSvg(room.link);
  return [el('div', {}, title && el('h2', { textContent: title }), el('span', { className: 'lnk', id: 'url', textContent: room.link.replace(/^https?:\/\//, '') }),
    el('div', { className: 'acts' }, el('button', { type: 'button', id: 'copy', className: 'btn go', textContent: 'Copy link', onclick: (e) => copy(room.link, 'Link copied', e.currentTarget) }), navigator.share && el('button', { type: 'button', className: 'btn', textContent: 'Share…', onclick: () => navigator.share({ url: room.link }).catch(() => {}) })),
    room.code && el('p', {}, 'Or type ', el('b', { className: 'cv', textContent: room.code.toUpperCase() }), ' at ' + location.host + ' within the hour.'), note && el('p', { textContent: note })), qr];
}
