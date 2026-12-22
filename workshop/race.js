// The big table in the last bay: pick a real circuit and a car at the desk, then drive it there on the table. The camera
// drops in behind the car; nothing opens in front of the room. One rival, a proper start, and a forecast of your next lap.
import * as THREE from 'three';
import { thing, print, ext, shape, LINE, FINE, PAPER, INK, GREY, RULE, ZINC, OAK } from './look.js';
import { CIRCUITS, MODEL, buildModel } from './circuits.js';
import { panel, button } from './panel.js';
import { clamp, lerp, reduced, coarse } from '../js/util.js';
import { EngineSound } from '../js/sound.js';

const PI = Math.PI, TX = -1900, TZ = -24650, TW = 4400, TD = 3000, TY = 780, U = 7.2; // U: mm on the table for one metre at the car's own scale
const near = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
/* grip and pull in m/s², gears by their top speed in m/s, and how quickly the nose comes round */
export const CARS = [
  { id: 'six', name: 'Flat-six', zh: '水平對臥六缸', note: 'engine at the back, turns in fast', grip: 25, pull: 13, power: 262, drag: .00108, turn: 12, tail: .82, red: 7600, idle: 1050, gears: [14, 22, 31, 40, 49, 58, 66], gain: .4 },
  { id: 'v8', name: 'V8', zh: 'V8 引擎', note: 'more pull, wants to slide', grip: 23, pull: 14.5, power: 300, drag: .00112, turn: 9, tail: .66, red: 6500, idle: 800, gears: [15, 24, 33, 43, 53, 63, 72], gain: .46 },
];
/* Holt's method, the one in the lap forecaster: level and trend from the laps so far, one lap ahead */
function forecast(T, a = .5, b = .3) { if (T.length < 2) return null; let l = T[1], d = T[1] - T[0]; for (let i = 2; i < T.length; i++) { const n = a * T[i] + (1 - a) * (l + d); d = b * (n - l) + (1 - b) * d; l = n; } return l + clamp(d, -3, 3); }
const clock = t => `${t / 60 | 0}:${(t % 60).toFixed(2).padStart(5, '0')}`;

