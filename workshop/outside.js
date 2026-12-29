// What is outside the windows, in three dimensions: a street of Hong Kong flats on the right, the harbour with its cranes on
// the left, towers and hills behind. Near things slide past far things as you walk; the haze is the hall's own fog.
import * as THREE from 'three';
import { Build, thing, paint, print, shape, dotsOn, LINE, FINE, SOFT, HAIR, PAPER, INK, GREY, RULE, PALE, ZINC, OAK } from './look.js';
import { rng } from '../js/util.js';

export const LOW = -130; // the road, under the pavement

const PI = Math.PI;
// one floor-and-window pattern per kind of building, drawn once and shared
const FRONTS = [
  g => { g.strokeRect(-1, -1, 258, 258); g.lineWidth = 5; for (const x of [22, 140]) { g.strokeRect(x, 52, 94, 120); g.beginPath(); g.moveTo(x + 47, 52); g.lineTo(x + 47, 172); g.moveTo(x, 92); g.lineTo(x + 94, 92); g.stroke(); dotsOn(g, x + 50, 95, 42, 75, () => .35, 9); g.fillRect(x - 6, 172, 106, 8); } g.fillStyle = '#C4C4BB'; g.fillRect(0, 226, 256, 30); g.fillStyle = '#111'; g.fillRect(0, 224, 256, 4); },
  g => { g.fillStyle = '#111'; for (const x of [16, 100, 184]) g.fillRect(x, 60, 58, 130); g.fillStyle = '#F2F2EE'; for (const x of [16, 100, 184]) g.fillRect(x + 27, 60, 4, 130); g.fillStyle = '#E3B505'; g.fillRect(100, 60, 27, 130); g.fillStyle = '#111'; g.fillRect(0, 250, 256, 6); },
  g => { g.fillStyle = '#111'; g.fillRect(0, 20, 256, 150); g.fillStyle = '#F2F2EE'; for (let i = 0; i < 8; i++) g.fillRect(i * 32, 20, 4, 150); dotsOn(g, 0, 172, 256, 80, () => .2, 10); },
];
let mats = null; export const fronts = () => mats ||= FRONTS.map(f => { const t = paint(256, 256, g => { g.strokeStyle = '#111'; g.lineWidth = 3; f(g); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return print(0xffffff, { map: t, amb: .75 }); });
export function buildOutside(scene) {
  const S = new Build(7000), R = rng(77), X = 5500, far = { cast: false, recv: false }; S.cast = false; S.line = FINE;
  fronts();
  // a block with windows on the side that faces the hall (s: +1 right, -1 left)
  function block(s, x, z, w, h, d, kind, floor = 2900) {
    S.box(d, h, w, s * (x + d / 2), h / 2, z, PAPER, { ...far, line: LINE, m: { amb: .5 } }); const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv, nx = Math.max(1, Math.round(w / 2600)), ny = h / floor; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * nx, 1 - (1 - u.getY(i)) * ny); S.geo(g, [s * (x - 4), h / 2, z], 0, { mat: mats[kind], r: [0, -s * PI / 2, 0], ...far, line: 0 });
  }
  /* ---------- right: flats across the street ---------- */
  let z = 1500, i = 0; while (z > -32000) {
    const w = 3600 + R() * 2600, tall = i % 4 === 2, h = 2900 * (tall ? 4 : 2) + 900 + R() * 900, x = 12800 + R() * 900, c = z - w / 2; block(1, x, c, w, h, 4200, tall ? 1 : 0); S.box(300, 260, w + 260, x + 60, h + 60, c, PALE, { ...far, line: LINE });
    for (let y = 3400; y < h - 900; y += 2900) for (let k = 0; k < Math.round(w / 1900); k++) { const q = R(), zz = c - w / 2 + 700 + k * 1900; // air conditioners, awnings, washing
      if (q > .62) { S.box(420, 380, 620, x - 240, y + 420, zz, PALE, { ...far, m: { amb: .4 } }); S.cyl(130, 130, 8, x - 452, y + 420, zz - 120, INK, { r: [0, 0, PI / 2], n: 14, line: 0 }); S.stroke([x - 60, y + 200, zz, x - 30, y - 1500, zz + 60], FINE); } else if (q > .4) S.box(620, 40, 1300, x - 300, y + 1780, zz, q > .5 ? ZINC : GREY, { ...far, r: [0, 0, .3] });
      else if (q > .22) { S.rod(22, 1500, x - 760, y + 260, zz, OAK, { axis: 'x', n: 6, line: 0, ...far }); for (let m = 0; m < 4; m++) S.box(14, 480 + R() * 260, 260, x - 260 - m * 300, y - 20, zz, [PAPER, ZINC, INK, RULE][(m + k) % 4], { ...far, r: [0, PI / 2, 0], m: { amb: .6 } }); } }
    if (i % 3 !== 1) { for (const k of [-1, 1]) for (const m of [-1, 1]) S.box(60, 900, 60, x + 1500 + k * 480, h + 450, c + m * 480, GREY, far); S.cyl(720, 720, 1100, x + 1500, h + 1450, c, PAPER, { n: 18, ...far, line: LINE }); } else { S.box(1500, 1500, 1700, x + 1600, h + 750, c + 400, PALE, { ...far, line: LINE }); for (const m of [-600, 200, 900]) { S.stroke([x + 700, h, c + m, x + 700, h + 1700, c + m], LINE); S.stroke([x + 700, h + 1500, c + m - 330, x + 700, h + 1500, c + m + 330, x + 700, h + 1250, c + m + 260, x + 700, h + 1250, c + m - 260], FINE); } }
    if (i % 3 === 0) { S.box(2300, 1700, 130, x - 1300, 4700 + R() * 900, c + w * .3, i % 2 ? ZINC : INK, { ...far, line: LINE, m: { amb: .8, glow: 1 } }); S.box(1300, 60, 60, x - 600, 5700, c + w * .3, GREY, far); } // signs hung out over the road
    z -= w + (R() > .6 ? 2200 : 260); i++;
  }
  for (let k = 0; k < 13; k++) { const h = 15000 + R() * 13000; block(1, 24500 + R() * 5500, 1000 - k * 2800 - R() * 900, 1900 + R() * 1500, h, 2600, R() > .5 ? 2 : 1, 1900); }
  /* ---------- left: the harbour ---------- */
  const box20 = [ZINC, PAPER, GREY, PALE, INK, PAPER]; for (let k = 0; k < 15; k++) { const n = [2, 1, 3, 1, 2][k % 5], zz = 600 - k * 2350; for (let j = 0; j < n; j++) { const c = box20[R() * 6 | 0], xx = -(16600 + (k % 3) * 900); S.box(2400, 2500, 2100, xx, 1250 + j * 2540, zz + (R() - .5) * 160, c, { ...far, line: LINE, m: { amb: .5 } }); for (let m = -3; m < 4; m++) S.stroke([xx + 1206, 260 + j * 2540, zz + m * 290, xx + 1206, 2260 + j * 2540, zz + m * 290], c === INK || c === GREY ? HAIR : SOFT); } }
  const cranes = []; for (const zz of [-3200, -13400, -23600]) S.at([-25500, 0, zz], [0, 0, 0], b => { b.line = LINE; const o = { ...far, m: { amb: .5, glow: 1 } }; for (const m of [-1, 1]) for (const k of [-1, 1]) b.box(620, 15500, 620, k * 2600, 7750, m * 2100, ZINC, o); for (const k of [-1, 1]) { b.box(560, 560, 4800, k * 2600, 9200, 0, ZINC, o); b.box(560, 560, 4800, k * 2600, 15300, 0, ZINC, o); } for (const m of [-1, 1]) { b.box(17500, 620, 380, 3200, 16200, m * 900, ZINC, o); b.stroke([-2600, 22000, m * 300, 11600, 16500, m * 900], LINE); b.stroke([-2600, 22000, m * 300, 4200, 16500, m * 900], LINE); b.stroke([-2600, 22000, m * 300, -5400, 16500, m * 900], LINE); } b.box(520, 6400, 520, -2600, 18900, 0, ZINC, o); b.box(2600, 1700, 2200, -3600, 17400, 0, PAPER, o); });
  for (const zz of [-3200, -13400, -23600]) { const t = thing(b => { b.cast = false; b.box(1300, 900, 1700, 0, 0, 0, PAPER, far); b.stroke([0, -400, -400, 0, -4300, -400], FINE); b.stroke([0, -400, 400, 0, -4300, 400], FINE); b.box(2300, 900, 1500, 0, -4700, 0, INK, far); }, scene); t.position.set(-22500, 15600, zz); cranes.push(t); }
  S.at([-35500, 0, -9500], [0, 0, 0], b => { b.line = LINE; b.box(5200, 9000, 17000, 0, 4500, 0, INK, far); for (let j = 0; j < 5; j++) { b.box(4600 - j * 260, 1900, 5200 - j * 420, 0, 9950 + j * 1900, 4600, PAPER, far); b.box(60, 620, 4400 - j * 400, 2320 - j * 130, 10150 + j * 1900, 4600, INK, { ...far, line: 0 }); } b.box(1500, 4200, 1700, 0, 20600, 5200, ZINC, { ...far, m: { glow: 1, amb: .5 } }); b.box(1520, 700, 1720, 0, 21900, 5200, INK, { ...far, line: 0 }); for (let k = 0; k < 5; k++) for (let j = 0; j < 2 + k % 2; j++) b.box(4200, 2400, 2500, 0, 10200 + j * 2400, 400 - k * 2700, [PALE, ZINC, PAPER, GREY][(k + j) % 4], far); });
  for (let k = 0; k < 9; k++) { const h = 13000 + R() * 12000; block(-1, 40500 + R() * 2000, 2500 - k * 4200 - R() * 1500, 1900 + R() * 1600, h, 2400, R() > .5 ? 2 : 1, 1900); }
  /* ---------- hills, layer behind layer ---------- */
  const hill = (s, x, top, seed, tone) => { const p = [[-46000, 0]]; for (let a = -46000; a <= 16000; a += 700) p.push([a, top * (.52 + .26 * Math.sin(a * .00016 + seed) + .15 * Math.sin(a * .00041 + seed * 2.2) + .05 * Math.sin(a * .0013 + seed * 3))]); p.push([16000, 0]); S.geo(new THREE.ShapeGeometry(shape(p)), [s * x, 0, 0], tone, { r: [0, -PI / 2, 0], ...far, line: LINE, thr: 1, mat: print(tone, { side: THREE.DoubleSide, amb: .82 }) }); };
  hill(1, 36500, 21000, 1.3, 0xD6D6CE); hill(1, 41000, 29000, 3.1, 0xE2E2DC); hill(-1, 44500, 26000, 2.2, 0xD6D6CE); hill(-1, 47500, 36000, 4.6, 0xE2E2DC);
  S.box(9000, 60, 44000, X + 4600, LOW - 30, -22000, 0xD2D2CA, { ...far, line: 0 }); S.box(40000, 40, 44000, -X - 20600, -80, -22000, PALE, { ...far, line: 0 });
  S.done(scene); let t = 0; return dt => { t += dt; cranes.forEach((c, i) => { c.position.x = -20200 - 3600 * Math.sin(t * .13 + i * 2.1); }); };
}
