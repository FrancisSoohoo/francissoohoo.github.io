// Web Audio: one master bus for the whole page (volume slider + limiter), recorded
// parallel-twin engine and a simple piano voice.

let ctx = null, busIn = null, master = null;
const VOL_KEY = 'soohoo-volume';
let volume = 55, muted = false;
function recall() { // as loud as it was left, on this page or in another room
  try { const v = localStorage.getItem(VOL_KEY); if (v !== null && !Number.isNaN(+v)) volume = Math.max(0, Math.min(100, +v)); muted = localStorage.getItem(`${VOL_KEY}-muted`) === '1'; } catch { /* storage blocked */ }
}
recall();
const listeners = new Set();
// perceptual curve: the slider's middle sounds like the middle
const gainFor = () => (muted ? 0 : Math.pow(volume / 100, 2));

/** Make the audio engine without starting it. The first one on a page takes the browser a quarter of a second, so call this while nothing moves. */
export function warmAudio() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    try { ctx = new C({ latencyHint: 'interactive' }); } catch { ctx = new C(); }
    // every sound on the page meets here: a gentle limiter so stacked sounds never clip, then the volume
    busIn = ctx.createGain(); busIn.gain.value = 1;
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -10; lim.knee.value = 8; lim.ratio.value = 10; lim.attack.value = 0.002; lim.release.value = 0.12;
    master = ctx.createGain(); master.gain.value = gainFor();
    busIn.connect(lim).connect(master).connect(ctx.destination);
  }
  return ctx;
}
export function audioCtx() {
  if (warmAudio()?.state === 'suspended') ctx.resume();
  return ctx;
}
/** Where every module connects its sound (instead of ctx.destination). */
export function out() { return audioCtx() ? busIn : null; }
/** The audio context only if it is already running (never creates one, never waits on a resume). */
export const liveCtx = () => (ctx && ctx.state === 'running' ? ctx : null);

export const getVolume = () => volume;
export const isMuted = () => muted;
export function setVolume(v, mute = muted) {
  volume = Math.max(0, Math.min(100, Math.round(v)));
  muted = mute;
  try { localStorage.setItem(VOL_KEY, String(volume)); localStorage.setItem(`${VOL_KEY}-muted`, muted ? '1' : '0'); } catch { /* storage blocked */ }
  if (master) master.gain.setTargetAtTime(gainFor(), ctx.currentTime, 0.03);
  listeners.forEach((fn) => fn(volume, muted));
}
export function onVolume(fn) { listeners.add(fn); return () => listeners.delete(fn); }
const again = () => { recall(); setVolume(volume); };
if (document.prerendering) document.addEventListener('prerenderingchange', again, { once: true });
addEventListener('pageshow', (e) => { if (e.persisted) again(); });

// Browsers only let audio start after a click or key press. Wake the audio engine on the very first
// one anywhere on the page, so later sounds (even ones caused by just moving the mouse) play at once.
['pointerdown', 'keydown', 'touchend'].forEach((type) => window.addEventListener(type, () => audioCtx(), { capture: true, passive: true }));

