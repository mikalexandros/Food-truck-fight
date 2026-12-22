import { addSounds } from './audio.js';

const r = (a, b) => a + Math.random() * (b - a);
/** Spelgeluiden, opgebouwd uit tonen en gefilterde ruis. */
addSounds({
  pick: (a, o) => { a.tone(o, { f: 420, to: 620, dur: 0.07, type: 'triangle', vol: 0.13 }); a.hiss(o, { f: 1800, dur: 0.05, vol: 0.06 }); },
  put: (a, o) => { a.tone(o, { f: 240, to: 130, dur: 0.1, vol: 0.24 }); a.hiss(o, { f: 900, dur: 0.05, vol: 0.12 }); },
  chop: (a, o) => { a.hiss(o, { f: 2600, dur: 0.045, vol: 0.32, q: 1.4 }); a.tone(o, { f: r(170, 210), to: 95, dur: 0.09, type: 'triangle', vol: 0.34 }); },
  grillOn: (a, o) => { a.hiss(o, { f: 5200, to: 3000, dur: 0.9, vol: 0.34, type: 'highpass' }); a.tone(o, { f: 190, to: 110, dur: 0.1, vol: 0.18 }); },
  flip: (a, o) => { a.hiss(o, { f: 1400, to: 3200, dur: 0.12, vol: 0.14 }); a.hiss(o, { f: 4800, to: 2800, dur: 0.7, vol: 0.32, at: 0.2, type: 'highpass' }); a.tone(o, { f: 1900, to: 1500, dur: 0.06, type: 'square', vol: 0.03 }); },
  build: (a, o) => { a.hiss(o, { f: r(1100, 1700), dur: 0.08, vol: 0.2 }); a.tone(o, { f: 330, to: 440, dur: 0.08, type: 'triangle', vol: 0.12 }); },
  trash: (a, o) => { a.hiss(o, { f: 700, to: 300, dur: 0.22, vol: 0.32 }); a.tone(o, { f: 130, to: 70, dur: 0.2, vol: 0.26 }); },
  coin: (a, o) => { for (const [i, f] of [[0, 3100], [0.05, 4200], [0.09, 3600]]) a.tone(o, { f: f * r(0.95, 1.05), dur: 0.16, vol: 0.055, at: i }); },
  till: (a, o) => { a.hiss(o, { f: 1500, dur: 0.08, vol: 0.26 }); a.tone(o, { f: 2093, dur: 0.55, vol: 0.13, at: 0.07 }); a.tone(o, { f: 2637, dur: 0.6, vol: 0.1, at: 0.09 }); a.tone(o, { f: 160, to: 90, dur: 0.14, vol: 0.22, at: 0.05 }); },
  serve: (a, o) => { a.tone(o, { f: 523, dur: 0.12, type: 'triangle', vol: 0.17 }); a.tone(o, { f: 784, dur: 0.18, type: 'triangle', vol: 0.17, at: 0.09 }); },
  happy: (a, o) => { for (const [i, f] of [523, 659, 784, 1047].entries()) a.tone(o, { f, dur: 0.17, type: 'triangle', vol: 0.15, at: i * 0.075 }); },
  angry: (a, o) => { for (const [at, f] of [[0, 210], [0.17, 165]]) { a.tone(o, { f, to: f * 0.72, dur: 0.17, type: 'sawtooth', vol: 0.13, at }); a.tone(o, { f: f * 2.4, to: f * 1.8, dur: 0.15, type: 'square', vol: 0.03, at }); } },
  nope: (a, o) => { a.tone(o, { f: 230, to: 170, dur: 0.12, type: 'triangle', vol: 0.18 }); },
  cash: (a, o) => { a.hiss(o, { f: 2400, dur: 0.1, vol: 0.13 }); for (const at of [0.08, 0.13]) a.tone(o, { f: r(3000, 4300), dur: 0.14, vol: 0.05, at }); },
  order: (a, o) => { a.tone(o, { f: 1319, dur: 0.35, vol: 0.13 }); a.tone(o, { f: 1760, dur: 0.4, vol: 0.09, at: 0.11 }); },
  fridgeOpen: (a, o) => { a.hiss(o, { f: 500, to: 1500, dur: 0.2, vol: 0.2 }); a.tone(o, { f: 95, to: 120, dur: 0.16, vol: 0.24 }); },
  fridgeClose: (a, o) => { a.tone(o, { f: 120, to: 62, dur: 0.16, vol: 0.4 }); a.hiss(o, { f: 420, dur: 0.1, vol: 0.26 }); },
  hatch: (a, o) => { for (let i = 0; i < 6; i++) a.hiss(o, { f: 900 + i * 130, dur: 0.05, vol: 0.18, at: i * 0.08, q: 2 }); a.tone(o, { f: 105, to: 65, dur: 0.24, vol: 0.34, at: 0.5 }); },
  phase: (a, o) => { for (const [i, f] of [392, 523, 659, 784].entries()) a.tone(o, { f, dur: 0.42, type: 'triangle', vol: 0.15, at: i * 0.12 }); },
  cookOn: (a, o) => { a.tone(o, { f: 300, to: 150, dur: 0.12, vol: 0.2 }); a.hiss(o, { f: 900, to: 2400, dur: 0.5, vol: 0.2, at: 0.05 }); for (let i = 0; i < 4; i++) a.tone(o, { f: r(380, 620), to: r(700, 900), dur: 0.05, vol: 0.05, at: 0.2 + i * 0.09 }); },
  cooked: (a, o) => { a.hiss(o, { f: 1600, to: 600, dur: 0.3, vol: 0.2 }); a.tone(o, { f: 660, dur: 0.12, type: 'triangle', vol: 0.12, at: 0.12 }); a.tone(o, { f: 880, dur: 0.18, type: 'triangle', vol: 0.12, at: 0.22 }); },
  ovenOn: (a, o) => { a.hiss(o, { f: 700, dur: 0.09, vol: 0.2 }); a.tone(o, { f: 140, to: 80, dur: 0.2, vol: 0.34, at: 0.1 }); a.hiss(o, { f: 300, to: 500, dur: 0.6, vol: 0.12, at: 0.2, type: 'lowpass' }); },
  baked: (a, o) => { a.tone(o, { f: 120, to: 150, dur: 0.14, vol: 0.26 }); for (const at of [0.16, 0.3]) a.tone(o, { f: 1568, dur: 0.3, vol: 0.1, at }); },
  mixAdd: (a, o) => { a.tone(o, { f: r(480, 560), to: 300, dur: 0.09, type: 'triangle', vol: 0.16 }); a.hiss(o, { f: 2600, dur: 0.06, vol: 0.1, at: 0.03 }); },
  blend: (a, o) => { a.tone(o, { f: 120, to: 310, dur: 0.5, type: 'sawtooth', vol: 0.07 }); a.tone(o, { f: 310, to: 290, dur: 2.2, type: 'sawtooth', vol: 0.07, at: 0.5 }); a.hiss(o, { f: 1800, to: 2600, dur: 2.6, vol: 0.16, q: 0.6 }); a.tone(o, { f: 290, to: 90, dur: 0.35, type: 'sawtooth', vol: 0.06, at: 2.7 }); },
  shake: (a, o) => { for (let i = 0; i < 14; i++) { a.hiss(o, { f: i % 2 ? 3400 : 2500, dur: 0.07, vol: 0.2, at: i * 0.2, q: 1.6 }); a.tone(o, { f: r(1800, 2600), dur: 0.04, vol: 0.03, at: i * 0.2 + 0.02 }); } },
  pour: (a, o) => { a.hiss(o, { f: 700, to: 1700, dur: 0.75, vol: 0.2, q: 2.2 }); a.tone(o, { f: 420, to: 880, dur: 0.7, vol: 0.05 }); a.tone(o, { f: 1900, dur: 0.1, vol: 0.05, at: 0.78 }); },
});
