// Shooting at the two hoops. Click a ball near one and it comes to your hand: point where it should go, hold, and let go while the bar is in
// the yellow. Nothing helps it in after that. The ball flies, and the ring, the board and the net do what they do (see room-physics.js).
import { thing, ZINC } from './look.js';
import { clamp } from '../js/util.js';

export const RIM = 225, TUBE = 11, FULL = 1.15, SOFTEST = .84, SPAN = .32, SWEET = .5, BANDS = [.105, .075, .055]; // FULL: seconds for the bar to fill; the speed goes from SOFTEST to SOFTEST + SPAN of the right one
const SPOTS = [[-900, 2600], [-1300, 3900], [-2300, 5000]]; // where you stand, from under the ring: closer, further, and the long one from the side

/** what the ball can hit: the board, the neck that holds the ring, and the ring itself, which is round */
export function hoopSolids(phys, V, x, y, wall, z) {
  return [phys.solid(V(x, y + 330, wall + 72), V(540, 380, 12), null, { bounce: .6, mu: .4, what: 'board' }), phys.solid(V(x, y, wall + 136), V(75, 40, 30), null, { bounce: .4, what: 'rim' }), phys.solid(V(x, y, z), V(RIM + TUBE, TUBE, RIM + TUBE), null, { bounce: .52, mu: .35, ring: RIM, tube: TUBE, what: 'rim' })];
}
/** one flight through the air, as the engine works it out; f(x, y, z, t) returns true to stop */
export function flight(p, v, air, f) { let [x, y, z] = [p.x, p.y, p.z], [a, b, c] = [v.x, v.y, v.z]; const h = 1 / 240, k = 1 - air * h; for (let t = 0; t < 4; t += h) { b -= 9810 * h; a *= k; b *= k; c *= k; x += a * h; y += b * h; z += c * h; if (f(x, y, z, t, b)) return; } }
/** the speed that drops the ball into the middle of the ring from p, towards (tx, tz), and the way it leaves the hand */
export function right(p, h, tx, tz, air, out) {
  const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), el = clamp(Math.PI / 4 + Math.atan2(h.y - p.y, d) / 2 + .13, .8, 1.3), c = Math.cos(el), s = Math.sin(el); out.set(dx / d * c, s, dz / d * c);
  let lo = 2000, hi = 14000; const w = out.clone(); for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; let far = 0; flight(p, w.copy(out).multiplyScalar(m), air, (x, y, z, t, vy) => { if (vy < 0 && y <= h.y) { far = Math.hypot(x - p.x, z - p.z); return true; } }); far < d ? lo = m : hi = m; } return (lo + hi) / 2;
}