/** A flywheel letting go: a sharp crack, a low boom and a few metal rings as the pieces fly off. */
export function burstSound() {
  const c = audioCtx(), bus = out();
  if (!c || !bus) return;
  const t = c.currentTime;
  const noise = c.createBuffer(1, Math.floor(c.sampleRate * 0.9), c.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
  const src = c.createBufferSource(); src.buffer = noise;
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(9000, t); lp.frequency.exponentialRampToValueAtTime(260, t + 0.5);
  const ng = c.createGain(); ng.gain.setValueAtTime(1.1, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
  src.connect(lp).connect(ng).connect(bus); src.start(t);
  const boom = c.createOscillator(); boom.type = 'sine';
  boom.frequency.setValueAtTime(120, t); boom.frequency.exponentialRampToValueAtTime(38, t + 0.45);
  const bg = c.createGain(); bg.gain.setValueAtTime(0.9, t); bg.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
  boom.connect(bg).connect(bus); boom.start(t); boom.stop(t + 0.65);
  [1870, 2630, 3410, 4980].forEach((f, i) => {
    const o = c.createOscillator(), g = c.createGain(), at = t + 0.03 + i * 0.09 + Math.random() * 0.05;
    o.frequency.value = f * (0.97 + Math.random() * 0.06);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.12, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, at + 0.7);
    o.connect(g).connect(bus); o.start(at); o.stop(at + 0.75);
  });
}

/* Real engines. Four recordings Francis picked (a motorcycle, a flat-six, a V8 and a racing car) were straightened to a steady pitch and
   cut into short loops, a few per engine from idle to flat out. All loops of one engine run together, locked to the same
   crank angle; the revs set how fast they run and which two you hear. [start, length, rpm it was recorded at] in seconds. */
const LOOPS = {
  six: [[0.14, 1.07537, 2009], [1.4954, 1.03011, 2330], [2.8055, 1.03122, 2793], [4.1167, 1.04583, 3786], [5.4425, 1.06054, 4639], [6.7831, 1.05515, 5232]],
  v8: [[8.1182, 1.07912, 890], [9.4773, 1.0785, 1446], [10.8359, 1.07982, 2111], [12.1957, 1.01454, 3667], [13.4902, 0.98857, 4127], [14.7588, 1.00549, 5251]],
  twin: [[16.09, 1.25714, 4200], [17.6271, 1.21043, 6900], [19.1176, 1.22181, 8800]], // two motorcycles in one: the deep notes of the second, the texture of both, the first tuned onto the second
  gp: [[20.6194, 0.76943, 2956], [21.6689, 1.02635, 5041], [22.9752, 0.7551, 5434]],
};
// what the counter says to what the recording should turn at: the twin's counter runs from 1,350 to 11,800
const TURN = { twin: (r) => 2250 * Math.pow(Math.max(r, 60) / 1350, 0.7), six: (r) => Math.max(r, 60), v8: (r) => Math.max(r, 60), gp: (r) => Math.max(r, 60) };
let tape = null; // fetched once, the first time anything is started
const getTape = (c) => tape || (tape = fetch(new URL('../workshop/audio/engines.mp3', import.meta.url)).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).catch(() => (tape = null)));
/** Get the recordings ready, so the first start is heard from its first turn. */
export const readyEngines = () => { const c = warmAudio(); if (c) getTape(c); };
const warm = new Float32Array(1025).map((_, i) => Math.tanh((i / 512 - 1) * 1.7) / Math.tanh(1.7)); // rounds the peaks, like a loud exhaust in a room
const rasp = new Float32Array(1025).map((_, i) => (Math.tanh((i / 512 - 1) * 3.6 + 0.32) - Math.tanh(0.32)) / 1.3); // harder and lopsided: an open pipe, close by
const between = (a, b, k) => a + (b - a) * k;

/** What the revs do once you let go, step by step: no idling on, an engine that coasts down and stops, in three to four seconds from flat out. */
export const coast = (rpm, dt, k = 1) => Math.max(0, rpm - (rpm * 0.85 + 520) * k * dt);

export class EngineSound {
  /** kind: 'twin', 'six', 'v8' or 'gp'. o.hard: from 0 (soft, down the road) to 1 (an open pipe next to you). o.gain: loudness, o.pitch: a smaller engine turns faster, o.to(ctx): where it is heard from. */
  constructor(kind = 'twin', o = {}) { this.kind = kind; this.o = o; this.on = true; this.ready = false; this.live = false; }

