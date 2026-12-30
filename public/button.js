/* Send with Peer 2 Peer: a button for other websites. It appears where this line is placed:
   <script async src="https://simplep2p.com/button.js"></script>
   Optional: data-look="dark" or data-look="light" (green if left out), and data-face to show Naman's face. No cookies, no tracking. */
(() => {
  const at = document.currentScript;
  if (!at) return;
  // A constructed style sheet and plain DOM calls also work on sites with a strict Content-Security-Policy
  const css = new CSSStyleSheet();
  css.replaceSync(`
a{all:initial;box-sizing:border-box;display:inline-flex;align-items:center;min-height:44px;padding:0 18px;border:1px solid transparent;background:#5fd38d;color:#07140d;--disc:#07140d;--two:#5fd38d;font:600 15px/1.2 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;white-space:nowrap;cursor:pointer;transition:background-color .2s ease}
a:hover{background:#7be0a3}
a.dark{background:#0e1311;color:#f3f5ef;border-color:#4a5750;--disc:#5fd38d;--two:#07140d}
a.dark:hover{background:#1d2622}
a.light{background:#fffdf6;color:#1d2f27;border-color:#a5aa9b;--disc:#23774a;--two:#fff}
a.light:hover{background:#ece6d6}
/* the head stands behind the top edge, so the button needs room above it */
a.face{position:relative;margin-top:44px}
img{position:absolute;left:14px;bottom:100%;width:46px;height:47px;pointer-events:none}
a:focus-visible{outline:3px solid #23774a;outline-offset:2px;box-shadow:0 0 0 2px #fff}
i{display:inline-grid;place-items:center;width:21px;height:21px;margin:0 5px;border-radius:50%;background:var(--disc);color:var(--two);font-style:normal;font-size:13px;font-weight:700}
@media (prefers-reduced-motion:no-preference){i{transition:transform .5s cubic-bezier(.16,1,.3,1)}a:hover i{transform:rotate(360deg)}}`);
  const a = document.createElement('a'), two = document.createElement('i'), host = document.createElement('span');
  a.href = 'https://simplep2p.com/';
  a.target = '_blank';
  a.rel = 'noopener noreferrer nofollow';   // nofollow: Google asks for it on links spread through widgets
  a.className = at.dataset.look || '';
  a.setAttribute('aria-label', 'Send with Peer 2 Peer (opens in a new tab)');
  two.textContent = '2';
  a.append('Send with Peer', two, 'Peer');
  if ('face' in at.dataset) {
    const face = new Image(46, 47);
    face.alt = '';
    face.onload = () => { a.classList.add('face'); a.append(face); };   // blocked or offline: a plain button
    face.src = 'https://simplep2p.com/button-face.webp';
  }
  const root = host.attachShadow({ mode: 'open' });
  root.adoptedStyleSheets = [css];
  root.append(a);
  at.after(host);
})();
