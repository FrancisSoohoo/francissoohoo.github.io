// Section 02, left: the flywheel, floating. The stress colours come from the same model as the page's figure
// (js/flywheel.js). Three versions to spin; take too much metal out and it bursts, and the pieces are real loose things.
import * as THREE from 'three';
import { Build, thing, print, paint, write, ext, raw, LINE, FINE, SOFT, DASH, PAPER, INK, GREY, RULE, PALE, ZINC, MONO } from './look.js';
import { geometry, massProps, vmAt, peak, w2Of, FLY, STOCK } from '../js/flywheel.js';
import { clamp, lerp, reduced } from '../js/util.js';
import { EngineSound, burstSound } from '../js/sound.js';
import { panel, button } from './panel.js';

export const AT = new THREE.Vector3(-4080, 1560, -10900);
const K = 74, CM = 100, MAX = 13000, LIM = 12500; // K: room millimetres per real centimetre
const KINDS = [
  { id: 'stock', en: 'Solid', zh: '原廠', s: { n: 0, pocket: 0, tMM: 8, skimMM: 0 } },
  { id: 'light', en: 'Lightened', zh: '減重', s: { n: 6, pocket: 70, tMM: 6, skimMM: 1 } },
  { id: 'far', en: 'Too far', zh: '過度', s: { n: 6, pocket: 100, tMM: 3.2, skimMM: 0 } },
];
const circ = (r, x = 0, y = 0) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, Math.PI * 2, true); return p; };

