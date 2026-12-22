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
import { buildFx } from './fx.js';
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
import { liveCtx } from '../js/sound.js';
import { reduced, coarse, clamp, lerp, easeInOut, expose, roll } from '../js/util.js';

const $ = id => document.getElementById(id), root = document.documentElement;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const MID_Z = { front: 1e9, start: 1e9, engineer: -4600, powertrain: -10400, bolts: 1e9, data: -15400, design: -19400, track: -23800, exit: -1e9 };

/* ---------- the route: where you stand and what you look at. `stop` is a place to pause ---------- */
export const ROUTE = [
  { p: [-600, 1580, 4650], t: [-600, 1580, 0], stop: 'front' },
  { p: [1130, 1600, 1500], t: [1700, 1520, -1750] },
  { p: [1230, 1600, -330], t: [2050, 1450, -1750], stop: 'start' }, // the board that says how to get around
  { p: [1500, 1620, -1980], t: [2650, 1390, -7400], stop: 'engineer', tall: [[1700, 1640, -1500], [2350, 1300, -5600]] },
  { p: [-900, 1610, -5000], t: [-2300, 1500, -9800] },
  { p: [-2650, 1610, -8150], t: [-2750, 1480, -12400], stop: 'powertrain', tall: [[-3300, 1620, -7250], [-3300, 1330, -12400]] },
  { p: [420, 1640, -9960], t: [3000, 1130, -8760], stop: 'bolts', of: 'powertrain', tall: [[60, 1660, -10130], [3230, 1130, -8900]] }, // the same section, across the aisle
  { p: [2750, 1640, -13150], t: [2750, 1560, -17400], stop: 'data', tall: [[2430, 1640, -11850], [2430, 1180, -17400]] },
  { p: [0, 1610, -14900], t: [-3500, 1550, -18450] },
  { p: [-2750, 1610, -17150], t: [-2750, 1520, -21400], stop: 'design', tall: [[-2880, 1640, -14950], [-2880, 1230, -21400]] },
  { p: [600, 1680, -18900], t: [900, 1400, -23000] },
  { p: [1500, 2280, -20500], t: [-120, 640, -24600], stop: 'track', tall: [[1000, 2450, -19300], [100, 760, -24700]] },
  { p: [3300, 1650, -23600], t: [3850, 1500, -27400] },
  { p: [3450, 1660, -22900], t: [3920, 1500, -27500], stop: 'exit', tall: [[3900, 1720, -21900], [4120, 1420, -27500]] },
];
export const STOPS = ROUTE.map((r, i) => r.stop && { id: r.stop, i, of: r.of || r.stop }).filter(Boolean);

