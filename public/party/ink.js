// The paper is 800 by 800 for everyone, whatever their screen. What counts as a drawn line on it.
import { okPts } from '../board/items.js';
export const SIZE = 800, INKS = ['#17211c', '#d63b2f', '#d97706', '#23774a', '#2563c9', '#8a3fc4'];
export const okInk = (p) => okPts(p, 2) && !p.some((n) => n < 0 || n > SIZE);
