// Cartoon Naman walking backwards, for a rope or a road. CSS moves the legs (page.css).
import { el } from '../shared/ui.js';
export const walker = () => el('span', { className: 'walker', 'aria-hidden': 'true' }, el('i'), el('i'));
