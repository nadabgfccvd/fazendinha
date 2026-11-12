// All sound is synthesised with WebAudio — no audio files.
// Sound effects, a gentle generative soundtrack and ambience (rain, surf, crickets).

import { G, clamp, mulberry32 } from './utils.js';
import { prefs, setPref } from './prefs.js';
import { islandSDF } from './terrain.js';
import { musicTempo, weatherSignature } from './audio-rules.js';

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
const CHORDS = [[0, 4, 7], [9, 0, 4], [5, 9, 0], [7, 11, 2], [0, 4, 7], [4, 7, 11], [5, 9, 0], [7, 11, 2]]; // C Am F G | C Em F G
const PENTA = [0, 2, 4, 7, 9];

export class AudioSys {
  constructor() {
    this.ctx = null; this.sfxOn = prefs.sfx; this.musicOn = prefs.music;
    this.last = {}; this.bar = 0; this.step = 0; this.nextT = 0; this.motifs = {}; this.melIdx = 7;
  }

  /** Must be called from a user gesture. */
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { this.ctx = new AC(); } catch (e) { return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = 0.9;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5;
    this.master.connect(comp).connect(c.destination);
    this.sfx = c.createGain(); this.sfx.gain.value = this.sfxLevel(); this.sfx.connect(this.master);
    this.music = c.createGain(); this.music.gain.value = this.musicLevel();
    // a little echo for the music
    const delay = c.createDelay(1); delay.delayTime.value = 0.34;
    const fb = c.createGain(); fb.gain.value = 0.28; const wet = c.createGain(); wet.gain.value = 0.3;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
    this.music.connect(lp); lp.connect(this.master); lp.connect(delay); delay.connect(fb).connect(delay); delay.connect(wet).connect(this.master);
    // noise source shared by every noisy effect
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    // ambience beds
    this.rainG = this.bed(1500, 'bandpass', 0.6); this.surfG = this.bed(420, 'lowpass', 0.8);
    // crickets: a high tone chopped by a square LFO (gain swings 0..1), then a level control
    const cr = c.createOscillator(), crG = c.createGain(), lfo = c.createOscillator(), lfoG = c.createGain();
    cr.frequency.value = 4350; lfo.type = 'square'; lfo.frequency.value = 15; lfoG.gain.value = 0.5; crG.gain.value = 0.5;
    this.cricketG = c.createGain(); this.cricketG.gain.value = 0;
    lfo.connect(lfoG).connect(crG.gain); cr.connect(crG).connect(this.cricketG).connect(this.sfx); cr.start(); lfo.start();
    this.nextT = c.currentTime + 0.3;
    this.timer = setInterval(() => this.schedule(), 90);
  }
  bed(freq, type, q) {
    const c = this.ctx, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = this.noiseBuf; src.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0;
    src.connect(f).connect(g).connect(this.sfx); src.start();
    return g;
  }
  sfxLevel() { return this.sfxOn ? prefs.sfxVol : 0; }
  musicLevel() { return this.musicOn ? 0.5 * prefs.musicVol : 0; }
  apply() {
    if (!this.ctx) return;
    this.sfx.gain.setTargetAtTime(this.sfxLevel(), this.ctx.currentTime, 0.05); this.music.gain.setTargetAtTime(this.musicLevel(), this.ctx.currentTime, 0.2);
  }
  setSfx(on) { this.sfxOn = on; setPref('sfx', on); this.apply(); }
  setMusic(on) { this.musicOn = on; setPref('music', on); this.apply(); }
  /** kind: 'sfx' | 'music', v: 0…1 */
  setVolume(kind, v) { setPref(kind + 'Vol', clamp(v)); this.apply(); }

