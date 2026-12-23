// Volleyball on the roof, two against two. The ball only ever flies on true parabolas (the evening is a little lighter than
// real gravity), every player really has to get there, and a point is a ball that touched the floor. Until you join in,
// the four of them keep a rally going by themselves. Sounds: cut from two recordings Francis picked (freesound.org).
import * as THREE from 'three';
import { pen } from '../js/next.js';
import { COURT as C, picture, ROOF } from './set.js';
import { makeFigures } from './figures.js';

const G = 6.6, R = .12, NET = C.net, CX = (C.x0 + C.x1) / 2, WIN = 7, V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), rnd = (a, b) => a + Math.random() * (b - a);
const CUTS = { bump: [[.03, .2], [.3, .2], [.57, .2], [.84, .2], [1.11, .2], [1.38, .2]], set: [[1.65, .16], [1.88, .16], [2.11, .16]], spike: [[2.34, .55], [2.96, .55], [3.58, .55]], floor: [[4.2, .45], [4.72, .45], [5.24, .45]] };
// how good the other side is: how fast they run (m/s), when they start, how hard and how near the lines they hit, and whether they block
const LEVELS = [{ run: 2.4, think: .36, power: .18, edge: 1.7, block: 0, wild: .7, reach: .55 }, { run: 3.2, think: .22, power: .5, edge: 1, block: .5, wild: .5, reach: .66 }, { run: 4, think: .12, power: .85, edge: .55, block: .8, wild: .3, reach: .78 }];

