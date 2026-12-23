/* Everything in the studio that was written by hand: the drawing on the whiteboard, two cardboard signs, strips of
   white tape on the things you can try, and a flyer with strips to tear off. */
window.pulsyncSigns = (() => {
  const SG = "'Space Grotesk', sans-serif", AR = "Archivo, 'Arial Narrow', sans-serif", HAN = "'Noto Sans TC', 'Microsoft JhengHei', 'PingFang TC', sans-serif";
  const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

  /* ---------- the whiteboard: one launcher worked out in 3D, the beat as a little city, and room for you ---------- */
  function sketch(g, w, h, { COLS, pattern, bg, launcher }) {
    const r = seeded(77), U = w / 1750; g.setTransform(U, 0, 0, U, 0, 0); w = 1750; h = 1000; g.fillStyle = bg; g.fillRect(0, 0, w, h); g.lineCap = g.lineJoin = 'round';
    const INK = '#23262e', j = k => (r() - .5) * k, path = p => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); };
    const line = (p, c = INK, lw = 5) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); p.forEach(([x, y], i) => { if (!i) return g.moveTo(x + j(2), y + j(2)); const [a, b] = p[i - 1]; g.quadraticCurveTo((a + x) / 2 + j(5), (b + y) / 2 + j(5), x + j(2), y + j(2)); }); g.stroke(); };
    // colour laid down the way a marker does it: stroke by stroke, a little uneven, overlapping
    const hatch = (p, c, gap = 9, a = -.8, al = .5) => { g.save(); path(p); g.closePath(); g.clip(); g.globalAlpha = al; g.strokeStyle = c; const xs = p.map(q => q[0]), ys = p.map(q => q[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, R = Math.hypot(Math.max(...xs) - cx, Math.max(...ys) - cy) + 10; g.translate(cx, cy); g.rotate(a); for (let y = -R; y < R; y += gap) { g.lineWidth = gap * (.75 + r() * .3); g.beginPath(); g.moveTo(-R, y + j(3)); g.lineTo(R, y + j(3)); g.stroke(); } g.restore(); };
    const ell = (x, y, a, b, n = 26) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.2832) * a, y + Math.sin(i / n * 6.2832) * b]);
    const say = (t, x, y, s, c = INK, f = 600, a = -.02, al = 'left') => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.textAlign = al; g.font = `${f} ${s}px ${/[\u3400-\u9fff]/.test(t) ? HAN : SG}`; g.fillText(t, 0, 0); g.restore(); };
    const arrow = (p, c, lw = 5, s = 20) => { line(p, c, lw); const [a, b] = p.slice(-2), t = Math.atan2(b[1] - a[1], b[0] - a[0]); line([[b[0] - Math.cos(t - .5) * s, b[1] - Math.sin(t - .5) * s], b, [b[0] - Math.cos(t + .5) * s, b[1] - Math.sin(t + .5) * s]], c, lw); };

    // the launcher: colour first, then the line drawing over it (from the real parts), then the notes
    const X = 46, Y = 96, W = 700, H = 849, at = l => l.map(([u, v]) => [X + u * W, Y + v * H]);
    hatch(at([[.02, .785], [.17, .735], [.975, .83], [.42, .98]]), '#9aa3b2', 11, -.25, .4); hatch(at([[.29, .175], [.58, .1], [.6, .815], [.32, .885]]), '#8fb4e8', 10, -.9, .42);
    hatch(at([[.575, .04], [.735, .085], [.735, .47], [.575, .49]]), COLS[0], 8, -1.1, .55); hatch(at(ell(.512, .32, .1, .098)), COLS[1], 8, -.7, .62); hatch(at([[.585, .5], [.67, .5], [.67, .775], [.585, .775]]), COLS[3], 8, -.6, .5); hatch(at([[.73, .485], [.955, .54], [.955, .665], [.73, .615]]), COLS[2], 8, -.9, .5);
    if (launcher && launcher.naturalWidth) { const o = document.createElement('canvas'); o.width = W * 1.5; o.height = H * 1.5; const c = o.getContext('2d'); for (const [x, y] of [[0, 0], [1.6, 0], [0, 1.6]]) c.drawImage(launcher, x, y, o.width, o.height); c.globalCompositeOperation = 'source-in'; c.fillStyle = INK; c.fillRect(0, 0, o.width, o.height); g.drawImage(o, X, Y, W, H); g.drawImage(o, X, Y, W, H); }
    say('One launcher, cocked', 40, 66, 46, '#1b3a8a', 700); line([[42, 82], [500, 74]], '#1b3a8a', 4);
    ['22 teeth,', '4 cut off:', 'that is', 'where it', 'lets go'].forEach((t, i) => say(t, 36, 168 + i * 29, 25, '#a86f00')); arrow([[128, 282], [232, 330], [334, 350]], '#c98a10', 4, 16);
    say('rack', 640, 190, 30, COLS[0]); arrow([[634, 184], [600, 192], [572, 214]], COLS[0], 4, 16); say('spring', 640, 740, 30, COLS[3]); arrow([[634, 732], [590, 716], [530, 706]], COLS[3], 4, 16); say('“cocked!”', 640, 460, 27, COLS[2]); arrow([[676, 472], [682, 500], [672, 540]], COLS[2], 4, 16);

    // the ball on its way: out of the tube and over to the beat
    const tx = 560, ty = 96; g.globalAlpha = .5; line([[tx, ty - 6], [640, 22], [730, 40], [800, 92]], INK, 3); g.globalAlpha = 1;
    const ball = (x, y, R, c) => { g.save(); g.globalAlpha = .22; g.fillStyle = INK; g.beginPath(); g.ellipse(x + R * .7, y + R * 1.15, R * 1.05, R * .4, -.2, 0, 7); g.fill(); g.restore(); g.save(); g.beginPath(); g.arc(x, y, R, 0, 7); g.fillStyle = '#fff'; g.fill(); g.clip(); g.strokeStyle = c; for (let i = 0; i < 15; i++) { g.globalAlpha = .25 + i * .04; g.lineWidth = R * .13; g.beginPath(); g.arc(x - R * .38, y - R * .42, R * (.42 + i * .1), 0, 7); g.stroke(); } g.restore(); line([...ell(x, y, R, R, 22), [x + R, y]], INK, 5); };
    ball(816, 130, 40, COLS[0]);

    // the beat as a city: 16 steps long, four streets, every hit a tower
    const P = pattern(), ox = 905, oy = 262, ux = 43, uy = 12.5, vx = -30, vy = 25, B = (s, v, z) => [ox + s * ux + v * vx, oy + s * uy + v * vy - z];
    for (let s = 0; s <= 16; s++) line([B(s, 0, 0), B(s, 4, 0)], s % 4 ? '#b9bdc7' : '#7c8390', s % 4 ? 2 : 3.5); for (let v = 0; v <= 4; v++) line([B(0, v, 0), B(16, v, 0)], '#7c8390', 3);
    for (let v = 0; v < 4; v++) for (let s = 0; s < 16; s++) if (P[v][s]) { const z = [104, 84, 66, 40][v] * (s % 4 ? .82 : 1), m = .16, a = (p, q, k) => B(s + p, v + q, k), t = [a(m, m, z), a(1 - m, m, z), a(1 - m, 1 - m, z), a(m, 1 - m, z)], L = [a(m, 1 - m, z), a(1 - m, 1 - m, z), a(1 - m, 1 - m, 0), a(m, 1 - m, 0)], Rr = [a(1 - m, m, z), a(1 - m, 1 - m, z), a(1 - m, 1 - m, 0), a(1 - m, m, 0)]; for (const q of [t, L, Rr]) { path(q); g.closePath(); g.fillStyle = bg; g.fill(); } hatch(L, COLS[v], 6, -.5, .6); hatch(Rr, COLS[v], 5, 1.2, .98); hatch(t, COLS[v], 7, -.9, .22); line([...t, t[0]], INK, 3); line([t[3], L[3], L[2], t[2]], INK, 3); line([t[1], Rr[3], Rr[2]], INK, 3); }
    ['kick', 'snare', 'bass', 'hi-hat'].forEach((n, v) => { const [bx, by] = B(0, v + .55, 0); line([[782, by], [bx - 6, by]], '#c3c7d0', 2); say(n, 774, by + 8, 23, COLS[v], 700, 0, 'right'); }); say('one bar of the beat, from above', 1120, 62, 34, '#1b3a8a', 700); say('90 BPM', 1120, 104, 28, '#5d6472');

    // and the empty part
    const F = [820, 585, 890, 372], q = 26; g.save(); g.setLineDash([26, 17]); g.strokeStyle = '#8a92a3'; g.lineWidth = 4; g.beginPath(); g.moveTo(F[0] + q, F[1]); g.arcTo(F[0] + F[2], F[1], F[0] + F[2], F[1] + F[3], q); g.arcTo(F[0] + F[2], F[1] + F[3], F[0], F[1] + F[3], q); g.arcTo(F[0], F[1] + F[3], F[0], F[1], q); g.arcTo(F[0], F[1], F[0] + F[2], F[1], q); g.stroke(); g.restore();
    const nx = block(g, 'YOUR TURN', 860, 676, 66, ['#e5484d', '#e09a10', '#7a52e8', '#12a58a', '#1b3a8a'], r, bg); say('到你畫', nx + 26, 672, 52, INK, 900, -.03); say('take a marker, nobody is watching', 868, 726, 28, '#5d6472', 500, 0); arrow([[850, 745], [800, 860], [690, 930], [560, 962]], INK, 6, 26);
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
  // letters with depth: the side strokes first, then the white face
  function block(g, t, x, y, s, cols, r, bg) {
    g.save(); g.font = `900 ${s}px ${AR}`; g.lineJoin = 'round'; let i = 0;
    for (const ch of t) { const W = g.measureText(ch).width; if (ch === ' ') { x += W * .9; continue; } g.save(); g.translate(x + W / 2, y); g.rotate((r() - .5) * .1); g.textAlign = 'center'; const D = s * .16; for (let k = D; k >= 1; k -= 1.5) { g.fillStyle = k > D - 2 ? '#23262e' : cols[i % cols.length]; g.fillText(ch, k, k); } g.fillStyle = bg; g.fillText(ch, 0, 0); g.strokeStyle = '#23262e'; g.lineWidth = s * .045; g.strokeText(ch, 0, 0); g.restore(); x += W + s * .055; i++; }
    g.restore(); return x;
  }

  /* ---------- a sign on a piece of cardboard: big = [text, size], lines below it ---------- */
  const card = (seed, big, han, small) => (g, w, h) => {
    const r = seeded(seed); g.clearRect(0, 0, w, h); const e = 12, edge = [[e, e + 8], [w * .3, e], [w - e - 6, e + 5], [w - e, h * .55], [w - e - 9, h - e - 3], [w * .55, h - e], [e + 7, h - e - 8], [e, h * .4]];
    g.fillStyle = '#b98a57'; g.beginPath(); edge.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); g.save(); g.clip(); for (let x = 0; x < w; x += 9) { g.fillStyle = `rgba(${x % 18 ? '92,60,28' : '226,184,132'},.16)`; g.fillRect(x, 0, 4, h); } for (let i = 0; i < 700; i++) { g.fillStyle = r() < .5 ? 'rgba(80,50,20,.2)' : 'rgba(240,205,150,.18)'; g.fillRect(r() * w, r() * h, 2 + r() * 9, 1.5); } g.strokeStyle = 'rgba(70,42,14,.4)'; g.lineWidth = 3; g.beginPath(); g.moveTo(w * .63, 0); g.lineTo(w * .6, h); g.stroke(); g.restore();
    const paint = (t, x, y, s, f, c) => { g.font = `${f} ${s}px ${/[\u3400-\u9fff]/.test(t) ? HAN : AR}`; for (const ch of t) { const W = g.measureText(ch).width; g.save(); g.translate(x + W / 2, y + (r() - .5) * s * .05); g.rotate((r() - .5) * .07); g.textAlign = 'center'; if (f > 800) { g.fillStyle = 'rgba(50,28,8,.55)'; g.fillText(ch, 5, 6); } g.fillStyle = c; g.fillText(ch, 0, 0); g.restore(); x += W; } return x; };
    const [t] = big; let [, s] = big; { g.font = `900 ${s}px ${AR}`; let a = g.measureText(t).width; g.font = `900 ${s * .8}px ${HAN}`; a += g.measureText(han).width; s = Math.min(s, Math.floor(s * (w - 148) / a)); } paint(t, 52, h * (small ? .56 : .66), s, 900, '#fbf6ea'); g.font = `900 ${s}px ${AR}`; const x = 52 + g.measureText(t).width + 34; paint(han, x, h * (small ? .55 : .65), s * .8, 900, '#f7c948'); if (small) paint(small, 56, h * .84, s * .37, 800, '#24140a');
  };

  /* ---------- a flyer with strips to tear off ---------- */
  function flyer(g, w, h) {
    const C = window.CONTACT || { lines: [], instagram: '' }; g.fillStyle = '#f3efe2'; g.fillRect(0, 0, w, h); g.fillStyle = '#17181d'; g.fillRect(0, 0, w, 250); const fit = (t, x, y, max, f, s, c, al = 'left') => { g.textAlign = al; g.fillStyle = c; const face = s => `${f} ${s}px ${/[\u3400-\u9fff]/.test(t) ? HAN : AR}`; g.font = face(s); const wide = g.measureText(t).width; if (wide > max) g.font = face(Math.max(10, Math.floor(s * max / wide))); g.fillText(t, x, y); };
    fit('BAND SEEKS', 40, 112, w - 80, 900, 124, '#f3efe2'); fit('INTERNSHIP', 40, 216, w - 80, 900, 124, '#f0a20b'); fit('Summer 2027 · 樂隊搵實習', 40, 312, w - 80, 800, 44, '#17181d');
    ['One design engineer, four launchers,', 'one Bela. Keeps time to the sample.', 'Brings own soldering iron.'].forEach((t, i) => fit(t, 40, 378 + i * 46, w - 80, 600, 36, '#3a3b40')); g.fillStyle = '#17181d'; g.fillRect(40, 498, w - 80, 4); C.lines.forEach(([k, v], i) => { fit(k, 40, 552 + i * 52, 150, 700, 26, '#8a8577'); fit(v, 190, 554 + i * 52, w - 230, 800, 34, '#17181d'); });
    const n = 8, y = h - 230, sw = w / n; g.setLineDash([11, 9]); g.strokeStyle = '#a39d8c'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); for (let i = 1; i < n; i++) { g.moveTo(i * sw, y); g.lineTo(i * sw, h); } g.stroke(); g.setLineDash([]);
    for (let i = 0; i < n; i++) { if (i === 2 || i === 5 || i === 6) { g.clearRect(i * sw + 1, y + 6, sw - 2, h - y); continue; } g.save(); g.translate(i * sw + sw / 2 + 11, h - 14); g.rotate(-Math.PI / 2); fit('@' + C.instagram, 0, 0, 205, 800, 34, '#17181d'); g.restore(); }
  }

  /* ---------- strips of white tape, written on with a marker: all on one picture ---------- */
  const TAPE = ['PLAY ME · 彈我', 'OPEN ME, IT IS RAINING · 開窗', 'SING IN HERE · 入嚟唱', 'STRUM ME · 掃我'], TH = 84, TW = 700;
  function tapes(g, w, h) { const r = seeded(5); g.clearRect(0, 0, w, h); TAPE.forEach((t, i) => { g.save(); g.translate(0, i * TH); g.fillStyle = '#e9e5d8'; g.beginPath(); g.moveTo(8, 8); for (let x = 8; x <= w - 8; x += 40) g.lineTo(x, 7 + r() * 2.5); for (let y = 8; y < TH - 8; y += 9) g.lineTo(w - 8 + (y / 9 % 2 < 1 ? 4 : 0), y); for (let x = w - 8; x >= 8; x -= 40) g.lineTo(x, TH - 9 + r() * 2.5); for (let y = TH - 8; y > 8; y -= 9) g.lineTo(8 - (y / 9 % 2 < 1 ? 4 : 0), y); g.fill(); g.fillStyle = 'rgba(120,110,80,.12)'; for (let x = 14; x < w - 14; x += 13) g.fillRect(x, 10, 1.5, TH - 20); g.fillStyle = '#1d2027'; g.textAlign = 'center'; let s = 44; do { g.font = `800 ${s}px ${SG}, ${HAN}`; s -= 2; } while (g.measureText(t).width > w - 60); g.fillText(t, w / 2, TH / 2 + s * .36 + 2); g.restore(); }); }

  function* build(THREE, { group, node, mesh, M, canvasTex, sh, FZ, WX, WZ, FLOOR, front }) { // (each `yield` is a place to pause)
    const cut = map => M(0xffffff, { map, roughness: .85, alphaTest: .5, side: THREE.DoubleSide }), hang = (W, H, m, x, y, z, ry, wall, tilt = 0, k = 1) => { const o = mesh(new THREE.PlaneGeometry(W, H), m, 0, 0, 0, node(x, y, z, group, ry)); o.rotation.z = tilt; return sh.wear(o, wall, k); };
    hang(760, 218, cut(canvasTex(1100, 316, card(11, ['GIVE IT A GO', 104], '試吓啦', 'drum it, strum it, blow it: everything in here works'))), 700, 590, WZ + 44, 0, 'back', -.018);
    yield; const T = canvasTex(TW, TH * TAPE.length, tapes), mT = cut(T), tape = (i, len, x, y, z, ry, wall, tilt) => { const o = hang(len, len * TH / TW, mT, x, y, z, ry, wall, tilt), u = o.geometry.attributes.uv; for (let n = 0; n < 4; n++) u.setY(n, 1 - (i + 1 - u.getY(n)) / TAPE.length); return o; };
    tape(0, 330, -WX + 42, 705, 330, Math.PI / 2, 'left', .02); tape(1, 430, -WX + 42, 96, 1640, Math.PI / 2, 'left', -.015); tape(2, 380, WX - 42, 1690, 2080, -Math.PI / 2, 'right', .02);
    if (front) { tape(3, 330, 2740, 262, FZ - 42, Math.PI, 'front', -.03); yield; hang(960, 276, cut(canvasTex(1100, 316, card(23, ['COME DRAW!', 132], '嚟畫啦'))), -1780, 2064, FZ - 62, Math.PI, 'front', .014); yield; const f = canvasTex(620, 900, flyer); hang(310, 450, cut(f), 1850, 800, FZ - 42, Math.PI, 'front', -.03); }
  }
  return { sketch, build };
})();
