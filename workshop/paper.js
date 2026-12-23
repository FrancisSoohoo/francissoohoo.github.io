// The explaining documents. On the walls they are printed sheets in oak pockets and folders in steel racks; click one and
// it slides out, lifts to the front and is the real page of the catalogue, with its working figures. Same move as Year 2.
import * as THREE from 'three';
import { thing, paint, write, dotsOn, print, ext, shape, FINE, HAIR, PAPER, INK, GREY, RULE, ZINC, OAK } from './look.js';
import { quad } from './workshop.js';
import { easeInOut, reduced } from '../js/util.js';

// id: what it is, where its text lives in index.html
export const DOCS = {
  spec: { no: '01', en: 'Specification', zh: '規格', from: '.spec--hero' },
  flywheel: { no: '02-01', en: 'Flywheel', zh: '飛輪減重', from: '#part-flywheel' },
  studs: { no: '02-02', en: 'Head studs', zh: '定製螺柱', from: '#part-studs' },
  tree: { no: '03-01', en: 'Risk classifier', zh: '風險預測', from: '#part-tree', pad: true },
  hcd: { no: '04-01', en: 'The Canvas', zh: '像素畫牆', from: '#part-hcd', pad: true },
  res: { no: '04', en: 'Research', zh: '研究', from: '#hp-res' }, ideas: { no: '04', en: 'Early ideas', zh: '草圖', from: '#hp-ideas' }, con: { no: '04', en: 'Concepts', zh: '概念', from: '#hp-con' }, proto: { no: '04', en: 'Prototypes', zh: '原型', from: '#hp-proto' }, eval: { no: '04', en: 'Evaluation', zh: '評估', from: '#hp-eval' },
  rc: { no: '05-01', en: 'RC car', zh: '遙控車', from: '.rc-story', pad: true },
  laps: { no: '05-02', en: 'Lap forecaster', zh: '圈速預測', from: '.laps', pad: true },
  final: { no: '05', en: 'Final build', zh: '成品', from: '#rp-final' }, fpv: { no: '05', en: 'FPV camera', zh: '第一視角', from: '#rp-fpv' }, ctl: { no: '05', en: 'Controls', zh: '遙控', from: '#rp-ctl' }, rproto: { no: '05', en: 'Prototypes', zh: '原型', from: '#rp-proto' }, elec: { no: '05', en: 'Electronics', zh: '電路', from: '#rp-elec' },
};
const BIG = 1.24;
const $ = s => document.querySelector(s);

