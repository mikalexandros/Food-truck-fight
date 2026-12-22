/**
 * Alle geluiden worden live gesynthetiseerd met WebAudio: geen bestanden, geen licenties.
 * `play(naam, positie)` speelt een los effect, `loop(naam)` een doorlopend geluid met regelbaar volume.
 */
export class AudioEngine {
  constructor() { this.ctx = null; this.volume = Number(localStorage.getItem('ttt.volume') ?? 0.8); this.musicOn = localStorage.getItem('ttt.music') !== 'uit'; this.listener = { x: 0, z: 0, yaw: 0 }; this.loops = new Map(); }

  /** Moet na een klik van de speler gebeuren (browserregel). */
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    const ctx = (this.ctx = new C());
    this.master = ctx.createGain(); this.master.gain.value = this.volume;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
    this.master.connect(comp).connect(ctx.destination);
    this.sfx = ctx.createGain(); this.sfx.gain.value = 0.9; this.sfx.connect(this.master);
    const len = ctx.sampleRate * 3;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.#crowd(); this.music = new Mariachi(this);
  }

  setVolume(v) { this.volume = v; localStorage.setItem('ttt.volume', v); if (this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }

  /** Alleen de muziek aan of uit; effecten en geroezemoes blijven. */
  setMusic(on) { this.musicOn = on; localStorage.setItem('ttt.music', on ? 'aan' : 'uit'); this.music?.setOn(on); }

  noise(filterType, freq, q = 1) {
    const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; s.loopStart = Math.random();
    const f = this.ctx.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = q;
    s.connect(f); s.start(this.ctx.currentTime, Math.random() * 2);
    return { s, f };
  }

  /** Geroezemoes: ruis door stemachtige filters die langzaam zwellen. */
  #crowd() {
    const ctx = this.ctx, bus = ctx.createGain(); bus.gain.value = 0.17; bus.connect(this.master);
    for (const [f, q, rate] of [[320, 2.4, 0.13], [540, 3, 0.21], [820, 3.4, 0.31], [1250, 4, 0.17]]) {
      const n = this.noise('bandpass', f, q), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      g.gain.value = 0.5; lfo.frequency.value = rate; lg.gain.value = 0.28;
      lfo.connect(lg).connect(g.gain); lfo.start(); n.f.connect(g).connect(bus);
      const lfo2 = ctx.createOscillator(), lg2 = ctx.createGain(); lfo2.frequency.value = 3.1 + rate * 9; lg2.gain.value = 0.2; lfo2.connect(lg2).connect(g.gain); lfo2.start();
    }
    this.crowdBus = bus;
  }

  #out(pos, range = 16) {
    if (!pos) return this.sfx;
    const dx = pos.x - this.listener.x, dz = pos.z - this.listener.z, d = Math.hypot(dx, dz);
    const g = this.ctx.createGain(), p = this.ctx.createStereoPanner();
    g.gain.value = 1 / (1 + (d / (range * 0.25)) ** 1.6);
    p.pan.value = Math.max(-0.8, Math.min(0.8, (dx * Math.cos(this.listener.yaw) - dz * Math.sin(this.listener.yaw)) / (d + 1)));
    g.connect(p).connect(this.sfx);
    return g;
  }

  tone(out, { f, to = f, dur = 0.15, type = 'sine', vol = 0.2, at = 0, attack = 0.004 }) {
    const t = this.ctx.currentTime + at, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
  hiss(out, { f = 3000, q = 0.8, dur = 0.12, vol = 0.2, at = 0, type = 'bandpass', to = f }) {
    const t = this.ctx.currentTime + at, n = this.noise(type, f, q), g = this.ctx.createGain();
    n.f.frequency.setValueAtTime(f, t); n.f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, this.ctx.currentTime); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.f.connect(g).connect(out); n.s.stop(t + dur + 0.05);
  }

  play(name, pos) {
    if (!this.ctx || this.ctx.state !== 'running' || !SOUNDS[name]) return;
    SOUNDS[name](this, this.#out(pos));
  }

  /** Doorlopend geluid; roep elke frame aan met het gewenste volume (0 = stil). */
  loop(name, level, pos) {
    if (!this.ctx) return;
    let l = this.loops.get(name);
    if (!l) {
      if (level <= 0) return;
      const g = this.ctx.createGain(); g.gain.value = 0; g.connect(this.sfx); LOOPS[name.split(':')[0]](this, g);
      this.loops.set(name, (l = { g }));
    }
    const d = pos ? Math.hypot(pos.x - this.listener.x, pos.z - this.listener.z) : 0;
    l.g.gain.setTargetAtTime(level / (1 + (d / 3) ** 1.7), this.ctx.currentTime, 0.12);
  }
}

const LOOPS = {
  sizzle(a, out) {
    const n = a.noise('highpass', 3800, 0.6), g = a.ctx.createGain(), l = a.ctx.createOscillator(), lg = a.ctx.createGain();
    g.gain.value = 0.16; l.type = 'sawtooth'; l.frequency.value = 17; lg.gain.value = 0.05; l.connect(lg).connect(g.gain); l.start();
    n.f.connect(g).connect(out);
  },
  rain(a, out) { const n = a.noise('lowpass', 2600, 0.4), g = a.ctx.createGain(); g.gain.value = 0.22; n.f.connect(g).connect(out); },
};

