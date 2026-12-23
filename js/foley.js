// Footsteps and doors, cut from recordings Francis picked (pixabay.com; the knob of a locked door: Tysto, freesound.org). One
// small file, shared by the workshop, the corridor and the studio, and one for the knob. [start, length] in seconds.
const CUTS = {
  hard: [0, 0.388, 0.777, 1.165, 1.554, 1.942, 2.331, 2.719, 3.108, 3.496, 3.885, 4.273].map((t) => [t, 0.328]),
  wood: [4.661, 5.067, 5.473, 5.879].map((t) => [t, 0.346]),
  open: [[6.285, 1.53]], creak: [[7.875, 2.62]], knob: [[0.02, 0.7]],
};
const FROM = { knob: '../year2/audio/knob.mp3' }, files = {}, decoded = new WeakMap();
function load(c, kind) {
  const src = FROM[kind] || '../workshop/audio/steps.mp3'; if (!decoded.has(c)) decoded.set(c, {}); const have = decoded.get(c);
  if (!(src in have)) { have[src] = null; (files[src] ||= fetch(new URL(src, import.meta.url)).then((r) => r.arrayBuffer())).then((b) => c.decodeAudioData(b.slice(0))).then((b) => { have[src] = b; }).catch(() => {}); } return have[src];
}

/** bus() gives { c, to } (an audio context and where to play) while sound is allowed, and nothing otherwise. */
export function foley(bus) {
  let last = -1, lx = NaN, lz = 0, speed = 0, phase = 0.5, n = 0, dip = 0;
  const F = {
    warm(c = bus()?.c, kind) { if (c) load(c, kind); }, // (with a context of your own: before sound is allowed)
    /** o: at (seconds into the cut), len, rate, lp (muffled: cut-off in Hz), wait (seconds from now) */
    play(kind, vol, o = {}) {
      const b = bus(); if (!b || vol < 0.004) return; const buf = load(b.c, kind); if (!buf) return;
      const l = CUTS[kind]; let i; do i = Math.random() * l.length | 0; while (l.length > 1 && i === last); last = i;
      const s = b.c.createBufferSource(), g = b.c.createGain(), t = b.c.currentTime + (o.wait || 0), len = Math.min(o.len || 9, l[i][1] - (o.at || 0)); let end = s;
      s.buffer = buf; s.playbackRate.value = (o.rate || 1) * (0.96 + Math.random() * 0.08); g.gain.setValueAtTime(vol, t); if (o.len) g.gain.setTargetAtTime(0, t + len * 0.6, len * 0.12);
      if (o.lp) { const f = b.c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; end = s.connect(f); } end.connect(g).connect(b.to); s.start(t, l[i][0] + (o.at || 0), len);
    },
    /** Call every frame with where the visitor stands (mm). Plays a step for every stride; returns how much the head dips, 0 to 1. */
    walk(dt, x, z, kind = 'hard', vol = 0.2, lp = 0) {
      const d = Math.hypot(x - lx, z - lz); lx = x; lz = z; if (!(d < 1200)) { speed = 0; return dip = 0; } // a jump is not a walk
      speed += (d / Math.max(dt, 0.001) - speed) * (1 - Math.exp(-dt * 9)); const on = speed > 160;
      if (on) phase += d / Math.min(2100, Math.max(640, speed * 0.33)); else phase = Math.floor(phase) + 0.5;
      if (Math.floor(phase) !== n) { n = Math.floor(phase); if (on) F.play(kind, vol * Math.min(1, 0.5 + speed / 3600), { lp }); }
      dip += ((on ? (Math.cos(phase * Math.PI * 2) + 1) / 2 * Math.min(1, speed / 1400) : 0) - dip) * (1 - Math.exp(-dt * 26)); return dip;
    },
  };
  return F;
}
