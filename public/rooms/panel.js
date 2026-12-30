// The room button and its panel: start a room, pass on the link, see who is here.
import { $, copy, el, icon, toast } from '../shared/ui.js';
import { Room } from './connection.js';
import { qrSvg } from './qr.js';

const ROOM_ID = /^#([a-z0-9]{6,16})$/;
// words: { what: 'whiteboard', together: 'Draw together' }
export function setupRoom(kind, words, on) {
  const button = $('#room'), panel = $('#panel'), live = $('#live'); let shown = '', codeTimer = 0;
  const open = (v) => { panel.hidden = !v; button.setAttribute('aria-expanded', v); };
  const room = new Room(kind, {
    ...on,
    changed() { draw(); on.changed(); },
    load(data, first) { on.load(data); if (first) toast(room.lock ? 'You are in. The host is showing, you can watch.' : 'You are in.'); },
    ended(why, role) {
      if (location.hash) history.replaceState(null, '', location.pathname);
      const seen = !panel.hidden; draw(); on.changed(); open(false); if (seen) button.focus();
      toast(why === 'gone' ? 'That room has ended. This is a new ' + words.what + ' of your own.' : why === 'closed' ? 'The room has ended. You still have your copy in this tab.' : role === 'host' ? 'Room ended. Your ' + words.what + ' is still here.' : 'You left. You still have your copy in this tab.');
    },
  });

  const nameField = () => { const i = el('input', { id: 'rname', value: room.name, maxLength: 24, autocomplete: 'off', placeholder: room.role === 'guest' ? 'Guest' : 'Host' }); i.onchange = () => room.rename(i.value); return el('div', { className: 'fld' }, el('label', { htmlFor: 'rname', textContent: 'Your name, as others see it' }), i); };
  const btn = (text, run, cls = '') => el('button', { type: 'button', className: 'btn ' + cls, textContent: text, onclick: run });
  const codeRow = () => {
    const fresh = room.code && Date.now() < room.codeExp;
    clearTimeout(codeTimer); if (fresh) codeTimer = setTimeout(() => { shown = ''; draw(); }, room.codeExp - Date.now() + 50);
    return el('div', { className: 'crow' }, el('p', { textContent: fresh ? 'Or type this code at ' + location.host : 'The code has expired. The link still works.' }), fresh ? el('b', { className: 'cv', textContent: room.code.toUpperCase(), 'aria-label': 'Code ' + room.code.toUpperCase().split('').join(' ') }) : btn('New code', async (e) => { e.target.disabled = true; if (!(await room.newCode())) { e.target.disabled = false; toast('Could not make a new code. The link still works.'); } }));
  };
  function body() {
    if (!room.role) {
      const go = btn(words.together, async () => { room.name = $('#rname').value.trim(); go.disabled = true; try { await room.start(!$('#ropen').checked); history.replaceState(null, '', '#' + room.id); } catch (e) { go.disabled = false; $('#rerr').textContent = e.message; } }, 'go');
      return [el('h2', { textContent: words.together }), el('p', { textContent: 'Anyone with the link or the code can join, up to 50 people. It goes straight between your browsers, and nothing is uploaded.' }), nameField(), el('label', { className: 'chk' }, el('input', { type: 'checkbox', id: 'ropen', checked: true }), 'Everyone can edit'), go, el('p', { id: 'rerr', className: 'err', role: 'alert' })];
    }
    const who = el('ul', { id: 'people' });
    if (room.role === 'guest') return [el('h2', { textContent: 'In a room' }), who, nameField(), btn('Leave the room', () => room.close())];
    const qr = el('div', { className: 'qr' }); qr.innerHTML = qrSvg(room.link);
    const lock = el('input', { type: 'checkbox', id: 'rlock', checked: !room.lock }); lock.onchange = () => room.setLock(!lock.checked);
    return [el('h2', { textContent: 'Invite people' }), el('div', { className: 'lrow' }, el('span', { className: 'lnk', id: 'url', textContent: room.link.replace(/^https?:\/\//, '') }), btn('Copy link', () => copy(room.link, 'Link copied'), 'go'), navigator.share && btn('Share…', () => navigator.share({ url: room.link }).catch(() => {}))), codeRow(), qr,
      el('p', { textContent: 'Keep this tab open: the room runs from it.' }), who, el('label', { className: 'chk' }, lock, 'Everyone can edit'), nameField(), btn('End the room', () => room.close())];
  }
  function draw() {
    const key = room.role + room.id + room.code + room.codeExp; if (key !== shown) { const had = !panel.hidden && (panel.contains(document.activeElement) || document.activeElement === document.body); shown = key; panel.replaceChildren(...body()); if (had) (panel.querySelector('.go') || panel).focus({ preventScroll: true }); }   // rebuilt only when the room changes, so typing in the name field is never interrupted
    const list = $('#people'); if (list) list.replaceChildren(...room.people.map((p) => { const dot = el('i'); dot.style.background = p.c; return el('li', {}, dot, p.name + (p.id === room.me ? ' (you)' : p.host ? ' (host)' : '')); }));
    const n = room.people.length; button.lastElementChild.textContent = !room.role ? 'Share' : room.ready ? n + ' here' : 'Joining';
    button.classList.toggle('on', !!room.role);
    const text = room.note || (room.role === 'guest' && room.lock ? 'The host is showing. You can watch.' : ''); live.textContent = text; live.hidden = !text;
  }

  button.innerHTML = icon('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-4 3-6 6.5-6s5.9 2 6.5 6M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.5c2 .8 3.200 2.700 3.600 5.5"/>') + '<span>Share</span>';
  button.onclick = () => { open(panel.hidden); if (!panel.hidden) ((!matchMedia('(pointer:coarse)').matches && panel.querySelector('input,button')) || panel).focus({ preventScroll: true }); };
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { open(false); button.focus(); } e.stopPropagation(); });
  document.addEventListener('pointerdown', (e) => { if (!panel.hidden && !panel.contains(e.target) && !button.contains(e.target)) open(false); });
  addEventListener('pagehide', (e) => { if (room.role && !e.persisted) room.close(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') room.awake(); });
  const fromHash = () => { const id = (location.hash.match(ROOM_ID) || [])[1]; if (id && id !== room.id) room.role ? location.reload() : room.enter(id); };
  addEventListener('hashchange', fromHash); draw(); queueMicrotask(fromHash);   // once the page has put its parts together
  return room;
}
