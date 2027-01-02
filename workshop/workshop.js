// Year 1 as a workshop you walk into. You start in the street, look in through the glass of the door, and follow the
// yellow line past every section in the order the catalogue has them, to a separate exit that leads to Year 2.
// Scrolling walks. A click on something takes you close to it; close up, it can be used. Hold left slides the view, hold middle
// turns it, right click steps back. Loose things on the floor, doors and light switches answer straight away.
import * as THREE from 'three';
import '../pulsync/visualiser/room-physics.js';
import { U, Build, sizeInk, setNight, setAniso, raw, PAPER, INK } from './look.js';
import { buildEngine } from './engine.js';
import { buildFlywheel } from './flywheel.js';
import { buildRig } from './rig.js';
import { buildPapers } from './paper.js';
import { buildStuds } from './studs.js';
import { buildData } from './data.js';
import { buildWall } from './wall.js';
import { buildTrack } from './track.js';
import { buildRace } from './race.js';
import { buildSound } from './sound.js';
import { buildDecor } from './decor.js';
import { buildHand } from './hand.js';
import { buildLoose } from './loose.js';
import { buildGarage } from './garage.js';
import { buildShell, HALL, DOOR, EXIT, WALLS, WALL_H } from './shell.js';
import { liveCtx, warmAudio } from '../js/sound.js';
import { ready, upload, inSteps } from '../js/shaders.js';
import { prepare, seen, unseen, mayPlay } from '../js/next.js';
import { reduced, coarse, clamp, lerp, easeInOut, expose, roll } from '../js/util.js';
import { quad } from '../js/quad.js';

const $ = id => document.getElementById(id), root = document.documentElement, TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), soft5 = k => k * k * k * (k * (k * 6 - 15) + 10);

/* ---------- the route: where you stand and what you look at. `stop` is a place to pause, `see` something worth a look between
   this place and the next: [how far along, what]. Everything named here lies on the way from one view to the next, so the head
   turns once, slowly, and never back and forth. ---------- */
export const ROUTE = [
  { p: [-600, 1580, 4650], t: [-600, 1580, 0], stop: 'front' },
  { p: [1130, 1600, 1500], t: [2100, 1480, -5000] },
  { p: [1180, 1600, -330], t: [760, 1430, -5000], stop: 'start', tall: [[1500, 1620, -200], [2500, 1380, -5000]] }, // the engine ahead, the board that says how to get around beside it
  { p: [1560, 1610, -2080], t: [2560, 1330, -7400], stop: 'engineer', tall: [[1700, 1640, -1500], [2350, 1250, -5600]] },
  { p: [-420, 1610, -4650], t: [-4550, 1400, -7700] },
  { p: [-1560, 1620, -6930], t: [-5300, 1290, -6980], stop: 'powertrain', tall: [[-900, 1640, -6930], [-5000, 1180, -6980]], see: [[.45, [-5480, 1480, -10150]]] },
  { p: [-2950, 1640, -7800], t: [-2900, 1300, -12400], stop: 'bolts', of: 'powertrain', tall: [[-3560, 1660, -7100], [-3560, 1150, -12000]] },
  { p: [560, 1620, -10500], t: [5000, 1150, -12700] }, // the lathe and the printer, on the way past
  { p: [2750, 1640, -13150], t: [2750, 1560, -17400], stop: 'data', tall: [[2430, 1640, -11850], [2430, 1180, -17400]] },
  { p: [100, 1610, -14900], t: [-5480, 1520, -18900] }, // where you are walking to: the pin board, with the posters at the edge of your eye
  { p: [-2750, 1610, -17150], t: [-2750, 1520, -21400], stop: 'design', tall: [[-2880, 1640, -14950], [-2880, 1230, -21400]] },
  { p: [600, 1680, -18900], t: [4300, 900, -22600] },
  { p: [2750, 2250, -21700], t: [-1250, 330, -25000], stop: 'track', tall: [[3300, 2750, -20700], [100, 760, -24700]] },
  { p: [3300, 1720, -24500], t: [3500, 1150, -29300] },
  { p: [2450, 1650, -26500], t: [4300, 1240, -29300], stop: 'desk', of: 'exit', tall: [[2300, 1680, -25700], [4700, 1000, -28600]] },
  { p: [700, 1650, -28300], t: [-700, 1600, -31000] },
  { p: [-2700, 1660, -27700], t: [-3880, 1560, -31000], stop: 'exit', tall: [[-3700, 1720, -26900], [-4120, 1420, -31000]] },
];
export const STOPS = ROUTE.map((r, i) => r.stop && { id: r.stop, i, of: r.of || r.stop }).filter(Boolean), STOP = Object.fromEntries(STOPS.map(x => [x.id, x.i]));

