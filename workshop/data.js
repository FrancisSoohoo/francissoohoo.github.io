// Section 03: the classifier as a marble run. The tree is trained here and now by the page's own code (js/tree.js); every
// bead is one of its 303 synthetic patients and rolls through the splits it really takes. Ink beads have the disease,
// white ones do not. A yellow bin says "at risk". So a bead of the wrong kind in a bin is a mistake you can see.
import * as THREE from 'three';
import { thing, paint, write, print, ext, shape, raw, LINE, FINE, SOFT, HAIR, PAPER, INK, GREY, MID, RULE, PALE, ZINC, OAK, MONO } from './look.js';
import { FEATURES, makeData, fit, weights, score, stratSplit, leaves, depthOf } from '../js/tree.js';
import { clamp, easeInOut, reduced } from '../js/util.js';

const BX = 2430, BY = 1270, BW = 4180, BH = 1820, Z = -17395, R = 18; // the board
export function buildData(ws) {
  const S = ws.still, rows = makeData(), split = stratSplit(rows, .3, 11), all = new Set(FEATURES.map(f => f.key)), w = weights(rows, split.train, true);
  let depth = 4, set = 'test', tree = null, sc = null, stat = 'Tap the hopper to pour the patients', roll = false, clock = 0, best = null;
  S.box(BW + 90, BH + 90, 34, BX, BY, Z + 12, INK); const tex = paint(2508, 1092, () => { }); S.sign(tex, BW, BH, BX, BY, Z + 30, { m: { amb: .62 }, recv: true });
  for (const [px, py] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) S.cyl(16, 16, 10, BX + px * (BW / 2 + 22), BY + py * (BH / 2 + 22), Z + 34, ZINC, { r: [Math.PI / 2, 0, 0], line: FINE, n: 6 });
  // hopper at the top, catch rail at the bottom
  const HX = BX, HY = BY + BH / 2 + 40; S.at([HX, HY, Z + 110], [0, 0, 0], b => { b.geo(ext(shape([[-190, 150], [190, 150], [46, -30], [46, -90], [-46, -90], [-46, -30]]), 130), [0, 0, 0], PAPER); b.sign(paint(600, 200, g => { write(g, '303', 300, 120, 130, { w: 900, wide: 'extra-condensed', align: 'center' }); write(g, 'patients 病人', 300, 180, 50, { w: 700, align: 'center' }); }), 260, 87, 0, 72, 66, { m: { amb: .7 } }); });
  S.sign(paint(1500, 150, (g, w, h) => { const key = (x, fill, a, b) => { g.lineWidth = 6; g.beginPath(); g.arc(x, 75, 26, 0, 7); g.fillStyle = fill; g.fill(); g.strokeStyle = '#111'; g.stroke(); write(g, a, x + 44, 64, 46, { w: 750 }); write(g, b, x + 44, 120, 40, { w: 700, color: '#47473F' }); }; key(40, '#111', 'has the disease', '患病'); key(490, '#F2F2EE', 'does not', '健康'); g.fillStyle = '#E3B505'; g.fillRect(830, 49, 52, 52); g.lineWidth = 6; g.strokeRect(830, 49, 52, 52); write(g, 'the tree says “at risk”', 902, 64, 46, { w: 750 }); write(g, '決策樹判為高危', 902, 120, 40, { w: 700, color: '#47473F' }); }, { bg: 'none' }), 1750, 175, 3640, BY + BH / 2 + 165, -17398, { m: { amb: .7, transparent: true } });
  // rails, pegs and bins are many copies of three shapes
  const inst = (g, m, n, line) => { const o = new THREE.InstancedMesh(g, m, n); o.count = 0; o.castShadow = o.receiveShadow = false; o.frustumCulled = false; ws.scene.add(o); return o; };
  const rail = inst(new THREE.BoxGeometry(1, 9, 44), print(INK, { amb: .6 }), 140), peg = inst(new THREE.CylinderGeometry(19, 19, 60, 18).rotateX(Math.PI / 2), print(ZINC, { amb: .45, glow: 1 }), 70), wallB = inst(new THREE.BoxGeometry(8, 1, 46), print(INK, { amb: .6 }), 140);
  const bead = inst(new THREE.SphereGeometry(R, 14, 10), print(0xffffff, { own: true, amb: .8 }), 303), rim = inst(new THREE.SphereGeometry(R + 2.6, 14, 10), new THREE.MeshBasicMaterial({ color: raw(INK), side: THREE.BackSide }), 303); bead.setColorAt(0, raw(PAPER));
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), C = new THREE.Vector3(), AX = new THREE.Vector3(0, 0, 1);
  const px = v => (v - BX) / BW * 2508 + 1254, py = v => 546 - (v - BY) / BH * 1092, TOP = BY + BH / 2 - 110, LEAF = BY - BH / 2 + 560, FLOOR = BY - BH / 2 + 74;

  function grow() {
    tree = fit(rows, w, split.train, { depth, minLeaf: 5, crit: 'gini', features: all }); const L = leaves(tree), D = depthOf(tree), gap = (BW - 200) / L.length; L.forEach((n, i) => { n.x = BX - (BW - 200) / 2 + gap * (i + .5); n.y = LEAF; n.risk = n.p >= .5; n.bw = Math.min(gap - 22, 560); n.got = [0, 0]; });
    const place = (n, k) => { if (!n.split) return n.x; n.yes.left = true; const a = place(n.yes, k + 1), b = place(n.no, k + 1); n.x = (a + b) / 2; n.y = TOP - (TOP - LEAF - 60) * k / Math.max(1, D); return n.x; }; place(tree, 0);
    let r = 0, p = 0, q = 0; const walk = n => { if (!n.split) return; P.set(n.x, n.y, Z + 62); M.makeTranslation(P.x, P.y, P.z); peg.setMatrixAt(p++, M); for (const c of [n.yes, n.no]) { const dx = c.x - n.x, y1 = c.split ? c.y + 26 : c.y + 40, dy = y1 - (n.y - 34), len = Math.hypot(dx, dy); Q.setFromAxisAngle(AX, Math.atan2(dy, dx)); C.set(len, 1, 1); M.compose(P.set(n.x + dx / 2, n.y - 34 + dy / 2 - 12, Z + 54), Q, C); rail.setMatrixAt(r++, M); } walk(n.yes); walk(n.no); }; walk(tree);
    for (const n of L) for (const s of [-1, 1]) { M.compose(P.set(n.x + s * (n.bw / 2 + 4), (LEAF + FLOOR) / 2 - 6, Z + 54), Q.identity(), C.set(1, LEAF - FLOOR - 10, 1)); wallB.setMatrixAt(q++, M); }
    rail.count = r; peg.count = p; wallB.count = q; rail.instanceMatrix.needsUpdate = peg.instanceMatrix.needsUpdate = wallB.instanceMatrix.needsUpdate = true; bead.count = rim.count = 0; roll = false; sc = null; paintBoard(); ws.wake();
  }
  function paintBoard() {
    tex.userData.redraw((g, W, H) => {
      g.fillStyle = '#F2F2EE'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(17,17,17,.1)'; g.lineWidth = 2; g.beginPath(); for (let i = 60; i < W; i += 60) { g.moveTo(i, 0); g.lineTo(i, H); } for (let i = 46; i < H; i += 60) { g.moveTo(0, i); g.lineTo(W, i); } g.stroke();
      const L = leaves(tree); for (const n of L) { const x = px(n.x) - n.bw * .3, bw = n.bw * .6, y0 = py(LEAF), y1 = py(FLOOR); g.fillStyle = n.risk ? '#E3B505' : '#FFFFFF'; g.fillRect(x, y0, bw, y1 - y0); g.fillStyle = '#111'; g.fillRect(x, y1, bw, 6); write(g, n.risk ? 'at risk' : 'clear', px(n.x), y1 + 32, 26, { w: 800, align: 'center', max: bw + 14 }); }
      const walk = n => { if (!n.split) return; const x = px(n.x), y = py(n.y), many = L.length > 12, fs = many ? 25 : 31; g.font = `800 ${fs}px "Archivo"`; if ('fontStretch' in g) g.fontStretch = 'condensed'; const tw = g.measureText(n.rule).width + 24; let bx = clamp(n === tree ? x + 92 : n.left ? x - tw + 16 : x - 16, 6, W - tw - 6); g.fillStyle = '#F2F2EE'; g.fillRect(bx, y - 72, tw, fs + 14); g.lineWidth = 3; g.strokeStyle = '#111'; g.strokeRect(bx, y - 72, tw, fs + 14); write(g, n.rule, bx + 12, y - 72 + fs + 2, fs, { w: 800 }); if (!many) { write(g, 'yes', x - 58, y + 12, 24, { w: 700, align: 'center', color: '#47473F' }); write(g, 'no', x + 56, y + 12, 24, { w: 700, align: 'center', color: '#47473F' }); } walk(n.yes); walk(n.no); }; walk(tree);
      // score, top left; key, top right
      write(g, set === 'test' ? 'New patients' : 'Patients it learned from', 34, 66, 48, { w: 850 }); write(g, sc ? `${Math.round(sc.acc * 100)}% right` : '– % right', 34, 146, 76, { w: 900, wide: 'extra-condensed' }); write(g, sc ? `missed ${sc.fn} with the disease` : stat, 34, 194, 34, { w: 700, max: 620 });
      write(g, 'Synthetic patients, real algorithm', W - 34, 52, 30, { w: 600, align: 'right', color: '#47473F' });
    });
  }
  let beads = [];
  function pour() {
    leaves(tree).forEach(n => { n.got = [0, 0]; n.fill = 0; }); const idx = split[set].slice(); for (let i = idx.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [idx[i], idx[j]] = [idx[j], idx[i]]; } sc = null; stat = 'Rolling…'; paintBoard();
    beads = idx.map((k, i) => { const path = [[HX + (Math.random() - .5) * 40, HY - 60], [tree.x, tree.y + 34]]; let n = tree; while (n.split) { const c = n.test(rows[k]) ? n.yes : n.no, s = Math.sign(c.x - n.x); path.push([n.x + s * 26, n.y - 16]); path.push([c.x - s * (c.split ? 16 : 0), c.y + (c.split ? 42 : 56)]); n = c; } const cols = Math.max(1, Math.floor(n.bw / (R * 2 + 1))), f = n.fill++, row = Math.floor(f / cols), col = f % cols; path.push([n.x - n.bw / 2 + R + 1 + col * (n.bw - R * 2 - 2) / Math.max(1, cols - 1), FLOOR + R + row * R * 1.86]); const T = []; let t = 0; for (let j = 1; j < path.length; j++) { const l = Math.hypot(path[j][0] - path[j - 1][0], path[j][1] - path[j - 1][1]); t += .1 + l / (j === path.length - 1 ? 1500 : 1150); T.push(t); } return { t0: i * (set === 'test' ? .05 : .026), path, T, y: rows[k].y, n, z: Z + 56 + (Math.random() - .5) * 16, done: false }; });
    bead.count = rim.count = beads.length; beads.forEach((b, i) => { bead.setColorAt(i, b.y ? INKC : PAPC); }); bead.instanceColor.needsUpdate = true; clock = reduced ? 99 : 0; roll = true; ws.wake();
  }
  const INKC = raw(0x1a1a1a), PAPC = raw(PAPER);
  const A = {
    pour, get depth() { return depth; }, setDepth(d) { depth = clamp(d | 0, 1, 6); label(); grow(); clearTimeout(A.tm); A.tm = setTimeout(pour, 260); }, setSet(s) { set = s; label(); grow(); pour(); }, get rolling() { return roll; }, get score() { return sc; },
    step(dt, near) {
      if (near && !A.once) { A.once = true; pour(); } if (!roll) return dialStep(dt); clock += dt; let left = 0;
      for (let i = 0; i < beads.length; i++) { const b = beads[i]; let t = clock - b.t0, x, y; if (t < 0) { M.makeScale(0, 0, 0); bead.setMatrixAt(i, M); rim.setMatrixAt(i, M); left++; continue; } const L = b.T.length; if (t >= b.T[L - 1]) { [x, y] = b.path[L]; if (!b.done) { b.done = true; if (i % 5 === 0) ws.tick?.(.1); } } else { left++; let j = 0; while (t > b.T[j]) j++; const s = j ? b.T[j - 1] : 0, k = (t - s) / (b.T[j] - s), [x0, y0] = b.path[j], [x1, y1] = b.path[j + 1], drop = j === L - 1 || j % 2 === 0; x = x0 + (x1 - x0) * k; y = y0 + (y1 - y0) * (drop ? k * k : k * (.55 + .45 * k)); } M.makeTranslation(x, y, b.z); bead.setMatrixAt(i, M); rim.setMatrixAt(i, M); }
      bead.instanceMatrix.needsUpdate = rim.instanceMatrix.needsUpdate = true; if (!left) { roll = false; sc = score(tree, rows, split[set]); paintBoard(); } dialStep(dt); return true;
    },
  };
  /* ---------- desk with the dial ---------- */
  const cx = 780, cz = -15650, dial = new THREE.Group(), sw = new THREE.Group();
  S.at([cx, 0, cz], [0, -.42, 0], b => { b.box(420, 40, 420, 0, 20, 0, GREY); b.box(150, 800, 150, 0, 440, 0, PAPER); b.at([0, 900, 0], [.5, 0, 0], c => { c.box(620, 60, 380, 0, 0, 0, INK); c.box(580, 10, 340, 0, 34, 0, PAPER, { line: FINE }); c.sign(paint(1160, 680, g => { g.lineWidth = 6; g.strokeRect(20, 20, 1120, 640); write(g, 'TREE DEPTH', 60, 96, 60, { w: 850 }); write(g, '樹深', 60, 160, 48, { w: 800 }); write(g, 'PATIENTS', 720, 96, 60, { w: 850 }); write(g, '病人', 720, 160, 48, { w: 800 }); g.lineWidth = 5; for (let i = 1; i < 7; i++) { const a = (-1.25 + (i - 1) / 5 * 1.5) * Math.PI; g.beginPath(); g.moveTo(330 + Math.cos(a) * 140, 420 + Math.sin(a) * 140); g.lineTo(330 + Math.cos(a) * 172, 420 + Math.sin(a) * 172); g.stroke(); write(g, String(i), 330 + Math.cos(a) * 206, 420 + Math.sin(a) * 206 + 18, 52, { w: 800, align: 'center' }); } write(g, 'NEW', 850, 268, 44, { w: 800, align: 'center' }); write(g, 'LEARNED FROM', 850, 600, 44, { w: 800, align: 'center' }); }), 572, 336, 0, 39.6, 0, { r: [-Math.PI / 2, 0, 0], m: { amb: .5 } }); });
    const m = b.M.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(0, 900, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(.5, 0, 0)), new THREE.Vector3(1, 1, 1))); for (const [g, x, z] of [[dial, -123, 40], [sw, 133, 40]]) { const h = new THREE.Group(); h.applyMatrix4(m); g.position.set(x, 34, z); h.add(g); ws.scene.add(h); } });
  thing(b => { b.cyl(56, 62, 44, 0, 22, 0, INK, { n: 32 }); b.box(12, 6, 60, 0, 47, -26, ZINC, { line: 0, m: { glow: 1, amb: .6 } }); }, dial); const lv = thing(b => { b.rod(9, 90, 0, 45, 0, GREY); b.ball(20, 0, 96, 0, ZINC, { m: { amb: .5, glow: 1 } }); b.ring(20, 0, 96, 0, LINE, 24, 'z'); }, sw); thing(b => b.cyl(34, 38, 14, 0, 7, 0, INK, { n: 24 }), sw);
  let da = null, la = null; function dialStep(dt) { const a = -(-.75 + (depth - 1) / 5 * 1.5) * Math.PI, l = set === 'test' ? -.5 : .5; da ??= a; la ??= l; if (Math.abs(a - da) + Math.abs(l - la) < .002) return false; const k = 1 - Math.exp(-dt * 14); da += (a - da) * k; la += (l - la) * k; dial.rotation.y = da; lv.rotation.x = la; return true; } dial.rotation.y = -(-.75 + 3 / 5 * 1.5) * Math.PI; lv.rotation.x = -.5;
  const box = (w, h, d, p, parent) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); m.visible = false; m.position.set(...p); parent.add(m); return m; };
  ws.hot(box(170, 130, 170, [0, 40, 0], dial), { hint: () => `Tree depth ${depth}: click for deeper`, click: () => A.setDepth(depth % 6 + 1) }); ws.hot(box(150, 190, 170, [0, 70, 0], sw), { hint: 'Swap between patients it learned from and new ones', click: () => A.setSet(set === 'test' ? 'train' : 'test') });
  ws.hot(box(420, 300, 200, [HX, HY + 20, Z + 110], ws.scene), { hint: 'Pour the patients', click: pour }); ws.hot(box(BW, BH, 80, [BX, BY, Z + 40], ws.scene), { hint: 'Look closer', click(hit) { const x = clamp(hit.point.x, BX - BW / 2 + 800, BX + BW / 2 - 800); ws.look([x, BY + 60, Z + 2100], [x, BY, Z]); } });
  ws.solid([cx, 480, cz], [310, 480, 210]);
  const bar = document.getElementById('bar-data'), $ = s => bar?.querySelector(s); function label() { if (!bar) return; $('input').value = depth; $('output').textContent = depth; bar.querySelectorAll('.set').forEach(b => b.setAttribute('aria-checked', String(b.dataset.set === set))); }
  if (bar) { $('.pour').onclick = pour; $('input').oninput = e => A.setDepth(+e.target.value); bar.querySelectorAll('.set').forEach(b => { b.onclick = () => A.setSet(b.dataset.set); }); } label(); grow(); return A;
}
