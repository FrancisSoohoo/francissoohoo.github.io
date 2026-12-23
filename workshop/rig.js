// Section 02-02, under its own name on the wall: two identical one-cylinder engines on one bench, one with stock bolts, one with head studs.
// Rev it. Every hard rev takes the bolts past yield and they stay a little longer; after about ten there is no clamp left
// and the head comes off. The studs only ever stretch and spring back. The sums are in js/clamp.js.
import * as THREE from 'three';
import { thing, print, paint, write, ext, shape, raw, LINE, FINE, SOFT, PAPER, INK, GREY, RULE, PALE, ZINC, MONO } from './look.js';
import { clamp, lerp, reduced } from '../js/util.js';
import { EngineSound, burstSound } from '../js/sound.js';
import { joint, JOINT } from '../js/clamp.js';
import { panel, button } from './panel.js';
import { buildPipe, bandAt } from './pipe.js';

export const AT = new THREE.Vector3(-3560, 0, -11560), RY = .1; // on the same wall as its papers
const BH = 480, YC = BH + 200, THROW = 130, ROD = 310, TOP = BH + 700, HEAD = 254, UX = 430, MAX = 11600, FX = 185, FZ = 150, TIMES = 10;
const FEET = [[-FX, FZ], [FX, FZ], [-FX, -FZ], [FX, -FZ]], SIDES = [{ kind: 'bolt', x: -UX, en: 'STOCK BOLTS', zh: '原廠螺絲' }, { kind: 'stud', x: UX, en: 'HEAD STUDS', zh: '缸蓋螺柱' }];

