// The picture two people keep at the end of a game: a cream card with a heading, a drawing and room for a few lines. Drawn here, sent nowhere.
export const W = 1080, H = 1350, INK = '#1d2f27', GREEN = '#23774a', SOFT = '#4a5a52', sans = (n, w = 680) => `${w} ${n}px "Mona Sans", sans-serif`;
export const pic = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
// more(put, floor, x) writes under the line the drawing stands on
export async function sheet({ title, sub, src, wide, url }, more) {
  const [art] = await Promise.all([pic(src), document.fonts.load('680 80px "Mona Sans"'), document.fonts.load('500 30px "Overpass Mono"')]);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), h = wide * art.height / art.width, floor = 1050;
  const put = (text, at, y, font, color, align = 'left', max = W - 160) => { x.font = font; x.fillStyle = color; x.textAlign = align; x.fillText(text, at, y, max); };
  x.fillStyle = '#f7f3e8'; x.fillRect(0, 0, W, H); x.fillStyle = GREEN; x.fillRect(0, 0, W, 16); put(title, 80, 132, sans(58), INK); put(sub, 80, 196, sans(38, 500), GREEN);
  x.drawImage(art, (W - wide) / 2, floor - h, wide, h); x.fillStyle = INK; x.fillRect(80, floor - 6, W - 160, 4); more(put, floor, x); put(url, W - 80, H - 40, '500 28px "Overpass Mono", monospace', SOFT, 'right');
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/png'));
}
