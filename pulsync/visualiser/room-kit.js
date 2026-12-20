/* PULSYNC studio set, shared by two scenes so they are the same room:
   - the studio around the 3D model (visualiser, three r128), and
   - the room you see through the PULSYNC door in the Year 2 corridor (three 0.160).
   Geometry and textures only: each scene adds its own lights and behaviour.
   Units mm. Floor y = -770, table top y = -9.6, the model sits at the origin, the big screen
   is on the back wall (z = -2900) over a desk, the entrance door is in the front wall (z = 3300) at x = 0.
   Layout after a home studio: desk and monitors on the back wall, keyboards by the window,
   guitar, amps and pedalboard on the right, drums back right, a checkered rug under the table. */
window.buildPulsyncRoom = function (THREE, opt = {}) {
  const COLS = opt.colors || ['#e5484d', '#f0a20b', '#8a5cf6', '#12a58a']; // kick, snare, bass, hi-hat
  const pattern = () => (opt.pattern ? opt.pattern() : null) || [[1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]];
  const SHADOW = opt.shadows !== false;
  const media = opt.media || '../media/';
  const SG = "'Space Grotesk', Inter, sans-serif";
  const FLOOR = -770, TOP = -9.6, WX = 3300, WZ = -2900, CEIL = 3300, FZ = 3300;
  const DOOR_W = 1000, DOOR_H = 2200;

  const group = new THREE.Group(); group.name = 'pulsync-room';
  const M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85, metalness: 0 }, o));
  const mesh = (geo, m, x, y, z, parent = group, cast = false) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.receiveShadow = SHADOW; o.castShadow = cast && SHADOW; parent.add(o); return o; };
  const box = (w, h, d, m, x, y, z, cast = false, parent = group) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z, parent, cast);
  const cyl = (rt, rb, h, m, x, y, z, cast = false, parent = group, seg = 24) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y, z, parent, cast);
  const node = (x, y, z, parent = group, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g); return g; };
  // rounded box: a rounded rectangle extruded with a bevel, centred
  function rbox(w, h, d, r, m, x, y, z, cast = true, parent = group) {
    r = Math.min(r, w / 2 - 0.5, h / 2 - 0.5, d / 2 - 0.5);
    const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r;
    s.moveTo(-a, -b - r * 0); s.absarc(a, -b, 0.001, -Math.PI / 2, 0); s.absarc(a, b, 0.001, 0, Math.PI / 2); s.absarc(-a, b, 0.001, Math.PI / 2, Math.PI); s.absarc(-a, -b, 0.001, Math.PI, Math.PI * 1.5);
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.5, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 4 });
    g.translate(0, 0, -(d - 2 * r) / 2);
    return mesh(g, m, x, y, z, parent, cast);
  }
  const srgb = t => { if ('colorSpace' in t) t.colorSpace = 'srgb'; else if (THREE.sRGBEncoding) t.encoding = opt.encodeTextures ? THREE.sRGBEncoding : t.encoding; return t; };
  const redraws = [];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function canvasTex(w, h, draw, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); const t = srgb(new THREE.CanvasTexture(c)); t.anisotropy = 8;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    const run = () => { seed = 7 + redraws.indexOf(run) * 131; g.save(); draw(g, w, h); g.restore(); t.needsUpdate = true; };
    redraws.push(run); run(); t.userData = { canvas: c, ctx: g }; return t;
  }
  const basic = (o) => new THREE.MeshBasicMaterial(Object.assign({ toneMapped: false }, o));
  const noise = (g, w, h, n, a, light = 0.5) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() < light ? '255,255,255' : '0,0,0'},${rnd() * a})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3); } };

  /* ---------- shell: oak floor, plaster walls, timber ceiling beams ---------- */
  const floorTex = canvasTex(1024, 1024, (g, w, h) => {
    const rows = 8, pw = h / rows;
    for (let r = 0; r < rows; r++) {
      let x = -rnd() * 400;
      while (x < w) {
        const len = 260 + rnd() * 420, tone = 70 + rnd() * 26;
        g.fillStyle = `rgb(${tone + 34},${tone + 8},${tone - 22})`; g.fillRect(x, r * pw, len, pw);
        for (let k = 0; k < 18; k++) { g.strokeStyle = `rgba(40,22,8,${0.08 + rnd() * 0.14})`; g.lineWidth = 1 + rnd() * 2; const yy = r * pw + rnd() * pw; g.beginPath(); g.moveTo(x, yy); g.bezierCurveTo(x + len * .3, yy + (rnd() - .5) * 8, x + len * .6, yy + (rnd() - .5) * 8, x + len, yy + (rnd() - .5) * 6); g.stroke(); }
        g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x, r * pw, 2, pw);
        x += len;
      }
      g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(0, r * pw, w, 2);
    }
    noise(g, w, h, 6000, 0.05);
  }, [4, 4]);
  box(2 * WX + 200, 20, FZ - WZ + 200, M(0xffffff, { map: floorTex, roughness: 0.42, metalness: 0.05 }), 0, FLOOR - 10, (FZ + WZ) / 2);
  const plaster = (g, w, h) => {
    g.fillStyle = '#56534e'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 120 + rnd() * 220); gr.addColorStop(0, `rgba(${rnd() < .5 ? '0,0,0' : '255,255,255'},${rnd() * 0.05})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.setTransform(1, 0, 0, 1, rnd() * w, rnd() * h); g.fillStyle = gr; g.fillRect(-340, -340, 680, 680); }
    g.setTransform(1, 0, 0, 1, 0, 0); noise(g, w, h, 12000, 0.04);
  };
  const wallTex = canvasTex(1024, 1024, plaster, [5, 3]);
  const mWall = M(0xffffff, { map: wallTex, roughness: 0.95 });
  const RH = CEIL - FLOOR;
  box(2 * WX, RH, 40, mWall, 0, (CEIL + FLOOR) / 2, WZ - 20);
  box(40, RH, FZ - WZ, mWall, -WX - 20, (CEIL + FLOOR) / 2, (FZ + WZ) / 2);
  box(40, RH, FZ - WZ, mWall, WX + 20, (CEIL + FLOOR) / 2, (FZ + WZ) / 2);
  box(2 * WX + 80, 40, FZ - WZ + 80, M(0x1a1917), 0, CEIL + 20, (FZ + WZ) / 2);
  const mSteel = M(0x2a2c31, { roughness: 0.45, metalness: 0.7 });
  const mBeam = M(0x2b2219, { roughness: 0.8 });
  for (let i = 0; i < 5; i++) box(2 * WX, 200, 140, mBeam, 0, CEIL - 100, WZ + 500 + i * 1300);
  const mSkirt = M(0xd9d6cf, { roughness: 0.6 });
  for (const sx of [-1, 1]) box(16, 110, FZ - WZ, mSkirt, sx * (WX - 8), FLOOR + 55, (FZ + WZ) / 2);
  box(2 * WX, 110, 16, mSkirt, 0, FLOOR + 55, WZ + 8);
  // front wall with the entrance (the studio only: in the corridor the corridor's own wall stands here)
  if (opt.frontWall) {
    const side = (2 * WX - DOOR_W) / 2;
    box(side, RH, 40, mWall, -(DOOR_W / 2 + side / 2), (CEIL + FLOOR) / 2, FZ + 20);
    box(side, RH, 40, mWall, DOOR_W / 2 + side / 2, (CEIL + FLOOR) / 2, FZ + 20);
    box(DOOR_W, CEIL - (FLOOR + DOOR_H), 40, mWall, 0, (CEIL + FLOOR + DOOR_H) / 2, FZ + 20);
    const mFr = M(0x3a3c44, { roughness: 0.55, metalness: 0.35 });
    box(70, DOOR_H + 70, 120, mFr, -DOOR_W / 2 - 35, FLOOR + (DOOR_H + 70) / 2, FZ + 20);
    box(70, DOOR_H + 70, 120, mFr, DOOR_W / 2 + 35, FLOOR + (DOOR_H + 70) / 2, FZ + 20);
    box(DOOR_W + 140, 70, 120, mFr, 0, FLOOR + DOOR_H + 35, FZ + 20);
    // hinged on the same side as the corridor's PULSYNC door, swung open into the room
    const leaf = new THREE.Group(); leaf.position.set(DOOR_W / 2, FLOOR, FZ - 10); leaf.rotation.y = -1.45; group.add(leaf);
    box(DOOR_W - 10, DOOR_H - 10, 50, M(0x2c2e36, { roughness: 0.6 }), -DOOR_W / 2, DOOR_H / 2, 0, false, leaf);
    mesh(new THREE.PlaneGeometry(DOOR_W, DOOR_H), basic({ color: 0x0d0e12 }), 0, FLOOR + DOOR_H / 2, FZ + 90).rotation.y = Math.PI;
  }

  /* ---------- track lights on the front beam ---------- */
  const mBlack = M(0x101114, { roughness: 0.4, metalness: 0.5 });
  box(3000, 30, 50, mBlack, 0, CEIL - 230, 900);
  for (const x of [-1100, -380, 380, 1100]) {
    const can = new THREE.Group(); can.position.set(x, CEIL - 290, 900); group.add(can);
    can.lookAt(x * 0.3, 0, 0);
    mesh(new THREE.CylinderGeometry(55, 70, 180, 20).rotateX(Math.PI / 2), mBlack, 0, 0, 0, can);
    mesh(new THREE.CircleGeometry(52, 20), basic({ color: 0xfff1d6 }), 0, 0, 91, can);
  }

  /* ---------- window on the left wall: Hong Kong at night, half-raised blinds ---------- */
  const city = canvasTex(2048, 1024, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#05060d'); sky.addColorStop(0.55, '#141a3a'); sky.addColorStop(0.8, '#2b1f45'); sky.addColorStop(1, '#3b2440');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * 0.5})`; g.fillRect(rnd() * w, rnd() * h * 0.45, 2, 2); }
    g.fillStyle = '#0a0c18'; g.beginPath(); g.moveTo(0, h * .62); for (let x = 0; x <= w; x += 64) g.lineTo(x, h * (.55 + .07 * Math.sin(x / 260) + .03 * Math.sin(x / 90))); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    for (let layer = 0; layer < 2; layer++) {
      let x = -20;
      while (x < w) {
        const bw = 50 + rnd() * (layer ? 110 : 80), bh = (layer ? 260 : 380) + rnd() * (layer ? 380 : 420), top = h - bh;
        g.fillStyle = layer ? '#0b0d17' : '#121524'; g.fillRect(x, top, bw, bh);
        const lit = layer ? 0.32 : 0.2;
        for (let yy = top + 10; yy < h - 6; yy += 14) for (let xx = x + 6; xx < x + bw - 6; xx += 11) {
          if (rnd() < lit) { const c = rnd(); g.fillStyle = c < .7 ? `rgba(255,214,150,${.5 + rnd() * .5})` : c < .85 ? 'rgba(170,210,255,.8)' : 'rgba(255,255,255,.9)'; g.fillRect(xx, yy, 6, 7); }
        }
        if (rnd() < 0.3) { g.fillStyle = '#ff3b3b'; g.fillRect(x + bw / 2 - 3, top - 8, 6, 6); }
        x += bw + (layer ? 4 : 30 + rnd() * 60);
      }
    }
    const glow = g.createLinearGradient(0, h - 120, 0, h); glow.addColorStop(0, 'rgba(229,72,77,0)'); glow.addColorStop(1, 'rgba(229,72,77,.25)'); g.fillStyle = glow; g.fillRect(0, h - 120, w, 120);
    for (let i = 0; i < 14; i++) { g.fillStyle = ['#e5484d', '#f0a20b', '#8a5cf6', '#12a58a', '#ff5fa2'][i % 5]; g.globalAlpha = .85; g.fillRect(rnd() * w, h - 60 - rnd() * 260, 14, 30 + rnd() * 50); }
    g.globalAlpha = 1;
  });
  const WIN = { z0: -2500, z1: -300, y0: 150, y1: 2350 };
  const winPlane = mesh(new THREE.PlaneGeometry(WIN.z1 - WIN.z0, WIN.y1 - WIN.y0), basic({ map: city }), -WX + 6, (WIN.y0 + WIN.y1) / 2, (WIN.z0 + WIN.z1) / 2);
  winPlane.rotation.y = Math.PI / 2;
  const mFrame = M(0xe8e6e0, { roughness: 0.5 });
  for (const z of [WIN.z0, (WIN.z0 + WIN.z1) / 2, WIN.z1]) box(70, WIN.y1 - WIN.y0 + 70, 60, mFrame, -WX + 35, (WIN.y0 + WIN.y1) / 2, z);
  for (const y of [WIN.y0, WIN.y1]) box(70, 60, WIN.z1 - WIN.z0 + 70, mFrame, -WX + 35, y, (WIN.z0 + WIN.z1) / 2);
  box(200, 34, WIN.z1 - WIN.z0 + 240, mFrame, -WX + 100, WIN.y0 - 40, (WIN.z0 + WIN.z1) / 2);
  const mSlat = M(0xf0eee8, { roughness: 0.55, side: THREE.DoubleSide });
  const blindTop = WIN.y1 - 30, blindBot = WIN.y0 + (WIN.y1 - WIN.y0) * 0.55;
  for (let y = blindTop; y > blindBot; y -= 48) { const s = box(14, 2, WIN.z1 - WIN.z0 - 40, mSlat, -WX + 95, y, (WIN.z0 + WIN.z1) / 2); s.rotation.z = 0.55; }
  box(30, 40, WIN.z1 - WIN.z0, mSlat, -WX + 95, blindBot - 20, (WIN.z0 + WIN.z1) / 2);
  box(40, 60, WIN.z1 - WIN.z0 + 60, mSlat, -WX + 90, WIN.y1 + 10, (WIN.z0 + WIN.z1) / 2);

  /* ---------- acoustic panels ---------- */
  const fabric = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#2b2d33'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(255,255,255,${0.02 + rnd() * 0.03})`; g.fillRect(0, y, w, 1); } noise(g, w, h, 3000, 0.08); });
  const mPanel = M(0xffffff, { map: fabric, roughness: 1 });
  for (const x of [-2650, -1950, 1950, 2650]) rbox(560, 1150, 60, 18, mPanel, x, 1150, WZ + 30, false);
  for (const z of [400, 1150]) { const p = rbox(560, 1150, 60, 18, mPanel, -WX + 30, 1150, z, false); p.rotation.y = Math.PI / 2; }

  /* ---------- right wall: interactive whiteboard (with pens and an eraser) and a pegboard ---------- */
  const RX = WX - 20;
  const BOARD_BG = '#f4f4f0';
  const sketch = canvasTex(1400, 800, (g, w, h) => {
    g.fillStyle = BOARD_BG; g.fillRect(0, 0, w, h); g.lineCap = 'round'; g.lineJoin = 'round';
    const pen = (c, lw = 5) => { g.strokeStyle = c; g.fillStyle = c; g.lineWidth = lw; };
    const wob = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x + (rnd() - .5) * 3, y + (rnd() - .5) * 3) : g.moveTo(x, y)); g.stroke(); };
    pen('#1b3a8a'); g.font = `700 54px ${SG}`; g.fillText('PULSYNC v3', 60, 90); pen('#1b3a8a', 3); wob([[60, 108], [440, 112]]);
    pen('#222', 5); wob([[160, 160], [160, 520]]); wob([[230, 160], [230, 520]]); g.beginPath(); g.arc(195, 300, 30, 0, 7); g.stroke();
    wob([[175, 520], [175, 700]]); wob([[215, 520], [215, 700]]); for (let y = 530; y < 690; y += 20) wob([[215, y], [235, y + 10]]);
    g.beginPath(); g.arc(285, 610, 48, 0, 7); g.stroke();
    for (let a = 0; a < 6.28; a += .52) wob([[285 + Math.cos(a) * 48, 610 + Math.sin(a) * 48], [285 + Math.cos(a) * 62, 610 + Math.sin(a) * 62]]);
    pen('#e5484d', 4); wob([[340, 600], [470, 540]]); g.font = `500 34px ${SG}`; g.fillText('pinion cocks rack', 360, 520);
    wob([[110, 300], [40, 240]]); g.fillText('ball', 20, 225);
    pen('#12a58a', 4); g.fillText('spring!', 60, 760); wob([[150, 740], [170, 690]]);
    pen('#222', 3); const P = pattern();
    for (let v = 0; v < 4; v++) for (let s = 0; s < 16; s++) { const x = 600 + s * 44, y = 200 + v * 54; g.strokeRect(x, y, 36, 42); if (P[v][s]) { g.fillStyle = COLS[v]; g.fillRect(x + 4, y + 4, 28, 34); } }
    pen('#1b3a8a'); g.font = `600 36px ${SG}`; g.fillText('16 steps · 90 BPM · 4 voices', 600, 180);
    pen('#8a5cf6'); g.font = `500 32px ${SG}`; g.fillText('bass = 180 Hz into the palm', 600, 470);
    pen('#f0a20b'); g.fillText('tap ≤ 50 ms or it sticks', 600, 520);
    pen('#e5484d', 4); g.beginPath(); g.ellipse(980, 650, 300, 70, 0, 0, 7); g.stroke();
    pen('#e5484d'); g.font = `700 40px ${SG}`; g.fillText('DEMO DAY: does it FEEL like music?', 720, 665);
  });
  const wb = new THREE.Group(); wb.position.set(RX - 30, 1150, -1250); wb.rotation.y = -Math.PI / 2; group.add(wb);
  const mAluB = M(0xbfc2c8, { metalness: .6, roughness: .3 });
  box(2300, 1340, 30, mAluB, 0, 0, -10, false, wb);
  const boardSheet = mesh(new THREE.PlaneGeometry(2240, 1280), M(0xffffff, { map: sketch, roughness: 0.3 }), 0, 0, 7, wb);
  box(2200, 30, 80, mAluB, 0, -680, 30, false, wb);
  const markers = [['#1b3a8a', 0x1b3a8a, -560], ['#e5484d', 0xe5484d, -470], ['#12a58a', 0x12a58a, -380], ['#222222', 0x222222, -290]].map(([css, c, x]) => {
    const g = node(x, -650, 45, wb); const body = cyl(13, 13, 120, M(0xf2f2ee, { roughness: .4 }), 0, 0, 0, false, g, 12); body.rotation.z = Math.PI / 2;
    const cap = cyl(14, 14, 40, M(c, { roughness: .4 }), -70, 0, 0, false, g, 12); cap.rotation.z = Math.PI / 2;
    return { obj: g, color: css, base: g.position.clone() };
  });
  const eraser = node(-120, -640, 45, wb);
  rbox(130, 40, 55, 8, M(0x2a2c31, { roughness: .8 }), 0, 0, 0, false, eraser); box(126, 12, 50, M(0xd8d0bd, { roughness: 1 }), 0, -24, 0, false, eraser);
  const board = { sheet: boardSheet, tex: sketch, canvas: sketch.userData.canvas, ctx: sketch.userData.ctx, bg: BOARD_BG, markers, eraser, group: wb, w: 2240, h: 1280 };
  const peg = canvasTex(1024, 768, (g, w, h) => { g.fillStyle = '#b98f5f'; g.fillRect(0, 0, w, h); noise(g, w, h, 4000, 0.06); g.fillStyle = 'rgba(40,24,10,.55)'; for (let y = 24; y < h; y += 40) for (let x = 24; x < w; x += 40) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); } });
  const pb = new THREE.Group(); pb.position.set(RX - 15, 1350, 2350); pb.rotation.y = -Math.PI / 2; group.add(pb);
  mesh(new THREE.PlaneGeometry(1300, 975), M(0xffffff, { map: peg }), 0, 0, 0, pb);
  for (const [x, y, len, c] of [[-450, 120, 300, 0x222222], [-330, 60, 360, 0xe5484d], [-200, 160, 240, 0x8d9098], [-60, 80, 320, 0xf0a20b], [80, 100, 280, 0x8d9098], [220, 40, 380, 0x12a58a], [360, 140, 220, 0x222222], [470, 90, 300, 0x8a5cf6]]) { box(26, len, 20, M(c, { roughness: .5, metalness: .3 }), x, y, 18, false, pb); rbox(60, 60, 24, 6, M(0x222222, { roughness: .5 }), x, y + len / 2 - 10, 20, false, pb); }
  for (let i = 0; i < 3; i++) mesh(new THREE.TorusGeometry(90, 14, 8, 30), M([0xe5484d, 0x111111, 0x12a58a][i], { roughness: .6 }), -380 + i * 230, -330, 30, pb);

  /* ---------- back wall: neon, the big screen, the desk with a monitor and studio monitors ---------- */
  const neonTex = canvasTex(1600, 320, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.font = `700 230px ${SG}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const gr = g.createLinearGradient(200, 0, w - 200, 0); ['#e5484d', '#f0a20b', '#8a5cf6', '#12a58a'].forEach((c, i) => gr.addColorStop(i / 3, c));
    g.shadowColor = '#fff'; g.shadowBlur = 30; g.strokeStyle = gr; g.lineWidth = 14; g.strokeText('PULSYNC', w / 2, h / 2 + 10);
    g.shadowBlur = 0; g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,.85)'; g.strokeText('PULSYNC', w / 2, h / 2 + 10);
  });
  const neonMat = basic({ map: neonTex, transparent: true, depthWrite: false });
  const neon = mesh(new THREE.PlaneGeometry(1800, 360), neonMat, 0, 2460, WZ + 30);
  const SCREEN = { w: 2600, h: 1300, y: 1380, z: WZ + 20 };
  rbox(SCREEN.w + 80, SCREEN.h + 80, 50, 14, M(0x050506, { roughness: 0.4 }), 0, SCREEN.y, SCREEN.z - 30, false);
  const sc = document.createElement('canvas'); sc.width = 1280; sc.height = 640;
  const stex = srgb(new THREE.CanvasTexture(sc));
  const screen = mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), basic({ map: stex }), 0, SCREEN.y, SCREEN.z + 1);
  screen.receiveShadow = false;
  function drawScreen(st) {
    const g = sc.getContext('2d'), w = 1280, h = 640, P = st.pattern || pattern();
    g.fillStyle = '#0b0c10'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#eceef2'; g.font = `700 44px ${SG}`; g.textAlign = 'left'; g.fillText('PULSYNC', 60, 88);
    g.font = '600 26px Inter, sans-serif'; g.fillStyle = '#8b8f99';
    g.fillText((st.mode === 'feel' ? 'FEEL' : 'CREATE') + ' · ' + (st.bpm || 90) + ' BPM · ' + (st.playing ? 'playing' : 'paused'), 290, 86);
    const gx = 60, gy = 130, cw = (w - 120) / 16, ch = 92;
    for (let v = 0; v < 4; v++) for (let s = 0; s < 16; s++) {
      const on = P[v][s], cur = s === st.step;
      g.globalAlpha = on ? (cur ? 1 : 0.8) : 1;
      g.fillStyle = on ? COLS[v] : cur ? '#2b2e38' : (s % 4 === 0 ? '#1c1e25' : '#16181e');
      g.fillRect(gx + s * cw + 4 + (s >= 8 ? 3 : 0), gy + v * (ch + 10), cw - 8, ch);
    }
    g.globalAlpha = 1; g.fillStyle = '#8b8f99'; g.font = '500 24px Inter, sans-serif';
    g.fillText(st.hint || 'Click the screen to take the controls  ·  ← kick  ↑ snare  ↓ bass  → hi-hat  ·  R reset', 60, h - 40);
    stex.needsUpdate = true;
  }
  drawScreen({ step: -1 });
  // desk (black frame, white top) against the back wall
  const DESK = { z: WZ + 420, y: -20 };
  const mDeskTop = M(0xeeece6, { roughness: 0.45 }), mDeskLeg = M(0x16171a, { roughness: 0.4, metalness: 0.6 });
  rbox(1800, 32, 760, 6, mDeskTop, 0, DESK.y - 16, DESK.z, true);
  for (const sx of [-1, 1]) { box(60, DESK.y - 32 - FLOOR, 60, mDeskLeg, sx * 820, (DESK.y - 32 + FLOOR) / 2, DESK.z, true); box(60, 30, 680, mDeskLeg, sx * 820, FLOOR + 15, DESK.z, true); }
  box(1580, 120, 20, mDeskLeg, 0, DESK.y - 100, DESK.z - 320, true);
  // desk monitor, a keyboard and mouse, a small audio interface
  const mon = node(0, DESK.y, DESK.z - 120);
  box(260, 14, 180, mDeskLeg, 0, 7, 0, true, mon); box(50, 300, 30, mDeskLeg, 0, 160, -40, true, mon);
  rbox(1000, 580, 40, 8, M(0x0c0c0e, { roughness: 0.3, metalness: .3 }), 0, 470, -10, true, mon);
  const monCanvas = document.createElement('canvas'); monCanvas.width = 960; monCanvas.height = 540;
  const monTex = srgb(new THREE.CanvasTexture(monCanvas));
  const monScreen = mesh(new THREE.PlaneGeometry(960, 540), basic({ map: monTex }), 0, 470, 11, mon); monScreen.receiveShadow = false;
  rbox(440, 22, 140, 8, M(0x1c1d21, { roughness: .6 }), -60, DESK.y + 11, DESK.z + 170, true);
  rbox(62, 26, 100, 12, M(0x1c1d21, { roughness: .5 }), 280, DESK.y + 13, DESK.z + 180, true);
  const iface = node(-520, DESK.y, DESK.z + 40, group, 0.2); rbox(300, 60, 170, 10, M(0xc0392b, { roughness: .45, metalness: .3 }), 0, 30, 0, true, iface);
  for (let i = 0; i < 2; i++) cyl(22, 22, 12, M(0x1a1a1a), -80 + i * 70, 62, 40, false, iface, 18);
  cyl(40, 40, 12, M(0x1a1a1a), 90, 62, 20, false, iface, 24);
  // studio monitors on stands either side of the desk; they pump on every beat
  const speakers = [];
  const cone = (r, depth) => { const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(r * (0.25 + 0.75 * t), -depth * (1 - t) * (1 - t))); } return new THREE.LatheGeometry(pts, 32).rotateX(Math.PI / 2); };
  for (const sx of [-1, 1]) {
    const st = node(sx * 1180, 0, WZ + 470, group, -sx * 0.32);
    cyl(30, 30, 1050, mDeskLeg, 0, FLOOR + 525, 0, true, st); rbox(320, 20, 320, 6, mDeskLeg, 0, FLOOR + 10, 0, true, st); rbox(260, 16, 240, 4, mDeskLeg, 0, FLOOR + 1050, 0, true, st);
    const cab = node(0, FLOOR + 1060 + 230, 0, st);
    rbox(270, 460, 300, 26, M(0x141518, { roughness: 0.55 }), 0, 0, 0, true, cab);
    mesh(new THREE.TorusGeometry(98, 7, 10, 40), M(0x2a2b30, { roughness: .5, metalness: .4 }), 0, -60, 151, cab);
    const woofer = mesh(cone(95, 30), M(0xe8b300, { roughness: .7 }), 0, -60, 152, cab);
    cyl(22, 22, 16, M(0x18191c), 0, -60, 146, false, cab, 18).rotation.x = Math.PI / 2;
    mesh(new THREE.SphereGeometry(26, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), M(0x2a2b30, { roughness: .25, metalness: .6 }), 0, 125, 150, cab).rotation.x = Math.PI / 2;
    mesh(new THREE.CircleGeometry(5, 12), basic({ color: 0x4cf08a }), 0, -190, 151, cab);
    speakers.push({ cab, woofer, base: cab.position.y });
  }
  // a boom mic behind the desk
  const mic = node(-950, 0, WZ + 300);
  cyl(10, 12, 1500, mDeskLeg, 0, FLOOR + 750, 0, false, mic, 10);
  for (let i = 0; i < 3; i++) { const a = i * 2.09; const l = cyl(7, 7, 300, mDeskLeg, Math.cos(a) * 110, FLOOR + 70, Math.sin(a) * 110, false, mic, 8); l.rotation.set(Math.sin(a) * 1.0, 0, -Math.cos(a) * 1.0); }
  const boom = cyl(8, 8, 700, mDeskLeg, 230, FLOOR + 1560, 120, false, mic, 8); boom.rotation.set(0.3, 0, -1.15);
  mesh(new THREE.SphereGeometry(55, 20, 14), M(0x2a2b30, { roughness: .35, metalness: .7 }), 520, FLOOR + 1700, 230, mic, true).scale.set(1, 1.5, 1);

  /* ---------- rug, cables, plant ---------- */
  const rug = canvasTex(1024, 768, (g, w, h) => {
    const n = 6, m = 4, tw = w / n, th = h / m;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const dark = (i + j) % 2 === 0; g.fillStyle = dark ? '#2e2f33' : '#56575b'; g.fillRect(i * tw, j * th, tw, th);
      for (let k = 0; k < 700; k++) { g.fillStyle = `rgba(${rnd() < .5 ? '255,255,255' : '0,0,0'},${rnd() * .12})`; g.fillRect(i * tw + rnd() * tw, j * th + rnd() * th, 2, 6); }
    }
    g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3; for (let i = 1; i < n; i++) { g.beginPath(); g.moveTo(i * tw, 0); g.lineTo(i * tw, h); g.stroke(); } for (let j = 1; j < m; j++) { g.beginPath(); g.moveTo(0, j * th); g.lineTo(w, j * th); g.stroke(); }
  });
  mesh(new THREE.BoxGeometry(3600, 10, 2700), M(0xffffff, { map: rug, roughness: 1 }), 0, FLOOR + 5, 250);
  const mCable = M(0x0e0e10, { roughness: 0.6 });
  const cable = (pts, r = 9, parent = group) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 40, r, 8), mCable, 0, 0, 0, parent);
  cable([[300, TOP - 20, -500], [380, -300, -560], [500, FLOOR + 14, -800], [900, FLOOR + 14, -1800], [1180, FLOOR + 14, WZ + 470]]);
  cable([[-200, TOP - 20, -520], [-300, -400, -600], [-600, FLOOR + 14, -1200], [-1100, FLOOR + 14, -2300], [-1180, FLOOR + 14, WZ + 470]]);
  cable([[-520, DESK.y, DESK.z + 40], [-600, -300, DESK.z - 200], [-700, FLOOR + 12, DESK.z - 250], [-1180, FLOOR + 12, WZ + 470]], 6);
  seed = 321;
  const plant = new THREE.Group(); plant.position.set(-2850, FLOOR, -2550); group.add(plant);
  const pot = new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(200, 0), new THREE.Vector2(240, 80), new THREE.Vector2(265, 560), new THREE.Vector2(250, 560), new THREE.Vector2(240, 520), new THREE.Vector2(0, 520)], 32);
  mesh(pot, M(0xd9d6cf, { roughness: .9 }), 0, 0, 0, plant, true);
  const mLeaf = M(0x2f6a3a, { roughness: .6, side: THREE.DoubleSide });
  for (let i = 0; i < 16; i++) {
    const stem = new THREE.Group(); stem.position.y = 540; stem.rotation.set((rnd() - .5) * 1.2, rnd() * 6.28, (rnd() - .5) * 1.2); plant.add(stem);
    cyl(8, 10, 700 + rnd() * 500, M(0x3d5a2e), 0, 400, 0, false, stem, 6);
    const leaf = mesh(new THREE.SphereGeometry(170, 14, 8), mLeaf, 0, 800 + rnd() * 400, 0, stem, true); leaf.scale.set(1, .12, .5); leaf.rotation.z = rnd();
  }

  /* ---------- the chair at the desk ---------- */
  const chair = node(260, FLOOR, WZ + 1150, group, 0.35);
  const mChairB = M(0x141416, { roughness: 0.7 }), mChairC = M(0x1d1e22, { roughness: 0.9 });
  for (let i = 0; i < 5; i++) { const a = i * 1.2566, arm = node(0, 70, 0, chair, a); box(330, 30, 50, mChairB, 165, 0, 0, true, arm); cyl(26, 26, 40, mChairB, 320, -30, 0, true, arm, 12).rotation.x = Math.PI / 2; }
  cyl(28, 28, 380, M(0x8d9098, { metalness: .9, roughness: .25 }), 0, 270, 0, true, chair, 14);
  rbox(540, 90, 520, 36, mChairC, 0, 500, 0, true, chair);
  const back = rbox(500, 820, 110, 50, mChairC, 0, 960, 250, true, chair); back.rotation.x = -0.14;
  rbox(300, 120, 60, 26, mChairB, 0, 1320, 300, true, chair).rotation.x = -0.14;
  for (const sx of [-1, 1]) { box(40, 220, 40, mChairB, sx * 290, 600, 40, true, chair); rbox(70, 30, 280, 12, mChairB, sx * 290, 720, 20, true, chair); }

  /* ---------- instruments ---------- */
  const instruments = [];   // { obj, name, voice, hit } : voice is the PULSYNC voice it plays, if any
  const mChrome = M(0xd0d3d8, { metalness: .95, roughness: .18 });
  const mBrass = M(0xc9a24a, { metalness: .9, roughness: .28 });
  const mHead = M(0xf2f1ec, { roughness: .55 });
  const tripod = (h, parent, x = 0, z = 0) => { cyl(10, 12, h, mChrome, x, h / 2, z, true, parent, 10); for (let i = 0; i < 3; i++) { const a = i * 2.09; const l = cyl(6, 6, 280, mChrome, x + Math.cos(a) * 95, 70, z + Math.sin(a) * 95, true, parent, 6); l.rotation.set(Math.sin(a) * .9, 0, -Math.cos(a) * .9); } };
  const cymbal = (r) => new THREE.LatheGeometry([new THREE.Vector2(0, 14), new THREE.Vector2(r * 0.16, 12), new THREE.Vector2(r * 0.2, 5), new THREE.Vector2(r, -8), new THREE.Vector2(r, -10), new THREE.Vector2(r * 0.2, 3), new THREE.Vector2(0, 10)], 48);
  // drum kit, shells in the PULSYNC voice colours, the logo head facing the room
  const kit = node(2150, FLOOR, -1250, group, -2.4);
  const kickHead = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#111215'; g.beginPath(); g.arc(256, 256, 256, 0, 7); g.fill(); g.font = `700 92px ${SG}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const gr = g.createLinearGradient(60, 0, 452, 0); COLS.forEach((c, i) => gr.addColorStop(i / 3, c)); g.fillStyle = gr; g.fillText('PULSYNC', 256, 256); g.strokeStyle = '#2a2b30'; g.lineWidth = 14; g.beginPath(); g.arc(256, 256, 240, 0, 7); g.stroke(); });
  const lugs = (parent, r, d, n, axis) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; const l = box(14, axis === 'z' ? 14 : d * 0.5, axis === 'z' ? d * 0.5 : 14, mChrome, Math.cos(a) * (r + 6), axis === 'z' ? Math.sin(a) * (r + 6) : 0, axis === 'z' ? 0 : Math.sin(a) * (r + 6), false, parent); } };
  const kick = node(0, 290, 0, kit);
  mesh(new THREE.CylinderGeometry(280, 280, 420, 48, 1, true).rotateX(Math.PI / 2), M(COLS[0], { roughness: .25, metalness: .3, side: THREE.DoubleSide }), 0, 0, 0, kick, true);
  mesh(new THREE.CircleGeometry(276, 48), M(0xffffff, { map: kickHead, roughness: .5 }), 0, 0, 211, kick);
  mesh(new THREE.CircleGeometry(276, 48), mHead, 0, 0, -211, kick).rotation.y = Math.PI;
  for (const z of [210, -210]) mesh(new THREE.TorusGeometry(284, 12, 8, 48), mChrome, 0, 0, z, kick);
  lugs(kick, 280, 420, 10, 'z');
  instruments.push({ obj: kick, name: 'Kick drum', voice: 0 });
  const drum = (r, d, col, x, y, z, rx = 0, parent = kit) => { const g = node(x, y, z, parent); g.rotation.x = rx; mesh(new THREE.CylinderGeometry(r, r, d, 40), M(col, { roughness: .25, metalness: .3 }), 0, 0, 0, g, true); mesh(new THREE.CylinderGeometry(r - 3, r - 3, 2, 40), mHead, 0, d / 2 + 1, 0, g); for (const yy of [d / 2, -d / 2]) mesh(new THREE.TorusGeometry(r + 3, 6, 6, 40), mChrome, 0, yy, 0, g).rotation.x = Math.PI / 2; lugs(g, r, d, 8, 'y'); return g; };
  // from the drummer's seat (behind the kick, facing +z): hi-hat and snare on the left (+x), floor tom on the right
  const snare = node(420, 0, -280, kit); tripod(560, snare); drum(180, 140, COLS[1], 0, 620, 0, 0.12, snare);
  instruments.push({ obj: snare, name: 'Snare', voice: 1 });
  const toms = node(0, 0, 0, kit);
  drum(150, 170, COLS[2], 150, 700, -60, 0.35, toms); drum(170, 190, COLS[2], -160, 710, -60, 0.35, toms);
  const floorTom = node(-460, 0, -300, kit);
  for (let i = 0; i < 3; i++) { const a = i * 2.09; cyl(8, 8, 480, mChrome, Math.cos(a) * 200, 240, Math.sin(a) * 200, false, floorTom, 6); }
  drum(220, 300, COLS[2], 0, 360, 0, 0, floorTom);
  instruments.push({ obj: toms, name: 'Toms', voice: 2 }, { obj: floorTom, name: 'Floor tom', voice: 2 });
  const hat = node(700, 0, -80, kit); tripod(900, hat);
  mesh(cymbal(180), mBrass, 0, 905, 0, hat, true); mesh(cymbal(180), mBrass, 0, 925, 0, hat, true).rotation.x = Math.PI;
  cyl(18, 18, 10, M(COLS[3]), 0, 945, 0, false, hat, 12);
  instruments.push({ obj: hat, name: 'Hi-hat', voice: 3 });
  const crash = node(380, 0, 250, kit); tripod(1250, crash);
  mesh(cymbal(240), mBrass, 0, 1260, 0, crash, true).rotation.x = -0.35;
  const ride = node(-420, 0, 180, kit); tripod(1150, ride);
  mesh(cymbal(270), mBrass, 0, 1160, 0, ride, true).rotation.x = -0.3;
  instruments.push({ obj: crash, name: 'Crash', voice: 3 }, { obj: ride, name: 'Ride', voice: 3 });
  const throne = node(-20, 0, -640, kit); tripod(480, throne); rbox(360, 90, 360, 40, M(0x18191d, { roughness: .8 }), 0, 520, 0, true, throne);
  const sticks = node(380, 700, -260, kit);
  for (let i = 0; i < 2; i++) cyl(7, 7, 400, M(0xe8d2a8), i * 22, 0, 0, false, sticks, 6).rotation.set(Math.PI / 2, 0, 0.5 + i * .2);
  kit.updateMatrixWorld(true);
  const drumSeat = new THREE.Vector3(-20, 1900, -1500).applyMatrix4(kit.matrixWorld);
  const drumLook = new THREE.Vector3(0, 480, 60).applyMatrix4(kit.matrixWorld);
  // electric guitar on a stand, back right
  const gStand = node(1780, FLOOR, WZ + 380, group, -0.35);
  for (let i = 0; i < 3; i++) { const a = i * 2.09; cyl(8, 8, 300, mSteel, Math.cos(a) * 120, 120, Math.sin(a) * 120, false, gStand, 6).rotation.set(Math.sin(a) * .5, 0, -Math.cos(a) * .5); }
  cyl(10, 10, 900, mSteel, 0, 450, -60, false, gStand, 8).rotation.x = -0.18;
  const gtr = node(0, 280, 30, gStand); gtr.rotation.x = -0.2;
  const body = new THREE.Shape(); body.moveTo(0, -250); body.bezierCurveTo(190, -255, 215, -80, 150, 0); body.bezierCurveTo(130, 30, 150, 90, 165, 140); body.bezierCurveTo(150, 250, 40, 250, 20, 210); body.lineTo(-40, 180); body.bezierCurveTo(-60, 250, -180, 240, -175, 120); body.bezierCurveTo(-170, 60, -120, 30, -160, -20); body.bezierCurveTo(-225, -110, -180, -255, 0, -250);
  const bodyG = new THREE.ExtrudeGeometry(body, { depth: 40, bevelEnabled: true, bevelThickness: 8, bevelSize: 8, bevelSegments: 3, curveSegments: 24 });
  const burst = canvasTex(512, 512, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w / 2); gr.addColorStop(0, '#f2b33d'); gr.addColorStop(0.55, '#c8641c'); gr.addColorStop(1, '#3a1206'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  burst.repeat.set(1 / 520, 1 / 520); burst.offset.set(0.5, 0.5);
  mesh(bodyG, M(0xffffff, { map: burst, roughness: .18, metalness: .1 }), 0, 0, -20, gtr, true);
  box(64, 820, 26, M(0x4a2c16, { roughness: .45 }), 0, 620, 30, true, gtr);
  box(60, 800, 4, M(0x1a120b, { roughness: .5 }), 0, 620, 44, false, gtr);
  rbox(110, 190, 24, 6, M(0x1a120b, { roughness: .4 }), 0, 1110, 26, true, gtr);
  for (const y of [-60, 40]) rbox(80, 34, 14, 4, M(0x111111), 0, y, 34, false, gtr);
  box(110, 22, 12, mChrome, 0, -150, 34, false, gtr);
  for (let i = 0; i < 4; i++) cyl(10, 10, 10, mBrass, 70 + (i % 2) * 30, -120 - Math.floor(i / 2) * 50, 36, false, gtr, 12).rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) cyl(1.2, 1.2, 1220, mChrome, -20 + i * 8, 480, 48, false, gtr, 4);
  instruments.push({ obj: gStand, name: 'Guitar' });
  // amp stack in the back-right corner (cab + head), with a pedalboard and a tweed combo nearer the front
  const grille = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#16171a'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 4) for (let x = (y / 4) % 2 * 2; x < w; x += 4) { g.fillStyle = `rgba(255,255,255,${.05 + rnd() * .05})`; g.fillRect(x, y, 2, 2); } });
  const stack = node(2780, FLOOR, WZ + 420, group, -0.55);
  rbox(760, 760, 360, 14, M(0x18191c, { roughness: .8 }), 0, 380, 0, true, stack);
  mesh(new THREE.PlaneGeometry(680, 680), M(0xffffff, { map: grille, roughness: 1 }), 0, 380, 181, stack);
  rbox(760, 280, 320, 14, M(0x18191c, { roughness: .8 }), 0, 900, -10, true, stack);
  box(700, 90, 6, M(0xc9a24a, { metalness: .8, roughness: .3 }), 0, 870, 151, false, stack);
  for (let i = 0; i < 8; i++) cyl(14, 14, 18, M(0x111111, { roughness: .4 }), -300 + i * 70, 870, 160, false, stack, 16).rotation.x = Math.PI / 2;
  mesh(new THREE.PlaneGeometry(620, 120), M(0xffffff, { map: grille, roughness: 1 }), 0, 975, 151, stack);
  const tweed = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#c9ad6e'; g.fillRect(0, 0, w, h); for (let i = -h; i < w; i += 6) { g.strokeStyle = `rgba(90,60,20,${.25 + rnd() * .2})`; g.lineWidth = 2; g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); } noise(g, w, h, 2000, .08); }, [3, 3]);
  const combo = node(2850, FLOOR, 950, group, -1.85);
  rbox(620, 520, 280, 16, M(0xffffff, { map: tweed, roughness: .9 }), 0, 260, 0, true, combo);
  mesh(new THREE.PlaneGeometry(540, 330), M(0x5a3e22, { roughness: 1 }), 0, 220, 141, combo);
  box(560, 70, 6, M(0x5a3e22, { roughness: .6 }), 0, 445, 141, false, combo);
  for (let i = 0; i < 6; i++) cyl(12, 12, 14, M(0xe8e4d8, { roughness: .4 }), -200 + i * 70, 445, 148, false, combo, 14).rotation.x = Math.PI / 2;
  rbox(200, 30, 40, 14, M(0x2a1a0c, { roughness: .6 }), 0, 535, 0, true, combo);
  const pedals = node(2300, FLOOR, 1450, group, -1.7);
  rbox(760, 40, 320, 8, M(0x1a1a1c, { roughness: .7 }), 0, 20, 0, true, pedals);
  ['#e5484d', '#f0a20b', '#12a58a', '#8a5cf6', '#3e7bd6', '#f2f1ec', '#e5484d', '#2fbf71'].forEach((c, i) => {
    const p = node(-300 + (i % 4) * 200, 40, i < 4 ? -70 : 80, pedals);
    rbox(130, 55, 110, 8, M(c, { roughness: .4, metalness: .3 }), 0, 28, 0, true, p);
    cyl(10, 10, 16, mChrome, 0, 62, 30, false, p, 12); for (let k = 0; k < 2; k++) cyl(10, 10, 12, M(0x111111), -30 + k * 60, 60, -25, false, p, 12);
  });
  // keyboards on a two-tier stand by the window
  const keys = node(-2450, FLOOR, -950, group, Math.PI / 2 - 0.25);
  for (const sx of [-1, 1]) { const leg = box(40, 1100, 40, mSteel, sx * 520, 520, 0, true, keys); leg.rotation.x = 0.12; box(40, 30, 520, mSteel, sx * 520, 15, 0, true, keys); }
  box(1100, 30, 30, mSteel, 0, 700, 40, true, keys); box(1100, 30, 30, mSteel, 0, 1020, -80, true, keys);
  const keyTex = (n) => canvasTex(1024, 160, (g, w, h) => { g.fillStyle = '#f5f4ef'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a9a8a0'; g.lineWidth = 2; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * w / n, 0); g.lineTo(i * w / n, h); g.stroke(); } g.fillStyle = '#111'; for (let i = 0; i < n; i++) { const k = i % 7; if (k === 2 || k === 6) continue; g.fillRect((i + 1) * w / n - w / n * 0.3, 0, w / n * 0.6, h * .6); } });
  const synth = node(0, 760, 40, keys); synth.rotation.x = -0.12;
  rbox(1000, 90, 360, 10, M(0x18191d, { roughness: .45 }), 0, 0, 0, true, synth);
  for (const sx of [-1, 1]) rbox(40, 130, 380, 10, M(0x6b3e1f, { roughness: .5 }), sx * 520, 10, 0, true, synth);
  mesh(new THREE.PlaneGeometry(900, 150), M(0xffffff, { map: keyTex(36), roughness: .5 }), 0, 47, 80, synth).rotation.x = -Math.PI / 2;
  for (let i = 0; i < 14; i++) cyl(14, 14, 18, M(i % 5 ? 0x2a2b30 : COLS[i % 4], { roughness: .4 }), -420 + i * 62, 52, -110, false, synth, 12);
  const piano = node(0, 1090, -80, keys); piano.rotation.x = -0.2;
  rbox(1300, 110, 340, 12, M(0x101113, { roughness: .35 }), 0, 0, 0, true, piano);
  mesh(new THREE.PlaneGeometry(1220, 150), M(0xffffff, { map: keyTex(52), roughness: .5 }), 0, 57, 70, piano).rotation.x = -Math.PI / 2;
  instruments.push({ obj: keys, name: 'Keyboards' });

  /* ---------- the table and what is on it ---------- */
  const woodTex = canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#5a3d29'; g.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { const y = rnd() * h; g.strokeStyle = `rgba(${rnd() > .5 ? '30,16,8' : '120,84,52'},${.15 + rnd() * .25})`; g.lineWidth = 1 + rnd() * 3; g.beginPath(); g.moveTo(0, y); for (let x = 0; x < w; x += 40) g.lineTo(x, y + Math.sin(x / 90 + i) * 6); g.stroke(); } });
  const mWood = M(0xffffff, { map: woodTex, roughness: 0.5 }), mLeg = M(0x222327, { roughness: 0.4, metalness: 0.6 });
  rbox(2100, 40, 1050, 6, mWood, 0, TOP - 20, 0, true);
  for (const [x, z] of [[-1000, -470], [1000, -470], [-1000, 470], [1000, 470]]) box(40, -FLOOR + TOP - 40, 40, mLeg, x, (FLOOR + TOP - 40) / 2, z, true);
  box(2000, 30, 30, mLeg, 0, FLOOR + 150, -470); box(2000, 30, 30, mLeg, 0, FLOOR + 150, 470);
  const on = (x, z, ry = 0) => node(x, TOP, z, group, ry);
  // laptop running a DAW, drawn live by the scene (drawDaw)
  const lapCanvas = document.createElement('canvas'); lapCanvas.width = 640; lapCanvas.height = 400;
  const lapTex = srgb(new THREE.CanvasTexture(lapCanvas));
  const lap = on(820, -300, -0.5); const mAlu = M(0x9da1a8, { roughness: 0.3, metalness: 0.85 });
  rbox(330, 14, 230, 4, mAlu, 0, 7, 0, true, lap);
  box(290, 2, 110, M(0x222326, { roughness: .7 }), 0, 15, -30, false, lap);
  const lid = new THREE.Group(); lid.position.set(0, 14, -115); lid.rotation.x = -0.28; lap.add(lid);
  rbox(330, 220, 8, 3, mAlu, 0, 110, 0, true, lid);
  const lapScreen = mesh(new THREE.PlaneGeometry(310, 194), basic({ map: lapTex }), 0, 112, 4.5, lid); lapScreen.receiveShadow = false;
  function drawDaw(st) {
    const t = st.t || 0, step = st.step < 0 ? 0 : st.step, P = st.pattern || pattern(), fl = st.flash || [0, 0, 0, 0];
    for (const [cv, W, H, mixer] of [[lapCanvas, 640, 400, false], [monCanvas, 960, 540, true]]) {
      const g = cv.getContext('2d');
      g.fillStyle = '#1b1d22'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#26292f'; g.fillRect(0, 0, W, 26); g.fillStyle = '#9aa0aa'; g.font = '600 13px Inter, sans-serif';
      g.fillText('PULSYNC session · 90 BPM · 4/4', 10, 17);
      g.fillStyle = st.playing ? '#4cf08a' : '#e5484d'; g.beginPath(); g.arc(W - 20, 13, 6, 0, 7); g.fill();
      if (!mixer) {
        const names = ['Kick', 'Snare', 'Bass', 'Hi-hat', 'Backing'], top = 34, lh = (H - top - 8) / 5, x0 = 86, bw = (W - x0 - 8) / 32;
        for (let v = 0; v < 5; v++) {
          const y = top + v * lh; g.fillStyle = v % 2 ? '#202228' : '#23262c'; g.fillRect(0, y, W, lh - 2);
          g.fillStyle = v < 4 ? COLS[v] : '#9aa0aa'; g.fillRect(0, y, 6, lh - 2); g.fillStyle = '#c9ccd2'; g.font = '600 12px Inter, sans-serif'; g.fillText(names[v], 12, y + lh / 2 + 4);
          if (v < 4) { for (let s = 0; s < 32; s++) if (P[v][s % 16]) { g.fillStyle = COLS[v]; g.globalAlpha = .85; g.fillRect(x0 + s * bw + 1, y + 6, bw - 2, lh - 14); } g.globalAlpha = 1; }
          else { g.fillStyle = 'rgba(154,160,170,.35)'; g.fillRect(x0, y + 6, W - x0 - 8, lh - 14); g.strokeStyle = '#c9ccd2'; g.lineWidth = 1; g.beginPath(); for (let x = x0; x < W - 8; x += 2) { const a = Math.sin(x * 0.21) * Math.sin(x * 0.037) * (lh / 2 - 10); g.moveTo(x, y + lh / 2 - 1 - a); g.lineTo(x, y + lh / 2 - 1 + a); } g.stroke(); }
        }
        const px = x0 + ((step + (st.bar || 0) * 16) % 32 + 0.5) * bw; g.fillStyle = '#fff'; g.fillRect(px, top, 2, H - top);
      } else {
        g.fillStyle = '#c9ccd2'; g.font = '600 18px Inter, sans-serif'; g.fillText('Mixer', 20, 60);
        const names = ['KICK', 'SNARE', 'BASS', 'HI-HAT', 'BACK', 'MASTER'];
        for (let i = 0; i < 6; i++) {
          const x = 40 + i * 150, lvl = i < 4 ? fl[i] : i === 4 ? (st.playing ? .45 + .1 * Math.sin(t * 9) : 0) : Math.max(...fl, st.playing ? .5 : 0);
          g.fillStyle = '#26292f'; g.fillRect(x, 90, 110, 400);
          g.fillStyle = '#111'; g.fillRect(x + 20, 110, 18, 340);
          const hgt = 340 * Math.min(1, lvl); const grd = g.createLinearGradient(0, 450, 0, 110); grd.addColorStop(0, '#2fbf71'); grd.addColorStop(.75, '#f0a20b'); grd.addColorStop(1, '#e5484d'); g.fillStyle = grd; g.fillRect(x + 20, 450 - hgt, 18, hgt);
          g.fillStyle = '#3a3d45'; g.fillRect(x + 66, 110, 6, 340); g.fillStyle = i < 4 ? COLS[i] : '#e8e8e8'; g.fillRect(x + 54, 230 + i * 8, 30, 18);
          g.fillStyle = '#c9ccd2'; g.font = '600 14px Inter, sans-serif'; g.fillText(names[i], x + 10, 478);
        }
      }
    }
    lapTex.needsUpdate = true; monTex.needsUpdate = true;
  }
  drawDaw({ step: 0, playing: false });
  // desk lamp: the scene aims a spotlight from lamp.head to lamp.aim; click switches it
  const lampG = on(-930, -440, 0); const mLampC = M(0x12a58a, { roughness: 0.4, metalness: 0.25 });
  cyl(70, 80, 22, mLampC, 0, 11, 0, true, lampG);
  const arm1 = new THREE.Group(); arm1.position.y = 24; arm1.rotation.z = -0.35; lampG.add(arm1); cyl(9, 9, 300, mSteel, 0, 150, 0, true, arm1, 10);
  const arm2 = new THREE.Group(); arm2.position.y = 300; arm2.rotation.z = -1.5; arm1.add(arm2); cyl(9, 9, 260, mSteel, 0, 130, 0, true, arm2, 10);
  const shade = new THREE.Group(); shade.position.y = 260; shade.rotation.z = 1.75; arm2.add(shade);
  mesh(new THREE.ConeGeometry(78, 120, 28, 1, true), M(0x12a58a, { side: THREE.DoubleSide, roughness: .4 }), 0, -60, 0, shade, true);
  const bulbMat = basic({ color: 0xffe7c2 });
  mesh(new THREE.SphereGeometry(26, 16, 12), bulbMat, 0, -40, 0, shade);
  const mug = on(-880, -150); const mugG = new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(38, 0), new THREE.Vector2(42, 95), new THREE.Vector2(38, 95), new THREE.Vector2(35, 8), new THREE.Vector2(0, 8)], 32);
  mesh(mugG, M(0xe5484d, { roughness: 0.35 }), 0, 0, 0, mug, true); cyl(36, 36, 3, M(0x2a170c, { roughness: .15 }), 0, 82, 0, false, mug);
  mesh(new THREE.TorusGeometry(24, 7, 8, 16, Math.PI), M(0xe5484d, { roughness: 0.35 }), 44, 50, 0, mug).rotation.z = -Math.PI / 2;
  const penPot = on(-960, 130); cyl(45, 45, 110, M(0x2a2c31, { roughness: .5, metalness: .4 }), 0, 55, 0, true, penPot);
  [0xe5484d, 0x1b3a8a, 0x12a58a, 0x111111, 0xf0a20b].forEach((c, i) => cyl(6, 6, 170, M(c), Math.cos(i * 1.3) * 18, 130, Math.sin(i * 1.3) * 18, true, penPot, 8).rotation.set(Math.sin(i * 1.3) * .2, 0, Math.cos(i * 1.3) * .2));
  const tray = on(-30, -400, 0.1); rbox(260, 24, 110, 6, M(0x1a1b1f, { roughness: .7 }), 0, 12, 0, true, tray);
  COLS.forEach((c, i) => mesh(new THREE.SphereGeometry(20, 20, 14), M(c, { roughness: .35 }), -90 + i * 60, 40, 0, tray, true));
  const iron = on(220, -440, -0.4); rbox(150, 40, 110, 8, M(0x30323a, { roughness: .5, metalness: .4 }), 0, 20, 0, true, iron);
  mesh(new THREE.TorusGeometry(26, 5, 6, 20), mSteel, 30, 70, 0, iron).rotation.y = Math.PI / 2;
  cyl(14, 10, 200, M(0x1b3a8a, { roughness: .5 }), 70, 120, 0, true, iron, 12).rotation.z = -0.9;
  box(60, 14, 60, M(0xf0c040, { roughness: 1 }), -40, 47, 0, false, iron);
  const mm = on(980, 10, -0.2); rbox(90, 30, 170, 8, M(0xf0a20b, { roughness: .6 }), 0, 15, 0, true, mm);
  const mmScreen = canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#9fb59a'; g.fillRect(0, 0, w, h); g.fillStyle = '#1a2018'; g.font = 'bold 40px monospace'; g.fillText('3.30', 10, 48); });
  mesh(new THREE.PlaneGeometry(64, 34), M(0xffffff, { map: mmScreen, roughness: .4 }), 0, 31, -45, mm).rotation.x = -Math.PI / 2;
  cyl(22, 22, 12, M(0x222222), 0, 36, 25, false, mm);
  cable([[1000, TOP + 20, 90], [930, TOP + 6, 200], [870, TOP + 6, 120]], 4);
  const hp = on(930, 400, 0.8);
  mesh(new THREE.TorusGeometry(95, 12, 10, 24, Math.PI), M(0x18191d, { roughness: .4 }), 0, 30, 0, hp, true).rotation.x = -Math.PI / 2;
  for (const sx of [-1, 1]) cyl(48, 48, 40, M(0x232429, { roughness: .5 }), sx * 95, 25, 0, true, hp).rotation.z = Math.PI / 2;
  const spool = on(470, 470); cyl(55, 55, 10, M(0x222222), 0, 5, 0, true, spool); cyl(38, 38, 40, M(0xe5484d, { roughness: .5 }), 0, 30, 0, true, spool); cyl(55, 55, 10, M(0x222222), 0, 55, 0, true, spool);
  [['#ffe066', 'tighten\nspring?'], ['#7ee0c3', '220 Ω\nall gates'], ['#ff9ec4', 'FEEL first\nbeat 1:04']].forEach(([c, txt], i) => {
    const t = canvasTex(256, 256, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, 0, w, 40); g.fillStyle = '#1a1a1a'; g.font = `600 40px ${SG}`; txt.split('\n').forEach((l, k) => g.fillText(l, 20, 110 + k * 54)); });
    const n = mesh(new THREE.PlaneGeometry(76, 76), M(0xffffff, { map: t, roughness: .9 }), [-130, 600, 1000][i], TOP + 2 + i * .3, [-500, -470, 230][i]);
    n.rotation.set(-Math.PI / 2, 0, [-0.2, 0.25, 0.1][i]);
  });
  mesh(new THREE.BoxGeometry(300, 3, 34), M(0xd9d6cf, { roughness: .5 }), -420, TOP + 2, -470).rotation.y = 0.15;
  const bb = on(600, -100, 0.3); box(165, 10, 55, M(0xf2f1ec, { roughness: .7 }), 0, 5, 0, true, bb);
  for (let i = 0; i < 8; i++) cyl(2.5, 2.5, 60, M(COLS[i % 4]), -60 + i * 17, 22, 0, false, bb, 6).rotation.x = Math.PI / 2 - .5;
  // scrap paper and a pencil you can pick up and scribble with
  const scrapTex = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#f7f4ea'; g.fillRect(0, 0, w, h); noise(g, w, h, 3000, .03, 0);
    g.strokeStyle = 'rgba(70,120,200,.28)'; g.lineWidth = 2; for (let y = 120; y < h; y += 56) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = 'rgba(229,72,77,.4)'; g.beginPath(); g.moveTo(110, 0); g.lineTo(110, h); g.stroke();
    g.fillStyle = '#5b5a55'; g.font = `500 italic 40px ${SG}`; g.fillText('scrap · pick up the pencil', 140, 90);
  });
  const scrap = on(-10, 400, 0.08);
  const scrapSheet = mesh(new THREE.PlaneGeometry(210, 210), M(0xffffff, { map: scrapTex, roughness: .95 }), 0, 1.5, 0, scrap); scrapSheet.rotation.x = -Math.PI / 2;
  const pencil = node(150, 6, 20, scrap); pencil.rotation.y = 0.6;
  const pBody = cyl(5, 5, 170, M(0xf0c040, { roughness: .5 }), 0, 0, 0, true, pencil, 6); pBody.rotation.z = Math.PI / 2;
  const pTip = mesh(new THREE.ConeGeometry(5, 22, 6), M(0xd9b48a), -96, 0, 0, pencil); pTip.rotation.z = Math.PI / 2;
  const pLead = mesh(new THREE.ConeGeometry(1.6, 7, 6), M(0x222222), -108, 0, 0, pencil); pLead.rotation.z = Math.PI / 2;
  cyl(5.4, 5.4, 18, M(0xe58fa0, { roughness: .8 }), 94, 0, 0, false, pencil, 8).rotation.z = Math.PI / 2;
  const scribble = { sheet: scrapSheet, tex: scrapTex, canvas: scrapTex.userData.canvas, ctx: scrapTex.userData.ctx, pencil, holder: scrap, rest: { p: pencil.position.clone(), r: pencil.rotation.clone() } };

  /* ---------- balls for scenes that do not run the real model (the corridor) ---------- */
  const balls = [];
  if (opt.product) {
    [-120, -40, 40, 120].forEach((x, i) => balls.push(mesh(new THREE.SphereGeometry(20, 20, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: new THREE.Color(COLS[i]), emissiveIntensity: 0, roughness: .45 }), x, 106.7 - 8.6, -67, group, true)));
  }

  /* ---------- documents, one per section ---------- */
  const DOCS = [
    { id: 'intro', title: 'Introduction', no: '01', c: COLS[0], x: -560, z: -255, r: 0.2 },
    { id: 'howto', title: 'How to play', no: '02', c: COLS[1], x: -690, z: 225, r: -0.14 },
    { id: 'system', title: 'How it works', no: '03', c: COLS[3], x: 470, z: -270, r: -0.2 },
    { id: 'wiring', title: 'Wiring', no: '04', c: COLS[2], x: 700, z: 200, r: 0.16 },
    { id: 'build', title: 'Build', no: '05', c: '#9aa3b2', x: 280, z: 335, r: -0.08 },
    { id: 'team', title: 'Team', no: '06', c: '#d6d5cf', x: -300, z: 350, r: 0.12 },
  ];
  const head = (g, d, w, ink = '#121316', sub = '#6b6a64') => { g.fillStyle = d.c; g.fillRect(0, 0, w, 22); g.fillStyle = sub; g.font = `600 26px ${SG}`; g.fillText('PULSYNC · ' + d.no, 36, 72); g.fillStyle = ink; g.font = `700 ${d.title.length > 10 ? 64 : 80}px ${SG}`; g.fillText(d.title, 36, 160); };
  const paper = (g, w, h, col = '#ecebe4') => { g.fillStyle = col; g.fillRect(0, 0, w, h); noise(g, w, h, 1500, .025, 0); g.strokeStyle = 'rgba(0,0,0,.1)'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4); };
  const lines = (g, x, y, w, n, gap = 30, col = '#cfcec6') => { g.fillStyle = col; for (let i = 0; i < n; i++) g.fillRect(x, y + i * gap, w * (i % 4 === 3 ? .55 : .92), 10); };
  const arrowKey = (g, x, y, s, rot, col, label) => { g.save(); g.translate(x, y); g.fillStyle = '#fafaf7'; g.strokeStyle = '#121316'; g.lineWidth = 4; g.beginPath(); g.roundRect ? g.roundRect(-s / 2, -s / 2, s, s, 12) : g.rect(-s / 2, -s / 2, s, s); g.fill(); g.stroke(); g.rotate(rot); g.fillStyle = col; g.beginPath(); g.moveTo(0, -s * .3); g.lineTo(s * .24, 0); g.lineTo(s * .09, 0); g.lineTo(s * .09, s * .28); g.lineTo(-s * .09, s * .28); g.lineTo(-s * .09, 0); g.lineTo(-s * .24, 0); g.fill(); g.restore(); g.fillStyle = col; g.font = `700 24px ${SG}`; g.textAlign = 'center'; g.fillText(label, x, y + s / 2 + 30); g.textAlign = 'left'; };
  const coffeeRing = (g, x, y, r) => { g.strokeStyle = 'rgba(120,70,30,.22)'; g.lineWidth = 7; g.beginPath(); g.arc(x, y, r, 0.3, 5.6); g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(x + 3, y + 2, r - 8, 1, 6); g.stroke(); };
  const DRAW = {
    intro: (g, d, w, h) => { paper(g, w, h); head(g, d, w); g.fillStyle = '#3a3a36'; g.font = `500 italic 34px ${SG}`; g.fillText('A multisensory experience', 36, 214); COLS.forEach((c, i) => { g.fillStyle = c; g.fillRect(36 + i * 102, 250, 90, 150 - i * 22); }); lines(g, 36, 440, w - 72, 5); g.fillStyle = '#6b6a64'; g.font = `500 22px ${SG}`; g.fillText('F. Soo-Hoo · C. Afoka', 36, h - 40); },
    howto: (g, d, w, h) => { paper(g, w, h, '#f6f1e2'); head(g, d, w); arrowKey(g, w / 2, 290, 96, 0, COLS[1], 'Snare'); arrowKey(g, w / 2 - 110, 400, 96, -Math.PI / 2, COLS[0], 'Kick'); arrowKey(g, w / 2, 400, 96, Math.PI, COLS[2], 'Bass'); arrowKey(g, w / 2 + 110, 400, 96, Math.PI / 2, COLS[3], 'Hi-hat'); g.fillStyle = '#121316'; g.font = `600 26px ${SG}`; g.fillText('Space  play / pause', 60, 530); g.fillText('R  reset · F  palm', 60, 572); coffeeRing(g, w - 120, h - 120, 70); },
    system: (g, d, w, h) => {
      paper(g, w, h); head(g, d, w);
      const bx = (x, y, bw, bh, t, c) => { g.fillStyle = c; g.globalAlpha = .18; g.fillRect(x, y, bw, bh); g.globalAlpha = 1; g.strokeStyle = c; g.lineWidth = 4; g.strokeRect(x, y, bw, bh); g.fillStyle = '#121316'; g.font = `600 22px ${SG}`; g.fillText(t, x + 10, y + bh / 2 + 8); };
      const ar = (x1, y1, x2, y2) => { g.strokeStyle = '#121316'; g.fillStyle = '#121316'; g.lineWidth = 3; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); const a = Math.atan2(y2 - y1, x2 - x1); g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - 14 * Math.cos(a - .4), y2 - 14 * Math.sin(a - .4)); g.lineTo(x2 - 14 * Math.cos(a + .4), y2 - 14 * Math.sin(a + .4)); g.fill(); };
      ['Joystick', 'Palm pad', 'Switches'].forEach((t, i) => { bx(30, 220 + i * 100, 130, 64, t, '#6b6a64'); ar(160, 252 + i * 100, 200, 352); });
      bx(200, 300, 90, 110, 'Bela', '#121316');
      ['Launchers', 'Tappers', 'Bass', '3D view'].forEach((t, i) => { bx(330, 200 + i * 86, 126, 60, t, [COLS[0], COLS[1], COLS[2], COLS[3]][i]); ar(290, 355, 330, 230 + i * 86); });
      lines(g, 36, 580, w - 72, 2);
    },
    wiring: (g, d, w, h) => {
      g.fillStyle = '#1e3a78'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1;
      for (let x = 0; x < w; x += 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 24) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      head(g, d, w, '#ffffff', '#a9c0f0'); g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.strokeRect(190, 250, 110, 260); g.fillStyle = '#fff'; g.font = `600 22px ${SG}`; g.fillText('BELA', 210, 385);
      for (let i = 0; i < 6; i++) { const y = 270 + i * 40; g.beginPath(); g.moveTo(190, y); g.lineTo(130, y); g.stroke(); g.beginPath(); for (let k = 0; k < 6; k++) g.lineTo(130 - k * 10, y + (k % 2 ? -10 : 10)); g.stroke(); g.beginPath(); g.moveTo(70, y); g.lineTo(40, y); g.stroke(); }
      for (let i = 0; i < 5; i++) { const y = 270 + i * 50; g.beginPath(); g.moveTo(300, y); g.lineTo(380, y); g.stroke(); g.beginPath(); g.arc(405, y, 22, 0, 7); g.stroke(); g.font = '600 18px monospace'; g.fillText('D' + i, 316, y - 6); }
      g.fillStyle = '#ffd166'; g.font = `500 italic 24px ${SG}`; g.fillText('3.3 V only!', 250, 580);
    },
    build: (g, d, w, h) => { paper(g, w, h, '#e8e6dd'); head(g, d, w); lines(g, 36, 470, w - 72, 4); g.fillStyle = '#6b6a64'; g.font = `500 22px ${SG}`; g.fillText('11 photos · laser-cut ply, 3D prints', 36, h - 40); },
    team: (g, d, w, h) => { paper(g, w, h); head(g, d, w); lines(g, 36, 520, w - 72, 3); },
  };
  const DW = 240, DH = 320, mClip = M(0xb7bcc6, { metalness: .9, roughness: .25 });
  DOCS.forEach((d, i) => {
    const grp = new THREE.Group(); grp.position.set(d.x, TOP + 1.2 + i * 0.5, d.z); grp.rotation.y = d.r; group.add(grp);
    const tex = canvasTex(480, 640, (g, w, h) => DRAW[d.id](g, d, w, h));
    const sheet = mesh(new THREE.PlaneGeometry(DW, DH), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.05, side: THREE.DoubleSide }), 0, 0, 0, grp);
    sheet.rotation.x = -Math.PI / 2;
    const parts = [sheet];
    const flat = (w, h, m, x, y, z) => { const p = mesh(new THREE.PlaneGeometry(w, h), m, x, y, z, grp); p.rotation.x = -Math.PI / 2; parts.push(p); return p; };
    if (d.id === 'intro') { flat(DW + 40, DH + 20, M(0xc9a66b, { roughness: .9 }), 14, -0.6, 10); flat(90, 30, M(0xc9a66b, { roughness: .9 }), -60, -0.6, -DH / 2 - 10); }
    if (d.id === 'howto') parts.push(mesh(new THREE.BoxGeometry(DW, 3, DH), M(0xf6f1e2), 0, -1.6, 0, grp));
    if (d.id === 'system') { box(30, 2, 4, mClip, -DW / 2 + 26, 1, -DH / 2 + 20, false, grp).rotation.y = .7; for (let k = 1; k < 3; k++) flat(DW, DH, M(0xe4e3dc, { roughness: .95 }), k * 5, -k * .5, k * 6); }
    if (d.id === 'wiring') { const pencil2 = new THREE.Group(); pencil2.position.set(30, 6, 40); pencil2.rotation.y = 0.9; grp.add(pencil2); parts.push(cyl(6, 6, 200, M(0xf0c040, { roughness: .6 }), 0, 0, 0, true, pencil2, 6)); pencil2.children[0].rotation.z = Math.PI / 2; mesh(new THREE.ConeGeometry(6, 26, 6), M(0xd9b48a), 113, 0, 0, pencil2).rotation.z = -Math.PI / 2; }
    if (d.id === 'build') {
      const ph = new THREE.Group(); ph.position.set(4, 2, -18); ph.rotation.y = -0.12; grp.add(ph);
      const fr = mesh(new THREE.PlaneGeometry(190, 170), M(0xfafaf7, { roughness: .8 }), 0, 0, 0, ph); fr.rotation.x = -Math.PI / 2; parts.push(fr);
      const img = new Image(); const ptex = srgb(new THREE.Texture(img));
      img.onload = () => { const c = document.createElement('canvas'); c.width = 320; c.height = 240; const g = c.getContext('2d'); g.filter = 'grayscale(1) contrast(1.1) brightness(.9)'; g.drawImage(img, 0, 0, 320, 240); ptex.image = c; ptex.needsUpdate = true; };
      img.src = media + 'overview.jpg';
      const pm = mesh(new THREE.PlaneGeometry(170, 128), M(0xffffff, { map: ptex, roughness: .6 }), 0, 0.5, -12, ph); pm.rotation.x = -Math.PI / 2; parts.push(pm);
      const clip = mesh(new THREE.TorusGeometry(14, 2.5, 6, 20), mClip, -40, 2, -88, ph); clip.rotation.x = -Math.PI / 2; clip.scale.set(1, 2.4, 1);
    }
    if (d.id === 'team') {
      [['FRANCIS SOO-HOO', 'Launchers · haptics · pad', COLS[0]], ['CHINEMEREM AFOKA', 'App · integration', COLS[3]]].forEach(([n, role, c], k) => {
        const bt = canvasTex(256, 360, (g, w, h) => { g.fillStyle = '#fafaf7'; g.fillRect(0, 0, w, h); g.fillStyle = c; g.fillRect(0, 0, w, 70); g.fillStyle = '#fff'; g.font = `700 28px ${SG}`; g.fillText('PULSYNC', 20, 46); g.fillStyle = '#d6d5cf'; g.fillRect(64, 100, 128, 128); g.fillStyle = '#9a9a92'; g.beginPath(); g.arc(128, 150, 34, 0, 7); g.fill(); g.fillRect(78, 196, 100, 32); g.fillStyle = '#121316'; g.font = `700 20px ${SG}`; g.textAlign = 'center'; g.fillText(n, w / 2, 270); g.fillStyle = '#6b6a64'; g.font = `500 17px ${SG}`; g.fillText(role, w / 2, 302); });
        const badge = mesh(new THREE.BoxGeometry(84, 2, 118), M(0xffffff, { map: bt, roughness: .4 }), -52 + k * 104, 3 + k, 30 + k * 8, grp, true); badge.rotation.y = k ? 0.15 : -0.12; parts.push(badge);
        grp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, -60], [30, 0, -130], [90, 0, -150], [140, 0, -90]].map(p => new THREE.Vector3(p[0] - 52 + k * 104, 3, p[2] + 30))), 20, 3, 5), M(c, { roughness: .6 })));
      });
    }
    Object.assign(d, { grp, sheet, parts, y0: grp.position.y, home: { p: grp.position.clone(), q: grp.quaternion.clone() } });
  });

  return {
    group, screen, SCREEN, drawScreen, drawDaw, neon, neonMat, speakers, docs: DOCS, instruments, balls,
    lamp: { head: shade, aim: new THREE.Vector3(-250, TOP, 60), bulbMat, group: lampG, on: true },
    drum: { seat: drumSeat, look: drumLook, group: kit },
    board, scribble, laptop: { screen: lapScreen, group: lap }, monitor: { screen: monScreen, group: mon }, chair,
    window: WIN, FLOOR, TOP, WX, WZ, CEIL, FZ,
    redraw: () => redraws.forEach(f => f()),
  };
};
