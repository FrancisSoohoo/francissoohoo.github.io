// Two walls of posters, each on its own nail: push one and it swings. One frame is empty, and what you draw in it stays there.
import { HALL } from './shell.js';
import * as THREE from 'three';
import { thing, paint, write, LINE, FINE, SOFT, PAPER, INK, GREY, OAK, ZINC } from './look.js';
import { art, drawNext } from './art.js';
import { blueprint } from './prints.js';
import { clamp, reduced } from '../js/util.js';
import { unseen } from '../js/next.js';

const PI = Math.PI, KEEP = 'soohoo-poster-v1', INKS = ['#111111', '#D2231B', '#2334C4', '#E3B505', '#2C8A4B'];
export function buildGallery(ws, T) {
  const nails = [], V = new THREE.Vector3(); let busy = false;
  const wall = (x, z, ry) => { const G = new THREE.Group(); G.position.set(x, 0, z); G.rotation.y = ry; ws.scene.add(G); G.updateMatrixWorld(true); return G; };
  // x, y: the middle of the picture on that wall. Returns the group that hangs from the nail (0,0 = the middle of the picture)
  function hang(G, x, y, w, tex, o = {}) {
    const h = o.h || Math.round(w * 1.4135), pin = new THREE.Group(), in0 = new THREE.Group(), top = h / 2 + 26; pin.position.set(x, y + top, 8 + nails.length % 3 * 3); in0.position.y = -top; pin.add(in0); G.add(pin);
    thing(b => { b.box(w + 60, h + 60, 26, 0, 0, 13, o.frame || INK, { m: { amb: .5 } }); b.sign(tex, w, h, 0, 0, 27, { m: { amb: .92, glow: 1 } }); b.ball(9, 0, top - 2, 27, ZINC, { line: 0 }); }, in0);
    const n = V.set(0, 0, 1).applyQuaternion(G.quaternion).clone(), c = G.localToWorld(new THREE.Vector3(x, y, 20)), d = o.d || Math.max(h * 1.32, w * .95), side = Math.abs(n.x) > .5, half = [w / 2 + 30, h / 2 + 30, 60];
    ws.station({ id: o.id || 'poster', at: c.toArray(), half: side ? [half[2], half[1], half[0]] : half, name: o.name || 'Look at the poster', p: [c.x + n.x * d, y - (o.low || 40), c.z + n.z * d], t: [c.x, y - (o.low || 40), c.z] }).bar = '';
    const N = { pin, a: o.tilt || 0, v: 0, rest: o.tilt || 0 }; pin.rotation.z = N.a; nails.push(N);
    if (!o.still) { const m = new THREE.Mesh(new THREE.BoxGeometry(w + 60, h + 60, 40)); m.visible = false; m.position.z = 18; in0.add(m); ws.hot(m, { hint: () => N.rest ? 'It hangs crooked: click to put it straight' : 'Click: give it a push', click(hit) { let k = 1; if (hit?.point) { V.copy(hit.point); G.worldToLocal(V); k = V.x > x ? 1 : -1; } N.v = clamp(N.v + k * .62, -.9, .9); N.rest = 0; busy = true; ws.snd.bump(.16, 2.1, 1500); ws.wake(); } }); }
    return in0;
  }
  T.push(dt => { if (!busy) return false; let live = false; for (const N of nails) { if (!N.v && N.a === N.rest) continue; N.v += (-(N.a - N.rest) * 30 - N.v * (reduced ? 9 : 1.15)) * dt; N.a = clamp(N.a + N.v * dt, -.13, .13); if (Math.abs(N.v) < .003 && Math.abs(N.a - N.rest) < .0008) { N.v = 0; N.a = N.rest; } else live = true; N.pin.rotation.z = N.a; } busy = live; if (live) ws.shadows?.(); return live; });

  /* ---------- across the hall from section 3 ---------- */
  const A = wall(-5500, -13950, PI / 2); hang(A, -735, 1950, 400, art('mouth'), { tilt: .028 }); hang(A, -735, 1295, 400, art('ten')); hang(A, 940, 1640, 707, art('gp'), { tilt: -.016 });
  // round the corner, on the back of the partition: one each side of the gears
  const C = wall(0, -12551, PI); hang(C, 4790, 1640, 707, art('bones')); flyer(C, 735, 1640);
  /* ---------- behind the test track ---------- */
  const B = wall(-2750, -21551, PI); hang(B, -1700, 1985, 440, art('cut'), { tilt: -.02 }); hang(B, -1700, 1270, 440, art('twice')); hang(B, -800, 1640, 700, art('trio'), { tilt: .014 }); hang(B, 300, 1640, 1160, blueprint('car', 1100, 760), { h: 801 });
  /* ---------- the end wall: what you walk along on the way to the door ---------- */
  const E = wall(0, HALL.back + 1, 0); hang(E, -2060, 1640, 860, art('six')); hang(E, -1090, 1640, 860, art('eight')); hang(E, -120, 1640, 860, art('above'), { tilt: -.012 });

  /* ---------- a flyer with strips to tear off: each one is a way to reach me ---------- */
  function flyer(G, x, y) {
    const K = window.CONTACT; if (!K) return; const w = 560, h = 600, n = 8, sw = w / n, sh = 190, L = K.lines, g0 = new THREE.Group(); g0.position.set(x, y, 0); G.add(g0);
    const t = paint(840, 900, (g, W, H) => { g.fillStyle = '#E3B505'; g.fillRect(0, 0, W, H); g.fillStyle = INKS[0]; g.fillRect(0, 0, W, 214); write(g, 'LOST', 40, 176, 200, { w: 900, wide: 'condensed', color: '#E3B505' }); write(g, '尋物', W - 40, 172, 150, { w: 900, align: 'right', color: '#F2F2EE' }); write(g, 'ONE WEEKEND', W / 2, 372, 172, { w: 900, wide: 'condensed', align: 'center', max: W - 70 }); write(g, '一個週末', W / 2, 476, 84, { w: 900, align: 'center', track: 10 }); g.fillRect(40, 520, W - 80, 7);
      ['Last seen in this workshop, covered in grease.', 'If you find it, or need an engineer who will', 'spend another one, tell Francis.'].forEach((s, i) => write(g, s, 40, 590 + i * 54, 44, { w: 700, max: W - 80 })); write(g, '最後喺呢間工場見過，周身油漬。搵到，或者想搵人幫手整嘢，搵 Francis。', 40, 770, 36, { w: 700, max: W - 80 }); write(g, '\u2193 TAKE ONE 撕一張', W / 2, 862, 58, { w: 900, align: 'center', max: W - 80 }); });
    thing(b => { b.box(w, h, 3, 0, 0, 12, ZINC, { m: { amb: .8 }, line: FINE }); b.sign(t, w, h, 0, 0, 14, { m: { amb: .94, glow: 1 } }); for (const k of [-1, 1]) b.box(90, 34, 2, k * (w / 2 - 34), h / 2 - 6, 15, PAPER, { r: [0, 0, -k * .7], line: FINE, m: { amb: .7 } }); }, g0);
    const tex = L.map(([a, s]) => paint(420, 156, (g, W, H) => { g.fillStyle = '#E3B505'; g.fillRect(0, 0, W, H); write(g, a.toUpperCase() + ' · FRANCIS', 14, 56, 40, { w: 900, wide: 'condensed' }); write(g, s, 14, 118, 52, { w: 750, max: W - 28 }); })), slips = [], D = 1250;
    const st = ws.station({ id: 'flyer', at: g0.localToWorld(new THREE.Vector3(0, -80, 20)).toArray(), half: [w / 2 + 20, h / 2 + 120, 60], name: 'A flyer: take a strip', p: g0.localToWorld(new THREE.Vector3(0, -110, D)).toArray(), t: g0.localToWorld(new THREE.Vector3(0, -110, 0)).toArray() }); st.bar = '';
    for (let i = 0; i < n; i++) { const k = i % L.length, s = new THREE.Group(), home = [-w / 2 + sw * (i + .5), -h / 2 - sh / 2, 13]; s.position.set(...home); g0.add(s); thing(b => { b.box(sw - 3, sh, 1.5, 0, 0, 0, ZINC, { m: { amb: .8 }, line: FINE }); b.sign(tex[k], sh - 8, sw - 6, 0, 0, 1.4, { r: [0, 0, -PI / 2], m: { amb: .94, glow: 1 } }); }, s); s.rotation.x = -.05 - (i * 7 % 5) * .02; const q = { s, home, rx: s.rotation.x, v: null }; slips.push(q);
      const m = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, 30)); m.visible = false; s.add(m); ws.hot(m, { hint: `Take one: ${L[k][1]}`, click() { if (q.v) return; navigator.clipboard?.writeText(L[k][2]).then(() => ws.say(`${L[k][1]} copied 抄低咗`), () => ws.say(`${L[k][0]}: ${L[k][1]}`)); q.v = { y: -30, a: Math.random() * 6, w: 1.4 + Math.random(), x: (Math.random() - .5) * 260, z: 180 + Math.random() * 260 }; ws.snd.paper('turn', .34); if (slips.every(o => o.v)) setTimeout(() => { for (const o of slips) { o.v = null; o.s.position.set(...o.home); o.s.rotation.set(o.rx, 0, 0); } ws.shadows(); }, 6500); ws.wake(); } }); }
    // a strip of paper falls the way paper does: slowly, rocking from side to side
    T.push(dt => { let live = false; for (const { s, v } of slips) { if (!v || v.down) continue; live = true; v.a += dt * 5; v.y = Math.max(-520, v.y - 900 * dt); s.position.y += v.y * dt; s.position.x += (v.x + Math.cos(v.a) * 300) * dt; s.position.z += v.z * dt; s.rotation.set(-PI / 2 * clamp(-s.position.y / 900, 0, 1) + Math.sin(v.a) * .5, Math.cos(v.a * .7) * .5, v.w * Math.sin(v.a * .5)); if (s.position.y < 3 - y) { v.down = true; s.position.y = 3 - y; s.rotation.set(-PI / 2, 0, v.w); } } return live; });
  }

  /* ---------- the empty frame ---------- */
  const W = 640, H = 906, FX = 24, FY = 1690, FW = 640, FH = 905; let lines = [], gone = null, cur = null, col = 0; try { lines = JSON.parse(localStorage.getItem(KEEP) || '[]'); } catch { }
  const line = (g, l) => { const p = l.p; g.strokeStyle = g.fillStyle = INKS[l.c]; g.lineWidth = 9; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(p[0], p[1]); if (p.length < 4) g.lineTo(p[0] + .1, p[1]); for (let i = 2; i < p.length - 2; i += 2) g.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2); if (p.length > 3) g.lineTo(p[p.length - 2], p[p.length - 1]); g.stroke(); };
  const sheet = g => { g.fillStyle = '#FBFAF6'; g.fillRect(0, 0, W, H); if (!lines.length && !cur) { g.save(); g.setLineDash([10, 12]); g.lineWidth = 3; g.strokeStyle = '#B9B8B0'; g.strokeRect(34, 34, W - 68, H - 190); g.restore(); write(g, 'This one is yours', W / 2, 360, 62, { w: 850, align: 'center', color: '#8C8C83' }); write(g, '呢張留俾你畫', W / 2, 436, 52, { w: 850, align: 'center', color: '#8C8C83' }); } for (const l of lines) line(g, l); g.fillStyle = INKS[0]; g.fillRect(34, H - 118, W - 68, 6); write(g, 'BY YOU 你畫嘅', 34, H - 48, 58, { w: 900, wide: 'condensed' }); };
  const tex = paint(W, H, sheet), F = hang(A, FX, FY, FW, tex, { id: 'yours', name: 'An empty frame: draw in it', still: 1, d: 1560, low: 90 }), redo = () => { tex.userData.redraw(sheet); ws.wake(); }, keep = () => { try { localStorage.setItem(KEEP, JSON.stringify(lines)); } catch { } };
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(FW, FH)); pad.visible = false; pad.position.z = 29; F.add(pad); pad.updateMatrixWorld(true); const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(1, 0, 0), pad.getWorldPosition(new THREE.Vector3()));
  const at = p => { V.copy(p); pad.worldToLocal(V); return [Math.round((V.x / FW + .5) * W), Math.round((.5 - V.y / FH) * H)]; }, start = (p, c) => { if (!lines.length && !cur) { cur = { c, p: at(p) }; redo(); } cur = { c, p: at(p) }; gone = null; ws.wake(); };
  const more = p => { if (!cur) return; const [x, y] = at(p), q = cur.p, dx = x - q[q.length - 2], dy = y - q[q.length - 1]; if (dx * dx + dy * dy < 9 || x < -20 || y < -20 || x > W + 20 || y > H + 20) return; q.push(x, y); tex.userData.redraw(g => line(g, { c: cur.c, p: q.slice(-8) })); ws.snd.tick(.03); ws.wake(); };
  const end = () => { if (!cur) return; lines.push(cur); cur = null; let n = 0; for (const l of lines) n += l.p.length; while (n > 24000 && lines.length > 1) n -= lines.shift().p.length; redo(); keep(); };
  ws.hot(pad, { hint: 'Hold and draw', grab(h) { start(h.point, col); }, move(dx, dy, ray) { if (ray.intersectPlane(plane, V)) more(V.clone()); }, drop: end, click(h) { if (h?.point) { start(h.point, col); end(); } }, uses: { marker: { hint: 'Hold and draw', down: h => start(h.point, col), move: h => more(h.point), up: end } } });
  // a rail with five markers and a clean sheet
  thing(b => { b.box(700, 22, 74, FX, 1030, 44, OAK, { m: { amb: .5 } }); b.box(700, 26, 10, FX, 1046, 78, OAK, { m: { amb: .5 } }); }, A);
  const pens = INKS.map((c, i) => { const g = new THREE.Group(); g.position.set(FX - 292 + i * 74, 1041, 44); A.add(g); thing(b => { b.cyl(15, 15, 92, 0, 46, 0, PAPER, { n: 14, line: FINE, m: { amb: .7 } }); b.cyl(16, 16, 44, 0, 112, 0, parseInt(c.slice(1), 16), { n: 14, line: FINE, m: { amb: .85, glow: 1 } }); }, g); const m = new THREE.Mesh(new THREE.BoxGeometry(70, 170, 60)); m.visible = false; m.position.y = 70; g.add(m); ws.hot(m, { hint: ['Black', 'Red', 'Blue', 'Yellow', 'Green'][i] + ' marker', click() { col = i; lift(); ws.snd.tick(.4); ws.wake(); } }); return g; });
  const lift = () => pens.forEach((g, i) => { g.position.y = 1041 + (i === col ? 34 : 0); g.rotation.x = i === col ? .16 : 0; }); lift();
  const tag = thing(b => { b.box(196, 104, 8, 0, 0, 0, ZINC, { m: { amb: .6, glow: 1 } }); b.sign(paint(392, 208, g => { write(g, 'NEW SHEET', 196, 96, 70, { w: 900, wide: 'condensed', align: 'center' }); write(g, '換過張紙', 196, 170, 56, { w: 850, align: 'center' }); }, { bg: 'none' }), 188, 100, 0, 0, 5, { m: { transparent: true, amb: .9, glow: 1 } }); }, A); tag.position.set(FX + 236, 1122, 66); tag.rotation.x = -.1;
  const tm = new THREE.Mesh(new THREE.BoxGeometry(200, 110, 40)); tm.visible = false; tag.add(tm); ws.hot(tm, { hint: () => gone ? 'Bring my drawing back' : 'A clean sheet', click() { if (gone) { lines = gone; gone = null; } else if (lines.length) { gone = lines; lines = []; } else return; keep(); redo(); ws.snd.slide ? ws.snd.slide(.2) : ws.snd.bump(.12, 2.8, 2600); } });

  const idle = window.requestIdleCallback || (f => setTimeout(f, 60)), step = () => { if (ws.hanging = drawNext(t => { if (unseen()) ws.renderer.initTexture(t); })) { if (ws.held?.() && !unseen()) setTimeout(step, 0); else idle(step, { timeout: 900 }); } ws.wake(); }; ws.hanging = true; document.fonts.ready.then(() => ws.held?.() ? step() : setTimeout(() => idle(step, { timeout: 900 }), 700)); // (behind a held picture there is no need to be polite)
  return { nails, get lines() { return lines; } };
}
