// The row of faces: a live picture for each camera, and cartoon Naman for anyone without one. Tiles stay put while the
// page around them changes, or every picture would blink.
import { el, icon } from '../shared/ui.js';
import { src } from './buddy.js';
const FEW = 4, OFF = '<path d="M3 7h11v10H3zM14 11l6-3v8l-6-3M3 3l18 18"/>';
export function faces(at, { video, cut, pose }) {
  const tiles = new Map();
  return (players, me, host) => {
    const any = players.some((p) => p.cam), show = any ? players.filter((p) => p.cam || players.length <= FEW) : []; at.hidden = !show.length;
    for (const [id, t] of tiles) if (!show.some((p) => p.id === id)) { t.box.remove(); tiles.delete(id); }
    for (const p of show) {
      let t = tiles.get(p.id); if (!t) { t = { v: el('video', { autoplay: true, playsInline: true, muted: true }), img: el('img', { alt: '', width: 120, height: 90 }), name: el('span'), off: el('button', { type: 'button', onclick: () => cut(p.id) }) }; t.off.innerHTML = icon(OFF); t.box = el('div', { className: 'tile' }, t.v, t.img, t.name, t.off); t.box.dataset.id = p.id; tiles.set(p.id, t); at.append(t.box); }
      const mine = p.id === me, l = video.in.get(p.id), stream = !p.cam ? null : mine ? video.stream : l?.state === 'on' ? l.stream : null; if (t.v.srcObject !== (stream || null)) { t.v.srcObject = stream || null; if (stream) t.v.play().catch(() => {}); }
      t.v.hidden = !stream; t.img.hidden = !!stream; const s = src(pose(p)); if (t.img.getAttribute('src') !== s) t.img.src = s; t.v.classList.toggle('me', mine); t.box.classList.toggle('now', !!p.now);
      t.name.textContent = (mine ? 'You' : p.name) + (p.cam && !stream ? (l?.state === 'no' ? ': no direct line' : ': connecting') : ''); t.off.hidden = !(host && !mine && p.cam); t.off.title = 'Turn off ' + p.name + '’s camera'; t.off.setAttribute('aria-label', t.off.title);
    }
  };
}
