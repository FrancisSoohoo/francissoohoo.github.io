// The small sounds of the workshop. Paper and soft knocks are recordings (Francis's own picks from freesound, credited on
// the sign by the door); only metal and the ratchet are worked out here, because there was no recording for those.
import { warmAudio, out, liveCtx, readyEngines } from '../js/sound.js';
import { foley } from '../js/foley.js';
import { HALL } from './shell.js';
import { clamp } from '../js/util.js';

const PAGES = { turn: [[.05, .92], [1.06, .91], [2.06, 1], [3.15, 1.15], [4.39, 1.02], [5.5, .82]], down: [[6.41, .78], [7.28, .48], [7.85, .56], [8.5, .6]] };
const METAL = { bolt: [[2950, 1], [4720, .7], [7310, .5], [9870, .3]], tool: [[1240, 1], [2870, .8], [4460, .5], [6900, .35]], plate: [[620, 1], [1390, .8], [2460, .6], [3980, .35]] }, DECAY = { bolt: .09, tool: .22, plate: .34 };
const STREET = -120, WALLS_Z = [-7475, -12475, -17475, -21475], step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function buildSound(ws) {
  let pages = null, bumps = null, nets = null, noise = null; const get = u => fetch(u).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null), last = {}; let asked = false;
  // every recording is fetched and unpacked while you stand still at the front door, or else on the first click
  function ready() { if (asked) return; const c = warmAudio(); if (!c) return; asked = true; [get('pulsync/visualiser/audio/room.mp3'), get('workshop/audio/bumps.mp3'), get('workshop/audio/net.mp3')].forEach((f, i) => f.then(b => b && c.decodeAudioData(b)).then(b => { if (i === 2) nets = b; else if (i) bumps = b; else pages = b; }).catch(() => { })); feet.warm(c); readyEngines(); }
  addEventListener('pointerdown', () => setTimeout(ready, 60), { once: true, capture: true });
  // how loud something at p is from where you stand, and how muffled (cut-off in Hz)
  function ear(p) {
    const c = ws.camera.position, d = p.distanceTo(c), lo = Math.min(p.z, c.z), hi = Math.max(p.z, c.z), yours = z => step(0, 1000, Math.abs(c.z - z)); let g = 1.5 / (1 + (d / 3300) ** 2), lp = 20000 / (1 + (d / 8000) ** 2);
    for (const z of WALLS_Z) if (lo < z && hi > z) { const k = yours(z); g *= 1 - .7 * k; lp *= 1 - .8 * k; } // half-open sections: past the end of the wall it drops away
    if (lo < STREET && hi > STREET) { const k = yours(STREET), o = ws.shell.door.open || 0; g *= 1 - (.985 - .5 * o) * k; lp *= 1 - (.93 - .4 * o) * k; }
    if (lo < HALL.back) { const o = ws.shell.exit.open || 0; g *= .05 + .5 * o; lp *= .1 + .5 * o; }
    return { g: Math.min(1, g), lp: clamp(lp, 180, 20000) };
  }
  // a place for something that keeps sounding: connect to node(), and it follows you round
  const spots = []; function spot(p) { const s = { p, g: null, node(c) { if (!s.g) { s.g = c.createGain(); s.f = c.createBiquadFilter(); s.f.type = 'lowpass'; s.f.Q.value = .3; const e = ear(p); s.g.gain.value = e.g; s.f.frequency.value = e.lp; s.f.connect(s.g).connect(out()); } return s.f; }, get heard() { return ear(p).g > .01; } }; spots.push(s); return s; }
  const V = ws.camera.position.clone(), here = p => p ? ear(Array.isArray(p) ? V.set(...p) : p) : { g: 1, lp: 0 };
  function play(buf, at, len, vol, rate = 1, lp = 0) { const c = liveCtx(); if (!c || !buf || vol < .004) return; const n = c.createBufferSource(), g = c.createGain(); n.buffer = buf; n.playbackRate.value = rate; g.gain.value = vol; if (lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; n.connect(f).connect(g); } else n.connect(g); g.connect(out()); n.start(0, at, len); }
  const any = (k, n) => { let i; do i = Math.random() * n | 0; while (n > 1 && i === last[k]); return last[k] = i; };
  const bump = (vol, rate = 1, lp = 0) => play(bumps, any('b', 7) * .5, .46, vol, rate, lp);
  function hiss() { const c = liveCtx(); if (noise || !c) return noise; noise = c.createBuffer(1, c.sampleRate * .2, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return noise; }
  const feet = foley(() => { const c = liveCtx(); return c && { c, to: out() }; });
  const S = {
    ear, spot, feet, ready, step(dt) { const c = liveCtx(); if (!c) return; for (const s of spots) if (s.g) { const e = ear(s.p); s.g.gain.setTargetAtTime(e.g, c.currentTime, .05); s.f.frequency.setTargetAtTime(e.lp, c.currentTime, .05); } },
    door(kind, vol, p, o = {}) { const e = here(p); feet.play(kind, vol * e.g, { ...o, lp: Math.min(o.lp || 9e4, e.lp || 9e4) }); },
    paper(k = 'turn', vol = .5) { const l = PAGES[k]; play(pages, ...l[any(k, l.length)], vol); }, bump,
    tick(vol = .4, f = 0) { const c = liveCtx(); if (!c) return; const t = c.currentTime, g = c.createGain(); g.connect(out()); if (f) { const o = c.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(.045 * vol, t); g.gain.exponentialRampToValueAtTime(.0004, t + .08); o.connect(g); o.start(t); o.stop(t + .09); return; } const n = c.createBufferSource(), b = c.createBiquadFilter(); n.buffer = hiss(); b.type = 'bandpass'; b.frequency.value = 2300 + Math.random() * 900; b.Q.value = 1.6; g.gain.setValueAtTime(.34 * vol, t); g.gain.exponentialRampToValueAtTime(.0004, t + .012 + vol * .03); n.connect(b).connect(g); n.start(t, Math.random() * .1, .06); },
    clink(kind, vol) { const c = liveCtx(); if (!c || vol < .01) return; const t = c.currentTime, k = .94 + Math.random() * .12; for (const [f, a] of METAL[kind]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * k * (1 + (Math.random() - .5) * .01); g.gain.setValueAtTime(a * vol * .1, t); g.gain.exponentialRampToValueAtTime(.0002, t + DECAY[kind] * (.5 + 900 / f)); o.connect(g).connect(out()); o.start(t); o.stop(t + DECAY[kind] * 3); } S.tick(vol * .7); },
    bell(p) { const c = liveCtx(); if (!c) return; const e = here(p), m = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.min(7000, e.lp || 7000); m.gain.value = .3 * e.g; m.connect(f).connect(out()); // ding, dong: two struck bars
      [[0, 659.3], [.46, 523.3]].forEach(([w, q]) => { const t = c.currentTime + w; for (const [k, a, d] of [[1, .8, 1.7], [2.76, .3, .5], [5.4, .12, .2], [1.004, .3, 1.5]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = q * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + .003); g.gain.exponentialRampToValueAtTime(.0004, t + d); o.connect(g).connect(m); o.start(t); o.stop(t + d + .05); } }); },
    // a ball at the hoop: through the net (eight takes of a real one), on the ring (a hollow steel hoop, two notes that beat), on the board (thick and dull)
    net(vol = .8, rate = 1) { play(nets, any('n', 8) * .5, .48, vol, rate * (.97 + Math.random() * .06)); },
    rim(k) { const c = liveCtx(); if (!c || k < .01) return; const t = c.currentTime, m = .97 + Math.random() * .06; for (const [f, a, d] of [[318, .8, .34], [331, .65, .3], [742, .6, .26], [1187, .5, .2], [1910, .34, .13], [2860, .22, .08], [4300, .12, .04]]) { const o = c.createOscillator(), g = c.createGain(); o.type = f < 400 ? 'triangle' : 'sine'; o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * k * .24, t + .002); g.gain.exponentialRampToValueAtTime(.0002, t + d * (.6 + .5 * k)); o.connect(g).connect(out()); o.start(t); o.stop(t + d * 1.3); } bump(k * .6, 1.15 + Math.random() * .1); S.tick(k * .6); },
    board(k) { const c = liveCtx(); if (!c || k < .01) return; const t = c.currentTime; for (const [f, a, d] of [[126, 1, .16], [203, .7, .12], [418, .3, .06]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f * 1.12, t); o.frequency.exponentialRampToValueAtTime(f, t + .05); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * k * .42, t + .003); g.gain.exponentialRampToValueAtTime(.0002, t + d); o.connect(g).connect(out()); o.start(t); o.stop(t + d * 1.2); } bump(k * .95, .86 + Math.random() * .06, 2400); },
    click() { bump(.16, 3.1); S.tick(.5); }, // a rocker switch
  };
  ws.onHit = (a, b, v) => { // what it is made of, how hard it landed, how far away you are
    const k = clamp(v / 3200, .03, 1) ** 1.2 * ear(a.p).g; if (METAL[a.mat]) { S.clink(a.mat, k); if (a.mat !== 'bolt') bump(k * .3, 1.8, 900); } else if (a.mat === 'ball') bump(k * 1.1, .95 + Math.random() * .1); else if (a.mat === 'card' || a.mat === 'paper') play(pages, PAGES.down[1][0], .2, k * .5, 1.2); else if (a.mat === 'plastic') bump(k * .7, 1.9 + Math.random() * .3); else bump(k * .85, 1.45 + Math.random() * .2, 2600);
  };
  ws.tick = S.tick; ws.snd = S; return S;
}