  build() {
    if (this.ready) return true;
    const c = audioCtx();
    if (!c) return false;
    this.c = c;
    this.master = c.createGain(); this.master.gain.value = 0;
    this.low = c.createBiquadFilter(); this.low.type = 'lowshelf'; this.low.frequency.value = 130; this.low.gain.value = 6;
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 900; this.lp.Q.value = 0.5;
    this.drive = c.createGain(); const sh = c.createWaveShaper(); sh.curve = warm.map((v, i) => between(v, rasp[i], this.o.hard || 0));
    const trim = c.createGain(); trim.gain.value = this.o.gain ?? 0.5;
    this.drive.connect(sh).connect(this.low).connect(this.lp).connect(this.master).connect(trim).connect(this.o.to?.(c) || out());
    if (this.o.hard) { // more bark: the middle opens up with the throttle, and the same recording an octave down gives it a chest
      this.bark = c.createBiquadFilter(); this.bark.type = 'peaking'; this.bark.frequency.value = 1500; this.bark.Q.value = 0.7; this.bark.gain.value = 0; this.lp.disconnect(); this.lp.connect(this.bark).connect(this.master);
      this.sub = c.createGain(); this.sub.gain.value = 0; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 240; this.sub.connect(f).connect(this.drive);
    }
    this.ready = true; this.setKind(this.kind);
    return true;
  }

  setKind(kind) {
    this.kind = kind; if (!this.ready) return;
    const id = this.id = {};
    getTape(this.c).then((buf) => {
      if (!buf || id !== this.id) return;
      const t = this.c.currentTime + 0.03; this.set?.forEach((l) => { l.g.gain.setTargetAtTime(0, t, 0.04); l.n.stop(t + 0.3); l.n2?.stop(t + 0.3); });
      this.set = LOOPS[kind].map(([a, len, rpm]) => {
        const n = this.c.createBufferSource(), g = this.c.createGain(); n.buffer = buf; n.loop = true; n.loopStart = a; n.loopEnd = a + len; n.playbackRate.value = 0.5; g.gain.value = 0;
        n.connect(g).connect(this.drive); n.start(t, a); const v = { n, g, rpm };
        if (this.sub) { v.n2 = this.c.createBufferSource(); v.g2 = this.c.createGain(); v.g2.gain.value = 0; v.n2.buffer = buf; v.n2.loop = true; v.n2.loopStart = a; v.n2.loopEnd = a + len; v.n2.connect(v.g2).connect(this.sub); v.n2.start(t, a); } return v;
      });
    });
  }