export function buildRig(ws) {
  const G = new THREE.Group(); G.position.copy(AT); G.rotation.y = RY; ws.scene.add(G); G.updateMatrixWorld(true);
  const W = (x, z, y = 0) => new THREE.Vector3(x, y, z).applyMatrix4(G.matrixWorld), S = ws.still, own = c => print(0xffffff, { own: true, amb: .55, glow: 1, color: raw(c) });
  const sector = (r1, r0, h, gap) => { const s = new THREE.Shape(), a = -Math.PI / 2 + gap, b = Math.PI * 1.5 - gap; s.absarc(0, 0, r1, a, b, false); s.absarc(0, 0, r0, b, a, true); s.closePath(); const g = ext(s, h, { curveSegments: 40 }); g.rotateX(-Math.PI / 2); return g; };
  /* ---------- the bench, the two bottom ends and the barrels: nothing here moves ---------- */
  S.at([AT.x, 0, AT.z], [0, RY, 0], b => {
    b.box(2060, 60, 760, 0, BH - 30, 0, INK); b.box(1960, 330, 660, 0, 255, 0, PAPER, { m: { amb: .45 } }); for (const x of [-960, 960]) for (const z of [-310, 310]) b.box(90, BH - 60, 90, x, (BH - 60) / 2, z, GREY);
    for (const { x } of SIDES) {
      const c = shape([[-235, -200], [235, -200], [235, 200], [-235, 200]]), h = new THREE.Path(); h.absarc(0, 0, 165, 0, Math.PI * 2, true); c.holes.push(h); b.geo(ext(c, 400, { curveSegments: 40 }), [x, YC, 0], PAPER, { m: { amb: .4 } }); b.box(440, 380, 12, x, YC, -190, GREY, { line: 0 });
      for (const [fx, fz] of FEET) b.cyl(40, 46, 16, x + fx, BH + 408, fz, RULE, { n: 20, line: FINE });
      b.geo(sector(196, 176, 300, .82), [x, BH + 550, 0], PALE, { thr: 30 }); for (let i = 0; i < 6; i++) b.geo(sector(222, 196, 13, .82), [x, BH + 428 + i * 49, 0], PAPER, { thr: 30, line: FINE });
      b.cyl(70, 70, 40, x, YC, -232, INK, { r: [Math.PI / 2, 0, 0], n: 26 });
    }
    for (const y of [-66, 66]) b.box(UX * 2, 10, 30, 0, YC + y, -232, ZINC, { m: { amb: .5, glow: 1 }, line: FINE }); // one belt: both turn together
  });
  /* ---------- what moves ---------- */
  const gold = { m: { amb: .5, glow: 1 } }, hexN = (r, h) => new THREE.CylinderGeometry(r, r, h, 6);
  const U = SIDES.map(s => {
    const u = { ...s, j: joint(s.kind), mat: own(0x1E3CC8), wear: 0, gone: false, bits: [], r: null, head: new THREE.Group(), crank: new THREE.Group(), piston: null, rod: null, shanks: [], nuts: [] };
    u.crank.position.set(s.x, YC, 40); thing(b => { b.cyl(150, 150, 60, 0, 0, 0, PALE, { r: [Math.PI / 2, 0, 0], n: 44 }); b.box(120, 150, 64, 0, -75, 0, GREY, { line: FINE }); b.cyl(34, 34, 100, 0, THROW, 0, INK, { r: [Math.PI / 2, 0, 0], n: 20 }); b.cyl(46, 46, 90, 0, 0, 0, ZINC, { r: [Math.PI / 2, 0, 0], n: 24, ...gold }); }, u.crank); G.add(u.crank);
    u.rod = thing(b => { b.box(46, ROD - 60, 26, 0, ROD / 2, 0, PAPER); b.cyl(54, 54, 34, 0, 0, 0, PAPER, { r: [Math.PI / 2, 0, 0], n: 26 }); b.cyl(38, 38, 34, 0, ROD, 0, PAPER, { r: [Math.PI / 2, 0, 0], n: 22 }); }, G);
    u.piston = thing(b => { b.cyl(170, 170, 124, 0, -2, 0, PAPER, { n: 44 }); for (const y of [36, 20, 4]) b.cyl(172.5, 172.5, 7, 0, y, 0, INK, { n: 44, line: 0 }); }, G);
    u.fire = new THREE.Mesh(new THREE.CylinderGeometry(168, 168, 1, 36), new THREE.MeshBasicMaterial({ color: raw(ZINC), transparent: true, opacity: .9 })); u.fire.raycast = () => { }; u.fire.visible = false; G.add(u.fire);
    // the head hangs together as one piece, so it can leave as one piece
    thing(b => { b.box(470, 90, 400, 0, 45, 0, PAPER); b.box(420, HEAD - 90, 350, 0, 90 + (HEAD - 90) / 2, 0, PAPER, { m: { amb: .42 } }); for (let i = 0; i < 4; i++) b.box(440, 9, 370, 0, 112 + i * 34, 0, PALE, { line: FINE }); for (const [x, z] of FEET) b.cyl(46, 46, HEAD, x, HEAD / 2, z, PAPER, { n: 24 }); b.cyl(26, 34, 70, 0, HEAD + 34, 0, INK, { n: 18 }); b.cyl(12, 12, 60, 0, HEAD + 96, 0, PAPER, { n: 12, line: FINE }); b.cyl(58, 58, 60, 0, 150, 190, GREY, { r: [Math.PI / 2, 0, 0], n: 24 }); const t = paint(300, 80, g => write(g, s.kind === 'bolt' ? 'STOCK' : 'STUDS', 150, 62, 66, { w: 900, wide: 'extra-condensed', align: 'center' }), { bg: 'none' }); b.sign(t, 190, 51, 0, 44, 201.5, { mat: print(0xffffff, { map: t, transparent: true, amb: .8, glow: 1 }) }); }, u.head);
    u.head.position.set(s.x, TOP + 6, 0); G.add(u.head); thing(b => b.geo(sector(222, 172, 6, 0.01), [s.x, TOP + 3, 0], INK, { line: 0 }), G);
    for (const [x, z] of FEET) { const m = new THREE.Mesh(new THREE.CylinderGeometry(22, 22, 1, 18).translate(0, .5, 0), u.mat); m.position.set(s.x + x, BH + 400, z); m.scale.y = 312; m.raycast = () => { }; m.castShadow = true; G.add(m); u.shanks.push(m);
      const n = thing(b => { b.cyl(52, 52, 8, 0, 4, 0, PAPER, { n: 26, line: FINE }); if (s.kind === 'stud') { b.geo(hexN(44, 44), [0, 30, 0], ZINC, gold); b.cyl(22, 22, 40, 0, 70, 0, ZINC, { n: 16, ...gold, line: FINE }); for (let k = 0; k < 4; k++) b.ring(22.6, 0, 58 + k * 9, 0, FINE, 16, 'y'); } else { b.cyl(50, 50, 10, 0, 12, 0, GREY, { n: 26, line: FINE }); b.geo(hexN(42, 34), [0, 34, 0], GREY); } }, u.head); n.position.set(x, HEAD, z); u.nuts.push(n); }
    u.pipe = buildPipe(ws, { x: W(s.x * 2.36, -60).x, z: W(s.x * 2.36, -60).z, ry: RY, h: 1440, max: 1300, limit: u.j.f.breaks, step: 200, lim: s.kind === 'bolt' ? 'BREAKS' : 'LIMIT', name: [s.kind === 'bolt' ? 'BOLT STRESS' : 'STUD STRESS', '應力'], warn: s.kind === 'bolt' });
    u.board = paint(1000, 340, () => { }); u.board.userData.live = true; S.at([AT.x, 0, AT.z], [0, RY, 0], b => { b.box(850, 296, 16, s.x, 212, 336, INK); b.sign(u.board, 830, 282, s.x, 212, 345, { m: { amb: .85, glow: 1 } }); });
    return u;
  });
  const [B, T] = U, pq = W(0, -250), press = buildPipe(ws, { x: pq.x, z: pq.z, y: BH, foot: 110, ry: RY, h: 1010, max: 200, limit: 200, step: 50, lim: '', name: ['PRESSURE', '氣缸壓力'], unit: 'bar' });
  // ten lamps along the edge of the bench: one for each hard rev
  const dark = new THREE.MeshBasicMaterial({ color: raw(0x3a3a34) }), lit = new THREE.MeshBasicMaterial({ color: raw(ZINC) }), red = new THREE.MeshBasicMaterial({ color: raw(0xE11919) }), lamps = Array.from({ length: TIMES }, (_, i) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 10, 20).rotateX(Math.PI / 2), dark); m.position.set(-810 + i * 180, BH - 30, 384); m.raycast = () => { }; G.add(m); return m; });
  { const t = paint(2060, 60, g => { g.fillStyle = '#111'; g.fillRect(0, 0, 2060, 60); for (let i = 0; i < TIMES; i++) write(g, String(i + 1), 1030 - 810 + i * 180 + 36, 45, 42, { w: 800, font: MONO, color: '#F2F2EE' }); }); S.at([AT.x, 0, AT.z], [0, RY, 0], b => b.sign(t, 2060, 60, 0, BH - 30, 381, { m: { amb: 1, glow: 1 } })); }
  // little clouds where the gasket lets go
  const puffT = paint(128, 128, g => { g.fillStyle = '#F2F2EE'; g.strokeStyle = '#111'; g.lineWidth = 5; g.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; g.moveTo(64 + Math.cos(a) * 30 + 26, 64 + Math.sin(a) * 30); g.arc(64 + Math.cos(a) * 30, 64 + Math.sin(a) * 30, 26, 0, 7); } g.stroke(); g.fill(); g.beginPath(); g.arc(64, 64, 34, 0, 7); g.fill(); }, { bg: 'none' }), puffs = Array.from({ length: 8 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), new THREE.MeshBasicMaterial({ map: puffT, transparent: true, depthWrite: false })); m.visible = false; m.raycast = () => { }; m.userData.t = 1; G.add(m); return m; });
  const puff = () => { const m = puffs.find(q => q.userData.t >= 1); if (!m || reduced) return; const a = Math.random() * 6.283; m.userData.t = 0; m.userData.v = [Math.cos(a), Math.sin(a)]; m.position.set(B.x + Math.cos(a) * 230, TOP + 6, Math.sin(a) * 210); };

  /* ---------- the desk ---------- */
  const d = W(-840, 1010), P = panel(ws, { x: d.x, z: d.z, ry: RY + .16, w: 620, id: 'rev desk', name: 'The controls: go closer', p: W(-330, 2460, 1640).toArray(), t: W(-60, 0, 900).toArray(), print(q) {
    const c = { color: '#47473F' }; q.line(96); q.t('REV IT', -290, -118, 34, { w: 900 }); q.t('轟油', -176, -119, 27, { w: 900 }); q.t('Hold it, let go,', -146, -30, 24, { w: 800, max: 230 }); q.t('hold it again', -146, 0, 24, { w: 800, max: 230 }); q.t('㩒住，放手，再㩒', -146, 32, 20, c); q.t('Same engine, same pressure.', -146, 72, 19, { w: 700, max: 232 }); q.t('Only the fasteners differ.', -146, 96, 19, { w: 700, max: 232 }); q.t('ILLUSTRATIVE 示意', -146, 126, 20, { w: 900, max: 232 }); q.t('Pressure turned up on purpose', -146, 147, 16, { ...c, max: 232 });
    q.t('NEW BOLTS', 200, -118, 30, { w: 900, align: 'center', max: 180 }); q.t('換過啲螺絲', 200, -86, 22, { w: 900, align: 'center' }); q.t('Start again', 200, 128, 20, { align: 'center' });
  } }), cap = button(P, -222, 40, ZINC, 52), fresh = button(P, 200, 24, INK, 40);

  /* ---------- running it ---------- */
  const spot = ws.snd.spot(W(0, 0, 900)), snd = new EngineSound('twin', { gain: .62, pitch: .78, hard: .5, to: c => spot.node(c) }); let rpm = 0, thr = 0, held = false, on = false, idle = 0, theta = 0, warm = 0, lim = 0, count = 0, armed = true, top = 0, back = 0, clock = 0, shown = '', presd = 0, crank = 0, openT = 0, peak = 0, puffAt = 0;
  const bar = document.getElementById('bar-bolts'), $ = s => bar?.querySelector(s), v = new THREE.Vector3(), q0 = new THREE.Quaternion();
  const state = u => u.gone ? ['LET GO', '甩咗！'] : u.kind === 'stud' ? count >= TIMES || B.gone ? ['Still clamped', '仲係實淨'] : ['Stretches, springs back', '拉長咗會縮返'] : u.wear < .05 ? ['Tight', '好實'] : u.wear < 4 ? ['Past yield: staying longer', '拉長咗，縮唔返'] : u.wear < 8 ? ['Clamp is going', '開始鬆'] : ['Gasket is leaking!', '漏氣喇！'];
  const label = () => { if (!bar) return; const g = $('.go'); g.querySelector('b').textContent = on || rpm > 0 ? 'Hold to rev' : 'Hold to rev'; $('.count').textContent = `${Math.min(count, TIMES)} of ${TIMES}`; $('.fit').disabled = !count; $('.msg').textContent = B.gone ? 'Bolts gone. Studs hold.' : count ? state(B)[0] : 'Bolts left, studs right'; };
  const A = {
    press() { if (held || back) return; held = true; if (!on) { on = true; crank = .55; snd.build(); } idle = 0; ws.wake(); label(); }, release() { held = false; }, stop() { on = held = false; thr = 0; snd.stopNow(); ws.wake(); label(); },
    fresh() { if (back) return; A.stop(); if (B.gone) { back = 1; for (const p of B.bits) { p.b.off = true; p.p0 = p.o.position.clone(); p.q0 = p.o.quaternion.clone(); } } else whole(); ws.wake(); },
    get rpm() { return rpm; }, get thr() { return thr; }, get heard() { return (on || rpm > 0) && spot.heard; }, get count() { return count; }, get gone() { return B.gone; }, U, get peak() { return peak; }, at: AT,
  };
  function whole() { for (const p of B.bits) { ws.phys.bodies.splice(ws.phys.bodies.indexOf(p.b), 1); ws.unhot(p.hot); if (p.o !== B.head) { ws.scene.remove(p.o); } } B.bits = []; if (B.head.parent !== G) { G.add(B.head); } B.head.position.set(B.x, TOP + 6, 0); B.head.quaternion.identity(); B.nuts.forEach((n, i) => { n.visible = true; n.position.set(FEET[i][0], HEAD, FEET[i][1]); }); B.shanks.forEach(s => { s.scale.y = 312; s.rotation.set(0, 0, 0); }); B.gone = false; count = 0; warm = 0; openT = 0; for (const u of U) { u.j.reset(); u.wear = 0; u.r = null; } B.pipe.lamp.set(false); shown = ''; label(); ws.shadows(); ws.wake(); }
  function letGo() { // the bolts snap and the head goes up; everything that flies is a real loose thing
    B.gone = true; on = held = false; thr = 0; snd.stopNow(); burstSound(); ws.jolt?.(.9); ws.snd.clink?.('tool', .8); const add = (o, mass, pts, ine, vel, spin, hint, r) => { const b = ws.phys.add({ obj: o, mass, com: [0, 0, 0], pts, inertia: ine, e: .28, mu: .55, mat: 'metal' }); b.v.copy(vel); b.w.set(...spin); ws.phys.wake(b); const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6)); m.visible = false; o.add(m); B.bits.push({ o, b, hot: ws.hot(m, { hint, body: b }) }); };
    B.nuts.forEach((n, i) => { const o = thing(b => { b.geo(hexN(42, 34), [0, 60, 0], GREY); b.cyl(50, 50, 10, 0, 38, 0, GREY, { n: 24, line: FINE }); b.cyl(22, 22, 120, 0, -26, 0, PALE, { n: 14 }); }); o.position.copy(n.getWorldPosition(v)); ws.scene.add(o); n.visible = false; const a = Math.atan2(FEET[i][1], FEET[i][0]) - RY; add(o, 30, [[0, 60, 0, 40], [0, 10, 0, 22], [0, -40, 0, 22], [0, -78, 0, 20]], [2600, 900, 2600], new THREE.Vector3(Math.cos(a) * (700 + Math.random() * 600), 3600 + Math.random() * 900, Math.sin(a) * (700 + Math.random() * 600)), [Math.random() * 20 - 10, Math.random() * 10, Math.random() * 20 - 10], 'Half a bolt', 70); });
    const h = new THREE.Group(); B.head.getWorldPosition(h.position); B.head.getWorldQuaternion(h.quaternion); const c = v.set(0, HEAD / 2, 0).applyQuaternion(h.quaternion); h.position.add(c); ws.scene.add(h); h.attach(B.head); B.holder = h; const pts = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) pts.push([x * 205, y * (HEAD / 2 - 30), z * 172, 30]);
    const f = new THREE.Vector3(-.75, 0, .45).transformDirection(G.matrixWorld); add(h, 900, pts, [21000, 32000, 26000], f.multiplyScalar(900).setY(2900), [3.4, 1.2, 2.6], 'The head that let go', 210); B.shanks.forEach((s, i) => { s.scale.y = 150 + i * 18; }); for (let i = 0; i < 6; i++) puff(); label(); shown = '';
  }
  function board(u) { const r = u.r || u.j.at(0, 0), [en, zh] = state(u), max = 30, sp = u.gone ? 0 : r.spare, bad = u.gone || u.kind === 'bolt' && u.wear > 6; u.board.userData.redraw((g, w, h) => {
    g.fillStyle = '#F2F2EE'; g.fillRect(0, 0, w, h); write(g, u.en, 26, 72, 66, { w: 900, wide: 'extra-condensed' }); write(g, u.zh, w - 26, 66, 44, { w: 900, align: 'right' }); g.fillStyle = '#111'; g.fillRect(26, 92, w - 52, 5);
    write(g, 'Clamp to spare when it fires', 26, 140, 34, { w: 700 }); write(g, '炸氣嗰下仲剩幾多夾緊力', 26, 178, 26, { w: 700, color: '#47473F' }); write(g, `${sp.toFixed(1)} kN`, w - 26, 168, 70, { w: 700, font: MONO, align: 'right' }); g.strokeStyle = '#111'; g.lineWidth = 5; g.strokeRect(26, 196, w - 52, 36); g.fillStyle = sp < 5 ? '#E11919' : sp < 9 ? '#F88A0C' : '#28C850'; g.fillRect(29, 199, (w - 58) * clamp(sp / max, 0, 1), 30);
    g.fillStyle = bad ? '#E11919' : '#111'; g.fillRect(26, 250, w - 52, 64); write(g, en, 44, 296, 42, { w: 850, color: '#F2F2EE', max: 560 }); write(g, zh, w - 44, 295, 38, { w: 900, color: '#F2F2EE', align: 'right', max: 320 });
  }); }
  function pose(u) { // crank, rod, piston; and the head, which lifts a little further than it would, so you can see it
    if (u.gone && !back) return; const a = theta, px = -Math.sin(a) * THROW, py = Math.cos(a) * THROW, pin = py + Math.sqrt(ROD * ROD - px * px); u.crank.rotation.z = a; u.rod.position.set(u.x + px, YC + py, 62); u.rod.rotation.z = Math.atan2(px, pin - py); u.piston.position.set(u.x, YC + pin, 0);
    const c = ((theta / (Math.PI * 2)) % 2 + 2) % 2, hot = rpm > 300 && !u.gone ? c < .32 ? 1 - c / .32 : 0 : 0, y = YC + pin + 62; u.fire.visible = hot > .02 && TOP - y > 4; if (u.fire.visible) { u.fire.position.set(u.x, (y + TOP) / 2, 0); u.fire.scale.y = TOP - y; u.fire.material.opacity = .35 + .6 * hot * Math.min(1, .4 + thr); }
    const loose = u.kind === 'bolt' ? clamp((u.wear - 4) / 6, 0, 1) : 0, lift = loose * loose * 26 * hot * (.3 + thr * .7), str = u.r ? u.j.stretch * 60 : 0; if (!u.gone) { u.head.position.y = TOP + 6 + lift; u.nuts.forEach((n, i) => { n.position.y = HEAD + (rpm > 600 ? 0 : str * .5) + (loose ? Math.max(0, lift * .4) : 0); }); u.shanks.forEach(s => { s.scale.y = 312 + lift; }); } return hot;
  }
  A.step = (dt, near) => {
    if (!near) { if (on || rpm) { on = held = false; rpm = thr = 0; snd.stopNow(); snd.update(0, 0, 'off'); press.set(0); label(); } if (!B.gone && !back) return false; }
    if (crank > 0) { crank -= dt; rpm = 260 + Math.sin(crank * 30) * 60; if (!held && crank > 0) { on = false; crank = 0; label(); } }
    else if (on) { thr = held ? Math.min(1, thr + dt * 3.2) : Math.max(0, thr - dt * 5); const to = 1500 + thr * (MAX - 1500 + 500); rpm += clamp((to - rpm) * (1 - Math.exp(-dt * (held ? 2.6 : 2.4))), -9500 * dt, 9000 * dt); if (rpm > MAX - 300 && held && (lim += dt) > .07) { lim = 0; rpm -= 650 + Math.random() * 300; snd.cut(); } idle = held ? 0 : idle + dt; if (idle > 12) A.stop(); }
    else { thr = Math.max(0, thr - dt * 4); rpm *= Math.exp(-dt * 3); if (rpm < 20) rpm = 0; }
    snd.update(rpm, thr, crank > 0 ? 'cranking' : on ? 'running' : 'off'); theta += (rpm < 260 ? rpm / 260 * .8 : .8 + 6.4 * clamp((rpm - 260) / MAX, 0, 1)) * Math.PI * 2 * dt * (reduced ? .25 : 1); warm += ((on ? JOINT.HOT * (.45 + thr * .55) : 0) - warm) * (1 - Math.exp(-dt * (on ? .5 : .12)));
    // peak pressure in the cylinder follows the throttle; the fasteners feel every firing
    const want = rpm > 400 && crank <= 0 ? 22 + (JOINT.PMAX - 22) * thr * clamp(rpm / 8500, .25, 1) : 0; peak += (want - peak) * (1 - Math.exp(-dt * 12)); press.set(peak);
    if (rpm > 9000) { top += dt; if (armed) { armed = false; count++; ws.tick?.(.5); label(); } } else if (rpm < 6000) { armed = true; top = 0; }
    for (const u of U) { if (u.gone) { u.pipe.set(0); continue; } u.r = u.j.at(peak, warm); if (u.kind === 'bolt' && !u.gone && rpm > 8500 && u.r.past | u.wear > 0) u.wear = Math.min(TIMES + .2, Math.max(u.wear, Math.min(count, u.wear + dt * 2.2)) + (top > 2 ? dt * .22 : 0)); u.j.worn = u.wear; u.pipe.set(u.r.stress); const c = bandAt(clamp(u.r.stress / u.r.limit, 0, 1)); if (c !== u.c) { u.c = c; u.mat.color.copy(raw(parseInt(c.slice(1), 16))); } }
    B.pipe.lamp.set(B.gone || B.wear > 5); if (!B.gone && !back && B.r?.open && rpm > 7000 && (openT += dt) > .3) letGo();
    let hot = 0; for (const u of U) hot = Math.max(hot, pose(u) || 0); if (B.wear > 7 && !B.gone && hot > .7 && thr > .5 && (puffAt -= dt) < 0) { puffAt = .16; puff(); }
    let live = false; for (const m of puffs) { const k = m.userData; if (k.t >= 1) { m.visible = false; continue; } k.t += dt / .7; live = m.visible = true; m.position.x += k.v[0] * 420 * dt; m.position.z += k.v[1] * 420 * dt; m.position.y += 160 * dt; m.scale.setScalar(.35 + k.t * .9); m.material.opacity = 1 - k.t * k.t; m.quaternion.copy(G.quaternion).invert().multiply(ws.camera.quaternion); }
    lamps.forEach((m, i) => { m.material = i < count ? B.gone && i >= TIMES - 1 ? red : lit : dark; });
    if (back > 0) { back = Math.max(0, back - dt / .8); const e = 1 - back ** 3; for (const p of B.bits) { if (p.o === B.holder) { v.set(B.x, TOP + 6 + HEAD / 2, 0).applyMatrix4(G.matrixWorld); G.getWorldQuaternion(q0); } else { const i = B.bits.indexOf(p); v.set(B.x + FEET[i][0], TOP + 6 + HEAD, FEET[i][1]).applyMatrix4(G.matrixWorld); G.getWorldQuaternion(q0); } p.o.position.lerpVectors(p.p0, v, e); p.o.quaternion.slerpQuaternions(p.q0, q0, e); } if (!back) { G.attach(B.head); ws.scene.remove(B.holder); whole(); } }
    presd += ((held ? 1 : 0) - presd) * (1 - Math.exp(-dt * 25)); cap.position.y = -18 * presd; fresh.position.y += ((count ? 0 : -12) - fresh.position.y) * (1 - Math.exp(-dt * 18));
    let pm = press.step(dt); for (const u of U) pm = u.pipe.step(dt) || pm; clock += dt; const s = [Math.round(rpm / 50), count, B.gone, (B.r?.spare || 0).toFixed(1), (T.r?.spare || 0).toFixed(1), B.wear > 4, B.wear > 8].join(); if (clock > .12 && s !== shown) { clock = 0; shown = s; U.forEach(board); if (bar) { $('.tach-digits').textContent = String(Math.round(rpm / 10) * 10).padStart(5, '0'); } if (B.wear > 3.9 || B.gone) label(); } if (bar) $('.go').style.setProperty('--hold', String(clamp(rpm / MAX, 0, 1)));
    return on || rpm > 0 || held || back > 0 || live || pm || s !== shown || presd > .01 || warm > 1 && near;
  };
  const say = () => B.gone ? 'The bolts let go. Fit new ones to try again, or rev the studs alone' : count ? `Hold to rev · ${count} so far` : 'Hold to start it and rev';
  P.control([-298, 90], [-222, 40, 130, 56, 130], { hint: say, hold: true, down: A.press, up: A.release }); P.control([102, 298], [200, 24, 104, 46, 104], { hint: 'Fit new bolts and start again', click: () => { ws.snd.click(); A.fresh(); } });
  const c = W(0, 0, 900); ws.station({ id: 'rev rig', at: [c.x, 900, c.z], half: [1060, 760, 360], ry: RY, name: 'Bolts against studs: go closer', p: W(-120, 2500, 1560).toArray(), t: W(0, 0, 900).toArray(), tall: () => [W(-430, 2700, 1500).toArray(), W(-430, 0, 900).toArray()] });
  const E = new THREE.Euler(0, RY, 0), Q = new THREE.Quaternion().setFromEuler(E), solid = (x, y, z, w, h, dd) => { const p = W(x, z, y); ws.solid(p.toArray(), [w / 2, h / 2, dd / 2], { r: [0, RY, 0] }); }; solid(0, BH / 2, 0, 2060, BH, 760); for (const { x } of SIDES) solid(x, BH + 350, 0, 470, 700, 410); { const p = W(UX, 0, TOP + 130); ws.phys.solid(p, new THREE.Vector3(235, 130, 205), Q); }
  if (bar) { ws.holdButton($('.go'), A.press, A.release); $('.stop').onclick = A.stop; $('.fit').onclick = A.fresh; }
  U.forEach(u => { u.r = u.j.at(0, 0); u.pipe.set(u.r.stress); pose(u); board(u); }); label(); A.step(.016, true); A.wall = W; return A;
}
