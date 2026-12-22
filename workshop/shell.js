// The building: street front with the half-glazed door, one long hall, four partitions that make you weave through it, roof, windows, exit.
// x is left/right, y up, z runs from the street (positive) to the exit (negative). Everything in mm.
import * as THREE from 'three';
import { Build, thing, print, flat, paint, write, dotsOn, ext, shape, raw, LINE, FINE, SOFT, HAIR, PAPER, INK, GREY, MID, RULE, PALE, ZINC, MONO, SEAL } from './look.js';

export const HALL = { x: 5500, back: -27500, eave: 4700, ridge: 6150 };
export const DOOR = { x: 1200, w: 960, h: 2100 };
export const EXIT = { x: 3900, w: 1000, h: 2100 };
// partitions: x from-to and the z of the face you see as you come
export const WALLS = [
  { no: '01', en: 'Engineer', zh: '工程師', x0: 300, x1: 5500, z: -7400 },
  { no: '02', en: 'Powertrain', zh: '動力總成', x0: -5500, x1: 0, z: -12400, tx: -3050 },
  { no: '03', en: 'Data', zh: '數據', x0: 0, x1: 5500, z: -17400 },
  { no: '04', en: 'Design', zh: '設計', x0: -5500, x1: 0, z: -21400 },
];
export const WALL_H = 2950;
const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(8128);

export function skyline(w, h) { // the harbour outside the windows, drawn once and shared
  return paint(w, h, g => {
    const hill = (base, amp, tone, seed) => { const y = x => base - amp * (.55 + .3 * Math.sin(x * .0031 + seed) + .18 * Math.sin(x * .0087 + seed * 2.3) + .05 * Math.sin(x * .031 + seed)); g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, y(x)); g.lineTo(w, h); g.closePath(); g.fillStyle = '#F2F2EE'; g.fill(); g.save(); g.clip(); dotsOn(g, 0, base - amp, w, h, t => tone * (1 - t * .5), 8); g.restore(); g.lineWidth = 2.5; g.stroke(); };
    dotsOn(g, 0, 0, w, h * .5, t => .045 * (1 - t), 12); g.lineWidth = 2;
    for (const [x, y, s] of [[260, 90, 1], [980, 60, 1.3], [1650, 120, .9], [2500, 70, 1.2], [3300, 100, 1], [3850, 60, .8]]) { g.beginPath(); for (const [a, b, r] of [[-60, 0, 26], [-22, -18, 34], [26, -10, 30], [64, 4, 20]]) { g.moveTo(x + (a + r) * s, y + b * s); g.arc(x + a * s, y + b * s, r * s, 0, Math.PI, true); } g.moveTo(x - 90 * s, y + 2); g.lineTo(x + 92 * s, y + 2); g.stroke(); }
    hill(h * .62, h * .36, .16, 1.2); hill(h * .74, h * .22, .3, 4.1);
    let x = -20; while (x < w) {
      const bw = 34 + rnd() * 62, bh = h * (.16 + rnd() * .42), y = h * .9 - bh, k = rnd(); g.fillStyle = k > .82 ? '#111' : k > .74 ? '#E3B505' : '#F2F2EE'; g.fillRect(x, y, bw, bh); g.lineWidth = 2.5; g.strokeStyle = '#111'; g.strokeRect(x, y, bw, bh);
      if (k <= .74) { dotsOn(g, x + bw * .66, y, bw * .34, bh, () => .3, 7); g.lineWidth = 1.2; g.beginPath(); const st = 9 + rnd() * 7; for (let q = y + 9; q < y + bh - 6; q += st) { g.moveTo(x + 6, q); g.lineTo(x + bw * .6, q); } g.stroke(); if (rnd() > .5) { g.fillStyle = '#E3B505'; for (let i = 0; i < 4; i++) g.fillRect(x + 7 + rnd() * bw * .4, y + 10 + rnd() * (bh - 24), 7, 5); } }
      else if (k > .82) { g.fillStyle = '#F2F2EE'; for (let q = y + 10; q < y + bh - 8; q += 11) for (let u = x + 7; u < x + bw - 6; u += 11) if (rnd() > .35) g.fillRect(u, q, 5, 5); }
      if (rnd() > .7) { g.beginPath(); g.moveTo(x + bw / 2, y); g.lineTo(x + bw / 2, y - 26 - rnd() * 30); g.stroke(); }
      x += bw + (rnd() > .7 ? 14 : -4);
    }
    g.fillStyle = '#F2F2EE'; g.fillRect(0, h * .9, w, h * .1); g.lineWidth = 3; g.beginPath(); g.moveTo(0, h * .9); g.lineTo(w, h * .9); g.stroke(); g.lineWidth = 1.4; g.beginPath(); for (let i = 0; i < 260; i++) { const a = rnd() * w, b = h * (.915 + rnd() * .08), l = 14 + rnd() * 50; g.moveTo(a, b); g.lineTo(a + l, b); } g.stroke();
    for (const bx of [620, 2050, 3480]) { g.fillStyle = '#111'; g.beginPath(); g.moveTo(bx, h * .925); g.lineTo(bx + 120, h * .925); g.lineTo(bx + 104, h * .955); g.lineTo(bx + 14, h * .955); g.fill(); g.fillStyle = '#E3B505'; g.fillRect(bx + 30, h * .9, 58, h * .025); g.strokeRect(bx + 30, h * .9, 58, h * .025); }
  });
}

