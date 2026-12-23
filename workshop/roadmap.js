// The map in the race: the next few hundred metres of road, turned so that straight ahead is always up, and over it what the
// next bend is and how far away. The middle of the road is red where you would arrive too fast at the speed you have now.
import { write, MONO } from './look.js';
import { U } from './cars.js';
import { clamp } from '../js/util.js';

const PAPER = '#F2F2EE', INK = '#111', ZINC = '#E3B505', RED = '#E11919';

/* every bend of a circuit: where it begins, which way it goes, how far round and how tight. names: [[place on the circuit, name]] */
export function turnsOf(L, names = []) {
  const n = L.n, K = L.P.map((_, i) => { let t = 0; for (let j = -3; j <= 3; j++) t += L.w(i + j).k; return t / 7; }), bent = i => Math.abs(K[i]) * U > .0075 ? Math.sign(K[i]) : 0;
  let s = 0; while (s < n && bent(s)) s++; const all = []; let t = null;
  for (let j = 0; j < n; j++) { const i = (s + j) % n, b = bent(i); if (t && b !== t.way) { all.push(t); t = null; } if (b && !t) t = { from: j, way: b, turn: 0, top: 0 }; if (t) { t.to = j; t.turn += Math.abs(K[i]) * L.ds; t.top = Math.max(t.top, Math.abs(K[i])); } }
  if (t) all.push(t); const out = []; for (const q of all) { const p = out.at(-1); if (p && p.way === q.way && q.from - p.to < 9) { p.to = q.to; p.turn += q.turn; p.top = Math.max(p.top, q.top); } else out.push(q); } // hardly any straight between them: one bend
  const list = out.filter(q => q.turn > .32); for (const q of list) { q.from = (q.from + s) % n; q.to = (q.to + s) % n; q.mid = (q.from + ((q.to - q.from + n) % n >> 1)) % n; }
  for (const [c, name] of names) { const i = L.at(c), d = q => L.cyc(q.mid, i), q = list.filter(q => !q.name).sort((a, b) => d(a) - d(b))[0]; if (q && d(q) < 60) q.name = name; }
  for (const q of list) { const r = 1 / (q.top * U), l = q.way < 0; q.kind = q.turn > 2.2 && r < 34 ? ['Hairpin', '髮夾彎'] : r < 26 ? ['Tight', '急彎'] : r > 62 ? ['Fast', '快彎'] : ['', '彎']; q.text = `${q.kind[0] ? q.kind[0] + (l ? ' left' : ' right') : l ? 'Left' : 'Right'}`; q.zh = (l ? '左' : '右') + q.kind[1]; }
  return list;
}

