// Generative desert soundscape (Web Audio, no files needed) + your own music playlist.
import { db, store } from './db.js?v=2';

export const LAYERS = [
  { id: 'wind', name: 'Desert wind', hint: 'Shifting wind over open sand' },
  { id: 'sand', name: 'Sand hiss', hint: 'Grains sliding down a dune face' },
  { id: 'drone', name: 'Deep desert', hint: 'A low, slow drone' },
  { id: 'sietch', name: 'Sietch', hint: 'Cave hum and dripping water' },
  { id: 'thumper', name: 'Thumper', hint: 'A distant thumper… and sometimes wormsign' },
];

class Soundscape {
  constructor() { this.ctx = null; this.on = false; this.layers = {}; this.timers = []; }

  _noise(kind = 'brown', seconds = 6) {
    const ctx = this.ctx, len = ctx.sampleRate * seconds;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let last = 0, b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
        else { b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0527; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.11; }
      }
    }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; return src;
  }

  _build() {
    const ctx = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = ctx.createGain(); this.master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(ctx.destination);
    const mk = id => { const g = ctx.createGain(); g.gain.value = 0; g.connect(this.master); this.layers[id] = g; return g; };

    // Wind: pink noise through a wandering band-pass filter.
    { const out = mk('wind'); const n = this._noise('pink'); const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 500; bp.Q.value = 0.8;
      const sw = ctx.createGain(); sw.gain.value = 0.6; n.connect(bp).connect(sw).connect(out); n.start();
      this.windBp = bp; this.windSwell = sw; }
    // Sand: high hiss that comes and goes.
    { const out = mk('sand'); const n = this._noise('pink'); const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3500;
      const sw = ctx.createGain(); sw.gain.value = 0.15; n.connect(hp).connect(sw).connect(out); n.start(); this.sandSwell = sw; }
    // Drone: detuned low oscillators, slowly breathing.
    { const out = mk('drone'); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320; const g = ctx.createGain(); g.gain.value = 0.09;
      for (const [f, type] of [[55, 'sine'], [55.4, 'sine'], [82.4, 'triangle'], [110.2, 'sine'], [41.2, 'sine']]) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(lp); o.start(); }
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.04; const lg = ctx.createGain(); lg.gain.value = 0.05; lfo.connect(lg).connect(g.gain); lfo.start();
      lp.connect(g).connect(out); }
    // Sietch: cave rumble + water drips with echo.
    { const out = mk('sietch'); const n = this._noise('brown'); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 140; const g = ctx.createGain(); g.gain.value = 0.5;
      n.connect(lp).connect(g).connect(out); n.start();
      const delay = ctx.createDelay(2); delay.delayTime.value = 0.37; const fb = ctx.createGain(); fb.gain.value = 0.38; const wet = ctx.createGain(); wet.gain.value = 0.5;
      delay.connect(fb).connect(delay); delay.connect(wet).connect(out);
      this.dripBus = ctx.createGain(); this.dripBus.connect(out); this.dripBus.connect(delay); }
    // Thumper bus.
    { const out = mk('thumper'); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; lp.connect(out); this.thumpBus = lp; }
  }

  _drip() {
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sine'; const f = 900 + Math.random() * 900;
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.45, t + 0.12);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.25, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g).connect(this.dripBus); o.start(t); o.stop(t + 0.25);
  }

  _thump(t) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(32, t + 0.3);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.9, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    o.connect(g).connect(this.thumpBus); o.start(t); o.stop(t + 0.5);
  }

  _wormsign() {
    const ctx = this.ctx, t = ctx.currentTime;
    const n = this._noise('brown', 10); n.loop = false;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(60, t); lp.frequency.linearRampToValueAtTime(180, t + 6); lp.frequency.linearRampToValueAtTime(50, t + 10);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.6, t + 5); g.gain.linearRampToValueAtTime(0, t + 10);
    n.connect(lp).connect(g).connect(this.layers.thumper); n.start(t);
  }

  _schedule() {
    const rnd = (a, b) => a + Math.random() * (b - a);
    // Wind and sand wander.
    this.timers.push(setInterval(() => {
      const t = this.ctx.currentTime;
      this.windBp.frequency.setTargetAtTime(rnd(250, 950), t, 2.5);
      this.windSwell.gain.setTargetAtTime(rnd(0.25, 1), t, 2);
      this.sandSwell.gain.setTargetAtTime(rnd(0.03, 0.25), t, 1.5);
    }, 2500));
    const drip = () => { if (!this.on) return; if (this.level('sietch') > 0) this._drip(); this.timers.push(setTimeout(drip, rnd(1800, 7000))); };
    drip();
    let next = 0, beats = 0;
    this.timers.push(setInterval(() => {
      if (this.level('thumper') <= 0) return;
      const t = this.ctx.currentTime;
      if (next < t) next = t + 0.05;
      while (next < t + 0.5) { this._thump(next); next += 1.35; beats++; }
      if (beats > 40 && Math.random() < 0.02) { beats = 0; this._wormsign(); }
    }, 250));
  }

  level(id) { return store.get('sound.levels', defaultLevels())[id] || 0; }

  async start() {
    if (!this.ctx) this._build();
    await this.ctx.resume();
    if (this.on) return;
    this.on = true;
    const lv = store.get('sound.levels', defaultLevels());
    for (const L of LAYERS) this.layers[L.id].gain.value = lv[L.id] || 0;
    this.master.gain.setTargetAtTime(store.get('sound.master', 0.6), this.ctx.currentTime, 0.8);
    this._schedule();
  }

  stop() {
    if (!this.ctx || !this.on) return;
    this.on = false;
    this.timers.forEach(t => { clearInterval(t); clearTimeout(t); }); this.timers = [];
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4);
    setTimeout(() => { if (!this.on) this.ctx.suspend(); }, 2000);
  }

  setLevel(id, v) {
    const lv = { ...store.get('sound.levels', defaultLevels()), [id]: v };
    store.set('sound.levels', lv);
    if (this.ctx) this.layers[id].gain.setTargetAtTime(v, this.ctx.currentTime, 0.2);
  }
  setMaster(v) { store.set('sound.master', v); if (this.ctx && this.on) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.2); }
}

