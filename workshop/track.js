// Section 05: the RC car on the floor. Take it for a drive round the whole workshop: the track is in floor.js.
import { TABLE } from './race.js';
import * as THREE from 'three';
import { thing, paint, write, ink, LINE, FINE, PAPER, INK, GREY, ZINC } from './look.js';
import { clamp, reduced, coarse } from '../js/util.js';
import { MotorSound } from '../js/sound.js';
import { buildFloor } from './floor.js';

export function buildTrack(ws) {
  const S = ws.still, hb = (w, h, d, pos, parent) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); m.visible = false; m.position.set(...pos); parent.add(m); return m; };
  /* ---------- the RC car, after the finished one in the photo ---------- */
  const car = new THREE.Group(), wheels = [], front = []; ws.scene.add(car);
  thing(b => { b.box(330, 18, 150, 0, -8, 0, INK); b.box(170, 62, 124, -20, 32, 0, INK); b.box(120, 8, 92, -20, 67, 0, GREY, { line: FINE }); b.box(46, 5, 26, -8, 73, 0, PAPER, { line: FINE }); b.box(70, 40, 70, 96, 20, 0, GREY, { line: FINE });
    for (const z of [-62, 62]) b.at([-128, 66, z], [0, 0, .28], c => c.box(16, 130, 8, 0, 0, 0, INK, { line: FINE })); b.at([-150, 134, 0], [0, 0, .16], c => { c.box(86, 7, 260, 0, 0, 0, INK); c.box(86, 34, 6, 0, 8, 130, ZINC, { line: FINE }); c.box(86, 34, 6, 0, 8, -130, ZINC, { line: FINE }); });
    b.box(62, 8, 250, 208, -22, 0, INK); b.at([192, -8, 0], [0, 0, .5], c => c.box(44, 6, 240, 0, 0, 0, INK, { line: FINE })); b.box(20, 110, 20, 44, 108, 0, GREY, { line: FINE }); b.box(34, 38, 44, 52, 176, 0, INK); b.cyl(10, 10, 14, 74, 180, 0, PAPER, { r: [0, 0, Math.PI / 2], line: FINE, n: 14 });
    b.stroke([-60, 70, 30, -30, 104, 40, 10, 96, 22, 36, 120, 10], LINE); b.stroke([-60, 70, -20, -40, 96, -44, 20, 88, -30, 40, 74, -10], YEL2); b.sign(paint(400, 120, g => { g.fillStyle = '#111'; g.fillRect(0, 0, 400, 120); write(g, 'GRAND PRIX', 200, 84, 70, { w: 900, wide: 'extra-condensed', align: 'center', color: '#E3B505' }); }), 150, 45, -20, 34, 62.6, { m: { amb: .9, glow: 1 } }); }, car);
  const hub = z => b => { b.cyl(46, 46, 34, 0, 0, 0, PAPER, { r: [Math.PI / 2, 0, 0], n: 26 }); b.cyl(47.5, 47.5, 10, 0, 0, 11 * z, INK, { r: [Math.PI / 2, 0, 0], n: 26, line: 0 }); b.cyl(47.5, 47.5, 10, 0, 0, -11 * z, INK, { r: [Math.PI / 2, 0, 0], n: 26, line: 0 }); for (let i = 0; i < 5; i++) b.at([0, 0, z * 17.6], [0, 0, i / 5 * 6.283], c => c.box(8, 30, 2, 0, 22, 0, INK, { line: 0 })); b.cyl(9, 9, 6, 0, 0, z * 18, ZINC, { r: [Math.PI / 2, 0, 0], n: 12, line: FINE }); };
  for (const [x, z] of [[-110, 1], [-110, -1], [128, 1], [128, -1]]) { const st = new THREE.Group(); st.position.set(x, 0, z * 104); car.add(st); wheels.push(thing(hub(z), st)); if (x > 0) front.push(st); }
  const HOME = [2230, 48, -22960], HY = -1.37; car.position.set(...HOME); car.rotation.y = HY;
  const wp = []; for (const x of [-110, 128]) for (const z of [-104, 104]) wp.push([x, 0, z, 46]); wp.push([-150, 128, 110, 14], [-150, 128, -110, 14], [226, -18, 112, 12], [226, -18, -112, 12], [228, -18, 56, 12], [228, -18, -56, 12], [230, -18, 0, 12], [52, 184, 0, 16], [-178, 20, 0, 14], [-150, 128, 0, 12], [-20, 62, 0, 14]); for (const x of [-58, 9, 74]) for (const z of [-72, 72]) wp.push([x, -4, z, 20]);
  const body = ws.phys.add({ obj: car, mass: 1900, com: [0, 4, 0], pts: wp, box: [178, 44, 118], boxAt: [6, 6, 0], inertia: [11000, 26000, 22000], e: .12, mu: .05, roll: .3, air: .25, mat: 'plastic' }), keys = {}, spot = ws.snd.spot(body.p), snd = new MotorSound({ gain: .3, to: c => spot.node(c) }), F = new THREE.Vector3(), U = new THREE.Vector3(), Rr = new THREE.Vector3(); let on = false, steer = 0, vf = 0, spin = 0, dizzy = 0, camA = 0, thr = 0; ws.phys.wake(body);
  const bar = document.getElementById('bar-track'), $ = s => bar?.querySelector(s), camP = new THREE.Vector3(), camT = new THREE.Vector3();
  const A = {
    get driving() { return on; }, car: body, keys, floor: null,
    drive(v = !on) { if (v === on) return; on = v; ws.canvas.focus({ preventScroll: true }); for (const n in keys) keys[n] = false; if (on) { snd.build(); ws.phys.wake(body); F.set(1, 0, 0).applyQuaternion(body.q); camA = Math.atan2(F.z, F.x); } else snd.update(0, 0, 'off'), snd.stopNow(), A.floor.stop(); ws.chase(on ? chase : null); document.documentElement.classList.toggle('driving', on); if (bar) { $('.take b').textContent = on ? 'Leave the car' : 'Drive the RC car'; $('.take').setAttribute('aria-pressed', String(on)); } ws.say(on ? coarse ? 'Hold the arrows to drive' : 'W A S D or arrows to drive · Space handbrake · R to go back a gate · Esc to stop' : ''); setTimeout(() => on && ws.say(''), 5200); },
    home() { const b = A.floor.back, y = b ? b.n.ry : HY; if (b) body.p.set(b.n.p.x, 70, b.n.p.z); else body.p.set(HOME[0], 70, HOME[2]); body.q.setFromEuler(new THREE.Euler(0, y, 0)); body.v.set(0, 0, 0); body.w.set(0, 0, 0); ws.phys.refresh(body); ws.phys.wake(body); camA = -y; ws.wake(); },
    right() { const y = Math.atan2(-F.z, F.x); body.p.y += 90; body.q.setFromEuler(new THREE.Euler(0, y, 0)); body.v.multiplyScalar(.2); body.w.set(0, 0, 0); ws.phys.refresh(body); },
    key(e, dn) { const n = { w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right', ' ': 'hand' }[e.key.toLowerCase()]; if (n) { keys[n] = dn; return true; } if (dn && e.key.toLowerCase() === 'r') { A.home(); return true; } return false; },
    step(dt) {
      F.set(1, 0, 0).applyQuaternion(body.q); U.set(0, 1, 0).applyQuaternion(body.q); const flat = Math.hypot(F.x, F.z) || 1, fx = F.x / flat, fz = F.z / flat; if (body.asleep && !on) return false;
      const st = (keys.left ? 1 : 0) - (keys.right ? 1 : 0), go = (keys.up ? 1 : 0) - (keys.down ? 1 : 0); steer += (st - steer) * (1 - Math.exp(-dt * 9)); thr += (Math.abs(go) - thr) * (1 - Math.exp(-dt * 8)); vf = body.v.x * fx + body.v.z * fz; let vl = -body.v.x * fz + body.v.z * fx; const ground = body.touch > 0 && U.y > .55 && body.p.y < 1200;
      if (ground && !body.drive) { if (on) ws.phys.wake(body); const max = go < 0 ? 1900 : 5600; if (go) vf += go * (go * vf < 0 ? 9500 : 5200 * Math.max(0, 1 - Math.abs(vf) / max)) * dt; else vf *= Math.exp(-dt * 1.1); if (keys.hand) vf *= Math.exp(-dt * 1.6); vl *= Math.exp(-dt * (keys.hand ? 1.3 : 6.5)); body.v.x = fx * vf - fz * vl; body.v.z = fz * vf + fx * vl; const yaw = clamp(vf / 330 * Math.tan(steer * .5), -5.4, 5.4) * (keys.hand ? 1.35 : 1); body.w.y += (yaw - body.w.y) * (1 - Math.exp(-dt * (keys.hand ? 5 : 12))); }
      if (U.y < .35 && body.v.lengthSq() < 90000) { if ((dizzy += dt) > .9 && on) { dizzy = 0; A.right(); } } else dizzy = 0;
      spin -= vf * dt / 46; for (const w of wheels) w.rotation.z = spin; for (const f of front) f.rotation.y = steer * .5; if (on) { snd.update(clamp(Math.abs(vf) / 5200, 0, 1), Math.abs(thr), 'running'); if (bar) $('.kmh').textContent = String(Math.round(Math.abs(vf) * .0036)).padStart(2, '0'); ws.follow(body.p); A.floor.step(dt, body); }
      return true;
    },
  };
  const under = p => Math.abs(p.x - TABLE.x) < TABLE.w / 2 - 50 && Math.abs(p.z - TABLE.z) < TABLE.d / 2 - 50 && p.y < 620; let duck = 0; // under the race table the view goes down with the car
  function chase(dt) { const a = Math.atan2(F.z, F.x); let d = a - camA; d = Math.atan2(Math.sin(d), Math.cos(d)); if (vf > -300) camA += d * (1 - Math.exp(-dt * 4)); const b = body.p, low = under(b) || under(camP) ? 1 : 0; duck += (low - duck) * (1 - Math.exp(-dt * 7)); const D = 1150 - duck * 250; camP.set(b.x - Math.cos(camA) * D, b.y + 560 - duck * 370, b.z - Math.sin(camA) * D); camP.x = clamp(camP.x, -5350, 5350); camP.z = clamp(camP.z, -30850, -300); ws.clear(camP, b); camT.set(b.x + Math.cos(camA) * 700, b.y + 120, b.z + Math.sin(camA) * 700); return [camP, camT]; }
  const cp = hb(460, 240, 280, [0, 60, 0], car); ws.hot(cp, { hint: 'Click to drive it, or drag to pick it up', free: true, body, click: () => A.drive(true) });
  if (bar) { $('.take').onclick = () => A.drive(); document.querySelectorAll('.ws-pad [data-key]').forEach(b => { const k = b.dataset.key, who = () => ws.race.driving ? ws.race.keys : keys; ws.holdButton(b, () => { who()[k] = true; if (!on && !ws.race.driving) A.drive(true); }, () => { keys[k] = ws.race.keys[k] = false; }); }); }
  // the grid box it starts from
  S.at([HOME[0], 0, HOME[2]], [0, HY, 0], b => { b.stroke([-260, 2, -190, 290, 2, -190, 290, 2, 190, -260, 2, 190], LINE, true); b.box(14, 2, 380, 290, 1.5, 0, ZINC, { line: 0, cast: false, m: { amb: .6, glow: 1 } }); });
  S.at([HOME[0] - 660, 0, HOME[2] + 250], [0, .75, 0], b => { const t = paint(560, 720, (g, w, h) => { g.fillStyle = '#E3B505'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; write(g, 'CLICK', 280, 170, 190, { w: 900, wide: 'extra-condensed', align: 'center' }); write(g, 'THE CAR', 280, 322, 158, { w: 900, wide: 'extra-condensed', align: 'center', max: 500 }); write(g, 'to drive it', 280, 412, 84, { w: 800, align: 'center' }); write(g, '㩒架車仔就揸得', 280, 500, 68, { w: 900, align: 'center' }); g.beginPath(); g.moveTo(470, 610); g.lineTo(350, 540); g.lineTo(350, 582); g.lineTo(90, 582); g.lineTo(90, 638); g.lineTo(350, 638); g.lineTo(350, 680); g.closePath(); g.fill(); });
    for (const k of [-1, 1]) b.at([0, 0, k * 118], [-k * .18, 0, 0], c => { c.box(420, 560, 14, 0, 290, 0, INK); if (k > 0) c.sign(t, 396, 510, 0, 300, 7.8, { m: { amb: .8, glow: 1 } }); }); }); ws.solid([HOME[0] - 660, 280, HOME[2] + 250], [200, 280, 110], { r: [0, .75, 0] });
  A.floor = buildFloor(ws, A);
  return A;
}
const YEL2 = ink(1.8, ZINC);