/* returns draw(L, o): o.me the car, o.a which way is up, o.v speed, o.limit how fast each bit can be taken, o.cars [[x, z, ink]], o.ghost [x, z] */
export function roadAhead(c) {
  const g = c.getContext('2d'), W = c.width, H = c.height, TOP = 118, cy = TOP + (H - TOP) * .84; let k = .3, cx = W / 2; // (the picture moves over to the side the road is going to)
  const arrow = (x, y, way, turn) => { // bends the way the road does
    g.save(); g.translate(x, y); g.scale(way, 1); g.lineWidth = 13; g.strokeStyle = g.fillStyle = ZINC; g.lineCap = 'butt'; g.lineJoin = 'round'; const a = clamp(turn, .5, 2.7), r = 21, ex = r - r * Math.cos(a), ey = -r * Math.sin(a); g.beginPath(); g.moveTo(0, 36); g.lineTo(0, 0); g.arc(r, 0, r, Math.PI, Math.PI + a); g.stroke(); g.translate(ex, ey); g.rotate(a); g.beginPath(); g.moveTo(-18, 3); g.lineTo(18, 3); g.lineTo(0, -22); g.closePath(); g.fill(); g.restore(); };
  return (L, o) => {
    const { me } = o, n = L.n, fx = Math.cos(o.a), fz = Math.sin(o.a); k += (clamp(.43 - o.v * .0024, .24, .43) - k) * (1 - Math.exp(-o.dt * 1.6)); { let s = 0, m = 0; for (let j = 4; j < 60; j += 4) { const p = L.w(me.i + j), a = p.x - me.x, b = p.z - me.z; if ((a * fx + b * fz) * k > cy - TOP) break; s += (b * fx - a * fz) * k; m++; } cx += (W / 2 - clamp(m ? s / m : 0, -W * .3, W * .3) - cx) * (1 - Math.exp(-o.dt * 2.2)); }
    const at = (x, z) => { const a = x - me.x, b = z - me.z; return [cx + (b * fx - a * fz) * k, cy - (a * fx + b * fz) * k]; };
    g.fillStyle = PAPER; g.fillRect(0, 0, W, H); g.lineJoin = 'round'; g.lineCap = 'round'; const w = L.hw * 2 * k, far = Math.min(n >> 1, Math.ceil((cy - TOP) / k / L.ds * 1.5));
    g.beginPath(); for (let i = 0; i <= n; i += 6) g.lineTo(...at(L.w(i).x, L.w(i).z)); g.lineWidth = w; g.strokeStyle = '#D2D2C8'; g.stroke(); // the rest of the circuit, faint
    const pts = []; for (let j = -24; j <= far; j += 2) { const p = L.w(me.i + j); pts.push([...at(p.x, p.z), j > 1 && o.v > o.limit[p.i] * 1.04 + 1]); }
    g.beginPath(); for (const p of pts) g.lineTo(p[0], p[1]); g.lineWidth = w + 5; g.strokeStyle = INK; g.stroke();
    for (let i = 1; i < pts.length;) { const red = pts[i][2]; g.beginPath(); g.moveTo(pts[i - 1][0], pts[i - 1][1]); while (i < pts.length && pts[i][2] === red) { g.lineTo(pts[i][0], pts[i][1]); i++; } g.lineWidth = red ? w * .62 : w * .3; g.strokeStyle = red ? RED : ZINC; g.stroke(); }
    { const p = L.w(0), [x, y] = at(p.x, p.z); if (y > TOP - 10 && y < H + 10) { g.save(); g.translate(x, y); g.rotate(Math.atan2(p.rx * -fz + p.rz * fx, p.rx * fx + p.rz * fz) - Math.PI / 2); for (let i = -2; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) & 1 ? PAPER : INK; g.fillRect(i * (w + 6) / 4, j * 5 - 5, (w + 6) / 4, 5); } g.restore(); } } // the line
    g.lineWidth = 4; g.strokeStyle = INK; for (const [x, z, ink] of o.cars) { const [a, b] = at(x, z); if (a < -10 || a > W + 10 || b < TOP - 10 || b > H + 10) continue; g.fillStyle = ink; g.beginPath(); g.arc(a, b, 10, 0, 7); g.fill(); g.stroke(); }
    if (o.ghost) { const [a, b] = at(...o.ghost); g.lineWidth = 9; g.strokeStyle = INK; g.beginPath(); g.arc(a, b, 11, 0, 7); g.stroke(); g.lineWidth = 5; g.strokeStyle = ZINC; g.stroke(); }
    g.save(); g.translate(cx, cy); g.rotate(me.a - o.a); g.beginPath(); g.moveTo(0, -23); g.lineTo(15, 16); g.lineTo(0, 8); g.lineTo(-15, 16); g.closePath(); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); g.fillStyle = ZINC; g.fill(); g.restore();
    // the next bend, in words
    let t = null, d = 1e9; for (const q of L.turns) { const a = (q.from - me.i + n) % n, inside = (me.i - q.from + n) % n < (q.mid - q.from + n) % n; if (inside) { t = q; d = 0; break; } if (a < d) { d = a; t = q; } }
    g.fillStyle = INK; g.fillRect(0, 0, W, TOP); if (!t) return; const m = d * L.ds / U; if (m > 420) { write(g, 'Straight on 直路', W / 2, 74, 42, { w: 800, align: 'center', color: PAPER }); return; }
    arrow(t.way > 0 ? 44 : 76, 66, t.way, t.turn); write(g, m < 6 ? 'NOW' : `${Math.round(m / 10) * 10} m`, 128, 56, 54, { w: 700, font: MONO, color: PAPER }); write(g, `${t.text} ${t.zh}`, 128, 96, 31, { w: 800, color: ZINC, max: W - 142 });
  };
}