export function defaultLevels() { return { wind: 0.7, sand: 0.35, drone: 0.4, sietch: 0, thumper: 0 }; }
export const soundscape = new Soundscape();

// ——— Your music ———
class Music {
  constructor() {
    this.el = new Audio(); this.el.preload = 'auto';
    this.idx = -1; this.url = null; this.onchange = () => {};
    this.el.addEventListener('ended', () => this.next(true));
    this.el.addEventListener('play', () => this.onchange());
    this.el.addEventListener('pause', () => this.onchange());
    this.el.volume = store.get('music.volume', 0.6);
  }
  list() { return store.get('music.tracks', []); }
  async add(files) {
    const tracks = this.list().slice();
    for (const f of files) {
      if (!f.type.startsWith('audio/') && !/\.(mp3|m4a|aac|ogg|opus|wav|flac)$/i.test(f.name)) continue;
      const id = 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      await db.set('files', 'track:' + id, f);
      tracks.push({ id, name: f.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ') });
    }
    store.set('music.tracks', tracks); this.onchange();
  }
  async remove(id) {
    const tracks = this.list(); const i = tracks.findIndex(t => t.id === id);
    if (i < 0) return;
    if (i === this.idx) { this.el.pause(); this.idx = -1; }
    else if (i < this.idx) this.idx--;
    await db.del('files', 'track:' + id);
    store.set('music.tracks', tracks.filter(t => t.id !== id)); this.onchange();
  }
  async play(i) {
    const tracks = this.list(); if (!tracks.length) return;
    if (i == null) i = this.idx < 0 ? 0 : this.idx;
    i = (i + tracks.length) % tracks.length;
    if (i !== this.idx || !this.el.src) {
      const blob = await db.get('files', 'track:' + tracks[i].id);
      if (!blob) return;
      if (this.url) URL.revokeObjectURL(this.url);
      this.url = URL.createObjectURL(blob); this.el.src = this.url; this.idx = i;
    }
    try { await this.el.play(); } catch {}
    this.onchange();
  }
  pause() { this.el.pause(); }
  toggle() { this.el.paused ? this.play() : this.pause(); }
  next(auto) {
    const n = this.list().length; if (!n) return;
    const mode = store.get('music.mode', 'loop');
    if (auto && mode === 'one') return this.play(this.idx).then(() => { this.el.currentTime = 0; });
    let i = mode === 'shuffle' && n > 1 ? (this.idx + 1 + Math.floor(Math.random() * (n - 1))) % n : this.idx + 1;
    if (auto && mode === 'once' && i >= n) return;
    this.play(i);
  }
  prev() { this.play(this.idx - 1); }
  setVolume(v) { this.el.volume = v; store.set('music.volume', v); }
  get playing() { return !this.el.paused; }
  get current() { return this.list()[this.idx]; }
}
export const music = new Music();

// Sleep timer: fades everything out.
let sleepTimer = null;
export function setSleepTimer(min) {
  clearTimeout(sleepTimer); sleepTimer = null;
  store.set('sound.sleepAt', min ? Date.now() + min * 60000 : 0);
  if (!min) return;
  sleepTimer = setTimeout(() => { soundscape.stop(); music.pause(); store.set('sound.sleepAt', 0); }, min * 60000);
}