export async function start() {
  const made = unseen(); if (made) root.classList.add('returning', ...reduced ? [] : ['leaving']); // made ready behind the door of Year 2 (js/next.js): as if you had just come through it
  const host = $('workshop'), gl = window.__gl; let canvas = $('ws-canvas');
  await Promise.race([Promise.all(['900 40px "Archivo"', '700 40px "Archivo"', '400 40px "Archivo"', '600 40px "JetBrains Mono"'].map(f => document.fonts.load(f, 'Aa0')).concat(['900 40px "Noto Sans TC"', '700 40px "Noto Sans TC"', '900 40px "Noto Serif TC"'].map(f => document.fonts.load(f, '司徒兆浚工程動力系統數據設計師歡迎')))).catch(() => {}), new Promise(r => setTimeout(r, 2600))]);

  if (gl) { for (const { name, value } of canvas.attributes) gl.canvas.setAttribute(name, value); canvas.replaceWith(gl.canvas); canvas = gl.canvas; } // the WebGL that was tried in the head of the page: making another costs a tenth of a second
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl || undefined, antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // colours are drawn exactly as written
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false;
  setAniso(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  const scene = new THREE.Scene(), dayBg = raw(PAPER), nightBg = raw(INK).multiplyScalar(1.2); scene.background = dayBg.clone(); scene.fog = new THREE.Fog(scene.background, 13000, 42000);
  const camera = new THREE.PerspectiveCamera(46, 1, 60, 60000);

  /* ---------- light: one sun through the roof, one sky ---------- */
  const sun = new THREE.DirectionalLight(0xffffff, 2.5), skyL = new THREE.HemisphereLight(0xffffff, 0xB8B8B0, 2); scene.add(sun, sun.target, skyL);
  sun.position.set(-5200, 14000, HALL.back / 2 + 9000); sun.target.position.set(0, 0, HALL.back / 2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 4096); sun.shadow.bias = -.0006; sun.shadow.normalBias = 14;
  { const c = sun.shadow.camera; c.left = -7600; c.right = 7600; c.top = 19200; c.bottom = -19200; c.near = 1000; c.far = 32000; c.updateProjectionMatrix(); }

  /* ---------- the route as smooth curves ---------- */
  const posC = new THREE.CatmullRomCurve3(ROUTE.map(r => V(...r.p)), false, 'centripetal'), aim = ROUTE.map(r => V(...r.t));
  const eyes = ROUTE.flatMap((r, i) => [{ s: i, t: aim[i], rest: !!r.stop }, ...(r.see || []).map(([d, t]) => ({ s: i + d, t: V(...t) }))]).map(e => ({ ...e, k: V(), m: V() })), e0 = V(), e1 = V();
  const yawPitch = (p, t, o) => { o.copy(t).sub(p); const L = o.length(); return o.set(Math.atan2(-o.x, -o.z), Math.asin(clamp(o.y / L, -1, 1)), L); }, turnTo = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)), aimed = (e, o) => o.set(-Math.sin(e.x) * Math.cos(e.y), Math.sin(e.y), -Math.cos(e.x) * Math.cos(e.y));
  // where the head points at s: one curve through all the views. It is still at every stop, and never swings past one thing to come back to it
  function gaze(s, o) {
    let i = 0; while (i < eyes.length - 2 && eyes[i + 1].s <= s) i++; const a = eyes[i], b = eyes[i + 1], h = b.s - a.s, k = clamp((s - a.s) / h, 0, 1), k2 = k * k, k3 = k2 * k;
    return o.copy(a.k).multiplyScalar(2 * k3 - 3 * k2 + 1).addScaledVector(a.m, (k3 - 2 * k2 + k) * h).addScaledVector(b.k, 3 * k2 - 2 * k3).addScaledVector(b.m, (k3 - k2) * h);
  }
  // how fast you may go at each point, in stations a second: a brisk walk, and slower where the head has far to turn
  const PACE = 24, pace = new Float32Array((ROUTE.length - 1) * PACE + 1), stride = pace.slice(), WALK = 3300, TURN = 1.02; // stride: the same without the turning, for a long walk
  function plan() {
    const n = ROUTE.length - 1, p = V(), q = V(), ax = ['x', 'y', 'z']; eyes.forEach((e, i) => { at(posC, e.s / n, p); yawPitch(p, e.t, e.k); if (i) e.k.x = turnTo(eyes[i - 1].k.x, e.k.x); });
    eyes.forEach((e, i) => { const a = eyes[i - 1], b = eyes[i + 1]; for (const c of ax) { if (e.rest || !a || !b) { e.m[c] = 0; continue; } const u = (e.k[c] - a.k[c]) / (e.s - a.s), v = (b.k[c] - e.k[c]) / (b.s - e.s); e.m[c] = u * v > 0 ? 2 * u * v / (u + v) : 0; } });
    const raw = [...pace].map((_, i) => { const s = i / PACE, d = .5 / PACE; at(posC, clamp((s - d) / n, 0, 1), p); at(posC, clamp((s + d) / n, 0, 1), q); const go = p.distanceTo(q) * PACE; gaze(Math.max(0, s - d), e0); gaze(Math.min(n, s + d), e1); const a = Math.min(2.2, WALK / Math.max(go, 1)); return [Math.min(a, TURN / Math.max(Math.abs(e1.x - e0.x) * PACE, 1e-3)), a]; });
    raw.forEach((_, i) => [pace, stride].forEach((o, n) => { let m = 0, w = 0; for (let j = -9; j <= 9; j++) { const x = raw[clamp(i + j, 0, raw.length - 1)][n], g = Math.exp(-j * j / 30); m += g / x; w += g; } o[i] = w / m; }));
  }
  const paceAt = (s, o = pace) => { const x = clamp(s * PACE, 0, o.length - 1.001), i = x | 0; return lerp(o[i], o[i + 1], x - i); };
  const floor = new THREE.CatmullRomCurve3([[1200, 0, 1800], [1200, 0, 600], [1200, 0, -300], [1100, 0, -2400], [-300, 0, -4900], [-1500, 0, -6600], [-1750, 0, -8300], [-900, 0, -9900], [700, 0, -11000], [2600, 0, -13300], [1600, 0, -15100], [-900, 0, -16000], [-2700, 0, -17500], [-1500, 0, -19300], [900, 0, -20300], [2300, 0, -22300], [2800, 0, -24400], [2500, 0, -26600], [900, 0, -28200], [-1700, 0, -28300], [-3500, 0, -28900], [-3900, 0, -31200]].map(p => V(...p)));
  const step = inSteps(renderer, scene, 'a[href^="#"],a[data-walk],.workshop button'); // (built all at once, the page would stand still for it)
  const shell = buildShell(scene, floor); await step();
  $('ws-enter').addEventListener('click', () => go('start'));

  /* ---------- size ---------- */
  let W = 1, Hh = 1, res = 1, dpr = 1; const target = new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.UnsignedByteType, depthBuffer: true });
  const post = makePost(target);
  const lensFor = a => { const k = Math.tan(23 * Math.PI / 180); return clamp(2 * Math.atan(a >= 1.5 ? k : k * 1.5 / a) * 180 / Math.PI, 46, 74); };
  function size() {
    W = host.clientWidth || innerWidth; Hh = host.clientHeight || innerHeight; dpr = Math.min(devicePixelRatio || 1, coarse ? 1.75 : 2) * res; renderer.setPixelRatio(dpr); renderer.setSize(W, Hh, false);
    target.setSize(Math.round(W * dpr), Math.round(Hh * dpr)); post.u.uPx.value.set(1 / (W * dpr), 1 / (Hh * dpr)); post.u.uDpr.value = dpr;
    const a = W / Hh; camera.aspect = a; camera.fov = fov0 = lensFor(a); camera.updateProjectionMatrix(); sizeInk(W, Hh, dpr);
    { const k = clamp((1.15 - a) / .5, 0, 1); ROUTE.forEach((r, i) => { if (!r.tall) return; posC.points[i].set(...r.p).lerp(V(...r.tall[0]), k); aim[i].set(...r.t).lerp(V(...r.tall[1]), k); }); } // an upright screen stands further back, so whole exhibits fit across it
    layoutFront(a); plan(); dirty = true;
  }

  // the street view is composed for the shape of the screen: lettering beside the door, or above it on a phone
  let front = {};
  function layoutFront(a) {
    const half = Math.tan(camera.fov * Math.PI / 360) * a, phone = a < .72;
    front = phone ? { x0: DOOR.x - 1500, y1: 6470, w: 3000 } : a < 1.35 ? { x0: -3850, y1: 2560, w: 4150 } : { x0: -3850, y1: 2500, w: 3650 };
    const x0 = front.x0 - (phone ? 150 : 260), x1 = phone ? DOOR.x + 1650 : a < 1.35 ? 2800 : 2950, d = clamp((x1 - x0) / 2 / half, 3600, 9000), cx = (x0 + x1) / 2, cy = phone ? 2950 : 1580;
    posC.points[0].set(cx, phone ? 2300 : cy, d); aim[0].set(cx, cy, 0); intro.classList.toggle('is-phone', phone);
  }
  const intro = $('ws-intro');

  /* ---------- where the visitor is ---------- */
  let coming = 0, lifted = false; const inP = V(EXIT.x, 1620, HALL.back - 100), inD = V(900, -370, 9100).normalize(); // in from Year 2 (1 to 0): on the doorstep, looking down the hall, exactly where its corridor left off
  let s = 0, goal = 0, dirty = true, night = 0, nightGoal = 0; // s runs along ROUTE
  const off = { x: 0, y: 0, yaw: 0, pitch: 0, z: 0 }, offGoal = { ...off }; // how far the visitor has slid, turned or leant in from the route
  let focus = null; // looking at one thing closely
  // places you go close to before you use what is there: a box round each, where to stand and where to look
  const stations = [], sv = V(), inside = (o, p) => { sv.copy(p).sub(o.c).applyQuaternion(o.q); return Math.abs(sv.x) < o.half[0] && Math.abs(sv.y) < o.half[1] && Math.abs(sv.z) < o.half[2]; };
  const station = o => { const st = { ...o, c: V(...o.at), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -(o.ry || 0), 0)), size: o.half[0] * o.half[1] * o.half[2] }; stations.push(st); stations.sort((a, b) => a.size - b.size); return st; };
  const stAt = p => stations.find(o => inside(o, p));
  // (held upright, a phone needs its own spot to stand: tall)
  function enter(st, hit) { if (st.open) return st.open(); const v = k => typeof st[k] === 'function' ? st[k](hit) : st[k]; const half = Math.tan(camera.fov * Math.PI / 360) * camera.aspect, tall = camera.aspect < .8 && st.tall?.(half); if (tall) { tween(); clearOff(); focus = { p: V(...tall[0]), t: V(...tall[1]) }; dirty = true; } else look(v('p'), v('t')); focus.st = st; say(coarse ? '' : 'Right click to step back'); setTimeout(() => { if (hint.textContent.startsWith('Right click')) say(''); }, 2600); }
  const P = V(), T = V(), right = V(), up = V(0, 1, 0), dir = V();
  const stopNear = x => STOPS.reduce((a, b) => Math.abs(b.i - x) < Math.abs(a.i - x) ? b : a);
  // where you begin: in the street, or at the section in the address; out of Year 2, or back on a page you left that way, at the exit
  function arrive() {
    const end = ROUTE.length - 1; s = goal = STOPS.find(x => '#' + x.id === location.hash)?.i ?? 0; off.yaw = offGoal.yaw = coming = 0;
    try { if (performance.getEntriesByType('navigation')[0]?.type === 'back_forward' && sessionStorage.getItem('year1-out')) s = goal = end; sessionStorage.removeItem('year1-out'); } catch { }
    if (root.classList.contains('returning')) { s = goal = end; off.yaw = offGoal.yaw = -3.06; if (!reduced) coming = 1; }
  }
  arrive();
  // a critically damped step towards a goal, with a top speed: no jerk at the start, no overshoot at the end
  const going = { v: 0 }, hall = { v: 0, k: 0 }; let rush = false;
  function settle(x, to, o, time, max, dt) { const w = 2 / time, a = w * dt, k = 1 / (1 + a + .48 * a * a + .235 * a * a * a), d = clamp(x - to, -max * time, max * time), t = (o.v + w * d) * dt; o.v = (o.v - w * t) * k; let r = x - d + (d + t) * k; if ((to > x) === (r > to)) { r = to; o.v = 0; } return r; }
  function go(id, quick) { const st = STOPS.find(x => x.id === id); if (!st) return; ws.reader.close(); ws.track.drive(false); ws.race.drive(false); if (focus) tween(); focus = null; clearOff(); goal = st.i; rush = Math.abs(goal - s) > 3; if (quick || reduced) s = goal; dirty = true; }
  const clearOff = () => { spin = null; for (const k in offGoal) offGoal[k] = 0; };
  let spin = null; const turner = document.querySelector('.ws-turn'); // at the door, the button turns you round to the street, and back again
  turner.onclick = () => { if (s > .3) return; const y = off.yaw = Math.atan2(Math.sin(off.yaw), Math.cos(off.yaw)); spin = { a: y, b: Math.abs(y) > .8 ? 0 : Math.PI, k: 0 }; offGoal.x = offGoal.y = offGoal.z = offGoal.pitch = 0; dirty = true; };
  // closer looks: the view glides from wherever it is to the thing, and back again
  const tw = { p: V(), e: V(), k: 1, len: .85, fresh: false }; function tween() { tw.p.copy(P); yawPitch(P, T, tw.e); tw.k = reduced ? 1 : 0; tw.fresh = true; }
  function look(p, t, exact) { tween(); clearOff(); focus = { p: V(...p), t: V(...t) }; const half = Math.tan(camera.fov * Math.PI / 360) * camera.aspect; if (!exact) focus.p.sub(focus.t).multiplyScalar(clamp(.66 / half, 1, 1.75)).add(focus.t); dirty = true; return focus; }
  function sit(p, t, quick) { if (Math.abs(s - STOP.desk) > 1.5) { ws.track.drive(false); ws.race.drive(false); s = goal = STOP.desk; quick = true; } tween(); if (quick) tw.k = 1; clearOff(); focus = { p, t }; dirty = true; return focus; } // at the computer: it moves the view itself
  // riding along behind something you drive: the view eases over to it, and eases back to the route after
  let chaser = null, ck = 0, lens = null, lensAt = 0, fov0 = 46; const cp = V(), ct = V(), rc2 = new THREE.Raycaster();
  function chase(f) { chaser = f; if (f) lens = f.lens; if (f && !ck) { const [a, b] = f(0); cp.copy(a); ct.copy(b); } if (focus) { tween(); focus = null; } clearOff(); dirty = true; }
  function follow(p) { if (ck < 1) return; const far = x => { const r = ROUTE[x.i], t = Math.min(1, 2600 / Math.hypot(r.t[0] - r.p[0], r.t[2] - r.p[2])); return x.i ? Math.hypot(lerp(r.p[0], r.t[0], t) - p.x, lerp(r.p[2], r.t[2], t) - p.z) : 1e9; }; s = goal = STOPS.reduce((a, b) => far(b) < far(a) ? b : a).i; }
  function clear(cam, p) { dir.copy(cam).sub(p); const L = dir.length(); rc2.set(p, dir.divideScalar(L)); rc2.far = L; const h = rc2.intersectObjects(blockers, false)[0]; if (h) { const y = cam.y; cam.copy(h.point).addScaledVector(dir, -140); cam.y = Math.max(cam.y, lerp(y, cam.y, h.distance / L)); } }
  let joltK = 0; const jolt = k => { if (!reduced) joltK = Math.max(joltK, k); };

  /* ---------- things with weight ---------- */
  const phys = window.PulsyncPhysics(THREE, { onHit: (a, b, v, so) => ws.onHit?.(a, b, v, so) }); phys.plane([0, 1, 0], 0); phys.plane([1, 0, 0], -HALL.x); phys.plane([-1, 0, 0], -HALL.x); phys.plane([0, 0, 1], HALL.back);
  const blockers = [], hots = [], wallM = new THREE.MeshBasicMaterial();
  const block = (c, h, q) => { const m = new THREE.Mesh(new THREE.BoxGeometry(h[0] * 2, h[1] * 2, h[2] * 2), wallM); m.position.set(...c); if (q) m.quaternion.copy(q); m.visible = false; m.updateMatrixWorld(); m.matrixAutoUpdate = false; blockers.push(m); return m; };
  const ws = {
    station, stations, enter, sit, rise() { tween(); focus = null; clearOff(); dirty = true; }, get eased() { return tw.k; }, marks() { tabAt = -1; mark(); }, THREE, scene, camera, renderer, canvas, shell, phys, still: new Build(7000), exhibits: [], ticks: [], focused: () => focus, look, jolt, go, chase, follow, clear, off, offGoal, blockers, hots,
    get s() { return s; }, get goal() { return goal; }, get focus() { return focus; }, held: () => coming > 0 && !lifted, jump(v) { s = goal = v; going.v = hall.v = hall.k = 0; rush = false; focus = null; tw.k = 1; dirty = true; }, wake() { dirty = true; }, shadows() { renderer.shadowMap.needsUpdate = true; dirty = true; },
    near: (id, r = 1.6) => Math.abs(s - STOP[id]) < r, stop: () => stopNear(s).id, night(v) { nightGoal = v ?? 1 - nightGoal; dirty = true; }, get isNight() { return nightGoal > .5; },
    solid(c, h, o = {}) { const q = o.r ? new THREE.Quaternion().setFromEuler(new THREE.Euler(...o.r)) : null; block(c, h, q); return phys.solid(V(...c), V(...h), q, o); },
    // several solids in one thing's own coordinates: [x, y, z, w, h, d, rx, ry, rz]
    solids(at, ry, list, o) { const G = new THREE.Matrix4().compose(V(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), V(1, 1, 1)), M = new THREE.Matrix4(), p = V(), q = new THREE.Quaternion(), k = V(); return list.map(([x, y, z, w, h, d, rx = 0, ry2 = 0, rz = 0]) => { M.compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry2, rz)), V(1, 1, 1)).premultiply(G).decompose(p, q, k); block(p.toArray(), [w / 2, h / 2, d / 2], q); return phys.solid(p, V(w / 2, h / 2, d / 2), q, o); }); },
    // a solid that slides: to(place, dt) moves it, and what lies in it or on it goes along
    slider(c, h, q) { const m = block(c, h, q), so = phys.solid(V(...c), V(...h), q); return { so, m, to(p, dt) { phys.move(so, p, dt); m.position.copy(p); m.updateMatrix(); m.updateMatrixWorld(); } }; },
    hot(m, h) { m.userData.hot = h; h.mesh = m; hots.push(m); return h; }, unhot(h) { const i = hots.indexOf(h.mesh); if (i >= 0) hots.splice(i, 1); },
    holdButton(b, on, offF) { let d = false; const u = () => { if (d) { d = false; offF(); b.classList.remove('is-running'); } }, dn = () => { if (!d) { d = true; on(); b.classList.add('is-running'); } }; b.addEventListener('pointerdown', e => { if (e.button) return; try { b.setPointerCapture(e.pointerId); } catch { } dn(); }); ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'].forEach(n => b.addEventListener(n, u)); b.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); dn(); } }); b.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); u(); } }); b.addEventListener('contextmenu', e => e.preventDefault()); },
  };
  { const m = HALL.back / 2; block([0, -50, m], [9000, 50, 24000]); for (const s of [-1, 1]) block([s * (HALL.x + 50), 2400, m], [50, 2400, -m]); }
  for (const w of WALLS) ws.solid([(w.x0 + w.x1) / 2, WALL_H / 2, w.z - 75], [(w.x1 - w.x0) / 2, WALL_H / 2, 75]);
  block([(-7000 + DOOR.x - 540) / 2, 3500, -120], [(7000 + DOOR.x - 540) / 2, 3500, 120]); block([(7000 + DOOR.x + 540) / 2, 3500, -120], [(7000 - DOOR.x - 540) / 2, 3500, 120]); block([(-HALL.x + EXIT.x - 560) / 2, 2500, HALL.back - 100], [(HALL.x + EXIT.x - 560) / 2, 2500, 100]);
  buildSound(ws); const papers = buildPapers(ws);
  papers.pocket('spec', 900, 1480, -7398, 0, true); papers.pocket('flywheel', -HALL.x + 16, 1440, -6950 + 1370, Math.PI / 2); papers.pocket('studs', -380, 1480, -12398); papers.pocket('tree', 5080, 1480, -17398); papers.pocket('hcd', -480, 1480, -21398);
  papers.rack(['res', 'ideas', 'con', 'proto', 'eval'], -1180, 1450, -21398); papers.pocket('laps', 700, 1480, HALL.back + 2); papers.pocket('rc', 1420, 1480, HALL.back + 2); papers.rack(['final', 'fpv', 'ctl', 'rproto', 'elec'], 2150, 1450, HALL.back + 2); await step();
  for (const [k, build] of Object.entries({ engine: buildEngine, flywheel: buildFlywheel, rig: buildRig, studs: buildStuds, data: buildData, wall: buildWall, track: buildTrack, race: buildRace })) { ws[k] = build(ws); await step(); }
  for (const [x, id, r, back] of [['engine', 'engineer', 1.7, 4.5], ['flywheel', 'powertrain', 1.95, 2.6], ['rig', 'bolts', 1.7], ['studs', 'bolts', 1.9], ['data', 'data', 1.7], ['wall', 'design', 1.9], ['track', 'track', 3.2, 2.1], ['race', 'track', 3.6, 1.7]]) ws.exhibits.push([ws[x], STOP[id], r, back]);
  ws.hand = buildHand(ws); buildDecor(ws); await step(); ws.garage = buildGarage(ws); ws.loose = buildLoose(ws); await step();
  ws.hot(shell.door.pick, { hint: () => s < 1 ? 'Come in' : 'Back out to the street', free: true, click: () => s < 1 ? go('start') : go('front') }); { const m = new THREE.Mesh(new THREE.BoxGeometry(150, 190, 90), wallM); m.visible = false; m.position.set(DOOR.x + 640, 1335, 30); scene.add(m); let n = 0; ws.hot(m, { hint: 'Ring the bell', free: true, click() { ws.snd.bell(m.position); shell.bell.z = 24; setTimeout(() => { shell.bell.z = 30; ws.wake(); }, 170); say(['It is open, come in', 'Coming, coming', 'Okay, okay!'][Math.min(2, n++)]); ws.wake(); } }); }
  if (shell.stencil) { const m = new THREE.Mesh(new THREE.BoxGeometry(720, 300, 40), wallM), C = window.CONTACT; m.visible = false; m.position.set(...shell.stencil); scene.add(m); ws.hot(m, { hint: `Instagram @${C.instagram}: click to copy`, free: true, click() { const ok = () => say(`@${C.instagram} copied`); navigator.clipboard?.writeText('@' + C.instagram).then(ok, () => say('@' + C.instagram)); } }); }
  ws.hot(shell.exit.pick, { hint: 'To Year 2', free: true, click: () => goal >= STOP.exit - .5 ? leave() : go('exit') });
  $('bar-exit').querySelector('.out').onclick = () => leave(); $('bar-exit').querySelector('.again').onclick = () => go('front'); document.querySelector('.ws-how').onclick = () => { if (s > 4) s = goal = STOP.start + .9; go('start'); }; $('ws-back').onclick = () => { back(); canvas.focus({ preventScroll: true }); };
  // long reading lists start folded: the main sheets show, the rest open with "more"
  for (const r of document.querySelectorAll('.ws-read')) { const sub = [...r.children].filter(b => !b.querySelector('b')); if (sub.length < 2) continue; sub.forEach(b => b.classList.add('sub')); r.classList.add('many'); const m = document.createElement('button'), set = o => { r.classList.toggle('open', o); m.textContent = o ? 'Fewer' : `${sub.length} more`; m.setAttribute('aria-expanded', String(o)); }; m.type = 'button'; m.className = 'more'; m.onclick = () => set(!r.classList.contains('open')); r.append(m); set(false); }

  /* ---------- hands ---------- */
  let down = null, over = null; const rc = new THREE.Raycaster(), m2 = new THREE.Vector2(), hint = $('ws-hint'); rc.far = 14000; rc.params.Points = {};
  const touches = new Map(); let pinch = 0, soft = null; // soft: a loose thing one click picked up, that is not a tool
  const say = t => { if (hint.textContent !== (t || '') && t) hint.textContent = t; hint.classList.toggle('on', !!t); }; ws.say = say; Object.defineProperty(ws, 'said', { get: () => hint.textContent });
  function ray(e) { const r = canvas.getBoundingClientRect(); m2.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); rc.setFromCamera(m2, camera); }
  // what is under the pointer: { h, hit } to use it, or with st: the place it belongs to, which you have to go to first
  function pick(e) {
    ray(e); const a = rc.intersectObjects(hots, false)[0], b = rc.intersectObjects(blockers, false)[0], h = a && !(b && b.distance < a.distance - 4) ? a.object.userData.hot : null, hit = h ? a : b; if (!hit) return null;
    const st = h?.free ? null : h?.st || stAt(hit.point); if (st && focus?.st !== st) return { h, hit, st }; return h && { h, hit };
  }
  ws.pick = pick; ws.surface = e => { ray(e); return rc.intersectObjects(blockers, false)[0] || null; }; ws.rayAt = e => { ray(e); return rc.ray; }; ws.rayOn = (e, m) => { ray(e); return rc.intersectObject(m, false)[0] || null; }; ws.point = (e, d, o) => { ray(e); return o.copy(rc.ray.origin).addScaledVector(rc.ray.direction, d); };
  const BALL = coarse ? 'Hold it up to the hoop, or flick it' : 'Hold it up to the hoop to take a shot, or flick it up to throw';
  function hold(e, d = down) { // whatever is in your hand goes where you point: over the floor, a table, against a wall
    const h = d.h, b = h.body; ray(e); const hit = rc.intersectObjects(blockers, false)[0]; let p = d.at || (d.at = V());
    if (hit && hit.distance < 6500) { const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld); p.copy(hit.point).addScaledVector(n, Math.min(b.R, 190) * .7 + 14); } else p.copy(rc.ray.origin).addScaledVector(rc.ray.direction, 3200);
    p.y = Math.max(b.R * .4, p.y + d.lift); if (b.kind === 'ball') { const was = b.over, now = ws.ballAim(rc.ray, b, p); if (now !== was) say(now ? 'Let go to take it to the line' : BALL); (d.trail ||= []).push([performance.now(), e.clientX, e.clientY]); if (d.trail.length > 12) d.trail.shift(); } b.drive = { at: p, k: 17, max: 9000, q: h.held ? h.held() : null }; phys.wake(b); dirty = true;
  }
  host.addEventListener('wheel', e => {
    if (ws.reader.on || e.target.closest('.paper')) return; e.preventDefault(); if (ws.court.on) { if (Math.abs(e.deltaY) > 20) back(); return; } const d = clamp(e.deltaY * (e.deltaMode ? 32 : 1), -160, 160); dirty = true; if (chaser) return;
    if (soft) { soft.lift = clamp(soft.lift - d * 1.4, -200, 2200); hold(soft.e, soft); return; }
    if (down?.live && down.h?.body) { down.lift = clamp(down.lift - d * 1.4, -200, 2200); hold(down.e); return; }
    if (focus) { const L = focus.p.distanceTo(focus.t); offGoal.z = clamp(offGoal.z - d * L * .0016, -L * .3, L * .62); if (d > 0 && offGoal.z <= -L * .29) back(); return; }
    walk(d);
  }, { passive: false });
  function walk(d) { // d: how far the wheel or the finger moved, in pixels
    if (goal > ROUTE.length - 1.02 && s > ROUTE.length - 1.3 && d > 0 && Math.abs(offGoal.yaw) < .8) { push = Math.min(1.05, push + d / 620); say('Keep scrolling to go through to Year 2'); if (push > 1) leave(); return; }
    spin = null; rush = false; goal = clamp(clamp(goal + d * .0017, s - 1.5, s + 1.5), 0, ROUTE.length - 1); { // (you stop soon after your hand does)
       offGoal.yaw = Math.atan2(Math.sin(offGoal.yaw), Math.cos(offGoal.yaw)); off.yaw += Math.round((offGoal.yaw - off.yaw) / TAU) * TAU; const k = Math.exp(-Math.abs(d) * .0022); for (const n in offGoal) offGoal[n] *= k; } // wherever you were looking, your head comes back to the front bit by bit as you walk on
  }
  canvas.addEventListener('pointerdown', e => {
    canvas.focus({ preventScroll: true }); if (ws.court.on) { if (e.button === 2) back(); else if (!e.button && !touches.size) { if (e.pointerType === 'touch') touches.set(e.pointerId, [e.clientX, e.clientY]); try { canvas.setPointerCapture(e.pointerId); } catch { } ws.court.down(e); } return; } if (ws.race.driving && e.button === 0) return; if (e.pointerType === 'touch') { touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 2) { letGo(); pinch = 0; down = null; return; } }
    try { canvas.setPointerCapture(e.pointerId); } catch { } if (e.button === 0 && ws.hand.it && ws.hand.startLine(e)) { down = { x: e.clientX, y: e.clientY, b: 0, moved: 9, pen: true, e }; return; } const q = e.button === 0 ? pick(e) : null; down = { x: e.clientX, y: e.clientY, b: e.button, moved: 0, h: q?.st && !q.h?.far ? null : q?.h, hit: q?.hit, st: q?.st, lift: 0, e, live: false, t: performance.now() }; if (e.button === 1) e.preventDefault(); if (!down.st && down.h?.hold && !q.h.slide?.()) { down.live = down.hold = true; q.h.down(q.hit); }
  });
  canvas.addEventListener('pointermove', e => {
    if (ws.court.on) { ws.court.aim(e); return; }
    if (touches.has(e.pointerId)) { const o = touches.get(e.pointerId), n = [e.clientX, e.clientY]; touches.set(e.pointerId, n); if (touches.size === 2) { const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) { const L = focus ? focus.p.distanceTo(focus.t) : 4200; offGoal.z = clamp(offGoal.z + (d - pinch) * L * .003, -L * .3, L * .62); } pinch = d; offGoal.yaw += (n[0] - o[0]) * .002; offGoal.pitch = clamp(offGoal.pitch + (n[1] - o[1]) * .002, -1.35, 1.35); dirty = true; return; } }
    if (down?.pen) { for (const c of e.getCoalescedEvents?.() || [e]) ws.hand.line(c); return; }
    if (!down && soft) { hold(e, soft); say('Click to put it down · scroll to lift it'); return; }
    if (!down && ws.hand.it) { if (e.pointerType !== 'touch') { const q = ws.hand.aim(e); say(ws.hand.hint(q)); } return; }
    if (!down) { if (e.pointerType !== 'touch') { const q = pick(e), n = q?.st || q?.h; if (over?.over && n !== over) over.over(null); if (q && !q.st) q.h.over?.(q.hit); if (q) say(q.st ? q.st.name : typeof q.h.hint === 'function' ? q.h.hint() : q.h.hint); if (n !== over) { over = n; if (!n) say(''); canvas.style.cursor = !n ? '' : q.st ? 'zoom-in' : n.body || n.grab ? 'grab' : 'pointer'; } } return; }
    const dx = e.clientX - down.x, dy = e.clientY - down.y; down.x = e.clientX; down.y = e.clientY; down.e = e; down.moved += Math.abs(dx) + Math.abs(dy); if (down.hold) { if (down.h.paint) { ray(e); down.h.paint(rc.ray); } return; } if (down.moved < 5) return; dirty = true;
    if (down.b === 1) { offGoal.yaw += dx * .0036; offGoal.pitch = clamp(offGoal.pitch + dy * .003, -1.35, 1.35); return; } if (down.b !== 0) return;
    if (down.tool) { ws.hand.aim(e); say(ws.hand.hint(null)); return; } if (down.h?.tool && !ws.hand.it) { ws.hand.take(down.h.tool, e); ws.hand.drag = true; down.tool = true; down.h = null; return; }
    if (down.h?.body && !down.h.fixed && !ws.hand.it) { if (!down.live) { down.live = true; canvas.style.cursor = 'grabbing'; down.h.grab?.(); say(down.h.body.kind === 'ball' ? BALL : coarse ? '' : 'Scroll to lift it higher or lower'); } hold(e); return; }
    if (down.h?.grab) { if (!down.live) { down.live = true; canvas.style.cursor = 'grabbing'; down.h.grab(down.hit); } ray(e); down.h.move(dx, dy, rc.ray); return; }
    if (e.pointerType === 'touch' && !focus) { down.ax ??= Math.abs(dx) > Math.abs(dy) ? 1 : 2; if (down.ax === 2) { walk(-dy * 3.4); } else offGoal.yaw -= dx * .0042; return; }
    const L = focus ? P.distanceTo(focus.t) : 4200, k = L * 2 * Math.tan(camera.fov * Math.PI / 360) / Hh; offGoal.x = clamp(offGoal.x - dx * k, -2600, 2600); offGoal.y = clamp(offGoal.y + dy * k, -1100, 1400);
  });
  function letGo() { if (!down) return; const h = down.h; if (down.hold) h.up(); else if (down.live && h?.body) { h.body.drive = null; if (h.body.kind === 'ball') { const n = performance.now(), T = (down.trail || []).filter(q => n - q[0] < 110), a = T[0], z = T.at(-1), dt = a ? Math.max(16, z[0] - a[0]) : 1, r = canvas.getBoundingClientRect(); ws.ballDrop(h.body, a ? (z[1] - a[1]) / dt : 0, a ? (z[2] - a[2]) / dt : 0, down.x - r.left, down.y - r.top, r.width, r.height); } h.drop?.(h.body); say(''); } else if (down.live) h?.drop?.(); canvas.style.cursor = ''; over = null; }
  const upH = e => { touches.delete(e.pointerId); if (ws.court.on && !down) return ws.court.up(); if (!down) return; const d = down; if (d.pen) { ws.hand.stopLine(); down = null; return; } letGo(); down = null; if (d.tool) { ws.hand.click(e); if (ws.hand.it) ws.hand.drag = false; return; } if (d.moved >= 5) return; if (soft && d.b !== 1) return drop(); if (d.b === 2) return ws.hand.back() || back(); if (d.b === 0 && ws.hand.it && !d.st && !ws.hand.other(d)) { if (e.pointerType === 'touch') ws.hand.aim(e); return void ws.hand.click(e); } if (d.b === 0 && d.st) return enter(d.st, d.hit.point); if (d.b === 0 && d.h && !d.hold) d.h.click ? d.h.click(d.hit) : d.h.body && toss(d.h.body); };
  ws.lift = (h, e) => { soft = { h, lift: 0, e: e || down?.e }; phys.wake(h.body); canvas.style.cursor = 'grabbing'; if (soft.e) hold(soft.e, soft); say(coarse ? 'Tap where it goes' : 'Click to put it down · scroll to lift it'); }; function drop() { const h = soft.h; h.body.drive = null; h.body.v.multiplyScalar(.25); soft = null; h.drop?.(h.body); canvas.style.cursor = ''; over = null; say(''); dirty = true; }
  const toss = b => { b.v.y += 1500; b.w.set((Math.random() - .5) * 8, (Math.random() - .5) * 8, (Math.random() - .5) * 8); phys.wake(b); dirty = true; };
  canvas.addEventListener('pointerup', upH); canvas.addEventListener('pointercancel', e => { touches.delete(e.pointerId); if (ws.court.on) ws.court.up(); letGo(); down = null; }); canvas.addEventListener('contextmenu', e => e.preventDefault());
  function back() { if (ws.court.stop()) { tween(); focus = null; clearOff(); dirty = true; return; } if (ws.paper?.close() || ws.reader.close()) return; if (ws.race.driving) return ws.race.stop(); if (ws.track.driving) return ws.track.drive(false); if (Object.values(offGoal).some(v => Math.abs(v) > .02)) { clearOff(); dirty = true; if (!focus) return; } if (focus) { tween(); focus = null; clearOff(); dirty = true; return; } const st = STOPS.filter(x => x.i < goal - .5).pop(); if (st) go(st.id); }
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (soft) return drop(); return ws.hand.back() || back(); } if (e.target.closest?.('input,textarea,select,button,a,.paper,.ws-screen') || e.ctrlKey || e.metaKey || e.altKey) return; const at = STOPS.indexOf(stopNear(goal)); if (ws.onKey?.(e)) { e.preventDefault(); return; }
    if (['ArrowDown', 'PageDown', 'ArrowRight'].includes(e.key)) { e.preventDefault(); go(STOPS[Math.min(at + 1, STOPS.length - 1)].id); } else if (['ArrowUp', 'PageUp', 'ArrowLeft'].includes(e.key)) { e.preventDefault(); go(STOPS[Math.max(at - 1, 0)].id); }
    else if (e.key === 'Home') go('front'); else if (e.key === 'End') go('exit'); else if (e.key === 'Enter' && s < 1) go('start'); else if (e.key === 'l' || e.key === 'L') ws.night(); else if (e.key === ' ' && !e.repeat) { const x = { engineer: ws.engine, powertrain: ws.flywheel, bolts: ws.rig }[ws.stop()], y = { data: ws.data.pour, design: ws.wall.tap }[ws.stop()]; if (x || y) { e.preventDefault(); x ? x.press() : y(); } }
  });
  ws.onKey = e => ws.court.key(e, true) ? true : ws.race.driving ? ws.race.key(e, true) : ws.track.driving ? ws.track.key(e, true) : e.key === 't' || e.key === 'T' ? (ws.loose.tidy(), true) : false; document.addEventListener('visibilitychange', () => { ws.engine.release(); ws.flywheel.release(); ws.rig.release(); if (document.hidden) (hushed = liveCtx())?.suspend(); else { hushed?.resume(); hushed = null; last = performance.now(); } }); let hushed = null; addEventListener('blur', () => { for (const t of [ws.track, ws.race]) for (const k in t.keys) t.keys[k] = false; });
  addEventListener('keyup', e => { ws.court.key(e, false); ws.track.key(e, false); ws.race.key(e, false); if (e.key === ' ') { ws.engine.release(); ws.flywheel.release(); ws.rig.release(); } });
  // out: the door swings open, you walk into the dark passage, and Year 2 begins in the dark
  const lane = shell.street, soon = [() => ws.snd.ready(), ...Array(lane.left).fill(() => { lane.build(); dirty = true; }), () => ws.engine.hang(), () => ws.race.ready(), () => shell.exit.load(t => { renderer.initTexture(t); ws.wake(); }), ...ws.reader.parts]; let push = 0, out = 0, early = 0, calm = 0, even = 0, heldTo = performance.now() + 4500, from = null, gone = false; // from: how the picture sat on the page before it took the whole window
  function leave() { if (out) return; prepare('year2/'); try { sessionStorage.setItem('year1-walk', '1'); sessionStorage.setItem('year1-out', '1'); } catch { } if (reduced) { location.href = 'year2/'; return; } goal = ROUTE.length - 1; if (s < goal - 1.5) s = goal; if (focus) tween(); focus = null; clearOff(); out = 1e-6; gone = false; ws.engine.stop(); ws.flywheel.stop(); ws.rig.stop(); shell.exit.load(); ws.snd.door('open', .6); ws.snd.door('creak', .22, null, { wait: .15 });
    wide(); size(); from[2] = Math.tan(camera.fov * Math.PI / 360) * Hh / from[3]; dirty = true; }
  function wide() { root.classList.remove('leaving'); const r = host.getBoundingClientRect(); root.classList.add('leaving'); from = [innerWidth / 2 - r.left - r.width / 2, innerHeight / 2 - r.top - r.height / 2, Math.tan(lensFor(r.width / r.height) * Math.PI / 360) * innerHeight / r.height, r.height]; }
  // the last frame here is the first frame there: hand it over, so the page changes behind a picture that does not move
  function handOver() { gone = true; try { const k = Math.min(1, 1600 / canvas.width), c = document.createElement('canvas'); c.width = canvas.width * k | 0; c.height = canvas.height * k | 0; c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height); sessionStorage.setItem('year1-snap', c.toDataURL('image/jpeg', .86)); } catch { } location.href = 'year2/'; }
  addEventListener('pageshow', e => { if (!e.persisted) return; out = push = coming = 0; gone = false; root.classList.remove('leaving'); camera.clearViewOffset(); size(); try { sessionStorage.removeItem('year1-walk'); } catch { } last = performance.now(); dirty = true; });
  ws.ticks.push(dt => { const x = shell.exit, to = out || coming > .45 ? 1 : push * .42; if (coming && lifted) { coming = Math.max(0, coming - dt / 2.6); if (!coming) { root.classList.remove('leaving'); camera.clearViewOffset(); size(); say(coarse ? 'Swipe down to walk back through the workshop' : 'Scroll up to walk back through the workshop'); setTimeout(() => { if (/walk back through/.test(hint.textContent)) say(''); }, 3600); } } if (out) out = Math.min(1, out + dt / 3); else if (push > 0) push = Math.max(0, push - dt * .35); if (Math.abs(x.open - to) < .001) return out > 0 || coming > 0; x.set(x.open + (to - x.open) * (1 - Math.exp(-dt * (out ? 3.4 : push ? 12 : 5)))); if (Math.abs(x.open - to) < .001) x.set(to); renderer.shadowMap.needsUpdate = true; return true; });
  let fetched = false, been = false; const ahead = () => { if (s < ROUTE.length - 3) been = true; if (fetched || !been || s < STOP.design) return; fetched = true; soon.push(() => prepare('year2/')); shell.exit.load(t => { renderer.initTexture(t); ws.wake(); }); for (const h of ['year2/', 'year2/year2.css', 'year2/graffiti.js', 'year2/corridor.js', 'pulsync/visualiser/room-kit.js']) { const l = document.createElement('link'); l.rel = 'prefetch'; l.href = h; document.head.append(l); } };

  /* ---------- the introduction, lettered on the street wall: real text, bent to the wall's perspective ---------- */
  const baseT = V(); let joltClock = 0; const corner = [V(), V(), V(), V()]; let introOn = null;
  function placeIntro() {
    const on = s < 2.2 && camera.position.z > 2; if (on !== introOn) { introOn = on; intro.hidden = !on; } if (!on) return;
    const { x0, y1, w } = front, h = w * intro.offsetHeight / intro.offsetWidth;
    [[x0, y1], [x0 + w, y1], [x0 + w, y1 - h], [x0, y1 - h]].forEach(([x, y], i) => corner[i].set(x, y, 2).project(camera)); if (corner.some(c => c.z > 1)) { intro.style.visibility = 'hidden'; return; } intro.style.visibility = '';
    intro.style.transform = quad(intro.offsetWidth, intro.offsetHeight, corner.map(c => [(c.x + 1) / 2 * W, (1 - c.y) / 2 * Hh]));
  }

  /* ---------- each frame ---------- */
  let closeUp = false, last = performance.now(), shown = 0, frameDt = .016, slow = 0, n60 = 0, tuned = 0, res0 = 0; // res0 < 0: a softer picture did not help, so stop trying
  function frame(now) {
    requestAnimationFrame(frame); const was = last, dt = Math.min(.05, Math.max(.001, (now - last) / 1000)); last = now; frameDt = dt; if (ws.reader.full) { if (ws.reader.held) { for (const [x] of ws.exhibits) x.step(dt, false, 99); ws.snd.step(dt); } return; } // the page covers the room: nothing to draw, and what was running runs down
    { const d = Math.abs(goal - s), k = rush ? clamp((d - .9) / 1.6, 0, 1) : 0, w = k * k * (3 - 2 * k); // on a long walk past everything you look down the hall, not left and right
      if (d > .0004 || Math.abs(going.v) > .002) { s = clamp(settle(s, goal, going, .5, lerp(paceAt(s) * (1 + Math.max(0, d - .7) * .5), paceAt(s, stride) * clamp(1 + (d - 1.6) * .9, 1, 4), w), dt), 0, ROUTE.length - 1); dirty = true; } else { if (s !== goal) { s = goal; dirty = true; } going.v = 0; rush = false; }
      if (hall.k !== w) { hall.k = settle(hall.k, w, hall, .4, 3, dt); if (Math.abs(hall.k - w) < .001) { hall.k = w; hall.v = 0; } dirty = true; } }
    if (!!focus !== closeUp) { closeUp = !!focus; root.classList.toggle('close-up', closeUp); }
    if (spin) { if (down || touches.size) spin = null; else { spin.k = reduced ? 1 : Math.min(1, spin.k + dt / 1.9); off.yaw = offGoal.yaw = lerp(spin.a, spin.b, easeInOut(spin.k)); dirty = true; if (spin.k >= 1) spin = null; } }
    { const v = s > .3 ? '' : Math.abs(Math.sin(off.yaw / 2)) > .4 ? 'Back to the door' : 'Look at the street'; if (turner.textContent !== v) { turner.textContent = v; turner.hidden = !v; } }
    let still = true; for (const k in off) { const d = offGoal[k] - off[k]; if (Math.abs(d) > (k === 'yaw' || k === 'pitch' ? 1e-4 : .05)) { off[k] += d * (1 - Math.exp(-dt * (down || touches.size || k === 'z' ? 13 : 4.2))); still = false; } else off[k] = offGoal[k]; } if (!still) dirty = true;
    if (Math.abs(nightGoal - night) > .001) { night += (nightGoal - night) * (1 - Math.exp(-dt * 9)); if (Math.abs(nightGoal - night) < .004) night = nightGoal; setNight(night); scene.background.copy(dayBg).lerp(nightBg, night); scene.fog.color.copy(scene.background); sun.intensity = lerp(2.5, .5, night); skyL.intensity = lerp(2, .6, night); dirty = true; }
    const dk = clamp((s - 1) / .7, 0, 1) * /* (it opens when you can reach it, and is heard only then) */ (1 - clamp((s - 2.7) / .5, 0, 1)); if (dk !== shell.door.open) { const D = [DOOR.x, 1100, -120], was = shell.door.open; if (dk > was && was < .02) { ws.snd.door('open', .5, D); ws.snd.door('creak', .16, D, { rate: 1.15, wait: .25 }); } else if (dk < was && dk < .02) ws.snd.door('open', .4, D, { len: .5 }); shell.door.set(easeInOut(dk)); shell.door.open = dk; renderer.shadowMap.needsUpdate = true; dirty = true; }
    // the exhibits you are near run themselves
    let moved = false; for (const [x, i, r, back] of ws.exhibits) moved = x.step(dt, s > i - (back ?? r) && s < i + r || !!x.heard, s - i) || moved; ws.snd.step(dt);
    if (phys.step(dt, now / 1000)) { renderer.shadowMap.needsUpdate = true; moved = true; } for (const f of ws.ticks) moved = f(dt, now) || moved;
    if (joltK > 0) { joltK = Math.max(0, joltK - dt * 2.6); if ((joltClock += dt) > 1 / 12 || !joltK) { joltClock = 0; post.u.uShift.value = 1 + joltK * 9 * (.5 + Math.random()); post.u.uSlip.value.set(joltK * .05, Math.random() * 40); } moved = true; }
    if (tw.k < 1) { tw.k = Math.min(1, tw.k + dt / tw.len); moved = true; }
    // the heavy things are made ready while the visitor stands still, never during a walk: the sounds, the blueprint, the race table, the picture of Year 2
    if (early < soon.length && shown > 30) { calm = Math.abs(goal - s) < .003 && tw.k >= 1 && !spin && Math.abs(offGoal.yaw - off.yaw) < .01 && !down && !out && !coming ? calm + 1 : 0; if (calm > (early ? 50 : 10)) { calm = 0; soon[early++](); } }
    if (s < 1.2 && Math.abs(Math.sin(off.yaw / 2)) > .22 && !document.hidden) { if (lane.left) { lane.build(); dirty = true; } else if (!reduced) moved = lane.tick(dt) || moved; } // the street behind you moves while you look at it
    if (moved) { dirty = true; shell.outside(dt); } // the cranes outside only move while something else is being drawn
    if (!dirty) { slow = n60 = 0; return; } dirty = false;
    // a machine that cannot keep up gets a slightly softer picture instead of a jerky one
    if (shown > 90 && res0 >= 0 && res > .55) { slow += now - was; if (++n60 >= 50) { const ms = slow / n60; slow = n60 = 0; if (tuned && ms > tuned * .94) { res = res0; tuned = 0; res0 = -1; size(); } else if (ms > 25 && res0 >= 0) { tuned = ms; res0 = res; res = Math.max(.55, res * .84); size(); } } }
    at(posC, s / (ROUTE.length - 1), P); gaze(s, e0); if (hall.k) { e0.x = lerp(e0.x, 0, hall.k); e0.y = lerp(e0.y, -.045, hall.k); } aimed(e0, T).multiplyScalar(e0.z).add(P);
    if (focus) { P.copy(focus.p); T.copy(focus.t); }
    if (tw.k < 1) { yawPitch(P, T, e1); e1.x = turnTo(tw.e.x, e1.x); if (tw.fresh) { tw.fresh = false; tw.len = clamp(Math.max(tw.p.distanceTo(P) / 2400, Math.hypot(e1.x - tw.e.x, e1.y - tw.e.y) / 1.15), .75, 1.7); } const e = soft5(tw.k); P.lerpVectors(tw.p, P, e); e1.lerpVectors(tw.e, e1, e); aimed(e1, T).multiplyScalar(e1.z).add(P); }
    if (chaser || ck > 0) { ck = clamp(ck + (chaser ? frameDt : -frameDt) / (reduced ? .01 : .9), 0, 1); if (chaser) { const [a, b] = chaser(frameDt), k = chaser.lens ? 1 : 1 - Math.exp(-frameDt * 9); cp.lerp(a, k); ct.lerp(b, k); } const e = easeInOut(ck); P.lerp(cp, e); T.lerp(ct, e); dirty = true; if (lens) { lensAt = e; camera.near = lerp(60, lens.near, e ** .35); camera.fov = lerp(fov0, Math.max(fov0, lens.fov), e); camera.updateProjectionMatrix(); } } else if (lensAt) { lensAt = 0; camera.near = 60; camera.fov = fov0; camera.updateProjectionMatrix(); } // down among small things the camera sees closer and wider
    if (out) { const q = clamp((out - .08) / .92, 0, 1), e = q * q * (3 - 2 * q), v = Math.min(1, out * 1.6), a = v * v * (3 - 2 * v); { const a = (1 - e) * (1 - e), b = 2 * e * (1 - e), c = e * e, E = shell.exit.eye; P.set(P.x * a + (EXIT.x - 260) * b + E.x * c, P.y * a + 1650 * b + E.y * c, P.z * a + (HALL.back + 1250) * b + E.z * c); } T.lerp(shell.exit.look, e); camera.fov = 2 * Math.atan(lerp(from[2], Math.tan((camera.aspect < .8 ? 72 : 55) * Math.PI / 360), e)) * 180 / Math.PI; camera.setViewOffset(W, Hh, from[0] * (1 - a), from[1] * (1 - a), W, Hh); }
    dir.copy(T).sub(P); baseT.copy(T); right.crossVectors(dir, up).normalize(); if (off.yaw || off.pitch) { const lean = Math.asin(clamp(dir.y / dir.length(), -1, 1)); dir.applyAxisAngle(right, clamp(-off.pitch, -1.45 - lean, 1.45 - lean)).applyAxisAngle(up, -off.yaw); }
    P.addScaledVector(right, off.x).addScaledVector(dir, off.z / dir.length()); P.y = Math.max(lensAt ? 60 : 250, P.y + off.y);
    if (coming) { const e = easeInOut(Math.min(1, coming * 1.08)), a = e; P.lerp(inP, e); dir.normalize().lerp(inD, e); camera.fov = 2 * Math.atan(lerp(from[2], Math.tan(fov0 * Math.PI / 360), e)) * 180 / Math.PI; camera.setViewOffset(W, Hh, from[0] * (1 - a), from[1] * (1 - a), W, Hh); }
    camera.position.copy(P); camera.lookAt(T.copy(P).add(dir));
    { const riding = chaser || ck > 0, k = ws.snd.feet.walk(frameDt, riding ? NaN : P.x - right.x * off.x, P.z - right.z * off.x, 'hard', camera.position.z > 0 ? .15 : .2); if (!reduced) camera.position.y -= k * 15; if (k > .01) dirty = true; } // a step for every stride, and the head dips with it
    placeIntro(); ws.reader.place(); mark(); ahead();
    renderer.info.reset(); renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.setRenderTarget(null); post.draw(renderer); if (out === 1 && !gone) handOver();
    if (!shown++) root.classList.add('ready3d');
    if (!lifted) { // in from Year 2, its last picture is held until the table is built and the frames run evenly
      dirty = true; if (coming && shown === 2) { ws.race.ready(true); if (mayPlay() && !early) soon[early++](); } even = now - was < 26 ? even + 1 : 0;
      if (shown > 5 && (!coming || even > 8 && !ws.hanging && document.fonts.status === 'loaded' || now > heldTo)) { lifted = true; root.classList.add('returned'); }
    }
  }
  /* ---------- the page's own tabs, brand and counter follow you round ---------- */
  document.addEventListener('click', e => { const a = e.target.closest?.('a[href^="#"],a[data-walk]'); if (!a || !root.classList.contains('has3d')) return; const id = a.dataset.walk || a.getAttribute('href').slice(1); const page = ['contact', 'record', 'offspec'].includes(id); if (ws.reader.on && !a.dataset.walk && (page || !ws.reader.held || !a.closest('.thumbs'))) return; // inside the page, its own links work as they do on any page
    e.preventDefault(); e.stopPropagation(); ws.paper.close(); if (page) ws.reader.hold(document.getElementById(id)); else go(id === 'cover' || id === 'main' ? 'front' : id); }, true);
  document.querySelector('.ws-walk').addEventListener('click', e => { if (ws.reader.close()) e.preventDefault(); }); $('ws-page').addEventListener('click', () => ws.reader.open());
  const tabs = [...document.querySelectorAll('.thumbs a')]; let tabAt = -1, barAt = '';
  function mark() { if (ws.reader.on) return; const n = STOPS.indexOf(stopNear(s)), fb = ws.track.driving ? 'bar-track' : focus?.st?.bar || (focus?.st?.bar === '' ? '-' : ''); if (n === tabAt && fb === barAt) return; tabAt = n; barAt = fb; root.dataset.stop = STOPS[n].id;  tabs.forEach(a => a.setAttribute('aria-current', String(a.dataset.tab === STOPS[n].of))); roll('page-roll', Math.max(0, STOPS.filter(x => x.of === x.id).findIndex(x => x.id === STOPS[n].of) - 1)); document.querySelectorAll('.ws-bar').forEach(b => b.classList.toggle('on', fb ? b.id === fb : b.dataset.at === STOPS[n].id)); document.querySelectorAll('.ws-read').forEach(b => { b.hidden = b.dataset.at !== STOPS[n].of; }); }
  const at = (c, u, o) => c.getPoint(clamp(u, 0, 1), o); // by station, not by length: s = 3 is exactly ROUTE[3]
  ws.still.done(scene); const deep = scene.children.filter(o => o.userData.far !== undefined); let cullZ = 1e9; // what is a hall's length away behind three walls is not drawn
  ws.ticks.push(() => { if (Math.abs(P.z - cullZ) < 400) return false; cullZ = P.z; let changed = false; for (const o of deep) { const v = o.userData.far > cullZ - 19000; if (o.visible !== v) { o.visible = v; changed = true; } } return changed; }); addEventListener('resize', size);
  const set = () => { if (coming) { wide(); shell.exit.set(1); } size(); renderer.shadowMap.needsUpdate = true; }; set();
  if (made) for (const f of soon.splice(1)) f(); // what waits for a quiet moment otherwise (all but the sound)
  const there = ready(renderer, scene, camera, { target, screen: post.scene }); if (!made) warmAudio(); // (opening the sound device stops everything for a moment: now, while the graphics card builds its shaders, there is nothing to stop)
  there.then(() => {
    if (!made) { requestAnimationFrame(frame); return; }
    frame(performance.now()); const all = () => { if (!unseen()) return; upload(renderer, scene); setTimeout(all, 500); }; all(); // drawn once, unseen, so that all of it is on the graphics card, also what is not in view yet or is painted a little later
    seen(() => { arrive(); if (!coming) { camera.clearViewOffset(); shell.exit.set(0); } set(); last = performance.now(); heldTo = last + 4500; lifted = !document.querySelector('.ret-cover'); dirty = true; setTimeout(soon[early++], 60); }); // (the sound while the two pictures still melt)
  });
  expose('workshop', ws); window.__ws = ws; step.done();
  return ws;
}

