// A wall of gears that really mesh: teeth, sizes and speeds all follow from the number of teeth. Turn the big one by hand
// and the fan at the other end goes round 48 times for every turn. Every full turn rings the bell.
import * as THREE from 'three';
import { thing, paint, write, print, ext, shape, LINE, FINE, SOFT, PAPER, INK, GREY, RULE, PALE, ZINC, OAK } from './look.js';
import { clamp, reduced } from '../js/util.js';

const PI = Math.PI, TAU = PI * 2, MOD = 18; // the module: pitch diameter = MOD × teeth
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
function wheel(n, hub) { // a spur gear with straight-sided teeth, holes to take weight off, and a bore
  const R = MOD * n / 2, ro = R + MOD * .92, ri = R - MOD * 1.18, p = TAU / n, P = []; for (let i = 0; i < n; i++) for (const [a, r] of [[-.31, ri], [-.145, ro], [.145, ro], [.31, ri]]) P.push([Math.cos((i + a) * p) * r, Math.sin((i + a) * p) * r]);
  const s = shape(P); const k = n > 30 ? 6 : n > 16 ? 5 : 0, rr = (ri + hub) / 2, hr = (ri - hub) * .3; for (let i = 0; i < k; i++) { const a = (i + .5) / k * TAU, h = new THREE.Path(); h.absarc(Math.cos(a) * rr, Math.sin(a) * rr, hr, 0, TAU, true); s.holes.push(h); } return s;
}
export function buildGears(ws, at, ry) {
  const G = new THREE.Group(); G.position.set(...at); G.rotation.y = ry; ws.scene.add(G); G.updateMatrixWorld(true); const Y = 1500, S = ws.still, shafts = [];
  // [teeth, layer, colour] on each shaft; each next shaft is driven by the last gear of the one before
  const chain = [{ g: [[48, 0, PAPER]], x: -770, y: Y - 130 }, { g: [[12, 0, ZINC], [36, 1, GREY]], a: .5 }, { g: [[12, 1, INK], [40, 2, PAPER]], a: -.42 }, { g: [[10, 2, ZINC]], a: .72 }];
  chain.forEach((c, i) => { const o = { sp: 1, ph: 0 }; if (i) { const q = chain[i - 1], [na] = q.g[q.g.length - 1], [nb] = c.g[0], d = MOD * (na + nb) / 2, L = shafts[i - 1]; c.x = q.x + Math.cos(c.a) * d; c.y = q.y + Math.sin(c.a) * d; o.sp = -L.sp * na / nb; const f = na * (c.a - L.ph) / TAU, gap = .5 - (f - Math.floor(f)); o.ph = c.a + PI - gap * TAU / nb; } // a tooth of one meets a gap of the other
    o.g = new THREE.Group(); o.g.position.set(c.x, c.y, 0); G.add(o.g); thing(b => { c.g.forEach(([n, l, col]) => { const z = 62 + l * 46; b.geo(ext(wheel(n, n > 30 ? 74 : 30), 34), [0, 0, z], col, { line: LINE, thr: 25, m: { amb: col === ZINC ? .5 : .4, glow: col === ZINC ? 1 : 0 } }); if (n > 30) { b.cyl(64, 64, 42, 0, 0, z, col === PAPER ? ZINC : PAPER, { r: [PI / 2, 0, 0], n: 28, line: FINE, m: { amb: .5 } }); b.box(12, MOD * n * .15, 3, 0, MOD * n * .5 - MOD * 3.4, z + 18, INK, { line: 0 }); } }); b.cyl(15, 15, 60 + c.g[c.g.length - 1][1] * 46 + 40, 0, 0, 48 + c.g[c.g.length - 1][1] * 23, INK, { r: [PI / 2, 0, 0], n: 16, line: 0 }); }, o.g); shafts.push(o); });
  const [A] = shafts, D = shafts[3], cA = chain[0], cD = chain[3], RA = MOD * 24;
  // the handle on the big wheel, the pin that lifts the hammer, the fan
  thing(b => { b.at([Math.cos(-.9) * RA * .72, Math.sin(-.9) * RA * .72, 0], [0, 0, 0], q => { q.cyl(17, 17, 40, 0, 0, 96, INK, { r: [PI / 2, 0, 0], n: 14, line: FINE }); q.cyl(30, 34, 120, 0, 0, 170, ZINC, { r: [PI / 2, 0, 0], n: 20, m: { amb: .5, glow: 1 } }); }); b.cyl(14, 14, 60, Math.cos(1.2) * RA * .82, Math.sin(1.2) * RA * .82, 104, INK, { r: [PI / 2, 0, 0], n: 12, line: FINE }); }, A.g);
  const fan = new THREE.Group(); fan.position.z = 236; D.g.add(fan); thing(b => { for (let i = 0; i < 4; i++) b.at([0, 0, 0], [0, 0, i * PI / 2], q => q.geo(ext(shape([[-16, 24], [22, 24], [64, 176], [8, 196], [-40, 168]]), 5), [0, 0, 0], i % 2 ? PAPER : ZINC, { r: [0, .34, 0], line: LINE, m: { amb: .5 } })); b.cyl(32, 38, 34, 0, 0, 0, INK, { r: [PI / 2, 0, 0], n: 20, line: FINE }); }, fan);
  const blur = new THREE.Mesh(new THREE.RingGeometry(34, 190, 40), new THREE.MeshBasicMaterial({ color: 0x8C8C83, transparent: true, opacity: .38, depthWrite: false, side: THREE.DoubleSide })); blur.position.set(cD.x, cD.y, 238); blur.visible = false; G.add(blur);
  const bell = new THREE.Group(), BX = cA.x + 90, BYY = cA.y + RA + 190; bell.position.set(BX, BYY, 104); G.add(bell); thing(b => { b.cyl(24, 74, 84, 0, 0, 0, ZINC, { n: 26, m: { amb: .5, glow: 1 } }); b.cyl(76, 76, 9, 0, -44, 0, ZINC, { n: 26, line: FINE }); b.ball(14, 0, -56, 0, INK); b.cyl(9, 9, 30, 0, 54, 0, INK, { n: 10, line: 0 }); }, bell);
  S.at(at, [0, ry, 0], b => {
    b.box(2560, 1660, 26, 0, Y, 13, OAK, { m: { amb: .5 } }); b.box(2500, 1600, 6, 0, Y, 27, PAPER, { m: { amb: .8, glow: 1 } }); for (const x of [-1, 1]) for (const y of [-1, 1]) b.cyl(15, 15, 10, x * 1220, Y + y * 770, 32, ZINC, { r: [PI / 2, 0, 0], n: 6, line: FINE }); b.box(12, 120, 96, BX, BYY + 100, 62, INK, { line: FINE }); b.box(12, 12, 90, BX, BYY + 70, 90, INK, { line: 0 });
    b.sign(paint(1500, 900, (g, w) => { write(g, '1 turn here', 40, 150, 150, { w: 900, wide: 'extra-condensed' }); write(g, '= 48 there', 40, 300, 150, { w: 900, wide: 'extra-condensed' }); write(g, '呢度轉一個圈，嗰度轉四十八個', 44, 390, 58, { w: 800, max: w - 80 }); g.fillRect(44, 430, 640, 8); write(g, '48 ÷ 12   ×   36 ÷ 12   ×   40 ÷ 10', 44, 510, 58, { w: 750, max: w - 80 }); write(g, 'Drag the yellow handle round', 44, 640, 62, { w: 850 }); write(g, '捉住黃色手柄，轉佢', 44, 715, 54, { w: 800, color: '#47473F' }); }, { bg: 'none' }), 800, 480, 815, Y - 500, 31, { m: { transparent: true, amb: .9, glow: 1 } });
    chain.forEach((c, i) => c.g.forEach(([n], j) => { if (n < 30) return; const t = paint(200, 90, g => write(g, `${n} T`, 100, 66, 64, { w: 900, wide: 'condensed', align: 'center' }), { bg: 'none' }); b.sign(t, 120, 54, c.x, i ? c.y - MOD * n / 2 - 62 : c.y - MOD * n / 2 - 62, 31, { m: { transparent: true, amb: .8 } }); }));
  });
  ws.solid([at[0], Y, at[2] + Math.cos(ry) * 60], [1280, 830, 60]); ws.station({ id: 'gears', bar: '', at: [at[0], Y, at[2] + Math.cos(ry) * 130], half: [1290, 840, 200], name: 'The gear wall: go closer', p: [at[0], Y + 40, at[2] + Math.cos(ry) * 2350], t: [at[0], Y - 20, at[2]] });
  let th = 0, w = 0, held = null, want = 0, turns = 0, ding = 0, last = 0; const V = new THREE.Vector3(), pl = new THREE.Plane(), N = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); pl.setFromNormalAndCoplanarPoint(N, V.set(...at).addScaledVector(N, 110));
  const angle = ray => { if (!ray.intersectPlane(pl, V)) return null; G.worldToLocal(V); return Math.atan2(V.y - cA.y, V.x - cA.x); };
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(RA + 16, RA + 16, 190, 24).rotateX(PI / 2)); disc.visible = false; disc.position.set(cA.x, cA.y, 130); G.add(disc);
  ws.hot(disc, { hint: 'Drag it round, or click to give it a push', grab(h) { held = null; want = th; V.copy(h.point); G.worldToLocal(V); held = Math.atan2(V.y - cA.y, V.x - cA.x); ws.wake(); }, move(dx, dy, ray) { const a = angle(ray); if (a === null || held === null) return; want += wrap(a - held); held = a; ws.wake(); }, drop() { held = null; }, click() { w = clamp(w + (w < 0 ? -2.4 : 2.4), -6, 6); ws.snd.bump(.2, 1.7, 1600); ws.wake(); } });
  const fanHot = new THREE.Mesh(new THREE.BoxGeometry(400, 400, 60)); fanHot.visible = false; fanHot.position.set(cD.x, cD.y, 236); G.add(fanHot); ws.hot(fanHot, { hint: 'The fast end. Turn the big wheel to drive it', click() { w = clamp(w + .5, -6, 6); ws.snd.bump(.1, 2.6, 2400); ws.wake(); } });
  const setAll = () => { for (const s of shafts) s.g.rotation.z = s.ph + th * s.sp; }; setAll();
  return dt => {
    if (held !== null) { const v = clamp((want - th) / Math.max(dt, .008) * .45, -7, 7); w += (v - w) * (1 - Math.exp(-dt * 26)); } else w *= Math.exp(-dt * (reduced ? 3 : .42)); if (Math.abs(w) < .012 && held === null) { w = 0; if (ding < .01) return false; }
    const was = th; th += w * dt; setAll(); const f = Math.abs(w * D.sp); blur.visible = f > 60; fan.visible = f < 95; const k = Math.floor((th + 1.2 - PI / 2) / TAU); if (k !== turns) { turns = k; ding = 1; ws.snd.clink('plate', .5); ws.snd.clink('bolt', .25); } ding *= Math.exp(-dt * 3.2); bell.rotation.z = Math.sin(ding * 26) * ding * .3;
    last += Math.abs(th - was) * 48 / TAU; if (last > 1) { last %= 1; ws.snd.tick(clamp(.05 + Math.abs(w) * .03, .05, .2)); } return true;
  };
}
