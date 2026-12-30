// The radio's own beeps, made on the spot.
import { audio } from '../voice/audio.js';
const TONES = { go: [[1200, 0, .07], [1600, .08, .07]], in: [[900, 0, .05]], over: [[1500, 0, .09], [1100, .1, .12]], busy: [[380, 0, .14], [380, .2, .14]] };
export const tone = {
  last: '',   // for the browser tests
  play(k) { const c = audio(), t = c.currentTime + .01; this.last = k; for (const [hz, at, long] of TONES[k]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = hz; g.gain.setValueAtTime(0, t + at); g.gain.linearRampToValueAtTime(.06, t + at + .008); g.gain.setValueAtTime(.06, t + at + long); g.gain.linearRampToValueAtTime(0, t + at + long + .02); o.connect(g).connect(c.destination); o.start(t + at); o.stop(t + at + long + .03); } },
};
