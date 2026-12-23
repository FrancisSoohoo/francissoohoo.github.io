// Section 01: the parallel twin of the Ninja 400, floating over a coil. Hold the throttle to start and rev it, drag it to turn it. It
// stands there whole, cut open or taken apart, and every part comes off (and goes back) with a click. The engine itself is in twin.js.
import * as THREE from 'three';
import { unseen } from '../js/next.js';
import { thing, print, paint, write, ext, shape, LINE, FINE, DASH, PAPER, INK, GREY, PALE, ZINC } from './look.js';
import { clamp, lerp, easeInOut, reduced } from '../js/util.js';
import { EngineSound } from '../js/sound.js';
import { panel, button } from './panel.js';
import { buildTwin } from './twin.js';

const SIZE = 141; // room millimetres per unit of the drawing. A unit is 50 mm, so it hangs there at 2.8 times life size
export const AT = new THREE.Vector3(2700, 1430, -5000);
const HOME = new THREE.Vector3(.05, -1.62, .62), OPEN = new THREE.Vector3(.1, -2.9, 1.6); // the middle of it, together and taken apart
const GEARS = ['neutral 空檔', '1st 一檔', '2nd 二檔', '3rd 三檔', '4th 四檔', '5th 五檔', '6th 六檔'], BOX = ['input', 'output', 'drum', 'sprocket'];

