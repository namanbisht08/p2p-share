// The room button and its panel: start a room, pass on the link, see who is here.
import { $, copy, el, icon, toast } from '../shared/ui.js';
import { busy, num, sure } from '../shared/press.js';
import { MIC, NOCAM, NOMIC } from '../voice/icons.js';
import { Room } from './connection.js';
import { qrSvg } from './qr.js';

const ROOM_ID = /^#([a-z0-9]{6,16})$/;
// words: { what: 'whiteboard', together: 'Draw together', outfit: what cartoon Naman wears in the call }
export function setupRoom(kind, words, on) {
  const button = $('#room'), panel = $('#panel'), live = $('#live'); let shown = '', codeTimer = 0;
  const open = (v) => { panel.hidden = !v; button.setAttribute('aria-expanded', v); };
  // the call is fetched once there is a room; what is said about it before that waits
  let call = null, asked = false; const held = [];
  function ring() {
    if (call) return call.changed(); if (!room.role || asked) return; asked = true;
    import('../call/call.js').then((m) => { call = room.call = m.setupCall(room, words.outfit); call.onchange = names; call.changed(); for (const x of held.splice(0)) call.hear(...x); }).catch(() => { asked = false; });
  }
  const room = new Room(kind, {
    ...on,
    message(m, from) { if (m.t !== 'call') on.message(m, from); else if (call) call.hear(m, from); else if (held.length < 200) held.push([m, from]); },
    changed() { ring(); draw(); on.changed(); },
    load(data, first) { on.load(data); if (first) toast(room.lock ? 'You are in. The host is showing, you can watch.' : 'You are in.'); },
    ended(why, role) {
      held.length = 0; call?.ended();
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
    return el('div', { className: 'crow' }, el('p', { textContent: fresh ? 'Or type this code at ' + location.host : 'The code has expired. The link still works.' }), fresh ? el('b', { className: 'cv', textContent: room.code.toUpperCase(), 'aria-label': 'Code ' + room.code.toUpperCase().split('').join(' ') }) : btn('New code', (e) => busy(e.currentTarget, 'Making one', async () => { if (!(await room.newCode())) toast('Could not make a new code. The link still works.'); })));
  };
  function body() {
    if (!room.role) {
      const go = btn(words.together, () => busy(go, 'Opening a room', async () => { room.name = $('#rname').value.trim(); $('#rerr').textContent = ''; try { await room.start(!$('#ropen').checked); history.replaceState(null, '', '#' + room.id); } catch (e) { $('#rerr').textContent = e.message; } }), 'go');
      return [el('h2', { textContent: words.together }), el('p', { textContent: 'Anyone with the link or the code can join, up to 50 people. It goes straight between your browsers, and nothing is uploaded. Once people are in, up to 10 can talk, with 4 cameras.' }), nameField(), el('label', { className: 'chk' }, el('input', { type: 'checkbox', id: 'ropen', checked: true }), 'Everyone can edit'), go, el('p', { id: 'rerr', className: 'err', role: 'alert' })];
    }
    const who = el('ul', { id: 'people' });
    if (room.role === 'guest') return [el('h2', { textContent: 'In a room' }), who, nameField(), btn('Leave the room', () => room.close())];
    const qr = el('div', { className: 'qr' }); qr.innerHTML = qrSvg(room.link);
    const lock = el('input', { type: 'checkbox', id: 'rlock', checked: !room.lock }); lock.onchange = () => room.setLock(!lock.checked);
    return [el('h2', { textContent: 'Invite people' }), el('div', { className: 'lrow' }, el('span', { className: 'lnk', id: 'url', textContent: room.link.replace(/^https?:\/\//, '') }), btn('Copy link', (e) => copy(room.link, 'Link copied', e.currentTarget), 'go'), navigator.share && btn('Share…', () => navigator.share({ url: room.link }).catch(() => {}))), codeRow(), qr,
      el('p', { textContent: 'Keep this tab open: the room runs from it.' }), who, el('button', { type: 'button', id: 'hushall', className: 'btn', hidden: true }), el('label', { className: 'chk' }, lock, 'Everyone can edit'), nameField(), btn('End the room', (e) => (room.people.length > 1 ? sure(e.currentTarget, `End it for all ${room.people.length}?`, () => room.close()) : room.close()))];
  }
  function draw() {
    const key = room.role + room.id + room.code + room.codeExp; if (key !== shown) { const had = !panel.hidden && (panel.contains(document.activeElement) || document.activeElement === document.body); shown = key; panel.replaceChildren(...body()); if (had) (panel.querySelector('.go') || panel).focus({ preventScroll: true }); }   // rebuilt only when the room changes, so typing in the name field is never interrupted
    names();
    const n = room.people.length, says = !room.role ? 'Share' : room.ready ? n + ' here' : 'Joining', at = button.lastElementChild; if (at.textContent !== says) at.replaceChildren(...(room.role && room.ready ? [num(n), ' here'] : [says]));
    button.classList.toggle('on', !!room.role);
    const text = room.note || (room.watching ? 'The host is showing. You can watch.' : ''); live.textContent = text; live.hidden = !text;
  }

  // who is here, and for those in the call their microphone. The host can turn voices and cameras off
  const sign = (d, text, run, key, on) => { const b = el(run ? 'button' : 'span', { className: 'mic', title: text, 'aria-label': text, ...(run && { type: 'button', onclick: run, 'aria-pressed': String(on) }) }); if (!run) b.setAttribute('role', 'img'); b.innerHTML = icon(d); b.dataset.k = key; return b; };
  function names() {
    const list = $('#people'); if (!list) return; const at = list.contains(document.activeElement) && document.activeElement.dataset.k;
    list.replaceChildren(...room.people.map((p) => {
      const dot = el('i'), c = call?.of(p.id), boss = room.role === 'host' && !p.host; dot.style.background = p.c;
      const li = el('li', { className: call?.talking(p.id) ? 'talk' : '' }, dot, el('span', {}, p.name + (p.id === room.me ? ' (you)' : p.host ? ' (host)' : '')));
      if (c?.cut && boss) li.append(sign(NOCAM, `Allow ${p.name}’s camera`, () => call.blind(p.id, false), 'c' + p.id, true));
      if (c) li.append(boss ? sign(c.hush || !c.mic ? NOMIC : MIC, (c.hush ? 'Unmute ' : 'Mute ') + p.name, () => call.hush(p.id, !c.hush), 'm' + p.id, c.hush) : sign(c.mic && !c.hush ? MIC : NOMIC, c.hush ? 'Muted by the host' : c.mic ? 'Microphone on' : 'Microphone off'));
      return li;
    }));
    if (at) list.querySelector(`[data-k="${CSS.escape(at)}"]`)?.focus({ preventScroll: true });
    const all = $('#hushall'), rest = (call?.list || []).filter((p) => p.id !== 'h'); if (all) { all.hidden = !rest.length; const every = rest.every((p) => p.hush); all.textContent = every ? 'Unmute everyone' : 'Mute everyone'; all.onclick = () => { for (const p of rest) call.hush(p.id, !every); }; }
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