  // ── primitives ─────────────────────────────────────────────────────────────
  tone(f, dur, o = {}) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + (o.delay || 0), osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    const v = o.vol ?? 0.2, a = o.attack ?? 0.005;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = osc;
    if (o.lp) { const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = o.lp; node.connect(fl); node = fl; }
    if (o.trem) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.trem; lg.gain.value = v * 0.6; l.connect(lg).connect(g.gain); l.start(t); l.stop(t + dur + 0.05); }
    node.connect(g).connect(o.dest || this.sfx);
    osc.start(t); osc.stop(t + dur + 0.05);
  }
  noise(dur, o = {}) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + (o.delay || 0), src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = this.noiseBuf; src.loop = true; f.type = o.type || 'lowpass'; f.frequency.setValueAtTime(o.f || 800, t); f.Q.value = o.q ?? 0.8;
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    const v = o.vol ?? 0.2;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + (o.attack ?? 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.sfx);
    src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }

  // ── sound effects ──────────────────────────────────────────────────────────
  play(name, minGap = 0.03) {
    const c = this.ctx; if (!c || !this.sfxOn) return;
    if (c.currentTime - (this.last[name] ?? -9) < minGap) return;
    this.last[name] = c.currentTime;
    const r = 0.94 + Math.random() * 0.12, T = (f, d, o) => this.tone(f * r, d, o), N = (d, o) => this.noise(d, o);
    switch (name) {
      case 'click': T(760, 0.05, { type: 'triangle', to: 560, vol: 0.12 }); break;
      case 'tab': T(520, 0.05, { type: 'triangle', to: 700, vol: 0.1 }); break;
      case 'till': N(0.13, { f: 520, vol: 0.4 }); T(120, 0.13, { to: 62, vol: 0.32 }); break;
      case 'dig': N(0.16, { f: 700, vol: 0.34 }); T(150, 0.12, { to: 70, vol: 0.26 }); break;
      case 'plant': T(500, 0.09, { to: 820, vol: 0.2 }); N(0.05, { f: 1800, type: 'highpass', vol: 0.05 }); break;
      case 'water': N(0.42, { f: 2300, type: 'bandpass', q: 1.2, vol: 0.2, attack: 0.08, to: 1500 }); break;
      case 'refill': N(0.8, { f: 700, type: 'bandpass', q: 1.5, vol: 0.26, attack: 0.1, to: 2200 }); T(260, 0.7, { to: 620, vol: 0.06 }); break;
      case 'harvest': T(620, 0.07, { type: 'triangle', to: 940, vol: 0.22 }); T(940, 0.1, { type: 'triangle', to: 1320, vol: 0.16, delay: 0.06 }); break;
      case 'coin': T(1320, 0.07, { type: 'triangle', vol: 0.16 }); T(1760, 0.22, { type: 'triangle', vol: 0.16, delay: 0.07 }); break;
      case 'buy': T(660, 0.07, { type: 'triangle', vol: 0.16 }); T(880, 0.16, { type: 'triangle', vol: 0.16, delay: 0.07 }); break;
      case 'error': T(190, 0.16, { type: 'square', to: 140, vol: 0.07, lp: 900 }); break;
      case 'ripe': T(1568, 0.25, { vol: 0.06 }); T(2093, 0.3, { vol: 0.05, delay: 0.08 }); break;
      case 'pop': T(300, 0.1, { to: 900, vol: 0.2 }); N(0.12, { f: 1200, type: 'highpass', vol: 0.1 }); break;
      case 'cluck': T(880, 0.06, { type: 'square', to: 520, vol: 0.07, lp: 2400 }); T(980, 0.07, { type: 'square', to: 600, vol: 0.07, lp: 2400, delay: 0.1 }); break;
      case 'moo': T(165, 0.8, { type: 'sawtooth', to: 112, vol: 0.14, lp: 620, attack: 0.12 }); break;
      case 'baa': T(430, 0.5, { type: 'sawtooth', to: 380, vol: 0.09, lp: 1500, trem: 11, attack: 0.04 }); break;
      case 'bark': T(330, 0.09, { type: 'square', to: 190, vol: 0.1, lp: 1500 }); N(0.07, { f: 1100, type: 'bandpass', vol: 0.12 }); break;
      case 'pet': T(700, 0.1, { to: 1050, vol: 0.1 }); T(1050, 0.14, { to: 1400, vol: 0.08, delay: 0.09 }); break;
      case 'shear': N(0.06, { f: 4200, type: 'highpass', vol: 0.12 }); N(0.06, { f: 4200, type: 'highpass', vol: 0.12, delay: 0.13 }); break;
      case 'rustle': for (let i = 0; i < 4; i++) N(0.09, { f: 3200, type: 'bandpass', vol: 0.12, delay: i * 0.09 }); break;
      case 'splash': N(0.3, { f: 1000, type: 'bandpass', vol: 0.22, to: 400 }); break;
      case 'step': N(0.045, { f: 380, vol: 0.05 }); break;
      case 'whoosh': N(0.3, { f: 500, type: 'bandpass', vol: 0.12, to: 2400, attack: 0.1 }); break;
      case 'level': [72, 76, 79, 84].forEach((n, i) => this.tone(midi(n), 0.3, { type: 'triangle', vol: 0.17, delay: i * 0.09 })); [72, 76, 79, 84].forEach((n) => this.tone(midi(n), 0.9, { type: 'triangle', vol: 0.09, delay: 0.42 })); break;
      case 'quest': [79, 84, 88].forEach((n, i) => this.tone(midi(n), 0.26, { type: 'triangle', vol: 0.15, delay: i * 0.08 })); break;
      case 'order': [76, 79, 84, 88, 91].forEach((n, i) => this.tone(midi(n), 0.24, { type: 'triangle', vol: 0.14, delay: i * 0.07 })); break;
      case 'sleep': [76, 72, 69, 65, 60].forEach((n, i) => this.tone(midi(n), 0.7, { vol: 0.13, delay: i * 0.28 })); break;
      case 'morning': [60, 64, 67, 72, 76].forEach((n, i) => this.tone(midi(n), 0.5, { type: 'triangle', vol: 0.12, delay: i * 0.13 })); break;
      case 'thunder': N(2.6, { f: 240, vol: 0.5, attack: 0.02, to: 60 }); N(0.5, { f: 1400, type: 'bandpass', vol: 0.16, to: 300 }); T(58, 1.8, { to: 34, vol: 0.28, attack: 0.03 }); break;
      case 'firework': N(0.5, { f: 2600, type: 'bandpass', vol: 0.22, to: 500 }); T(900, 0.4, { to: 200, vol: 0.1 }); break;
      case 'win': [60, 64, 67, 72, 67, 72, 76, 79, 84].forEach((n, i) => this.tone(midi(n), 0.4, { type: 'triangle', vol: 0.16, delay: i * 0.12 })); [72, 76, 79, 84].forEach((n) => this.tone(midi(n), 1.6, { type: 'triangle', vol: 0.1, delay: 1.1 })); break;
      default: break;
    }
  }

  /** Play the three-note signature of a forecast ('clear' | 'rain' | 'storm' | 'snow'). */
  forecast(weather) {
    if (!this.ctx || !this.sfxOn) return;
    let at = 0;
    for (const n of weatherSignature(weather)) { this.tone(n.f, n.dur, { type: 'triangle', vol: 0.12, delay: at }); at += n.dur + n.gap; }
  }

  // ── music ──────────────────────────────────────────────────────────────────
  pluck(n, t, vol = 0.12, dur = 0.7) {
    const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), g2 = c.createGain();
    o.type = 'triangle'; o.frequency.value = midi(n); o2.type = 'sine'; o2.frequency.value = midi(n + 12); g2.gain.value = 0.25;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); o2.connect(g2).connect(g); g.connect(this.music);
    o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }
  pad(n, t, dur, vol = 0.035) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.value = midi(n);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.3); g.gain.linearRampToValueAtTime(vol * 0.7, t + dur * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.4);
    o.connect(g).connect(this.music); o.start(t); o.stop(t + dur + 0.5);
  }
  motif(bar) {
    const key = bar % 8;
    if (!this.motifs[key]) {
      const r = mulberry32(1000 + key * 37 + ((this.bar / 32) | 0) * 977), notes = [];
      let idx = this.melIdx;
      for (let s = 0; s < 8; s++) {
        const strong = s % 2 === 0, p = s === 0 ? 0.92 : strong ? 0.7 : 0.34;
        if (r() < p) {
          idx = clamp(idx + Math.round((r() - 0.5) * 4.4), 3, 12);
          let n = 60 + PENTA[idx % 5] + 12 * Math.floor(idx / 5);
          if (strong) {   // land on the nearest chord tone on strong beats
            const ch = CHORDS[key], pc = ((n % 12) + 12) % 12;
            if (!ch.includes(pc)) { let best = n, bd = 99; for (const c of ch) for (const o of [-12, 0, 12]) { const cand = n - pc + c + o, d = Math.abs(cand - n); if (d < bd) { bd = d; best = cand; } } n = best; }
          }
          notes.push(n);
        } else notes.push(0);
      }
      this.melIdx = idx; this.motifs[key] = notes;
    }
    return this.motifs[key];
  }
  schedule() {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    this.ambience();
    if (!this.musicOn) { this.nextT = Math.max(this.nextT, c.currentTime + 0.2); return; }
    const night = G.sky ? G.sky.night : 0;
    const fest = !!(G.state && G.game && G.game.festival());
    const beat = 60 / musicTempo(G.season, night, fest), stepDur = beat / 2;
    if (this.nextT < c.currentTime) this.nextT = c.currentTime + 0.05;
    while (this.nextT < c.currentTime + 0.35) {
      const t = this.nextT, bar = this.bar, s = this.step, ch = CHORDS[bar % 8];
      if (s === 0) {
        if (bar % 32 === 0) this.motifs = {};
        this.pad(48 + ch[0], t, beat * 4, 0.05); this.pad(60 + ch[1], t, beat * 4, 0.03); this.pad(60 + ch[2], t, beat * 4, 0.03);
        this.pluck(36 + ch[0], t, 0.13, 1.1);
      }
      if (s === 4) this.pluck(36 + ch[2] + (ch[2] < ch[0] ? 12 : 0), t, 0.08, 0.8);
      // soft arpeggio on the off-beats, melody on top (sparser at night)
      if (s % 2 === 1 && night < 0.5) this.pluck(60 + ch[(s >> 1) % 3], t, 0.035, 0.4);
      const n = this.motif(bar)[s];
      if (n && (night < 0.5 || s % 2 === 0)) this.pluck(n, t, 0.1, 0.75);
      this.step++; if (this.step >= 8) { this.step = 0; this.bar++; }
      this.nextT += stepDur;
    }
  }
  ambience() {
    const c = this.ctx, t = c.currentTime;
    const rain = G.rainF || 0;
    this.rainG.gain.setTargetAtTime(rain * 0.11 + (G.snowF || 0) * 0.012, t, 0.3);
    let surf = 0.012;
    if (G.player && G.mode !== 'title') surf = 0.006 + clamp((islandSDF(G.player.pos.x, G.player.pos.z) + 14) / 14) * 0.07;
    this.surfG.gain.setTargetAtTime(surf * (0.65 + 0.35 * Math.sin(t * 0.75)), t, 0.4);
    // birdsong on dry spring and summer days: a few quick rising notes now and then
    if (G.sky && G.sky.day > 0.7 && rain < 0.2 && !(G.snowF > 0.2) && (G.season === 'spring' || G.season === 'summer') && G.mode !== 'title' && t > (this.nextBird || 0)) {
      this.nextBird = t + 2 + Math.random() * 6;
      const f = 2300 + Math.random() * 1500, n = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) this.tone(f * (1 + i * 0.06), 0.08, { to: f * (1.22 + Math.random() * 0.2), vol: 0.022, delay: i * 0.12, attack: 0.01 });
    }
    const night = G.sky ? G.sky.night * (1 - rain) : 0;
    this.cricketG.gain.setTargetAtTime(night * 0.006 * (Math.sin(t * 2.1) > -0.2 ? 1 : 0), t, 0.05);
  }
}
