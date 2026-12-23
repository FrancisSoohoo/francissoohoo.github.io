// The wall of the lift machine room. In Hong Kong every lift has a service record on the wall, a rating plate, and a
// panel to call the engineer: here they carry the record, the summary and the contact details.
import * as THREE from 'three';
import { picture, FRONT } from './set.js';
import { pen } from '../js/next.js';

const F = FRONT, FONT = (w, s, f = "Archivo, 'Noto Sans TC', sans-serif") => `${w} ${s}px ${f}`;
function wrap(g, text, x, y, w, lh, draw = true) { let line = ''; const out = []; for (const word of text.split(' ')) { const t = line ? line + ' ' + word : word; if (g.measureText(t).width > w && line) { out.push(line); line = word; } else line = t; } if (line) out.push(line); if (draw) out.forEach((l, i) => g.fillText(l, x, y + i * lh)); return out.length; }

export function buildBoards({ renderer, group, M, lampAt, facts, say, sound }) {
  const G = new THREE.Group(); group.add(G); const hits = [], tex = [], fresh = [];
  const board = (id, x, y, w, h, px, draw, o = {}) => { // it faces the harbour, so its left is at +x
    const g = new THREE.Group(); g.position.set(x, y, F - .022); g.rotation.y = Math.PI; G.add(g);
    const c = document.createElement('canvas'); c.width = Math.round(w * px); c.height = Math.round(h * px); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const redraw = () => { const k = pen(c); k.setTransform(1, 0, 0, 1, 0, 0); k.scale(px, px); draw(k, w, h); t.needsUpdate = true; }; fresh.push(redraw); tex.push(t);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: o.rough ?? .82, metalness: o.metal ?? 0, envMapIntensity: .5, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: o.self ?? .16 })); m.position.z = .0125; m.userData.go = id; g.add(m); hits.push(m); m.receiveShadow = true;
    if (o.frame !== 0) { const b = o.frame || .035; for (const [bw, bh, bx, by] of [[w + 2 * b, b, 0, h / 2 + b / 2], [w + 2 * b, b, 0, -h / 2 - b / 2], [b, h, w / 2 + b / 2, 0], [b, h, -w / 2 - b / 2, 0]]) { const q = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, .04), o.frameM || M.steel); q.position.set(bx, by, 0); q.castShadow = true; g.add(q); } }
    else { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, .022), M.steel); q.castShadow = true; g.add(q); }
    return { g, m, redraw, w, h, x, y };
  };
  let data = null;

  /* the record: what was done, for whom, when, newest first */
  const record = board('record', 5.1, 1.62, 3.3, 1.9, 780, (g, w, h) => {
    g.fillStyle = '#f3f0e6'; g.fillRect(0, 0, w, h); g.fillStyle = '#27433a'; g.fillRect(0, 0, w, .235); g.fillStyle = '#f3f0e6'; g.textBaseline = 'alphabetic'; g.font = FONT(900, .13); g.fillText('SERVICE RECORD', .07, .165); const tw = g.measureText('SERVICE RECORD').width; g.font = FONT(900, .115); g.fillText('維修記錄', .07 + tw + .07, .163);
    g.textAlign = 'right'; g.font = FONT(700, .042); g.fillText('LIFT No. FSH-MENG-29', w - .07, .105); g.font = FONT(600, .036); g.fillText('newest first · 最新在上', w - .07, .165); g.textAlign = 'left';
    const X = [.07, .2, 2.33, 2.66], rows = data?.rows || []; let y = .3; g.fillStyle = '#6b6a60'; g.font = FONT(700, .032); for (const [i, t] of ['No.', 'Work 工作', 'Place 地點', 'Date 日期'].entries()) g.fillText(t, X[i], y); y += .022;
    const total = rows.reduce((s, r) => { g.font = FONT(500, .0435); return s + .088 + wrap(g, r.text, 0, 0, w - X[1] - .09, .054, false) * .054 + .03; }, 0), gap = Math.max(0, (h - .085 - y - total) / Math.max(1, rows.length));
    rows.forEach((r, i) => { g.fillStyle = '#27433a'; g.fillRect(.07, y, w - .14, i ? .003 : .006); y += .066 + gap * .4; g.fillStyle = '#050506'; g.font = FONT(700, .042, "'JetBrains Mono', monospace"); g.fillText(r.no, X[0], y); g.font = FONT(850, .061); g.fillText(r.role, X[1], y); const rw = g.measureText(r.role).width; g.fillStyle = '#7a2d1e'; g.font = FONT(700, .046); g.fillText(r.org, X[1] + rw + .04, y, X[2] - X[1] - rw - .07); g.fillStyle = '#050506'; g.font = FONT(600, .04); g.fillText(r.place, X[2], y); g.font = FONT(700, .038, "'JetBrains Mono', monospace"); g.fillText(r.when, X[3], y, w - X[3] - .07);
      g.fillStyle = '#33352f'; g.font = FONT(500, .0435); y += .056; y += wrap(g, r.text, X[1], y, w - X[1] - .09, .054) * .054 - .054 + .024 + gap * .6; });
    // signed off, with his own chop
    g.save(); g.translate(w - .3, h - .16); g.rotate(-.09); g.globalAlpha = .82; g.strokeStyle = g.fillStyle = '#b3261e'; g.lineWidth = .011; g.strokeRect(0, 0, .2, .2); g.font = FONT(900, .08); g.fillText('司兆', .02, .087); g.fillText('徒浚', .02, .174); g.restore();
  }, { frameM: M.green, frame: .045 });

  /* the rating plate: what it is and what it can take */
  const plate = board('plate', 7.52, 1.62, 1.24, 1.3, 900, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, w, h); s.addColorStop(0, '#c9ccd0'); s.addColorStop(.35, '#e6e8ea'); s.addColorStop(.6, '#bfc3c8'); s.addColorStop(1, '#d8dadd'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.globalAlpha = .08; g.strokeStyle = '#000'; g.lineWidth = .0012; for (let i = 0; i < 260; i++) { const y = i / 260 * h; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.globalAlpha = 1;
    g.strokeStyle = '#0a0b0d'; g.lineWidth = .005; g.strokeRect(.03, .03, w - .06, h - .06); for (const [x, y] of [[.055, .055], [w - .055, .055], [.055, h - .055], [w - .055, h - .055]]) { g.fillStyle = '#7e848b'; g.beginPath(); g.arc(x, y, .013, 0, 7); g.fill(); g.lineWidth = .003; g.beginPath(); g.moveTo(x - .008, y - .006); g.lineTo(x + .008, y + .006); g.stroke(); }
    g.fillStyle = '#0a0b0d'; g.font = FONT(900, .1); g.fillText('SIU TSUN SOO-HOO', .085, .165, w - .17); g.font = FONT(900, .062); g.fillText('司徒兆浚', .085, .245); g.font = FONT(700, .042); g.fillText('Call me Francis. Design engineer.', .38, .24, w - .46); let y = .29; const X = .34;
    for (const r of data?.spec || []) { g.fillStyle = '#0a0b0d'; g.fillRect(.085, y, w - .17, .003); y += .047; g.font = FONT(800, .031); g.fillText(r.name, .085, y); g.font = FONT(700, .026); g.fillText(r.zh, .085, y + .034); let yy = y; for (const [b, t] of r.lines) { if (b) { g.font = FONT(800, .0305); g.fillText(b, X, yy); yy += .036; } g.font = FONT(500, .0305); yy += wrap(g, t, X, yy, w - X - .085, .036) * .036; } y = Math.max(yy - .022, y + .034 + .012); }
  }, { frame: 0, metal: .25, rough: .4, self: .2 });

  /* the call panel: one round button for every way to reach him */
  const C = window.CONTACT || {}, ways = [['Email', '電郵', C.email, () => copy('Email', C.email)], ['LinkedIn', '領英', (C.linkedin || '').replace(/^https:\/\/www\./, ''), () => open(C.linkedin, '_blank', 'noopener')], ['Instagram', 'IG', '@' + C.instagram, () => open(`https://www.instagram.com/${C.instagram}/`, '_blank', 'noopener')]]; if (C.phone) ways.push(['Phone', '電話', C.phone, () => copy('Phone', C.phone)]);
  function copy(k, v) { (navigator.clipboard?.writeText(v) || Promise.reject()).then(() => { say(`${k} copied: ${v}`); show(`${v}  已複製`, 3); }, () => say(v)); }
  const PW = .8, PH = 1.36, by = i => .56 + i * (ways.length > 3 ? .19 : .235), px = 2.78, py = 1.56; let on = -1, text = '', until = 0, shown = '';
  const panel = board('panel', px, py, PW, PH, 1000, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, w, 0); s.addColorStop(0, '#aeb3b9'); s.addColorStop(.3, '#dfe2e5'); s.addColorStop(.55, '#b9bec4'); s.addColorStop(1, '#d2d5d9'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.globalAlpha = .07; g.strokeStyle = '#000'; g.lineWidth = .001; for (let i = 0; i < 300; i++) { const x = i / 300 * w; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } g.globalAlpha = 1;
    g.fillStyle = '#0a0b0d'; g.font = FONT(900, .064); g.fillText('CALL THE ENGINEER', .06, .115, w - .12); g.font = FONT(900, .05); g.fillText('聯絡工程師', .06, .18); g.font = FONT(700, .029); g.fillText('Looking for a summer 2027 internship', .06, h - .055, w - .12);
    ways.forEach(([k, zh, v], i) => { const y = by(i); g.font = FONT(850, .056); g.fillText(k, .235, y + .004); g.font = FONT(650, .0325); g.fillStyle = '#33363b'; g.fillText(v, .235, y + .05, w - .28); g.fillStyle = '#0a0b0d'; });
  }, { frame: 0, metal: .3, rough: .35, self: .2 });
  // the little display above the buttons, as in every lift: which floor you are on, or what the button would dial
  const dc = document.createElement('canvas'); dc.width = 700; dc.height = 120; const dt = new THREE.CanvasTexture(dc); dt.colorSpace = THREE.SRGBColorSpace; dt.anisotropy = 8; const disp = new THREE.Mesh(new THREE.PlaneGeometry(.68, .1166), new THREE.MeshBasicMaterial({ map: dt, toneMapped: false })); disp.position.set(0, PH / 2 - .275 - .02, .016); panel.g.add(disp);
  function show(s, secs = 0) { text = s; until = secs ? performance.now() + secs * 1000 : 0; if (s === shown) return; shown = s; const g = pen(dc); g.fillStyle = '#140706'; g.fillRect(0, 0, 700, 120); g.fillStyle = '#ff5a3c'; g.textBaseline = 'middle'; g.textAlign = 'center'; let z = 62; do { g.font = FONT(700, z, "'JetBrains Mono', 'Noto Sans TC', monospace"); } while (g.measureText(s).width > 660 && (z -= 2) > 20); g.fillText(s, 350, 64); g.fillStyle = 'rgba(20,7,6,.5)'; for (let x = 0; x < 700; x += 5) g.fillRect(x, 0, 1.4, 120); for (let y = 0; y < 120; y += 5) g.fillRect(0, y, 700, 1.4); dt.needsUpdate = true; }
  const rings = ways.map((q, i) => {
    const g = new THREE.Group(); g.position.set(-PW / 2 + .135, PH / 2 - by(i) - .004, .012); panel.g.add(g);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.07, .073, .014, 40).rotateX(Math.PI / 2), M.steel), ringM = new THREE.MeshStandardMaterial({ color: 0x6a1d14, emissive: 0xff4a28, emissiveIntensity: .35, roughness: .4 }), ring = new THREE.Mesh(new THREE.TorusGeometry(.052, .0062, 10, 44), ringM), cap = new THREE.Mesh(new THREE.CylinderGeometry(.046, .048, .02, 40).rotateX(Math.PI / 2), M.white); ring.position.z = .011; cap.position.z = .015;
    const icon = new THREE.Mesh(new THREE.CircleGeometry(.044, 36), new THREE.MeshStandardMaterial({ roughness: .5, map: picture(renderer, 160, 160, (c, w) => { c.fillStyle = '#eceae2'; c.fillRect(0, 0, w, w); c.strokeStyle = c.fillStyle = '#16181b'; c.lineWidth = 9; c.lineJoin = c.lineCap = 'round'; const m = w / 2; if (q[0] === 'Email') { c.strokeRect(m - 42, m - 28, 84, 56); c.beginPath(); c.moveTo(m - 40, m - 25); c.lineTo(m, m + 8); c.lineTo(m + 40, m - 25); c.stroke(); } else if (q[0] === 'LinkedIn') { c.textAlign = 'center'; c.font = FONT(900, 84); c.fillText('in', m, m + 30); } else if (q[0] === 'Instagram') { c.beginPath(); c.roundRect(m - 36, m - 36, 72, 72, 20); c.stroke(); c.beginPath(); c.arc(m, m, 17, 0, 7); c.stroke(); c.beginPath(); c.arc(m + 21, m - 21, 5, 0, 7); c.fill(); } else { c.beginPath(); c.moveTo(m - 30, m - 34); c.lineTo(m - 14, m - 34); c.lineTo(m - 6, m - 12); c.lineTo(m - 17, m - 2); c.quadraticCurveTo(m - 8, m + 14, m + 4, m + 18); c.lineTo(m + 14, m + 8); c.lineTo(m + 35, m + 16); c.lineTo(m + 34, m + 32); c.quadraticCurveTo(m - 28, m + 34, m - 30, m - 34); c.stroke(); } }) })); icon.position.z = .0256; g.add(base, ring, cap, icon);
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(PW - .08, .19), new THREE.MeshBasicMaterial({ visible: false })); pad.position.set(PW / 2 - .135 - .04 + .04, 0, .03); pad.userData = { go: 'panel', way: i }; g.add(pad); hits.push(pad);
    return { cap, icon, ringM, press: 0 };
  });
  show('▲ 天台 ROOF');

  /* over the door you came up through, and on the machine room's own sign */
  const signs = [['door', 0, 2.33, .92, .2, (g, w, h) => { g.fillStyle = '#0d7a4e'; g.fillRect(0, 0, w, h); g.fillStyle = '#eafff4'; g.font = FONT(900, .115); g.textAlign = 'center'; g.fillText('↓ YEAR 2 二年級', w / 2, .14, w - .08); g.textAlign = 'left'; }], [null, 3.02, 2.93, 1, .2125, (g, w, h) => { g.fillStyle = '#f3f0e6'; g.fillRect(0, 0, w, h); g.fillStyle = '#b3261e'; g.font = FONT(900, .094); g.fillText('升降機機房', .044, .138, .46); g.fillStyle = '#16181b'; g.font = FONT(800, .053); g.fillText('LIFT MACHINE', .54, .097, .42); g.fillText('ROOM', .54, .158); }]];
  for (const [id, x, y, w, h, draw] of signs) { const b = board(id || 'wall', x, y, w, h, 700, draw, { frame: 0, self: id ? .7 : .14 }); if (id) b.g.position.z = F - .02; }
  // his number for the ball, taped to the wall by the court side: one more way to find him
  const note = board('panel', -1.2, 1.66, .5, .674, 1000, (g, w, h) => { g.fillStyle = '#e3b505'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.font = FONT(900, .083); g.fillText('ONE SHORT', .03, .1, w - .06); g.font = FONT(900, .066); g.fillText('三缺一', .03, .175); g.font = FONT(650, .033); wrap(g, 'We need a fourth, every evening. All levels. Bring water.', .03, .24, w - .06, .041); g.fillRect(.03, .375, w - .06, .004); g.font = FONT(800, .031); (C.lines || []).forEach(([k, v], i) => g.fillText(v, .03, .425 + i * .045, w - .06)); g.font = FONT(600, .026); g.fillText('ask for Francis 搵 Francis', .03, h - .035, w - .06); }, { frame: 0, rough: .8 });

  const redraw = () => fresh.forEach(f => f());
  facts().then(d => { data = d; record.redraw(); plate.redraw(); }).catch(() => {});
  document.fonts.load("900 100px Archivo").then(() => Promise.all([document.fonts.load("500 40px Archivo"), document.fonts.load("900 60px 'Noto Sans TC'", '維修記錄升降機房聯絡工程師二年級'), document.fonts.load("700 40px 'JetBrains Mono'")])).catch(() => {}).then(() => { redraw(); shown = ''; show(text); });
  return {
    G, hits, tex, record, plate, panel, ways,
    /** where to stand to read it, for this shape of window */
    view(id, aspect, fov) { const b = { record, plate, panel }[id], th = Math.tan(fov * Math.PI / 360), d = Math.max(b.h / 2 / th * 1.24, b.w / 2 / (th * aspect) * 1.05, .75), y = b.y - d * th * .085; return { p: [b.x, y, F - d], t: [b.x, y, 0] }; }, // (a little low in the picture stays free for the buttons)
    over(i) { if (i === on) return; on = i; if (i >= 0) show(ways[i][2]); else if (!until) show('▲ 天台 ROOF'); },
    press(i) { rings[i].press = 1; sound('ding'); ways[i][3](); },
    tick(dt) { if (until && performance.now() > until) { until = 0; if (on < 0) show('▲ 天台 ROOF'); else show(ways[on][2]); } rings.forEach((r, i) => { r.press = Math.max(0, r.press - dt * 2.4); const k = Math.min(1, r.press * 2); r.cap.position.z = .015 - .008 * k; r.icon.position.z = .0256 - .008 * k; const to = r.press > 0 ? 3 : i === on ? 1.7 : .35; r.ringM.emissiveIntensity += (to - r.ringM.emissiveIntensity) * Math.min(1, dt * 12); }); },
  };
}
