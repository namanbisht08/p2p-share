// What a button does once it is pressed: shows that it is working, says it is done, or offers the way back in the same spot.
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const tap = () => { try { navigator.vibrate?.(8); } catch {} }, on = new WeakMap();   // the button's own look, kept while it shows something else
export const num = (n) => make('b', 'num1', n);   // a number that slides in when it changes
export const held = (b) => on.has(b) || b?.ariaBusy === 'true';   // a page that redraws its buttons leaves these alone

function show(b, kids, cls) {
  const was = { kids: [...b.childNodes], label: b.getAttribute('aria-label'), width: b.style.minWidth }; on.get(b)?.();
  b.style.minWidth = b.offsetWidth + 'px'; b.replaceChildren(...kids); b.classList.add(cls);
  const back = () => { if (on.get(b) !== back) return; on.delete(b); b.classList.remove(cls); b.replaceChildren(...was.kids); b.style.minWidth = was.width; if (was.label == null) b.removeAttribute('aria-label'); else b.setAttribute('aria-label', was.label); };
  on.set(b, back); return back;
}
// runs the work once, however often it is pressed. The look only changes when it takes a moment; now: work that would freeze the page first
export async function busy(b, text, run, now) {
  if (!b) return run(); if (b.ariaBusy === 'true') return; on.get(b)?.(); let back = null; const look = () => { back = show(b, [make('i', 'spin'), make('span', '', text)], 'working'); b.setAttribute('aria-label', text); };
  b.ariaBusy = 'true'; const timer = now ? look() : setTimeout(look, 150); if (now) await new Promise((r) => setTimeout(r, 40));
  try { return await run(); } finally { clearTimeout(timer); b.ariaBusy = null; back?.(); }
}
export function done(b, text) { if (!b) return; tap(); const back = show(b, [make('i', 'tick'), make('span', '', text)], 'did'); setTimeout(back, 1600); }

// for a few seconds the button does something else. ok(): still worth offering
function offer(b, kids, cls, secs, run, ok, each) {
  if (!b?.isConnected) return; tap(); const from = performance.now(), back = show(b, kids, cls), end = () => { clearInterval(timer); removeEventListener('click', press, true); back(); };
  const press = (e) => { if (!b.contains(e.target)) return; e.preventDefault(); e.stopImmediatePropagation(); if (performance.now() - from < 350) return; end(); if (ok()) { tap(); run(); } };   // the second half of a double tap is not an answer
  b.style.setProperty('--secs', secs + 's'); addEventListener('click', press, true); b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const timer = setInterval(() => { const left = secs - Math.floor((performance.now() - from) / 1000); if (left <= 0 || on.get(b) !== back || !b.isConnected || !ok()) end(); else each?.(left); }, 250);
}
// it is done already; pressing again takes it back. what: 'clear', for screen readers
export function undo(b, what, run, ok = () => true) {
  const n = make('span', 'left', ''); let was = 6; n.setAttribute('aria-hidden', 'true'); n.append(num(6)); offer(b, [make('span', '', 'Undo'), n], 'undo', 6, run, ok, (left) => { if (left !== was) { was = left; n.replaceChildren(num(left)); } }); b?.setAttribute('aria-label', 'Undo ' + what);
}
// it cannot be taken back, so it takes a second press
export function sure(b, text, run) { offer(b, [make('span', '', text)], 'sure', 4, run, () => true); b?.setAttribute('aria-label', text + ' Press again'); }