export function buildCourt(ws, hoops, nearest) {
  const { THREE, phys, camera, canvas } = ws, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), root = document.documentElement, coarse = matchMedia('(pointer: coarse)').matches;
  let b = null, h = null, view = null, phase = '', spot = 0, q = 0, up = true, ax = 0, key = 0, t = 0, since = 0, scored = false, touched = '', row = 0, said = 0, mx = null; const hand = V(), d = V(), f = V(), r = V(), w = V();
  const dots = Array.from({ length: 9 }, (_, i) => { const o = thing(k => k.ball(19 - i * 1.1, 0, 0, 0, ZINC, { m: { amb: 1, glow: 1 } }), ws.scene); o.visible = false; return o; });
  const bar = document.createElement('div'); bar.className = 'ws-power'; bar.setAttribute('aria-hidden', 'true'); bar.innerHTML = '<i></i><b></b>'; canvas.parentElement.append(bar); const mark = bar.lastElementChild;
  const say = (s, n = 0) => { ws.say(s); said = n; }, HOW = coarse ? 'Press and hold, let go in the yellow' : 'Aim at the ring, hold, let go in the yellow';
  const inHand = o => { camera.getWorldDirection(f); r.set(-f.z, 0, f.x).normalize(); return o.copy(camera.position).addScaledVector(f, 980).addScaledVector(r, 60).setY(camera.position.y + f.y * 980 - (camera.aspect < .8 ? 330 : 300)); };
  const sway = () => { const k = Math.hypot(h.x - hand.x, h.z - hand.z) / 4000 * 48; return (Math.sin(t * 1.7) + .5 * Math.sin(t * 2.9 + 1)) * k; }; // nobody's arm is quite still
  function stand() { const [x, z] = SPOTS[spot]; bar.style.setProperty('--a', SWEET - BANDS[spot]); bar.style.setProperty('--h', BANDS[spot] * 2); view = ws.look([h.x + x, 1750, h.z + z], [h.x - 40, camera.aspect < .8 ? 2420 : 2640, h.z], true); }
  function ready() { phase = 'aim'; q = 0; since = 0; b.ghost = true; b.drive = { at: inHand(hand), k: 13, max: 11000, q: null }; phys.wake(b); bar.classList.add('on'); }
  const C = {
    get on() { return !!b; }, get now() { return { b, h, phase, q, ax, spot, row, scored, touched, hand }; },
    take(ball) { h = nearest(ball.p); if (!h) return false; b = ball; b.over = null; row = 0; t = Math.random() * 6; ax = coarse ? 0 : ax; stand(); ready(); root.classList.add('hooping'); canvas.style.cursor = 'crosshair'; say(HOW); ws.wake(); return true; },
    stop() { if (!b) return false; const free = b; b = null; free.ghost = false; if (phase !== 'fly') { free.drive = null; free.v.set(0, 0, 0); phys.refresh(free); } phys.wake(free); phase = ''; view = null; bar.classList.remove('on'); root.classList.remove('hooping'); dots.forEach(o => { o.visible = false; }); canvas.style.cursor = ''; say(''); ws.wake(); return true; },
    aim(e) { if (e.pointerType === 'touch') { if (mx !== null) { ax = clamp(ax + (e.clientX - mx) * 2 * Math.tan(camera.fov * Math.PI / 360) * camera.position.distanceTo(d.set(h.x, h.y, h.z)) / canvas.clientHeight, -900, 900); mx = e.clientX; } return; } const R = ws.rayAt(e), k = (h.z - R.origin.z) / R.direction.z; if (k > 0) ax = clamp(R.origin.x + R.direction.x * k - h.x, -900, 900); },
    down(e) { if (e?.pointerType === 'touch') { mx = e.clientX; ax = (Math.random() < .5 ? -1 : 1) * (90 + Math.random() * 110); } else if (e) C.aim(e); if (phase !== 'aim' || b.p.distanceTo(hand) > 260) return; phase = 'up'; q = 0; up = true; if (/yellow/.test(ws.said)) say(''); ws.wake(); },
    up() { mx = null; if (phase !== 'up') return; if (q < .06 && up) { phase = 'aim'; say(HOW); return; } C.shoot(q, ax + sway()); },
    shoot(power, x) { b.drive = null; b.ghost = false; b.p.copy(inHand(hand)); phys.refresh(b); const s = right(b.p, h, h.x + x, h.z, b.air, d) * (SOFTEST + SPAN * power); b.v.copy(d).multiplyScalar(s); b.w.set(-d.z, 0, d.x).multiplyScalar(14); phys.wake(b); phase = 'fly'; since = 0; scored = false; touched = ''; say(''); bar.classList.remove('on'); ws.snd.bump(.22, 1.3); ws.wake(); },
    key(e, press) { if (!b || ![' ', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return false; if (e.key === ' ') { if (press) { if (!e.repeat) C.down(); } else C.up(); } else key = press ? (e.key === 'ArrowLeft' ? -1 : 1) : 0; return true; },
    /** it went through this ring */
    in(ball, ring) { if (ball !== b || ring !== h) return ''; scored = true; row++; const s = !touched ? 'Swish!' : touched === 'board' ? 'In, off the board' : 'In, off the ring'; return row > 1 ? `${s} ${row} in a row` : s; },
    hit(ball, what) { if (ball === b && phase === 'fly' && what && touched !== 'rim') touched = what; },
    get clean() { return !touched; },
  };
  ws.ticks.push(dt => {
    if (!b) return false; if (ws.focused() !== view) { C.stop(); return true; } t += dt; if (key) ax = clamp(ax + key * dt * 420, -900, 900);
    if (phase === 'fly') { since += dt; const low = b.p.y < h.y - 1500 || b.asleep; if (!scored && since > .5 && b.p.y < h.y - 300 && !said && b.v.y < 0) { row = 0; say(q < SWEET - BANDS[spot] ? 'Short. Hold it a little longer' : q > SWEET + BANDS[spot] ? 'Too hard. Let go a little sooner' : touched ? 'Off the ring' : 'Wide', 1); } if ((low && since > 1.5) || since > 4.2) { if (scored) { spot = (spot + 1) % SPOTS.length; stand(); } said = 0; ready(); say(scored && spot ? 'One step further back' : HOW, 2); } }
    else { inHand(hand); b.drive.at.copy(hand); if (phase === 'up') { q += (up ? dt : -dt) / FULL; if (q >= 1) { q = 1; up = false; } else if (q <= 0) { q = 0; up = true; } } mark.style.transform = `translateY(${(-q * bar.clientHeight).toFixed(1)}px)`; }
    const n = phase === 'up' ? 9 : phase === 'aim' && b.p.distanceTo(hand) < 200 ? 4 : 0; if (n) { const s = right(hand, h, h.x + ax + sway(), h.z, b.air, d) * (phase === 'up' ? SOFTEST + SPAN * q : .92); let i = 0; w.copy(d).multiplyScalar(s); flight(hand, w, b.air, (x, y, z, k) => { if (k >= .07 + i * .042) { dots[i].position.set(x, y, z); i++; } return i >= n; }); } dots.forEach((o, i) => { o.visible = i < n; });
    return true;
  });
  return ws.court = C;
}