export function buildFlywheel(ws) {
  const pivot = new THREE.Group(), spin = new THREE.Group(); pivot.position.copy(AT); pivot.rotation.set(-.12, .5, 0); pivot.scale.setScalar(K); pivot.add(spin); ws.scene.add(pivot);
  const fea = { uPk: { value: 0 }, uFea: { value: 1 } };
  const stressMat = tex => { const m = print(0xEFEFEA, { map: tex, own: true, amb: .42, glow: .85 }), base = m.onBeforeCompile; m.onBeforeCompile = s => { base(s); Object.assign(s.uniforms, fea); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    uniform float uPk, uFea; vec3 band(float v) { float t = clamp(floor(v * 12.0), 0.0, 11.0) / 11.0; vec3 a = vec3(0.118, 0.235, 0.784), b = vec3(0.0, 0.667, 1.0), c = vec3(0.157, 0.784, 0.314), d = vec3(1.0, 0.843, 0.0), e = vec3(0.882, 0.098, 0.098);
      return t < 0.25 ? mix(a, b, t * 4.0) : t < 0.5 ? mix(b, c, t * 4.0 - 1.0) : t < 0.75 ? mix(c, d, t * 4.0 - 2.0) : mix(d, e, t * 4.0 - 3.0); }`).replace('#include <map_fragment>', 'diffuseColor.rgb = mix(diffuseColor.rgb, band(texture2D(map, vMapUv).r * uPk), uFea * smoothstep(0.004, 0.03, uPk));'); }; m.customProgramCacheKey = () => 'print-fea'; return m; };
  const uvFlat = g => g.traverse(o => { if (!o.isMesh) return; const p = o.geometry.attributes.position, u = o.geometry.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 16.4 + .5, p.getY(i) / 16.4 + .5); });

  for (const k of KINDS) {
    const g = k.g = geometry(k.s); k.peak = peak(g, 1); k.mass = massProps(g); k.burst = 30 / Math.PI * Math.sqrt(FLY.LIMIT / (FLY.RHO * k.peak));
    const N = 384, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), im = x.createImageData(N, N); // stress at every point, as a share of the peak
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const px = ((i + .5) / N - .5) * .164, py = (.5 - (j + .5) / N) * .164, r = Math.hypot(px, py), q = clamp(r, FLY.A * 1.01, FLY.R * .999) / (r || 1); let v = vmAt(px * q, py * q, g, 1); const o = (j * N + i) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = clamp(v / k.peak, 0, 1) * 255; im.data[o + 3] = 255; }
    x.putImageData(im, 0, 0); k.mat = stressMat(new THREE.CanvasTexture(c)); k.view = whole(g, k.mat); k.view.visible = false; spin.add(k.view);
  }
  function whole(g, mat) {
    const Rc = FLY.R * CM, Ri = g.Ri * CM, H = FLY.H_RIM * CM, T = 72, rim = new THREE.Shape(); for (let i = 0; i < T; i++) [[Rc, 0], [Rc, .5], [Rc - .3, .5], [Rc - .3, 1]].forEach(([r, u], j) => { const a = (i + u) / T * Math.PI * 2; i || j ? rim.lineTo(Math.cos(a) * r, Math.sin(a) * r) : rim.moveTo(Math.cos(a) * r, Math.sin(a) * r); }); rim.closePath(); rim.holes.push(circ(Ri));
    const web = new THREE.Shape(); web.absarc(0, 0, Ri + .02, 0, Math.PI * 2, false); web.holes.push(circ(FLY.HUB_R * CM - .02)); for (let k = 0; k < g.n; k++) { const a = k / g.n * Math.PI * 2; web.holes.push(circ(g.rp * CM, Math.cos(a) * FLY.PITCH * CM, Math.sin(a) * FLY.PITCH * CM)); }
    const all = new THREE.Group(), o = { mat, thr: 30 }; all.add(thing(b => { b.geo(ext(rim, H, { curveSegments: 48 }), [0, 0, 0], 0, o); b.geo(ext(web, g.t * CM, { curveSegments: 40 }), [0, 0, 0], 0, o); }));
    const hub = new THREE.Shape(); hub.absarc(0, 0, FLY.HUB_R * CM, 0, Math.PI * 2, false); hub.holes.push(circ(FLY.A * CM)); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + .26; hub.holes.push(circ(.22, Math.cos(a) * 2.05, Math.sin(a) * 2.05)); }
    all.add(thing(b => b.geo(ext(hub, FLY.HUB_T * CM, { curveSegments: 32 }), [0, 0, 0], 0, o))); uvFlat(all); return all;
  }

  /* ---------- plinth, console, board ---------- */
  const S = ws.still;
  S.at([AT.x, 0, AT.z], [0, 0, 0], b => { b.cyl(520, 580, 90, 0, 45, 0, GREY, { n: 40 }); b.cyl(440, 440, 190, 0, 185, 0, PAPER, { n: 40 }); b.cyl(446, 446, 34, 0, 150, 0, ZINC, { n: 40, line: FINE, m: { amb: .5, glow: 1 } }); b.cyl(380, 440, 40, 0, 300, 0, PAPER, { n: 40 }); b.geo(new THREE.TorusGeometry(290, 24, 10, 44), [0, 326, 0], ZINC, { r: [Math.PI / 2, 0, 0], line: 0, m: { amb: .4, glow: 1 } }); for (const r of [314, 266]) b.ring(r, 0, 326, 0, FINE, 48, 'y'); b.cyl(110, 140, 60, 0, 340, 0, INK, { n: 28 }); for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; b.at([Math.cos(a) * 290, 326, Math.sin(a) * 290], [0, -a, 0], c => c.box(52, 54, 13, 0, 0, 0, INK, { line: 0 })); } for (const [r, y] of [[270, 460], [220, 590], [160, 710]]) b.ring(r, 0, y, 0, DASH, 44, 'y'); });
  const KA = i => (-.5 + (i - 1) * .27) * Math.PI, KX = 236, KZ = 66, P = panel(ws, { x: -3420, z: -9800, ry: .42, id: 'flywheel desk', name: 'The controls: go closer', print(q) {
    q.line(-84); q.line(84); const c = { color: '#47473F' }, { g } = q; q.t('SPIN IT', -338, -118, 34, { w: 900 }); q.t('旋轉', -206, -119, 27, { w: 900 }); q.t('Hold it: spin up', -212, -14, 24, { w: 800, max: 122 }); q.t('按住加速', -212, 14, 18, c); q.t('Let go: it slows', -212, 66, 24, { w: 800, max: 122 }); q.t('放手減速', -212, 94, 18, c);
    q.t('STOP', 0, -118, 34, { w: 900, align: 'center' }); q.t('停', 0, -84, 24, { w: 900, align: 'center' }); q.t('Brakes it', 0, 128, 20, { align: 'center' });
    q.t('METAL TAKEN OUT', 104, -118, 34, { w: 900, max: 170 }); q.t('減重', 292, -119, 27, { w: 900 }); q.t('Click a setting. Too far, and it bursts.', 222, 146, 18, { align: 'center', max: 240 }); g.lineWidth = 5; KINDS.forEach((k, i) => { const a = KA(i); g.beginPath(); g.moveTo(q.px(KX + Math.cos(a) * 62), q.py(KZ + Math.sin(a) * 62)); g.lineTo(q.px(KX + Math.cos(a) * 82), q.py(KZ + Math.sin(a) * 82)); g.stroke(); q.t(k.en, KX + Math.cos(a) * 92 + [6, 0, -6][i], KZ + Math.sin(a) * 92 + 4, 22, { w: 800, align: ['right', 'center', 'left'][i], max: 78 }); });
  } }), cap = button(P, -276, 40, ZINC, 48), kill = button(P, 0, 24, INK, 40), knob = P.put(new THREE.Group(), KX, KZ);
  thing(b => { b.cyl(44, 50, 40, 0, 20, 0, INK, { n: 28 }); b.box(11, 6, 48, 0, 43, -20, PAPER, { line: 0 }); }, knob);
  const board = paint(900, 760, () => { }), BW = 940; board.userData.live = true;
  S.box(BW + 50, BW * 760 / 900 + 50, 40, -2330, 1780, -12378, INK); S.sign(board, BW, BW * 760 / 900, -2330, 1780, -12357, { m: { amb: .75, glow: 1 } });

  /* ---------- spinning ---------- */
  const spot = ws.snd.spot(AT), snd = new EngineSound('twin', { gain: .5, pitch: .84, to: c => spot.node(c) }); let kind = 1, rpm = 0, held = false, thr = 0, lim = 0, killed = false, phi = 0, broken = false, shards = [], back = 0, burstAt = 0, fell = 0, contour = true, ry = .5, rx = -.12, vy = 0, grabbed = false, shown = '', clock = 0, turnT = 0, kb = 0, press = 0;
  const bar = document.getElementById('bar-powertrain'), $ = s => bar?.querySelector(s);
  const label = () => { KINDS.forEach((k, i) => { k.view.visible = i === kind && !broken; bar?.querySelectorAll('.kind')[i]?.setAttribute('aria-checked', String(i === kind)); }); if (broken) KINDS[kind].view.visible = true, KINDS[kind].view.children[0].visible = false; else KINDS.forEach(k => { k.view.children[0].visible = true; }); if (!bar) return; const b = $('.go'); b.querySelector('b').textContent = broken ? 'Put it back together' : 'Hold to spin'; b.querySelector('[lang]').textContent = broken ? '復原' : '按住旋轉'; $('.stop').disabled = rpm < 20; $('.fea').setAttribute('aria-pressed', String(contour)); };
  const strain = () => w2Of(rpm) * KINDS[kind].peak / FLY.LIMIT;
  const F = {
    press() { if (broken) return F.restore(); if (held) return; held = true; killed = false; snd.build(); ws.wake(); label(); }, release() { held = false; }, stop() { held = false; killed = true; snd.stopNow(); ws.wake(); },
    kind(i) { if (broken) F.restore(true); kind = (i + 3) % 3; ws.wake(); label(); draw(); }, colours(on = !contour) { contour = on; label(); ws.wake(); },
    get heard() { return rpm > 0 && spot.heard; }, get rpm() { return rpm; }, set rpm(v) { rpm = v; }, get broken() { return broken; }, get thr() { return thr; }, KINDS, get kindAt() { return kind; }, burst,
    restore(quick) { if (!broken) return; if (quick || reduced) return whole2(); back = 1; for (const p of shards) { p.b.off = true; p.p0 = p.o.position.clone(); p.q0 = p.o.quaternion.clone(); } ws.wake(); },
  };
  function whole2() { for (const p of shards) { ws.phys?.bodies.splice(ws.phys.bodies.indexOf(p.b), 1); ws.scene.remove(p.o); ws.unhot(p.hot); p.o.traverse(o => o.geometry?.dispose()); } shards = []; broken = false; back = 0; rpm = 0; killed = false; label(); draw(); ws.shadows(); }
  function burst() { // the plate cracks through the pockets; rim and web leave along the tangent, the hub stays
    const k = KINDS[kind], g = k.g; broken = true; burstAt = rpm; held = false; killed = true; thr = 0; snd.stopNow(); burstSound(); ws.fx?.burst(AT, 1.6); ws.jolt?.(1);
    const n = g.n || 3, off = g.n ? 0 : .4, rH = FLY.HUB_R * CM, Ri = g.Ri * CM, Rc = FLY.R * CM, Pc = FLY.PITCH * CM, rp = g.rp * CM, at = (r, a) => [Math.cos(a) * r, Math.sin(a) * r]; spin.updateWorldMatrix(true, false);
    for (let i = 0; i < n; i++) {
      const a0 = off + i / n * Math.PI * 2, a1 = a0 + Math.PI * 2 / n, web = new THREE.Shape(), rim = new THREE.Shape(); web.moveTo(...at(rH, a0)); if (g.n) { web.lineTo(...at(Pc - rp, a0)); web.absarc(...at(Pc, a0), rp, a0 + Math.PI, a0, true); } web.lineTo(...at(Ri + .02, a0)); web.absarc(0, 0, Ri + .02, a0, a1, false); if (g.n) { web.lineTo(...at(Pc + rp, a1)); web.absarc(...at(Pc, a1), rp, a1, a1 - Math.PI, true); } web.lineTo(...at(rH, a1)); web.absarc(0, 0, rH, a1, a0, true);
      rim.moveTo(...at(Ri, a0)); rim.lineTo(...at(Rc, a0)); rim.absarc(0, 0, Rc, a0, a1, false); rim.lineTo(...at(Ri, a1)); rim.absarc(0, 0, Ri, a1, a0, true);
      const am = (a0 + a1) / 2, c = at((Ri + rH) / 2 + 1.2, am), o = new THREE.Group(), inner = thing(b => { b.geo(ext(web, g.t * CM), [0, 0, 0], 0, { mat: k.mat, thr: 30 }); b.geo(ext(rim, FLY.H_RIM * CM), [0, 0, 0], 0, { mat: k.mat, thr: 30 }); }); uvFlat(inner); inner.scale.setScalar(K); inner.position.set(-c[0] * K, -c[1] * K, 0); o.add(inner); ws.scene.add(o);
      o.position.set(c[0], c[1], 0).applyMatrix4(spin.matrixWorld); spin.getWorldQuaternion(o.quaternion); const pts = []; for (const u of [.06, .3, .5, .7, .94]) { const p = at((Ri + Rc) / 2, lerp(a0, a1, u)); for (const z of [-1, 1]) pts.push([(p[0] - c[0]) * K, (p[1] - c[1]) * K, z * 52, 30]); } for (const u of [.2, .8]) { const p = at(rH + 1, lerp(a0, a1, u)); pts.push([(p[0] - c[0]) * K, (p[1] - c[1]) * K, 0, 22]); }
      const R = Rc * K, b = ws.phys?.add({ obj: o, mass: 900, com: [0, 0, 0], pts, inertia: [R * R / 14, R * R / 14, R * R / 8], e: .3, mu: .5, mat: 'metal' }), sp = 1500 + 4200 * burstAt / MAX, t = new THREE.Vector3(-Math.sin(am), Math.cos(am), 0).addScaledVector(new THREE.Vector3(Math.cos(am), Math.sin(am), 0), .35).transformDirection(spin.matrixWorld);
      if (b) { b.v.copy(t).multiplyScalar(sp * (.85 + Math.random() * .3)); b.v.z *= .5; b.w.set((Math.random() - .5) * 9, (Math.random() - .5) * 9, (Math.random() - .5) * 16); ws.phys.wake(b); }
      const pick = new THREE.Mesh(new THREE.SphereGeometry(R * .42, 8, 6)); pick.visible = false; o.add(pick); shards.push({ o, b, c, hot: ws.hot(pick, { hint: 'A piece of flywheel', body: b }) });
    }
    rpm *= .35; label(); draw();
  }
  function draw() {
    const k = KINDS[kind], pk = w2Of(rpm) * k.peak / 1e6; board.userData.redraw((g, w, h) => {
      g.fillStyle = '#F2F2EE'; g.fillRect(0, 0, w, h); write(g, 'FLYWHEEL', 40, 92, 76, { w: 900, wide: 'extra-condensed' }); write(g, broken ? 'burst' : k.en, 860, 88, 52, { w: 700, align: 'right' }); g.fillRect(40, 116, 820, 6);
      const row = (y, a, zh, v, u) => { write(g, a, 40, y, 40, { w: 700 }); write(g, zh, 40, y + 38, 28, { w: 700, color: '#47473F' }); write(g, v, 720, y + 24, 84, { w: 600, font: MONO, align: 'right' }); write(g, u, 740, y + 24, 38, { w: 700 }); g.fillRect(40, y + 58, 820, 2); };
      row(182, 'Speed', '轉速', String(Math.round(rpm / 10) * 10), 'rpm'); row(300, 'Mass', '質量', k.mass.m.toFixed(2), 'kg'); row(418, 'Inertia', '轉動慣量', String(Math.round(k.mass.I / STOCK.I * 100)), '% of solid'); row(536, 'Peak stress', '最大應力', String(Math.round(broken ? 0 : pk)), 'MPa');
      const y = 632, W = 820, v = broken ? 1 : clamp(pk * 1e6 / FLY.LIMIT, 0, 1), cols = ['#1E3CC8', '#0072E4', '#00AAFF', '#14B98A', '#28C850', '#93D028', '#FFD700', '#F88A0C', '#E11919']; cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(40 + i * W / 9, y, W / 9 + 1, 34); }); g.strokeStyle = '#111'; g.lineWidth = 5; g.strokeRect(40, y, W, 34); g.fillStyle = '#111'; g.beginPath(); const px = 40 + v * W; g.moveTo(px, y + 36); g.lineTo(px - 15, y + 62); g.lineTo(px + 15, y + 62); g.fill(); write(g, 'Illustrative model, not the team’s FEA', 40, 738, 30, { w: 600, color: '#47473F' });
    });
  }
  function step(dt, near) {
    if (!near) { if (rpm) { held = false; rpm = 0; snd.stopNow(); snd.update(0, 0, 'off'); } if (!broken) return false; }
    if (!broken && rpm > 0 && strain() >= 1) burst();
    if (held) { thr = Math.min(1, thr + dt * 1.35); rpm += (MAX - rpm) * (1 - Math.exp(-dt * (.03 + .95 * thr ** 1.6))); if (rpm > LIM && (lim += dt) > .08) { lim = 0; rpm -= 450 + Math.random() * 250; snd.cut(); } } else if (rpm > 0) { thr = Math.max(0, thr - dt * 3); rpm *= Math.exp(-dt * (killed ? 6 : .9)); if (rpm < 20) rpm = 0; }
    snd.update(rpm, thr, rpm > 20 && !killed ? 'running' : 'off'); fea.uPk.value = contour && !broken ? w2Of(rpm) * KINDS[kind].peak / FLY.SCALE : broken ? w2Of(burstAt) * KINDS[kind].peak / FLY.SCALE * .6 : 0; if (contour && !broken) fea.uPk.value = Math.max(fea.uPk.value, .001);
    if (rpm > 0) phi += (.3 + 5.2 * rpm / MAX) * Math.PI * 2 * dt * (reduced ? .25 : 1); else if (!reduced) phi += dt * .12; spin.rotation.z = phi;
    if (!grabbed) { ry += vy * dt * 60; vy *= Math.pow(.94, dt * 60); } turnT += dt; const st = broken ? 0 : strain(), shake = reduced ? 0 : clamp((st - .8) / .2, 0, 1) * 9; pivot.position.set(AT.x + (Math.random() - .5) * shake, AT.y + (reduced ? 0 : Math.sin(turnT * 1.05 + 1) * 14) + (Math.random() - .5) * shake, AT.z); pivot.rotation.set(rx, ry, 0);
    press += ((held ? 1 : 0) - press) * (1 - Math.exp(-dt * 25)); cap.position.y = -18 * press; kb += (-(kind - 1) * .27 * Math.PI - kb) * (1 - Math.exp(-dt * 14)); knob.rotation.y = kb; kill.position.y += ((rpm > 20 ? 0 : -12) - kill.position.y) * (1 - Math.exp(-dt * 18));
    if (back > 0) { back = Math.max(0, back - dt / .8); const e = 1 - back * back * back; spin.updateWorldMatrix(true, false); const q = spin.getWorldQuaternion(new THREE.Quaternion()), v = new THREE.Vector3(); for (const p of shards) { p.o.position.lerpVectors(p.p0, v.set(p.c[0], p.c[1], 0).applyMatrix4(spin.matrixWorld), e); p.o.quaternion.slerpQuaternions(p.q0, q, e); } if (!back) whole2(); }
    clock += dt; const s = Math.round(rpm / 10) + '|' + broken + kind; if (clock > .09 && s !== shown) { clock = 0; shown = s; draw(); if (bar) { $('.tach-digits').textContent = String(Math.round(rpm / 10) * 10).padStart(5, '0'); $('.stop').disabled = rpm < 20; } } if (bar) $('.go').style.setProperty('--hold', String(clamp(rpm / LIM, 0, 1)));
    return !reduced || rpm > 0 || held || grabbed || back > 0 || s !== shown || press > .01 || Math.abs(vy) > 1e-4 || Math.abs(kb + (kind - 1) * .27 * Math.PI) > .002 || Math.abs(kill.position.y + 12) > .05; // with less motion it only draws while something is happening
  }
  const box = (w, h, d, p, parent) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); m.visible = false; m.position.set(...p); parent.add(m); return m; };
  ws.hot(box(16.4, 16.4, 3, [0, 0, 0], pivot), { hint: 'Drag to turn the flywheel', far: true, grab() { grabbed = true; vy = 0; }, move(dx, dy) { ry += dx * .008; rx = clamp(rx + dy * .006, -1.2, 1.2); vy = dx * .008; }, drop() { grabbed = false; } });
  ws.station({ id: 'flywheel', at: [AT.x, 1500, AT.z], half: [720, 760, 620], name: 'The flywheel: go closer, or drag to turn it', p: [-3560, 1640, -9150], t: [-3990, 1580, -10900] });
  ws.station({ id: 'numbers', at: [-2330, 1780, -12340], half: [500, 440, 120], name: 'Read the numbers', p: [-2330, 1770, -11050], t: [-2330, 1770, -12400] });
  P.control([-348, -88], [-276, 40, 124, 56, 124], { hint: () => broken ? 'Put it back together' : 'Hold to spin the flywheel', hold: true, down: () => F.press(), up: F.release });
  P.control([-80, 80], [0, 24, 104, 46, 104], { hint: 'Brake it', click: () => { ws.snd.click(); F.stop(); } });
  P.control([88, 348], [KX, KZ, 100, 50, 100], { hint: 'Choose how much metal is taken out', click: hit => { const p = P.local(hit.point), d = Math.hypot(p.x - KX, p.z - KZ), a = Math.atan2(p.z - KZ, p.x - KX); ws.snd.click(); F.kind(d < 54 ? kind + 1 : [0, 1, 2].reduce((b, i) => { const u = i => Math.abs(Math.atan2(Math.sin(a - KA(i)), Math.cos(a - KA(i)))); return u(i) < u(b) ? i : b; }, 0)); } });
  if (bar) { ws.holdButton($('.go'), () => F.press(), F.release); $('.stop').onclick = F.stop; $('.fea').onclick = () => F.colours(); bar.querySelectorAll('.kind').forEach((b, i) => { b.onclick = () => F.kind(i); }); }
  for (const r of [0, Math.PI / 4]) ws.solid([AT.x, 190, AT.z], [440, 190, 440], { r: [0, r, 0] }); label(); draw();
  return Object.assign(F, { step, pivot, at: AT });
}
