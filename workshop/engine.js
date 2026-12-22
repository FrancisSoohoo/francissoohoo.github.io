// Section 01: the parallel twin from the front of the catalogue, floating over a coil. Drag it to turn it, hold the
// throttle to start and rev it, pull the T-bar to take it apart.
import * as THREE from 'three';
import { Build, thing, ink, print, paint, write, ext, shape, LINE, FINE, SOFT, DASH, PAPER, INK, GREY, RULE, PALE, ZINC, MONO } from './look.js';
import { clamp, lerp, easeInOut, reduced } from '../js/util.js';
import { EngineSound } from '../js/sound.js';
import { panel, button } from './panel.js';

const BORE_X = [-.8, .8], R_CRANK = .5, L_ROD = 1.7, SIZE = 196; // SIZE: room millimetres per unit of the drawing
export const AT = new THREE.Vector3(2700, 1560, -5000);

export function buildEngine(ws) {
  const pivot = new THREE.Group(), model = new THREE.Group(), ex = []; pivot.position.copy(AT); pivot.scale.setScalar(SIZE); model.position.y = -1.65; pivot.add(model); ws.scene.add(pivot);
  const add = (fn, off, parent = model) => { const g = thing(fn, parent); if (off) ex.push({ g, p: g.position.clone(), off: new THREE.Vector3(...off) }); return g; };
  const Z = { m: { amb: .5, glow: 1 } }, fine = { line: FINE }, dash = ink(1.1, 0x6E6E66, { dashed: true, dashSize: .13, gapSize: .08 });
  const hole = (s, x, y, r) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, Math.PI * 2, true); s.holes.push(p); }, up = g => g.rotateX(-Math.PI / 2);
  // castings as phantom lines, so the moving parts stay in view
  add(b => { for (const [y, h, d] of [[-.15, 1.9, 2.1], [1.8, 2, 1.85]]) { const X = 1.8, Y0 = y - h / 2, Y1 = y + h / 2, D = d / 2; for (const yy of [Y0, Y1]) b.stroke([-X, yy, -D, X, yy, -D, X, yy, D, -X, yy, D, -X, yy, -D], dash); for (const x of [-X, X]) for (const z of [-D, D]) b.stroke([x, Y0, z, x, Y1, z], dash); } for (const x of BORE_X) for (const y of [2.8, .8]) b.ring(.64, x, y, 0, dash, 40, 'y'); }, [0, -.35, 0]);
  const STUDS = [[-1.55, -.72], [0, -.72], [1.55, -.72], [-1.55, .72], [0, .72], [1.55, .72]];
  const gs = shape([[-1.8, -.925], [1.8, -.925], [1.8, .925], [-1.8, .925]]); BORE_X.forEach(x => hole(gs, x, 0, .66)); STUDS.forEach(([x, z]) => hole(gs, x, -z, .09)); const gg = new THREE.ExtrudeGeometry(gs, { depth: .06, bevelEnabled: false, curveSegments: 20 }); up(gg);
  add(b => b.geo(gg, [0, 2.8, 0], PAPER, fine), [0, .62, 0]);
  add(b => b.geo(ext(shape([[-1.8, 0], [1.8, 0], [1.8, .72], [1.6, .95], [-1.6, .95], [-1.8, .72]]), 1.85), [0, 2.86, 0], PAPER), [0, 1.3, 0]);
  const cs = new THREE.Shape(); cs.moveTo(-1.25, 0); cs.lineTo(1.25, 0); cs.lineTo(1.25, .24); cs.quadraticCurveTo(1.25, .44, 1.05, .44); cs.lineTo(-1.05, .44); cs.quadraticCurveTo(-1.25, .44, -1.25, .24); cs.closePath();
  add(b => b.geo(ext(cs, 1.1, { curveSegments: 6 }), [0, 3.81, 0], PAPER), [0, 2.15, 0]);
  add(b => BORE_X.forEach(x => b.cyl(.17, .17, .36, x, 4.43, 0, PAPER, { n: 24 })), [0, 2.75, 0]);
  add(b => STUDS.forEach(([x, z]) => b.cyl(.07, .07, 2.85, x, 2.625, z, ZINC, { n: 14, ...Z })), [0, 0, 0]);
  add(b => STUDS.forEach(([x, z]) => { b.cyl(.17, .17, .03, x, 3.825, z, ZINC, { n: 24, line: FINE, ...Z }); b.cyl(.15, .15, .16, x, 3.92, z, ZINC, { n: 6, ...Z }); }), [0, 1.75, 0]);
  // crank with flywheel and primary gear
  const crank = new THREE.Group(); model.add(crank); const xc = (r, a, b, n = 28) => { const g = new THREE.CylinderGeometry(r, r, b - a, n); g.rotateZ(Math.PI / 2); g.translate((a + b) / 2, 0, 0); return g; };
  add(b => { for (const [a, c] of [[-2.12, -1.2], [-.4, .4], [1.2, 1.95]]) b.geo(xc(.26, a, c), [0, 0, 0], PAPER); for (const [x, s] of [[-1.12, 1], [-.48, 1], [.48, -1], [1.12, -1]]) b.geo(xc(.72, x - .08, x + .08, 44), [0, -.1 * s, 0], PAPER); b.geo(xc(.22, -1.04, -.56), [0, R_CRANK, 0], PAPER); b.geo(xc(.22, .56, 1.04), [0, -R_CRANK, 0], PAPER); }, null, crank);
  const teeth = (n, a, b, f) => { const s = new THREE.Shape(); for (let i = 0; i < n; i++) f.forEach(([r, k], j) => { const t = (i + k) / n * Math.PI * 2, x = Math.cos(t) * r, y = Math.sin(t) * r; i || j ? s.lineTo(x, y) : s.moveTo(x, y); }); s.closePath(); return s; };
  const fw = teeth(64, 0, 0, [[1.2, 0], [1.2, .5], [1.13, .5], [1.13, 1]]); for (let i = 0; i < 6; i++) hole(fw, Math.cos(i * Math.PI / 3) * .68, Math.sin(i * Math.PI / 3) * .68, .19); hole(fw, 0, 0, .26);
  const fg = new THREE.ExtrudeGeometry(fw, { depth: .2, bevelEnabled: false, curveSegments: 18 }); fg.rotateY(Math.PI / 2); fg.translate(-2.42, 0, 0);
  add(b => { b.geo(fg, [0, 0, 0], ZINC, { thr: 30, ...Z }); b.geo(xc(.4, -2.3, -2.12, 32), [0, 0, 0], PAPER); }, [-1, 0, 0], crank);
  const gr = teeth(18, 0, 0, [[.4, 0], [.5, .18], [.5, .5], [.4, .68]]); hole(gr, 0, 0, .2); const gg2 = new THREE.ExtrudeGeometry(gr, { depth: .18, bevelEnabled: false }); gg2.rotateY(Math.PI / 2); gg2.translate(1.97, 0, 0); add(b => b.geo(gg2, [0, 0, 0], PAPER), [.7, 0, 0], crank);
  // pistons and rods
  const lathe = new THREE.LatheGeometry([[.001, .36], [.6, .36], [.6, .29], [.565, .28], [.565, .24], [.6, .23], [.6, .18], [.565, .17], [.565, .13], [.6, .12], [.6, -.34], [.52, -.34]].map(([x, y]) => new THREE.Vector2(x, y)), 40);
  const rs = new THREE.Shape(); rs.moveTo(.16, .3225); rs.lineTo(.1, L_ROD - .1732); rs.absarc(0, L_ROD, .2, -Math.PI / 3, 4 * Math.PI / 3, false); rs.lineTo(-.16, .3225); rs.absarc(0, 0, .36, Math.atan2(.3225, -.16), Math.atan2(.3225, .16) + Math.PI * 2, false); hole(rs, 0, 0, .22); hole(rs, 0, L_ROD, .1);
  const rg = ext(rs, .16, { curveSegments: 20 }); rg.rotateY(Math.PI / 2);
  const pistons = BORE_X.map(x => { const g = add(b => b.geo(lathe, [0, 0, 0], PAPER)); g.position.x = x; return g; }), rods = BORE_X.map(x => { const g = add(b => b.geo(rg, [0, 0, 0], PAPER)); g.position.x = x; return g; });
  function setCrank(t) { crank.rotation.x = t; for (let i = 0; i < 2; i++) { const ph = t + i * Math.PI, y = R_CRANK * Math.cos(ph), z = R_CRANK * Math.sin(ph), yp = y + Math.sqrt(L_ROD * L_ROD - z * z); pistons[i].position.y = yp; rods[i].position.set(BORE_X[i], y, z); rods[i].rotation.x = Math.atan2(-z, yp - y); } }
  setCrank(.4); pivot.rotation.set(.3, -.62, 0, 'XYZ'); model.traverse(o => { if (o.isMesh) o.receiveShadow = false; });

  /* ---------- plinth, coil and the console with throttle and T-bar ---------- */
  const S = ws.still, [ax, , az] = AT.toArray();
  S.at([ax, 0, az], [0, 0, 0], b => {
    b.cyl(560, 620, 90, 0, 45, 0, GREY, { n: 40 }); b.cyl(480, 480, 190, 0, 185, 0, PAPER, { n: 40 }); b.cyl(486, 486, 34, 0, 150, 0, ZINC, { n: 40, line: FINE, m: { amb: .5, glow: 1 } }); b.cyl(420, 480, 40, 0, 300, 0, PAPER, { n: 40 }); b.geo(new THREE.TorusGeometry(330, 26, 10, 48), [0, 330, 0], ZINC, { r: [Math.PI / 2, 0, 0], line: 0, m: { amb: .4, glow: 1 } }); b.ring(356, 0, 330, 0, FINE, 48, 'y'); b.ring(304, 0, 330, 0, FINE, 48, 'y'); b.cyl(120, 150, 60, 0, 345, 0, INK, { n: 28 });
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; b.at([Math.cos(a) * 330, 330, Math.sin(a) * 330], [0, -a, 0], c => c.box(56, 58, 14, 0, 0, 0, INK, { line: 0 })); }
    for (const [r, y] of [[300, 470], [250, 600], [190, 720]]) b.ring(r, 0, y, 0, DASH, 44, 'y'); // the field that holds it up
    // rails so nobody walks into a running engine
  });
  const lever = new THREE.Group(), tbar = new THREE.Group(), P = panel(ws, { x: 2080, z: -4260, ry: -.22, id: 'engine desk', name: 'The controls: go closer', print(q) {
    q.line(-84); q.line(84); const c = { color: '#47473F' };
    q.t('THROTTLE', -338, -118, 34, { w: 900 }); q.t('油門', -166, -119, 27, { w: 900 }); q.t('Hold it: start', -226, -40, 24, { w: 800 }); q.t('㩒住起動', -226, -12, 18, c); q.t('Keep holding: rev', -226, 36, 24, { w: 800, max: 136 }); q.t('繼續㩒住加油', -226, 64, 18, c); q.t('Let go: idle', -226, 112, 24, { w: 800 }); q.t('放手就行慢車', -226, 140, 18, c);
    q.t('STOP', 0, -118, 34, { w: 900, align: 'center' }); q.t('熄火', 0, -84, 24, { w: 900, align: 'center' }); q.t('Switches it off', 0, 128, 20, { align: 'center' });
    q.t('TAKE APART', 104, -118, 34, { w: 900 }); q.t('拆開', 300, -119, 27, { w: 900, max: 50 }); q.t('Click: open it up', 220, -20, 24, { w: 800, max: 126 }); q.t('㩒一下拆開', 220, 8, 18, c); q.t('Again: close it', 220, 66, 24, { w: 800, max: 126 }); q.t('再㩒砌返埋', 220, 94, 18, c);
  } }); P.put(new THREE.Group(), -284, 40).add(lever); P.put(new THREE.Group(), 146, 30).add(tbar); const kill = button(P, 0, 24, INK, 40);
  thing(b => { b.rod(11, 190, 0, 95, 0, GREY); b.ball(36, 0, 210, 0, ZINC, { m: { amb: .5, glow: 1 } }); b.ring(36, 0, 210, 0, LINE, 28, 'z'); b.ring(36, 0, 210, 0, FINE, 28, 'y'); b.rod(24, 40, 0, 6, 0, INK, { axis: 'x' }); }, lever);
  thing(b => { b.rod(11, 118, 0, 59, 0, GREY); b.rod(17, 84, 0, 126, 0, INK, { axis: 'x' }); b.rod(24, 40, 0, 6, 0, INK, { axis: 'x' }); }, tbar);
  const setLever = (g, k) => { g.rotation.x = lerp(.62, -.62, k); }; setLever(lever, 0); setLever(tbar, 0);

  /* ---------- the big rev counter on the wall ---------- */
  const dial = new THREE.Group(); dial.position.set(2060, 1500, -7384); ws.scene.add(dial);
  S.at(dial.position.toArray(), [0, 0, 0], b => {
    b.cyl(430, 430, 60, 0, 0, 14, INK, { n: 56, r: [Math.PI / 2, 0, 0] });
    b.geo(new THREE.CircleGeometry(400, 56), [0, 0, 46], 0, { line: 0, cast: false, mat: print(0xffffff, { map: paint(900, 900, g => { g.translate(450, 450); g.lineCap = 'butt'; const A = k => (.75 + k / 12 * 1.5) * Math.PI; g.lineWidth = 54; g.strokeStyle = '#E3B505'; g.beginPath(); g.arc(0, 0, 372, A(10), A(12)); g.stroke(); g.strokeStyle = '#111'; for (let i = 0; i <= 60; i++) { const a = A(i / 5), l = i % 5 ? 24 : 58; g.lineWidth = i % 5 ? 4 : 11; g.beginPath(); g.moveTo(Math.cos(a) * 400, Math.sin(a) * 400); g.lineTo(Math.cos(a) * (400 - l), Math.sin(a) * (400 - l)); g.stroke(); if (i % 5 === 0) write(g, String(i / 5), Math.cos(a) * 290, Math.sin(a) * 290 + 32, 92, { w: 850, align: 'center' }); } write(g, 'rpm × 1000', 0, 190, 50, { w: 700, align: 'center' }); write(g, '轉速', 0, -110, 62, { w: 900, align: 'center' }); }), amb: .7 }) });
  });
  const needle = thing(b => { b.geo(ext(shape([[-60, -11], [330, -3], [330, 3], [-60, 11]]), 8), [0, 0, 56], INK, { line: 0 }); b.cyl(34, 34, 18, 0, 0, 58, ZINC, { r: [Math.PI / 2, 0, 0], line: FINE, n: 24, m: { glow: 1, amb: .5 } }); }, dial);
  const setNeedle = v => { needle.rotation.z = -(.75 + clamp(v / 1000, 0, 12) / 12 * 1.5) * Math.PI; }; setNeedle(0);

  /* ---------- running it: the same start, flare, idle, rev and limiter as the page ---------- */
  const spot = ws.snd.spot(AT), snd = new EngineSound('twin', { gain: .6, hard: 1, to: c => spot.node(c) }); let state = 'off', held = false, crankT = 0, rpm = 0, thr = 0, theta = .4, idle = 0, lim = 0, killed = false, flare = 9, apart = false, ek = 0, lev = 0, tb = 0;
  let ry = -.62, rx = .3, vy = 0, vx = 0, grabbed = false; const bar = document.getElementById('bar-engineer'), $ = s => bar?.querySelector(s);
  const label = () => { if (!bar) return; const t = { off: ['Hold to start', '㩒住起動'], cranking: ['Cranking', '起動緊'], running: ['Hold to rev', '㩒住加油'] }[state], b = $('.go'); b.querySelector('b').textContent = t[0]; b.querySelector('[lang]').textContent = t[1]; $('.stop').disabled = state === 'off'; $('.apart').setAttribute('aria-pressed', String(apart)); };
  const E = {
    press() { if (held) return; held = true; snd.build(); if (state === 'off') { state = 'cranking'; crankT = 0; killed = false; label(); } idle = 0; ws.wake(); }, release() { held = false; },
    stop() { if (state === 'off') return; state = 'off'; killed = true; held = false; thr = 0; snd.stopNow(); label(); ws.wake(); }, explode(on = !apart) { apart = on; label(); ws.wake(); },
    get heard() { return state !== 'off' && spot.heard; }, get rpm() { return rpm; }, get thr() { return thr; }, get state() { return state; }, get live() { return state !== 'off' || rpm > 0 || ek !== (apart ? 1 : 0) || grabbed || Math.abs(vy) + Math.abs(vx) > .0004 || Math.abs(lev - (held ? 1 : 0)) > .002 || Math.abs(tb - (apart ? 1 : 0)) > .002; },
  };
  let turnT = 0;
  function step(dt, near) {
    if (!near) { if (state !== 'off') E.stop(); if (rpm) { rpm = 0; snd.update(0, 0, 'off'); setNeedle(0); } return false; }
    const live = E.live; if (!live && reduced) return false;
    if (state === 'cranking') { if (held) { crankT += dt; rpm = 230 + Math.sin(crankT * 26) * 60; if (crankT > 1.15) { state = 'running'; flare = 0; thr = 0; label(); } } else { state = 'off'; label(); } }
    else if (state === 'running') {
      flare += dt; thr = held && flare > .9 ? Math.min(1, thr + dt * 1.35) : Math.max(0, thr - dt * 2.6); const fl = flare < .9, tgt = Math.max(fl ? 1650 : 0, 1350 + thr * 10450), k = fl ? 2.8 * Math.min(1, flare / .3) + .4 : held ? 2.34 : 1.62;
      rpm += clamp((tgt - rpm) * (1 - Math.exp(-dt * k)), -7000 * dt, 5500 * dt); if (rpm > 11400 && held && (lim += dt) > .07) { lim = 0; rpm -= 700 + Math.random() * 300; snd.cut(); } idle = held ? 0 : idle + dt; if (idle > 14) { state = 'off'; label(); }
    } else { rpm *= Math.exp(-dt * (killed ? 10 : 3.2)); if (rpm < 5) rpm = 0; }
    snd.update(rpm, thr, state);
    if (rpm > 0) { theta += (rpm < 230 ? rpm / 230 * .84 : rpm < 1350 ? .84 + .66 * (rpm - 230) / 1120 : 1.5 + 7.5 * clamp((rpm - 1350) / 10450, 0, 1)) * Math.PI * 2 * dt * (reduced ? .4 : 1); setCrank(theta); setNeedle(rpm); }
    const g = apart ? 1 : 0; if (ek !== g) ek = g > ek ? Math.min(1, ek + dt / .9) : Math.max(0, ek - dt / .7); const e = easeInOut(ek); for (const x of ex) x.g.position.copy(x.p).addScaledVector(x.off, e); pivot.scale.setScalar(SIZE * lerp(1, .84, e));
    lev += ((held ? 1 : 0) - lev) * (1 - Math.exp(-dt * 14)); tb += (g - tb) * (1 - Math.exp(-dt * 10)); setLever(lever, lev); setLever(tbar, tb);
    kill.position.y += ((state === 'off' ? -12 : 0) - kill.position.y) * (1 - Math.exp(-dt * 18)); if (!grabbed) { ry += vy * dt * 60; rx = clamp(rx + vx * dt * 60, -.5, 1.2); const d = Math.pow(.94, dt * 60); vy *= d; vx *= d; if (!reduced) ry += dt * .16; }
    turnT += dt; const shake = state === 'running' && !reduced ? .012 * (1 - thr * .6) : 0; model.position.set(Math.sin(theta * 2) * shake, -1.65 + Math.cos(theta * 2) * shake * .6, 0);
    pivot.position.y = AT.y + (reduced ? 0 : Math.sin(turnT * 1.1) * 16); pivot.rotation.set(rx, ry, 0);
    if (bar) { const s = String(Math.round(rpm / 10) * 10).padStart(5, '0'); if (s !== shown) { shown = s; $('.tach-digits').textContent = s; } $('.go').style.setProperty('--hold', String(state === 'cranking' ? Math.min(1, crankT / 1.15) : thr)); }
    return true;
  }
  let shown = '';
  // what your hand finds here
  const box = (w, h, d, p, r, parent = ws.scene) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); m.visible = false; m.position.set(...p); if (r) m.rotation.set(...r); parent.add(m); return m; };
  ws.hot(box(4.6, 5.8, 2.4, [0, 0, 0], null, pivot), { hint: 'Drag to turn the engine', far: true, grab() { grabbed = true; vx = vy = 0; }, move(dx, dy) { ry += dx * .008; rx = clamp(rx + dy * .006, -.5, 1.2); vy = dx * .008; vx = dy * .006; pivot.rotation.set(rx, ry, 0); }, drop() { grabbed = false; } });
  ws.station({ id: 'engine', at: [AT.x, 1500, AT.z], half: [820, 900, 700], name: 'The engine: go closer, or drag to turn it', p: [2250, 1660, -2700], t: [2700, 1500, -5000] });
  P.control([-348, -88], [-284, 40, 86, 250, 110], { hint: () => state === 'off' ? 'Hold the throttle to start it' : 'Hold it to rev, let go to idle', hold: true, down: E.press, up: E.release });
  P.control([-80, 80], [0, 24, 104, 46, 104], { hint: 'Stop the engine', click: () => { ws.snd.click(); E.stop(); } });
  P.control([88, 348], [146, 30, 124, 215, 70], { hint: () => apart ? 'Put it back together' : 'Take the engine apart', click: () => { ws.snd.clink('tool', .3); E.explode(); } });
  if (bar) { ws.holdButton($('.go'), E.press, E.release); $('.stop').onclick = E.stop; $('.apart').onclick = () => E.explode(); label(); }
  for (const r of [0, Math.PI / 4]) ws.solid([ax, 190, az], [440, 190, 440], { r: [0, r, 0] }); ws.phys.solid(new THREE.Vector3(ax, 1540, az), new THREE.Vector3(430, 560, 300)); // and things bounce off the engine itself
  return Object.assign(E, { step, pivot, at: AT });
}