export function buildEngine(ws) {
  const pivot = new THREE.Group(), T = buildTwin(), { parts, rests } = T; pivot.position.copy(AT); pivot.scale.setScalar(SIZE); pivot.add(T.root); T.root.position.copy(HOME); ws.scene.add(pivot);
  let view = 1, cut = 1, spread = 0, split = false; // cut: 1 while the sawn-off pieces are away. spread: how much of it is off. split: parts are drawn one by one
  const loose = () => parts.some(p => p.k || p.to || p.nudge || p === hov);
  function place(dt) { // every part on its way off or back, the sawn pieces, the size of it all
    let busy = false, sum = 0; const c = view === 1 ? 1 : 0; if (cut !== c) { cut = c > cut ? Math.min(1, cut + dt / .8) : Math.max(0, cut - dt / .8); busy = true; const e = easeInOut(cut); for (const r of rests) { r.g.visible = cut < 1; r.g.scale.setScalar(Math.max(.001, 1 - e)); r.g.position.copy(r.c).multiplyScalar(e).setX(r.c.x * e + r.way * 2.4 * e); } }
    for (const p of parts) {
      if (p.wait > 0) { p.wait -= dt; busy = true; } else if (p.k !== p.to) { p.k = p.to > p.k ? Math.min(1, p.k + dt / .85) : Math.max(0, p.k - dt / .75); busy = true; }
      const n = p === hov && !grabbed && p.off.lengthSq() ? 1 : 0; if (p.nudge !== n) { p.nudge += (n - p.nudge) * (1 - Math.exp(-dt * 12)); if (Math.abs(n - p.nudge) < .004) p.nudge = n; busy = true; }
      const e = easeInOut(p.k); sum += e; p.g.position.copy(p.off).multiplyScalar(e).addScaledVector(p.dir, p.nudge * .13);
    }
    const s = loose(); if (s !== split) { split = s; T.fused.visible = !s; for (const p of parts) if (p.still) p.still.visible = s; }
    spread = sum / parts.length; T.root.position.lerpVectors(HOME, OPEN, spread); pivot.scale.setScalar(SIZE * lerp(1, .72, spread)); return busy;
  }
  for (const p of parts) if (p.still) p.still.visible = false; for (const r of rests) r.g.visible = false; T.pose(.4); T.shift(0);
  { const m = new THREE.Mesh(new THREE.BoxGeometry(5.2, 7.4, 4.6), print(PAPER, { own: true, colorWrite: false, depthWrite: false })); m.castShadow = true; m.raycast = () => {}; m.position.set(0, .1, 0); pivot.add(m); } // what throws its shadow

  /* ---------- plinth, coil and the console with throttle and T-bar ---------- */
  const S = ws.still, [ax, , az] = AT.toArray();
  S.at([ax, 0, az], [0, 0, 0], b => {
    b.cyl(560, 620, 90, 0, 45, 0, GREY, { n: 40 }); b.cyl(480, 480, 190, 0, 185, 0, PAPER, { n: 40 }); b.cyl(486, 486, 34, 0, 150, 0, ZINC, { n: 40, line: FINE, m: { amb: .5, glow: 1 } }); b.cyl(420, 480, 40, 0, 300, 0, PAPER, { n: 40 }); b.geo(new THREE.TorusGeometry(330, 26, 10, 48), [0, 330, 0], ZINC, { r: [Math.PI / 2, 0, 0], line: 0, m: { amb: .4, glow: 1 } }); b.ring(356, 0, 330, 0, FINE, 48, 'y'); b.ring(304, 0, 330, 0, FINE, 48, 'y'); b.cyl(120, 150, 60, 0, 345, 0, INK, { n: 28 });
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; b.at([Math.cos(a) * 330, 330, Math.sin(a) * 330], [0, -a, 0], c => c.box(56, 58, 14, 0, 0, 0, INK, { line: 0 })); }
    for (const [r, y] of [[300, 470], [250, 600], [190, 720]]) b.ring(r, 0, y, 0, DASH, 44, 'y'); // the field that holds it up
  }, .8);
  const lever = new THREE.Group(), tbar = new THREE.Group(), P = panel(ws, { x: 2080, z: -4260, ry: -.22, id: 'engine desk', name: 'The controls: go closer', print(q) {
    q.line(-84); q.line(84); const c = { color: '#47473F' };
    q.t('THROTTLE', -338, -118, 34, { w: 900 }); q.t('油門', -166, -119, 27, { w: 900 }); q.t('Hold it: start', -226, -40, 24, { w: 800 }); q.t('㩒住起動', -226, -12, 18, c); q.t('Keep holding: rev', -226, 36, 24, { w: 800, max: 136 }); q.t('繼續㩒住加油', -226, 64, 18, c); q.t('Let go: idle', -226, 112, 24, { w: 800 }); q.t('放手就行慢車', -226, 140, 18, c);
    q.t('STOP', 0, -118, 34, { w: 900, align: 'center' }); q.t('熄火', 0, -84, 24, { w: 900, align: 'center' }); q.t('Switches it off', 0, 128, 20, { align: 'center' });
    q.t('LOOK INSIDE', 100, -118, 31, { w: 900, max: 172 }); q.t('睇入面', 284, -119, 22, { w: 900, max: 62 }); [['Apart', '拆開'], ['Cut open', '剖開'], ['Whole', '成部']].forEach(([t, zh], i) => { q.t(t, 226, -34 + i * 62, 26, { w: 800, max: 120 }); q.t(zh, 226, -10 + i * 62, 18, c); });
  } }); P.put(new THREE.Group(), -284, 40).add(lever); P.put(new THREE.Group(), 146, 62).add(tbar); const kill = button(P, 0, 24, INK, 40);
  thing(b => { b.rod(11, 190, 0, 95, 0, GREY); b.ball(36, 0, 210, 0, ZINC, { m: { amb: .5, glow: 1 } }); b.ring(36, 0, 210, 0, LINE, 28, 'z'); b.ring(36, 0, 210, 0, FINE, 28, 'y'); b.rod(24, 40, 0, 6, 0, INK, { axis: 'x' }); }, lever);
  thing(b => { b.rod(11, 84, 0, 42, 0, GREY); b.rod(17, 78, 0, 90, 0, INK, { axis: 'x' }); b.rod(24, 40, 0, 6, 0, INK, { axis: 'x' }); }, tbar);
  const setLever = (g, k) => { g.rotation.x = lerp(.62, -.62, k); }; setLever(lever, 0); setLever(tbar, .5);

  /* ---------- the big rev counter on the wall ---------- */
  const dial = new THREE.Group(); dial.position.set(2060, 1500, -7384); ws.scene.add(dial);
  S.at(dial.position.toArray(), [0, 0, 0], b => {
    b.cyl(430, 430, 60, 0, 0, 14, INK, { n: 56, r: [Math.PI / 2, 0, 0] });
    b.geo(new THREE.CircleGeometry(400, 56), [0, 0, 46], 0, { line: 0, cast: false, mat: print(0xffffff, { map: paint(900, 900, g => { g.translate(450, 450); g.lineCap = 'butt'; const A = k => (.75 + k / 12 * 1.5) * Math.PI; g.lineWidth = 54; g.strokeStyle = '#E3B505'; g.beginPath(); g.arc(0, 0, 372, A(10), A(12)); g.stroke(); g.strokeStyle = '#111'; for (let i = 0; i <= 60; i++) { const a = A(i / 5), l = i % 5 ? 24 : 58; g.lineWidth = i % 5 ? 4 : 11; g.beginPath(); g.moveTo(Math.cos(a) * 400, Math.sin(a) * 400); g.lineTo(Math.cos(a) * (400 - l), Math.sin(a) * (400 - l)); g.stroke(); if (i % 5 === 0) write(g, String(i / 5), Math.cos(a) * 290, Math.sin(a) * 290 + 32, 92, { w: 850, align: 'center' }); } write(g, 'rpm × 1000', 0, 190, 50, { w: 700, align: 'center' }); write(g, '轉速', 0, -110, 62, { w: 900, align: 'center' }); }), amb: .7 }) });
  });
  const needle = thing(b => { b.geo(ext(shape([[-60, -11], [330, -3], [330, 3], [-60, 11]]), 8), [0, 0, 56], INK, { line: 0 }); b.cyl(34, 34, 18, 0, 0, 58, ZINC, { r: [Math.PI / 2, 0, 0], line: FINE, n: 24, m: { glow: 1, amb: .5 } }); }, dial);
  const setNeedle = v => { needle.rotation.z = -(.75 + clamp(v / 1000, 0, 12) / 12 * 1.5) * Math.PI; }; setNeedle(0);

  /* ---------- its blueprint, on the wall behind it: drawn once from the same model (white line, the parts he worked on in yellow) ---------- */
  const PW = 2800, PH = PW * 1517 / 2048, PX = 4030, PY = 1600, sheet = print(0xffffff, { own: true, map: paint(8, 6, g => { g.fillStyle = '#1B4683'; g.fillRect(0, 0, 8, 6); }), amb: .86 });
  S.at([PX, PY, -7400], [0, 0, 0], b => { b.box(PW + 44, PH + 44, 12, 0, 0, 6, INK); b.card(PW, PH, 0, 0, 12.6, 0xffffff, { mat: sheet, line: 0 }); for (const x of [-1, 1]) for (const y of [-1, 1]) b.cyl(15, 15, 10, x * (PW / 2 - 40), y * (PH / 2 - 40), 18, ZINC, { r: [Math.PI / 2, 0, 0], n: 16, line: FINE, m: { amb: .5, glow: 1 } }); });
  ws.station({ id: 'poster', at: [PX, PY, -7370], half: [PW / 2, PH / 2, 50], name: 'The blueprint of the engine: go closer', p: [4640, 1620, -4560], t: [PX + 60, PY, -7400] });
  const hang = () => new THREE.TextureLoader().load(new URL('./img/engine-print.webp', import.meta.url).href, t => { const go = () => { const old = sheet.map; t.anisotropy = old.anisotropy; ws.renderer.initTexture(t); sheet.map = t; old.dispose(); ws.wake(); }; unseen() || !t.image.decode ? go() : t.image.decode().then(go, go); });

  /* ---------- running it: the same start, flare, idle, rev and limiter as the page ---------- */
  const spot = ws.snd.spot(AT), snd = new EngineSound('twin', { gain: .6, hard: .5, to: c => spot.node(c) }); let state = 'off', held = false, crankT = 0, rpm = 0, thr = 0, theta = .4, idle = 0, lim = 0, killed = false, flare = 9, lev = 0, tb = .5;
  let ry = -1.25, rx = .26, vy = 0, vx = 0, grabbed = false, hov = null, hovT = 0, calm = 0, drift = 1; const bar = document.getElementById('bar-engineer'), $ = s => bar?.querySelector(s);
  const label = () => { if (!bar) return; const t = { off: ['Hold to start', '㩒住起動'], cranking: ['Cranking', '起動緊'], running: ['Hold to rev', '㩒住加油'] }[state], b = $('.go'); b.querySelector('b').textContent = t[0]; b.querySelector('[lang]').textContent = t[1]; $('.stop').disabled = state === 'off'; bar.querySelectorAll('.seg button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === view))); };
  const E = {
    press() { if (held) return; held = true; snd.build(); if (state === 'off') { state = 'cranking'; crankT = 0; killed = false; label(); } idle = 0; ws.wake(); }, release() { held = false; },
    stop() { if (state === 'off') return; state = 'off'; killed = true; held = false; thr = 0; snd.stopNow(); label(); ws.wake(); },
    /** 0 whole, 1 cut open, 2 taken apart: from the outside in, and back from the inside out. */
    show(v) { view = v; for (const p of parts) { p.to = v === 2 ? 1 : 0; p.wait = reduced || p.to === p.k ? 0 : (v === 2 ? p.order : 9 - p.order) * .075; } if (reduced) place(9); label(); ws.wake(); }, get view() { return view; }, get twin() { return T; }, turn(y, x) { ry = y; rx = x; calm = 9; drift = 0; }, // (for looking at it from a chosen side)
    take(p) { p.to = 1 - p.to; p.wait = 0; ws.snd.clink('tool', .26); ws.say(`${p.name} ${p.zh} ${p.to ? 'comes off 拆落嚟' : 'goes back 裝返去'}`); if (reduced) place(9); ws.wake(); },
    change() { T.gear++; ws.snd.clink('tool', .2); ws.snd.bump(.12, 1.5, 1500); ws.say(`Gearbox: ${GEARS[T.gear]}`); ws.wake(); },
    get heard() { return state !== 'off' && spot.heard; }, get rpm() { return rpm; }, get thr() { return thr; }, get state() { return state; }, get live() { return state !== 'off' || rpm > 0 || cut !== (view === 1 ? 1 : 0) || parts.some(p => p.k !== p.to || p.wait > 0 || p.nudge && p.nudge !== 1) || grabbed || Math.abs(vy) + Math.abs(vx) > .0004 || Math.abs(lev - (held ? 1 : 0)) > .002 || Math.abs(tb - view / 2) > .002; },
  };
  let turnT = 0, fine = true;
  function step(dt, near) {
    if (!near) { if (fine) T.detail(fine = false); if (state !== 'off') E.stop(); if (rpm) { rpm = 0; snd.update(0, 0, 'off'); setNeedle(0); } return false; }
    const close = ws.camera.position.distanceToSquared(AT) < 6.4e7; if (close !== fine) T.detail(fine = close); const live = E.live; if (!live && reduced) return false;
    if (state === 'cranking') { if (held) { crankT += dt; rpm = 230 + Math.sin(crankT * 26) * 60; if (crankT > 1.15) { state = 'running'; flare = 0; thr = 0; label(); } } else { state = 'off'; label(); } }
    else if (state === 'running') {
      flare += dt; thr = held && flare > .9 ? Math.min(1, thr + dt * 1.35) : Math.max(0, thr - dt * 2.6); const fl = flare < .9, tgt = Math.max(fl ? 1650 : 0, 1350 + thr * 10450), k = fl ? 2.8 * Math.min(1, flare / .3) + .4 : held ? 2.34 : 1.62;
      rpm += clamp((tgt - rpm) * (1 - Math.exp(-dt * k)), -7000 * dt, 5500 * dt); if (rpm > 11400 && held && (lim += dt) > .07) { lim = 0; rpm -= 700 + Math.random() * 300; snd.cut(); } idle = held ? 0 : idle + dt; if (idle > 14) { state = 'off'; label(); }
    } else { rpm *= Math.exp(-dt * (killed ? 10 : 3.2)); if (rpm < 5) rpm = 0; }
    snd.update(rpm, thr, state);
    if (rpm > 0) { theta += (rpm < 230 ? rpm / 230 * .7 : rpm < 1350 ? .7 + .5 * (rpm - 230) / 1120 : 1.2 + 4.6 * clamp((rpm - 1350) / 10450, 0, 1)) * Math.PI * 2 * dt * (reduced ? .4 : 1); T.pose(theta, state === 'cranking', state === 'running' ? .06 + thr * .94 : 0, dt); setNeedle(rpm); } // (slowed down, or you would see nothing turn)
    if (hov && performance.now() - hovT > 2600 && !ws.focus) hov = null; place(dt); T.shift(dt);
    lev += ((held ? 1 : 0) - lev) * (1 - Math.exp(-dt * 14)); tb += (view / 2 - tb) * (1 - Math.exp(-dt * 10)); setLever(lever, lev); setLever(tbar, tb);
    kill.position.y += ((state === 'off' ? -12 : 0) - kill.position.y) * (1 - Math.exp(-dt * 18)); if (!grabbed) { ry += vy * dt * 60; rx = clamp(rx + vx * dt * 60, -.5, 1.2); const d = Math.pow(.94, dt * 60); vy *= d; vx *= d; calm = Math.max(0, calm - dt); drift += ((calm ? 0 : 1) - drift) * (1 - Math.exp(-dt * 2.2)); if (!reduced) ry += dt * .15 * drift; } // it stands still while you point at it
    turnT += dt; const shake = state === 'running' && !reduced ? .011 * (1 - thr * .6) : 0; T.root.position.x += Math.sin(theta * 2) * shake; T.root.position.y += Math.cos(theta * 2) * shake * .6;
    pivot.position.y = AT.y + (reduced ? 0 : Math.sin(turnT * 1.1) * 16); pivot.rotation.set(rx, ry, 0);
    if (bar) { const s = String(Math.round(rpm / 10) * 10).padStart(5, '0'); if (s !== shown) { shown = s; $('.tach-digits').textContent = s; } $('.go').style.setProperty('--hold', String(state === 'cranking' ? Math.min(1, crankT / 1.15) : thr)); }
    return true;
  }
  let shown = '';
  // what your hand finds here
  const box = (w, h, d, p, r, parent = ws.scene) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); m.visible = false; m.position.set(...p); if (r) m.rotation.set(...r); parent.add(m); return m; };
  const ray = new THREE.Raycaster(), rd = new THREE.Vector3(); let asked = 0;
  function find(hit) { const o = ws.camera.position; ray.set(o, rd.copy(hit.point).sub(o).normalize()); const q = ray.intersectObjects(T.meshes, false).find(h => !h.object.userData.rest || h.object.userData.rest.g.visible); return q ? q.object.userData.part : null; } // which part you point at
  const st = ws.station({ id: 'engine', at: [AT.x, 1500, AT.z], half: [620, 720, 560], name: 'The engine: go closer, or drag to turn it', p: [2330, 1560, -3080], t: [2700, 1400, -5000] });
  ws.hot(box(6.4, 8.8, 7.2, [0, 0, 0], null, pivot), { far: true, st, hint: () => !hov ? 'Drag to turn the engine' : BOX.includes(hov.id) ? `${hov.name} ${hov.zh}: click to change gear, now in ${GEARS[T.gear]}` : `${hov.name} ${hov.zh}: ${hov.note}`,
    over(hit) { if (!hit) { hov = null; ws.wake(); return; } const n = performance.now(); if (n - asked < 45) return; asked = n; const p = find(hit); if (p !== hov) { hov = p; ws.wake(); } hovT = n; if (p) calm = 1.6; },
    click(hit) { const p = find(hit); if (!p) return; calm = 2.4; BOX.includes(p.id) ? E.change() : p.off.lengthSq() ? E.take(p) : ws.say(`${p.name} ${p.zh}: ${p.note}`); },
    grab() { grabbed = true; vx = vy = 0; }, move(dx, dy) { ry += dx * .008; rx = clamp(rx + dy * .006, -.5, 1.2); vy = dx * .008; vx = dy * .006; pivot.rotation.set(rx, ry, 0); }, drop() { grabbed = false; } });
  P.control([-348, -88], [-284, 40, 86, 250, 110], { hint: () => state === 'off' ? 'Hold the throttle to start it' : 'Hold it to rev, let go to idle', hold: true, down: E.press, up: E.release });
  P.control([-80, 80], [0, 24, 104, 46, 104], { hint: 'Stop the engine', click: () => { ws.snd.click(); E.stop(); } });
  P.control([88, 348], [146, 50, 124, 215, 70], { hint: () => ['Cut it open 剖開', 'Take it apart 拆開', 'Put it back together 砌返好'][view], click: () => { ws.snd.clink('tool', .3); E.show((view + 1) % 3); } });
  if (bar) { ws.holdButton($('.go'), E.press, E.release); $('.stop').onclick = E.stop; bar.querySelectorAll('.seg button').forEach((b, i) => { b.onclick = () => { ws.snd.clink('tool', .3); E.show(i); }; }); label(); }
  for (const r of [0, Math.PI / 4]) ws.solid([ax, 150, az], [352, 150, 352], { r: [0, r, 0] }); ws.phys.solid(new THREE.Vector3(ax, 1420, az), new THREE.Vector3(320, 420, 225)); // and things bounce off the engine itself
  return Object.assign(E, { step, pivot, at: AT, hang, find });
}
