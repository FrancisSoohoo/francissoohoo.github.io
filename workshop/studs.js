// Section 02, right: the head on the bench. Click the six nuts in the numbered order and the torque wrench does each one
// up until it clicks. The order and the 40 N·m are the page's own (js/studs.js, Fig. 004).
import * as THREE from 'three';
import { thing, paint, write, ext, shape, print, LINE, FINE, SOFT, HAIR, PAPER, INK, GREY, MID, RULE, PALE, ZINC, OAK, MONO } from './look.js';
import { clamp, easeInOut, reduced } from '../js/util.js';

const FAST = [[0, -.72], [0, .72], [-1.55, .72], [1.55, -.72], [-1.55, -.72], [1.55, .72]], BORE = [-.8, .8];
export const BENCH = { x: -1230, z: -12010, w: 1320, d: 640, h: 890 };

export function bench(b, w, d, h) { // a joiner's bench on a steel frame, with a vice and two drawers
  b.box(w, 70, d, 0, h - 35, 0, OAK, { m: { amb: .45 } }); for (let i = 1; i < 5; i++) b.stroke([-w / 2, h + 1, -d / 2 + d * i / 5, w / 2, h + 1, -d / 2 + d * i / 5], HAIR);
  for (const x of [-1, 1]) { for (const z of [-1, 1]) b.box(64, h - 70, 64, x * (w / 2 - 60), (h - 70) / 2, z * (d / 2 - 60), RULE); b.box(44, 44, d - 180, x * (w / 2 - 60), 220, 0, RULE, { line: FINE }); }
  b.box(w - 180, 30, d - 130, 0, 240, 0, PALE); b.box(w - 180, 60, 30, 0, h - 105, d / 2 - 60, RULE, { line: FINE });
}

