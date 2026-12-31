// The gallery two people keep: every drawing with the name it was given and what it was meant to be.
import { H, INK, SOFT, W, pic, sans, sheet } from '../party/card.js';
import { paper } from '../party/picture.js';
const CELL = 293, GAP = 20, ROW = CELL + 84;
export const card = async ({ a, b }, papers) => {
  const c = document.createElement('canvas'), n = Math.ceil(papers.length / 3); c.width = 3 * CELL + 2 * GAP; c.height = n * ROW; await document.fonts.load('680 24px "Mona Sans"'); const x = c.getContext('2d'), us = await pic('/courier/finish/celebrate.webp');
  papers.forEach((p, i) => {
    x.save(); x.translate((i % 3) * (CELL + GAP), Math.floor(i / 3) * ROW); paper(x, p.items, CELL); x.strokeStyle = INK; x.lineWidth = 2; x.strokeRect(1, 1, CELL - 2, CELL - 2); x.textBaseline = 'alphabetic';
    x.fillStyle = INK; x.font = sans(23); x.fillText(p.name || 'No name', 0, CELL + 32, CELL); x.fillStyle = SOFT; x.font = sans(19, 500); x.fillText('was: ' + p.word, 0, CELL + 58, CELL); x.restore();
  });
  return sheet({ title: `${b} and ${a}`, sub: 'Started by one, finished by the other', src: c.toDataURL(), wide: c.width, url: 'simplep2p.com/finish' }, (put, floor, y) => { const h = 270; y.drawImage(us, 80, H - 20 - h, us.width * h / us.height, h); put(`${papers.length} drawings,`, W - 80, floor + 96, sans(44), INK, 'right'); put('two artists', W - 80, floor + 148, sans(44), INK, 'right'); });
};