export function makeCourt({ renderer, scene, camera, A, say, hint, reduce, M, ui, hits, city }) {
  const root = new THREE.Group(); scene.add(root); const $ = id => document.getElementById(id);
  /* the net, the ball, the players, the board with the score */
  const netT = picture(renderer, 1024, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(16,16,20,.95)'; g.lineWidth = 2.6; g.beginPath(); for (let x = 0; x <= w; x += 12.8) { g.moveTo(x, 0); g.lineTo(x, h); } for (let y = 0; y <= h; y += 12.8) { g.moveTo(0, y); g.lineTo(w, y); } g.stroke(); g.fillStyle = '#f2efe6'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 6, w, 6); });
  const netG = new THREE.PlaneGeometry(C.x1 - C.x0 + 1.02, 1, 60, 4), net = new THREE.Mesh(netG, new THREE.MeshStandardMaterial({ map: netT, transparent: true, alphaTest: .04, side: THREE.DoubleSide, roughness: .9 })); net.position.set(CX, C.top - .5, NET); net.castShadow = true; net.renderOrder = 3; root.add(net); const rest = netG.attributes.position.array.slice(); let shake = 0, shakeX = 0;
  for (const x of [C.x0, C.x1]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, 1.8, 6), M.red); a.position.set(x, C.top - .1, NET); root.add(a); }
  const ballT = picture(renderer, 1024, 512, (g, w, h) => { const col = ['#f4c21f', '#1f4fa8', '#f3f0e8']; for (let k = 0; k < 6; k++) { g.fillStyle = col[k % 3]; g.beginPath(); g.moveTo(k * w / 6, 0); for (let y = 0; y <= h; y += 8) g.lineTo(k * w / 6 + Math.sin(y / h * Math.PI) * w / 9, y); for (let y = h; y >= 0; y -= 8) g.lineTo((k + 1) * w / 6 + Math.sin(y / h * Math.PI) * w / 9 + 1, y); g.fill(); } g.strokeStyle = 'rgba(20,20,26,.5)'; g.lineWidth = 3; for (let k = 0; k < 18; k++) { g.beginPath(); for (let y = 0; y <= h; y += 8) g.lineTo(k * w / 18 + Math.sin(y / h * Math.PI) * w / 9, y); g.stroke(); } });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 28, 20), new THREE.MeshStandardMaterial({ map: ballT, roughness: .55, emissive: 0xffffff, emissiveMap: ballT, emissiveIntensity: .14 })); ball.castShadow = true; root.add(ball);
  const figs = makeFigures(4, [0xe8a321, 0xd9d6cc, 0x2f6fc2, 0x2f6fc2].map(c => new THREE.Color(c)), new THREE.MeshStandardMaterial({ roughness: .62 })); root.add(figs.limb, figs.ball);
  const boardC = document.createElement('canvas'); boardC.width = 1024; boardC.height = 400; const boardT = new THREE.CanvasTexture(boardC); boardT.colorSpace = THREE.SRGBColorSpace; boardT.anisotropy = 8; const board = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.21), new THREE.MeshStandardMaterial({ map: boardT, roughness: .7, emissive: 0xffffff, emissiveMap: boardT, emissiveIntensity: .42 })); board.position.set(CX, 3.32, ROOF.z0 + .62); root.add(board); { const b = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.31, .05), M.dark); b.position.set(CX, 3.32, ROOF.z0 + .59); b.castShadow = true; root.add(b); }
  const score = [0, 0]; let human = false, level = 0; try { level = clamp(+localStorage.getItem('soohoo-roof-level') || 0, 0, 2); } catch (e) {}
  function drawBoard() { const g = pen(boardC); g.fillStyle = '#15171c'; g.fillRect(0, 0, 1024, 400); for (const k of [0, 1]) { const x = 120 + k * 470; g.fillStyle = k ? '#2f6fc2' : '#e8a321'; g.fillRect(x, 92, 314, 286); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, 232, 314, 5); g.fillStyle = k ? '#fff' : '#15171c'; g.textAlign = 'center'; g.font = '900 290px Archivo, sans-serif'; g.fillText(String(score[k]), x + 157, 338); g.fillStyle = '#efece3'; g.font = "800 54px Archivo, 'Noto Sans TC', sans-serif"; g.fillText(human ? ['YOU 你', 'THEM 佢哋'][k] : ['NEAR 近', 'FAR 遠'][k], x + 157, 68, 310); } g.fillStyle = '#efece3'; g.font = '900 100px Archivo, sans-serif'; g.fillText(':', 512, 270); boardT.needsUpdate = true; }
  drawBoard(); document.fonts.load("900 100px Archivo").then(drawBoard).catch(() => {});

  /* where it will come down, how long until then, and where you are pointing */
  const flat = (r0, r1, color, seg = 48) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, seg).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, toneMapped: false })); m.position.y = .012; m.renderOrder = 4; m.visible = false; root.add(m); return m; };
  const mark = flat(.4, .47, 0xffffff), close = flat(.955, 1, 0xffe08a, 64), aimM = flat(.4, .5, 0xffd23e); { const c = new THREE.Mesh(new THREE.PlaneGeometry(.62, .07).rotateX(-Math.PI / 2), aimM.material), d = c.clone(); d.rotation.y = Math.PI / 2; aimM.add(c, d); }
  const airM = new THREE.Mesh(new THREE.RingGeometry(.95, 1, 56), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, depthTest: false, toneMapped: false })), air0 = new THREE.Mesh(new THREE.RingGeometry(.21, .235, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false, toneMapped: false })); for (const m of [airM, air0]) { m.renderOrder = 6; m.visible = false; root.add(m); }

  // the floor of the court, the net and the board are what you click
  { const p = new THREE.Mesh(new THREE.PlaneGeometry(C.x1 - C.x0 + 2, C.z1 - C.z0 + 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ visible: false })); p.position.set(CX, .01, NET); const q = new THREE.Mesh(new THREE.PlaneGeometry(C.x1 - C.x0 + 1, 1.2), new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })); q.position.set(CX, 2, NET); for (const m of [p, q, board]) { m.userData.go = 'court'; hits.push(m); if (m !== board) root.add(m); } }

  /* sounds */
  let buf = null, asked = false, ear = 1, last = -1;
  const sounds = () => { if (asked || !A.c) return; asked = true; fetch('audio/ball.mp3').then(r => r.arrayBuffer()).then(b => A.c.decodeAudioData(b)).then(b => { buf = b; }).catch(() => { asked = false; }); };
  function play(kind, v, rate = 1) { v *= ear; if (!A.on || !buf || v < .006) return; const l = CUTS[kind]; let i; do i = Math.random() * l.length | 0; while (l.length > 1 && i === last); last = i; const s = A.c.createBufferSource(), g = A.c.createGain(), p = A.c.createStereoPanner(); s.buffer = buf; s.playbackRate.value = rate * rnd(.95, 1.05); g.gain.value = v * 1.4; p.pan.value = clamp((ball.position.x - camera.position.x) / 9, -.7, .7); s.connect(g).connect(p).connect(A.to); s.start(0, ...l[i]); }

  /* ---------- the four, and how they stand ---------- */
  const P = [0, 1, 2, 3].map(i => ({ i, side: i < 2 ? 0 : 1, x: 0, z: 0, gx: 0, gz: 0, spd: 3.2, yaw: i < 2 ? 0 : Math.PI, lift: 0, crouch: .3, lean: 0, twist: 0, up: 0, ph: Math.random() * 6, v: 0, hands: [V(-.22, .95, .3), V(.22, .95, .3)], feet: [V(-.16, 0, 0), V(.16, 0, 0)], act: null, cheer: 0, wait: 0 }));
  const out = s => (s ? -1 : 1); // from the net towards that side's back line
  const homes = (s, how) => { const d = out(s), [a, b] = s ? [P[2], P[3]] : [P[1], P[0]]; // a stays near the net and sets, b covers the back
    if (how === 'serve') { a.gx = CX + (s ? -1.7 : 1.7); a.gz = NET + d * 3.9; b.gx = CX - (s ? -1.7 : 1.7); b.gz = NET + d * 4.2; } else { a.gx = CX + (s ? -1.2 : 1.2); a.gz = NET + d * 1.5; b.gx = CX; b.gz = NET + d * 4; } };
  for (const p of P) { homes(p.side, 'serve'); } for (const p of P) { p.x = p.gx; p.z = p.gz; }

  /* ---------- the ball ---------- */
  const b = { from: V(CX, 1, -3), v: V(), t: 0, T: 1, to: V(), spin: V(1, 0, 0), rate: 4 }; const at = (t, o) => o.set(b.from.x + b.v.x * t, b.from.y + b.v.y * t - G / 2 * t * t, b.from.z + b.v.z * t);
  let now = 0, phase = 'rest', turn = 0, due = 0, who = null, spot = V(), nextT = 1, server = 0, isOut = false, touchedBy = 0, clicked = -9, lastQ = 1, blocked = false, bounce = null, attackT = 0, taught = { serve: 0, pass: 0, hit: 0 }, crossed = 0;
  const aim = V(CX, 0, -12.5), mine = { x: CX, z: -5, on: false };
  function send(to, T) { b.from.copy(ball.position); b.to.copy(to); b.T = T; b.t = 0; b.v.set((to.x - b.from.x) / T, (to.y - b.from.y) / T + G / 2 * T, (to.z - b.from.z) / T); b.spin.set(b.v.z, 0, -b.v.x).normalize(); b.rate = Math.hypot(b.v.x, b.v.z) * 1.6 + 1; }
  const lob = (to, apex) => { const y = ball.position.y; apex = Math.max(apex, y + .15, to.y + .15); send(to, Math.sqrt(2 * (apex - y) / G) + Math.sqrt(2 * (apex - to.y) / G)); };
  /** over the net to a point on the floor, as fast as asked but never through the tape */
  function drive(x, z, T) { const to = V(x, R, z), k = (NET - ball.position.z) / (z - ball.position.z); for (let n = 0; n < 60; n++) { const t = T * k, y = ball.position.y + ((to.y - ball.position.y) / T + G / 2 * T) * t - G / 2 * t * t; if (y > C.top + R + .04) break; T += .03; } send(to, T); isOut = x < C.x0 - .05 || x > C.x1 + .05 || z > C.z1 + .05 || z < C.z0 - .05; }
  /** after a ball crosses: who takes it, where and when */
  function receive(side) {
    turn = side; phase = 'pass'; const h = .74, q = b.v.y + Math.sqrt(Math.max(0, b.v.y * b.v.y + 2 * G * (b.from.y - h))), tc = Math.min(b.T, q / G); at(tc, spot); due = now + tc; blocked = false;
    const two = P.filter(p => p.side === side), d = p => Math.hypot(p.x - spot.x, p.z - spot.z) + (human && p.i === 0 ? -.25 : 0); who = two.sort((p, r) => d(p) - d(r))[0]; const other = two[1], o = out(side), L = LEVELS[level];
    who.gx = spot.x; who.gz = spot.z + o * .42; who.spd = side && human ? L.run : human && who.i === 0 ? 5 : 3.9; who.wait = side && human ? L.think + .03 * crossed /* long rallies tire them */ : .08; crossed++; if (isOut) { who.gx = who.x; who.gz = who.z; } else who.act = { kind: 'bump', t: due };
    other.gx = clamp(spot.x + (spot.x > CX ? -1.7 : 1.7), C.x0 + 1, C.x1 - 1); other.gz = NET + o * 1.05; other.spd = 3.6; other.wait = .15;
    const foes = P.filter(p => p.side !== side); homes(1 - side); foes.forEach(p => { p.spd = 3; });
  }
  const live = () => human && !reduce; const mineNow = () => human && who === P[0];
  function quality() { const e = clicked - due; return Math.abs(e) < .075 ? 1 : Math.abs(e) < .16 ? .78 : Math.abs(e) < .34 ? .5 : .22; }
  function contact(p, kind, v, rate) { play(kind, v, rate); p.done = now; }

  function doServe() { const p = P[server], hu = human && server === 0, q = hu ? lastQ : human && p.side ? .35 + .5 * LEVELS[level].power : .3; let x, z; if (hu) { x = aim.x + rnd(-1, 1) * (1 - q) * 1.5; z = aim.z + rnd(-1, 1) * (1 - q) * 1.5; } else { const e = human && p.side ? LEVELS[level].edge : 1.5; x = rnd(C.x0 + e, C.x1 - e); z = NET - out(p.side) * rnd(2.6, 6 - e); } drive(x, z, 1.75 - .5 * q); contact(p, 'spike', .34 + .2 * q, 1.12); touchedBy = p.side; receive(1 - p.side); }
  function doPass(ok) { if (!ok) return; const p = who, o = out(turn), q = mineNow() ? lastQ : human && turn ? rnd(.55, 1) : .9, mate = P.find(r => r.side === turn && r !== p), bad = 1 - q; contact(p, 'bump', .5 + .15 * q); touchedBy = turn; blocked = false;
    if (human && turn === 0 && p.i === 1) { who = P[0]; toAttack(q, true); return; } // he passes it straight up for you
    who = mate; spot.set(clamp(CX + (mate.x - CX) * .4 + rnd(-1, 1) * bad * 1.6, C.x0 + .8, C.x1 - .8), 1.98, NET + o * (1.05 + bad * rnd(.2, 1.4))); lob(spot, 3.95 - bad * .5); due = now + b.T; phase = 'set'; mate.gx = spot.x; mate.gz = spot.z + o * .12; mate.spd = 4.6; mate.wait = 0; mate.act = { kind: 'set', t: due };
    p.gx = clamp(spot.x + (p.x < spot.x ? -1.5 : 1.5), C.x0 + .8, C.x1 - .8); p.gz = NET + o * 3; p.spd = 3; p.wait = .25; }
  function toAttack(q, high) { const o = out(turn), p = who, side = p.x < CX ? -1 : 1; spot.set(clamp(high ? clamp(p.x, C.x0 + 1.2, C.x1 - 1.2) : ball.position.x + side * rnd(1.1, 1.9), C.x0 + .75, C.x1 - .75), 2.94, NET + o * (.62 + (1 - q) * .5)); lob(spot, 4.35 - (1 - q) * .35); due = now + b.T; phase = 'hit'; attackT = due; p.gx = spot.x - .13 * (turn ? -1 : 1); p.gz = spot.z + o * 2.5; p.spd = 4.2; p.wait = 0; p.act = { kind: 'spike', t: due };
    const foes = P.filter(r => r.side !== turn).sort((a, c) => Math.abs(a.z - NET) - Math.abs(c.z - NET)), L = LEVELS[level], block = human ? (turn ? 0 : L.block) : .25, [f, k] = foes;
    if (Math.random() < block && !(human && f.i === 0)) { f.gx = clamp(spot.x + rnd(-.5, .5) * (1.3 - L.block), C.x0 + .5, C.x1 - .5); f.gz = NET - o * .42; f.spd = 4; f.wait = .3; f.act = { kind: 'block', t: due + .06 }; k.gx = CX + (spot.x < CX ? .9 : -.9); k.gz = NET - o * 4.1; } else { f.gx = CX + (spot.x < CX ? -1.7 : 1.7); f.gz = NET - o * 3.2; k.gx = CX + (spot.x < CX ? 1.5 : -1.5); k.gz = NET - o * 4.3; } }
  function doSet() { const p = who, q = human && turn ? rnd(.7, 1) : lastQ; contact(p, 'set', .3); who = P.find(r => r.side === turn && r !== p); toAttack(Math.max(.6, q)); }
  function doHit() { const p = who, o = out(turn), hu = mineNow(), foes = P.filter(r => r.side !== turn); let x, z, T, v = .5;
    if (hu) { const q = lastQ; x = aim.x + rnd(-1, 1) * (1 - q) * 1.4; z = aim.z + rnd(-1, 1) * (1 - q) * 1.4; T = q > .9 ? .5 : q > .7 ? .64 : q > .4 ? .95 : 1.35; v = .3 + .5 * q; }
    else { const L = LEVELS[level], pow = human ? L.power * rnd(.6, 1.1) : .12, e = human ? L.edge : 1.4; let best = -1; for (let n = 0; n < (human ? 2 + 5 * L.power : 1); n++) { const X = rnd(C.x0 + e, C.x1 - e), Z = NET - o * rnd(2, 6 - e), d = Math.min(...foes.map(f => Math.hypot(f.x - X, f.z - Z))); if (d > best) { best = d; x = X; z = Z; } } if (human && Math.random() < L.wild * .16) x += (x > CX ? 1 : -1) * rnd(.6, 1.4); T = 1.55 - .95 * pow; v = .3 + .4 * pow; }
    drive(x, z, T); contact(p, 'spike', v, hu && lastQ > .9 ? .94 : 1.04); touchedBy = turn; const wall = foes.find(f => f.act?.kind === 'block'), k = (NET - b.from.z) / b.v.z, xn = b.from.x + b.v.x * k, yn = b.from.y + b.v.y * k - G / 2 * k * k;
    if (wall && Math.abs(xn - wall.gx) < .4 && yn < 2.98 && Math.abs(wall.x - wall.gx) < .5) b.stop = { t: k * .92, wall }; receive(1 - turn); }
  function block() { const w = b.stop.wall; b.stop = null; contact(w, 'bump', .7, .9); shake = 1; shakeX = ball.position.x; const o = -out(w.side); blocked = true; const s = 1 - w.side; send(V(clamp(ball.position.x + rnd(-.7, .7), C.x0, C.x1), R, NET - o * -1 * rnd(.7, 1.9) * 1), rnd(.55, .75)); isOut = false; touchedBy = w.side; turn = s; phase = 'pass'; const [a] = P.filter(p => p.side === s).sort((p, r) => Math.hypot(p.x - b.to.x, p.z - b.to.z) - Math.hypot(r.x - b.to.x, r.z - b.to.z)); who = a; spot.copy(b.to); due = now + b.T * .82; a.gx = spot.x; a.gz = spot.z + out(s) * .4; a.wait = .12; a.act = { kind: 'bump', t: due }; }

  function point() { // the ball is on the floor
    const s = isOut ? 1 - touchedBy : ball.position.z > NET ? 1 : 0, won = s; phase = 'dead'; nextT = now + (human ? 1.75 : 2.6); server = won === 0 ? (human ? 0 : Math.random() * 2 | 0) : 2 + (Math.random() * 2 | 0); for (const p of P) { p.act = null; if (p.side === won) p.cheer = human ? 1.1 : .5; }
    if (human) { score[won]++; drawBoard(); const me = won === 0; if (blocked && !me) say('Blocked. Aim round them 避開佢'); else if (isOut) say(me ? 'Out! Your point 出界' : 'Out 出界'); else say(me ? ['Your point 靚波', 'Nobody there 冇人守', 'Yours 入咗'][Math.random() * 3 | 0] : ['Their point 佢哋攞分', 'On the floor 跌咗'][Math.random() * 2 | 0]); if (score[won] >= WIN) { over(won === 0); return; } } }
  function over(me) { hint(''); say(`${score[0]} : ${score[1]} · ${me ? 'You win 贏咗！' : 'They win. Again? 再嚟過'}`); human = false; for (const p of P) p.cheer = p.side === (me ? 0 : 1) ? 3 : 0; nextT = now + 4.5; city.u.dim.value = 1; $('court-go').innerHTML = 'Again <span lang="zh-Hant">再嚟</span>'; for (const m of [mark, close, aimM, airM, air0]) m.visible = false; }
  function newRally() { phase = 'serve'; const p = P[server], d = out(p.side); homes(0, 'serve'); homes(1, 'serve'); p.gx = CX + (p.i % 2 ? 1.4 : human ? -.7 : -1.4) * (p.side ? -1 : 1); p.gz = NET + d * 6.35; p.spd = 4; for (const q of P) { q.wait = 0; q.act = null; if (q !== p) q.spd = 3; } who = p; turn = p.side; due = 1e9; nextT = now + (human ? 1.15 : 1.4); isOut = false; b.stop = null; lastQ = 1; clicked = -9; crossed = 0; phase = 'walk'; }
  function toss() { const p = who, d = out(p.side); phase = 'serve'; p.act = { kind: 'serve', t: now + 1.15 }; spot.set(p.x + .1 * d, 2.36, p.z - d * .34); send(spot, 1.15); due = now + 1.15; }
  const held = (p, o) => { const h = p.hands[0]; return o.set(p.x + Math.cos(p.yaw) * h.x + Math.sin(p.yaw) * h.z, p.lift + h.y + .1, p.z + Math.sin(p.yaw) * h.x - Math.cos(p.yaw) * h.z); };

  function teach(k, s) { if (!human) return; hint(taught[k] < 3 ? s : ''); }
  /** which moment is yours to click, if any */
  const myMoment = () => (human && who === P[0] && ['serve', 'pass', 'hit'].includes(phase) && !isOut ? phase : null);

  function step(dt) {
    now += dt; if (phase === 'rest') { if (now > nextT) { server = Math.random() * 4 | 0; newRally(); } return; }
    if (phase === 'walk') { held(who, ball.position); if (now > nextT && Math.hypot(who.x - who.gx, who.z - who.gz) < .35) { toss(); if (mineNow()) teach('serve', 'Point where it should land · click when the ring closes'); } return; }
    if (phase === 'dead') { bounce ||= { v: V(b.v.x * .45, Math.abs(b.v.y - G * b.t) * .55, b.v.z * .45), n: 0 }; const q = bounce; q.v.y -= G * 1.4 * dt; ball.position.addScaledVector(q.v, dt); if (ball.position.y < R) { ball.position.y = R; if (q.v.y < -.6) { q.n++; play('floor', Math.min(.4, -q.v.y * .09), 1.1); } q.v.y = Math.abs(q.v.y) > .5 ? -q.v.y * .6 : 0; q.v.x *= .8; q.v.z *= .8; } const zb = ROOF.z0 + .75, xb = ROOF.x0 + .95; if (ball.position.z < zb) { ball.position.z = zb; q.v.z = Math.abs(q.v.z) * .5; } if (ball.position.x < xb) { ball.position.x = xb; q.v.x = Math.abs(q.v.x) * .5; } if (ball.position.x > 9.6 || ball.position.z > -.4) { q.v.x *= -.4; q.v.z *= -.4; ball.position.x = Math.min(ball.position.x, 9.6); ball.position.z = Math.min(ball.position.z, -.4); } if (now > nextT) { bounce = null; if (!human) score[0] = score[1] = 0, drawBoard(); newRally(); } return; }
    bounce = null; b.t += dt; at(b.t, ball.position); ball.rotateOnWorldAxis(b.spin, b.rate * dt);
    if (b.stop && b.t >= b.stop.t) { block(); return; }
    const me = mineNow(), late = me && !isOut ? .14 : 0; // (a click a moment late still counts)
    if (me && now >= due && now < due + late && clicked < due - .45 && !auto()) return void floor();
    if (now >= due) {
      if (me) { lastQ = clicked >= due - .45 ? quality() : auto() ? .4 : -1; if (lastQ > 0 && clicked >= due - .45) tell(); }
      if (phase === 'serve') { if (me && lastQ < 0) lastQ = .22; taught.serve++; doServe(); }
      else if (phase === 'pass') { const p = who, near = Math.hypot(p.x - spot.x, p.z - (spot.z + out(turn) * .42)) < (me ? 1.05 : human && turn ? LEVELS[level].reach : .8), ok = !isOut && near && lastQ > 0 && !p.spent; if (ok) { if (me) taught.pass++; doPass(true); if (mineNow() && phase === 'hit') teachHit(); } else { due = 1e9; if (me && !isOut) say(near ? 'Click as the ring closes 圈合埋就㩒' : 'Run under it 走去波下面'); } }
      else if (phase === 'set') { lastQ = Math.max(.5, lastQ); doSet(); if (mineNow()) teachHit(); }
      else if (phase === 'hit') { if (me && lastQ < 0) lastQ = .22; if (me) taught.hit++; doHit(); if (human) hint(''); if (mineNow() && !isOut) teach('pass', 'Run under it with the mouse · click when the ring closes'); }
      clicked = -9; if (phase === 'pass' && mineNow() && !isOut) teach('pass', auto() || touch ? 'Click when the ring closes' : 'Run under it with the mouse · click when the ring closes');
    }
    floor();
  }
  function floor() { if (ball.position.y <= R + .001 && b.v.y - G * b.t < 0) { ball.position.y = R; play('floor', .5); if (Math.abs(ball.position.z - NET) < .3) shake = .6; point(); } }
  const teachHit = () => teach('hit', 'Now yours: point where nobody stands · click when the ring closes');
  const auto = () => level === 0 || touch; let touch = false;
  function tell() { const e = clicked - due; if (phase === 'hit' || phase === 'serve') say(Math.abs(e) < .075 ? 'Perfect 啱啱好' : e < 0 ? 'A little early 早咗少少' : 'A little late 遲咗少少'); }

  /* ---------- bodies ---------- */
  const T0 = [V(), V()], Q0 = [V(), V()];
  function body(p, dt, still) {
    if (p.wait > 0) p.wait -= dt; const a = p.act, ta = a ? now - a.t : 9; if (a && ta > .55) { p.act = null; } let gx = p.gx, gz = p.gz, spd = p.spd; const o = out(p.side);
    if (a?.kind === 'spike') { if (ta > -.92) { gx = spot.x - .13 * (p.side ? -1 : 1); gz = spot.z + o * .34; spd = 4.4; } if (ta > .02) { gx = p.x; gz = p.z; } } else if (a?.kind === 'block' && ta > -.1) { gx = p.x; gz = p.z; }
    if (human && p.i === 0 && phase === 'pass' && who === p && !auto() && mine.on) { gx = mine.x; gz = mine.z; if (Math.hypot(gx - spot.x, gz - spot.z - .42) < .75 && !isOut) { gx = spot.x; gz = spot.z + .42; } spd = 5; } // you run where you point, and the last step is done for you
    const dx = gx - p.x, dz = gz - p.z, d = Math.hypot(dx, dz), want = p.wait > 0 || still ? 0 : Math.min(spd, d * 7); p.v += (want - p.v) * Math.min(1, dt * 11); if (d > .012) { const m = Math.min(d, p.v * dt); p.x += dx / d * m; p.z += dz / d * m; } p.ph += p.v * dt * 5.4;
    const run = clamp(p.v / 3, 0, 1), toBall = Math.atan2(ball.position.x - p.x, -(ball.position.z - p.z)), front = p.side ? Math.PI : 0; let yaw = a && ['spike', 'block', 'serve'].includes(a.kind) ? front : phase === 'dead' ? toBall : front + clamp(((toBall - front + 9.4248) % 6.2832) - 3.1416, -.95, .95) * .8; let e = ((yaw - p.yaw + 9.4248) % 6.2832) - 3.1416; p.yaw += e * Math.min(1, dt * 9);
    let c = .34, lean = .06, lift = 0, tw = 0, up = 0, sharp = 14; const [L, Rr] = T0, [fl, fr] = Q0; L.set(-.2, .92, .3); Rr.set(.2, .92, .3);
    // the feet: standing, running (they turn into the direction of the run), or hanging in the air
    const st = Math.sin(p.ph), co = Math.cos(p.ph), side = d > .05 ? Math.sin(Math.atan2(dx, -dz) - p.yaw) : 0, ahead = d > .05 ? Math.cos(Math.atan2(dx, -dz) - p.yaw) : 1, k = run * .34; fl.set(-.17 + st * k * side, Math.max(0, co) * .17 * run, st * k * ahead); fr.set(.17 - st * k * side, Math.max(0, -co) * .17 * run, -st * k * ahead);
    if (run > .1) { L.lerp(T1.set(-.22, 1.02, .16 - st * .24), run); Rr.lerp(T1.set(.22, 1.02, .16 + st * .24), run); c = .34 - .14 * run; lean = .06 + .16 * run * ahead; }
    if (a) { if (a.kind === 'bump' && ta > -.5) { const s = clamp((ta + .14) / .14, 0, 1) * (ta < .3 ? 1 : 0); L.set(-.04, .62 + .22 * s, .5); Rr.set(.04, .62 + .22 * s, .5); c = .72 - .42 * s; lean = .12; sharp = 22; }
      else if (a.kind === 'set' && ta > -.5) { const s = clamp((ta + .06) / .12, 0, 1); L.set(-.1, 1.78 + .24 * s, .16); Rr.set(.1, 1.78 + .24 * s, .16); c = .34 - .3 * s; up = 1; sharp = 22; }
      else if (a.kind === 'spike') { if (ta > -.36 && ta < .36) { lift = .76 * (1 - (ta / .36) ** 2); fl.set(-.1, .1, -.22); fr.set(.12, .04, -.1); c = .1; } else if (ta > -.62 && ta < -.3) c = .75; if (ta > -.4) { if (ta < -.07) { L.set(-.16, 2.02, .3); Rr.set(.26, 1.72, -.24); tw = .5; lean = -.12; } else if (ta < .1) { L.set(-.2, 1.35, .28); Rr.set(.1, 2.16, .24); tw = -.3; lean = .16; sharp = 40; } else { L.set(-.24, 1.05, .1); Rr.set(-.06, 1.1, .46); tw = -.5; lean = .3; } up = 1; } }
      else if (a.kind === 'block') { if (ta > -.34 && ta < .34) { lift = .5 * (1 - (ta / .34) ** 2); fl.set(-.12, .06, -.06); fr.set(.12, .06, -.06); } if (ta > -.4 && ta < .4) { L.set(-.14, 2.14, .22); Rr.set(.14, 2.14, .22); c = .08; up = 1; } }
      else if (a.kind === 'serve') { if (ta < -.95) { L.set(-.06, 1.05, .42); Rr.set(.16, 1.1, .3); } else if (ta < -.12) { L.set(-.12, 1.98, .3); Rr.set(.28, 1.7, -.22); tw = .5; lean = -.1; up = 1; } else { L.set(-.22, 1.1, .2); Rr.set(ta < .1 ? .1 : -.04, ta < .1 ? 2.12 : 1.2, .3); tw = -.35; lean = .16; sharp = 36; } c = .1; } }
    if (phase === 'walk' && who === p) { L.set(-.05, 1.02, .4); Rr.set(.16, 1, .34); c = .06; }
    if (p.cheer > 0) { p.cheer -= dt; const j = Math.abs(Math.sin(p.cheer * 7)); L.set(-.3, 1.9 + .1 * j, .06); Rr.set(.3, 1.9 + .1 * j, .06); lift = j * .16; c = .1; up = 1; }
    const f = Math.min(1, dt * sharp), s = Math.min(1, dt * 12); p.hands[0].lerp(L, f); p.hands[1].lerp(Rr, f); p.feet[0].lerp(fl, Math.min(1, dt * 24)); p.feet[1].lerp(fr, Math.min(1, dt * 24)); p.crouch += (c - p.crouch) * s; p.lean += (lean - p.lean) * s; p.twist += (tw - p.twist) * Math.min(1, dt * 16); p.up += (up - p.up) * s; p.lift = lift > 0 ? lift : p.lift * Math.exp(-dt * 20); figs.draw(p.i, p);
  }
  const T1 = V();

  /* ---------- pointing and clicking ---------- */
  const floorP = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitP = V();
  const setLevel = l => { level = l; try { localStorage.setItem('soohoo-roof-level', l); } catch (e) {} document.querySelectorAll('[data-level]').forEach(x => x.setAttribute('aria-pressed', +x.dataset.level === l)); }; setLevel(level); document.querySelectorAll('[data-level]').forEach(x => { x.onclick = () => setLevel(+x.dataset.level); });
  const api = {
    get playing() { return human; }, sounds, P, b, ball, score, setLevel, state: () => ({ now, due, phase, turn, who: who?.i, spot, isOut, blocked, aim, mine, isMine: myMoment() }),
    start() { if (human) return; human = true; score[0] = score[1] = 0; drawBoard(); for (const p of P) { p.act = null; p.cheer = 0; } bounce = null; server = 0; taught = { serve: 0, pass: 0, hit: 0 }; newRally(); nextT = now + 1.3; aim.set(CX + 1, 0, -12.6); touch = matchMedia('(hover: none)').matches; hint(`First to ${WIN}. You are in yellow 你着黃色`); renderer.domElement.focus?.(); },
    stop() { if (!human) return; human = false; hint(''); for (const m of [mark, close, aimM, airM, air0]) m.visible = false; score[0] = score[1] = 0; drawBoard(); nextT = Math.max(nextT, now + .5); },
    point(ray) { if (!ray.ray.intersectPlane(floorP, hitP)) { hitP.set(aim.x, 0, C.z0 + .6); } if (hitP.z < NET + .1) { aim.set(clamp(hitP.x, C.x0 - .7, C.x1 + .7), 0, clamp(hitP.z, C.z0 - .7, NET - .7)); mine.z = NET + .5; mine.x = clamp(hitP.x, C.x0, C.x1); } else { mine.x = clamp(hitP.x, C.x0 - .6, C.x1 + .6); mine.z = clamp(hitP.z, NET + .4, C.z1 + 1.4); } mine.on = true; },
    hit() { if (!human) return; const m = myMoment(); if (m && now > due - .6) { if (clicked < due - .45) clicked = now; } },
    key(e, down) { if (!human) return false; const k = e.key; if (k === ' ' || k === 'Enter') { if (down && !e.repeat) api.hit(); return true; } const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k]; if (!d) return false; if (down) { aim.x = clamp(aim.x + d[0] * .55, C.x0 - .5, C.x1 + .5); aim.z = clamp(aim.z + d[1] * .55, C.z0 - .5, NET - .7); mine.x = clamp(mine.x + d[0] * .6, C.x0, C.x1); mine.z = clamp(mine.z + d[1] * .6, NET + .4, C.z1 + 1); mine.on = true; } return true; },
    tick(dt, t, cam) {
      const far = Math.hypot(cam[0] - CX, cam[2] - NET); ear = human ? 1 : clamp(1.25 - far / 13, 0, 1) * .5; if (reduce && !human) { if (!api.drawn) { for (const p of P) body(p, .5, true); figs.done(); ball.position.set(CX + 1.7, R, -4.6); api.drawn = true; } return; }
      step(dt); for (const p of P) body(p, dt); figs.done(); const m = myMoment();
      const ring = human && m === 'pass' || human && phase === 'pass' && who === P[0] && isOut; mark.visible = close.visible = ring; if (ring) { const left = clamp((due - now) / 1.1, 0, 1); mark.position.set(isOut ? b.to.x : spot.x, .012, isOut ? b.to.z : spot.z); mark.material.color.setHex(isOut ? 0xff5a48 : left < .08 ? 0xffd23e : 0xffffff); close.visible = !isOut; close.position.copy(mark.position); close.scale.setScalar(.47 + left * 1.5); close.material.opacity = .95; }
      const sky = m === 'serve' || m === 'hit'; airM.visible = air0.visible = sky; aimM.visible = human && (sky || phase === 'set' && turn === 0 || phase === 'walk' && who === P[0]); if (sky) { const left = clamp((due - now) / 1.1, 0, 1); for (const o of [airM, air0]) { o.position.copy(spot); o.quaternion.copy(camera.quaternion); } airM.scale.setScalar(.235 + left * .9); air0.material.color.setHex(left < .08 ? 0xffd23e : 0xffffff); } if (aimM.visible) { aimM.position.set(aim.x, .014, aim.z); const o = aim.x < C.x0 || aim.x > C.x1 || aim.z < C.z0; aimM.material.color.setHex(o ? 0xff5a48 : 0xffd23e); aimM.rotation.y = t * .6; }
      shake *= Math.exp(-dt * 2.6); if (!reduce && far < 16) { const p = netG.attributes.position; for (let i = 0; i < p.count; i++) { const x = rest[i * 3], y = rest[i * 3 + 1], free = .5 + y * -.6; p.array[i * 3 + 2] = Math.sin(x * 1.3 + t * 1.1) * .012 * (1 + free) + shake * Math.sin(t * 19 - Math.abs(x + CX - shakeX) * 3) * .1 * Math.exp(-Math.abs(x + CX - shakeX) * .5); } p.needsUpdate = true; }
      if (far < 17) renderer.shadowMap.needsUpdate = true;
    },
  };
  return api;
}
