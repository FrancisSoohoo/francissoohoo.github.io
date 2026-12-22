// The small sounds of the workshop. Paper and soft knocks are recordings (Francis's own picks from freesound, credited on
// the sign by the door); only metal and the ratchet are worked out here, because there was no recording for those.
import { audioCtx, out, liveCtx } from '../js/sound.js';
import { clamp } from '../js/util.js';

const PAGES = { turn: [[.05, .92], [1.06, .91], [2.06, 1], [3.15, 1.15], [4.39, 1.02], [5.5, .82]], down: [[6.41, .78], [7.28, .48], [7.85, .56], [8.5, .6]] };
const METAL = { bolt: [[2950, 1], [4720, .7], [7310, .5], [9870, .3]], tool: [[1240, 1], [2870, .8], [4460, .5], [6900, .35]], plate: [[620, 1], [1390, .8], [2460, .6], [3980, .35]] }, DECAY = { bolt: .09, tool: .22, plate: .34 };
export function buildSound(ws) {
  let pages = null, bumps = null, noise = null; const get = u => fetch(u).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null), files = [get('pulsync/visualiser/audio/room.mp3'), get('workshop/audio/bumps.mp3')], last = {};
  addEventListener('pointerdown', () => { const c = audioCtx(); if (c) files.forEach((f, i) => f.then(b => b && c.decodeAudioData(b)).then(b => { if (i) bumps = b; else pages = b; }).catch(() => { })); }, { once: true, capture: true });
  function play(buf, at, len, vol, rate = 1, lp = 0) { const c = liveCtx(); if (!c || !buf || vol < .004) return; const n = c.createBufferSource(), g = c.createGain(); n.buffer = buf; n.playbackRate.value = rate; g.gain.value = vol; if (lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; n.connect(f).connect(g); } else n.connect(g); g.connect(out()); n.start(0, at, len); }
  const any = (k, n) => { let i; do i = Math.random() * n | 0; while (n > 1 && i === last[k]); return last[k] = i; };
  const bump = (vol, rate = 1, lp = 0) => play(bumps, any('b', 7) * .5, .46, vol, rate, lp);
  function hiss() { const c = liveCtx(); if (noise || !c) return noise; noise = c.createBuffer(1, c.sampleRate * .2, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return noise; }
  const S = {
    paper(k = 'turn', vol = .5) { const l = PAGES[k]; play(pages, ...l[any(k, l.length)], vol); }, bump,
    tick(vol = .4, f = 0) { const c = liveCtx(); if (!c) return; const t = c.currentTime, g = c.createGain(); g.connect(out()); if (f) { const o = c.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(.045 * vol, t); g.gain.exponentialRampToValueAtTime(.0004, t + .08); o.connect(g); o.start(t); o.stop(t + .09); return; } const n = c.createBufferSource(), b = c.createBiquadFilter(); n.buffer = hiss(); b.type = 'bandpass'; b.frequency.value = 2300 + Math.random() * 900; b.Q.value = 1.6; g.gain.setValueAtTime(.34 * vol, t); g.gain.exponentialRampToValueAtTime(.0004, t + .012 + vol * .03); n.connect(b).connect(g); n.start(t, Math.random() * .1, .06); },
    clink(kind, vol) { const c = liveCtx(); if (!c || vol < .01) return; const t = c.currentTime, k = .94 + Math.random() * .12; for (const [f, a] of METAL[kind]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * k * (1 + (Math.random() - .5) * .01); g.gain.setValueAtTime(a * vol * .1, t); g.gain.exponentialRampToValueAtTime(.0002, t + DECAY[kind] * (.5 + 900 / f)); o.connect(g).connect(out()); o.start(t); o.stop(t + DECAY[kind] * 3); } S.tick(vol * .7); },
    click() { bump(.16, 3.1); S.tick(.5); }, // a rocker switch
  };
  ws.onHit = (a, b, v) => { // what it is made of, how hard it landed, how far away you are
    const far = clamp(1 - (a.p.distanceTo(ws.camera.position) - 1500) / 9000, .08, 1), k = clamp(v / 3200, .03, 1) ** 1.2 * far; if (METAL[a.mat]) { S.clink(a.mat, k); if (a.mat !== 'bolt') bump(k * .3, 1.8, 900); } else if (a.mat === 'ball') bump(k * 1.1, .95 + Math.random() * .1); else if (a.mat === 'card' || a.mat === 'paper') play(pages, PAGES.down[1][0], .2, k * .5, 1.2); else if (a.mat === 'plastic') bump(k * .7, 1.9 + Math.random() * .3); else bump(k * .85, 1.45 + Math.random() * .2, 2600);
  };
  ws.tick = S.tick; ws.snd = S; return S;
}
