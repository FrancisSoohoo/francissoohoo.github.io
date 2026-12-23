// AI-assisted (Claude Code). The voices of the instruments the sequencer does not have: a soprano saxophone, a recorder,
// a triangle and a handpan. Each is worked out from how the instrument makes its tone, so there is nothing to download:
//   blown    a steady wave with the instrument's own overtones, brighter the harder you blow, and the breath around it
//   struck   a few dozen partials that each ring down in their own time, rendered once and kept
window.PulsyncVoices = function ({ ac, out, noiseBuf, hz }) {
  const SR = ac.sampleRate, soon = () => ac.currentTime + .004;
  const node = (make, o = {}) => { const n = ac['create' + make](); for (const k in o) n[k] instanceof AudioParam ? n[k].value = o[k] : n[k] = o[k]; return n; };
  const chain = (...n) => { for (let i = 1; i < n.length; i++) n[i - 1].connect(n[i]); return n[0]; };

  /* ---------- blown ---------- */
  const WIND = {
    // a reed on a cone: every overtone is there, and those near the top of the horn's range stand out
    sax: { n: 36, amp: (h, f, loud) => { const x = h * f / 1250; return (.3 + x) / (1 + Math.pow(x, loud ? 2.2 : 3.6)); }, gain: .58, rise: .026, fall: .04, scoop: -40, settle: .024, vib: 5.3, deep: 19, late: .3, beat: .05, air: .03, puff: .34, airF: 3400, airQ: .7, tuned: 0, full: .8, mid: .42,
      horn: () => [node('BiquadFilter', { type: 'peaking', frequency: 1150, Q: .9, gain: 2.5 }), node('BiquadFilter', { type: 'peaking', frequency: 2750, Q: 1.3, gain: 4 }), node('BiquadFilter', { type: 'lowpass', frequency: 9000, Q: .5 })] },
    // a jet of air on an edge: nearly a pure tone, with more breath in it and a small chirp as it starts
    recorder: { n: 9, amp: (h, f, loud) => [0, 1, loud ? .1 : .04, loud ? .2 : .1, loud ? .035 : .012, loud ? .06 : .02, .01, .016, .004, .005][h], gain: .3, rise: .034, fall: .03, scoop: -26, settle: .02, vib: 4.7, deep: 5, late: .5, beat: .07, air: .022, puff: .3, airF: 5200, airQ: .5, tuned: .1, full: .7, mid: .35,
      horn: () => [node('BiquadFilter', { type: 'highpass', frequency: 320, Q: .5 }), node('BiquadFilter', { type: 'lowpass', frequency: 9500, Q: .5 })] },
  };
  const phase = Array.from({ length: 40 }, (_, i) => Math.sin(i * 12.9898) * .7), waves = new Map(), horns = {};
  function wave(kind, m, loud) {
    const id = kind + m + (loud ? 'f' : 'p'); if (waves.has(id)) return waves.get(id);
    const K = WIND[kind], f = hz(m), n = Math.min(K.n, Math.floor(SR * .45 / f)), re = new Float32Array(n + 1), im = new Float32Array(n + 1);
    for (let h = 1; h <= n; h++) { const a = K.amp(h, f, loud); re[h] = a * Math.sin(phase[h]); im[h] = a * Math.cos(phase[h]); }
    const w = ac.createPeriodicWave(re, im); waves.set(id, w); return w;
  }
  const hornOf = kind => horns[kind] ||= (() => { const c = WIND[kind].horn(); chain(...c, out); return c[0]; })();
  // no breath is quite steady: a slow, smooth wander for the pitch and the loudness
  let drift = null;
  const wander = () => drift ||= (() => {
    const n = Math.floor(SR * 5), b = ac.createBuffer(1, n, SR), d = b.getChannelData(0), k = 1 - Math.exp(-2 * Math.PI * 7 / SR); let a = 0, c = 0, mx = 1e-9;
    for (let i = 0; i < n; i++) { a += (Math.random() * 2 - 1 - a) * k; c += (a - c) * k; d[i] = c * Math.sin(Math.PI * i / n) ** .3; mx = Math.max(mx, Math.abs(d[i])); } for (let i = 0; i < n; i++) d[i] /= mx; return b;
  })();
  // One breath. to(): the next note without tonguing it; off(): stop blowing.
  function blow(kind, m) {
    const K = WIND[kind], t = soon(), body = node('Gain', { gain: 0 }), gone = [];
    body.gain.setValueAtTime(0, t); body.gain.linearRampToValueAtTime(K.gain * 1.12, t + K.rise); body.gain.setTargetAtTime(K.gain, t + K.rise, .1); body.connect(hornOf(kind));
    const vib = node('Oscillator', { frequency: K.vib }), deep = node('Gain', { gain: 0 }), beat = node('Gain', { gain: 0 }); vib.connect(deep); vib.connect(beat); beat.connect(body.gain); vib.start(t);
    deep.gain.setValueAtTime(0, t + K.late); deep.gain.linearRampToValueAtTime(K.deep, t + K.late + .5); beat.gain.setValueAtTime(0, t + K.late); beat.gain.linearRampToValueAtTime(K.gain * K.beat, t + K.late + .5);
    const dr = node('BufferSource', { buffer: wander(), loop: true }), drP = node('Gain', { gain: 5 }), drA = node('Gain', { gain: K.gain * .06 }); dr.connect(drP); dr.connect(drA); drA.connect(body.gain); dr.start(t, Math.random() * 4);
    // the breath: a puff as the tongue lets go, then a little air round the tone
    const air = node('BufferSource', { buffer: noiseBuf(), loop: true }), airF = node('BiquadFilter', { type: 'bandpass', frequency: K.airF, Q: K.airQ }), airG = node('Gain', { gain: 0 }); chain(air, airF, airG, body); air.start(t, Math.random());
    airG.gain.setValueAtTime(K.puff, t); airG.gain.setTargetAtTime(K.air, t + .012, .02);
    let near = null; if (K.tuned) { near = node('BiquadFilter', { type: 'bandpass', frequency: hz(m), Q: 9 }); const g = node('Gain', { gain: K.tuned }); chain(air, near, g, body); }
    function tone(m, at, first) {
      const g = node('Gain', { gain: first ? 1 : 0 }); if (!first) { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1, at + .022); } g.connect(body);
      const os = [0, 1].map(loud => {
        const o = ac.createOscillator(), og = ac.createGain(), p = og.gain; o.setPeriodicWave(wave(kind, m, loud)); o.frequency.value = hz(m); deep.connect(o.detune); drP.connect(o.detune);
        if (first) { o.detune.setValueAtTime(K.scoop, at); o.detune.setTargetAtTime(0, at + .008, K.settle); }
        const lift = first ? .07 : .04, a = loud ? (first ? .05 : K.mid) : (first ? .95 : 1 - K.mid), b = loud ? K.full : 1 - K.full * .8, c = loud ? K.mid : 1 - K.mid;
        p.setValueAtTime(a, at); p.linearRampToValueAtTime(b, at + lift); p.setTargetAtTime(c, at + lift, .2); o.connect(og); og.connect(g); o.start(at); return { o, p };
      });
      return { g, os, m, at };
    }
    let now = tone(m, t, true), on = true;
    return {
      to(m2) { if (!on || m2 === now.m) return; const at = Math.max(soon(), now.at + .012), was = now; was.g.gain.cancelScheduledValues(at); was.g.gain.setTargetAtTime(0, at, .007); was.os.forEach(({ o }) => o.stop(at + .08)); near?.frequency.setTargetAtTime(hz(m2), at, .01); now = tone(m2, at, false); },
      off() {
        if (!on) return; on = false; const e = Math.max(soon(), t + K.rise + .01), stop = e + K.fall * 9; body.gain.cancelScheduledValues(e); body.gain.setTargetAtTime(0, e, K.fall);
        for (const g of [beat.gain, drA.gain]) { g.cancelScheduledValues(e); g.setTargetAtTime(0, e, .012); } const p = now.os[1].p; p.cancelScheduledValues(e); p.setTargetAtTime(0, e, K.fall * .5);
        [vib, dr, air, ...now.os.map(x => x.o)].forEach(o => o.stop(stop)); setTimeout(() => body.disconnect(), 900);
      },
    };
  }

  /* ---------- struck ---------- */
  // Every partial is a point going round a circle that shrinks: two multiplications a sample instead of a sine
  function strike(list, dur, knock) { // list: [frequency, loudness, seconds until it has died away, seconds to swell]
    const n = Math.ceil(dur * SR), b = ac.createBuffer(1, n, SR), d = b.getChannelData(0); let mx = 1e-9;
    for (const [f, a, t60, up = .0011] of list) {
      if (f > SR * .45) continue; const w = 2 * Math.PI * f / SR, r = Math.exp(-6.9078 / (t60 * SR)), c = Math.cos(w) * r, s = Math.sin(w) * r, ph = Math.random() * 6.283, u = 1 - Math.exp(-1 / (up * SR)), end = Math.min(n, Math.ceil(t60 * SR * 1.2));
      let x = a * Math.cos(ph), y = a * Math.sin(ph), e = 0; for (let i = 0; i < end; i++) { e += (1 - e) * u; d[i] += y * e; const q = x * c - y * s; y = x * s + y * c; x = q; }
    }
    if (knock) { const [amp, len, soft] = knock, k = Math.floor(len * SR * 6); let z = 0; for (let i = 0; i < k && i < n; i++) { z += (Math.random() * 2 - 1 - z) * soft; d[i] += z * amp * Math.exp(-i / (len * SR)) * Math.min(1, i / 40); } }
    for (let i = 0; i < n; i++) mx = Math.max(mx, Math.abs(d[i])); const tail = Math.floor(.05 * SR); for (let i = 0; i < n; i++) d[i] *= .9 / mx * Math.min(1, (n - i) / tail); return b;
  }
  // The handpan is tuned E · B C D E F♯ G A B, the notes the backing track is made of. Each field rings with its octave and the
  // fifth above that, and the fields that share those tones wake up with it.
  const PAN = [52, 59, 60, 62, 64, 66, 67, 69, 71];
  function panBuf(i) {
    const f = hz(PAN[i]), T = 4.2 * Math.pow(165 / f, .4), list = [[f, 1, T], [f * 1.0019, .3, T * .9], [2 * f, .52, T * .72], [2 * f * 1.0011, .2, T * .7], [3 * f, .27, T * .5], [3 * f * .9991, .11, T * .5], [4.03 * f, .05, T * .25], [5.07 * f, .04, .35], [6.2 * f, .022, .22],
      [84, .07, .4, .004], [1430, .045, .1], [2110, .055, .08], [2760, .045, .07], [3620, .03, .05]];
    PAN.forEach((m, j) => { if (j !== i) for (const h of [1, 2, 3]) if (Math.abs(hz(m) / (h * f) - 1) < .02) list.push([hz(m), .06, 2.6, .09]); });
    return strike(list, Math.min(4.6, T * 1.1), [.5, .004, .16]);
  }
  const triBuf = k => { const F = [1187, 1969, 2867, 3716, 4418, 5268, 6105, 7090, 8241, 9388, 10712, 12190], A = k ? [.16, .3, .5, .55, .7, 1, .7, .75, .4, .4, .2, .12] : [.1, .26, .42, .62, .9, 1, .82, .66, .5, .36, .24, .15], T = [5.4, 5, 4.6, 4.2, 3.8, 3.3, 2.8, 2.3, 1.9, 1.5, 1.2, .9]; return strike(F.flatMap((f, i) => [[f, A[i], T[i], .0004], [f + 1.2 + i * .31, A[i] * .6, T[i] * .9, .0004]]), 5.2, [.35, .0012, .9]); };
  const bank = new Map(), kept = (id, make) => { let b = bank.get(id); if (!b) bank.set(id, b = make()); return b; };
  function ring(buf, vel, tone = 0, at = 2200) {
    const t = soon(), s = node('BufferSource', { buffer: buf }), g = node('Gain', { gain: vel }); let f = null; if (tone) f = node('BiquadFilter', { type: 'highshelf', frequency: at, gain: tone }); f ? chain(s, f, g, out) : chain(s, g, out); s.start(t);
    return { damp(tc = .03) { const e = soon(); g.gain.cancelScheduledValues(e); g.gain.setTargetAtTime(0, e, tc); try { s.stop(e + tc * 8); } catch (x) { } } };
  }
  const last = []; let tri = 0;
  return {
    WIND, PAN, blow,
    pan(i, d = .3, vel = .8) { last[i]?.damp(.09); return last[i] = ring(kept('pan' + i, () => panBuf(i)), vel * 1.3, (d - .4) * 11, hz(PAN[i]) * 2.4); }, // d: 0 in the dimple .. 1 at the rim of the field, where it is brighter
    triangle(vel = .8) { tri = 1 - tri; return ring(kept('tri' + tri, () => triBuf(tri)), vel * .6); },
    // get the slow part done before the first touch, a piece at a time
    ready(kind) { const jobs = kind === 'handpan' ? PAN.map((_, i) => () => kept('pan' + i, () => panBuf(i))) : kind === 'triangle' ? [0, 1].map(k => () => kept('tri' + k, () => triBuf(k))) : WIND[kind] ? [wander, noiseBuf, () => hornOf(kind)] : []; const next = () => { const j = jobs.shift(); if (j) { j(); setTimeout(next, 30); } }; next(); },
  };
};