export function buildShell(scene, line) {
  const S = new Build(7000), out = { hot: [], solids: [] };
  const X = HALL.x, Z = HALL.back, L = -Z;
  /* ---------- floor ---------- */
  S.line = 0;
  S.box(X * 2 + 480, 60, L + 240, 0, -30, Z / 2, 0xEAEAE4, { cast: false, m: { amb: .36 } });
  for (let z = -2500; z > Z; z -= 2500) S.stroke([-X, 1, z, X, 1, z], SOFT); for (const x of [-2750, 0, 2750]) S.stroke([x, 1, 0, x, 1, Z], SOFT);
  // the line you follow: yellow paint with worn edges, and a numeral where each stop is
  { const P = [], N = [], I = [], pts = line.getSpacedPoints(420), t = new THREE.Vector3(); pts.forEach((p, i) => { t.copy(pts[Math.min(i + 1, pts.length - 1)]).sub(pts[Math.max(0, i - 1)]).setY(0).normalize(); for (const s of [-1, 1]) { P.push(p.x - t.z * 48 * s, 2.5, p.z + t.x * 48 * s); N.push(0, 1, 0); } if (i) { const k = i * 2; I.push(k - 2, k - 1, k, k - 1, k + 1, k); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I);
    const m = new THREE.Mesh(g, print(ZINC, { amb: .5, glow: 1, side: THREE.DoubleSide })); m.receiveShadow = true; scene.add(m); }

  /* ---------- the four walls ---------- */
  const wall = 0xEFEFEA;
  // street front, with openings for the door and the shutter
  S.cast = false;
  const dx0 = DOOR.x - DOOR.w / 2 - 60, dx1 = DOOR.x + DOOR.w / 2 + 60, dh = DOOR.h + 60, sx0 = 3050, sx1 = 5450, sh = 2700, F = 7000;
  S.box(F + dx0, F, 240, (-F + dx0) / 2, F / 2, -120, wall); S.box(dx1 - dx0, F - dh, 240, DOOR.x, (F + dh) / 2, -120, wall); S.box(sx0 - dx1, F, 240, (dx1 + sx0) / 2, F / 2, -120, wall); S.box(sx1 - sx0, F - sh, 240, (sx0 + sx1) / 2, (F + sh) / 2, -120, wall); S.box(F - sx1, F, 240, (F + sx1) / 2, F / 2, -120, wall);
  // side walls: painted dado below, brick-free plaster above, windows let into them
  S.cast = false;
  for (const s of [-1, 1]) {
    S.box(120, HALL.eave, L, s * (X + 60), HALL.eave / 2, Z / 2, wall, { m: { amb: .74 } }); S.box(14, 1100, L, s * (X - 7), 550, Z / 2, PALE, { m: { amb: .56 } }); S.stroke([s * (X - 15), 1100, 0, s * (X - 15), 1100, Z], LINE); S.box(26, 120, L, s * (X - 13), 60, Z / 2, GREY);
  }
  // exit wall
  const ex0 = EXIT.x - EXIT.w / 2 - 60, ex1 = EXIT.x + EXIT.w / 2 + 60, eh = EXIT.h + 60;
  S.box(X + ex0, HALL.ridge, 200, (-X + ex0) / 2, HALL.ridge / 2, Z - 100, wall); S.box(ex1 - ex0, HALL.ridge - eh, 200, EXIT.x, (HALL.ridge + eh) / 2, Z - 100, wall); S.box(X - ex1, HALL.ridge, 200, (X + ex1) / 2, HALL.ridge / 2, Z - 100, wall);
  S.box(X + ex0, 120, 26, (-X + ex0) / 2, 60, Z + 13, GREY);

  S.cast = true;
  /* ---------- partitions ---------- */
  S.line = LINE;
  for (const w of WALLS) {
    const W = w.x1 - w.x0, cx = (w.x0 + w.x1) / 2, free = w.x0 > -X ? w.x0 : w.x1, d = free === w.x0 ? 1 : -1;
    S.box(W, WALL_H, 150, cx, WALL_H / 2, w.z - 75, PAPER, { m: { amb: .5 } }); S.box(W + 40, 46, 190, cx, WALL_H + 23, w.z - 75, INK, { line: 0 }); S.box(W, 110, 20, cx, 55, w.z + 10, GREY, { line: FINE }); S.box(W, 110, 20, cx, 55, w.z - 160, GREY, { line: FINE });
    // steel post at the free end, bolted down
    S.box(90, WALL_H + 260, 190, free - d * 45, (WALL_H + 260) / 2, w.z - 75, ZINC, { m: { amb: .4 } }); S.box(240, 16, 320, free - d * 45, 8, w.z - 75, GREY, { line: FINE }); for (const a of [-1, 1]) for (const b of [-1, 1]) S.cyl(13, 13, 14, free - d * 45 + a * 92, 22, w.z - 75 + b * 128, PAPER, { n: 6, line: FINE });
    // section name painted on the wall
    const tex = paint(2048, 384, g => { const a = write(g, w.no, 6, 318, 430, { w: 900, wide: 'extra-condensed' }); g.fillStyle = '#E3B505'; g.fillRect(a + 44, 16, 20, 304); write(g, w.en, a + 96, 186, 214, { w: 850, wide: 'extra-condensed' }); write(g, w.zh, a + 100, 316, 104, { w: 900, track: 14 }); });
    const sw = 2900, sx = w.tx ?? w.x0 + 310; S.sign(tex, sw, sw * 384 / 2048, sx + sw / 2, WALL_H - 390, w.z + 1.5, { m: { amb: .5 }, recv: true });
  }

  /* ---------- steel and roof ---------- */
  const bay = 3500, H = HALL.eave, R = HALL.ridge, slope = Math.atan2(R - H, X), run = Math.hypot(X, R - H);
  S.cast = false;
  for (let z = -1700; z > Z + 400; z -= bay) {
    for (const s of [-1, 1]) { S.box(190, H, 26, s * (X - 110), H / 2, z - 92, RULE); S.box(190, H, 26, s * (X - 110), H / 2, z + 92, RULE); S.box(24, H, 160, s * (X - 110), H / 2, z, RULE, { line: 0 }); S.box(300, 20, 300, s * (X - 130), 10, z, GREY, { line: FINE }); }
    S.box(X * 2 - 220, 110, 70, 0, H - 60, z, RULE); S.line = FINE;
    for (const s of [-1, 1]) { S.geo(boxG(run, 110, 70), [s * X / 2, (H + R) / 2 - 60, z], RULE, { r: [0, 0, -s * slope] }); for (let i = 1; i < 5; i++) { const xa = s * X * (1 - i / 5), ha = (R - H) * i / 5; S.box(46, ha, 46, xa, H + ha / 2 - 60, z, RULE); const xb = s * X * (1 - (i - 1) / 5), hb = ha, len = Math.hypot(xb - xa, hb); S.geo(boxG(40, len, 40), [(xa + xb) / 2, H + hb / 2 - 60, z], RULE, { r: [0, 0, Math.atan2(-(xa - xb), hb) + 0] }); } }
    S.box(46, R - H, 46, 0, (H + R) / 2 - 60, z, RULE); S.line = LINE;
  }
  for (const s of [-1, 1]) {
    for (const f of [.02, .34, .66, .98]) S.box(60, 90, L - 40, s * X * (1 - f), H + (R - H) * f + 40, Z / 2 - 20, RULE, { line: FINE });
    let i = 0; for (let z = -bay / 2 - 40; z > Z - bay; z -= bay, i++) for (const [f0, f1, sky] of [[0, .34, 0], [.34, .98, 1], [.98, 1.02, 0]]) {
      const c = (f0 + f1) / 2, g = new THREE.PlaneGeometry(run * (f1 - f0), bay); g.rotateX(Math.PI / 2); // facing down
      S.geo(g, [s * X * (1 - c), H + (R - H) * c + 95, z], sky ? 0xFFFFFF : PALE, { r: [0, 0, -s * slope], cast: false, recv: false, line: 0, mat: sky ? SKY : print(RULE, { amb: .42 }) });
      if (sky) for (let k = 1; k < 5; k++) { const q = f0 + (f1 - f0) * k / 5; S.stroke([s * X * (1 - q), H + (R - H) * q + 90, z - bay / 2, s * X * (1 - q), H + (R - H) * q + 90, z + bay / 2], SOFT); }
    }
  }
  // gable ends above the eaves
  for (const z of [Z + 1, -241]) S.geo(new THREE.ShapeGeometry(shape([[-X, 0], [X, 0], [0, R - H]])), [0, H, z], wall, { line: 0, cast: false, mat: print(wall, { side: THREE.DoubleSide }) });

  /* ---------- windows: harbour one side, hills the other ---------- */
  const sky = skyline(4096, 640), skyM = print(0xffffff, { map: sky, amb: .92 }); let wi = 0;
  for (const s of [-1, 1]) for (let z = -3450; z > Z + 1500; z -= bay, wi++) {
    const w = 2500, y0 = 2420, h = 1720, g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv, u0 = ((wi * .131 + (s > 0 ? .07 : 0)) % .84); for (let i = 0; i < 4; i++) uv.setX(i, u0 + uv.getX(i) * .155);
    S.at([s * (X - 1), y0 + h / 2, z], [0, -s * Math.PI / 2, 0], b => {
      b.geo(g, [0, 0, -26 + 27.5], 0, { mat: skyM, line: 0, cast: false, recv: false });
      b.box(w + 160, 70, 70, 0, h / 2 + 30, 20, PAPER); b.box(w + 220, 50, 170, 0, -h / 2 - 25, 60, PAPER); for (const k of [-1, 1]) b.box(70, h, 70, k * (w / 2 + 30), 0, 20, PAPER);
      b.line = FINE; for (let i = 1; i < 5; i++) b.box(26, h, 34, -w / 2 + w * i / 5, 0, 16, PAPER); for (let i = 1; i < 3; i++) b.box(w, 26, 34, 0, -h / 2 + h * i / 3, 16, PAPER); b.line = LINE;
    });
  }

  S.cast = true;
  street(S, sx0, sx1, sh, out); exitDoor(S, scene, out);
  S.done(scene);
  out.door = frontDoor(scene, S); S.done(scene);
  return out;
}
const boxG = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const SKY = print(0xFFFFFF, { amb: 1 });

/* ---------- the street front ---------- */
function street(S, sx0, sx1, sh, out) {
  S.box(24000, 60, 9000, 0, -30, 4500, 0xEDEDE7, { cast: false, line: 0, m: { amb: .36 } });
  for (let x = -7200; x < 7400; x += 600) S.stroke([x, 1, 0, x, 1, 1900], SOFT); for (const z of [600, 1200]) S.stroke([-7200, 1, z, 7200, 1, z], SOFT); S.box(14600, 24, 150, 0, 12, 1975, PALE); for (let x = -7000; x < 7200; x += 900) S.stroke([x, 25, 1900, x, 25, 2050], FINE);
  // base course, and bricks showing through the plaster here and there
  S.box(7000 + DOOR.x - 540, 260, 34, (-7000 + DOOR.x - 540) / 2, 130, 17, PALE); S.box(sx0 - DOOR.x - 540, 260, 34, (sx0 + DOOR.x + 540) / 2, 130, 17, PALE);
  S.line = FINE; const patch = (cx, cy, n) => { for (let i = 0; i < n; i++) { const r = Math.round((rnd() + rnd() - 1) * 4), c = Math.round((rnd() + rnd() - 1) * 3); const x = cx + c * 232 + (r % 2 ? 116 : 0), y = cy + r * 78; S.stroke([x, y, 1, x + 218, y, 1, x + 218, y + 66, 1, x, y + 66, 1], FINE, true); } };
  patch(-5200, 1950, 14); patch(-3300, 470, 9); patch(2350, 700, 9); patch(-300, 520, 7); patch(2480, 2350, 8); S.line = LINE;
  // fascia: the name of the place
  const name = paint(4096, 440, (g, w, h) => { g.fillStyle = '#111'; g.fillRect(0, 0, w, h); const a = write(g, 'SOO-HOO', 70, 372, 440, { w: 900, wide: 'extra-condensed', color: '#F2F2EE' }); const b = write(g, '司徒', a + 130, 350, 330, { w: 900, color: '#E3B505' }); g.fillStyle = '#F2F2EE'; g.fillRect(a + b + 210, 90, 8, 260); write(g, 'DESIGN ENGINEER', a + b + 270, 200, 128, { w: 800, wide: 'condensed', color: '#F2F2EE', track: 4 }); write(g, '設計工程師', a + b + 270, 336, 104, { w: 800, color: '#F2F2EE', track: 24 }); }, { bg: '#111111' });
  S.box(8300, 760, 130, -100, 3140, 65, INK, { cast: false }); S.sign(name, 6700, 720, -650, 3140, 131, { m: { amb: 1, glow: 1 } }); S.box(8420, 40, 230, -100, 3540, 115, PALE, { cast: false }); S.box(8420, 34, 190, -100, 2745, 95, PALE, { cast: false });
  for (const x of [-3300, -1100, 1100, 3300]) { S.rod(11, 330, x, 3700, 330, GREY, { axis: 'z', line: FINE }); S.rod(11, 150, x, 3625, 160, GREY, { line: FINE }); S.cyl(34, 95, 90, x, 3660, 480, INK, { line: FINE }); }
  // roller shutter
  S.box(sx1 - sx0, 2300, 30, (sx0 + sx1) / 2, 1550, -90, PALE, { line: 0 }); for (let y = 420; y < sh; y += 92) S.stroke([sx0, y, -74, sx1, y, -74], y % 184 ? FINE : LINE); S.box(sx1 - sx0, 60, 60, (sx0 + sx1) / 2, 400, -90, ZINC); for (const x of [sx0 - 20, sx1 + 20]) S.box(70, sh, 60, x, sh / 2, 20, RULE);
  S.box(sx1 - sx0, 360, 20, (sx0 + sx1) / 2, 180, -200, INK, { line: 0 });
  // door frame, plaque, letterbox, lamp, bell
  const { x, w, h } = DOOR; for (const s of [-1, 1]) S.box(80, h + 80, 200, x + s * (w / 2 + 40), (h + 80) / 2, -70, INK, { line: 0 }); S.box(w + 160, 80, 200, x, h + 40, -70, INK, { line: 0 }); S.box(w + 300, 34, 330, x, 17, 130, PALE);
  S.sign(paint(512, 300, g => { g.lineWidth = 14; g.strokeRect(12, 12, 488, 276); write(g, 'YEAR 1', 256, 158, 150, { w: 900, wide: 'extra-condensed', align: 'center' }); write(g, '一年級', 256, 252, 74, { w: 900, align: 'center', track: 12 }); }, { bg: '#E3B505' }), 380, 223, x + 860, 1760, 16, { m: { amb: .8, glow: 1 } }); S.box(396, 238, 14, x + 860, 1760, 7, INK);
  S.box(300, 210, 80, x + 860, 1180, 40, INK); S.box(210, 22, 6, x + 860, 1230, 83, PAPER, { line: FINE }); S.box(70, 100, 26, x + 640, 1330, 13, PALE); S.cyl(17, 17, 14, x + 640, 1345, 30, ZINC, { r: [Math.PI / 2, 0, 0] });
  // hanging street sign on a bracket, Hong Kong fashion
  S.box(40, 40, 900, 2700, 2560, 450, GREY, { line: FINE }); const vs = paint(300, 900, g => { g.lineWidth = 16; g.strokeRect(14, 14, 272, 872); write(g, '司', 150, 300, 220, { w: 900, align: 'center', font: SEAL }); write(g, '徒', 150, 560, 220, { w: 900, align: 'center', font: SEAL }); g.fillRect(40, 640, 220, 6); write(g, '工', 150, 790, 120, { w: 900, align: 'center', font: SEAL }); }, { bg: '#E3B505' });
  S.box(90, 1180, 400, 2700, 1930, 600, INK); for (const s of [-1, 1]) S.sign(vs, 372, 1116, 2700 + s * 46.5, 1930, 600, { r: [0, s * Math.PI / 2, 0], m: { amb: .85, glow: 1 } });
  // mat, bollards, downpipe, plants in pots
  S.box(1050, 16, 560, x, 42, 340, GREY, { line: LINE }); S.sign(paint(512, 260, g => { g.fillStyle = '#F2F2EE'; g.lineWidth = 8; g.strokeStyle = '#F2F2EE'; g.strokeRect(18, 18, 476, 224); write(g, '歡迎', 256, 172, 130, { w: 900, align: 'center', color: '#F2F2EE', track: 24 }); }, { bg: '#47473F' }), 1000, 510, x, 50.5, 340, { r: [-Math.PI / 2, 0, 0], recv: true, m: { amb: .5 } });
  S.rod(48, 5600, -4650, 2800, 60, RULE); for (const y of [900, 2300]) S.box(150, 40, 90, -4650, y, 40, GREY, { line: FINE });
  for (const [px, pz, k] of [[330, 330, 1], [2150, 300, .8]]) plant(S, px, 0, pz, k); 
}
// a potted rubber plant: leaves are folded cards, so they read as ink drawings
export function plant(S, x, y, z, k = 1, n = 13) {
  S.at([x, y, z], [0, rnd() * 6, 0], b => {
    b.cyl(150 * k, 112 * k, 260 * k, 0, 130 * k, 0, PAPER); b.cyl(162 * k, 162 * k, 36 * k, 0, 262 * k, 0, PAPER, { line: FINE }); b.cyl(140 * k, 140 * k, 6, 0, 272 * k, 0, GREY, { line: 0 });
    for (let i = 0; i < n; i++) {
      const a = i * 2.399, t = i / n, hgt = (330 + t * 620) * k, out = (170 - t * 70) * k, len = (330 - t * 90) * k, tilt = .9 - t * .75;
      b.stroke([0, 270 * k, 0, Math.cos(a) * out * .3, hgt * .7, Math.sin(a) * out * .3, Math.cos(a) * out, hgt, Math.sin(a) * out], FINE);
      b.at([Math.cos(a) * out, hgt, Math.sin(a) * out], [0, -a, 0], c => { const g = leaf(len, len * .36); c.geo(g, [0, 0, 0], i % 4 === 2 ? RULE : PAPER, { r: [0, 0, tilt], mat: LEAF[i % 4 === 2 ? 1 : 0], line: FINE, thr: 1 }); });
    }
  });
}
const LEAF = [print(PAPER, { side: THREE.DoubleSide, amb: .2 }), print(RULE, { side: THREE.DoubleSide, amb: .15 })];
function leaf(L, W) { const P = [], I = [], n = 6; for (let i = 0; i <= n; i++) { const t = i / n, w = Math.sin(Math.PI * Math.pow(t, .8)) * W / 2, x = t * L, y = -t * t * L * .35; P.push(x, y + w * .35, -w, x, y, 0, x, y + w * .35, w); if (i) { const k = i * 3; for (const j of [0, 1]) I.push(k - 3 + j, k - 2 + j, k + j, k - 2 + j, k + 1 + j, k + j); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; }

/* ---------- front door: half glass, so you can see in ---------- */
const GLASS = flat(0xFFFFFF, { transparent: true, opacity: .16, depthWrite: false, side: THREE.DoubleSide });
function doorLeaf(w, h, face, glassY) { // built from the hinge at x = 0
  const st = 130, g0 = glassY, g1 = h - 170;
  return thing(b => {
    const c = (a, o) => ({ m: { amb: .45 }, ...o }); b.line = LINE;
    b.box(st, h, 46, st / 2, h / 2, 0, face, c()); b.box(st, h, 46, w - st / 2, h / 2, 0, face, c()); b.box(w - st * 2, g0, 46, w / 2, g0 / 2, 0, face, c()); b.box(w - st * 2, h - g1, 46, w / 2, (h + g1) / 2, 0, face, c());
    b.line = FINE; for (const z of [24, -24]) { b.box(w - st * 2 - 90, g0 - 420, 6, w / 2, g0 / 2 + 130, z, face, c()); b.box(w - 110, 230, 5, w / 2, 135, z, RULE); for (const [x, y] of [[80, 40], [w - 80, 40], [80, 230], [w - 80, 230]]) b.cyl(7, 7, 4, x, y, z + Math.sign(z) * 4, INK, { r: [Math.PI / 2, 0, 0], line: 0 });
      b.box(62, 250, 8, w - 66, 1010, z, INK); b.rod(12, 150, w - 118, 1060, z * 2.6, INK, { axis: 'x' }); b.rod(10, 44, w - 58, 1060, z * 1.8, INK, { axis: 'z' }); b.cyl(13, 13, 6, w - 66, 930, z + Math.sign(z) * 6, ZINC, { r: [Math.PI / 2, 0, 0] });
      b.box(w - st * 2 + 24, 18, 12, w / 2, g0, z, INK, { line: 0 }); b.box(w - st * 2 + 24, 18, 12, w / 2, g1, z, INK, { line: 0 }); for (const x of [st, w - st]) b.box(18, g1 - g0, 12, x, (g0 + g1) / 2, z, INK, { line: 0 }); }
    b.geo(new THREE.PlaneGeometry(w - st * 2, g1 - g0), [w / 2, (g0 + g1) / 2, 0], 0, { mat: GLASS, line: 0, cast: false, recv: false });
    const gx = w - st * 2, gy = g1 - g0; b.stroke([st + gx * .62, g1 - gy * .06, 8, st + gx * .3, g1 - gy * .5, 8], SOFT); b.stroke([st + gx * .74, g1 - gy * .06, 8, st + gx * .34, g1 - gy * .6, 8], SOFT); b.stroke([st + gx * .8, g1 - gy * .08, 8, st + gx * .62, g1 - gy * .33, 8], SOFT);
    b.box(300, 60, 60, 190, h - 60, -56, GREY); // the closer, inside
  });
}
function frontDoor(scene, S) {
  const { x, w, h } = DOOR, pivot = new THREE.Group(); pivot.position.set(x - w / 2, 0, -60); const leafG = doorLeaf(w - 8, h - 6, ZINC, 1060); leafG.position.set(4, 4, 0); pivot.add(leafG); scene.add(pivot);
  // "open" card on a string, on the inside of the glass
  const card = thing(b => { b.box(270, 160, 5, 0, -120, 0, PAPER); const t = paint(540, 320, g => { g.lineWidth = 10; g.strokeRect(14, 14, 512, 292); write(g, 'OPEN', 270, 170, 170, { w: 900, wide: 'extra-condensed', align: 'center' }); write(g, '歡迎參觀', 270, 270, 76, { w: 900, align: 'center', track: 10 }); }); for (const s of [1, -1]) b.sign(t, 264, 154, 0, -120, s * 3.4, { r: [0, s > 0 ? 0 : Math.PI, 0], m: { amb: .8 } }); b.stroke([-110, -40, 0, 0, 0, 0, 110, -40, 0], FINE); }, leafG);
  card.position.set(w / 2 - 130, 1330, 14); card.scale.setScalar(.8);
  const pick = new THREE.Mesh(new THREE.BoxGeometry(w, h, 80), flat(INK)); pick.visible = false; pick.position.set(w / 2, h / 2, 0); pivot.add(pick);
  return { pivot, card, pick, open: 0, set(k) { this.open = k; pivot.rotation.y = k * 1.72; } };
}

/* ---------- exit, to Year 2 ---------- */
function exitDoor(S, scene, out) {
  const { x, w, h } = EXIT, z = HALL.back, s = -1; for (const k of [-1, 1]) S.box(80, h + 80, 240, x + k * (w / 2 + 40), (h + 80) / 2, z - 90, INK, { line: 0 }); S.box(w + 160, 80, 240, x, h + 40, z - 90, INK, { line: 0 });
  const t = paint(900, 300, g => { write(g, 'EXIT', 60, 226, 230, { w: 900, wide: 'condensed' }); write(g, '出口', 500, 214, 170, { w: 900, track: 6 }); }, { bg: '#E3B505' }); S.box(900, 310, 110, x, h + 330, z + 55, INK); S.sign(t, 860, 280, x, h + 330, z + 111, { m: { amb: 1, glow: 1 } });
  // the passage behind it: dark, because Year 2 is
  S.box(w + 700, 60, 2600, x, -30, z - 1500, INK, { line: 0, m: { amb: .2 } }); S.box(120, 3000, 2600, x - w / 2 - 350, 1500, z - 1500, INK, { line: 0 }); S.box(120, 3000, 2600, x + w / 2 + 350, 1500, z - 1500, INK, { line: 0 }); S.box(w + 700, 60, 2600, x, 2700, z - 1500, INK, { line: 0 }); S.box(w + 700, 3000, 60, x, 1500, z - 2800, INK, { line: 0 });
  const pivot = new THREE.Group(); pivot.position.set(x - w / 2, 0, z - 40); const l = doorLeaf(w - 8, h - 6, PAPER, 1060); l.position.set(4, 4, 0); pivot.add(l); scene.add(pivot);
  const y2 = paint(512, 200, g => { write(g, 'YEAR 2', 256, 118, 130, { w: 900, wide: 'extra-condensed', align: 'center' }); write(g, '二年級', 256, 184, 54, { w: 900, align: 'center', track: 10 }); }); thing(b => b.sign(y2, 420, 164, w / 2, 760, 28, { m: { amb: .5 } }), l);
  const pick = new THREE.Mesh(new THREE.BoxGeometry(w, h, 80), flat(INK)); pick.visible = false; pick.position.set(w / 2, h / 2, 0); pivot.add(pick);
  out.exit = { pivot, pick, open: 0, set(k) { this.open = k; pivot.rotation.y = k * 1.7; } };
}
