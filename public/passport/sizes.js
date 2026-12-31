// Photo sizes in millimetres, with the pixels an online form asks for and how much of the height the head takes. How many fit on a sheet of paper.
// head: [least, most] part of the height, chin to top of the head
export const SIZES = {
  india: { name: 'Indian passport', w: 35, h: 45, px: [630, 810], kb: 250, head: [.78, .85], say: 'Plain white background. The face fills 80 to 85% of the photo.' },
  oci: { name: 'Indian visa or OCI card', w: 51, h: 51, px: [600, 600], kb: 200, head: [.5, .68], say: 'Plain light background, face straight on, eyes open.' },
  us: { name: 'US passport or visa', w: 51, h: 51, px: [600, 600], kb: 240, head: [.5, .68], say: 'White or off-white background. The head is 25 to 35 mm from chin to top. No glasses.' },
  uk: { name: 'UK passport', w: 35, h: 45, px: [827, 1063], kb: 0, head: [.645, .755], say: 'Plain cream or light grey background. The head is 29 to 34 mm.' },
  eu: { name: 'Schengen visa', w: 35, h: 45, px: [827, 1063], kb: 0, head: [.71, .8], say: 'Plain light background. The head is 32 to 36 mm.' },
  pan: { name: 'PAN card form', w: 25, h: 35, px: [591, 827], kb: 0, head: [.65, .78], say: 'Plain white background.' },
  stamp: { name: 'Stamp size', w: 20, h: 25, px: [472, 591], kb: 0, head: [.65, .78], say: 'For school and exam forms. Look up the size your form asks for.' },
  own: { name: 'Another size', w: 35, h: 45, px: null, kb: 0, head: [.65, .78], say: 'Type the size your form asks for.' },
};
export const PAPER = { photo: { name: '4 × 6 inch print', w: 101.6, h: 152.4 }, a4: { name: 'A4 page', w: 210, h: 297 } };
const EDGE = 3, GAP = 1;
// the way round that fits more. at: the top left corner of each photo, in mm
export function sheet(w, h, paper) {
  const fit = (W, H) => { const c = Math.max(0, Math.floor((W - 2 * EDGE + GAP) / (w + GAP))), r = Math.max(0, Math.floor((H - 2 * EDGE + GAP) / (h + GAP))), x = (W - c * w - (c - 1) * GAP) / 2, y = (H - r * h - (r - 1) * GAP) / 2; return { W, H, at: Array.from({ length: c * r }, (_, i) => [x + (i % c) * (w + GAP), y + Math.floor(i / c) * (h + GAP)]) }; };
  const a = fit(paper.w, paper.h), b = fit(paper.h, paper.w); return b.at.length > a.at.length ? b : a;
}
// Where the picture sits in the frame. v: { x, y: the picture's pixel in the middle, zoom: 1 just fills it, turn: degrees }. The frame is never left with an empty corner
export function placed(v, iw, ih, tall) {
  const a = v.turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), wide = Math.abs(c) + tall * Math.abs(s), high = Math.abs(s) + tall * Math.abs(c), k = Math.max(wide / iw, high / ih) * v.zoom, hx = wide / 2 / k, hy = high / 2 / k, keep = (n, half, all) => Math.min(Math.max(n, half), Math.max(half, all - half));
  return { x: keep(v.x, hx, iw), y: keep(v.y, hy, ih), k, a };   // k: frame widths per picture pixel
}
// a printer reads the size of a JPEG from its dots per inch, which a canvas leaves out
export async function dots(blob, n = 300) { const b = new Uint8Array(await blob.arrayBuffer()); if (b[2] === 0xff && b[3] === 0xe0 && b[6] === 0x4a) b.set([1, n >> 8, n & 255, n >> 8, n & 255], 13); return new Blob([b], { type: blob.type }); }