export function buildPapers(ws) {
  const el = $('#paper'), body = el.querySelector('.paper-body'), title = el.querySelector('.paper-title'), zh = el.querySelector('.paper-zh'), num = el.querySelector('.paper-no'), root = document.documentElement;
  let open = null, seq = 0; const sheets = {};
  const strip = n => { n.removeAttribute?.('id'); n.querySelectorAll?.('[id]').forEach(e => e.removeAttribute('id')); n.querySelectorAll?.('video').forEach(v => v.removeAttribute('autoplay')); return n; };
  const corners = s => { s.mesh.updateWorldMatrix(true, false); const { width: w, height: h } = s.mesh.geometry.parameters, R = ws.canvas.getBoundingClientRect(); return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => { const v = new THREE.Vector3(x * w / 2, y * h / 2, 0).applyMatrix4(s.mesh.matrixWorld).project(ws.camera); return [(v.x + 1) / 2 * R.width, (1 - v.y) / 2 * R.height, v.z]; }); };
  const flat = () => { const x = el.offsetLeft, y = el.offsetTop, w = el.offsetWidth, h = el.offsetHeight; return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; };
  function fly(from, to, ms, done) { const id = ++seq, t0 = performance.now(), w = el.offsetWidth, h = el.offsetHeight, x0 = el.offsetLeft, y0 = el.offsetTop; let fin = false; const end = () => { if (!fin && id === seq) { fin = true; done(); } }; setTimeout(end, ms + 300); const go = now => { if (fin || id !== seq) return; const k = Math.min(1, (now - t0) / ms), e = easeInOut(k), lift = Math.sin(k * Math.PI) * h * .02; el.style.transform = quad(w, h, from.map((p, i) => [p[0] + (to[i][0] - p[0]) * e - x0, p[1] + (to[i][1] - p[1]) * e - y0 - lift])); if (k < 1) requestAnimationFrame(go); else end(); }; go(t0); }
  function show(id, from) {
    const d = DOCS[id], src = d && $(d.from); if (!src || open?.id === id) return; if (open) put(true); const s = sheets[id], hid = src.hidden, mark = document.createComment(id); open = { id, src, hid, mark, s, from: from || document.activeElement };
    title.textContent = d.en; zh.textContent = d.zh; num.textContent = d.no; el.classList.toggle('is-wide', !!d.wide); body.classList.toggle('pad', !!d.pad); src.hidden = false; const ghost = strip(src.cloneNode(true)); src.hidden = hid; body.replaceChildren(ghost); el.hidden = false; root.classList.add('paper-open'); body.scrollTop = 0; ws.say('');
    const land = () => { if (open?.src !== src) return; el.style.transform = ''; el.classList.remove('is-flying'); src.before(mark); src.hidden = false; body.replaceChildren(src); body.scrollTop = 0; el.focus({ preventScroll: true }); }; open.land = land;
    let q = s && !reduced && corners(s); if (q && (q.some(c => c[2] > 1) || Math.abs(q[1][0] - q[0][0]) < 6)) q = null; if (s) { s.out = 1; ws.wake(); } if (!q) return land();
    el.classList.add('is-flying'); el.style.transform = quad(el.offsetWidth, el.offsetHeight, q.map(p => [p[0] - el.offsetLeft, p[1] - el.offsetTop])); el.style.visibility = 'hidden';
    setTimeout(() => { if (open?.src !== src) return; const c = corners(s); el.style.visibility = ''; s.show.visible = false; ws.wake(); fly(c, flat(), 620, land); }, s.slide ? 230 : 20);
  }
  function put(quick) { // back into its pocket
    if (!open) return false; const o = open; open = null; seq++; o.src.querySelectorAll('video').forEach(v => v.pause()); if (document.pointerLockElement) document.exitPointerLock();
    const ghost = strip(o.src.cloneNode(true)); if (o.mark.parentNode) { o.mark.replaceWith(o.src); o.src.hidden = o.hid; } const s = o.s, done = () => { el.hidden = true; el.style.transform = ''; el.style.visibility = ''; el.classList.remove('is-flying'); body.replaceChildren(); if (s) { s.show.visible = true; s.out = 0; } root.classList.remove('paper-open'); ws.wake(); };
    const f = o.from; (f && f !== document.body && f.isConnected ? f : ws.canvas).focus({ preventScroll: true }); let q = s && !reduced && !quick && corners(s); if (q && q.some(c => c[2] > 1)) q = null; if (!q) { done(); return true; } const top = body.scrollTop; body.replaceChildren(ghost); body.scrollTop = top; el.classList.add('is-flying'); fly(flat(), q, 460, done); return true;
  }
  el.querySelector('.paper-x').addEventListener('click', () => put()); el.addEventListener('contextmenu', e => { if (e.target.closest('canvas,input,video,a')) return; e.preventDefault(); put(); });
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-paper]'); if (b) show(b.dataset.paper, b); });
  ws.scene.updateMatrixWorld();

  /* ---------- sheets ---------- */
  function sheet(id, w = 700, h = 990) { // a small printing of the real page: its number, title, first lines and a figure
    const d = DOCS[id], src = $(d.from), words = e => { const t = document.createElement('template'); t.innerHTML = e.innerHTML.replace(/<br\s*\/?>|<\/span>(?=<span)/g, ' · '); return t.content.textContent.replace(/\s+/g, ' ').trim(); }, text = [...src.querySelectorAll('p,td,li,figcaption')].map(words).filter(t => t.length > 24).slice(0, 9);
    return paint(w, h, g => { write(g, d.no, 46, 124, 104, { w: 900, wide: 'extra-condensed' }); g.fillStyle = '#E3B505'; g.fillRect(46, 146, w - 92, 14); write(g, d.en, 46, 244, 84, { w: 850, wide: 'extra-condensed', max: w - 92 }); write(g, d.zh, 46, 304, 44, { w: 800, track: 6 });
      g.lineWidth = 4; g.strokeRect(46, 336, w - 92, 250); dotsOn(g, 50, 340, w - 100, 242, (y, x) => .5 * Math.max(0, 1 - Math.hypot(x - .5, (y - .5) * .6) * 2.1), 13); let y = 636; g.fillStyle = '#111';
      for (const t of text) { const words = t.split(' '); let line = '', n = 0; g.font = '500 25px "Archivo"'; for (const q of words) { if (g.measureText(line + q).width > w - 96) { g.fillText(line, 46, y); y += 33; line = ''; if (++n > 4 || y > h - 60) break; } line += q + ' '; } if (y > h - 60) break; if (n <= 4) { g.fillText(line, 46, y); y += 33; } y += 12; g.fillRect(46, y - 34, w - 92, 1.5); if (y > h - 70) break; } });
  }
  // picture 1: an oak pocket. Arched back with two screws, a shallow tray, and a big window so the print shows
  function pocket(id, x, y, z, ry = 0, tag = false) {
    const W = 470, H = 560, D = 62, FT = 26, g = new THREE.Group(); // FT: the front stops low, so the title of the sheet shows above it
    g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(BIG); const oak = { m: { amb: .5 } };
    ws.still.at([x, y, z], [0, ry, 0], b => {
      const s = new THREE.Shape(), A = 150; s.moveTo(-W / 2, -H / 2); s.lineTo(W / 2, -H / 2); s.lineTo(W / 2, H / 2 - 20); s.quadraticCurveTo(W * .36, H / 2 + A * .78, 0, H / 2 + A * .8); s.quadraticCurveTo(-W * .36, H / 2 + A * .78, -W / 2, H / 2 - 20); s.closePath(); b.geo(ext(s, 12), [0, 0, 7], OAK, oak);
      for (const k of [-1, 1]) { b.geo(ext(shape([[0, -H / 2], [D, -H / 2], [D, FT], [0, FT + 90]]), 12), [k * (W / 2 - 6), 0, 13], OAK, { r: [0, -Math.PI / 2, 0], ...oak }); b.cyl(9, 9, 5, k * 120, H / 2 + 52, 15, GREY, { r: [Math.PI / 2, 0, 0], line: FINE, n: 14 }); b.stroke([k * 120 - 6, H / 2 + 52, 18.5, k * 120 + 6, H / 2 + 52, 18.5], FINE); } b.box(W, 12, D, 0, -H / 2 + 6, 13 + D / 2, OAK, oak);
      const f = shape([[-W / 2, -H / 2], [W / 2, -H / 2], [W / 2, FT], [-W / 2, FT]]), c = new THREE.Path(), r = 40, x0 = -W / 2 + 48, x1 = W / 2 - 48, y0 = -H / 2 + 66, y1 = FT - 52; c.moveTo(x0 + r, y0); c.lineTo(x1 - r, y0); c.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false); c.lineTo(x1, y1 - r); c.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false); c.lineTo(x0 + r, y1); c.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false); c.lineTo(x0, y0 + r); c.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false); f.holes.push(c); b.geo(ext(f, 12), [0, 0, 13 + D], OAK, oak);
      for (let i = 0; i < 5; i++) { const gx = -W / 2 + 14 + i * 9; b.stroke([gx, -H / 2 + 40 + i * 16, 20 + D, gx + 6, -120 + i * 9, 20 + D, gx + 1, FT - 20 - i * 14, 20 + D], HAIR); b.stroke([-gx, -H / 2 + 50 + i * 14, 20 + D, -gx - 5, -110 - i * 9, 20 + D, -gx, FT - 14 - i * 16, 20 + D], HAIR); }
      b.stroke([-150, H / 2 + 10, 14, -40, H / 2 + 36, 14, 90, H / 2 + 20, 14, 170, H / 2 + 34, 14], HAIR); b.stroke([-110, H / 2 + 74, 14, 10, H / 2 + 92, 14, 120, H / 2 + 72, 14], HAIR);
    }, BIG);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(420, 594), print(0xffffff, { map: sheet(id), amb: .75, glow: 1 })); m.position.set(0, 26, 30); m.castShadow = false; g.add(m); thing(b => b.box(420, 594, 3, 0, 0, -2, PAPER), m); ws.scene.add(g);
    const st = ws.station({ id: 'pocket ' + id, at: [x, y + 40, z], ry, half: [W / 2 * BIG + 20, 460, 190], name: `${DOCS[id].en}: go closer`, p: [x + Math.sin(ry) * 1330, y + 40, z + Math.cos(ry) * 1330], t: [x, y + 40, z] });
    if (tag) { // the first one says what they are for
      const t = paint(1500, 760, q => { const k = { w: 900, wide: 'extra-condensed' }, spray = (s, x, y, size, c, o) => { q.shadowColor = c; for (const [b, a] of [[34, .5], [12, .8], [0, 1]]) { q.shadowBlur = b; q.globalAlpha = a; write(q, s, x, y, size, { ...k, color: c, ...o }); } q.shadowBlur = 0; q.globalAlpha = 1; }; q.lineCap = q.lineJoin = 'round';
        q.save(); q.translate(0, 60); q.rotate(-.035); q.lineWidth = 26; q.strokeStyle = '#E3B505'; q.shadowColor = '#E3B505'; q.shadowBlur = 22; q.beginPath(); q.moveTo(60, 668); q.quadraticCurveTo(620, 620, 1190, 662); q.stroke(); q.shadowBlur = 0; spray('查看細節', 40, 474, 236, '#D2231B', { wide: 'normal', max: 900 }); spray('SEE THE DETAILS', 48, 640, 172, '#111', { max: 1120 }); q.restore();
        q.lineWidth = 24; q.strokeStyle = '#111'; q.shadowColor = '#111'; q.shadowBlur = 14; q.beginPath(); q.moveTo(1040, 400); q.bezierCurveTo(1130, 190, 760, 250, 482, 44); q.moveTo(604, 58); q.lineTo(472, 36); q.lineTo(500, 168); q.stroke(); q.shadowBlur = 0; // from the words up into the pocket
        q.lineWidth = 7; for (const [x, y, l, c] of [[196, 520, 120, '#D2231B'], [548, 508, 84, '#D2231B'], [860, 690, 54, '#111']]) { q.strokeStyle = q.fillStyle = c; q.beginPath(); q.moveTo(x, y); q.lineTo(x, y + l); q.stroke(); q.beginPath(); q.arc(x, y + l, 6, 0, 7); q.fill(); } }, { bg: 'none' });
      ws.still.at([x + 250, y - 775, z], [0, 0, 0], b => b.sign(t, 1340, 679, 0, 0, 4, { mat: print(0xffffff, { map: t, transparent: true, amb: .85, glow: 1 }) }));
    }
    place(id, m, m, { st, slide: 250, y: 26, h: W, ph: H + 130, g, hint: `Read: ${DOCS[id].en}` });
  }
  // picture 2: five steel pockets one above another, a coloured folder in each, screw tabs down the side
  function rack(ids, x, y, z, ry = 0) {
    const W = 400, S = 236, N = ids.length, st = { m: { amb: .42 } }, tone = [INK, ZINC, PAPER, GREY, RULE], g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(1.12); ws.scene.add(g);
    ws.still.at([x, y, z], [0, ry, 0], b => {
      b.box(W, N * S + 40, 8, 0, 0, 5, RULE, st);
      ids.forEach((id, i) => { const yy = (N / 2 - i - .5) * S - 30; b.at([0, yy, 0], [0, 0, 0], c => {
        const side = shape([[8, -92], [70, -92], [104, 66], [8, 66]]); for (const k of [-1, 1]) c.geo(ext(side, 5), [k * (W / 2 - 3), 0, 0], RULE, { r: [0, -Math.PI / 2, 0], ...st, line: FINE });
        c.at([0, -13, 88], [.212, 0, 0], q => { q.box(W, 164, 6, 0, 0, 0, RULE, st); for (let k = 0; k < 6; k++) q.stroke([-W / 2 + 12, -62 + k * 24 + (k % 2) * 5, 3.6, W / 2 - 12, -62 + k * 24 + (k % 2) * 5, 3.6], HAIR); }); c.box(W, 5, 62, 0, -92, 39, RULE, { ...st, line: FINE });
        c.box(34, 46, 5, W / 2 + 15, 20, 5, RULE, { ...st, line: FINE }); c.cyl(7, 7, 5, W / 2 + 18, 20, 10, GREY, { r: [Math.PI / 2, 0, 0], line: FINE, n: 12 }); }); });
    }, 1.12);
    const stn = ws.station({ id: 'rack ' + ids[0], at: [x, y - 20, z + 80], half: [W / 2 * 1.12 + 40, (N * S / 2 + 60) * 1.12, 150], name: 'The files: go closer', p: [x, y - 10, z + 1820], t: [x, y - 10, z] });
    ids.forEach((id, i) => { const d = DOCS[id], yy = (N / 2 - i - .5) * S - 30, col = tone[i % 5], dark = col === INK || col === GREY, f = new THREE.Group(); f.position.set(0, yy + 58, 54); f.rotation.x = .12; g.add(f);
      thing(b => { b.box(W - 34, 210, 10, 0, 0, 0, col, { m: { amb: .5 } }); b.box(150, 34, 4, -W / 2 + 104 + (i % 3) * 82, 120, 0, col, { m: { amb: .5 } }); b.box(W - 60, 204, 6, 4, 8, -7, PAPER, { line: FINE }); }, f);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(W - 34, 70), print(0xffffff, { map: paint(732, 140, q => { write(q, d.en, 24, 92, 74, { w: 850, wide: 'condensed', color: dark ? '#F2F2EE' : '#111', max: 420 }); write(q, d.zh, 708, 88, 52, { w: 800, align: 'right', color: dark ? '#F2F2EE' : '#111' }); }, { bg: '#' + col.toString(16).padStart(6, '0') }), amb: .6, glow: 1 })); m.position.set(0, 66, 5.6); m.castShadow = false; f.add(m);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(W - 34, 230)); p.visible = false; p.position.set(0, 10, 7); f.add(p); place(id, p, f, { slide: 120, y: f.position.y, h: W - 10, ph: S - 20, st: stn, g: f, at: [0, 0, 40], hint: `Take the file: ${d.en}`, folder: true });
    });
  }
  // register the sheet: what flies, what slides out first, and where to click
  function place(id, mesh, mover, o) { const hit = new THREE.Mesh(new THREE.BoxGeometry(o.h, o.ph, 110)); hit.visible = false; hit.position.set(...(o.at || [0, 30, 50])); o.g.add(hit); sheets[id] = { id, mesh, show: o.folder ? mover : mesh, mover, slide: o.slide, y0: o.y, k: 0, out: 0 }; ws.hot(hit, { hint: o.hint, st: o.st, click: () => show(id, ws.canvas) }); }
  ws.ticks.push(dt => { let live = false; for (const id in sheets) { const s = sheets[id]; if (s.k !== s.out) { s.k = s.out > s.k ? Math.min(1, s.k + dt / .22) : Math.max(0, s.k - dt / .3); const e = easeInOut(s.k); s.mover.position.y = s.y0 + s.slide * e; live = true; } } return live; });
  ws.paper = { show, close: () => put(), get open() { return open?.id; }, sheets };
  return { pocket, rack };
}
