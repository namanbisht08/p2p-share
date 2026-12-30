// The picture two people keep: who, from where, how far, and how often they thought the same. Drawn here, sent nowhere.
const W = 1080, H = 1350, pic = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
export const words = (d) => ({ far: d.km ? `${d.km.toLocaleString('en-IN')} km` : 'The same city', met: d.near ? `Met near ${d.near}` : 'Met halfway', score: `${d.same} of ${d.at} answers the same` });
export async function card(d) {
  const [couple] = await Promise.all([pic('/courier/meet/chai.webp'), document.fonts.load('680 80px "Mona Sans"'), document.fonts.load('500 30px "Overpass Mono"')]);
  // in the drawing Avni sits on the left
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), t = words(d), l = d.b, r = d.a, sans = (n, w = 680) => `${w} ${n}px "Mona Sans", sans-serif`;
  const put = (text, at, y, font, color, align = 'left', max = W - 160) => { x.font = font; x.fillStyle = color; x.textAlign = align; x.fillText(text, at, y, max); };
  x.fillStyle = '#f7f3e8'; x.fillRect(0, 0, W, H); x.fillStyle = '#23774a'; x.fillRect(0, 0, W, 16);
  put(`${l.name} and ${r.name}`, 80, 132, sans(58), '#1d2f27'); put(t.met, 80, 196, sans(38, 500), '#23774a');
  const w = 760, h = w * couple.height / couple.width, floor = 1050; x.drawImage(couple, (W - w) / 2, floor - h, w, h); x.fillStyle = '#1d2f27'; x.fillRect(80, floor - 6, W - 160, 4);
  put(l.city, 80, floor + 58, sans(38, 600), '#1d2f27', 'left', 440); put(r.city, W - 80, floor + 58, sans(38, 600), '#1d2f27', 'right', 440);
  put(t.far, 80, floor + 156, sans(80), '#1d2f27'); put(t.score, 80, floor + 212, sans(34, 500), '#4a5a52'); put('simplep2p.com/meet', W - 80, H - 40, '500 28px "Overpass Mono", monospace', '#4a5a52', 'right');
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/png'));
}
