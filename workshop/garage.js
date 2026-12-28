// The last bay as a garage: a kart up on a jack, tools, tyres, helmets, start lights. And two basketball hoops:
// click a ball to shoot, or carry it there and let go.
import * as THREE from 'three';
import { thing, paint, write, print, ext, shape, LINE, FINE, SOFT, HAIR, PAPER, INK, GREY, RULE, PALE, ZINC, OAK } from './look.js';
import { HALL } from './shell.js';

const PI = Math.PI, X = HALL.x, Z = HALL.back, glow = { m: { amb: .5, glow: 1 } };
export function buildGarage(ws) {
  const S = ws.still, lie = { r: [PI / 2, 0, 0] };

  /* ---------- hoops ---------- */
  const hoops = [], RIM = 225, v = new THREE.Vector3();
  function hoop(x, y, z) { // y: height of the rim; hangs on a wall that faces +z
    const cz = z + 60 + 24 + 75 + RIM, tex = paint(400, 240, () => { });
    S.at([x, y, z], [0, 0, 0], b => {
      b.box(1080, 760, 24, 0, 330, 72, PAPER, { m: { amb: .6 } }); b.box(500, 380, 2, 0, 250, 85, INK, { line: 0 }); b.box(456, 336, 2, 0, 250, 86.4, PAPER, { line: 0, m: { amb: .6 } }); b.box(1080, 30, 30, 0, -40, 74, ZINC, { line: FINE, ...glow }); for (const k of [-1, 1]) { b.box(40, 700, 60, k * 330, 330, 30, GREY, { line: FINE }); b.rod(10, 300, k * 120, -70, 190, GREY, { r: [1.15, 0, 0], n: 8, line: FINE }); }
      b.box(150, 90, 90, 0, 0, 128, INK, { line: FINE }); b.geo(new THREE.TorusGeometry(RIM, 12, 10, 40), [0, 0, cz - z], ZINC, { r: [PI / 2, 0, 0], line: 0, ...glow }); b.ring(RIM + 12, 0, 0, cz - z, LINE, 40, 'y'); b.ring(RIM - 12, 0, 0, cz - z, FINE, 40, 'y');
      b.box(300, 180, 22, -390, 560, 92, INK); b.sign(tex, 288, 172, -390, 560, 104, { m: { amb: 1, glow: 1 } });
    });
    const net = thing(b => { const n = 12, L = 5; for (let i = 0; i < n; i++) for (const k of [-1, 1]) { const p = []; for (let j = 0; j <= L; j++) { const t = j / L, a = (i + k * j / 2) / n * PI * 2, r = RIM - 8 - 96 * Math.sin(t * PI / 2); p.push(Math.cos(a) * r, -t * 400, Math.sin(a) * r); } b.stroke(p, FINE); } }, ws.scene); net.position.set(x, y, cz);
    ws.solid([x, y + 330, z + 60], [540, 380, 24], { e: .5, mu: .4 }); ws.phys.solid(v.set(x, y, z + 130), new THREE.Vector3(75, 40, 50), null, { e: .3 }); for (let i = 0; i < 18; i++) { const a = i / 18 * PI * 2; ws.phys.solid(v.set(x + Math.cos(a) * RIM, y, cz + Math.sin(a) * RIM), new THREE.Vector3(10, 10, 42), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a, 0)), { e: .45, mu: .3 }); }
    const h = { x, y, z: cz, n: 0, net, wob: 0, show() { tex.userData.redraw((g, w, t) => { g.fillStyle = '#111'; g.fillRect(0, 0, w, t); write(g, 'HOOPS 入樽', w / 2, 70, 48, { w: 800, align: 'center', color: '#F2F2EE' }); write(g, String(h.n % 100).padStart(2, '0'), w / 2, 206, 150, { w: 900, align: 'center', color: '#E3B505' }); }); } }; h.show(); hoops.push(h); return h;
  }
  hoop(4980, 2700, -7398); hoop(4300, 2700, Z + 2);
  const nearest = p => hoops.filter(h => Math.abs(p.z - h.z) < 6500 && p.z > h.z - 300).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
  ws.canShoot = b => !!nearest(b.p);
  ws.shoot = (b, miss = 105) => { // up and over: enough speed to drop into the ring, give or take a hand's width
    const h = nearest(b.p), r = () => (Math.random() + Math.random() - 1) * miss; if (!h) { b.v.y += 2400; ws.phys.wake(b); return ws.wake(); }
    const dx = h.x + r() - b.p.x, dz = h.z + r() - b.p.z, d = Math.hypot(dx, dz), top = Math.max(b.p.y, h.y) + 420 + d * .1, G = 9810, a = b.air, t = Math.sqrt(2 * (top - b.p.y) / G) + Math.sqrt(2 * (top - h.y) / G), k = a / (1 - Math.exp(-a * t)); b.v.set(dx * k, (h.y - b.p.y + G * t / a) * k - G / a, dz * k); b.w.set(-dz * .004, 0, dx * .004); ws.phys.wake(b); ws.snd.bump(.22, 1.3); ws.wake();
  };
  // a ball in your hand, pointed at a ring: it goes up in front of the ring, over the edge, and waits above the middle
  const c = new THREE.Vector3(), q = new THREE.Vector3(), above = (b, h, p) => b.p.y < h.y + 135 && b.p.z < h.z + RIM + 330 && b.p.y > h.y - 900 ? p.set(h.x, h.y + 330, h.z + RIM + 260) : p.set(h.x, h.y + 235, h.z);
  ws.ballAim = (ray, b, p) => { b.over = hoops.find(h => { c.set(h.x, h.y + 130, h.z); return c.distanceTo(ray.origin) < 9000 && q.copy(c).sub(ray.origin).dot(ray.direction) > 0 && ray.distanceToPoint(c) < 430; }) || null; if (b.over) above(b, b.over, p); return b.over; };
  // letting go: over the ring it drops in. A flick upwards throws it, at the ring if you flicked that way, or else away from you. vx, vy: pixels per millisecond
  ws.ballDrop = (b, vx, vy, x, y, w, t) => {
    const h = b.over; b.over = null; if (h) { b.v.set(0, -300, 0); b.w.set(0, 0, 0); return; }
    const sp = Math.hypot(vx, vy); if (sp < .45 || vy > -.25) return; const to = nearest(b.p);
    if (to) { c.set(to.x, to.y + 200, to.z).project(ws.camera); if (c.z < 1) { const hx = (c.x + 1) / 2 * w - x, hy = (1 - c.y) / 2 * t - y, L = Math.hypot(hx, hy) || 1, cos = (hx * vx + hy * vy) / L / sp; if (cos > .8 || L < 120) return ws.shoot(b, 40 + (1 - Math.max(.8, cos)) * 700); } }
    ws.camera.getWorldDirection(q).setY(0).normalize(); const k = Math.min(6500, 1800 + sp * 1900); c.set(-q.z, 0, q.x); b.v.copy(q).multiplyScalar(k).addScaledVector(c, vx * 900); b.v.y = Math.min(5200, 1800 - vy * 1300); ws.phys.wake(b);
  };
  let was = new Map(); ws.ticks.push(dt => {
    for (const i of ws.loose.all) if (i.b.over && i.b.drive) above(i.b, i.b.over, i.b.drive.at);
    let live = false; for (const i of ws.loose.all) if (i.b.kind === 'ball' && !i.b.asleep) { const p = i.b.p, o = was.get(i.b) ?? p.y; was.set(i.b, p.y); for (const h of hoops) if (o > h.y && p.y <= h.y && Math.hypot(p.x - h.x, p.z - h.z) < RIM - 60) { h.n++; h.wob = 1; h.show(); ws.snd.paper('down', .5); ws.say(h.n === 1 ? 'In!' : `In! That is ${h.n}`); setTimeout(() => ws.say(''), 1500); } }
    for (const h of hoops) if (h.wob) { h.wob = Math.max(0, h.wob - dt * 1.4); const a = Math.sin((1 - h.wob) * 26) * h.wob; h.net.scale.set(1 + a * .1, 1 - a * .3, 1 + a * .1); live = true; } return live;
  });

  /* ---------- a kart, nose up on a trolley jack, back on two stands ---------- */
  const tyre = (b, x, y, z, r, w) => { b.cyl(r, r, w, x, y, z, INK, { ...lie, n: 28 }); b.cyl(r * .52, r * .52, w + 6, x, y, z, PAPER, { ...lie, n: 20 }); b.cyl(r * .18, r * .18, w + 26, x, y, z, ZINC, { ...lie, n: 10, line: FINE }); for (const k of [-1, 1]) b.ring(r * .78, x, y, z + k * (w / 2 + .6), SOFT, 24); };
  S.at([4780, 0, -22750], [0, 1.5, 0], q => {
    q.at([0, 330, 0], [0, 0, .075], b => { const T = (a, c, r = 15) => { const p = new THREE.Vector3(...a), e = new THREE.Vector3(...c), d = e.clone().sub(p), L = d.length(), u = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); b.rod(r, L, (p.x + e.x) / 2, (p.y + e.y) / 2, (p.z + e.z) / 2, GREY, { r: [u.x, u.y, u.z], n: 8, line: FINE }); };
      for (const k of [-1, 1]) { T([-700, 0, k * 230], [250, 0, k * 230]); T([250, 0, k * 230], [720, 0, k * 170]); T([-420, 0, k * 230], [-420, 0, k * 560]); T([180, 0, k * 230], [180, 0, k * 560]); T([-420, 0, k * 560], [180, 0, k * 560]); b.box(560, 170, 150, -120, 60, k * 590, k > 0 ? ZINC : PAPER, glow); }
      T([-700, 0, -230], [-700, 0, 230]); T([250, 0, -230], [250, 0, 230]); T([720, 0, -170], [720, 0, 170]); b.box(1000, 8, 440, 190, -14, 0, PALE, { line: FINE });
      T([-560, 20, -620], [-560, 20, 620], 20); T([600, 20, -480], [600, 20, 480], 16); for (const k of [-1, 1]) { tyre(b, -560, 20, k * 600, 140, 200); tyre(b, 600, 20, k * 545, 128, 130); }
      b.geo(ext(shape([[-60, 0], [300, 0], [330, 40], [60, 60], [-20, 160], [-90, 470], [-150, 470], [-110, 120]]), 380), [-330, 10, 0], INK); // seat
      b.geo(ext(shape([[0, 0], [260, -40], [300, 60], [180, 230], [90, 250]]), 330), [520, 40, 0], PAPER); b.sign(paint(300, 300, g => { g.fillStyle = '#E3B505'; g.fillRect(0, 0, 300, 300); write(g, '01', 150, 226, 220, { w: 900, wide: 'extra-condensed', align: 'center' }); }), 170, 170, 772, 150, 0, { r: [0, PI / 2, -.5], m: { amb: .8, glow: 1 } });
      T([560, 60, 0], [250, 380, 0], 12); b.at([240, 392, 0], [0, 0, .8], c => { c.geo(new THREE.TorusGeometry(130, 14, 8, 32), [0, 0, 0], INK, { ...lie, line: 0 }); c.ring(144, 0, 0, 0, FINE, 32, 'y'); c.box(250, 12, 40, 0, 0, 0, GREY, { line: FINE }); });
      b.box(230, 230, 200, -470, 140, 380, GREY); for (let i = 0; i < 5; i++) b.box(236, 6, 206, -470, 170 + i * 20, 380, PAPER, { line: 0 }); b.cyl(60, 60, 50, -470, 285, 380, INK, { n: 18 }); b.rod(34, 330, -640, 110, 380, RULE, { axis: 'x', n: 14 }); b.box(120, 130, 120, -460, 100, -400, ZINC, { line: FINE, ...glow });
    });
    for (const k of [-1, 1]) q.at([-430, 0, k * 230], [0, 0, 0], b => { for (const a of [0, 1, 2, 3]) b.at([0, 0, 0], [0, a * PI / 2 + .78, 0], c => c.rod(14, 300, 74, 130, 0, ZINC, { r: [0, 0, .5], n: 8, line: FINE })); b.cyl(24, 24, 120, 0, 240, 0, GREY, { n: 12, line: FINE }); b.box(90, 16, 60, 0, 302, 0, INK, { line: FINE }); });
    q.at([760, 0, 0], [0, 0, 0], b => { for (const k of [-1, 1]) { b.box(640, 70, 22, 260, 80, k * 130, ZINC, glow); b.cyl(48, 48, 40, 560, 48, k * 150, INK, { ...lie, n: 16 }); b.cyl(40, 40, 40, -30, 40, k * 150, INK, { ...lie, n: 16 }); } b.box(200, 80, 240, 470, 110, 0, INK); b.at([330, 100, 0], [0, 0, -.5], c => c.box(430, 46, 90, -170, 40, 0, GREY)); b.cyl(62, 62, 26, -40, 330, 0, INK, { n: 20 }); b.at([540, 130, 0], [0, 0, -.72], c => { c.rod(16, 900, 0, 450, 0, PAPER, { n: 10 }); c.rod(18, 260, 0, 900, 0, INK, { axis: 'z', n: 10 }); }); });
  });
  { const c = Math.cos(.075), s = Math.sin(.075), up = ([x, y, z, w, h, d]) => [x * c - y * s, 330 + x * s + y * c, z, w, h, d, 0, 0, .075], two = (x, y, z, w, h, d, ...r) => [[x, y, z, w, h, d, ...r], [x, y, -z, w, h, d, ...r]]; // the kart as it stands: you can drive the small car right under it
    ws.solids([4780, 0, -22750], 1.5, [...[[190, -10, 0, 1040, 30, 450], [-500, 0, 0, 400, 30, 480], ...two(-120, 60, 590, 560, 170, 150), ...two(-560, 20, 600, 270, 270, 200), ...two(600, 20, 545, 250, 250, 130), [-455, 250, 0, 90, 480, 380], [-190, 60, 0, 440, 120, 380], [650, 110, 0, 300, 290, 330], [-470, 190, 380, 230, 230, 200], [240, 390, 0, 270, 60, 270], [-460, 100, -400, 120, 130, 120]].map(up),
      ...two(-430, 150, 230, 180, 300, 180), ...two(1020, 58, 130, 640, 114, 24), ...two(1320, 48, 150, 96, 96, 42), ...two(730, 40, 150, 80, 80, 42), [1230, 110, 0, 200, 80, 240], [960, 216, 0, 430, 46, 90, 0, 0, -.5], [720, 330, 0, 124, 26, 124], [1597, 468, 0, 34, 900, 34, 0, 0, -.72], [1893, 806, 0, 36, 36, 260]]); }

  /* ---------- along the walls ---------- */
  const side = (s, z, fn) => S.at([s * X, 0, z], [0, -s * PI / 2, 0], fn);
  side(1, -25950, b => { // tool trolley and compressor
    b.at([-120, 0, 330], [0, .1, 0], q => { for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) q.cyl(44, 44, 34, a * 290, 44, c * 170, INK, { r: [0, 0, PI / 2], n: 14 }); q.box(720, 760, 440, 0, 480, 0, ZINC, glow); for (let i = 0; i < 6; i++) { const y = 800 - i * 118; q.box(660, i > 3 ? 104 : 100, 8, 0, y - (i > 3 ? 6 : 0), 222, PAPER, { line: FINE }); q.box(520, 14, 20, 0, y + 34, 232, INK, { line: 0 }); } q.box(740, 24, 460, 0, 872, 0, INK); q.at([-140, 884, 20], [0, .5, 0], c => { c.box(240, 60, 90, 0, 30, 0, GREY); c.rod(16, 150, 130, 40, 0, RULE, { axis: 'x' }); }); for (let i = 0; i < 5; i++) q.cyl(16 + i * 3, 16 + i * 3, 50, 70 + i * 52, 909, -90, RULE, { n: 12, line: FINE }); });
    b.at([760, 0, 380], [0, 0, 0], q => { q.rod(170, 620, 0, 320, 0, PAPER, { axis: 'x', n: 26 }); for (const k of [-1, 1]) q.cyl(170, 120, 70, k * 345, 320, 0, PAPER, { r: [0, 0, -k * PI / 2], n: 26, line: FINE }); q.box(300, 180, 200, 40, 560, 0, INK); q.cyl(90, 90, 40, -190, 580, 0, ZINC, { r: [0, 0, PI / 2], n: 20 }); for (const k of [-1, 1]) q.box(40, 160, 260, k * 210, 80, 0, GREY, { line: FINE }); const h = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * PI * 7, r = 120 - i * .5; h.push(-420 + Math.cos(a) * r, 700 + Math.sin(a) * r, 40 + i * .6); } q.stroke(h, LINE); });
  }); ws.solid([X - 330, 440, -26070], [230, 440, 370]); ws.solid([X - 380, 320, -25190], [190, 320, 420]);
  side(1, -20950, b => { // helmets on a shelf, gloves, a pit board
    b.box(1500, 30, 330, 0, 1700, 170, OAK, { m: { amb: .45 } }); for (const k of [-600, 600]) b.box(24, 160, 260, k, 1610, 140, GREY, { line: FINE });
    [[-480, PAPER, ZINC], [0, INK, PAPER], [480, ZINC, INK]].forEach(([x, c, d], i) => b.at([x, 1862, 175], [0, -.35 + i * .3, 0], q => { q.ball(142, 0, 0, 0, c, { m: { amb: .45 } }); q.ring(142.5, 0, 0, 0, LINE, 40); q.geo(new THREE.SphereGeometry(146, 26, 8, .32, PI - .64, 1.18, .5), [0, 0, 0], c === INK ? GREY : INK, { r: [0, 0, 0], line: 0 }); q.geo(new THREE.SphereGeometry(144, 26, 4, 0, PI * 2, .32, .2), [0, 0, 0], d, { line: 0, ...glow }); q.cyl(118, 124, 34, 0, -124, 0, c, { n: 28, line: FINE }); }));
    b.box(640, 900, 20, 0, 1080, 30, INK); b.sign(paint(640, 900, g => { g.fillStyle = '#111'; g.fillRect(0, 0, 640, 900); [['P1', '#E3B505'], ['+0.4', '#F2F2EE'], ['LAP 23', '#F2F2EE'], ['BOX', '#E3B505']].forEach(([t, c], i) => { write(g, t, 320, 190 + i * 212, 190, { w: 900, wide: 'extra-condensed', align: 'center', color: c, max: 580 }); if (i) { g.fillStyle = '#47473F'; g.fillRect(30, 10 + i * 212, 580, 5); } }); }), 610, 860, 0, 1080, 41, { m: { amb: .9, glow: 1 } }); b.rod(14, 500, 0, 400, 40, GREY, { line: FINE });
  });
  side(-1, -27080, b => { for (const x of [-560, 560]) for (const d of [60, 420]) b.box(44, 1900, 44, x, 950, d, ZINC, { line: FINE, ...glow }); for (const y of [260, 1060]) { for (const d of [120, 380]) b.rod(20, 1160, 0, y, d, GREY, { axis: 'x', line: FINE }); for (let i = 0; i < 5; i++) b.at([-440 + i * 215, y + 300, 250], [0, 0, 0], q => { q.cyl(300, 300, 180, 0, 0, 0, INK, { r: [0, 0, PI / 2], n: 30 }); q.cyl(176, 176, 186, 0, 0, 0, PAPER, { r: [0, 0, PI / 2], n: 24, line: FINE }); }); } for (let i = 0; i < 2; i++) b.at([860 + i * 260, 0, 300], [0, i * .5, 0], q => { q.box(200, 330, 150, 0, 165, 0, i ? ZINC : INK, i ? glow : {}); q.box(130, 24, 40, 0, 352, 0, INK, { line: FINE }); q.cyl(26, 26, 50, 80, 350, 0, PAPER, { n: 12, line: FINE }); q.stroke([-80, 60, 76, 80, 270, 76], i ? LINE : HAIR); q.stroke([80, 60, 76, -80, 270, 76], i ? LINE : HAIR); }); }); ws.solid([-X + 240, 950, -27080], [240, 950, 600]); for (const i of [0, 1]) ws.solid([-X + 300, 180, -27940 - i * 260], [80, 180, 108], { r: [0, i * .5, 0] });

  /* ---------- overhead: whose bay this is, start lights, pennants ---------- */
  S.at([950, 3800, Z + 40], [0, 0, 0], b => { b.box(4700, 620, 50, 0, 0, 0, INK); b.sign(paint(2350, 300, (g, w, h) => { const a = write(g, '05', 40, 258, 300, { w: 900, wide: 'extra-condensed' }); g.fillStyle = '#E3B505'; g.fillRect(a + 76, 30, 16, 240); write(g, 'Test track', a + 128, 210, 236, { w: 850, wide: 'extra-condensed' }); }), 4640, 592, 0, 0, 26, { m: { amb: .7 } }); });
  const lights = []; S.at([950, 2980, Z + 60], [0, 0, 0], b => { b.box(2100, 90, 90, 0, 210, 0, GREY); for (let i = 0; i < 5; i++) { const x = -800 + i * 400; b.box(250, 480, 130, x, -80, 20, INK); for (let k = 0; k < 2; k++) { b.cyl(96, 96, 40, x, 40 - k * 220, 96, GREY, { ...lie, n: 26, line: FINE }); } } });
  for (let i = 0; i < 5; i++) { const l = thing(b => { for (let k = 0; k < 2; k++) b.cyl(82, 82, 10, 0, 40 - k * 220, 0, ZINC, { ...lie, n: 24, line: FINE, m: { amb: 1, glow: 1 } }); }, ws.scene); l.position.set(150 + i * 400, 2980, Z + 184); l.visible = false; lights.push(l); }
  ws.lights = n => { lights.forEach((l, i) => { l.visible = i < n; }); ws.wake(); };
  for (const [z, d] of [[-21900, 0], [-23900, 1]]) { const p = [], n = 26; for (let i = 0; i <= n; i++) { const t = i / n; p.push(-5300 + t * 10600, 4180 - Math.sin(t * PI) * 330, z); } S.stroke(p, FINE); for (let i = 0; i < n; i++) { const x = (p[i * 3] + p[i * 3 + 3]) / 2, y = (p[i * 3 + 1] + p[i * 3 + 4]) / 2; S.geo(new THREE.ShapeGeometry(shape([[-120, 0], [120, 0], [0, -230]])), [x, y, z], [ZINC, PAPER, INK][(i + d) % 3], { cast: false, thr: 1, line: FINE, mat: print([ZINC, PAPER, INK][(i + d) % 3], { side: THREE.DoubleSide, amb: .6, glow: 1 }) }); } }
  // a chequered line on the floor where the bay starts
  S.sign(paint(1024, 64, g => { for (let i = 0; i < 32; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) g.fillRect(i * 32, j * 32, 32, 32); }), 5200, 325, 2750, 2.4, -21750, { r: [-PI / 2, 0, 0], recv: true, m: { amb: .5 } });
  return { hoops };
}
