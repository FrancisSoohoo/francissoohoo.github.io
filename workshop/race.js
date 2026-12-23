// The big table in the last bay: pick a real circuit and a car at the desk, then race it there on the table. The camera drops
// in behind the car; nothing opens in front of the room. Three rivals who each drive in their own way, as good as you want them,
// and the point of it all: your laps are a time series. From the second lap on, the forecast of your next lap drives beside you as an outlined car.
import * as THREE from 'three';
import { thing, paint, shape, raw, FINE, PAPER, INK, GREY, RULE, ZINC, OAK } from './look.js';
import { CIRCUITS, MODEL, modelSteps } from './circuits.js';
import { CARS, RIVALS, LEVELS, YOU, U, carShape, ghostShape, tag } from './cars.js';
import { roadAhead, turnsOf } from './roadmap.js';
import { holt, chart, board, clock } from './forecast.js';
import { panel, button } from './panel.js';
import { HALL } from './shell.js';
import { clamp, lerp, reduced } from '../js/util.js';
import { unseen } from '../js/next.js';
import { EngineSound } from '../js/sound.js';

const PI = Math.PI, K = 1.3, TW = 5700, TD = 3880, TY = 780, UP = MODEL.UP * K; // K: how much bigger than the model as drawn
export const TABLE = { x: -2150, z: -24700, w: TW, d: TD };
const TX = TABLE.x, TZ = TABLE.z, LONG = 27, WIDE = 10.8, LAPS = 4, GO = .96; // a car's length and width on the model
const near = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), ease = (k, h) => 1 - Math.exp(-h * k);
// a value on a spring that never overshoots: o[k] goes to `to`, w says how quickly, and it neither starts nor stops with a jolt
const spring = (o, k, to, w, dt) => { const v = o.v[k] || 0, f = 1 + 2 * dt * w, a = dt * w * w, d = 1 / (f + dt * a); o.v[k] = (v + a * (to - o[k])) * d; o[k] = (f * o[k] + dt * v + dt * a * to) * d; return o[k]; };

