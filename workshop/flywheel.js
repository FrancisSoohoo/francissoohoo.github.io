// Section 02-01, on the left wall: the flywheel, floating. The stress colours come from the same model as the page's figure
// (js/flywheel.js). Three versions to spin; take too much metal out and it bursts, and the pieces are real loose things.
import * as THREE from 'three';
import { Build, thing, print, paint, write, ext, raw, LINE, FINE, SOFT, DASH, PAPER, INK, GREY, RULE, PALE, ZINC, MONO } from './look.js';
import { geometry, massProps, vmAt, peak, w2Of, FLY, STOCK } from '../js/flywheel.js';
import { clamp, lerp, reduced } from '../js/util.js';
import { EngineSound, burstSound } from '../js/sound.js';
import { panel, button } from './panel.js';
import { buildPipe, slider } from './pipe.js';
import { HALL } from './shell.js';

const WZ = -6950, FX = -150, FD = 950; // the middle of its bay on the left wall; the wheel floats this far along it and out from it
const W = (x, d, y = 0) => new THREE.Vector3(-HALL.x + d, y, WZ - x); // x along the wall to the right, d out from it
export const AT = W(FX, FD, 1400);
const K = 55.5, CM = 100, MAX = 13000, LIM = 12500, MPA = FLY.LIMIT / 1e6; // K: room millimetres per real centimetre
const HOLES = [0, 4, 6, 8], TMIN = 4, TMAX = 12, SKIM = 5.5; // the same ranges as the page's figure
const circ = (r, x = 0, y = 0) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, Math.PI * 2, true); return p; };

