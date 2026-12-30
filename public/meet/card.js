// The picture two people keep after Meet me halfway: who, from where, how far, and how often they thought the same.
import { INK, SOFT, W, sans, sheet } from '../party/card.js';
export const words = (d) => ({ far: d.km ? `${d.km.toLocaleString('en-IN')} km` : 'The same city', met: d.near ? `Met near ${d.near}` : 'Met halfway', score: `${d.same} of ${d.at} answers the same` });
export function card(d) {
  const t = words(d), l = d.b, r = d.a;   // in the drawing Avni sits on the left
  return sheet({ title: `${l.name} and ${r.name}`, sub: t.met, src: '/courier/meet/chai.webp', wide: 760, url: 'simplep2p.com/meet' }, (put, y) => {
    put(l.city, 80, y + 58, sans(38, 600), INK, 'left', 440); put(r.city, W - 80, y + 58, sans(38, 600), INK, 'right', 440); put(t.far, 80, y + 156, sans(80), INK); put(t.score, 80, y + 212, sans(34, 500), SOFT);
  });
}