/* ---------- printing: the yellow plate a little out of register, more so away from the middle ---------- */
function makePost(target) {
  const u = { tMap: { value: target.texture }, uPx: { value: new THREE.Vector2() }, uDpr: { value: 1 }, uShift: { value: 1 }, uSlip: { value: new THREE.Vector2() }, uNight: U.uNight, uZinc: { value: raw(0xE3B505) } };
  const m = new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `
    varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uPx; uniform vec2 uSlip; uniform float uDpr, uShift, uNight; uniform vec3 uZinc;
    float dark(vec3 c) { return 1.0 - smoothstep(0.1, 0.75, dot(c, vec3(0.3, 0.59, 0.11))); }
    void main() {
      vec2 vUv = vUv; if (uSlip.x > 0.0) { float r = fract(sin(floor(vUv.y * 22.0 + uSlip.y) * 91.7) * 4373.0); vUv.x += (r - 0.5) * uSlip.x * step(0.55, r); }
      vec2 c = vUv - 0.5; float away = smoothstep(0.12, 0.72, length(c));
      vec2 o = (vec2(0.9, -0.7) * 0.6 + c * 4.2 * away) * uShift * uDpr * uPx * away;
      vec3 a = texture2D(tMap, vUv).rgb, b = texture2D(tMap, vUv + o * 1.6).rgb, d = texture2D(tMap, vUv - o).rgb;
      float ghost = dark(b) * (1.0 - dark(a)) * (1.0 - uNight), g2 = dark(d) * (1.0 - dark(a)) * (1.0 - uNight);
      a = mix(a, min(a, uZinc), ghost * 0.5 * away); a = mix(a, a * 0.82, g2 * 0.2 * away);
      gl_FragColor = vec4(a, 1.0);
    }` });
  const tri = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), sc = new THREE.Scene(), cam = new THREE.Camera(); tri.frustumCulled = false; sc.add(tri);
  return { u, scene: sc, draw(r) { r.render(sc, cam); } };
}