export function buildFlywheel(ws) {
  const pivot = new THREE.Group(), spin = new THREE.Group(); pivot.position.copy(AT); pivot.rotation.set(-.12, 1.2, 0); pivot.scale.setScalar(K); pivot.add(spin); ws.scene.add(pivot);
  const fea = { uPk: { value: 0 }, uFea: { value: 1 } };
  const stressMat = tex => { const m = print(0xEFEFEA, { map: tex, own: true, amb: .42, glow: .85 }), base = m.onBeforeCompile; m.onBeforeCompile = s => { base(s); Object.assign(s.uniforms, fea); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    uniform float uPk, uFea; vec3 band(float v) { float t = clamp(floor(v * 12.0), 0.0, 11.0) / 11.0; vec3 a = vec3(0.118, 0.235, 0.784), b = vec3(0.0, 0.667, 1.0), c = vec3(0.157, 0.784, 0.314), d = vec3(1.0, 0.843, 0.0), e = vec3(0.882, 0.098, 0.098);
      return t < 0.25 ? mix(a, b, t * 4.0) : t < 0.5 ? mix(b, c, t * 4.0 - 1.0) : t < 0.75 ? mix(c, d, t * 4.0 - 2.0) : mix(d, e, t * 4.0 - 3.0); }`).replace('#include <map_fragment>', 'diffuseColor.rgb = mix(diffuseColor.rgb, band(texture2D(map, vMapUv).r * uPk), uFea * smoothstep(0.004, 0.03, uPk));'); }; m.customProgramCacheKey = () => 'print-fea'; return m; };
  const uvFlat = g => g.traverse(o => { if (!o.isMesh) return; const p = o.geometry.attributes.position, u = o.geometry.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 16.4 + .5, p.getY(i) / 16.4 + .5); });

  /* the design on the machine. Change it and everything that depends on it follows: shape, mass, stress, the speed it holds to */
  const s = { n: 6, pocket: 70, tMM: 6, skimMM: 1 }, D = { g: null, peak: 0, mass: null, limitAt: 0, bad: false }, view = new THREE.Group(), N = 384, cv = document.createElement('canvas'), cx = cv.getContext('2d'); cv.width = cv.height = N; const tex = new THREE.CanvasTexture(cv), mat = stressMat(tex); spin.add(view);
  const sums = () => { const g = D.g = geometry(s); D.peak = peak(g, 1); D.mass = massProps(g); D.limitAt = 30 / Math.PI * Math.sqrt(FLY.LIMIT / (FLY.RHO * D.peak)); D.bad = D.limitAt < LIM; };
  let fine = null; function colours2(step, j = 0, im = cx.createImageData(N, N)) { const g = D.g, t = performance.now(); fine = null; // stress at every point, as a share of the peak
    for (; j < N; j += step) { if (step === 1 && performance.now() - t > 4) { fine = [1, j, im]; return; } for (let i = 0; i < N; i += step) { // (the finest picture a few rows a frame, so that nothing stops for it)
      const px = ((i + step / 2) / N - .5) * .164, py = (.5 - (j + step / 2) / N) * .164, r = Math.hypot(px, py), q = clamp(r, FLY.A * 1.01, FLY.R * .999) / (r || 1), v = clamp(vmAt(px * q, py * q, g, 1) / D.peak, 0, 1) * 255; for (let b = 0; b < step; b++) for (let a = 0; a < step; a++) { const o = ((j + b) * N + i + a) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = v; im.data[o + 3] = 255; } } }
    cx.putImageData(im, 0, 0); tex.needsUpdate = true; }
  const drop = o => { if (!o) return; view.remove(o); o.traverse(c => c.geometry?.dispose()); }, made = {}, O = { mat, thr: 30 };
  function shapeUp() { // only what changed is cut again
    const g = D.g, Rc = FLY.R * CM, Ri = g.Ri * CM, H = FLY.H_RIM * CM, kr = String(g.Ri), kw = [g.Ri, g.n, g.rp, g.t].join();
    if (made.kr !== kr) { made.kr = kr; drop(made.rim); const T = 72, rim = new THREE.Shape(); for (let i = 0; i < T; i++) [[Rc, 0], [Rc, .5], [Rc - .3, .5], [Rc - .3, 1]].forEach(([r, u], j) => { const a = (i + u) / T * Math.PI * 2; i || j ? rim.lineTo(Math.cos(a) * r, Math.sin(a) * r) : rim.moveTo(Math.cos(a) * r, Math.sin(a) * r); }); rim.closePath(); rim.holes.push(circ(Ri)); view.add(made.rim = thing(b => b.geo(ext(rim, H, { curveSegments: 48 }), [0, 0, 0], 0, O))); uvFlat(made.rim); }
    if (made.kw !== kw) { made.kw = kw; drop(made.web); const web = new THREE.Shape(); web.absarc(0, 0, Ri + .02, 0, Math.PI * 2, false); web.holes.push(circ(FLY.HUB_R * CM - .02)); for (let k = 0; k < g.n; k++) { const a = k / g.n * Math.PI * 2; web.holes.push(circ(g.rp * CM, Math.cos(a) * FLY.PITCH * CM, Math.sin(a) * FLY.PITCH * CM)); } view.add(made.web = thing(b => b.geo(ext(web, g.t * CM, { curveSegments: 40 }), [0, 0, 0], 0, O))); uvFlat(made.web); }
    made.rim.visible = made.web.visible = !broken;
  }
  { const hub = new THREE.Shape(); hub.absarc(0, 0, FLY.HUB_R * CM, 0, Math.PI * 2, false); hub.holes.push(circ(FLY.A * CM)); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + .26; hub.holes.push(circ(.22, Math.cos(a) * 2.05, Math.sin(a) * 2.05)); } const h = thing(b => b.geo(ext(hub, FLY.HUB_T * CM, { curveSegments: 32 }), [0, 0, 0], 0, O)); uvFlat(h); view.add(h); }
  /* ---------- plinth, console, board ---------- */
  const S = ws.still;
  S.at([AT.x, 0, AT.z], [0, 0, 0], b => { b.cyl(520, 580, 90, 0, 45, 0, GREY, { n: 40 }); b.cyl(440, 440, 190, 0, 185, 0, PAPER, { n: 40 }); b.cyl(446, 446, 34, 0, 150, 0, ZINC, { n: 40, line: FINE, m: { amb: .5, glow: 1 } }); b.cyl(380, 440, 40, 0, 300, 0, PAPER, { n: 40 }); b.geo(new THREE.TorusGeometry(290, 24, 10, 44), [0, 326, 0], ZINC, { r: [Math.PI / 2, 0, 0], line: 0, m: { amb: .4, glow: 1 } }); for (const r of [314, 266]) b.ring(r, 0, 326, 0, FINE, 48, 'y'); b.cyl(110, 140, 60, 0, 340, 0, INK, { n: 28 }); for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; b.at([Math.cos(a) * 290, 326, Math.sin(a) * 290], [0, -a, 0], c => c.box(52, 54, 13, 0, 0, 0, INK, { line: 0 })); } for (const [r, y] of [[270, 460], [220, 590], [160, 710]]) b.ring(r, 0, y, 0, DASH, 44, 'y'); }, .8);
  const HX = i => 176 + i * 74, HY = -98, X0 = 176, X1 = 398, RY = i => -22 + i * 70, desk = W(FX + 190, 1960), P = panel(ws, { x: desk.x, z: desk.z, ry: Math.PI / 2 - .1, w: 940, p: W(FX + 260, 3330, 1700).toArray(), t: W(FX + 130, 700, 1010).toArray(), id: 'flywheel desk', name: 'The controls: go closer', print(q) {
    q.line(-206); q.line(-58); const c = { color: '#47473F' }; q.t('SPIN IT', -450, -118, 34, { w: 900 }); q.t('轉佢', -318, -119, 27, { w: 900 }); q.t('Hold: spin up', -322, -14, 24, { w: 800, max: 110 }); q.t('㩒住加速', -322, 14, 18, c); q.t('Let go: it slows', -322, 66, 24, { w: 800, max: 110 }); q.t('放手慢落嚟', -322, 94, 18, c);
    q.t('STOP', -132, -118, 34, { w: 900, align: 'center' }); q.t('停', -132, -84, 24, { w: 900, align: 'center' }); q.t('Brakes it', -132, 128, 20, { align: 'center' });
    const row = (en, zh, y) => { q.t(en, -36, y + 4, 27, { w: 900, max: 176 }); q.t(zh, -36, y + 28, 19, { w: 800, color: '#47473F' }); }; row('HOLES', '窿嘅數目', HY); row('HOLE SIZE', '窿有幾大', RY(0)); row('THICKNESS', '厚度', RY(1)); row('RIM, THINNED', '輪邊削薄', RY(2));
    [['small', 'big'], [`${TMIN} mm`, `${TMAX} mm`], ['0', `${SKIM} mm`]].forEach(([a, b], i) => { q.t(a, X0 - 6, RY(i) + 32, 15, { align: 'left', w: 700 }); q.t(b, X1 + 6, RY(i) + 32, 15, { align: 'right', w: 700 }); });
  } }), cap = button(P, -396, 40, ZINC, 48), kill = button(P, -132, 24, INK, 40);
  const keys = HOLES.map((n, i) => { const g = P.put(new THREE.Group(), HX(i), HY), num = col => paint(120, 100, c => { c.fillStyle = col; c.fillRect(0, 0, 120, 100); write(c, String(n), 60, 78, 80, { w: 900, align: 'center' }); }); const mk = (col, hex) => thing(b => { b.box(62, 24, 52, 0, 14, 0, hex, { m: { amb: .5, glow: 1 } }); b.sign(num(col), 54, 45, 0, 26.6, 0, { r: [-Math.PI / 2, 0, 0], m: { amb: .7, glow: 1 } }); }, g); thing(b => b.box(70, 6, 60, 0, 3, 0, INK, { line: 0 }), g); return [mk('#F2F2EE', PAPER), mk('#E3B505', ZINC)]; });
  const sl = [slider(P, [X0, X1], RY(0), { hint: 'Drag: how big the holes are', get: () => s.pocket / 100, set: k => F.set({ pocket: Math.round(k * 100) }), done: () => F.settle() }), slider(P, [X0, X1], RY(1), { hint: 'Drag: how thick the plate is', get: () => (s.tMM - TMIN) / (TMAX - TMIN), set: k => F.set({ tMM: Math.round((TMIN + k * (TMAX - TMIN)) * 10) / 10 }), done: () => F.settle() }), slider(P, [X0, X1], RY(2), { hint: 'Drag: how much the rim is thinned', get: () => s.skimMM / SKIM, set: k => F.set({ skimMM: Math.round(k * SKIM * 10) / 10 }), done: () => F.settle() })];
  const pipe = buildPipe(ws, { x: W(0, 300).x, z: W(590, 0).z, ry: Math.PI / 2 - .06, h: 1420, max: MPA * 1.5, limit: MPA, step: 100, name: ['STRESS', '應力'], warn: true });
  const board = paint(900, 760, () => { }), BW = 760, onWall = fn => S.at([-HALL.x, 0, WZ], [0, Math.PI / 2, 0], fn); board.userData.live = true;
  onWall(b => { b.box(3180, 2110, 14, 0, 1215, 7, PAPER, { m: { amb: .95, glow: 1 } }); b.box(3180, 26, 18, 0, 2283, 9, ZINC, { line: 0 }); b.box(BW + 50, BW * 760 / 900 + 50, 40, 1240, 1560, 34, INK); b.sign(board, BW, BW * 760 / 900, 1240, 1560, 55, { m: { amb: .75, glow: 1 } });
    b.sign(paint(1800, 200, g => { const a = write(g, '02-01', 6, 160, 190, { w: 900, wide: 'extra-condensed' }); g.fillStyle = '#E3B505'; g.fillRect(a + 34, 22, 14, 150); const c = write(g, 'Flywheel', a + 80, 158, 176, { w: 850, wide: 'extra-condensed' }); write(g, '飛輪', a + c + 116, 154, 118, { w: 900, track: 10 }); }), 1900, 211, -560, 2150, 15, { m: { amb: .9 }, recv: true }); });

  /* ---------- spinning ---------- */
  const spot = ws.snd.spot(AT), snd = new EngineSound('twin', { gain: .6, pitch: .84, hard: .5, to: c => spot.node(c) }); let dirty = true, settle = 0, over = 0, saved = 0, rpm = 0, held = false, thr = 0, lim = 0, killed = false, phi = 0, broken = false, shards = [], back = 0, burstAt = 0, fell = 0, contour = true, ry = 1.2, rx = -.12, vy = 0, grabbed = false, shown = '', clock = 0, turnT = 0, press = 0;
  const bar = document.getElementById('bar-powertrain'), $ = s => bar?.querySelector(s);
  const label = () => { keys.forEach(([w, y], i) => { w.visible = HOLES[i] !== s.n; y.visible = !w.visible; w.parent.position.y = y.visible ? 27 : 35; }); view.children.forEach(c => { c.visible = !broken; }); if (broken) view.children[0].visible = true; if (!bar) return; const b = $('.go'); b.querySelector('b').textContent = broken ? 'Put it back together' : 'Hold to spin'; b.querySelector('[lang]').textContent = broken ? '砌返好佢' : '㩒住就轉'; $('.stop').disabled = rpm < 20; $('.fea').setAttribute('aria-pressed', String(contour));
    bar.querySelectorAll('.hole').forEach((b, i) => b.setAttribute('aria-checked', String(HOLES[i] === s.n))); for (const [k, v, txt] of [['pocket', s.pocket, `${(D.g.rp * 2000).toFixed(0)} mm`], ['tMM', s.tMM, `${s.tMM.toFixed(1)} mm`], ['skimMM', s.skimMM, `${s.skimMM.toFixed(1)} mm`]]) { const i = $(`[data-k="${k}"]`); i.value = v; i.nextElementSibling.textContent = txt; } const w = $('.ws-warn'); w.classList.toggle('is-on', D.bad); w.querySelector('span').textContent = D.bad ? `Too thin: bursts past ${(Math.round(D.limitAt / 100) * 100).toLocaleString('en')} rpm` : 'Holds to the limiter'; };
  const strain = () => w2Of(rpm) * D.peak / FLY.LIMIT;
  const F = {
    press() { if (broken) return F.restore(); if (held) return; held = true; killed = false; saved = 0; snd.build(); ws.wake(); label(); }, release() { held = false; }, stop() { held = false; killed = true; snd.stopNow(); ws.wake(); },
    set(o) { if (broken) F.restore(true); Object.assign(s, o); sums(); dirty = true; settle = .25; sl.forEach(q => q.put()); pipe.lamp.set(D.bad); label(); ws.wake(); }, settle() { settle = Math.min(settle, .01); ws.wake(); }, colours(on = !contour) { contour = on; label(); ws.wake(); },
    get s() { return s; }, get D() { return D; }, get over() { return over; }, pipe,
    get heard() { return rpm > 0 && spot.heard; }, get rpm() { return rpm; }, set rpm(v) { rpm = v; }, get broken() { return broken; }, get thr() { return thr; }, burst,
    restore(quick) { if (!broken) return; if (quick || reduced) return whole2(); back = 1; for (const p of shards) { p.b.off = true; p.p0 = p.o.position.clone(); p.q0 = p.o.quaternion.clone(); } ws.wake(); },
  };
  function whole2() { for (const p of shards) { ws.phys?.bodies.splice(ws.phys.bodies.indexOf(p.b), 1); ws.scene.remove(p.o); ws.unhot(p.hot); p.o.traverse(o => o.geometry?.dispose()); } shards = []; broken = false; back = 0; rpm = 0; over = 0; made.kr = made.kw = ''; shapeUp(); killed = false; label(); draw(); ws.shadows(); }
  function burst() { // the plate cracks through the pockets; rim and web leave along the tangent, the hub stays
    const g = D.g; broken = true; burstAt = rpm; held = false; killed = true; thr = 0; snd.stopNow(); burstSound(); ws.jolt?.(1);
    const n = g.n || 3, off = g.n ? 0 : .4, rH = FLY.HUB_R * CM, Ri = g.Ri * CM, Rc = FLY.R * CM, Pc = FLY.PITCH * CM, rp = g.rp * CM, at = (r, a) => [Math.cos(a) * r, Math.sin(a) * r]; spin.updateWorldMatrix(true, false);
    for (let i = 0; i < n; i++) {
      const a0 = off + i / n * Math.PI * 2, a1 = a0 + Math.PI * 2 / n, web = new THREE.Shape(), rim = new THREE.Shape(); web.moveTo(...at(rH, a0)); if (g.n) { web.lineTo(...at(Pc - rp, a0)); web.absarc(...at(Pc, a0), rp, a0 + Math.PI, a0, true); } web.lineTo(...at(Ri + .02, a0)); web.absarc(0, 0, Ri + .02, a0, a1, false); if (g.n) { web.lineTo(...at(Pc + rp, a1)); web.absarc(...at(Pc, a1), rp, a1, a1 - Math.PI, true); } web.lineTo(...at(rH, a1)); web.absarc(0, 0, rH, a1, a0, true);
      rim.moveTo(...at(Ri, a0)); rim.lineTo(...at(Rc, a0)); rim.absarc(0, 0, Rc, a0, a1, false); rim.lineTo(...at(Ri, a1)); rim.absarc(0, 0, Ri, a1, a0, true);
      const am = (a0 + a1) / 2, c = at((Ri + rH) / 2 + 1.2, am), o = new THREE.Group(), inner = thing(b => { b.geo(ext(web, g.t * CM), [0, 0, 0], 0, O); b.geo(ext(rim, FLY.H_RIM * CM), [0, 0, 0], 0, O); }); uvFlat(inner); inner.scale.setScalar(K); inner.position.set(-c[0] * K, -c[1] * K, 0); o.add(inner); ws.scene.add(o);
      o.position.set(c[0], c[1], 0).applyMatrix4(spin.matrixWorld); spin.getWorldQuaternion(o.quaternion); const pts = []; for (const u of [.06, .3, .5, .7, .94]) { const p = at((Ri + Rc) / 2, lerp(a0, a1, u)); for (const z of [-1, 1]) pts.push([(p[0] - c[0]) * K, (p[1] - c[1]) * K, z * 52, 30]); } for (const u of [.2, .8]) { const p = at(rH + 1, lerp(a0, a1, u)); pts.push([(p[0] - c[0]) * K, (p[1] - c[1]) * K, 0, 22]); }
      const R = Rc * K, b = ws.phys?.add({ obj: o, mass: 900, com: [0, 0, 0], pts, inertia: [R * R / 14, R * R / 14, R * R / 8], e: .3, mu: .5, mat: 'metal' }), sp = 1500 + 4200 * burstAt / MAX, t = new THREE.Vector3(-Math.sin(am), Math.cos(am), 0).addScaledVector(new THREE.Vector3(Math.cos(am), Math.sin(am), 0), .35).transformDirection(spin.matrixWorld);
      if (b) { b.v.copy(t).multiplyScalar(sp * (.85 + Math.random() * .3)); b.v.z *= .5; b.w.set((Math.random() - .5) * 9, (Math.random() - .5) * 9, (Math.random() - .5) * 16); ws.phys.wake(b); }
      const pick = new THREE.Mesh(new THREE.SphereGeometry(R * .42, 8, 6)); pick.visible = false; o.add(pick); shards.push({ o, b, c, hot: ws.hot(pick, { hint: 'A piece of flywheel', body: b }) });
    }
    rpm *= .35; label(); draw();
  }
  const words = () => broken ? ['BURST!', '爆咗！'] : over > 0 && rpm > 0 && strain() >= 1 ? ['LET GO! It is tearing', '快啲放手！'] : saved ? ['You stopped just in time', '好彩停得切'] : D.bad ? [`Too thin? Tears past ${(Math.round(D.limitAt / 100) * 100).toLocaleString('en')} rpm`, '太薄？'] : ['Safe all the way to the limiter', '轉到盡都冇事'];
  function draw() {
    const pk = w2Of(rpm) * D.peak / 1e6, [en, zh] = words(), red = broken || D.bad; board.userData.redraw((g, w, h) => {
      g.fillStyle = '#F2F2EE'; g.fillRect(0, 0, w, h); write(g, 'FLYWHEEL', 40, 92, 76, { w: 900, wide: 'extra-condensed' }); write(g, s.n ? `${s.n} × Ø${(D.g.rp * 2000).toFixed(0)}, ${s.tMM.toFixed(1)} mm thick` : `solid, ${s.tMM.toFixed(1)} mm thick`, 860, 88, 46, { w: 700, align: 'right', max: 460 }); g.fillStyle = '#111'; g.fillRect(40, 116, 820, 6);
      const row = (y, a, zh, v, u) => { write(g, a, 40, y, 40, { w: 700 }); write(g, zh, 40, y + 38, 28, { w: 700, color: '#47473F' }); write(g, v, 690, y + 24, 84, { w: 600, font: MONO, align: 'right' }); write(g, u, 706, y + 24, 34, { w: 700, max: 160 }); g.fillStyle = '#111'; g.fillRect(40, y + 58, 820, 2); };
      row(182, 'Speed', '轉速', String(Math.round(rpm / 10) * 10), 'rpm'); row(300, 'Mass', '質量', D.mass.m.toFixed(2), 'kg'); row(418, 'Inertia', '轉動慣量', String(Math.round(D.mass.I / STOCK.I * 100)), '% of solid'); row(536, 'Peak stress', '最大應力', String(Math.round(broken ? 0 : pk)), `of ${MPA} MPa`);
      g.fillStyle = red ? '#E11919' : '#111'; g.fillRect(40, 612, 820, 84); if (over > 0 && !broken) { g.fillStyle = '#111'; g.fillRect(40, 612, 820 * (1 - clamp(over, 0, 1)), 84); } write(g, en, 58, 668, 40, { w: 850, color: '#F2F2EE', max: 540 }); write(g, zh, 842, 668, 38, { w: 900, color: '#F2F2EE', align: 'right', max: 240 }); write(g, 'Illustrative model, not the team’s FEA', 40, 738, 30, { w: 600, color: '#47473F' });
    });
  }
  function step(dt, near) {
    if (dirty) { dirty = false; if (!broken) { shapeUp(); colours2(3); } draw(); } else if (fine) colours2(...fine); else if (settle > 0 && (settle -= dt) <= 0) { settle = 0; colours2(1); }
    if (!near) { if (rpm) { held = false; rpm = 0; snd.stopNow(); snd.update(0, 0, 'off'); pipe.set(0); } if (!broken) return pipe.step(dt); }
    if (!broken && rpm > 0) { const e = strain(); if (e >= 1) { over += dt * (.38 + 1.9 * (e - 1)); if (over >= 1) burst(); } else if (over > 0 && !held) saved = 1; } if (rpm === 0 && !broken) over = 0; // past the limit it tears: there is a moment to let go
    if (held) { thr = Math.min(1, thr + dt * 1.35); { const x = rpm / MAX; /* a lighter one spins up faster */ rpm += dt * thr * (6500 * (1 - x) ** 2 + 620) * STOCK.I / D.mass.I; } if (rpm > LIM && (lim += dt) > .08) { lim = 0; rpm -= 450 + Math.random() * 250; snd.cut(); } } else if (rpm > 0) { thr = Math.max(0, thr - dt * 3); rpm *= Math.exp(-dt * (killed ? 6 : .9)); if (rpm < 20) rpm = 0; }
    snd.update(rpm, thr, rpm > 20 && !killed ? 'running' : 'off'); fea.uPk.value = contour && !broken ? w2Of(rpm) * D.peak / FLY.LIMIT : broken ? w2Of(burstAt) * D.peak / FLY.LIMIT * .6 : 0; pipe.set(broken ? 0 : w2Of(rpm) * D.peak / 1e6); const pl = pipe.step(dt); if (contour && !broken) fea.uPk.value = Math.max(fea.uPk.value, .001);
    if (rpm > 0) phi += (.3 + 5.2 * rpm / MAX) * Math.PI * 2 * dt * (reduced ? .25 : 1); else if (!reduced) phi += dt * .12; spin.rotation.z = phi;
    if (!grabbed) { ry += vy * dt * 60; vy *= Math.pow(.94, dt * 60); } turnT += dt; const st = broken ? 0 : strain(), shake = reduced ? 0 : clamp((st - .8) / .2, 0, 1) * 9; pivot.position.set(AT.x + (Math.random() - .5) * shake, AT.y + (reduced ? 0 : Math.sin(turnT * 1.05 + 1) * 14) + (Math.random() - .5) * shake, AT.z); pivot.rotation.set(rx, ry, 0);
    press += ((held ? 1 : 0) - press) * (1 - Math.exp(-dt * 25)); cap.position.y = -18 * press; kill.position.y += ((rpm > 20 ? 0 : -12) - kill.position.y) * (1 - Math.exp(-dt * 18));
    if (back > 0) { back = Math.max(0, back - dt / .8); const e = 1 - back * back * back; spin.updateWorldMatrix(true, false); const q = spin.getWorldQuaternion(new THREE.Quaternion()), v = new THREE.Vector3(); for (const p of shards) { p.o.position.lerpVectors(p.p0, v.set(p.c[0], p.c[1], 0).applyMatrix4(spin.matrixWorld), e); p.o.quaternion.slerpQuaternions(p.q0, q, e); } if (!back) whole2(); }
    clock += dt; const s = Math.round(rpm / 10) + '|' + broken + saved; if (clock > .09 && s !== shown) { clock = 0; shown = s; draw(); if (bar) { $('.tach-digits').textContent = String(Math.round(rpm / 10) * 10).padStart(5, '0'); $('.stop').disabled = rpm < 20; } } if (bar) $('.go').style.setProperty('--hold', String(clamp(rpm / LIM, 0, 1)));
    return !reduced || rpm > 0 || held || grabbed || back > 0 || s !== shown || press > .01 || Math.abs(vy) > 1e-4 || pl || settle > 0 || Math.abs(kill.position.y + 12) > .05; // with less motion it only draws while something is happening
  }
  const box = (w, h, d, p, parent) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); m.visible = false; m.position.set(...p); parent.add(m); return m; };
  ws.hot(box(16.4, 16.4, 3, [0, 0, 0], pivot), { hint: 'Drag to turn the flywheel', far: true, grab() { grabbed = true; vy = 0; }, move(dx, dy) { ry += dx * .008; rx = clamp(rx + dy * .006, -1.2, 1.2); vy = dx * .008; }, drop() { grabbed = false; } });
  ws.station({ id: 'flywheel', at: [AT.x, 1500, AT.z], half: [560, 640, 560], name: 'The flywheel: go closer, or drag to turn it', p: W(FX + 60, 2900, 1560).toArray(), t: W(FX, FD, 1390).toArray() });
  ws.station({ id: 'numbers', at: W(1240, 40, 1560).toArray(), half: [120, 360, 410], name: 'Read the numbers', p: W(1240, 1150, 1570).toArray(), t: W(1240, 0, 1560).toArray() });
  P.control([-460, -210], [-396, 40, 124, 56, 124], { hint: () => broken ? 'Put it back together' : 'Hold to spin the flywheel', hold: true, down: () => F.press(), up: F.release });
  P.control([-202, -62], [-132, 24, 104, 46, 104], { hint: 'Brake it', click: () => { ws.snd.click(); F.stop(); } });
  HOLES.forEach((n, i) => P.control([HX(i) - 36, HX(i) + 36, HY - 32, HY + 32], [HX(i), HY, 62, 26, 52], { hint: n ? `${n} holes` : 'No holes', click: () => { ws.snd.click(); F.set({ n }); } }));
  if (bar) { ws.holdButton($('.go'), () => F.press(), F.release); $('.stop').onclick = F.stop; $('.fea').onclick = () => F.colours(); bar.querySelectorAll('.hole').forEach((b, i) => { b.onclick = () => F.set({ n: HOLES[i] }); }); bar.querySelectorAll('[data-k]').forEach(i => { i.oninput = () => F.set({ [i.dataset.k]: +i.value }); }); $('.shape').onclick = e => { const on = bar.classList.toggle('more'); e.currentTarget.setAttribute('aria-expanded', String(on)); }; }
  for (const r of [0, Math.PI / 4]) ws.solid([AT.x, 150, AT.z], [352, 150, 352], { r: [0, r, 0] }); ws.phys.solid(AT, new THREE.Vector3(420, 420, 100), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 1.2, 0))); F.set({});
  return Object.assign(F, { step, pivot, at: AT });
}