const SOUNDS = {
  step: (a, o) => a.hiss(o, { f: 380 + Math.random() * 160, dur: 0.09, vol: 0.13, q: 0.9 }),
  stepMetal: (a, o) => { a.hiss(o, { f: 700, dur: 0.07, vol: 0.12 }); a.tone(o, { f: 150, to: 110, dur: 0.1, vol: 0.07 }); },
  click: (a, o) => a.tone(o, { f: 620, to: 880, dur: 0.07, type: 'triangle', vol: 0.12 }),
};

const MUSIC_VOLUME = 0.34;

/** Eindeloos mariachi-achtig thema: gitaar, bas en trompet, gepland per maat. */
class Mariachi {
  constructor(a) {
    this.a = a; this.bus = a.ctx.createGain(); this.bus.gain.value = a.musicOn ? MUSIC_VOLUME : 0;
    const lp = a.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3400; this.bus.connect(lp).connect(a.master);
    this.lp = lp; this.next = a.ctx.currentTime + 0.4; this.bar = 0;
    this.plucks = new Map();
    this.timer = setInterval(() => this.schedule(), 400);
  }
  setOn(on) { this.bus.gain.setTargetAtTime(on ? MUSIC_VOLUME : 0, this.a.ctx.currentTime, 0.05); }
  /** Karplus-Strong snaar, één keer berekend per toon. */
  pluck(m) {
    if (this.plucks.has(m)) return this.plucks.get(m);
    const sr = this.a.ctx.sampleRate, f = 440 * 2 ** ((m - 69) / 12), N = Math.round(sr / f), len = sr * 0.9;
    const buf = this.a.ctx.createBuffer(1, len, sr), d = buf.getChannelData(0), ring = Float32Array.from({ length: N }, () => Math.random() * 2 - 1);
    for (let i = 0; i < len; i++) { const j = i % N; d[i] = ring[j] * 0.5; ring[j] = 0.4975 * (ring[j] + ring[(j + 1) % N]); }
    this.plucks.set(m, buf); return buf;
  }
  string(m, t, v) { const s = this.a.ctx.createBufferSource(), g = this.a.ctx.createGain(); s.buffer = this.pluck(m); g.gain.value = v; s.connect(g).connect(this.bus); s.start(t); }
  trumpet(m, t, dur, v) {
    const c = this.a.ctx, f = 440 * 2 ** ((m - 69) / 12), o = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter(), vib = c.createOscillator(), vg = c.createGain();
    o.type = 'sawtooth'; o.frequency.value = f; vib.frequency.value = 5.6; vg.gain.value = f * 0.008; vib.connect(vg).connect(o.frequency);
    l.type = 'lowpass'; l.frequency.setValueAtTime(f * 1.5, t); l.frequency.linearRampToValueAtTime(f * 4, t + 0.05); l.frequency.linearRampToValueAtTime(f * 2, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.03); g.gain.setValueAtTime(v * 0.8, t + dur * 0.75); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(l).connect(g).connect(this.bus); o.start(t); vib.start(t); o.stop(t + dur + 0.02); vib.stop(t + dur + 0.02);
  }
  schedule() {
    const c = this.a.ctx; if (c.state !== 'running') return;
    if (this.next < c.currentTime) this.next = c.currentTime + 0.1;
    const beat = 60 / 152;
    while (this.next < c.currentTime + 1.2) {
      const i = this.bar % 16, root = [0, 0, 7, 7, 7, 7, 0, 0, 5, 5, 0, 0, 7, 7, 0, 0][i], t = this.next, base = 48 + (root > 6 ? root - 12 : root);
      const third = root === 7 ? [0, 4, 7, 10] : [0, 4, 7, 12];
      this.string(base - 12, t, 0.95);
      for (const b of [1, 2]) third.forEach((n, k) => this.string(base + 12 + n, t + b * beat + k * 0.009, 0.3));
      const M = MELODY[i];
      if (Math.floor(this.bar / 16) % 2 === 0) for (const [b, n, d] of M) { this.trumpet(72 + n, t + b * beat, d * beat * 0.92, 0.075); this.trumpet(72 + n - (n % 12 === 7 || n % 12 === 2 ? 3 : 4), t + b * beat, d * beat * 0.92, 0.045); }
      this.next += beat * 3; this.bar++;
    }
  }
}
// [tel, halve toon boven C5, duur] – eigen melodie in 3/4.
const MELODY = [
  [[0, 4, 1], [1, 7, 1], [2, 4, 1]], [[0, 9, 2], [2, 7, 1]], [[0, 5, 1], [1, 7, 1], [2, 5, 1]], [[0, 2, 3]],
  [[0, 2, 1], [1, 5, 1], [2, 7, 1]], [[0, 11, 2], [2, 9, 1]], [[0, 7, 3]], [[1, 4, 1], [2, 7, 1]],
  [[0, 12, 1.5], [1.5, 9, 1.5]], [[0, 5, 1], [1, 9, 1], [2, 12, 1]], [[0, 7, 2], [2, 4, 1]], [[0, 7, 3]],
  [[0, 5, 1], [1, 2, 1], [2, 5, 1]], [[0, 11, 1.5], [1.5, 7, 1.5]], [[0, 12, 3]], [],
];
export function addSounds(map) { Object.assign(SOUNDS, map); }