export async function start() {
  const host = $('workshop'), canvas = $('ws-canvas');
  await Promise.race([Promise.all(['900 40px "Archivo"', '700 40px "Archivo"', '400 40px "Archivo"', '600 40px "JetBrains Mono"'].map(f => document.fonts.load(f, 'Aa0')).concat(['900 40px "Noto Sans TC"', '700 40px "Noto Sans TC"', '900 40px "Noto Serif TC"'].map(f => document.fonts.load(f, '司徒兆浚工程師動力總成數據設計出口年級歡迎參觀')))).catch(() => {}), new Promise(r => setTimeout(r, 2600))]);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // colours are drawn exactly as written
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false;
  setAniso(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  const scene = new THREE.Scene(), dayBg = raw(PAPER), nightBg = raw(INK).multiplyScalar(1.2); scene.background = dayBg.clone(); scene.fog = new THREE.Fog(scene.background, 13000, 42000);
  const camera = new THREE.PerspectiveCamera(46, 1, 60, 60000);

  /* ---------- light: one sun through the roof, one sky ---------- */
  const sun = new THREE.DirectionalLight(0xffffff, 2.5), skyL = new THREE.HemisphereLight(0xffffff, 0xB8B8B0, 2); scene.add(sun, sun.target, skyL);
  sun.position.set(-5200, 14000, -13500 + 9000); sun.target.position.set(0, 0, -13500); sun.castShadow = true; sun.shadow.mapSize.set(2048, 4096); sun.shadow.bias = -.0006; sun.shadow.normalBias = 14;
  { const c = sun.shadow.camera; c.left = -7600; c.right = 7600; c.top = 17500; c.bottom = -17500; c.near = 1000; c.far = 32000; c.updateProjectionMatrix(); }

  /* ---------- the route as smooth curves ---------- */
  const curve = k => new THREE.CatmullRomCurve3(ROUTE.map(r => V(...r[k])), false, 'centripetal'), posC = curve('p'), tarC = curve('t');
  const floor = new THREE.CatmullRomCurve3([[1200, 0, 1800], [1200, 0, 600], [1200, 0, -300], [900, 0, -2600], [-900, 0, -5300], [-2700, 0, -8300], [-1500, 0, -10300], [700, 0, -11200], [2600, 0, -13300], [1600, 0, -15100], [-900, 0, -16000], [-2700, 0, -17500], [-1500, 0, -19300], [900, 0, -20300], [2300, 0, -22300], [3500, 0, -24200], [3900, 0, -26200], [3900, 0, -27700]].map(p => V(...p)));
  const shell = buildShell(scene, floor);
  $('ws-enter').addEventListener('click', () => go('start'));

  /* ---------- size ---------- */
  let W = 1, Hh = 1, res = 1, dpr = 1; const target = new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.UnsignedByteType, depthBuffer: true });
  const post = makePost(target);
  function size() {
    W = host.clientWidth || innerWidth; Hh = host.clientHeight || innerHeight; dpr = Math.min(devicePixelRatio || 1, coarse ? 1.75 : 2) * res; renderer.setPixelRatio(dpr); renderer.setSize(W, Hh, false);
    target.setSize(Math.round(W * dpr), Math.round(Hh * dpr)); post.u.uPx.value.set(1 / (W * dpr), 1 / (Hh * dpr)); post.u.uDpr.value = dpr;
    const a = W / Hh, k = Math.tan(23 * Math.PI / 180); camera.aspect = a; camera.fov = clamp(2 * Math.atan(a >= 1.5 ? k : k * 1.5 / a) * 180 / Math.PI, 46, 74); fov0 = camera.fov; camera.updateProjectionMatrix(); sizeInk(W, Hh, dpr);
    { const k = clamp((1.15 - a) / .5, 0, 1); ROUTE.forEach((r, i) => { if (!r.tall) return; posC.points[i].set(...r.p).lerp(V(...r.tall[0]), k); tarC.points[i].set(...r.t).lerp(V(...r.tall[1]), k); }); } // an upright screen stands further back, so whole exhibits fit across it
    layoutFront(a); dirty = true;
  }

  // the street view is composed for the shape of the screen: lettering beside the door, or above it on a phone
  let front = {};
  function layoutFront(a) {
    const half = Math.tan(camera.fov * Math.PI / 360) * a, phone = a < .72;
    front = phone ? { x0: DOOR.x - 1500, y1: 6350, w: 3000 } : a < 1.35 ? { x0: -3850, y1: 2560, w: 4150 } : { x0: -3850, y1: 2500, w: 3650 };
    const x0 = front.x0 - (phone ? 150 : 260), x1 = phone ? DOOR.x + 1650 : a < 1.35 ? 2800 : 2950, d = clamp((x1 - x0) / 2 / half, 3600, 9000), cx = (x0 + x1) / 2, cy = phone ? 2950 : 1580;
    posC.points[0].set(cx, phone ? 2300 : cy, d); tarC.points[0].set(cx, cy, 0); intro.classList.toggle('is-phone', phone);
  }
  const intro = $('ws-intro');

  /* ---------- where the visitor is ---------- */
  let s = 0, goal = 0, dirty = true, tOff = 0, night = 0, nightGoal = 0; // s runs along ROUTE
  const off = { x: 0, y: 0, yaw: 0, pitch: 0, z: 0 }, offGoal = { ...off }; // how far the visitor has slid, turned or leant in from the route
  let focus = null; // looking at one thing closely
  // places you go close to before you use what is there: a box round each, where to stand and where to look
  const stations = [], sv = V(), inside = (o, p) => { sv.copy(p).sub(o.c).applyQuaternion(o.q); return Math.abs(sv.x) < o.half[0] && Math.abs(sv.y) < o.half[1] && Math.abs(sv.z) < o.half[2]; };
  const station = o => { const st = { ...o, c: V(...o.at), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -(o.ry || 0), 0)), size: o.half[0] * o.half[1] * o.half[2] }; stations.push(st); stations.sort((a, b) => a.size - b.size); return st; };
  const stAt = p => stations.find(o => inside(o, p));
  // (held upright, a phone needs its own spot to stand: tall)
  function enter(st, hit) { const v = k => typeof st[k] === 'function' ? st[k](hit) : st[k]; const half = Math.tan(camera.fov * Math.PI / 360) * camera.aspect, tall = camera.aspect < .8 && st.tall?.(half); if (tall) { tween(); clearOff(); focus = { p: V(...tall[0]), t: V(...tall[1]) }; dirty = true; } else look(v('p'), v('t')); focus.st = st; say(coarse ? '' : 'Right click to step back'); setTimeout(() => { if (hint.textContent.startsWith('Right click')) say(''); }, 2600); }
  const P = V(), T = V(), q = new THREE.Quaternion(), right = V(), up = V(0, 1, 0), dir = V();
  const stopNear = x => STOPS.reduce((a, b) => Math.abs(b.i - x) < Math.abs(a.i - x) ? b : a);
  { const h = STOPS.find(x => '#' + x.id === location.hash); if (h) s = goal = h.i;
    try { const nav = performance.getEntriesByType('navigation')[0]?.type; if (nav === 'back_forward' && sessionStorage.getItem('year1-out')) s = goal = ROUTE.length - 1; sessionStorage.removeItem('year1-out'); } catch { } } // Back from Year 2 brings you to the exit, not the street
  function go(id, quick) { const st = STOPS.find(x => x.id === id); if (!st) return; ws.track.drive(false); ws.race.drive(false); if (focus) tween(); focus = null; clearOff(); if (Math.abs(st.i - goal) > 2.5) jolt(.5); goal = st.i; if (quick || reduced) s = goal; dirty = true; }
  const clearOff = () => { for (const k in offGoal) offGoal[k] = 0; };
  // closer looks: the view glides from wherever it is to the thing, and back again
  const tw = { p: V(), t: V(), k: 1 }; function tween() { tw.p.copy(P); tw.t.copy(T); tw.k = reduced ? 1 : 0; }
  function look(p, t) { tween(); clearOff(); focus = { p: V(...p), t: V(...t) }; const half = Math.tan(camera.fov * Math.PI / 360) * camera.aspect; focus.p.sub(focus.t).multiplyScalar(clamp(.66 / half, 1, 1.75)).add(focus.t); dirty = true; }
  // riding along behind something you drive: the view eases over to it, and eases back to the route after
  let chaser = null, ck = 0, lens = null, lensAt = 0, fov0 = 46; const cp = V(), ct = V(), rc2 = new THREE.Raycaster();
  function chase(f) { chaser = f; if (f) lens = f.lens; if (f && !ck) { const [a, b] = f(0); cp.copy(a); ct.copy(b); } if (focus) { tween(); focus = null; } clearOff(); dirty = true; }
  function follow(p) { if (ck < 1) return; const st = STOPS.reduce((a, b) => Math.abs(MID_Z[b.id] - p.z) < Math.abs(MID_Z[a.id] - p.z) ? b : a); s = goal = st.i; }
  function clear(cam, p) { dir.copy(cam).sub(p); const L = dir.length(); rc2.set(p, dir.divideScalar(L)); rc2.far = L; const h = rc2.intersectObjects(blockers, false)[0]; if (h) { const y = cam.y; cam.copy(h.point).addScaledVector(dir, -140); cam.y = Math.max(cam.y, lerp(y, cam.y, h.distance / L)); } }
  let joltK = 0; const jolt = k => { if (!reduced) joltK = Math.max(joltK, k); };

  /* ---------- things with weight ---------- */
  const phys = window.PulsyncPhysics(THREE, { onHit: (a, b, v) => ws.onHit?.(a, b, v) }); phys.plane([0, 1, 0], 0); phys.plane([1, 0, 0], -HALL.x); phys.plane([-1, 0, 0], -HALL.x); phys.plane([0, 0, 1], HALL.back);
  const blockers = [], hots = [], wallM = new THREE.MeshBasicMaterial();
  const block = (c, h, q) => { const m = new THREE.Mesh(new THREE.BoxGeometry(h[0] * 2, h[1] * 2, h[2] * 2), wallM); m.position.set(...c); if (q) m.quaternion.copy(q); m.visible = false; m.updateMatrixWorld(); m.matrixAutoUpdate = false; blockers.push(m); return m; };
  const ws = {
    station, stations, enter, THREE, scene, camera, renderer, canvas, shell, phys, still: new Build(7000), exhibits: [], ticks: [], look, jolt, go, chase, follow, clear, off, offGoal, blockers, hots,
    get s() { return s; }, get goal() { return goal; }, get focus() { return focus; }, jump(v) { s = goal = v; focus = null; tw.k = 1; dirty = true; }, wake() { dirty = true; }, shadows() { renderer.shadowMap.needsUpdate = true; dirty = true; },
    near: (i, r = 1.6) => Math.abs(s - i) < r, stop: () => stopNear(s).id, night(v) { nightGoal = v ?? 1 - nightGoal; dirty = true; }, get isNight() { return nightGoal > .5; },
    solid(c, h, o = {}) { const q = o.r ? new THREE.Quaternion().setFromEuler(new THREE.Euler(...o.r)) : null; block(c, h, q); return phys.solid(V(...c), V(...h), q, o); },
    // several solids in one thing's own coordinates: [x, y, z, w, h, d, rx, ry, rz]
    solids(at, ry, list, o) { const G = new THREE.Matrix4().compose(V(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), V(1, 1, 1)), M = new THREE.Matrix4(), p = V(), q = new THREE.Quaternion(), k = V(); return list.map(([x, y, z, w, h, d, rx = 0, ry2 = 0, rz = 0]) => { M.compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry2, rz)), V(1, 1, 1)).premultiply(G).decompose(p, q, k); block(p.toArray(), [w / 2, h / 2, d / 2], q); return phys.solid(p, V(w / 2, h / 2, d / 2), q, o); }); },
    // a solid that slides: to(place, dt) moves it, and what lies in it or on it goes along
    slider(c, h, q) { const m = block(c, h, q), so = phys.solid(V(...c), V(...h), q); return { so, m, to(p, dt) { phys.move(so, p, dt); m.position.copy(p); m.updateMatrix(); m.updateMatrixWorld(); } }; },
    hot(m, h) { m.userData.hot = h; h.mesh = m; hots.push(m); return h; }, unhot(h) { const i = hots.indexOf(h.mesh); if (i >= 0) hots.splice(i, 1); },
    holdButton(b, on, offF) { let d = false; const u = () => { if (d) { d = false; offF(); b.classList.remove('is-running'); } }, dn = () => { if (!d) { d = true; on(); b.classList.add('is-running'); } }; b.addEventListener('pointerdown', e => { if (e.button) return; try { b.setPointerCapture(e.pointerId); } catch { } dn(); }); ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'].forEach(n => b.addEventListener(n, u)); b.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); dn(); } }); b.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); u(); } }); b.addEventListener('contextmenu', e => e.preventDefault()); },
  };
  block([0, -50, -13000], [9000, 50, 22000]); block([-HALL.x - 50, 2400, -13750], [50, 2400, 13750]); block([HALL.x + 50, 2400, -13750], [50, 2400, 13750]);
  for (const w of WALLS) ws.solid([(w.x0 + w.x1) / 2, WALL_H / 2, w.z - 75], [(w.x1 - w.x0) / 2, WALL_H / 2, 75]);
  block([(-7000 + DOOR.x - 540) / 2, 3500, -120], [(7000 + DOOR.x - 540) / 2, 3500, 120]); block([(7000 + DOOR.x + 540) / 2, 3500, -120], [(7000 - DOOR.x - 540) / 2, 3500, 120]); block([(-HALL.x + EXIT.x - 560) / 2, 2500, HALL.back - 100], [(HALL.x + EXIT.x - 560) / 2, 2500, 100]);
  buildSound(ws); ws.fx = buildFx(ws); const papers = buildPapers(ws);
  papers.pocket('spec', 900, 1480, -7398, 0, true); papers.pocket('flywheel', -3190, 1480, -12398); papers.pocket('studs', -380, 1480, -12398); papers.pocket('tree', 5080, 1480, -17398); papers.pocket('hcd', -480, 1480, -21398);
  papers.rack(['res', 'ideas', 'con', 'proto', 'eval'], -1180, 1450, -21398); papers.pocket('rc', 1150, 1480, HALL.back + 2); papers.pocket('laps', 1780, 1480, HALL.back + 2); papers.rack(['final', 'fpv', 'ctl', 'rproto', 'elec'], 2500, 1450, HALL.back + 2);
  ws.engine = buildEngine(ws); ws.flywheel = buildFlywheel(ws); ws.rig = buildRig(ws); ws.studs = buildStuds(ws); ws.data = buildData(ws); ws.wall = buildWall(ws); ws.track = buildTrack(ws); ws.race = buildRace(ws);
  ws.exhibits.push([ws.engine, 3, 1.7, 4.5], [ws.flywheel, 5, 1.9, 1.9], [ws.rig, 6, 1.6], [ws.studs, 5, 1.9], [ws.data, 7, 1.7], [ws.wall, 9, 1.9], [ws.track, 11, 2.1], [ws.race, 11, 1.7]);
  ws.hand = buildHand(ws); buildDecor(ws); ws.garage = buildGarage(ws); ws.loose = buildLoose(ws);
  ws.hot(shell.door.pick, { hint: () => s < 1 ? 'Come in' : 'Back out to the street', free: true, click: () => s < 1 ? go('start') : go('front') }); { const m = new THREE.Mesh(new THREE.BoxGeometry(150, 190, 90), wallM); m.visible = false; m.position.set(DOOR.x + 640, 1335, 30); scene.add(m); let n = 0; ws.hot(m, { hint: 'Ring the bell 撳門鐘', free: true, click() { ws.snd.bell(m.position); shell.bell.z = 24; setTimeout(() => { shell.bell.z = 30; ws.wake(); }, 170); say(['It is open, come in 門冇鎖，入嚟啦', 'Coming, coming 嚟緊喇', 'Okay, okay! 得啦得啦'][Math.min(2, n++)]); ws.wake(); } }); }
  ws.hot(shell.exit.pick, { hint: 'To Year 2', free: true, click: () => goal >= 12.5 ? leave() : go('exit') });
  $('bar-exit').querySelector('.out').onclick = () => leave(); $('bar-exit').querySelector('.again').onclick = () => go('front'); document.querySelector('.ws-how').onclick = () => { if (s > 4) s = goal = 2.9; go('start'); }; $('ws-back').onclick = () => { back(); canvas.focus({ preventScroll: true }); };
  // long reading lists start folded: the main sheets show, the rest open with "more"
  for (const r of document.querySelectorAll('.ws-read')) { const sub = [...r.children].filter(b => !b.querySelector('b')); if (sub.length < 2) continue; sub.forEach(b => b.classList.add('sub')); r.classList.add('many'); const m = document.createElement('button'), set = o => { r.classList.toggle('open', o); m.textContent = o ? 'Fewer 收起' : `${sub.length} more 更多`; m.setAttribute('aria-expanded', String(o)); }; m.type = 'button'; m.className = 'more'; m.onclick = () => set(!r.classList.contains('open')); r.append(m); set(false); }

  /* ---------- hands ---------- */
  let down = null, wheelIdle = 0, over = null; const rc = new THREE.Raycaster(), m2 = new THREE.Vector2(), hint = $('ws-hint'); rc.far = 14000; rc.params.Points = {};
  const touches = new Map(); let pinch = 0, soft = null; // soft: a loose thing one click picked up, that is not a tool
  const say = t => { if (hint.textContent !== (t || '') && t) hint.textContent = t; hint.classList.toggle('on', !!t); }; ws.say = say;
  function ray(e) { const r = canvas.getBoundingClientRect(); m2.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); rc.setFromCamera(m2, camera); }
  // what is under the pointer: { h, hit } to use it, or with st: the place it belongs to, which you have to go to first
  function pick(e) {
    ray(e); const a = rc.intersectObjects(hots, false)[0], b = rc.intersectObjects(blockers, false)[0], h = a && !(b && b.distance < a.distance - 4) ? a.object.userData.hot : null, hit = h ? a : b; if (!hit) return null;
    const st = h?.free ? null : h?.st || stAt(hit.point); if (st && focus?.st !== st) return { h, hit, st }; return h && { h, hit };
  }
  ws.pick = pick; ws.surface = e => { ray(e); return rc.intersectObjects(blockers, false)[0] || null; }; ws.rayAt = e => { ray(e); return rc.ray; }; ws.rayOn = (e, m) => { ray(e); return rc.intersectObject(m, false)[0] || null; }; ws.point = (e, d, o) => { ray(e); return o.copy(rc.ray.origin).addScaledVector(rc.ray.direction, d); };
  function hold(e, d = down) { // whatever is in your hand goes where you point: over the floor, a table, against a wall
    const h = d.h, b = h.body; ray(e); const hit = rc.intersectObjects(blockers, false)[0]; let p = d.at || (d.at = V());
    if (hit && hit.distance < 6500) { const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld); p.copy(hit.point).addScaledVector(n, Math.min(b.R, 190) * .7 + 14); } else p.copy(rc.ray.origin).addScaledVector(rc.ray.direction, 3200);
    p.y = Math.max(b.R * .4, p.y + d.lift); b.drive = { at: p, k: 17, max: 9000, q: h.held ? h.held() : null }; phys.wake(b); dirty = true;
  }
  host.addEventListener('wheel', e => {
    if (e.target.closest('.paper')) return; e.preventDefault(); const d = clamp(e.deltaY * (e.deltaMode ? 32 : 1), -160, 160); dirty = true; if (chaser) return;
    if (soft) { soft.lift = clamp(soft.lift - d * 1.4, -200, 2200); hold(soft.e, soft); return; }
    if (down?.live && down.h?.body) { down.lift = clamp(down.lift - d * 1.4, -200, 2200); hold(down.e); return; }
    if (focus) { const L = focus.p.distanceTo(focus.t); offGoal.z = clamp(offGoal.z - d * L * .0016, -L * .3, L * .62); if (d > 0 && offGoal.z <= -L * .29) back(); return; }
    walk(d);
  }, { passive: false });
  function walk(d) { // d: how far the wheel or the finger moved, in pixels
    if (goal > ROUTE.length - 1.02 && s > ROUTE.length - 1.3 && d > 0) { push = Math.min(1.05, push + d / 620); say('Keep scrolling to go through to Year 2'); if (push > 1) leave(); return; }
    goal = clamp(goal + d * .0017, 0, ROUTE.length - 1); clearOff(); wheelIdle = .6;
  }
  canvas.addEventListener('pointerdown', e => {
    canvas.focus({ preventScroll: true }); if (ws.race.driving && e.button === 0) return; if (e.pointerType === 'touch') { touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 2) { letGo(); pinch = 0; down = null; return; } }
    try { canvas.setPointerCapture(e.pointerId); } catch { } if (e.button === 0 && ws.hand.it && ws.hand.startLine(e)) { down = { x: e.clientX, y: e.clientY, b: 0, moved: 9, pen: true, e }; return; } const q = e.button === 0 ? pick(e) : null; down = { x: e.clientX, y: e.clientY, b: e.button, moved: 0, h: q?.st && !q.h?.far ? null : q?.h, hit: q?.hit, st: q?.st, lift: 0, e, live: false, t: performance.now() }; if (e.button === 1) e.preventDefault(); if (!down.st && down.h?.hold && !q.h.slide?.()) { down.live = down.hold = true; q.h.down(q.hit); }
  });
  canvas.addEventListener('pointermove', e => {
    if (touches.has(e.pointerId)) { const o = touches.get(e.pointerId), n = [e.clientX, e.clientY]; touches.set(e.pointerId, n); if (touches.size === 2) { const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) { const L = focus ? focus.p.distanceTo(focus.t) : 4200; offGoal.z = clamp(offGoal.z + (d - pinch) * L * .003, -L * .3, L * .62); } pinch = d; offGoal.yaw = clamp(offGoal.yaw + (n[0] - o[0]) * .002, -1.5, 1.5); offGoal.pitch = clamp(offGoal.pitch + (n[1] - o[1]) * .002, -.7, .7); dirty = true; return; } }
    if (down?.pen) { for (const c of e.getCoalescedEvents?.() || [e]) ws.hand.line(c); return; }
    if (!down && soft) { hold(e, soft); say('Click to put it down · scroll to lift it'); return; }
    if (!down && ws.hand.it) { if (e.pointerType !== 'touch') { const q = ws.hand.aim(e); say(ws.hand.hint(q)); } return; }
    if (!down) { if (e.pointerType !== 'touch') { const q = pick(e), n = q?.st || q?.h; if (over?.over && n !== over) over.over(null); if (q && !q.st) q.h.over?.(q.hit); if (q) say(q.st ? q.st.name : typeof q.h.hint === 'function' ? q.h.hint() : q.h.hint); if (n !== over) { over = n; if (!n) say(''); canvas.style.cursor = !n ? '' : q.st ? 'zoom-in' : n.body || n.grab ? 'grab' : 'pointer'; } } return; }
    const dx = e.clientX - down.x, dy = e.clientY - down.y; down.x = e.clientX; down.y = e.clientY; down.e = e; down.moved += Math.abs(dx) + Math.abs(dy); if (down.hold) { if (down.h.paint) { ray(e); down.h.paint(rc.ray); } return; } if (down.moved < 5) return; dirty = true;
    if (down.b === 1) { offGoal.yaw = clamp(offGoal.yaw + dx * .0036, -1.6, 1.6); offGoal.pitch = clamp(offGoal.pitch + dy * .003, -.8, .8); return; } if (down.b !== 0) return;
    if (down.tool) { ws.hand.aim(e); say(ws.hand.hint(null)); return; } if (down.h?.tool && !ws.hand.it) { ws.hand.take(down.h.tool, e); ws.hand.drag = true; down.tool = true; down.h = null; return; }
    if (down.h?.body && !down.h.fixed && !ws.hand.it) { if (!down.live) { down.live = true; canvas.style.cursor = 'grabbing'; down.h.grab?.(); say(coarse ? '' : 'Scroll to lift it higher or lower'); } hold(e); return; }
    if (down.h?.grab) { if (!down.live) { down.live = true; canvas.style.cursor = 'grabbing'; down.h.grab(down.hit); } ray(e); down.h.move(dx, dy, rc.ray); return; }
    if (e.pointerType === 'touch' && !focus) { down.ax ??= Math.abs(dx) > Math.abs(dy) ? 1 : 2; if (down.ax === 2) { const y = offGoal.yaw; walk(-dy * 3.4); offGoal.yaw = y * .97; } else offGoal.yaw = clamp(offGoal.yaw - dx * .0042, -1.6, 1.6); return; }
    const L = focus ? P.distanceTo(focus.t) : 4200, k = L * 2 * Math.tan(camera.fov * Math.PI / 360) / Hh; offGoal.x = clamp(offGoal.x - dx * k, -2600, 2600); offGoal.y = clamp(offGoal.y + dy * k, -1100, 1400);
  });
  function letGo() { if (!down) return; const h = down.h; if (down.hold) h.up(); else if (down.live && h?.body) { h.body.drive = null; h.drop?.(h.body); say(''); } else if (down.live) h?.drop?.(); canvas.style.cursor = ''; over = null; }
  const upH = e => { touches.delete(e.pointerId); if (!down) return; const d = down; if (d.pen) { ws.hand.stopLine(); down = null; return; } letGo(); down = null; if (d.tool) { ws.hand.click(e); if (ws.hand.it) ws.hand.drag = false; return; } if (d.moved >= 5) return; if (soft && d.b !== 1) return drop(); if (d.b === 2) return ws.hand.back() || back(); if (d.b === 0 && ws.hand.it && !d.st && !ws.hand.other(d)) { if (e.pointerType === 'touch') ws.hand.aim(e); return void ws.hand.click(e); } if (d.b === 0 && d.st) return enter(d.st, d.hit.point); if (d.b === 0 && d.h && !d.hold) d.h.click ? d.h.click(d.hit) : d.h.body && toss(d.h.body); };
  ws.lift = (h, e) => { soft = { h, lift: 0, e: e || down?.e }; phys.wake(h.body); canvas.style.cursor = 'grabbing'; if (soft.e) hold(soft.e, soft); say(coarse ? 'Tap where it goes' : 'Click to put it down · scroll to lift it'); }; function drop() { const h = soft.h; h.body.drive = null; h.body.v.multiplyScalar(.25); soft = null; h.drop?.(h.body); canvas.style.cursor = ''; over = null; say(''); dirty = true; }
  const toss = b => { b.v.y += 1500; b.w.set((Math.random() - .5) * 8, (Math.random() - .5) * 8, (Math.random() - .5) * 8); phys.wake(b); dirty = true; };
  canvas.addEventListener('pointerup', upH); canvas.addEventListener('pointercancel', e => { touches.delete(e.pointerId); letGo(); down = null; }); canvas.addEventListener('contextmenu', e => e.preventDefault());
  function back() { if (ws.paper?.close()) return; if (ws.race.driving) return ws.race.stop(); if (ws.track.driving) return ws.track.drive(false); if (Object.values(offGoal).some(v => Math.abs(v) > .02)) { clearOff(); dirty = true; if (!focus) return; } if (focus) { tween(); focus = null; clearOff(); dirty = true; return; } const st = STOPS.filter(x => x.i < goal - .5).pop(); if (st) go(st.id); }
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (soft) return drop(); return ws.hand.back() || back(); } if (e.target.closest?.('input,textarea,select,button,a,.paper') || e.ctrlKey || e.metaKey || e.altKey) return; const at = STOPS.indexOf(stopNear(goal)); if (ws.onKey?.(e)) { e.preventDefault(); return; }
    if (['ArrowDown', 'PageDown', 'ArrowRight'].includes(e.key)) { e.preventDefault(); go(STOPS[Math.min(at + 1, STOPS.length - 1)].id); } else if (['ArrowUp', 'PageUp', 'ArrowLeft'].includes(e.key)) { e.preventDefault(); go(STOPS[Math.max(at - 1, 0)].id); }
    else if (e.key === 'Home') go('front'); else if (e.key === 'Enter' && s < 1) go('start'); else if (e.key === 'l' || e.key === 'L') ws.night(); else if (e.key === ' ' && !e.repeat) { const x = { engineer: ws.engine, powertrain: ws.flywheel, bolts: ws.rig }[ws.stop()], y = { data: ws.data.pour, design: ws.wall.tap }[ws.stop()]; if (x || y) { e.preventDefault(); x ? x.press() : y(); } }
  });
  ws.onKey = e => ws.race.driving ? ws.race.key(e, true) : ws.track.driving ? ws.track.key(e, true) : e.key === 't' || e.key === 'T' ? (ws.loose.tidy(), true) : false; document.addEventListener('visibilitychange', () => { ws.engine.release(); ws.flywheel.release(); ws.rig.release(); if (document.hidden) (hushed = liveCtx())?.suspend(); else { hushed?.resume(); hushed = null; last = performance.now(); } }); let hushed = null; addEventListener('blur', () => { for (const t of [ws.track, ws.race]) for (const k in t.keys) t.keys[k] = false; });
  addEventListener('keyup', e => { ws.track.key(e, false); ws.race.key(e, false); if (e.key === ' ') { ws.engine.release(); ws.flywheel.release(); ws.rig.release(); } });
  // out: the door swings open, you walk into the dark passage, and Year 2 begins in the dark
  let push = 0, out = 0, early = 0, calm = 0; let from = null, gone = false; // from: how the picture sat on the page before it took the whole window
  function leave() { if (out) return; try { sessionStorage.setItem('year1-walk', '1'); sessionStorage.setItem('year1-out', '1'); } catch { } if (reduced) { location.href = 'year2/'; return; } goal = ROUTE.length - 1; if (s < goal - 1.5) s = goal; if (focus) tween(); focus = null; clearOff(); out = 1e-6; gone = false; ws.engine.stop(); ws.flywheel.stop(); ws.rig.stop(); shell.exit.load(); ws.snd.door('open', .6); ws.snd.door('creak', .22, null, { wait: .15 });
    const r = host.getBoundingClientRect(); root.classList.add('leaving'); size(); from = [W / 2 - r.left - r.width / 2, Hh / 2 - r.top - r.height / 2, Math.tan(camera.fov * Math.PI / 360) * Hh / r.height]; dirty = true; }
  // the last frame here is the first frame there: hand it over, so the page changes behind a picture that does not move
  function handOver() { gone = true; try { const k = Math.min(1, 1600 / canvas.width), c = document.createElement('canvas'); c.width = canvas.width * k | 0; c.height = canvas.height * k | 0; c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height); sessionStorage.setItem('year1-snap', c.toDataURL('image/jpeg', .86)); } catch { } location.href = 'year2/'; }
  addEventListener('pageshow', e => { if (!e.persisted) return; out = push = 0; gone = false; root.classList.remove('leaving'); camera.clearViewOffset(); size(); try { sessionStorage.removeItem('year1-walk'); } catch { } last = performance.now(); dirty = true; });
  ws.ticks.push(dt => { const x = shell.exit, to = out ? 1 : push * .42; if (out) out = Math.min(1, out + dt / 3); else if (push > 0) push = Math.max(0, push - dt * .35); if (Math.abs(x.open - to) < .001) return out > 0; x.set(x.open + (to - x.open) * (1 - Math.exp(-dt * (out ? 3.4 : 12)))); if (Math.abs(x.open - to) < .001) x.set(to); renderer.shadowMap.needsUpdate = true; return true; });
  let fetched = false; const ahead = () => { if (fetched || s < 10) return; fetched = true; shell.exit.load(t => { renderer.initTexture(t); ws.wake(); }); for (const h of ['year2/', 'year2/year2.css', 'year2/corridor.js', 'pulsync/visualiser/room-kit.js']) { const l = document.createElement('link'); l.rel = 'prefetch'; l.href = h; document.head.append(l); } };

  /* ---------- the introduction, lettered on the street wall: real text, bent to the wall's perspective ---------- */
  const baseT = V(); let joltClock = 0; const corner = [V(), V(), V(), V()]; let introOn = null;
  function placeIntro() {
    const on = s < 2.2; if (on !== introOn) { introOn = on; intro.hidden = !on; } if (!on) return;
    const { x0, y1, w } = front, h = w * intro.offsetHeight / intro.offsetWidth;
    [[x0, y1], [x0 + w, y1], [x0 + w, y1 - h], [x0, y1 - h]].forEach(([x, y], i) => corner[i].set(x, y, 2).project(camera)); if (corner.some(c => c.z > 1)) { intro.style.visibility = 'hidden'; return; } intro.style.visibility = '';
    intro.style.transform = quad(intro.offsetWidth, intro.offsetHeight, corner.map(c => [(c.x + 1) / 2 * W, (1 - c.y) / 2 * Hh]));
  }

  /* ---------- each frame ---------- */
  let closeUp = false, last = performance.now(), shown = 0, frameDt = .016, slow = 0, n60 = 0, tuned = 0, res0 = 0; // res0 < 0: a softer picture did not help, so stop trying
  function frame(now) {
    requestAnimationFrame(frame); const was = last, dt = Math.min(.05, Math.max(.001, (now - last) / 1000)); last = now; frameDt = dt;
    // walking: you stop where you stop. Only right beside a place does the last hand's width go by itself
    if (wheelIdle > 0 && (wheelIdle -= dt) <= 0) { const st = stopNear(goal); if (Math.abs(st.i - goal) < .13) goal = st.i; }
    if (Math.abs(goal - s) > .0004) { const d = goal - s, max = 2.1 * dt * (1 + Math.max(0, Math.abs(d) - 3) * .5); s += clamp(d * (1 - Math.exp(-dt * 3.2)), -max, max); dirty = true; } else if (s !== goal) { s = goal; dirty = true; }
    if (!!focus !== closeUp) { closeUp = !!focus; root.classList.toggle('close-up', closeUp); }
    let still = true; for (const k in off) { const d = offGoal[k] - off[k]; if (Math.abs(d) > (k === 'yaw' || k === 'pitch' ? 1e-4 : .05)) { off[k] += d * (1 - Math.exp(-dt * 11)); still = false; } else off[k] = offGoal[k]; } if (!still) dirty = true;
    if (Math.abs(nightGoal - night) > .001) { night += (nightGoal - night) * (1 - Math.exp(-dt * 9)); if (Math.abs(nightGoal - night) < .004) night = nightGoal; setNight(night); scene.background.copy(dayBg).lerp(nightBg, night); scene.fog.color.copy(scene.background); sun.intensity = lerp(2.5, .5, night); skyL.intensity = lerp(2, .6, night); dirty = true; }
    const dk = clamp((s - .55) / .95, 0, 1) * (1 - clamp((s - 2.7) / .5, 0, 1)); if (dk !== shell.door.open) { const D = [DOOR.x, 1100, -120], was = shell.door.open; if (dk > was && was < .02) { ws.snd.door('open', .5, D); ws.snd.door('creak', .16, D, { rate: 1.15, wait: .25 }); } else if (dk < was && dk < .02) ws.snd.door('open', .4, D, { len: .5 }); shell.door.set(easeInOut(dk)); shell.door.open = dk; renderer.shadowMap.needsUpdate = true; dirty = true; }
    // the exhibits you are near run themselves
    let moved = false; for (const [x, i, r, back] of ws.exhibits) moved = x.step(dt, s > i - (back ?? r) && s < i + r || !!x.heard, s - i) || moved; ws.snd.step(dt);
    moved = ws.fx.step(dt) || moved;
    if (phys.step(dt, now / 1000)) { renderer.shadowMap.needsUpdate = true; moved = true; } for (const f of ws.ticks) moved = f(dt, now) || moved;
    if (joltK > 0) { joltK = Math.max(0, joltK - dt * 2.6); if ((joltClock += dt) > 1 / 12 || !joltK) { joltClock = 0; post.u.uShift.value = 1 + joltK * 9 * (.5 + Math.random()); post.u.uSlip.value.set(joltK * .05, Math.random() * 40); } moved = true; }
    if (tw.k < 1) { tw.k = Math.min(1, tw.k + dt / .85); moved = true; }
    // the two heavy things at the far end are made ready while the visitor stands still, never during a walk
    if (early < 2 && shown > 30) { calm = Math.abs(goal - s) < .003 && tw.k >= 1 && !down && !out ? calm + 1 : 0; if (calm > 50) { calm = 0; if (early++) shell.exit.load(t => { renderer.initTexture(t); ws.wake(); }); else ws.race.ready(); } }
    if (moved) { dirty = true; shell.outside(dt); } // the cranes outside only move while something else is being drawn
    if (!dirty) { slow = n60 = 0; return; } dirty = false;
    // a machine that cannot keep up gets a slightly softer picture instead of a jerky one
    if (shown > 90 && res0 >= 0 && res > .55) { slow += now - was; if (++n60 >= 50) { const ms = slow / n60; slow = n60 = 0; if (tuned && ms > tuned * .94) { res = res0; tuned = 0; res0 = -1; size(); } else if (ms > 25 && res0 >= 0) { tuned = ms; res0 = res; res = Math.max(.55, res * .84); size(); } } }
    const u = s / (ROUTE.length - 1); at(posC, u, P); at(tarC, u, T);
    if (focus) { P.copy(focus.p); T.copy(focus.t); } if (tw.k < 1) { const e = easeInOut(tw.k); P.lerpVectors(tw.p, P, e); T.lerpVectors(tw.t, T, e); }
    if (chaser || ck > 0) { ck = clamp(ck + (chaser ? frameDt : -frameDt) / (reduced ? .01 : .9), 0, 1); if (chaser) { const [a, b] = chaser(frameDt), k = chaser.lens ? 1 : 1 - Math.exp(-frameDt * 9); cp.lerp(a, k); ct.lerp(b, k); } const e = easeInOut(ck); P.lerp(cp, e); T.lerp(ct, e); dirty = true; if (lens) { lensAt = e; camera.near = lerp(60, lens.near, e ** .35); camera.fov = lerp(fov0, Math.max(fov0, lens.fov), e); camera.updateProjectionMatrix(); } } else if (lensAt) { lensAt = 0; camera.near = 60; camera.fov = fov0; camera.updateProjectionMatrix(); } // down among small things the camera sees closer and wider
    if (out) { const q = clamp((out - .08) / .92, 0, 1), e = q * q * (3 - 2 * q), v = Math.min(1, out * 1.6), a = v * v * (3 - 2 * v); P.lerp(shell.exit.eye, e); T.lerp(shell.exit.look, e); camera.fov = 2 * Math.atan(lerp(from[2], Math.tan((camera.aspect < .8 ? 72 : 55) * Math.PI / 360), e)) * 180 / Math.PI; camera.setViewOffset(W, Hh, from[0] * (1 - a), from[1] * (1 - a), W, Hh); }
    dir.copy(T).sub(P); baseT.copy(T); right.crossVectors(dir, up).normalize(); if (off.yaw || off.pitch) { dir.applyAxisAngle(up, -off.yaw).applyAxisAngle(right, -off.pitch); }
    P.addScaledVector(right, off.x).addScaledVector(dir, off.z / dir.length()); P.y = Math.max(lensAt ? 60 : 250, P.y + off.y); camera.position.copy(P); camera.lookAt(T.copy(P).add(dir));
    { const riding = chaser || ck > 0, k = ws.snd.feet.walk(frameDt, riding ? NaN : P.x - right.x * off.x, P.z - right.z * off.x, 'hard', camera.position.z > 0 ? .15 : .2); if (!reduced) camera.position.y -= k * 15; if (k > .01) dirty = true; } // a step for every stride, and the head dips with it
    placeIntro(); mark(); ahead();
    renderer.info.reset(); renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.setRenderTarget(null); post.draw(renderer); if (out === 1 && !gone) handOver();
    if (!shown++) { root.classList.add('ready3d'); }
  }
  /* ---------- the page's own tabs, brand and counter follow you round ---------- */
  document.addEventListener('click', e => { const a = e.target.closest?.('a[href^="#"]'); if (!a || !root.classList.contains('has3d')) return; if (['#main', '#contact', '#record', '#offspec'].includes(a.getAttribute('href'))) { e.preventDefault(); e.stopPropagation(); location.href = '?plain' + a.getAttribute('href'); return; } ws.paper.close(); const id = a.getAttribute('href').slice(1); e.preventDefault(); go(id === 'cover' ? 'front' : id); }, true);
  const tabs = [...document.querySelectorAll('.thumbs a')]; let tabAt = -1, barAt = '';
  function mark() { const n = STOPS.indexOf(stopNear(s)), fb = ws.track.driving ? 'bar-track' : focus?.st?.bar || (focus?.st?.bar === '' ? '-' : ''); if (n === tabAt && fb === barAt) return; tabAt = n; barAt = fb; root.dataset.stop = STOPS[n].id;  tabs.forEach(a => a.setAttribute('aria-current', String(a.dataset.tab === STOPS[n].of))); roll('page-roll', Math.max(0, STOPS.filter(x => x.of === x.id).findIndex(x => x.id === STOPS[n].of) - 1)); document.querySelectorAll('.ws-bar').forEach(b => b.classList.toggle('on', fb ? b.id === fb : b.dataset.at === STOPS[n].id)); document.querySelectorAll('.ws-read').forEach(b => { b.hidden = b.dataset.at !== STOPS[n].of; }); }
  const at = (c, u, o) => c.getPoint(clamp(u, 0, 1), o); // by station, not by length: s = 3 is exactly ROUTE[3]
  ws.still.done(scene); const deep = scene.children.filter(o => o.userData.far !== undefined); let cullZ = 1e9; // what is a hall's length away behind three walls is not drawn
  ws.ticks.push(() => { if (Math.abs(P.z - cullZ) < 400) return false; cullZ = P.z; for (const o of deep) o.visible = o.userData.far > cullZ - 19000; return false; }); addEventListener('resize', size); size(); renderer.shadowMap.needsUpdate = true; requestAnimationFrame(frame);
  expose('workshop', ws); window.__ws = ws;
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
  return { u, draw(r) { r.render(sc, cam); } };
}
// CSS matrix that lays a w x h element onto four screen points (top left, top right, bottom right, bottom left)
export function quad(w, h, [[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
  const dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3, D = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / D, k = (dx1 * sy - sx * dy1) / D;
  const a = x1 - x0 + g * x1, b = x3 - x0 + k * x3, d = y1 - y0 + g * y1, e = y3 - y0 + k * y3;
  return `matrix3d(${[a / w, d / w, 0, g / w, b / h, e / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1].map(n => +n.toFixed(9)).join(',')})`;
}