  /** Every frame while it runs: revs, throttle 0 to 1, and 'off' | 'cranking' | 'running' | 'coasting' (let go, on its way to standing still). */
  update(rpm, throttle, state) {
    if (!this.ready) return;
    const t = this.c.currentTime, k = 0.03, off = state === 'off' && rpm < 30;
    if (off && !this.live) return; this.live = !off;
    const turn = state === 'cranking' ? 2100 : TURN[this.kind](rpm) * (this.o.pitch || 1), S = this.set;
    if (S) {
      let i = 0; while (i < S.length - 2 && turn > S[i + 1].rpm) i++;
      const w = Math.min(1, Math.max(0, (turn - S[i].rpm) / (S[i + 1].rpm - S[i].rpm)));
      S.forEach((l, j) => { const a = j === i ? Math.cos(w * 1.5708) : j === i + 1 ? Math.sin(w * 1.5708) : 0; l.n.playbackRate.setTargetAtTime(turn / l.rpm, t, k); l.g.gain.setTargetAtTime(a, t, 0.05); if (l.n2) { l.n2.playbackRate.setTargetAtTime(turn / l.rpm / 2, t, k); l.g2.gain.setTargetAtTime(a, t, 0.05); } });
    }
    const hi = Math.min(1, turn / 7000), th = state === 'running' ? throttle : 0;
    this.drive.gain.setTargetAtTime(0.9 + th * 1.5 + hi * 0.4, t, 0.05);
    this.lp.frequency.setTargetAtTime(480 + hi * 2300 + th * (900 + hi * 3600), t, 0.05);
    this.low.gain.setTargetAtTime(8 - hi * 4, t, 0.1);
    const H = this.o.hard || 0, lo = H ? 1 - hi : 0; // (lo: near idle it is opened up a little, or small speakers would play next to nothing of it)
    if (this.bark) { this.drive.gain.setTargetAtTime(between(0.9 + th * 1.5 + hi * 0.4, 0.9 + th * 2.1 + hi * 0.7, H) + lo, t, 0.04); this.lp.frequency.setTargetAtTime(between(480 + hi * 2300 + th * (900 + hi * 3600), 620 + hi * 2900 + th * (1900 + hi * 4600), H) + lo * 900, t, 0.04); this.low.gain.setTargetAtTime(8 - hi * 4 - lo * 6.5, t, 0.1); this.bark.gain.setTargetAtTime((1 + th * 6) * H, t, 0.05); this.sub.gain.setTargetAtTime((0.5 + th * 0.7) * H, t, 0.06); }
    let v = 0; if (state !== 'coasting') this.from = 0;
    if (!this.on || off) v = 0;
    else if (state === 'cranking') v = 0.5 + 0.35 * Math.sin(t * 55);
    else if (state === 'running') v = (0.42 + 0.22 * hi + th * 0.36) * (1 + 0.25 * lo);
    else if (state === 'coasting') { this.from = Math.max(this.from || 0, rpm); v = (0.42 + 0.22 * hi) * (1 + 0.25 * lo) * (rpm / this.from) ** 0.9; } // (let go: it gets quieter with every turn from that moment on, until there is nothing left)
    else v = Math.min(0.4, rpm / 4000);
    this.master.gain.setTargetAtTime(v, t, state === 'cranking' ? 0.015 : off ? 0.12 : 0.06);
    if ((this.kind === 'v8' || this.o.hard) && this.th > 0.5 && th < 0.1 && turn > 3300) this.crackle();
    this.th = th < 0.1 ? 0 : Math.max(th, this.th || 0) ;
  }

  /** Lifting off at high revs: a few soft pops in the exhaust. */
  crackle() {
    const c = this.c; let t = c.currentTime + 0.05;
    for (let i = 0; i < 5; i++) {
      t += 0.05 + Math.random() * 0.11; const n = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); n.buffer = pop(c); n.playbackRate.value = 0.7 + Math.random() * 0.6; f.type = 'lowpass'; f.frequency.value = 700 + Math.random() * 900;
      g.gain.value = 0.5 + Math.random() * 0.6; n.connect(f).connect(g).connect(this.drive); n.start(t);
    }
  }

  /** Kill switch: fade everything out fast. */
  stopNow() {
    if (!this.ready) return;
    const t = this.c.currentTime; this.live = false; this.th = 0;
    this.master.gain.cancelScheduledValues(t); this.master.gain.setTargetAtTime(0, t, 0.06);
  }

  /** Brief ignition cut for the rev limiter, or a gear change. */
  cut(len = 0.035) {
    if (!this.ready || !this.on) return;
    const t = this.c.currentTime, g = this.drive.gain;
    g.cancelScheduledValues(t); g.setTargetAtTime(0.12, t, 0.006); g.setTargetAtTime(between(2, 3.4, this.o.hard || 0), t + len, this.o.hard ? 0.008 : 0.02); // the hard one comes back with a bang
  }
}

/* A small electric motor: no engine note, a whine that climbs with the wheels, the switching of the speed controller on top of
   it when you ask for power, and the hiss of little gears and tyres. Same handles as EngineSound. */
