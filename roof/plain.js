// The plain page of the roof (no WebGL, or asked for with ?plain): the volleyball match is playable there too.
import { matchPage, ballSounds, harbour } from './matchpage.js';
import { makeSea } from './sea.js';

const box = document.getElementById('match'), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(hover: none)').matches;
let ac = null, to = null, sea = null; const loud = () => { try { const v = localStorage.getItem('soohoo-volume'), k = v !== null && !isNaN(+v) ? +v : 55; return localStorage.getItem('soohoo-volume-muted') === '1' ? 0 : k * k / 5500 * 1.5; } catch (e) { return .8; } };
const A = { get c() { return ac; }, get to() { return to; }, get on() { return !!ac && ac.state === 'running'; }, // the sound begins with the first click into the page of the match
  start() { if (ac) return; try { ac = new AudioContext(); } catch (e) { return; } to = ac.createGain(); to.gain.value = loud(); to.connect(ac.destination); sound.load(); sea = makeSea(ac, to); },
  tone(f, len, v, o = {}) { if (!A.on) return; const t = ac.currentTime + (o.at || 0), n = ac.createOscillator(), g = ac.createGain(); n.type = o.type || 'sine'; n.frequency.setValueAtTime(f, t); if (o.to) n.frequency.exponentialRampToValueAtTime(o.to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + (o.rise || .004)); g.gain.exponentialRampToValueAtTime(.0004, t + len); n.connect(g).connect(to); n.start(t); n.stop(t + len + .05); }, puff() {} }, sound = ballSounds(A);
const page = matchPage({ play: (k, v, x, f) => sound.play(k, v, x, f), view: harbour(), touch, reduce, demo: 0 }); page.box.classList.add('mp--plain'); page.box.addEventListener('pointerdown', A.start); page.box.addEventListener('keydown', A.start); box.append(page.box);
const size = () => page.size(page.box.clientWidth, page.box.clientHeight, Math.min(devicePixelRatio, 1.5)); new ResizeObserver(size).observe(page.box); size();
let seen = false, last = 0; new IntersectionObserver(l => { seen = l.at(-1).isIntersecting; if (!seen && page.state === 'play') page.back(); if (seen) requestAnimationFrame(frame); }).observe(page.box);
function frame(t) { if (!seen) { last = 0; return; } requestAnimationFrame(frame); const dt = last ? Math.min(.05, (t - last) / 1000) : .016; if (!dt) return; last = t; if (sea && A.on) { sea.level(page.state === 'play' ? .7 : 0); sea.tick(); } page.tick(dt); page.draw(dt); }
const typing = e => /^(INPUT|TEXTAREA|SELECT|AUDIO)$/.test(e.target?.tagName || '');
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || typing(e)) return; if (e.key === 'Escape' && page.back()) { e.preventDefault(); return; } if (/^(BUTTON|A)$/.test(document.activeElement?.tagName || '')) return; if (page.key(e, true)) e.preventDefault(); }); addEventListener('keyup', e => page.key(e, false));
document.addEventListener('visibilitychange', () => { if (document.hidden && page.state === 'play') page.back(); });
