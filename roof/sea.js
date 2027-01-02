// The sea far below the roof, and a little wind: no recording, only soft noise that breathes. Very quiet, and always there, so that
// you would only notice if it stopped. Each wave is one long breath: a deep swell comes up, turns over into a wash, and the wash
// runs back. Two of them overlap, each with its own length, strength and side. Between them goes the wind, which never repeats.
const rnd = (a, b) => a + Math.random() * (b - a), LEVEL = .3; // LEVEL: all of it, against the rest of the roof

/** Five seconds of noise with more low than high in it (each octave as strong as the next), its end laid over its beginning so that the loop has no seam. */
export function noise(c, secs = 5) {
  const sr = c.sampleRate, n = secs * sr | 0, f = sr * .4 | 0, buf = c.createBuffer(1, n, sr), d = buf.getChannelData(0), x = new Float32Array(n + f); let a = 0, b = 0, e = 0;
  for (let i = 0; i < x.length; i++) { const w = Math.random() * 2 - 1; a = .99765 * a + w * .099; b = .963 * b + w * .2965; e = .57 * e + w * 1.0527; x[i] = (a + b + e + w * .1848) * .11; }
  for (let i = 0; i < n; i++) d[i] = x[i]; for (let i = 0; i < f; i++) { const k = i / f; d[i] = x[i] * Math.sqrt(k) + x[n + i] * Math.sqrt(1 - k); } return buf;
}

/** c: the context, to: where it goes. level(v): 0 silent, 1 out on the terrace; tick(): now and then, sets the next waves on their way. */
export function makeSea(c, to) {
  const buf = noise(c), all = c.createGain(), thin = c.createBiquadFilter(); all.gain.value = 0; thin.type = 'highpass'; thin.frequency.value = 130; thin.Q.value = .5; all.connect(thin).connect(to); /* (no rumble: that is traffic, not water) */ let next = [0, 0], gust = 0, now = -1;
  const node = (type, f, q) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; }, gain = v => { const g = c.createGain(); g.gain.value = v; return g; }, loop = rate => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random() * 4); return s; };
  const voice = rate => { const s = loop(rate), low = node('lowpass', 260, .3), wash = node('bandpass', 900, .35), soft = node('lowpass', 3200, .2), a = gain(0), b = gain(0), pan = c.createStereoPanner(); s.connect(low).connect(a).connect(pan); s.connect(wash).connect(soft).connect(b).connect(pan); pan.connect(all); return { low, wash, a: a.gain, b: b.gain, pan: pan.pan }; }, V = [voice(.62), voice(.81)];
  const deep = loop(.37), far = gain(.16); deep.connect(node('lowpass', 190, .3)).connect(far).connect(all); // what never goes away
  const air = loop(.9), wind = node('bandpass', 420, .7), blow = gain(0); air.connect(wind).connect(blow).connect(all);
  /** One wave, from t on; comes back with its length. */
  const wave = (v, t) => { const D = rnd(6.5, 10), k = rnd(.55, 1), up = D * rnd(.4, .5), side = rnd(-.4, .4), to = (p, x, at, tau) => p.setTargetAtTime(x, t + at, tau); to(v.pan, side, 0, 1.2); to(v.a, .5 * k, 0, up * .5); to(v.a, .05, up, D * .2); to(v.low.frequency, 330 + 330 * k, 0, up * .5); to(v.low.frequency, 260, up, D * .22); to(v.b, .3 * k, up * .7, D * .09); to(v.b, .11 * k, up * 1.25, D * .13); to(v.b, .012, up * 1.5, D * .16); to(v.wash.frequency, 700 + 1100 * k, up * .7, D * .07); to(v.wash.frequency, 620, up * 1.25, D * .2); return D; };
  return {
    gain: all.gain, level(v) { if (Math.abs(v - now) < .004) return; now = v; all.gain.cancelScheduledValues(c.currentTime); all.gain.setTargetAtTime(v * LEVEL, c.currentTime, v ? 1.3 : .35); },
    tick(t = c.currentTime) { V.forEach((v, i) => { if (!next[i]) next[i] = t + .1 + i * 4; if (next[i] < t + .4) next[i] = Math.max(next[i], t) + wave(v, Math.max(next[i], t)) * rnd(.92, 1.15); }); if (t > gust) { const T = rnd(2.5, 6); gust = t + T; blow.gain.setTargetAtTime(rnd(.02, .1), t, T * .4); wind.frequency.setTargetAtTime(rnd(300, 620), t, T * .45); } },
  };
}