/* ---------- two cars, drawn ten times too big and shown at a tenth ---------- */
function carShape(kind, parent) {
  const g = new THREE.Group(), front = [], six = kind === 'six'; g.rotation.order = 'YXZ'; g.scale.setScalar(.1); parent.add(g);
  const o = { cast: false }, body = six ? ZINC : PAPER, m = { ...o, m: { amb: .45, glow: 1 } }, bev = { bevelEnabled: true, bevelSize: 6, bevelThickness: 8, bevelSegments: 2 };
  thing(b => { b.cast = false;
    b.geo(ext(shape(six ? [[-160, 18], [-168, 44], [-156, 62], [-96, 70], [60, 68], [128, 58], [162, 40], [166, 20]] : [[-162, 18], [-168, 52], [-158, 72], [-100, 77], [40, 75], [150, 67], [170, 48], [170, 18]]), 122, bev), [0, 0, 0], body, { ...m, thr: 40 });
    b.geo(ext(shape(six ? [[-142, 64], [-66, 92], [-12, 101], [34, 94], [86, 66]] : [[-128, 74], [-84, 102], [-6, 107], [34, 74]]), 92, bev), [0, 0, 0], INK, { ...o, thr: 40 });
    b.geo(ext(shape(six ? [[-62, 93], [-12, 103], [26, 97], [20, 101], [-12, 107], [-60, 98]] : [[-82, 103], [-8, 109], [2, 104], [0, 110], [-8, 113], [-80, 108]]), 88), [0, 0, 0], body, { ...m, line: FINE });
    for (const [x, z] of [[-104, 58], [-104, -58], [104, 58], [104, -58]]) { b.cyl(39, 39, 34, x, 33, z * 1.02, INK, { ...o, r: [PI / 2, 0, 0], n: 22, line: 0 }); if (x < 0) { b.cyl(32, 32, 27, x, 31, z * 1.13, INK, { ...o, r: [PI / 2, 0, 0], n: 20, line: FINE }); b.cyl(18, 18, 29, x, 31, z * 1.13, RULE, { ...o, r: [PI / 2, 0, 0], n: 12, line: 0 }); } }
    b.box(6, 13, 124, -170, 54, 0, INK, { ...o, line: 0 }); if (six) b.box(4, 6, 116, -172, 55, 0, ZINC, { ...o, line: 0, m: { amb: 1, glow: 1 } }); else for (const z of [-46, -28, 28, 46]) b.cyl(6, 6, 6, -172, 55, z, ZINC, { ...o, r: [0, 0, PI / 2], n: 12, line: 0, m: { amb: 1, glow: 1 } }); // tail lamps
    b.box(12, 20, 118, -166, 25, 0, GREY, { ...o, line: FINE }); for (const z of six ? [-12, 12] : [-52, -38, 38, 52]) b.cyl(6, 6, 14, -174, 24, z, RULE, { ...o, r: [0, 0, PI / 2], n: 10, line: FINE });
    for (const z of [-44, 44]) b.box(7, six ? 34 : 26, 5, -140, six ? 90 : 90, z, INK, { ...o, line: 0 }); b.box(38, 5, 148, -146, six ? 108 : 104, 0, INK, o); for (const z of [-75, 75]) b.box(46, 24, 4, -146, six ? 102 : 98, z, body, { ...m, line: FINE }); // wing
    if (six) for (const z of [-46, 46]) b.cyl(13, 13, 14, 146, 54, z, PAPER, { ...o, r: [0, 0, PI / 2 - .5], n: 16, line: FINE }); else { b.box(8, 26, 86, 170, 42, 0, INK, { ...o, line: FINE }); for (const z of [-54, 54]) b.box(12, 12, 24, 166, 58, z, ZINC, { ...o, line: FINE, m: { amb: 1, glow: 1 } }); for (const z of [-14, 14]) { b.box(178, 2, 14, 92, 72, z, INK, { ...o, line: 0, r: [0, 0, -.06] }); b.box(70, 2, 14, -44, 112, z, INK, { ...o, line: 0 }); } }
    b.box(20, 4, 150, 160, 16, 0, INK, { ...o, line: 0 }); for (const z of [-70, 70]) { b.box(12, 9, 14, 44, 84, z, body, { ...m, line: FINE }); b.box(150, 12, 4, 0, 20, z * .98, INK, { ...o, line: 0 }); b.cyl(19, 19, 1.4, -6, 50, z * 1.0, PAPER, { ...o, r: [PI / 2, 0, 0], n: 20, line: FINE }); b.box(5, 20, 1, -6, 50, z * 1.02, INK, { ...o, line: 0 }); }
  }, g);
  for (const z of [-66, 66]) { const w = new THREE.Group(); w.position.set(104, 31, z); g.add(w); thing(b => { b.cyl(32, 32, 27, 0, 0, 0, INK, { ...o, r: [PI / 2, 0, 0], n: 20, line: FINE }); b.cyl(18, 18, 29, 0, 0, 0, RULE, { ...o, r: [PI / 2, 0, 0], n: 12, line: 0 }); }, w); front.push(w); }
  return { g, front };
}