export class MotorSound {
  constructor(o = {}) { this.o = o; this.on = true; }
  build() {
    const c = this.c = audioCtx(); if (!c || this.m) return !!c;
    this.m = c.createGain(); this.m.gain.value = 0; const lp = this.lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; const trim = c.createGain(); trim.gain.value = this.o.gain ?? 0.3;
    this.m.connect(lp).connect(trim).connect(this.o.to?.(c) || out());
    this.v = [['sine', 1, 0.5], ['triangle', 2.01, 0.34], ['sine', 5.98, 0.16], ['sawtooth', 0.5, 0.05]].map(([type, k, a]) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = 60; g.gain.value = a; o.connect(g).connect(this.m); o.start(); return { o, k }; });
    this.pwm = c.createOscillator(); this.pwm.type = 'square'; this.pwm.frequency.value = 1900; this.pg = c.createGain(); this.pg.gain.value = 0; this.pwm.connect(this.pg).connect(this.m); this.pwm.start();
    const b = c.createBuffer(1, c.sampleRate * 1.5, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = c.createBufferSource(); n.buffer = b; n.loop = true; this.nf = c.createBiquadFilter(); this.nf.type = 'bandpass'; this.nf.Q.value = 0.9; this.ng = c.createGain(); this.ng.gain.value = 0; n.connect(this.nf).connect(this.ng).connect(this.m); n.start();
    return true;
  }
  /** v: how fast it goes, 0 to 1. th: how hard it is asked to pull, 0 to 1. */
  update(v, th, state) {
    if (!this.m) return; const t = this.c.currentTime, f = 70 + 1050 * v, on = state !== 'off' && this.on;
    for (const { o, k } of this.v) o.frequency.setTargetAtTime(f * k, t, 0.045); this.pwm.frequency.setTargetAtTime(1500 + 900 * v, t, 0.05); this.pg.gain.setTargetAtTime(0.012 + th * 0.05 * (1 - v * 0.6), t, 0.03);
    this.nf.frequency.setTargetAtTime(700 + 2600 * v, t, 0.05); this.ng.gain.setTargetAtTime(0.05 + v * 0.3, t, 0.05); this.lp.frequency.setTargetAtTime(1500 + 3600 * v + th * 900, t, 0.05);
    this.m.gain.setTargetAtTime(on ? Math.min(1, v * 2.4 + th * 0.35) * (0.5 + th * 0.5) : 0, t, 0.05);
  }
  stopNow() { this.m?.gain.setTargetAtTime(0, this.c.currentTime, 0.05); }
}

let popBuf = null;
function pop(c) { if (!popBuf) { popBuf = c.createBuffer(1, c.sampleRate * 0.06, c.sampleRate); const d = popBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 6); } return popBuf; }

/** All piano voices run through one bus, so a demo can be silenced at once. */
let bus = null;
function pianoBus(c) {
  if (!bus) {
    bus = c.createGain();
    bus.gain.value = 1;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 3;
    bus.connect(comp).connect(out());
  }
  return bus;
}

/** A plucked-hammer piano-ish voice. `at` schedules it on the audio clock; `ring` lengthens the decay. */
export function pianoNote(freq, vel = 1, at = 0, ring = 1) {
  const c = audioCtx();
  if (!c) return;
  const t = Math.max(c.currentTime, at || 0);
  const len = 2.8 * ring;
  const out = c.createGain();
  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(0.24 * vel, t + 0.004);
  out.gain.exponentialRampToValueAtTime(0.0006, t + len);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(Math.min(9000, freq * (5 + 5 * vel)), t);
  lp.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 1.6), t + 1.1 * ring);
  out.connect(lp).connect(pianoBus(c));
  const partials = [1, 0.55, 0.3, 0.16, 0.1, 0.05];
  partials.forEach((a, i) => {
    const n = i + 1;
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq * n * (1 + 0.00035 * n * n);
    const g = c.createGain();
    g.gain.setValueAtTime(a, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + (2.6 * ring) / (1 + i * 0.7));
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + len + 0.1);
  });
}

/** Damp everything ringing on the piano bus (the demo's Stop). */
export function pianoDamp() {
  const c = audioCtx();
  if (!c || !bus) return;
  const old = bus, t = c.currentTime;
  bus = null; // new notes get a fresh bus; the old one fades out with whatever is still ringing
  old.gain.cancelScheduledValues(t);
  old.gain.setValueAtTime(old.gain.value, t);
  old.gain.linearRampToValueAtTime(0, t + 0.15);
  setTimeout(() => old.disconnect(), 400);
}
