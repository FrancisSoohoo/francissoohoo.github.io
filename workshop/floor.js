// A track for the RC car round the whole workshop: painted on the floor, through ten numbered gates, over a jump, a pallet and
// two kickers, through a tunnel and under the race table. Every ramp is solid all the way down, so nothing falls into the back of it.
import * as THREE from 'three';
import { thing, paint, write, print, ext, shape, LINE, FINE, PAPER, INK, GREY, PALE, ZINC, OAK } from './look.js';
import { clamp } from '../js/util.js';

const PI = Math.PI, KEEP = 'soohoo-floor-v1';
// where the track goes: out along one side of the hall, back along the other
export const LAP = [[2300, -22600], [1750, -21350], [800, -20100], [-900, -19250], [-3150, -18900], [-4120, -17900], [-4150, -16500], [-4120, -15100], [-3200, -14100], [-1000, -13700], [800, -13250], [1200, -12300], [500, -11200], [-1200, -10350], [-2200, -9550], [-2500, -8500], [-2450, -7300], [-2450, -5500], [-2450, -3600], [-2300, -2250], [-1400, -1350], [1500, -1350], [3250, -1750], [3760, -2900], [3760, -4600], [3650, -5800], [2700, -6480], [900, -6500], [-650, -6900], [-1000, -7900], [-300, -9000], [800, -10050], [1900, -11050], [3400, -11500], [4100, -12500], [3900, -13800], [3000, -14900], [2300, -16100], [1000, -16750], [-500, -16950], [-1000, -17700], [300, -18450], [2000, -19000], [3000, -20100], [3300, -21400], [3520, -22900], [3520, -24300], [3050, -25500], [1700, -25900], [0, -25850], [-1900, -25820], [-3250, -25450], [-3500, -24700], [-3200, -23950], [-1900, -23600], [0, -23560], [1300, -23600], [2150, -23350]];
export function buildFloor(ws, track) {
  const S = ws.still, V = new THREE.Vector3(), first = ws.phys.solids.length, W = 780, curve = new THREE.CatmullRomCurve3(LAP.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal'); curve.arcLengthDivisions = 1200; const LEN = curve.getLength(), N = 900, pts = curve.getSpacedPoints(N), tan = pts.map((p, i) => pts[(i + 1) % N].clone().sub(pts[(i + N - 1) % N]).normalize());
  // the place on the track nearest to x,z: where, which way (as a turn about y for something that faces along +x), how far round
  const near = (x, z) => { let b = 0, d = 1e18; for (let i = 0; i < N; i++) { const q = (pts[i].x - x) ** 2 + (pts[i].z - z) ** 2; if (q < d) { d = q; b = i; } } return { p: pts[b], t: tan[b], ry: Math.atan2(-tan[b].z, tan[b].x), u: b / N }; };

  /* ---------- paint ---------- */
  const strip = (i0, i1, off, w, y) => { const P = [], Q = [], I = []; for (let i = i0; i <= i1; i++) { const p = pts[(i + N) % N], t = tan[(i + N) % N]; for (const s of [-.5, .5]) { P.push(p.x - t.z * (off + s * w), y, p.z + t.x * (off + s * w)); Q.push(0, 1, 0); } if (i > i0) { const k = (i - i0) * 2; I.push(k - 2, k, k - 1, k - 1, k, k + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); return g; };
  const flat = { line: 0, cast: false, m: { amb: .7, side: THREE.DoubleSide } }, dark = 0x3A3A36, step = LEN / N; for (let i = 0; i < N; i += 30) for (const s of [-1, 1]) { S.geo(strip(i, i + 30, s * W / 2, 20, 1.9), [0, 0, 0], dark, flat); }
  for (let i = 6; i < N; i += Math.round(1500 / step)) { const p = pts[i], t = tan[i]; S.at([p.x, 1.7, p.z], [0, Math.atan2(-t.z, t.x), 0], b => b.geo(ext(shape([[-40, -110], [30, -110], [110, 0], [30, 110], [-40, 110], [40, 0]]), .2), [0, 0, 0], 0xB9B9B0, { ...flat, r: [-PI / 2, 0, 0] })); }
  for (let i = 0, run = 0; i < N; i += 2) { const a = tan[(i + N - 8) % N], b = tan[(i + 8) % N], c = a.x * b.z - a.z * b.x; if (Math.abs(c) < .3) { run = 0; continue; } S.geo(strip(i, i + 2, Math.sign(c) * (W / 2 + 42), 62, 2.1), [0, 0, 0], run++ % 2 ? PAPER : ZINC, { line: FINE, thr: 1, cast: false, m: { amb: .7, side: THREE.DoubleSide } }); } // kerbs inside the corners

  /* ---------- ramps: l long, h high at the far end, solid underneath ---------- */
  function ramp(x, z, ry, l, h, w = 720, o = {}) {
    const a = Math.atan2(h, l), c = Math.cos(ry), s = Math.sin(ry), T = 40, at = (lx, y) => [x + lx * c, y, z - lx * s]; S.at([x, 0, z], [0, ry, 0], b => { b.geo(ext(shape([[-l / 2, 0], [l / 2, 0], [l / 2, h]]), w), [0, 0, 0], o.color ?? PALE, { m: { amb: .5 } }); if (o.arrows !== 0) for (let i = 0; i < 3; i++) { const u = .22 + i * .25; b.at([-l / 2 + l * u, h * u + 1.4, 0], [0, 0, a], q => q.geo(ext(shape([[-40, -150], [20, -150], [90, 0], [20, 150], [-40, 150], [30, 0]]), .3), [0, 0, 0], ZINC, { line: FINE, cast: false, r: [-PI / 2, 0, 0], m: { amb: .6, glow: 1 } })); } });
    ws.solid(at(Math.sin(a) * T, h / 2 - Math.cos(a) * T), [Math.hypot(l, h) / 2, T, w / 2], { r: [0, ry, a], e: .05, mu: .3 }); for (let i = 1; i < 5; i++) { const x0 = -l / 2 + l * i / 5, y = h * i / 5 - 5; if (y > 8) ws.phys.solid(new THREE.Vector3(...at((x0 + l / 2) / 2, y / 2)), new THREE.Vector3((l / 2 - x0) / 2, y / 2, w / 2 - 1), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), { e: .05, mu: .4 }); }
  }
  const slab = (x, z, ry, l, y0, y1, w, o) => ws.solid([x, (y0 + y1) / 2, z], [l / 2, (y1 - y0) / 2, w / 2], { r: [0, ry, 0], e: .05, mu: .35, ...o }), along = (n, d) => [n.p.x + Math.cos(n.ry) * d, n.p.z - Math.sin(n.ry) * d];

  // the big one, down the long straight: up, a deck a hand lower, and down again
  { const n = near(-2450, -5450), [ax, az] = along(n, -980), [cx, cz] = along(n, 980); ramp(ax, az, n.ry, 900, 185); ramp(cx, cz, n.ry + PI, 900, 120, 720, { arrows: 0 }); slab(n.p.x, n.p.z, n.ry, 1060, 0, 120, 720);
    S.at([n.p.x, 0, n.p.z], [0, n.ry, 0], b => { b.box(1060, 120, 720, 0, 60, 0, GREY, { m: { amb: .4 } }); for (let i = 0; i < 7; i++) b.at([-450 + i * 150, 120.8, 0], [0, .5, 0], q => q.box(52, 1, 610, 0, 0, 0, i % 2 ? INK : ZINC, { line: 0, cast: false, m: { amb: .6 } })); }); }
  // the delivery on its pallet has been unpacked, and the pallet makes a bridge
  { const n = near(-4150, -16500), L = 1040; for (const k of [-1, 1]) { const [x, z] = along(n, k * (L / 2 + 330)); ramp(x, z, n.ry + (k > 0 ? PI : 0), 660, 137, 640, { color: OAK, arrows: k < 0 ? 1 : 0 }); } slab(n.p.x, n.p.z, n.ry, L, 0, 138, 900); S.at([n.p.x, 0, n.p.z], [0, n.ry, 0], b => { for (const z of [-400, 0, 400]) b.box(L, 92, 100, 0, 62, z, OAK, { line: FINE }); for (const z of [-400, 0, 400]) b.box(L, 16, 120, 0, 8, z, OAK, { line: FINE }); for (let i = 0; i < 6; i++) b.box(150, 30, 900, -L / 2 + 75 + i * (L - 150) / 5, 123, 0, OAK, { line: FINE, m: { amb: .45 } }); }); }
  // two kickers
  for (const [x, z] of [[1900, -6500], [2400, -19300]]) { const n = near(x, z); ramp(n.p.x, n.p.z, n.ry, 460, 92, 640); }
  // three bumps
  { const n = near(-2100, -19050); for (let i = -1; i < 2; i++) { const [x, z] = along(n, i * 330); S.at([x, 0, z], [0, n.ry, 0], b => { b.cyl(30, 30, 700, 0, -19, 0, ZINC, { r: [PI / 2, 0, 0], n: 20, m: { amb: .5, glow: 1 } }); for (const k of [-250, -80, 90, 260]) b.cyl(30.6, 30.6, 70, 0, -19, k, INK, { r: [PI / 2, 0, 0], n: 20, line: 0 }); }); for (const r of [-.3, .3]) ws.phys.solid(V.set(x, -4, z).clone(), new THREE.Vector3(24, 8, 350), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, n.ry, r)), { e: .05, mu: .3 }); } }
  // the tunnel
  { const n = near(-800, -1350), L = 1150, w = 740, h = 430, t = 34, R = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, n.ry, 0)), box = (x, y, z, hx, hy, hz) => ws.phys.solid(V.set(x, y, z).applyQuaternion(R).add(n.p).clone(), new THREE.Vector3(hx, hy, hz), R, { e: .1, mu: .1 }); for (const k of [-1, 1]) box(0, h / 2, k * (w / 2 + t / 2), L / 2, h / 2, t / 2); box(0, h + t / 2, 0, L / 2, t / 2, w / 2 + t);
    const sign = paint(900, 150, g => { g.fillStyle = '#111'; g.fillRect(0, 0, 900, 150); write(g, 'LIGHTS ON', 40, 112, 104, { w: 900, wide: 'extra-condensed', color: '#E3B505' }); write(g, '開燈啦', 860, 108, 92, { w: 900, align: 'right', color: '#F2F2EE' }); });
    S.at([n.p.x, 0, n.p.z], [0, n.ry, 0], b => { for (const k of [-1, 1]) { b.box(L, h, t, 0, h / 2, k * (w / 2 + t / 2), GREY, { m: { amb: .4 } }); for (let i = 0; i < 6; i++) b.at([-L / 2 + 110 + i * 186, h * .5, k * (w / 2 + t + .8)], [0, 0, k * .5], q => q.box(60, h * .8, 1.4, 0, 0, 0, ZINC, { line: 0, m: { amb: .6 } })); } b.box(L + 40, t, w + t * 2 + 40, 0, h + t / 2, 0, INK); for (const k of [-1, 1]) { b.at([k * (L / 2 + 22), h + 78, 0], [0, k * PI / 2, 0], q => { q.box(w + 60, 126, 12, 0, 0, 0, INK); q.sign(sign, w + 50, 123, 0, 0, 7, { m: { amb: .9, glow: 1 } }); }); } for (let i = 0; i < 5; i++) b.box(70, 8, 200, -L / 2 + 130 + i * 222, h - 5, 0, 0xFFF1B8, { line: 0, cast: false, m: { amb: 1, glow: 1 } }); }); }
  // under the race table: a sign on the edge, and lamps along the underside
  { const t = paint(1000, 150, g => { g.fillStyle = '#E3B505'; g.fillRect(0, 0, 1000, 150); write(g, 'UNDER THE TABLE', 40, 112, 100, { w: 900, wide: 'extra-condensed', max: 600 }); write(g, '枱底過', 960, 108, 92, { w: 900, align: 'right' }); }); for (const z of [-25880, -23570]) S.at([706, 668, z], [0, PI / 2, 0], b => b.sign(t, 760, 114, 0, 0, 6, { m: { amb: .8, glow: 1 } })); for (let i = 0; i < 9; i++) for (const z of [-25840, -23580]) S.box(150, 6, 34, 240 - i * 480, 596, z, 0xFFF1B8, { line: 0, cast: false, m: { amb: 1, glow: 1 } }); }

  /* ---------- gates ---------- */
  const lampOn = print(ZINC, { amb: 1, glow: 1 }), lampOff = print(0x55554E, { amb: .5 }), gates = [[2230, -22350], [-200, -19500], [-4150, -14900], [1150, -12700], [-2500, -8300], [-2350, -2500], [3760, -4300], [-900, -7300], [4080, -12900], [3480, -23300]].map(([x, z], i) => {
    const n = near(x, z), g = new THREE.Group(); g.position.copy(n.p); g.rotation.y = n.ry; ws.scene.add(g); g.updateMatrixWorld(true); const w = W + 90, top = i ? 455 : 560;
    const face = paint(1000, i ? 150 : 210, (q, a, h) => { q.fillStyle = i ? '#F2F2EE' : '#111'; q.fillRect(0, 0, a, h); if (i) { q.fillStyle = '#111'; write(q, String(i), 60, 122, 130, { w: 900, wide: 'condensed' }); for (let k = 0; k < 7; k++) { q.beginPath(); const X = 240 + k * 105; q.moveTo(X, 30); q.lineTo(X + 45, 30); q.lineTo(X + 95, 75); q.lineTo(X + 45, 120); q.lineTo(X, 120); q.lineTo(X + 50, 75); q.fill(); } } else { for (let k = 0; k < 10; k++) for (let j = 0; j < 6; j++) if ((k + j) % 2) { q.fillStyle = '#F2F2EE'; q.fillRect(k * 22, j * 35, 22, 35); q.fillRect(780 + k * 22, j * 35, 22, 35); } write(q, 'START', 500, 118, 116, { w: 900, wide: 'extra-condensed', align: 'center', color: '#E3B505' }); write(q, '行場一圈', 500, 190, 62, { w: 900, align: 'center', color: '#F2F2EE' }); } });
    thing(b => { for (const k of [-1, 1]) { b.box(34, top + 40, 34, 0, (top + 40) / 2, k * w / 2, INK, { line: FINE }); b.box(150, 14, 110, 0, 7, k * w / 2, INK, { line: FINE }); } const h = i ? 130 : 184; b.box(16, h, w, 0, top, 0, INK); for (const k of [-1, 1]) b.at([k * 9, top, 0], [0, k * PI / 2, 0], q => q.sign(face, w - 8, h - 8, 0, 0, 0, { m: { amb: .85, glow: 1 } })); }, g);
    const lamps = [-1, 1].map(k => { const m = new THREE.Mesh(new THREE.SphereGeometry(26, 16, 12), lampOff); m.position.set(0, top + 66, k * w / 2); g.add(m); return m; }); for (const k of [-1, 1]) ws.phys.solid(V.set(0, 230, k * w / 2).applyMatrix4(g.matrixWorld).clone(), new THREE.Vector3(18, 230, 18), g.quaternion, { e: .2, mu: .2 }); return { i, g, n, lamps, w };
  });

  /* ---------- the lap ---------- */
  const out = document.querySelector('#bar-track .lap'), last = new THREE.Vector3(), now = new THREE.Vector3(); let next = -1, t = 0, best = 0, shown = '', back = null; try { best = +localStorage.getItem(KEEP) || 0; } catch { }
  const light = i => gates.forEach(g => g.lamps.forEach(l => { l.material = g.i === i ? lampOn : lampOff; })), show = s => { if (out && s !== shown) { shown = s; out.textContent = s; } }; light(0);
  const F = {
    LEN, near, gates, pts, first, get next() { return next; }, get time() { return t; }, get best() { return best; },
    stop() { next = -1; t = 0; back = null; light(0); show(best ? `Best lap ${best.toFixed(1)} s` : ''); },
    // where R puts you: the last gate you went through
    get back() { return back; },
    step(dt, body) {
      now.copy(body.p); if (next >= 0) { t += dt; show(`${next ? 'Gate ' + next : 'Home'} · ${t.toFixed(1)} s`); }
      const g = gates[Math.max(0, next)]; V.copy(last); g.g.worldToLocal(V); const x0 = V.x, z0 = V.z; V.copy(now); g.g.worldToLocal(V);
      if (x0 < 0 && V.x >= 0 && V.x - x0 < 900 && Math.abs((z0 + V.z) / 2) < g.w / 2 && now.y < 700) {
        back = g; ws.snd.clink('plate', .35); if (next < 0) { next = 1; t = 0; light(1); ws.say('Follow the lights: nine gates, then back here'); setTimeout(() => ws.say(''), 3200); }
        else if (next === 0) { const rec = !best || t < best; ws.snd.clink('bolt', .5); ws.say(rec ? `Once round the workshop in ${t.toFixed(1)} s${best ? ': your best yet' : ''}` : `Once round in ${t.toFixed(1)} s. Your best is ${best.toFixed(1)} s`); setTimeout(() => ws.say(''), 5200); if (rec) { best = t; try { localStorage.setItem(KEEP, t.toFixed(2)); } catch { } } t = 0; next = 1; light(1); }
        else { next = (next + 1) % gates.length; light(next); }
      }
      last.copy(now);
    },
  };
  show(best ? `Best lap ${best.toFixed(1)} s` : ''); return F;
}