export function buildStuds(ws) {
  const { x, z, w, d, h } = BENCH, S = ws.still, K = 250, at = new THREE.Group(); at.position.set(x - 60, h + 6, z + 60); at.scale.setScalar(K); ws.scene.add(at);
  S.at([x, 0, z], [0, 0, 0], b => { bench(b, w, d, h); b.box(980, 14, 520, -60, h + 7, 60, GREY, { line: FINE }); });
  ws.solid([x, h / 2, z], [w / 2, h / 2, d / 2]); ws.solid([x - 60, h + 70, z + 60], [470, 72, 240]);
  // the head: chamfered block, combustion chambers seen from above, stud tips through it
  thing(b => {
    b.box(3.6, .5, 1.85, 0, .25, 0, PAPER); b.box(3.3, .06, 1.6, 0, .53, 0, PALE, { line: FINE }); for (const p of BORE) { b.cyl(.6, .6, .05, p, .58, 0, PAPER, { n: 40 }); b.cyl(.2, .2, .14, p, .64, 0, INK, { n: 24 }); for (const [a, r] of [[.6, .2], [2.5, .2], [3.8, .17], [5.6, .17]]) b.ring(r, p + Math.cos(a) * .34, .608, Math.sin(a) * .34, FINE, 24, 'y'); }
    for (let i = 0; i < 9; i++) b.box(.08, .36, .05, -1.6 + i * .4, .22, .945, RULE, { line: 0 });
    FAST.forEach(([px, pz], i) => { b.cyl(.075, .075, .5, px, .72, pz, ZINC, { n: 14, m: { amb: .5, glow: 1 }, line: FINE }); for (let k = 0; k < 4; k++) b.ring(.077, px, .86 + k * .028, pz, FINE, 14, 'y'); b.cyl(.19, .19, .03, px, .575, pz, PAPER, { n: 24, line: FINE }); });
  }, at);
  S.at([x - 60, h + 6, z + 60], [0, 0, 0], b => { const t = paint(1440, 740, g => { FAST.forEach(([px, pz], i) => write(g, String(i + 1), 720 + px * 400 + (px ? -Math.sign(px) * 100 : 110), 370 + pz * 400 + (pz > 0 ? 10 : 34), 74, { w: 900, align: 'center' })); }, { bg: 'none' }); b.sign(t, 900, 462, 0, .562 * K + 1.4, 0, { r: [-Math.PI / 2, 0, 0], mat: print(0xffffff, { map: t, transparent: true, amb: .7, glow: 1 }) }); });
  const nuts = FAST.map(([px, pz], i) => { const g = thing(b => b.cyl(.155, .155, .15, 0, 0, 0, ZINC, { n: 6, m: { amb: .5, glow: 1 } }), at); g.position.set(px, .83, pz); return g; });
  // the wrench: socket down at its origin, handle along +x
  const wr = thing(b => { b.cyl(.2, .2, .34, 0, .12, 0, RULE, { n: 20 }); b.cyl(.13, .13, .2, 0, .38, 0, GREY, { n: 18 }); b.box(.5, .14, .2, .1, .4, 0, RULE); b.rod(.055, 2.1, 1.35, .4, 0, PAPER, { axis: 'x' }); b.rod(.1, .8, 2.7, .4, 0, INK, { axis: 'x' }); b.rod(.075, .22, 2.15, .4, 0, ZINC, { axis: 'x', m: { amb: .5, glow: 1 } }); }, at);
  const HOME = { p: new THREE.Vector3(-1.3, .13, 1.36), r: 0 }; wr.position.copy(HOME.p); wr.position.y = -.0;

  /* ---------- the little board that keeps score ---------- */
  const board = paint(900, 300, () => { }); S.box(500, 176, 26, x - 400, h + 330, z - 150, INK); S.box(30, 240, 30, x - 400, h + 120, z - 150, GREY, { line: FINE }); S.box(170, 14, 120, x - 400, h + 7, z - 150, GREY, { line: FINE }); S.sign(board, 480, 160, x - 400, h + 330, z - 136, { m: { amb: .8, glow: 1 } });
  let done = [], job = null, t = 0, say = 'Click the nuts in order, 1 to 6';
  const draw = () => board.userData.redraw((g, W, H) => { g.fillStyle = '#F2F2EE'; g.fillRect(0, 0, W, H); write(g, 'HEAD STUDS', 30, 70, 58, { w: 900, wide: 'extra-condensed' }); write(g, '40 N·m', W - 30, 68, 50, { w: 600, font: MONO, align: 'right' }); g.fillStyle = '#111'; g.fillRect(30, 88, W - 60, 5); for (let i = 0; i < 6; i++) { const cx = 90 + i * 144, n = done[i], ok = n === i; g.lineWidth = 6; g.beginPath(); g.arc(cx, 160, 44, 0, 7); g.fillStyle = n === undefined ? '#F2F2EE' : ok ? '#E3B505' : '#111'; g.fill(); g.strokeStyle = '#111'; g.stroke(); if (n !== undefined) write(g, String(n + 1), cx, 184, 66, { w: 900, align: 'center', color: ok ? '#111' : '#F2F2EE' }); } write(g, say, 30, 268, 40, { w: 700, max: W - 60 }); });
  const A = {
    nut(i) { if (job) return; if (done.length === 6) return A.reset(); if (done.includes(i)) return; job = { i, from: wr.position.clone(), r0: wr.rotation.y, clicks: 0 }; t = 0; ws.wake(); },
    reset() { done = []; nuts.forEach(n => { n.position.y = .83; n.rotation.y = 0; }); say = 'Click the nuts in order, 1 to 6'; job = { i: -1, from: wr.position.clone(), r0: wr.rotation.y }; t = 0; draw(); ws.wake(); },
    get done() { return done; },
  };
  const V = new THREE.Vector3(), B = new THREE.Vector3();
  A.step = dt => {
    if (!job) return false; t += dt * (reduced ? 6 : 1); const { i } = job; if (i < 0) { const e = easeInOut(clamp(t / .5, 0, 1)); wr.position.lerpVectors(job.from, V.copy(HOME.p).setY(0), e); wr.rotation.y = job.r0 * (1 - e); if (t >= .5) job = null; return true; }
    const [px, pz] = FAST[i], base = pz > 0 ? -1.15 : 1.15; B.set(px, .8, pz); // handle points towards you or away, clear of the others
    if (t < .45) { const e = easeInOut(t / .45); wr.position.lerpVectors(job.from, B, e); wr.position.y += Math.sin(e * Math.PI) * .9; wr.rotation.y = job.r0 + (base - job.r0) * e; }
    else if (t < 1.5) { const k = (t - .45) / 1.05, turn = k < .8 ? k / .8 : 1; wr.position.copy(B); wr.rotation.y = base - turn * .95; nuts[i].rotation.y = -turn * .95; nuts[i].position.y = .83 - .08 * turn; const c = Math.floor(turn * 7); if (c > job.clicks) { job.clicks = c; ws.tick?.(.35); } if (k > .8 && !job.done) { job.done = true; ws.tick?.(1); done.push(i); const inOrder = done.every((n, q) => n === q); say = done.length < 6 ? (inOrder ? `Click. ${done.length} of 6 at 40 N·m` : 'Out of order: the clamp goes on unevenly') : inOrder ? 'All six, from the middle out. Even clamp.' : 'Done, but out of order. Click a nut to undo.'; draw(); } }
    else { if (done.length === 6) { job = { i: -1, from: wr.position.clone(), r0: wr.rotation.y }; t = 0; } else job = null; }
    return true;
  };
  FAST.forEach(([px, pz], i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(.62, .6, .62)); m.visible = false; m.position.set(px, .8, pz); at.add(m); ws.hot(m, { uses: { spanner: { n: new THREE.Vector3(0, 1, 0), at: () => nuts[i].getWorldPosition(V), hint: 'Do it up by feel', turn: q => { if (!done.includes(i)) nuts[i].rotation.y = -q * 1.05; }, do: () => { ws.tick(.7); say = 'Tight by feel. But how tight? Use the torque wrench'; draw(); ws.wake(); } } }, hint: () => done.length === 6 ? 'Undo them all and start again' : done.includes(i) ? 'Done up already' : `Do up nut ${i + 1}`, click: () => A.nut(i) }); });
  ws.station({ id: 'studs', at: [x, h + 180, z], half: [w / 2 + 40, 320, d / 2 + 40], name: 'The engine head: go closer', p: [x - 60, h + 1010, z + 1010], t: [x - 60, h + 150, z + 10] }); draw(); return A;
}