export function buildRace(ws) {
  const S = ws.still, hall = new THREE.Group(); hall.position.set(TX, TY + UP, TZ); hall.scale.setScalar(K); ws.scene.add(hall);
  S.at([TX, 0, TZ], [0, 0, 0], b => { b.box(TW, 60, TD, 0, TY - 30, 0, OAK, { m: { amb: .45 } }); b.box(TW - 60, 120, TD - 60, 0, TY - 120, 0, PAPER, { line: FINE }); for (const x of [-1, 0, 1]) for (const z of [-1, 1]) b.box(90, TY - 180, 90, x * (TW / 2 - 130), (TY - 180) / 2, z * (TD / 2 - 130), RULE); for (const z of [-1, 1]) b.box(TW - 260, 50, 50, 0, 200, z * (TD / 2 - 130), RULE, { line: FINE }); });
  ws.solid([TX, TY - 90, TZ], [TW / 2, 90, TD / 2]); for (const x of [-1, 0, 1]) for (const z of [-1, 1]) ws.solid([TX + x * (TW / 2 - 130), (TY - 180) / 2, TZ + z * (TD / 2 - 130)], [45, (TY - 180) / 2, 45]);
  const $ = q => document.querySelector(q), hud = $('#race'), q = s => hud?.querySelector(s), put = (s, t) => { const e = q(s); if (e && e.textContent !== t) e.textContent = t; }, keys = {}, camP = new THREE.Vector3(), camT = new THREE.Vector3(), models = {}, works = {};
  const spot = ws.snd.spot(new THREE.Vector3(TX, TY, TZ)), snd = [0, 1].map(i => new EngineSound('gp', { gain: .4, to: c => spot.node(c) })); // yours, and the nearest of the others
  let level = 1, taught = false; try { const v = localStorage.getItem('soohoo-race-level'); if (v !== null && LEVELS[+v]) level = +v; taught = localStorage.getItem('soohoo-race-taught') === '1'; } catch { /* storage blocked */ }
  let at = 0, kind = 0, M = null, L = null, on = false, rise = 1, next = null, view = 0;

  /* ---------- the model on the table ---------- */
  function build(i, ms) { const t = performance.now(); works[i] ||= modelSteps(CIRCUITS[i]); while (!models[i]) { const r = works[i].next(); if (r.done) models[i] = r.value; else if (performance.now() - t > ms) return false; } return true; } // a few milliseconds of it in each frame; true once it is there
  function show(i) { build(i, Infinity); if (M) hall.remove(M.G); at = i; M = models[i]; L = M.L; hall.add(M.G); survey(); prepare(); parade(); drawMap(); dress(); ws.wake(); mark(); }
  function pick(i) { i = (i + CIRCUITS.length) % CIRCUITS.length; if (on) stop(); if (i === at && M) return; at = i; mark(); ws.snd.paper('turn', .5); if (reduced) { show(i); return; } next = i; ws.wake(); } // the old one sinks into the table, the new one comes up
  function survey() { if (L.turns) return; for (const p of L.P) { p.up = (L.w(p.i + 3).y - L.w(p.i - 3).y) / (6 * L.ds); p.dir = Math.atan2(p.tz, p.tx); let t = 0; for (let j = -3; j <= 3; j++) t += L.w(p.i + j).k; p.bend = Math.abs(t / 7); } L.turns = turnsOf(L, CIRCUITS[at].names); }
  // The quickest way round: a line that bends as little as it can between the edges, then how fast each part of it can be taken
  let way = null; const ways = {};
  function prepare() {
    const C = CARS[kind], n = L.n, ds = L.ds, id = at + C.id; if (ways[id]) { way = ways[id]; return; }
    const N = Math.round(n / 6), J = Array.from({ length: N }, (_, j) => L.P[Math.round(j * n / N) % n]), o = new Float32Array(N), X = new Float64Array(N), Z = new Float64Array(N), W = (a, j) => a[(j + N) % N]; J.forEach((p, j) => { X[j] = p.x; Z[j] = p.z; });
    for (let r = 0; r < 700; r++) for (let j = 0; j < N; j++) { const p = J[j], g = A => W(A, j - 2) - 4 * W(A, j - 1) + 6 * A[j] - 4 * W(A, j + 1) + W(A, j + 2); o[j] = clamp(o[j] - (g(X) * p.rx + g(Z) * p.rz) / 6 * 1.4, -p.hl + WIDE * .62, p.hr - WIDE * .62); X[j] = p.x + p.rx * o[j]; Z[j] = p.z + p.rz * o[j]; }
    const O = new Float32Array(n), V = new Float32Array(n), T = new Float32Array(n + 1); for (let i = 0; i < n; i++) { const f = i * N / n, j = f | 0, t = f - j; O[i] = lerp(o[j % N], o[(j + 1) % N], t * t * (3 - 2 * t)); }
    const px = i => { i = (i + n) % n; return L.P[i].x + L.P[i].rx * O[i]; }, pz = i => { i = (i + n) % n; return L.P[i].z + L.P[i].rz * O[i]; }, k = L.P.map((_, i) => { const ax = px(i) - px(i - 5), az = pz(i) - pz(i - 5), bx = px(i + 5) - px(i), bz = pz(i + 5) - pz(i); return Math.abs(near(Math.atan2(bz, bx), Math.atan2(az, ax))) / ((Math.hypot(ax, az) + Math.hypot(bx, bz)) / 2) * U; }), step = ds / U;
    for (let i = 0; i < n; i++) { let t = 0; for (let j = -3; j <= 3; j++) t += k[(i + j + n) % n]; const g = C.grip * .84, e = t / 7 - g / C.down; V[i] = Math.min(C.gears.at(-1), e > 1e-6 ? Math.sqrt(g / e) : 999); }
    for (let r = 0; r < 2; r++) { for (let i = n - 1; i >= 0; i--) { const v = V[(i + 1) % n]; V[i] = Math.min(V[i], Math.sqrt(v * v + 2 * C.grip * .72 * (1 + v * v / C.down) * step)); } for (let i = 0; i < n; i++) { const v = V[(i + n - 1) % n]; V[i] = Math.min(V[i], Math.sqrt(v * v + 2 * Math.max(.2, Math.min(C.pull, C.power / v) - C.drag * v * v) * step)); } }
    for (let i = 0; i < n; i++) T[i + 1] = T[i] + step / V[i]; way = ways[id] = { o: O, v: V, lap: T[n] };
  }
  /* ---------- on the road: height and slope anywhere, one smooth surface through the samples ---------- */
  const lay = { y: 0, off: 0, dir: 0 };
  function place(sh, x, z, a, i, o = {}) {
    let p = L.P[i], s = (x - p.x) * p.tx + (z - p.z) * p.tz; if (s < 0) { p = L.w(i - 1); s = (x - p.x) * p.tx + (z - p.z) * p.tz; } const w = L.w(p.i + 1), f = clamp(s / L.ds, 0, 1), f2 = f * f, f3 = f2 * f, b = lerp(p.b, w.b, f), up = lerp(p.up, w.up, f), dir = p.dir + near(w.dir, p.dir) * f;
    lay.off = lerp((x - p.x) * p.rx + (z - p.z) * p.rz, (x - w.x) * w.rx + (z - w.z) * w.rz, f); lay.dir = dir; lay.y = (2 * f3 - 3 * f2 + 1) * p.y + (3 * f2 - 2 * f3) * w.y + ((f3 - 2 * f2 + f) * p.up + (f3 - f2) * w.up) * L.ds + b * lay.off;
    if (sh) { const d = a - dir, c = Math.cos(d), s = Math.sin(d); sh.g.position.set(x, lay.y + .3, z); sh.g.rotation.set(-Math.atan(b * c - up * s) - (o.roll || 0), -a, Math.atan(up * c + b * s) + (o.dive || 0)); for (const w of sh.front) w.rotation.y = -(o.steer || 0); } return lay.y;
  }
  /* ---------- everybody ---------- */
  const me = { x: 0, z: 0, a: 0, vx: 0, vy: 0, r: 0, i: 0, off: 0, st: 0, thr: 0, brk: 0, gear: 0, rpm: 900, cut: 0, lap: 0, y: 0, hit: 0, lean: 0, rough: 0, fuel: 1, s: 0, o: 0, v: 0 };
  const them = RIVALS.map(who => ({ who, s: 0, o: 0, v: 0, lap: 0, push: 0, slant: 0, side: 0, slip: 0, zone: false, x: 0, z: 0, a: 0 })), lead = { ...them[0], who: { pace: 1, slips: 0, bold: 0 } }, pack = [me, ...them];
  let mine = null, shapes = [], ghost = null, flag = null, dressed = ''; const cam = { v: {}, a: 0, y: 0, s: 0, bump: 0, kick: 0, lift: 0, roll: 0, dive: 0 };
  function dress() { // the cars that belong to the one you picked
    const id = CARS[kind].id; if (dressed === id) return; dressed = id; for (const s of [mine, ghost, ...shapes]) if (s) hall.remove(s.g); mine = carShape(id, hall, YOU); ghost = ghostShape(id, hall); ghost.g.visible = false; const other = id === 'six' ? ['v8', 'six', 'v8'] : ['six', 'v8', 'six']; shapes = RIVALS.map((r, i) => carShape(id === 'gp' ? 'gp' : other[i], hall, r));
    flag ||= tag('Forecast', '預測', hall, '#E3B505', '#111'); flag.visible = false;
  }
  const wrap = (d, n) => ((d % n) + n * 1.5) % n - n / 2, gone = c => (c.lap - 1) * L.n + (c === me ? me.s : c.s);
  /* A rival follows the quickest line, looks ahead, picks the side with more room to pass, keeps off whoever is beside it,
     sits in the slipstream, and now and then brakes too late. None of them jumps: the gap to you only changes how hard they try */
  function drone(c, h, pace, others) {
    const C = CARS[kind], n = L.n, i = c.s | 0, p = L.P[i], w = c.who, lv = LEVELS[level], best = way.v[i]; let lane = way.o[i], want = best * pace, tow = 0;
    if (others) {
      const here = way.v[(i + 16) % n], brakes = here < c.v * .82; if (brakes && !c.zone) { c.zone = true; if (Math.random() < w.slips * lv.slips) c.slip = 1.7; } else if (!brakes) c.zone = false;
      if (c.slip > 0) { c.slip -= h; if (c.slip > 1) want *= 1.1; else { want *= .86; lane -= Math.sign(p.k || 1) * 9; } } // in too hot, runs wide, gathers it up
      let close = 1e9; for (const e of others) { if (e === c) continue; const d = wrap(e.s - c.s, n) * L.ds, dv = c.v - e.v, beside = Math.abs(e.o - c.o);
        if (d > 0 && d < 170 && beside < WIDE) tow = 1;
        if (Math.abs(d) < LONG * 1.12 && beside < WIDE * 1.7) { lane = e.o + (c.o >= e.o ? 1 : -1) * WIDE * 1.5; close = 0; if (d > LONG * .55 && beside < WIDE * 1.02) want = Math.min(want, e.v * .97); }
        else if (d > 0 && d < LONG * 1.5 + 14 + Math.max(0, dv) * U * 1.5 && d < close && Math.abs(e.o - lane) < WIDE * 1.4) { close = d; const R = p.hr - e.o, Q = p.hl + e.o, need = WIDE * 2.1; if (!c.side || (c.side > 0 ? R : Q) < need) c.side = R > Q ? 1 : -1; if ((c.side > 0 ? R : Q) >= need) lane = e.o + c.side * WIDE * 1.5; else if (d < LONG * 1.6) want = Math.min(want, e.v * .985); }
        else if (e === me && Math.max(w.bold * lv.bold * 2, lv.bold) > .7 && d < -LONG && d > -95 && e.v > c.v - 1 && !brakes && Math.abs(p.k) * U < .006) lane = lerp(lane, e.o, .5); } // covers the inside once
      if (close > 1e8) c.side = 0;
    }
    const v = c.v, acc = Math.min(C.pull, C.power / Math.max(4, v)) * (tow ? 1.1 : 1) - C.drag * v * v * (tow ? .7 : 1); c.v = Math.max(0, v + clamp(want - v, -C.grip * .9 * (1 + v * v / C.down) * h, Math.max(.3, acc) * h));
    c.push *= Math.exp(-h * 3); const most = Math.min(c.v * .17, 8) * U * h, go = clamp((lane - c.o) * ease(2.8, h), -most, most); c.o = clamp(c.o + go + c.push * h, -p.hl + WIDE * .55, p.hr - WIDE * .55); c.slant += ((c.v > 1 ? Math.atan2(go / h, c.v * U) : 0) - c.slant) * ease(9, h);
    c.s += c.v * U * h / L.ds; if (c.s >= n) { c.s -= n; c.lap++; return true; }
  }
  function ride(sh, c) { const i = c.s | 0, f = c.s - i, p = L.P[i], w = L.w(i + 1), d = Math.atan2(p.tz, p.tx); c.x = lerp(p.x + p.rx * c.o, w.x + w.rx * c.o, f); c.z = lerp(p.z + p.rz * c.o, w.z + w.rz * c.o, f); c.a = d + near(Math.atan2(w.tz, w.tx), d) * f + c.slant; c.y = place(sh, c.x, c.z, c.a, f > .5 ? w.i : i); }
  function locate() { let m = 1e9, o = me.i; for (let j = -14; j <= 22; j++) { const p = L.w(me.i + j), d = (p.x - me.x) ** 2 + (p.z - me.z) ** 2; if (d < m) { m = d; o = p.i; } } me.i = o; const p = L.P[o]; me.off = (me.x - p.x) * p.rx + (me.z - p.z) * p.rz; return p; }
  // four boxes painted on the grid, two by two: everybody stands straight in one, and you start from the last
  function grid() {
    const box = k => [L.n - (k * 26 + 9.5) / L.ds, k % 2 ? -9 : 9]; them.forEach((c, k) => { const [s, o] = box(3 - k); Object.assign(c, { s, o, v: 0, lap: 0, push: 0, slant: 0, side: 0, slip: 0, zone: false }); ride(shapes[k], c); });
    const [s, o] = box(4), i = s | 0, f = s - i, p = L.P[i], w = L.w(i + 1); Object.assign(me, { x: lerp(p.x, w.x, f) + p.rx * o, z: lerp(p.z, w.z, f) + p.rz * o, a: Math.atan2(p.tz, p.tx), vx: 0, vy: 0, r: 0, i, st: 0, gear: 0, lap: 0, hit: 0, lean: 0, thr: 0, brk: 0, fuel: 1 }); locate(); time = t0 = lag = 0; caught = half = over = false; Object.assign(cam, { v: {}, a: me.a, y: me.y = place(null, me.x, me.z, me.a, me.i), s: 0, bump: 0, kick: 0, lift: 0, roll: 0, dive: 0, rx: null }); past.length = 0; trace = []; when.fill(NaN);
  }
  function onRoad() { const p = L.P[me.i]; me.x = p.x; me.z = p.z; me.a = p.dir; me.vx = me.vy = me.r = 0; }

  /* ---------- the laps as a time series ---------- */
  const laps = [], when = new Float32Array(4000), past = []; let F = null, ref = null, trace = [], phase = 'idle', t0 = 0, lit = 0, hold = 0, time = 0, lag = 0, caught = false, half = false, over = false, best = null, said = 0, show0 = [], yours = false;
  function done() {
    const t = time - t0, i = laps.length, f = F?.next, pb = best === null || t < best; t0 = time; laps.push(t - lag); if (pb) best = t; me.lap++;
    if (!ref || t - lag < ref.T) ref = { T: t - lag, tr: trace, when: when.slice(0, L.n) }; lag = 0; caught = true; trace = []; when.fill(NaN); past.length = 0; F = holt(laps); yours = true; show0 = laps.slice(); draw();
    if (me.lap > LAPS && !over) { over = true; const p = place4(); flash(`Finished P${p}`, 5e3); const e = laps.slice(1).reduce((a, v, k) => a + Math.abs(v - F.said[k + 1]), 0) / (laps.length - 1); note(`Race over, P${p}. The forecast was ${e.toFixed(2)} s out on average. Drive on, or press R to race again.`); hud?.classList.add('over'); const up = p === 1 && LEVELS[level + 1], b = q('.race-up'); if (b) { b.hidden = !up; if (up) b.innerHTML = `Now try ${up.name} <span lang="zh-Hant">試下${up.zh}級</span>`; } return; }
    if (f) { const d = t - f; flash(`${clock(t)}  ${d < 0 ? 'quicker than forecast' : 'slower than forecast'}`); note(`Lap ${i + 1}: forecast ${clock(f)}, you drove ${clock(t)}. ${Math.abs(d).toFixed(2)} s out.`); } else { flash(clock(t)); note('The outlined car is your next lap, as forecast from the laps so far. Beat it.'); }
  }
  const note = t => put('.race-note', t), flash = (t, ms = 2200) => { const m = q('.race-msg'); if (!m) return; m.textContent = t; m.classList.add('on'); said = performance.now() + ms; }, cg = q('.race-chart')?.getContext('2d');
  function draw() { put('.next', F ? clock(F.next) : 'after lap 1'); put('.give', F?.off ? `± ${F.off.toFixed(2)}` : ''); put('.best', best === null ? '–' : clock(best)); if (cg) { const { width: w, height: h } = cg.canvas; cg.clearRect(0, 0, w, h); chart(cg, 0, 0, w, h, 1.62, laps, F, { last: 6 }); } screen(); }
  const place4 = () => 1 + them.filter(c => gone(c) > gone(me)).length;
  // where the forecast says you would be now: your best lap so far, stretched or squeezed to the time it expects
  function outline(t) { if (!F || !ref || over) return null; const tr = ref.tr, k = ref.T / F.next, x = t * k; if (!tr.length || x > ref.T) return null; let a = 0, b = tr.length - 1; while (b - a > 1) { const m = (a + b) >> 1; tr[m][0] <= x ? a = m : b = m; } const A = tr[a], B = tr[b], f = clamp((x - A[0]) / Math.max(1e-4, B[0] - A[0]), 0, 1); return [lerp(A[1], B[1], f), lerp(A[2], B[2], f), A[3] + near(B[3], A[3]) * f, A[4]]; }

  /* ---------- driving: the nose turns as fast as the front tyres allow, and the car follows as fast as all four can pull it ---------- */
  function drive(h) {
    const C = CARS[kind], p = locate(), side = me.off > 0 ? p.hr : p.hl, out = Math.abs(me.off) - side, soft = out > 3.5, v = Math.hypot(me.vx, me.vy), go = phase === 'race', lv = LEVELS[level]; let ax = 0;
    // your hands and feet, and what the car does by itself: it keeps to the road when you let go, less so in a tight bend, and on the easier levels it brakes for you
    let want = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), foot = 0, need = 0; const free = !want; if (go && me.vx > 4) {
      const q = L.w(me.i + 5 + Math.round(me.vx * .16)), o = lerp(way.o[q.i], clamp(me.off, -p.hl + 9, p.hr - 9), .35), hand = clamp(near(Math.atan2(q.z + q.rz * o - me.z, q.x + q.rx * o - me.x), me.a) * 3.4, -1, 1); for (let j = -2; j < 8 + me.vx * .55; j += 2) need = Math.max(need, L.w(me.i + j).bend); const tight = clamp(need * U * 60 - .35, 0, 1); if (free) want = hand * lerp(lv.hold[0], lv.hold[1], tight); else { const w = Math.sign(want), left = (w > 0 ? p.hr : p.hl) - w * (me.off + me.vx * Math.sin(near(me.a, p.dir)) * U * .45); want = lerp(want, hand, lv.hold[0] * clamp(1 - left / 15, 0, 1)); } // (and it will not be steered off the road)
      if (lv.brake) foot = clamp((me.vx - way.v[L.w(me.i + 4).i] * lerp(1.12, lv.brake, clamp(need * U * 110, 0, 1))) / 7, 0, 1) * (lv.brake < 1 ? 1 : .5); }
    { const r = h * (Math.abs(want) > .1 ? lerp(6, 3, clamp(v / 70, 0, 1)) : 7); me.st += clamp(want - me.st, -r, r); } me.thr += clamp((keys.up ? 1 - foot : 0) - me.thr, -h * 9, h * 6); me.brk += clamp(Math.max(keys.down ? 1 : 0, foot) - me.brk, -h * 10, h * 8);
    const top = C.gears[me.gear], turn = clamp(Math.abs(me.vx) / top, 0, 1.03) * C.red, hang = go ? me.thr * C.red * .4 * clamp(1 - me.vx / 12, 0, 1) : me.thr * C.red * .82; me.rpm += (Math.max(C.idle + hang, turn) - me.rpm) * ease(go ? 22 : 5, h);
    if (go && me.cut <= 0) { if (me.vx > top * .97 && me.gear < C.gears.length - 1) { me.gear++; me.cut = .07; snd[0].cut(.06); } else if (me.gear && me.vx < C.gears[me.gear - 1] * .7) { me.gear--; me.cut = .05; snd[0].cut(.03); } } me.cut -= h;
    let tow = 1; for (const c of them) { const d = wrap(c.s - me.s, L.n) * L.ds; if (d > 0 && d < 170 && Math.abs(c.o - me.off) < WIDE) tow = .7; } // the hole a car in front makes in the air
    const boost = go && keys.boost && me.thr && me.fuel > 0 && !soft ? 1.35 : 1; me.fuel = clamp(me.fuel + h * (boost > 1 ? -.22 : me.brk && me.vx > 12 ? .16 : .012), 0, 1); if (me.fuel <= 0) keys.boost = false;
    const grip = C.grip * (soft ? .5 : 1) * (1 + v * v / C.down); if (go) { if (me.thr && me.cut <= 0) ax += me.thr * Math.min(C.pull * (soft ? .55 : 1), C.power / Math.max(4, me.vx)) * boost; if (me.brk) ax -= me.vx > .5 ? me.brk * grip : me.vx > -7 ? me.brk * 7 : 0; if (keys.hand && me.vx > .5) ax -= 7; } ax -= C.drag * tow * me.vx * Math.abs(me.vx) + (me.thr ? 0 : 2.4) * clamp(me.vx, -1, 1) + (soft ? me.vx * .32 : 0);
    const lock = .52 / (1 + (me.vx / 30) ** 2), most = 1.1 * grip / Math.max(3, v); // on a straight the wheel only changes lanes, in a hairpin it turns all the way: as much as the road ahead asks for, and some to spare
    const lost = clamp(Math.abs(near(p.dir, me.a)) * 2.2 - .7, 0, 1), room = lerp(most, Math.min(most, Math.max(.42 + 5 / (6 + v), v * need * U * 1.5)), lv.calm * (1 - lost) * (keys.hand ? .4 : 1)), yaw = me.st * Math.min(room, Math.abs(me.vx) * Math.tan(lock) / 2.6) * Math.sign(me.vx || 1) * (keys.hand ? 1.35 : 1); me.r += (yaw - me.r) * ease(keys.hand ? 6 : C.turn, h); const d = me.r * h, c = Math.cos(d), s = Math.sin(d); me.a += d; const vx = me.vx * c + me.vy * s, vy = me.vy * c - me.vx * s; me.vx = vx + ax * h;
    const push = Math.max(0, ax) * C.tail, keep = Math.sqrt(Math.max((grip * .3) ** 2, grip * grip - push * push * 1.6)) * (keys.hand ? .36 : 1); me.vy = vy + clamp(-vy, -keep * h, keep * h); if (Math.abs(vy) > keep * h * 1.5) me.vx -= Math.sign(me.vx) * Math.min(Math.abs(me.vx), h * 3.2); if (!me.thr && !me.brk && Math.abs(me.vx) < .3) me.vx *= .9;
    const ca = Math.cos(me.a), sa = Math.sin(me.a); me.x += (me.vx * ca - me.vy * sa) * U * h; me.z += (me.vx * sa + me.vy * ca) * U * h; me.rough = out > -1 && !soft && Math.abs(p.k) * L.hw > .11 ? 1 : soft ? .6 : 0;
    // the barrier takes the speed you brought into it and lets the rest slide along
    { const p = locate(), sg = Math.sign(me.off) || 1, over = Math.abs(me.off) - Math.max(4, (sg > 0 ? p.r : p.l) - WIDE * .6); if (over > 0) { me.x -= p.rx * sg * over; me.z -= p.rz * sg * over; let wx = me.vx * ca - me.vy * sa, wz = me.vx * sa + me.vy * ca; const vn = (wx * p.rx + wz * p.rz) * sg; if (vn > 0) { wx -= p.rx * sg * vn * 1.1; wz -= p.rz * sg * vn * 1.1; const f = 1 - clamp(vn / 55, .002, .34); wx *= f; wz *= f; me.vx = wx * ca + wz * sa; me.vy = -wx * sa + wz * ca; me.lean = Math.max(me.lean, Math.min(1, .35 + vn / 16)); if (vn > 2.5) me.hit = Math.max(me.hit, vn); } } if (me.lean > 0) { me.lean = Math.max(0, me.lean - h * 3.2); if (Math.abs(near(p.dir, me.a)) < 1.3) { const e = near(me.vx >= 0 ? p.dir : p.dir + PI, me.a); me.r += clamp(e * 9, -3.2, 3.2) * me.lean * ease(16, h); } } } // the nose is led back along it, never snapped round
    // the other cars: whichever way two overlap least, they part, and swap what speed they brought
    for (const e of them) { const dx = e.x - me.x, dz = e.z - me.z, f = dx * ca + dz * sa, l = -dx * sa + dz * ca, a = LONG - Math.abs(f), b = WIDE - Math.abs(l); if (a <= 0 || b <= 0) continue; if (b < a) { const sg = Math.sign(l) || 1; me.x += sa * sg * b * .5; me.z -= ca * sg * b * .5; e.o += sg * b * .5; e.push = sg * 34; me.vy -= sg * .8; } else { const sg = Math.sign(f) || 1, u = me.vx, w = e.v; me.x -= ca * sg * a; me.z -= sa * sg * a; if ((u - w) * sg > 0) { me.vx = lerp(u, w, .75); e.v = lerp(w, u, .75); if (Math.abs(u - w) > 3) me.hit = Math.max(me.hit, Math.abs(u - w) * .6); } } }
    { const i = me.i, p = L.P[i]; me.s = i + ((me.x - p.x) * p.tx + (me.z - p.z) * p.tz) / L.ds; me.o = me.off; me.v = me.vx; }
    wedged = phase === 'race' && Math.abs(me.vx) < 1.5 && (keys.up || keys.down) ? wedged + h : 0; if (wedged > 1.5) { wedged = 0; onRoad(); flash('Back on the road', 1200); } // nose against the wall: put the car back
    if (phase === 'race') {
      time += h; const i = me.i, n = L.n; if (!caught) { const v = way.v[i] * GO; if (me.vx >= v * .9 || time > 7 || time > 1.5 && (me.brk > .2 || me.thr < .5)) caught = true; else lag += h * (1 - Math.max(0, me.vx) / v); } // lap 1 starts from standing: what that costs is left out of the series
      if (i > n * .45 && i < n * .6) half = true; if (me.was > n - 80 && i < 80) { if (me.lap === 0) { me.lap = 1; t0 = 0; } else if (half) done(); half = false; } else if (me.was < 80 && i > n - 80 && me.lap === 1 && !half) me.lap = 0;
      const t = time - t0 - lag; if (i !== me.was) { for (let j = me.was, c = 0; j !== i && c < 24; c++) { j = (j + 1) % n; when[j] = t; } me.was = i; } if (!trace.length || t - trace.at(-1)[0] > .03) trace.push([t, me.x, me.z, me.a, i]);
    }
  }
  // two and a half seconds back, for when it all goes wrong
  let kept = 0; function remember() { if (time - kept < .05 && time >= kept) return; kept = time; past.push([{ ...me }, them.map(c => ({ ...c })), time, lag, caught, half, trace.length]); if (past.length > 120) past.shift(); }
  function rewind() { if (phase !== 'race' || past.length < 4) { onRoad(); return; } const k = Math.max(0, past.length - 50), [m, R, t, l, c, h, n] = past[k]; past.length = k; Object.assign(me, m, { hit: 0 }); them.forEach((c, i) => Object.assign(c, R[i])); time = kept = t; lag = l; caught = c; half = h; trace.length = n; Object.assign(cam, { v: {}, a: me.a, y: me.y, s: Math.hypot(me.vx, me.vy), bump: 0, kick: 0, lift: 0, rx: null }); flash('Back 2.5 seconds', 1100); ws.snd.click(); }

  /* ---------- start, stop, and each frame ---------- */
  function start() {
    if (on) return; if (next !== null) { rise = 1; show(next); next = null; hall.scale.y = K; } else if (!M) show(at); prepare(); dress(); on = true; ws.track.drive(false); for (const k in keys) keys[k] = false; laps.length = 0; best = F = ref = null; snd.forEach((s, i) => { s.build(); const c = CARS.find(c => c.id === (i ? CARS[kind].id === 'six' ? 'v8' : CARS[kind].id === 'v8' ? 'six' : 'gp' : CARS[kind].id)); s.o.gain = c.gain; s.setKind(c.id); s.car = c; }); ws.canvas.focus({ preventScroll: true });
    if (hud) { hud.hidden = false; q('.race-name').textContent = CIRCUITS[at].full; q('.race-zh').textContent = CIRCUITS[at].zh; } again(); if (!taught) teach(); ws.chase(chase); document.documentElement.classList.add('driving', 'racing'); mark(); ws.say('');
  }
  /* before the first race: what every key does. The car already answers, so you can try them; the lights wait until you say so */
  const card = q('.race-lesson'); let paused = null;
  function teach() { if (!card || phase === 'lesson') return; paused = phase === 'race' ? 'race' : null; phase = 'lesson'; for (const k in keys) keys[k] = false; hud.classList.add('teaching'); card.hidden = false; q('.race-lights')?.classList.remove('on'); q('.race-msg')?.classList.remove('on'); const b = card.querySelector('.rl-go b'); b.textContent = paused ? 'Back to the race' : 'Start the race'; mark(); card.focus({ preventScroll: true }); }
  function begin() { if (phase !== 'lesson') return; card.hidden = true; hud.classList.remove('teaching'); taught = true; try { localStorage.setItem('soohoo-race-taught', '1'); } catch { /* storage blocked */ } for (const k in keys) keys[k] = false; ws.canvas.focus({ preventScroll: true }); if (paused) { phase = 'race'; paused = null; } else again(); }
  function hard(i) { level = clamp(i, 0, LEVELS.length - 1); try { localStorage.setItem('soohoo-race-level', String(level)); } catch { /* storage blocked */ } mark(); ws.wake(); }
  function again() { if (phase === 'lesson' && card) { card.hidden = true; hud.classList.remove('teaching'); paused = null; } const b = q('.race-up'); if (b) b.hidden = true; laps.length = 0; best = F = ref = null; grid(); phase = 'lights'; lit = 0; hold = 5 * .75 + .5 + Math.random() * 1.6; me.was = me.i; hud?.classList.remove('over'); put('.delta', ''); draw(); note('Lap 1 sets the level. From lap 2, every lap is predicted from the ones before it.'); q('.race-lights')?.classList.add('on'); q('.race-lights')?.querySelectorAll('i').forEach(e => e.classList.remove('on')); flash('Wait for the lights to go out', 5e3); }
  function stop(quiet) { if (!on) return; if (phase === 'lesson' && paused) return begin(); on = false; phase = 'idle'; if (card) card.hidden = true; hud?.classList.remove('teaching'); paused = null; for (const k in keys) keys[k] = false; snd.forEach(s => { s.update(0, 0, 'off'); s.stopNow(); }); ws.lights?.(0); ws.chase(null); document.documentElement.classList.remove('driving', 'racing'); if (hud) hud.hidden = true; ghost.g.visible = flag.visible = marks.visible = false; Object.assign(lead, { s: Math.max(0, me.s) % L.n, o: me.off, v: Math.max(0, me.vx), slant: 0, push: 0 }); fresh = true; mark(); if (!quiet) ws.enter(table, new THREE.Vector3(TX, TY, TZ)); }
  /* nobody at the wheel: the four go round quietly, a little different every lap, and the board on the wall keeps guessing */
  let calm = [], since = 0, fresh = true, tries = 0; const mood = () => .6 * (1 + .012 * Math.sin(tries++ * .9) + (Math.random() - .5) * .012 + Math.min(tries, 12) * .0012);
  function parade() { tries = 0; calm = Array.from({ length: 6 }, () => way.lap / mood()); if (!yours) show0 = calm.slice(); lead.who.pace = mood(); fresh = true; [lead, ...them].forEach((c, k) => { c.s = L.n - 12 - k * 9; c.o = way.o[c.s | 0]; c.v = 20; c.lap = 0; c.slant = c.push = 0; }); screen(); }
  function idle(dt) { since += dt; if (drone(lead, dt, lead.who.pace, [lead, ...them])) { if (!fresh) { calm.push(since); if (calm.length > 9) calm.shift(); if (!yours) { show0 = calm.slice(); screen(); } } fresh = false; since = 0; lead.who.pace = mood(); } ride(mine, lead); them.forEach((c, k) => { drone(c, dt, .585 - k * .006, [lead, ...them]); ride(shapes[k], c); }); }
  let tick = 0, wedged = 0, mapT = 0;
  function step(dt, close) {
    if (!close && !on) return false; if (!M) { if (reduced) show(at); else { next ??= at; rise = 0; } }
    if (next !== null) { const there = build(next, 5); rise = Math.max(.02, rise - dt * 3.4); if (there && rise === .02) { show(next); next = null; } hall.scale.y = K * rise; if (!M) return true; } else if (rise < 1) { rise = Math.min(1, rise + dt * 2.6); hall.scale.y = K * rise; }
    if (!on) { if (reduced) { ride(mine, lead); them.forEach((c, k) => ride(shapes[k], c)); M.step(0); return false; } idle(dt); M.step(dt); return true; }
    if (phase === 'lesson' && paused) { M.step(0); snd.forEach(s => s.update(1200, 0, 'running')); return true; }
    if (phase === 'lights') { lit += dt; const n = clamp(Math.floor((lit - .5) / .75) + 1, 0, 5), have = q('.race-lights')?.querySelectorAll('i.on').length || 0; if (n > have) { q('.race-lights').children[n - 1]?.classList.add('on'); ws.lights?.(n); ws.snd.click(); } if (lit > hold + .5) { phase = 'race'; time = t0 = 0; q('.race-lights')?.classList.remove('on'); ws.lights?.(0); flash('Go!', 900); } }
    const N = Math.max(1, Math.ceil(dt * 120)), h = dt / N, mineAt = gone(me);
    for (let i = 0; i < N; i++) { if (phase === 'race') them.forEach(c => { const gap = (gone(c) - mineAt) * L.ds / U, lv = LEVELS[level]; drone(c, h, c.who.pace * lv.pace * (1 - clamp(gap / lv.span, -lv.push, lv.wait)), pack); ride(null, c); }); drive(h); } if (phase === 'race') remember();
    them.forEach((c, k) => ride(shapes[k], c)); const C = CARS[kind], v = Math.hypot(me.vx, me.vy); me.y = place(mine, me.x, me.z, me.a, me.i, { steer: me.st * .42, roll: spring(cam, 'roll', clamp(me.vx * me.r * .0007, -.035, .035), 11, dt), dive: spring(cam, 'dive', clamp((me.brk - me.thr) * -.012, -.02, .02), 12, dt) }); if (me.rough && me.vx > 4 && !reduced) mine.g.position.y += (1 + Math.sin(me.s * 2.1)) * me.rough * .16; // the kerb, felt
    if (me.hit) { ws.snd.bump(clamp(me.hit / 26, .08, .7), 1.1, 1400); if (!reduced) cam.bump = Math.max(cam.bump, clamp(me.hit * .09, .1, 1.7)); me.hit = 0; }
    { const r = mine.g.rotation; if (cam.rx === null) { cam.rx = r.x; cam.rz = r.z; } r.x = spring(cam, 'rx', r.x, 26, dt); r.z = spring(cam, 'rz', r.z, 26, dt); } // it sits on its springs, so the road's bumps are rounded off
    // the outlined car, and the marks on the road
    const t = time - t0 - lag, O = phase === 'race' ? outline(t) : null; ghost.g.visible = flag.visible = !!O; if (O) { const y = place(ghost, O[0], O[1], O[2], O[3]); label(flag, O[0], y, O[1]); } arrows(v);
    const nearest = them.reduce((a, c) => Math.hypot(c.x - me.x, c.z - me.z) < Math.hypot(a.x - me.x, a.z - me.z) ? c : a), d = Math.hypot(nearest.x - me.x, nearest.z - me.z), E = snd[1].car, g = E.gears.findIndex(x => x > nearest.v), top = E.gears.at(g), rpm = phase !== 'race' ? E.idle * 1.5 : Math.max(E.idle, nearest.v / top * E.red); snd[0].update(me.rpm, me.thr * (me.cut > 0 ? .1 : 1), 'running'); snd[1].o.gain = E.gain * .7 / (1 + (d / 45) ** 2); revs += (rpm - revs) * ease(14, dt); snd[1].update(revs, .7, 'running');
    M.step(dt); chase.lens.fov = 56 + (reduced ? 0 : 13 * clamp(cam.s / 88, 0, 1) ** 2); if (hud) panelText(dt, C, t, v, O); return true;
  }
  let revs = 3000;
  function panelText(dt, C, t, v, O) {
    put('.now', clock(phase === 'race' ? time - t0 : 0)); q('.revs i').style.transform = `scaleX(${clamp(me.rpm / C.red, 0, 1).toFixed(3)})`; q('.revs').classList.toggle('hot', me.rpm > C.red * .93); q('.fuel i').style.transform = `scaleX(${me.fuel.toFixed(3)})`; put('.gear', me.vx < -.5 ? 'R' : String(me.gear + 1)); put('.spd', String(Math.round(Math.abs(me.vx) * 3.6))); if (said && performance.now() > said) { said = 0; q('.race-msg').classList.remove('on'); }
    if ((mapT += dt) > 1 / 62) { ahead?.(L, { me, a: cam.a, v, dt: mapT, limit: way.v, cars: them.map((c, i) => [c.x, c.z, inkOf[i]]), ghost: O }); dots(); mapT = 0; }
    if ((tick -= dt) > 0) return; tick = .2; put('.lap', `${clamp(me.lap, 1, LAPS)}/${LAPS}`); if (over) return;
    if (F && ref) { const e = ref.when[me.i] * F.next / ref.T, x = t - e, b = q('.delta'); if (e > .5 && x === x && b) { put('.delta', `${Math.abs(x).toFixed(1)} s ${x < 0 ? 'ahead of' : 'behind'} the forecast`); b.classList.toggle('good', x < 0); } }
    const list = pack.slice().sort((a, b) => gone(b) - gone(a)), i0 = list.indexOf(me), ol = q('.race-order'); put('.pos', `P${i0 + 1}`); if (!ol) return;
    const html = list.map((c, i) => c === me ? '<li class="me"><b>You</b><span>你</span></li>' : `<li><b style="background:${inkOf[them.indexOf(c)]};color:${c.who.body === PAPER ? '#111' : '#F2F2EE'}">${c.who.no}</b><span>${i < i0 ? '+' : '−'}${Math.min(99, Math.abs(gone(c) - gone(me)) * L.ds / U / Math.max(15, me.vx)).toFixed(1)}</span></li>`).join(''); if (html !== ol.html) ol.innerHTML = ol.html = html;
  }
  function label(s, x, y, z) { const d = Math.hypot(x - me.x, z - me.z); s.visible = d > 34 && d < 900 && view !== 2; const k = clamp(.42 + d / 260, .5, 2.4); s.scale.set(26 * k, 5.2 * k, 1); s.position.set(x, y + 11, z); }
  // arrows on the quickest line ahead: yellow when you are on speed, red where you have to brake
  const MN = 40, marks = new THREE.InstancedMesh(new THREE.ShapeGeometry(shape([[-2.2, -3], [.6, -3], [3, 0], [.6, 3], [-2.2, 3], [0, 0]])).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: .85, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), MN), dummy = new THREE.Object3D(), cy = raw(ZINC), cr0 = raw(0xE11919); marks.frustumCulled = false; marks.visible = false; marks.raycast = () => { }; marks.setColorAt(0, cy); dummy.rotation.order = 'YXZ'; hall.add(marks); let guide = true;
  function arrows(v) { marks.visible = guide && view !== 2; if (!marks.visible) return; const i0 = Math.ceil((me.i + 3) / 3) * 3; for (let j = 0; j < MN; j++) { const p = L.w(i0 + j * 3), o = way.o[p.i], up = (L.w(p.i + 1).y - L.w(p.i - 1).y) / (2 * L.ds); dummy.position.set(p.x + p.rx * o, p.y + p.b * o + .7, p.z + p.rz * o); dummy.rotation.set(-Math.atan(p.b), -Math.atan2(p.tz, p.tx), Math.atan(up)); dummy.updateMatrix(); marks.setMatrixAt(j, dummy.matrix); marks.setColorAt(j, v > way.v[p.i] * 1.04 + 1 ? cr0 : cy); } marks.instanceMatrix.needsUpdate = marks.instanceColor.needsUpdate = true; }
  /* the camera: close behind, over the nose, or from a helicopter. Everything it does is on springs, and it looks into the bend a
     moment before the car gets there, so you see where the road goes and the picture never swings round behind you */
  function chase(dt) {
    const v = Math.hypot(me.vx, me.vy), nose = view === 1, q = L.w(me.i + 7 + Math.round(v * .16)), base = me.vx > 3 ? me.a + clamp(Math.atan2(me.vy, me.vx), -.6, .6) * .6 : me.a, go = base + (me.vx > 3 && !nose ? clamp(near(q.dir, base), -.8, .8) * .34 : 0);
    if (dt) { spring(cam, 'a', cam.a + near(go, cam.a), nose ? 15 : 6.4, dt); spring(cam, 's', v, 5, dt); spring(cam, 'y', me.y, nose ? 24 : 11, dt); spring(cam, 'kick', -cam.bump, 17, dt); cam.bump *= Math.exp(-dt * 9); }
    const D = [44 + cam.s * .07, -4, 105][view], H = [14.5 + cam.s * .02, 8.6, 130][view], c = Math.cos(cam.a), s = Math.sin(cam.a), x = me.x - c * D, z = me.z - s * D, F = [30, 60, 18][view]; let y = cam.y + H + cam.kick; if (!nose) { const g = M.g(x, z) + 6; if (dt) spring(cam, 'lift', Math.max(0, g - y + 2), 13, dt); y = Math.max(y + cam.lift, g - 5); } // over a hill it rises in time
    camP.set(TX + x * K, TY + UP + y * K, TZ + z * K); camT.set(TX + (me.x + c * F) * K, TY + UP + (cam.y + [6, 5, 0][view]) * K, TZ + (me.z + s * F) * K); return [camP, camT];
  }
  chase.lens = { near: 2.5, fov: 58 };

  /* ---------- the whole circuit, small; and the road ahead ---------- */
  const nm = q('.race-near'), ahead = nm && roadAhead(nm); let base = null, box = null; const map = q('.race-map'), mg = map?.getContext('2d');
  function drawMap() { if (!mg) return; const w = map.width, h = map.height, xs = L.P.map(p => p.x), zs = L.P.map(p => p.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), k = Math.min((w - 28) / (x1 - x0), (h - 28) / (z1 - z0)); box = p => [w / 2 + (p.x - (x0 + x1) / 2) * k, h / 2 + (p.z - (z0 + z1) / 2) * k]; base = document.createElement('canvas'); base.width = w; base.height = h; const g = base.getContext('2d'); g.lineJoin = 'round'; g.beginPath(); L.P.forEach((p, i) => i ? g.lineTo(...box(p)) : g.moveTo(...box(p))); g.closePath(); g.lineWidth = 9; g.strokeStyle = '#111'; g.stroke(); g.lineWidth = 4; g.strokeStyle = '#F2F2EE'; g.stroke(); }
  const inkOf = them.map(c => '#' + c.who.body.toString(16).padStart(6, '0')); function dots() { if (!mg || !base) return; mg.clearRect(0, 0, map.width, map.height); mg.drawImage(base, 0, 0); mg.lineWidth = 3; mg.strokeStyle = '#111'; [...them, me].forEach((c, i) => { const [x, y] = box(c); mg.beginPath(); mg.arc(x, y, c === me ? 9 : 7, 0, 7); mg.fillStyle = inkOf[i] || '#E3B505'; mg.fill(); mg.stroke(); }); }

  /* ---------- the board on the wall behind the table ---------- */
  const sheet = paint(2480, 1000, () => { }); sheet.userData.live = true; S.at([-HALL.x, 0, TZ + 250], [0, PI / 2, 0], b => { b.box(3160, 1310, 40, 0, 1690, 20, INK); b.sign(sheet, 3100, 1250, 0, 1690, 41, { m: { amb: .95, glow: 1 } }); });
  function screen() { sheet.userData.redraw((g, w, h) => board(g, w, h, show0, yours)); ws.wake(); }
  ws.station({ id: 'forecast', at: [-HALL.x + 40, 1690, TZ + 250], half: [150, 660, 1580], name: 'The lap time forecast: go closer', p: [-HALL.x + 2350, 1790, TZ + 250], t: [-HALL.x, 1680, TZ + 250], tall: () => [[-HALL.x + 4900, 2000, TZ + 250], [-HALL.x, 1660, TZ + 250]] });

  /* ---------- the desk, at the side of the table ---------- */
  const DW = 1180, rows = i => -78 + i * 47, crow = i => -78 + i * 59, lx = i => -84 + [0, 88, 200][i], P = panel(ws, { x: 1270, z: TZ, ry: PI / 2, w: DW, h: 930, id: 'race desk', name: 'Pick a circuit and race it: go closer', half: [400, 400, 660], print(w) {
    w.line(-108); w.line(212); w.g.fillRect(w.px(-104), w.py(85), w.px(208) - w.px(-104), 4); const h = (n, t, zh, x) => { const a = w.t(`${n}  ${t}`, x, -122, 32, { w: 850, wide: 'extra-condensed' }); w.t(zh, x + a / 2 + 10, -123, 20, { w: 800 }); }; h(1, 'PICK A CIRCUIT', '揀賽道', -566); h(2, 'PICK A CAR', '揀車', -84); { const a = w.t('3  PICK THE RIVALS', -84, 113, 28, { w: 850, wide: 'extra-condensed' }); w.t('揀對手', -84 + a / 2 + 10, 112, 18, { w: 800 }); LEVELS.forEach((l, i) => w.t(`${l.name} ${l.zh}`, lx(i) + 19, 158, 18, { w: 800, wide: 'condensed' })); } { const a = w.t('4  DRIVE IT', 366, 118, 40, { w: 850, wide: 'extra-condensed', align: 'center' }); w.t('揸車', 366 + a / 2 / 2 + 14, 117, 25, { w: 800 }); }
    CIRCUITS.forEach((c, i) => { const a = w.t(c.name, -498, rows(i) + 9, 30, { w: 800, wide: 'condensed' }); w.t(`${c.zh}  ${c.where}`, -498 + a / 2 + 12, rows(i) + 8, 17, { w: 600 }); w.t(c.km, -124, rows(i) + 8, 16, { w: 600, align: 'right' }); });
    CARS.forEach((c, i) => { const a = w.t(c.name, -30, crow(i) + 2, 27, { w: 850, wide: 'condensed', max: 160 }); w.t(c.zh, -30 + a / 2 + 8, crow(i) + 1, 14, { w: 700, max: 238 - a / 2 - 8 }); w.t(c.note, -30, crow(i) + 21, 14, { w: 600, max: 234 }); });
    w.t('Click the wheel. Then beat your own forecast', 398, 143, 17, { w: 700, align: 'center', max: 340 }); w.t('㩒個軚盤，贏自己個預測', 398, 163, 16, { w: 700, align: 'center' });
  } });
  const pair = (x, z, r) => { const a = button(P, x, z, ZINC, r), b = button(P, x, z, PAPER, r); return v => { a.visible = v; a.position.y = -12; b.visible = !v; }; };
  const tr = CIRCUITS.map((c, i) => { P.control([-580, -112, rows(i) - 23, rows(i) + 23], [-538, rows(i), 42, 36, 36], { hint: () => i === at ? `${c.full}: on the table now` : `Put ${c.full} on the table`, click: () => pick(i) }); return pair(-538, rows(i), 15); }), cr = CARS.map((c, i) => { P.control([-104, 208, crow(i) - 28, crow(i) + 28], [-66, crow(i), 48, 40, 48], { hint: () => i === kind ? `${c.name}: yours` : `Take the ${c.name}`, click: () => take(i) }); return pair(-66, crow(i), 17); }), lr = LEVELS.map((l, i) => { P.control([lx(i) - 22, i < 2 ? lx(i + 1) - 24 : 210, 130, 170], [lx(i), 152, 30, 30, 30], { hint: () => `${l.name} ${l.zh}: ${l.note}`, click: () => { hard(i); ws.snd.click(); } }); return pair(lx(i), 152, 9); });
  const wheel = P.put(new THREE.Group(), 400, -8); thing(b => { b.rod(17, 120, 0, 60, -20, GREY, { r: [-.35, 0, 0], line: FINE }); }, wheel); const rim = new THREE.Group(); rim.position.set(0, 128, 4); rim.rotation.x = -.82; wheel.add(rim); const spin = thing(b => { b.geo(new THREE.TorusGeometry(116, 15, 10, 44), [0, 0, 0], INK, { line: 0 }); b.ring(131, 0, 0, 0, FINE, 44); b.ring(101, 0, 0, 0, FINE, 44); b.box(206, 34, 12, 0, 0, 0, GREY, { line: FINE }); b.box(34, 104, 12, 0, -54, 0, GREY, { line: FINE }); b.cyl(32, 32, 24, 0, 0, 0, ZINC, { r: [PI / 2, 0, 0], m: { amb: .6, glow: 1 }, n: 24 }); b.box(22, 12, 34, 0, 116, 0, ZINC, { line: FINE }); }, rim);
  P.control([216, 580], [400, 2, 270, 260, 210], { hint: () => `Race ${CIRCUITS[at].name} in the ${CARS[kind].name}, ${LEVELS[level].name.toLowerCase()} rivals`, click: () => start(), over: h => { if (h && !reduced) { spinT = 1; ws.wake(); } } }); let spinT = 0; ws.ticks.push(dt => { if (spinT <= 0) return false; spinT = Math.max(0, spinT - dt * 1.3); spin.rotation.z = Math.sin(spinT * PI * 2) * .5; return true; });
  function take(i) { if (i === kind || on) return; kind = i; if (M && next === null) { prepare(); dress(); parade(); } mark(); ws.snd.click(); ws.wake(); }
  // the table itself: go close, then click to drive
  const table = ws.station({ at: [TX, TY + 120, TZ], half: [TW / 2, 320, TD / 2], name: 'The circuit: go closer', id: 'circuit', p: [TX, TY + 2650, TZ + 2700], t: [TX, TY - 60, TZ - 60], tall: () => [[TX, TY + 3150, TZ + 2750], [TX, TY - 420, TZ + 60]] });
  { const m = new THREE.Mesh(new THREE.BoxGeometry(TW, 170, TD)); m.visible = false; m.position.set(TX, TY + 70, TZ); ws.scene.add(m); ws.hot(m, { hint: () => `Click to race ${CIRCUITS[at].name}`, click: () => start() }); }

  // built, and handed to the graphics card, before anyone walks up to it: one piece in every frame, or all at once when nobody is looking
  function ready(now = unseen()) {
    if (M) return; const hid = []; let n = 0;
    const measure = (...e) => { if (hud && !on) { hud.style.visibility = 'hidden'; e.forEach(x => { x.hidden = false; }); hud.offsetHeight; e.forEach(x => { x.hidden = true; }); hud.style.visibility = ''; } return true; }; // (the letters are measured now, not when the race opens)
    const jobs = [() => build(at, now ? Infinity : 4), () => { dress(); return true; }, () => { if (!M) show(at); hall.traverse(o => { if (o.frustumCulled) { o.frustumCulled = false; hid.push(o); } }); ws.wake(); return true; }, () => measure(hud), () => measure(hud, card), () => ++n > 3, () => { for (const o of hid) o.frustumCulled = true; return true; }];
    const go = () => { while (jobs.length && jobs[0]()) { jobs.shift(); if (!now) break; } if (jobs.length) requestAnimationFrame(go); }; go();
  }

  /* ---------- the same by buttons, for keyboard and touch ---------- */
  const bar = $('#bar-track'), pt = bar?.querySelector('.pick-track'), pc = bar?.querySelector('.pick-car'), pl = bar?.querySelector('.pick-level'), ls = card ? [...card.querySelectorAll('.rl-level button')] : [], back = fn => () => { fn(); ws.canvas.focus({ preventScroll: true }); ws.wake(); }, turnView = () => { view = (view + 1) % 3; }; if (bar) { pt.innerHTML = CIRCUITS.map((c, i) => `<option value="${i}">${c.name}</option>`).join(''); pc.innerHTML = CARS.map((c, i) => `<option value="${i}">${c.name}</option>`).join(''); pl.innerHTML = LEVELS.map((l, i) => `<option value="${i}">${l.name} ${l.zh}</option>`).join(''); pl.onchange = () => hard(+pl.value); pt.onchange = () => pick(+pt.value); pc.onchange = () => take(+pc.value); bar.querySelector('.race-go').onclick = () => start(); } if (hud) { q('.race-x').onclick = () => stop(); q('.race-r').onclick = back(again); q('.race-c').onclick = back(turnView); q('.race-b').onclick = back(rewind); q('.race-h').onclick = teach; q('.race-up').onclick = back(() => { hard(level + 1); again(); }); card.querySelector('.rl-go').onclick = begin; card.querySelector('.rl-x').onclick = () => { if (paused) { paused = null; phase = 'race'; } stop(); }; ls.forEach((b, i) => { b.onclick = () => { hard(i); card.focus({ preventScroll: true }); }; }); }
  function mark() { tr.forEach((f, i) => f(i === at)); cr.forEach((f, i) => f(i === kind)); lr.forEach((f, i) => f(i === level)); if (pt) { pt.value = at; pc.value = kind; pl.value = level; } ls.forEach((b, i) => b.setAttribute('aria-checked', String(i === level))); const n = card?.querySelector('.rl-note'); if (n) n.innerHTML = `${LEVELS[level].note} <span lang="zh-Hant">${LEVELS[level].say}</span>`; } mark();
  return {
    get driving() { return on; }, keys, me, them, laps, CIRCUITS, start, stop, pick, take, step, drone, rewind, place, lay, get L() { return L; }, get way() { return way; }, get model() { return M; }, get phase() { return phase; }, get forecast() { return F; }, get mine() { return mine; }, get shapes() { return shapes; }, set view(v) { view = v; }, get level() { return level; }, set level(v) { hard(v); }, teach, begin, skipLesson() { if (phase === 'lesson') begin(); }, cam, chase,
    drive(v) { v ? start() : stop(true); }, ready,
    key(e, dn) { const k = e.key.toLowerCase(), n = { w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right', ' ': 'hand', shift: 'boost' }[k], open = phase === 'lesson'; if (open) card.querySelector(`[data-k="${n || k}"]`)?.classList.toggle('is-down', dn); if (n) { keys[n] = dn; return true; } if (!on || !dn || e.repeat) return false; if (open) { if (k === 'enter') begin(); return k !== 'tab'; } const f = { r: again, c: turnView, b: rewind, h: teach, g: () => { guide = !guide; } }[k]; if (f) f(); return !!f; },
  };
}