export function buildRace(ws) {
  const S = ws.still, hall = new THREE.Group(); hall.position.set(TX, TY + MODEL.UP, TZ); ws.scene.add(hall);
  S.at([TX, 0, TZ], [0, 0, 0], b => { b.box(TW, 60, TD, 0, TY - 30, 0, OAK, { m: { amb: .45 } }); b.box(TW - 60, 120, TD - 60, 0, TY - 120, 0, PAPER, { line: FINE }); for (const x of [-1, 0, 1]) for (const z of [-1, 1]) b.box(90, TY - 180, 90, x * (TW / 2 - 130), (TY - 180) / 2, z * (TD / 2 - 130), RULE); for (const z of [-1, 1]) b.box(TW - 260, 50, 50, 0, 200, z * (TD / 2 - 130), RULE, { line: FINE }); });
  ws.solid([TX, TY - 90, TZ], [TW / 2, 90, TD / 2]); for (const x of [-1, 0, 1]) for (const z of [-1, 1]) ws.solid([TX + x * (TW / 2 - 130), (TY - 180) / 2, TZ + z * (TD / 2 - 130)], [45, (TY - 180) / 2, 45]);
  const $ = q => document.querySelector(q), hud = $('#race'), q = s => hud?.querySelector(s), keys = {}, F = new THREE.Vector3(), camP = new THREE.Vector3(), camT = new THREE.Vector3(), models = {};
  const shapes = CARS.map(c => carShape(c.id, hall)), ears = new THREE.Vector3(TX, TY, TZ), spot = ws.snd.spot(ears), snd = CARS.map(c => new EngineSound(c.id, { gain: c.gain, to: c0 => spot.node(c0) })); for (const s of shapes) s.g.visible = false;
  let at = 0, kind = 0, M = null, L = null, on = false, rise = 1, next = null, near0 = false, view = 0;

  /* ---------- the model on the table ---------- */
  const get = i => models[i] ||= buildModel(CIRCUITS[i]);
  function show(i) { if (M) hall.remove(M.G); at = i; M = get(i); L = M.L; hall.add(M.G); prepare(L); me.i = L.n - 9; reset(); drawMap(); for (const s of shapes) s.g.visible = true; ws.wake(); mark(); }
  function pick(i) { i = (i + CIRCUITS.length) % CIRCUITS.length; if (on) stop(); if (i === at && M) return; at = i; mark(); ws.snd.paper('turn', .5); if (reduced || !M) { show(i); return; } next = i; ws.wake(); } // the old one sinks into the table, the new one comes up
  // how fast each part of the road can be taken, and the side of the road that suits it
  function prepare(L) {
    if (L.v) return; const n = L.n, ds = L.ds / U, k = L.P.map(p => p.k * U), m = r => k.map((_, i) => { let t = 0; for (let j = -r; j <= r; j++) t += k[(i + j + n) % n]; return t / (2 * r + 1); }), a = m(5), wide = m(16);
    L.v = a.map(x => Math.min(60, Math.sqrt(21 / Math.max(1e-4, Math.abs(x))))); for (let r = 0; r < 2; r++) { for (let i = n - 1; i >= 0; i--) L.v[i] = Math.min(L.v[i], Math.sqrt(L.v[(i + 1) % n] ** 2 + 2 * 19 * ds)); for (let i = 0; i < n; i++) L.v[i] = Math.min(L.v[i], Math.sqrt(L.v[(i + n - 1) % n] ** 2 + 2 * 9 * ds)); }
    L.o = L.P.map((p, i) => { const w = Math.min(p.hl, p.hr) - 11; return clamp(wide[i] * 620, -w, w); }); { const o = L.o.slice(); for (let i = 0; i < n; i++) { let t = 0; for (let j = -14; j <= 14; j++) t += o[(i + j + n) % n]; L.o[i] = t / 29; } }
  }
  /* ---------- the two cars ---------- */
  const me = { x: 0, z: 0, a: 0, vx: 0, vy: 0, r: 0, i: 0, off: 0, st: 0, thr: 0, brk: 0, gear: 0, rpm: 900, cut: 0, lap: 0, y: 0, hit: 0, rough: 0 }, foe = { s: 0, o: 0, v: 0, lap: 0, push: 0, rpm: 900 }, demo = { s: 0, o: 0, v: 0, lap: 0, push: 0 };
  const laps = []; let phase = 'idle', t0 = 0, lit = 0, hold = 0, time = 0, half = false, best = null, said = 0;
  function reset() { foe.s = 40; demo.s = L.n - 30; for (const c of [foe, demo]) { c.v = 0; c.o = 0; c.push = 0; c.lap = 0; } }
  function drone(c, h, pace) { const i = c.s | 0, want = L.v[i] * pace, n = L.n; c.v += clamp(want - c.v, -26 * h, 11 * h); c.s += c.v * U * h / L.ds; if (c.s >= n) { c.s -= n; c.lap++; } c.push *= Math.exp(-h * 1.6); c.o += (clamp(L.o[c.s | 0] + c.push, -L.P[c.s | 0].hl + 8, L.P[c.s | 0].hr - 8) - c.o) * (1 - Math.exp(-h * 3)); }
  function put(sh, x, z, a, p, off, steer = 0, roll = 0, dive = 0) { const w = L.w(p.i + 2), y = p.y + p.b * off, up = Math.atan2(w.y - p.y, L.ds * 2) * Math.cos(near(a, Math.atan2(p.tz, p.tx))); sh.g.position.set(x, y + .4, z); sh.g.rotation.set(Math.atan(-p.b) * -1 + roll, -a, up + dive); for (const w of sh.front) w.rotation.y = -steer; return y; }
  function ride(sh, c) { const n = L.n, i = c.s | 0, f = c.s - i, p = L.P[i % n], w = L.P[(i + 1) % n], x = lerp(p.x + p.rx * c.o, w.x + w.rx * c.o, f), z = lerp(p.z + p.rz * c.o, w.z + w.rz * c.o, f), e = L.w(i + 5), o = L.o[(i + 5) % n] + c.push; put(sh, x, z, Math.atan2(e.z + e.rz * o - z, e.x + e.rx * o - x), p, c.o); c.x = x; c.z = z; }
  function locate() { let m = 1e9, o = me.i; for (let j = -14; j <= 22; j++) { const p = L.w(me.i + j), d = (p.x - me.x) ** 2 + (p.z - me.z) ** 2; if (d < m) { m = d; o = p.i; } } me.i = o; const p = L.P[o]; me.off = (me.x - p.x) * p.rx + (me.z - p.z) * p.rz; return p; }
  function grid() { const p = L.P[L.n - 9]; Object.assign(me, { x: p.x + p.rx * 9, z: p.z + p.rz * 9, a: Math.atan2(p.tz, p.tx), vx: 0, vy: 0, r: 0, i: p.i, st: 0, gear: 0, lap: 0, hit: 0, thr: 0, brk: 0 }); foe.s = L.n - 6; foe.o = -9; foe.v = 0; foe.push = 0; foe.lap = 0; time = 0; half = false; camA = me.a; }
  function back2() { const p = L.P[me.i]; me.x = p.x; me.z = p.z; me.a = Math.atan2(p.tz, p.tx); me.vx = me.vy = me.r = 0; }
  // one small step of driving: the nose turns as fast as the front tyres allow, and the car follows as fast as all four can pull it
  function drive(h) {
    const C = CARS[kind], p = locate(), side = me.off > 0 ? p.hr : p.hl, room = me.off > 0 ? p.r : p.l, out = Math.abs(me.off) - side, soft = out > 5, v = Math.hypot(me.vx, me.vy), go = phase !== 'lights';
    const want = (keys.right ? 1 : 0) - (keys.left ? 1 : 0); me.st += clamp(want - me.st, -h * (want ? 5.5 : 8), h * (want ? 5.5 : 8)); me.thr += clamp((keys.up ? 1 : 0) - me.thr, -h * 9, h * 6); me.brk += clamp((keys.down ? 1 : 0) - me.brk, -h * 12, h * 9);
    const top = C.gears[me.gear], turn = clamp(Math.abs(me.vx) / top, 0, 1.03) * C.red, hang = go ? me.thr * 3200 * clamp(1 - me.vx / 9, 0, 1) : me.thr * C.red * .82; me.rpm += (Math.max(C.idle + hang, turn) - me.rpm) * (1 - Math.exp(-h * (go ? 22 : 5)));
    if (go && me.cut <= 0) { if (me.vx > top * .97 && me.gear < C.gears.length - 1) { me.gear++; me.cut = .1; snd[kind].cut(.08); } else if (me.gear && me.vx < C.gears[me.gear - 1] * .7) { me.gear--; me.cut = .06; snd[kind].cut(.03); } } me.cut -= h;
    const grip = C.grip * (soft ? .5 : 1) * (1 + v * v / 9000); let ax = 0; if (go) { if (me.thr && me.cut <= 0) ax += me.thr * Math.min(C.pull * (soft ? .55 : 1), C.power / Math.max(4, me.vx)) * 1; if (me.brk) ax -= me.vx > .5 ? me.brk * grip * 1.05 : me.vx > -7 ? me.brk * 7 : 0; if (keys.hand && me.vx > .5) ax -= 7; } ax -= C.drag * me.vx * Math.abs(me.vx) + (me.thr ? 0 : 2.2) * clamp(me.vx, -1, 1) + (soft ? me.vx * .32 : 0);
    const lock = .52 / (1 + (me.vx / 27) ** 2), most = 1.1 * grip / Math.max(3, v), yaw = clamp(me.vx * Math.tan(me.st * lock) / 2.6, -most, most) * (keys.hand ? 1.35 : 1); me.r += (yaw - me.r) * (1 - Math.exp(-h * (keys.hand ? 6 : C.turn))); const d = me.r * h, c = Math.cos(d), s = Math.sin(d); me.a += d; const vx = me.vx * c + me.vy * s, vy = me.vy * c - me.vx * s; me.vx = vx + ax * h;
    const push = Math.max(0, ax) * C.tail, hold = Math.sqrt(Math.max((grip * .3) ** 2, grip * grip - push * push * 1.6)) * (keys.hand ? .36 : 1), slip = clamp(-vy, -hold * h, hold * h); me.vy = vy + slip; if (Math.abs(vy) > hold * h * 1.5) me.vx -= Math.sign(me.vx) * Math.min(Math.abs(me.vx), h * 3.2); if (!me.thr && !me.brk && Math.abs(me.vx) < .3) me.vx *= .9;
    const ca = Math.cos(me.a), sa = Math.sin(me.a); me.x += (me.vx * ca - me.vy * sa) * U * h; me.z += (me.vx * sa + me.vy * ca) * U * h; me.rough = out > -1 && !soft && Math.abs(p.k) * L.hw > .11 ? 1 : soft ? .6 : 0;
    // the barrier gives back a little and takes the rest
    { const p = locate(), sg = Math.sign(me.off) || 1, lim = Math.max(4, (sg > 0 ? p.r : p.l) - 8), over = Math.abs(me.off) - lim; if (over > 0) { me.x -= p.rx * sg * over; me.z -= p.rz * sg * over; let wx = me.vx * ca - me.vy * sa, wz = me.vx * sa + me.vy * ca; const vn = (wx * p.rx + wz * p.rz) * sg; if (vn > 0) { wx -= p.rx * sg * vn * 1.3; wz -= p.rz * sg * vn * 1.3; const f = 1 - clamp(vn / 40, .01, .4); wx *= f; wz *= f; me.vx = wx * ca + wz * sa; me.vy = -wx * sa + wz * ca; const along = Math.atan2(p.tz, p.tx); me.a += near(me.vx >= 0 ? along : along + PI, me.a) * clamp(vn * .03, .02, .3) * (Math.abs(near(along, me.a)) < 1.3 ? 1 : 0); if (vn > 2.5) { me.hit = Math.max(me.hit, vn); } } } }
    // the other car: whichever way they overlap least, they part, and swap what speed they brought
    if (foe.x !== undefined) { const dx = (foe.x - me.x), dz = foe.z - me.z, f = dx * ca + dz * sa, l = -dx * sa + dz * ca; if (Math.abs(f) < 32 && Math.abs(l) < 15) { if (15 - Math.abs(l) < 32 - Math.abs(f)) { const k = 15 - Math.abs(l), sg = Math.sign(l) || 1; me.x += sa * sg * k * .5; me.z -= ca * sg * k * .5; foe.push += sg * k * 1.4; me.vy -= sg * 1.2; } else { const sg = Math.sign(f) || 1, k = 32 - Math.abs(f), a = me.vx, b = foe.v; me.x -= ca * sg * k; me.z -= sa * sg * k; if ((a - b) * sg > 0) { me.vx = lerp(a, b, .75); foe.v = lerp(b, a, .75); if (Math.abs(a - b) > 3) me.hit = Math.max(me.hit, Math.abs(a - b) * .6); } } } }
    wedged = phase === 'race' && Math.abs(me.vx) < 1.5 && (keys.up || keys.down) ? wedged + h : 0; if (wedged > 1.5) { wedged = 0; back2(); flash('Back on the road', 1200); } // nose against the wall: put the car back
    if (phase === 'race') { time += h; const i = me.i, n = L.n; if (i > n * .45 && i < n * .6) half = true; if (me.was > n - 80 && i < 80) { if (me.lap === 0) { me.lap = 1; } else if (half) done(); half = false; } else if (me.was < 80 && i > n - 80 && me.lap) half = false; me.was = i; }
  }
  function done() { const t = time - t0; t0 = time; laps.push(t); me.lap++; const pb = best === null || t < best; if (pb) best = t; flash(`${clock(t)}${pb && laps.length > 1 ? '  best yet' : ''}`); const f = forecast(laps); if (q('.next')) { q('.last').textContent = clock(t); q('.best').textContent = clock(best); q('.next').textContent = f ? clock(f) : 'one more lap'; } }
  const flash = (t, ms = 2200) => { const m = q('.race-msg'); if (!m) return; m.textContent = t; m.classList.add('on'); said = performance.now() + ms; };

  /* ---------- start, stop, and each frame ---------- */
  function start() {
    if (on) return; if (!M) show(at); if (next !== null) { rise = 1; show(next); next = null; hall.scale.y = 1; } on = true; ws.track.drive(false); for (const k in keys) keys[k] = false; laps.length = 0; best = null; for (const [s, t] of [['.last', '–'], ['.best', '–'], ['.next', 'after two laps']]) if (q(s)) q(s).textContent = t; snd.forEach(s => s.build()); ws.canvas.focus({ preventScroll: true }); grid(); lights(); ws.chase(chase); document.documentElement.classList.add('driving', 'racing'); mark(); ws.say('');
    if (hud) { hud.hidden = false; q('.race-name').textContent = CIRCUITS[at].full; q('.race-zh').textContent = CIRCUITS[at].zh; }
  }
  function lights() { phase = 'lights'; t0 = 0; lit = 0; hold = 5 * .75 + .5 + Math.random() * 1.6; time = 0; me.was = L.n - 9; hud?.classList.remove('go'); q('.race-lights')?.classList.add('on'); q('.race-lights')?.querySelectorAll('i').forEach(e => e.classList.remove('on')); flash('Wait for the lights to go out', 5e3); }
  function stop(quiet) { if (!on) return; on = false; phase = 'idle'; for (const k in keys) keys[k] = false; snd.forEach(s => { s.update(0, 0, 'off'); s.stopNow(); }); ws.lights?.(0); ws.chase(null); document.documentElement.classList.remove('driving', 'racing'); if (hud) hud.hidden = true; demo.s = me.i; demo.v = Math.max(0, me.vx); demo.o = me.off; mark(); if (!quiet) ws.enter(table, new THREE.Vector3(TX, TY, TZ)); }
  let camA = 0, lastSec = '';
  function step(dt, close) {
    near0 = close; if (!close && !on) return false; if (!M) show(at);
    if (next !== null || rise < 1) { if (next !== null) { rise -= dt * 3.4; if (rise <= .02) { show(next); next = null; rise = .02; } } else rise = Math.min(1, rise + dt * 2.6); hall.scale.y = Math.max(.02, rise); }
    if (!on) { if (reduced) { ride(shapes[kind], demo); ride(shapes[1 - kind], foe); return M.step(0) && false; } drone(demo, dt, .6); drone(foe, dt, .57); ride(shapes[kind], demo); ride(shapes[1 - kind], foe); M.step(dt); return true; }
    if (phase === 'lights') { t0 += dt; const n = clamp(Math.floor((t0 - .5) / .75) + 1, 0, 5); if (n > lit) { lit = n; q('.race-lights')?.children[n - 1]?.classList.add('on'); ws.lights?.(n); ws.snd.click(); } if (t0 > hold + .5) { phase = 'race'; t0 = 0; time = 0; q('.race-lights')?.classList.remove('on'); ws.lights?.(0); flash('Go!', 900); } }
    const N = Math.max(1, Math.ceil(dt * 120)), h = dt / N; for (let i = 0; i < N; i++) { if (phase === 'race') { const gap = (foe.lap - me.lap + 1) * L.n + foe.s - me.i, g = ((gap % L.n) + L.n * 1.5) % L.n - L.n / 2; drone(foe, h, g > 60 ? .8 : g < -90 ? 1.04 : .93); } ride(shapes[1 - kind], foe); drive(h); }
    const p = L.P[me.i], C = CARS[kind]; me.y = put(shapes[kind], me.x, me.z, me.a, p, me.off, me.st * .42, clamp(me.vx * me.r * .0022, -.06, .06), clamp((me.brk - me.thr) * -.018, -.03, .03)); if (me.rough && me.vx > 4 && !reduced) shapes[kind].g.position.y += (Math.random() - .5) * me.rough * .8;
    if (me.hit) { ws.snd.bump(clamp(me.hit / 26, .08, .7), 1.1, 1400); if (!reduced) shake = clamp(me.hit / 16, .1, 1); me.hit = 0; } shake *= Math.exp(-dt * 6);
    const R = snd[kind], E = CARS[1 - kind], d = Math.hypot(foe.x - me.x, foe.z - me.z), g = E.gears.findIndex(x => x > foe.v), top = E.gears[g < 0 ? 6 : g]; R.update(me.rpm, me.thr * (me.cut > 0 ? .1 : 1), 'running'); const O = snd[1 - kind]; O.o.gain = E.gain * .7 / (1 + (d / 60) ** 2); O.update(phase === 'lights' ? E.idle * 1.6 : Math.max(E.idle, foe.v / top * E.red), .7, 'running');
    M.step(dt); if (hud) { q('.gear').textContent = me.vx < -.5 ? 'R' : me.gear + 1; q('.spd').textContent = Math.round(Math.abs(me.vx) * 3.6 * 1.25); q('.revs i').style.transform = `scaleX(${clamp(me.rpm / C.red, 0, 1).toFixed(3)})`; q('.revs').classList.toggle('hot', me.rpm > C.red * .93); const s = clock(phase === 'race' ? time - t0 : 0); if (s !== lastSec) q('.now').textContent = lastSec = s; q('.lap').textContent = Math.max(1, me.lap); const ahead = me.lap * L.n + (me.lap ? me.i : me.i > L.n / 2 ? me.i - L.n : me.i) > (foe.lap ? foe.lap * L.n + foe.s : foe.s > L.n / 2 && !foe.lap ? foe.s - L.n : foe.s); q('.pos').textContent = ahead ? 'P1' : 'P2'; if (said && performance.now() > said) { said = 0; q('.race-msg').classList.remove('on'); } dots(); }
    return true;
  }
  let shake = 0, wedged = 0;
  // the camera: close behind, over the bonnet, or from a helicopter
  function chase(dt) {
    const v = Math.hypot(me.vx, me.vy), way = me.vx > 3 ? me.a + clamp(Math.atan2(me.vy, me.vx), -.6, .6) * .6 : me.a; camA += near(way, camA) * (1 - Math.exp(-dt * 5.5)); const j = () => (Math.random() - .5) * shake * 1.6, a = view === 1 ? me.a : camA, D = [54 + v * .22, -5, 150][view], H = [19 + v * .05, 12, 170][view], c = Math.cos(a), s = Math.sin(a), x = me.x - c * D, z = me.z - s * D; let y = me.y + H; const g = M.g(x, z) + 9; if (y < g && view !== 1) y = g;
    camP.set(TX + x + j(), TY + MODEL.UP + y + j(), TZ + z + j()); camT.set(TX + me.x + c * [34, 80, 24][view], TY + MODEL.UP + me.y + [8, 7, 0][view], TZ + me.z + s * [34, 80, 24][view]); return [camP, camT];
  }
  chase.lens = { near: 2.5, fov: 60 };

  /* ---------- little map ---------- */
  let base = null, box = null; const map = q('.race-map'), mg = map?.getContext('2d');
  function drawMap() { if (!mg) return; const w = map.width, h = map.height, xs = L.P.map(p => p.x), zs = L.P.map(p => p.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), k = Math.min((w - 28) / (x1 - x0), (h - 28) / (z1 - z0)); box = p => [w / 2 + (p.x - (x0 + x1) / 2) * k, h / 2 + (p.z - (z0 + z1) / 2) * k]; base = document.createElement('canvas'); base.width = w; base.height = h; const g = base.getContext('2d'); g.lineJoin = 'round'; g.beginPath(); L.P.forEach((p, i) => i ? g.lineTo(...box(p)) : g.moveTo(...box(p))); g.closePath(); g.lineWidth = 9; g.strokeStyle = '#111'; g.stroke(); g.lineWidth = 4; g.strokeStyle = '#F2F2EE'; g.stroke(); }
  function dots() { if (!mg || !base) return; mg.clearRect(0, 0, map.width, map.height); mg.drawImage(base, 0, 0); for (const [c, f, r] of [[foe, '#F2F2EE', 7], [me, '#E3B505', 9]]) { const [x, y] = box(c); mg.beginPath(); mg.arc(x, y, r, 0, 7); mg.fillStyle = f; mg.fill(); mg.lineWidth = 3; mg.strokeStyle = '#111'; mg.stroke(); } }

  /* ---------- the desk ---------- */
  const DW = 1180, rows = i => -78 + i * 47, P = panel(ws, { x: 380, z: -22560, ry: .34, w: DW, h: 930, id: 'race desk', name: 'Pick a circuit and drive it: go closer', half: [660, 400, 360], print(w) {
    w.line(-108); w.line(212); const h = (n, t, zh, x) => { const a = w.t(`${n}  ${t}`, x, -122, 32, { w: 850, wide: 'extra-condensed' }); w.t(zh, x + a / 2 + 10, -123, 20, { w: 800 }); }; h(1, 'PICK A CIRCUIT', '選賽道', -566); h(2, 'PICK A CAR', '選車', -84); { const a = w.t('3  DRIVE IT', 366, 126, 40, { w: 850, wide: 'extra-condensed', align: 'center' }); w.t('開車', 366 + a / 2 / 2 + 14, 125, 25, { w: 800 }); }
    CIRCUITS.forEach((c, i) => { const a = w.t(c.name, -498, rows(i) + 9, 30, { w: 800, wide: 'condensed' }); w.t(`${c.zh}  ${c.where}`, -498 + a / 2 + 12, rows(i) + 8, 17, { w: 600 }); w.t(c.km, -124, rows(i) + 8, 16, { w: 600, align: 'right' }); });
    CARS.forEach((c, i) => { w.t(c.name, -12, -34 + i * 108, 38, { w: 850, wide: 'condensed' }); w.t(c.zh, -12, -8 + i * 108, 17, { w: 700 }); w.t(c.note, -12, 16 + i * 108, 15, { w: 600, max: 210 }); });
    w.t('Click the wheel  點擊方向盤', 398, 158, 20, { w: 700, align: 'center' });
  } });
  const pair = (x, z, r) => { const a = button(P, x, z, ZINC, r), b = button(P, x, z, PAPER, r); return v => { a.visible = v; a.position.y = -12; b.visible = !v; }; };
  const tr = CIRCUITS.map((c, i) => { P.control([-580, -112, rows(i) - 23, rows(i) + 23], [-538, rows(i), 42, 36, 36], { hint: () => i === at ? `${c.full}: on the table now` : `Put ${c.full} on the table`, click: () => pick(i) }); return pair(-538, rows(i), 15); }), cr = CARS.map((c, i) => { P.control([-104, 208, -96 + i * 108, 8 + i * 108], [-52, -36 + i * 108, 74, 46, 74], { hint: () => i === kind ? `${c.name}: yours` : `Take the ${c.name}`, click: () => take(i) }); return pair(-52, -36 + i * 108, 26); });
  const wheel = P.put(new THREE.Group(), 400, 0); thing(b => { b.rod(17, 120, 0, 60, -20, GREY, { r: [-.35, 0, 0], line: FINE }); }, wheel); const rim = new THREE.Group(); rim.position.set(0, 128, 4); rim.rotation.x = -.82; wheel.add(rim); const spin = thing(b => { b.geo(new THREE.TorusGeometry(116, 15, 10, 44), [0, 0, 0], INK, { line: 0 }); b.ring(131, 0, 0, 0, FINE, 44); b.ring(101, 0, 0, 0, FINE, 44); b.box(206, 34, 12, 0, 0, 0, GREY, { line: FINE }); b.box(34, 104, 12, 0, -54, 0, GREY, { line: FINE }); b.cyl(32, 32, 24, 0, 0, 0, ZINC, { r: [PI / 2, 0, 0], m: { amb: .6, glow: 1 }, n: 24 }); b.box(22, 12, 34, 0, 116, 0, ZINC, { line: FINE }); }, rim);
  P.control([216, 580], [400, 10, 270, 260, 210], { hint: () => `Drive ${CIRCUITS[at].name} in the ${CARS[kind].name}`, click: () => start(), over: h => { if (h && !reduced) { spinT = 1; ws.wake(); } } }); let spinT = 0; ws.ticks.push(dt => { if (spinT <= 0) return false; spinT = Math.max(0, spinT - dt * 1.3); spin.rotation.z = Math.sin(spinT * PI * 2) * .5; return true; });
  function take(i) { if (i === kind) return; kind = i; mark(); ws.snd.click(); ws.wake(); }
  // the table itself: go close, then click to drive
  const table = ws.station({ at: [TX, TY + 120, TZ], half: [TW / 2, 320, TD / 2], name: 'The circuit: go closer', id: 'circuit', p: [TX, TY + 2150, TZ + 2280], t: [TX, TY - 40, TZ - 40], tall: () => [[TX, TY + 2750, TZ + 2950], [TX, TY - 420, TZ + 60]] });
  { const m = new THREE.Mesh(new THREE.BoxGeometry(TW, 170, TD)); m.visible = false; m.position.set(TX, TY + 70, TZ); ws.scene.add(m); ws.hot(m, { hint: () => `Click to drive ${CIRCUITS[at].name}`, click: () => start() }); }

  /* ---------- the same by buttons, for keyboard and touch ---------- */
  const bar = $('#bar-track'), pt = bar?.querySelector('.pick-track'), pc = bar?.querySelector('.pick-car'); if (bar) { pt.innerHTML = CIRCUITS.map((c, i) => `<option value="${i}">${c.name}</option>`).join(''); pc.innerHTML = CARS.map((c, i) => `<option value="${i}">${c.name}</option>`).join(''); pt.onchange = () => pick(+pt.value); pc.onchange = () => take(+pc.value); bar.querySelector('.race-go').onclick = () => start(); } if (hud) { q('.race-x').onclick = () => stop(); const keysBack = () => ws.canvas.focus({ preventScroll: true }); q('.race-r').onclick = () => { grid(); lights(); keysBack(); }; q('.race-c').onclick = () => { view = (view + 1) % 3; ws.wake(); keysBack(); }; }
  function mark() { tr.forEach((f, i) => f(i === at)); cr.forEach((f, i) => f(i === kind)); if (pt) { pt.value = at; pc.value = kind; } } mark();
  const A = {
    get driving() { return on; }, keys, me, foe, CIRCUITS, start, stop, pick, take, step, drone, get L() { return L; }, get model() { return M; }, get phase() { return phase; }, set view(v) { view = v; },
    drive(v) { v ? start() : stop(true); }, ready() { if (M) return; show(at); const all = []; hall.traverse(o => { if (o.frustumCulled) { o.frustumCulled = false; all.push(o); } }); ws.wake(); let n = 0; const f = () => { if (++n < 3) return requestAnimationFrame(f); all.forEach(o => o.frustumCulled = true); }; requestAnimationFrame(f); }, // built, and handed to the graphics card, before anyone walks up to it
    key(e, dn) { const k = e.key.toLowerCase(), n = { w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right', ' ': 'hand' }[k]; if (n) { keys[n] = dn; return true; } if (!dn || e.repeat) return false; if (k === 'r') { grid(); lights(); return true; } if (k === 'c') { view = (view + 1) % 3; return true; } if (k === 'b') { back2(); return true; } return false; },
  };
  return A;
}
