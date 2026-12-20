/* PULSYNC studio: the room the corridor door opens into. Loaded only with ?room=1.
   It builds a night-time design studio around the existing model (units mm, model base at y = -8.6):
   concrete walls, a city window, shelves, a whiteboard, a neon sign and monitors that pulse with the
   beat, a desk full of kit, one document per section of the PULSYNC page, and a big screen on the
   back wall that shows the live sequencer. Click the screen and the real control panel (#dock)
   sits on it; click a document and the parent page opens that section. */
(() => {
  const P = window.__pv; if (!P) return;
  const { THREE, scene, camera, controls, cv, stage, VOICES, S, reduce } = P;
  const $ = s => document.querySelector(s);
  const inFrame = window.parent !== window;

  /* ---------- page chrome ---------- */
  document.body.classList.add('roomview');
  const css = document.createElement('style');
  css.textContent = `
body.roomview{grid-template-rows:minmax(0,1fr)}
body.roomview #stage{position:fixed;inset:0;height:auto!important}
body.roomview #dock{display:none}
body.roomview .brand,body.roomview .hint{display:none}
body.roomview #stage{background:#07080b}
#roomHint{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:center;font:500 13px Inter,sans-serif;color:#a9adb6;pointer-events:none;max-width:calc(100% - 24px);text-align:center;text-shadow:0 1px 8px #000}
#roomHint button{pointer-events:auto;height:32px;padding:0 12px;border-radius:8px;border:1px solid #3a3d46;background:rgba(14,15,19,.8);color:#eceef2}
#roomHint button:hover{background:#eceef2;color:#0b0c10}
#roomBack{display:none;position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:6;height:34px;padding:0 14px;border-radius:8px;border:1px solid #3a3d46;background:#0e0f13;color:#eceef2}
#roomTip{position:absolute;left:0;top:0;pointer-events:none;font:600 13px Inter,sans-serif;padding:5px 9px;border-radius:7px;background:#eceef2;color:#0b0c10;white-space:nowrap;opacity:0;transition:opacity .15s;transform:translate(-50%,-140%)}
body.roomview.onscreen #roomBack{display:block}
body.roomview.onscreen #dock{display:grid;position:fixed;z-index:5;overflow:auto;border:0;border-radius:6px;max-height:none;background:rgba(12,13,17,.985);box-shadow:0 0 0 1px #24262d,0 0 60px rgba(120,140,255,.12)}
body.roomview.onscreen #roomHint,body.roomview.onscreen .tools,body.roomview.onscreen #info,body.roomview.onscreen #roomTip{display:none}
@media(max-width:760px){#roomHint{bottom:92px}#roomHint span{display:none}body.roomview.onscreen #dock{left:6px!important;right:6px;width:auto!important;top:52px!important;height:calc(100% - 60px)!important}}`;
  document.head.appendChild(css);
  const hint = document.createElement('div'); hint.id = 'roomHint';
  hint.innerHTML = '<span>Drag to look around · click the big screen to play · click a document to read it</span><button type="button" id="roomScreen">Open the control screen</button>';
  stage.appendChild(hint);
  const tip = document.createElement('div'); tip.id = 'roomTip'; stage.appendChild(tip);
  const backBtn = document.createElement('button'); backBtn.id = 'roomBack'; backBtn.type = 'button'; backBtn.textContent = '← Back to the studio  (Esc)';
  document.body.appendChild(backBtn);

  /* ---------- helpers ---------- */
  const BG = new THREE.Color(0x07080b);
  scene.background = BG; scene.fog = new THREE.Fog(0x07080b, 4200, 10000);
  controls.maxDistance = 3000;
  const M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85, metalness: 0 }, o));
  const room = new THREE.Group(); room.name = 'studio-room'; scene.add(room);
  const mesh = (geo, m, x, y, z, parent = room, cast = false) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.receiveShadow = true; o.castShadow = cast; parent.add(o); return o; };
  const box = (w, h, d, m, x, y, z, cast = false, parent = room) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z, parent, cast);
  const cyl = (rt, rb, h, m, x, y, z, cast = false, parent = room, seg = 24) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y, z, parent, cast);
  const redraws = [];
  function canvasTex(w, h, draw, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    const run = () => { g.save(); draw(g, w, h); g.restore(); t.needsUpdate = true; };
    run(); redraws.push(run); return t;
  }
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const SG = "'Space Grotesk', Inter, sans-serif";
  const FLOOR = -770, TOP = -9.6, WX = 3300, WZ = -2900, CEIL = 3300;

  /* ---------- shell: polished concrete floor, board-formed concrete walls, ceiling with beams ---------- */
  const concrete = (base, w = 1024, h = 1024, lines = true) => (g) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = rnd(); g.fillStyle = `rgba(${v > .5 ? '255,255,255' : '0,0,0'},${rnd() * 0.05})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 3, 2 + rnd() * 3); }
    for (let i = 0; i < 30; i++) { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 80 + rnd() * 160); gr.addColorStop(0, `rgba(0,0,0,${rnd() * 0.08})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.setTransform(1, 0, 0, 1, rnd() * w, rnd() * h); g.fillStyle = gr; g.fillRect(-240, -240, 480, 480); }
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (lines) { g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.45)'; for (const [x, y] of [[w * .25, h * .25], [w * .75, h * .25], [w * .25, h * .75], [w * .75, h * .75]]) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); } }
  };
  const floorTex = canvasTex(1024, 1024, (g, w, h) => { concrete('#2a2b2f', w, h, false)(g); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); }, [6, 6]);
  mesh(new THREE.BoxGeometry(9000, 20, 9000), M(0xffffff, { map: floorTex, roughness: 0.45, metalness: 0.1 }), 0, FLOOR - 10, 0);
  const wallTex = canvasTex(1024, 1024, concrete('#4a4b50'), [6, 4]);
  const mWall = M(0x5a5c63, { map: wallTex, roughness: 0.95 });
  const wallSideTex = wallTex.clone(); wallSideTex.needsUpdate = true; wallSideTex.repeat.set(7, 4);
  const mWallSide = M(0x5a5c63, { map: wallSideTex, roughness: 0.95 });
  box(2 * WX, CEIL - FLOOR, 40, mWall, 0, (CEIL + FLOOR) / 2, WZ - 20);
  box(40, CEIL - FLOOR, 7000, mWallSide, -WX - 20, (CEIL + FLOOR) / 2, WZ + 3500);
  box(40, CEIL - FLOOR, 7000, mWallSide, WX + 20, (CEIL + FLOOR) / 2, WZ + 3500);
  box(2 * WX + 80, 40, 7000, M(0x0c0d10), 0, CEIL + 20, WZ + 3500);
  const mSteel = M(0x2a2c31, { roughness: 0.5, metalness: 0.7 });
  for (let i = 0; i < 5; i++) box(2 * WX, 180, 120, mSteel, 0, CEIL - 90, WZ + 500 + i * 1300);
  // skirting
  for (const sx of [-1, 1]) box(20, 90, 7000, M(0x111216), sx * (WX - 10), FLOOR + 45, WZ + 3500);
  box(2 * WX, 90, 20, M(0x111216), 0, FLOOR + 45, WZ + 10);

  /* ---------- track lights on the front beam, aimed at the table ---------- */
  const mBlack = M(0x101114, { roughness: 0.4, metalness: 0.5 });
  const mBulb = new THREE.MeshBasicMaterial({ color: 0xfff1d6 });
  box(3000, 30, 50, mBlack, 0, CEIL - 200, 900);
  for (const x of [-1100, -380, 380, 1100]) {
    const can = new THREE.Group(); can.position.set(x, CEIL - 260, 900); room.add(can);
    can.lookAt(x * 0.3, 0, 0);
    const b = mesh(new THREE.CylinderGeometry(55, 70, 180, 20).rotateX(Math.PI / 2), mBlack, 0, 0, 0, can);
    mesh(new THREE.CircleGeometry(52, 20), mBulb, 0, 0, 91, can);
  }

  /* ---------- the window: Hong Kong at night ---------- */
  const city = canvasTex(2048, 1024, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#05060d'); sky.addColorStop(0.55, '#141a3a'); sky.addColorStop(0.8, '#2b1f45'); sky.addColorStop(1, '#3b2440');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * 0.5})`; g.fillRect(rnd() * w, rnd() * h * 0.45, 2, 2); }
    // hills
    g.fillStyle = '#0a0c18'; g.beginPath(); g.moveTo(0, h * .62); for (let x = 0; x <= w; x += 64) g.lineTo(x, h * (.55 + .07 * Math.sin(x / 260) + .03 * Math.sin(x / 90))); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    // towers
    for (let layer = 0; layer < 2; layer++) {
      let x = -20;
      while (x < w) {
        const bw = 50 + rnd() * (layer ? 110 : 80), bh = (layer ? 260 : 380) + rnd() * (layer ? 380 : 420);
        const top = h - bh;
        g.fillStyle = layer ? '#0b0d17' : '#121524'; g.fillRect(x, top, bw, bh);
        const lit = layer ? 0.32 : 0.2;
        for (let yy = top + 10; yy < h - 6; yy += 14) for (let xx = x + 6; xx < x + bw - 6; xx += 11) {
          if (rnd() < lit) { const c = rnd(); g.fillStyle = c < .7 ? `rgba(255,214,150,${.5 + rnd() * .5})` : c < .85 ? 'rgba(170,210,255,.8)' : 'rgba(255,255,255,.9)'; g.fillRect(xx, yy, 6, 7); }
        }
        if (rnd() < 0.3) { g.fillStyle = '#ff3b3b'; g.fillRect(x + bw / 2 - 3, top - 8, 6, 6); }
        x += bw + (layer ? 4 : 30 + rnd() * 60);
      }
    }
    // harbour glow and neon signs
    const glow = g.createLinearGradient(0, h - 120, 0, h); glow.addColorStop(0, 'rgba(229,72,77,0)'); glow.addColorStop(1, 'rgba(229,72,77,.25)'); g.fillStyle = glow; g.fillRect(0, h - 120, w, 120);
    for (let i = 0; i < 14; i++) { g.fillStyle = ['#e5484d', '#f0a20b', '#8a5cf6', '#12a58a', '#ff5fa2'][i % 5]; g.globalAlpha = .85; g.fillRect(rnd() * w, h - 60 - rnd() * 260, 14, 30 + rnd() * 50); }
    g.globalAlpha = 1;
  });
  const WIN = { z0: -2500, z1: -300, y0: 150, y1: 2350 };
  const winPlane = mesh(new THREE.PlaneGeometry(WIN.z1 - WIN.z0, WIN.y1 - WIN.y0), new THREE.MeshBasicMaterial({ map: city }), -WX + 6, (WIN.y0 + WIN.y1) / 2, (WIN.z0 + WIN.z1) / 2);
  winPlane.rotation.y = Math.PI / 2; winPlane.receiveShadow = false;
  const mFrame = M(0x1b1c20, { roughness: 0.4, metalness: 0.6 });
  for (const z of [WIN.z0, WIN.z0 + (WIN.z1 - WIN.z0) / 3, WIN.z0 + 2 * (WIN.z1 - WIN.z0) / 3, WIN.z1]) box(60, WIN.y1 - WIN.y0 + 60, 50, mFrame, -WX + 30, (WIN.y0 + WIN.y1) / 2, z);
  for (const y of [WIN.y0, WIN.y1, (WIN.y0 + WIN.y1) / 2 + 300]) box(60, 50, WIN.z1 - WIN.z0, mFrame, -WX + 30, y, (WIN.z0 + WIN.z1) / 2);
  box(160, 30, WIN.z1 - WIN.z0 + 200, M(0x2b2c31), -WX + 80, WIN.y0 - 30, (WIN.z0 + WIN.z1) / 2);
  const moon = new THREE.PointLight(0x6d7fc9, 0.35, 5200, 1.2); moon.position.set(-WX + 500, 1400, -1400); room.add(moon);

  /* ---------- right wall: shelves, pegboard, whiteboard ---------- */
  const RX = WX - 20;
  // whiteboard with sketches of the launcher and the sequencer
  const sketch = canvasTex(1400, 800, (g, w, h) => {
    g.fillStyle = '#f2f2ee'; g.fillRect(0, 0, w, h);
    g.lineCap = 'round'; g.lineJoin = 'round';
    const pen = (c, lw = 5) => { g.strokeStyle = c; g.fillStyle = c; g.lineWidth = lw; };
    const wob = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x + (rnd() - .5) * 3, y + (rnd() - .5) * 3) : g.moveTo(x, y)); g.stroke(); };
    pen('#1b3a8a'); g.font = `700 54px ${SG}`; g.fillText('PULSYNC v3', 60, 90);
    pen('#1b3a8a', 3); wob([[60, 108], [440, 112]]);
    // launcher sketch: tube, ball, rack, pinion, spring
    pen('#222', 5); wob([[160, 160], [160, 520]]); wob([[230, 160], [230, 520]]);
    g.beginPath(); g.arc(195, 300, 30, 0, 7); g.stroke();
    wob([[175, 520], [175, 700]]); wob([[215, 520], [215, 700]]);
    for (let y = 530; y < 690; y += 20) wob([[215, y], [235, y + 10]]);
    g.beginPath(); g.arc(285, 610, 48, 0, 7); g.stroke();
    for (let a = 0; a < 6.28; a += .52) wob([[285 + Math.cos(a) * 48, 610 + Math.sin(a) * 48], [285 + Math.cos(a) * 62, 610 + Math.sin(a) * 62]]);
    pen('#e5484d', 4); wob([[340, 600], [470, 540]]); g.font = `500 34px ${SG}`; g.fillText('pinion cocks rack', 360, 520);
    wob([[110, 300], [40, 240]]); g.fillText('ball', 20, 225);
    pen('#12a58a', 4); g.fillText('spring!', 60, 760); wob([[150, 740], [170, 690]]);
    // sequencer grid sketch
    pen('#222', 3);
    for (let v = 0; v < 4; v++) for (let s = 0; s < 16; s++) { const x = 600 + s * 44, y = 200 + v * 54; g.strokeRect(x, y, 36, 42); if (S.pattern[v]?.[s]) { g.fillStyle = VOICES[v].col; g.fillRect(x + 4, y + 4, 28, 34); } }
    pen('#1b3a8a'); g.font = `600 36px ${SG}`; g.fillText('16 steps · 90 BPM · 4 voices', 600, 180);
    pen('#8a5cf6'); g.font = `500 32px ${SG}`; g.fillText('bass = 180 Hz into the palm', 600, 470);
    pen('#f0a20b'); g.fillText('tap ≤ 50 ms or it sticks', 600, 520);
    pen('#e5484d', 4); g.beginPath(); g.ellipse(980, 650, 300, 70, 0, 0, 7); g.stroke();
    pen('#e5484d'); g.font = `700 40px ${SG}`; g.fillText('DEMO DAY: does it FEEL like music?', 720, 665);
  });
  const wb = new THREE.Group(); wb.position.set(RX - 30, 1150, -1250); wb.rotation.y = -Math.PI / 2; room.add(wb);
  box(2300, 1340, 30, M(0xbfc2c8, { metalness: .6, roughness: .3 }), 0, 0, -10, false, wb);
  mesh(new THREE.PlaneGeometry(2240, 1280), M(0xffffff, { map: sketch, roughness: 0.35 }), 0, 0, 7, wb);
  box(2200, 30, 80, M(0xbfc2c8, { metalness: .6, roughness: .3 }), 0, -680, 30, false, wb);
  for (const [x, c] of [[-500, 0x1b3a8a], [-420, 0xe5484d], [-340, 0x12a58a]]) { const mk = cyl(12, 12, 120, M(c), x, -650, 45, false, wb, 10); mk.rotation.z = Math.PI / 2; }
  // shelving with kit
  const sh = new THREE.Group(); sh.position.set(RX - 210, 0, 600); sh.rotation.y = -Math.PI / 2; room.add(sh);
  const mPly = M(0xb48a5c, { roughness: 0.7 });
  for (const x of [-900, 0, 900]) box(30, 2400, 380, mSteel, x, FLOOR + 1200, 0, false, sh);
  const shelfY = [FLOOR + 300, FLOOR + 900, FLOOR + 1500, FLOOR + 2100];
  for (const y of shelfY) box(1860, 24, 400, mPly, 0, y, 0, false, sh);
  const kitCols = [0xe5484d, 0xf0a20b, 0x8a5cf6, 0x12a58a, 0xd9d6cf, 0x2a2c31, 0x7a6a58];
  shelfY.forEach((y, si) => {
    let x = -860;
    while (x < 820) {
      const kind = rnd();
      if (kind < 0.35) { const bw = 180 + rnd() * 160, bh = 120 + rnd() * 200; box(bw, bh, 300, M(kitCols[(rnd() * kitCols.length) | 0], { roughness: .9 }), x + bw / 2, y + 12 + bh / 2, 0, false, sh); x += bw + 30; }
      else if (kind < 0.6) { const sp = new THREE.Group(); sp.position.set(x + 110, y + 12 + 110, 0); sh.add(sp); cyl(110, 110, 70, M(0x1a1a1d), 0, 0, 0, false, sp).rotation.x = Math.PI / 2; const fil = cyl(95, 95, 72, M(kitCols[(rnd() * 4) | 0], { roughness: .5 }), 0, 0, 0, false, sp); fil.rotation.x = Math.PI / 2; x += 240; }
      else if (kind < 0.8) { for (let k = 0; k < 4; k++) { box(36, 260 + rnd() * 60, 220, M([0x2e3550, 0x5a2a2a, 0x2a4a3a, 0xc9c2b0][k], { roughness: .9 }), x + 20 + k * 40, y + 12 + 140, 0, false, sh).rotation.z = k === 3 ? -0.25 : 0; } x += 200; }
      else { const jar = cyl(70, 70, 200, new THREE.MeshStandardMaterial({ color: 0xcfe3ea, transparent: true, opacity: .35, roughness: .1 }), x + 75, y + 112, 0, false, sh); for (let k = 0; k < 5; k++) mesh(new THREE.SphereGeometry(20, 12, 10), M(VOICES[k % 4].col), x + 55 + (k % 2) * 40, y + 40 + k * 26, (k % 3 - 1) * 20, sh); x += 180; }
    }
  });
  // pegboard of tools
  const peg = canvasTex(1024, 768, (g, w, h) => {
    g.fillStyle = '#b98f5f'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(40,24,10,.55)';
    for (let y = 24; y < h; y += 40) for (let x = 24; x < w; x += 40) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
  });
  const pb = new THREE.Group(); pb.position.set(RX - 15, 1200, 1900); pb.rotation.y = -Math.PI / 2; room.add(pb);
  mesh(new THREE.PlaneGeometry(1300, 975), M(0xffffff, { map: peg }), 0, 0, 0, pb);
  const tools = [[-450, 120, 300, 0x222], [-330, 60, 360, 0xe5484d], [-200, 160, 240, 0x8d9098], [-60, 80, 320, 0xf0a20b], [80, 100, 280, 0x8d9098], [220, 40, 380, 0x12a58a], [360, 140, 220, 0x222], [470, 90, 300, 0x8a5cf6]];
  for (const [x, y, len, c] of tools) { box(26, len, 20, M(c, { roughness: .5, metalness: .3 }), x, y, 18, false, pb); box(60, 60, 24, M(0x222, { roughness: .5 }), x, y + len / 2 - 10, 20, false, pb); }
  for (let i = 0; i < 3; i++) { const coil = mesh(new THREE.TorusGeometry(90, 14, 8, 30), M([0xe5484d, 0x111, 0x12a58a][i], { roughness: .6 }), -380 + i * 230, -330, 30, pb); }

  /* ---------- back wall: neon sign, studio monitors, the big screen ---------- */
  const neonTex = canvasTex(1600, 320, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.font = `700 230px ${SG}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const gr = g.createLinearGradient(200, 0, w - 200, 0); ['#e5484d', '#f0a20b', '#8a5cf6', '#12a58a'].forEach((c, i) => gr.addColorStop(i / 3, c));
    g.shadowColor = '#fff'; g.shadowBlur = 30; g.strokeStyle = gr; g.lineWidth = 14; g.strokeText('PULSYNC', w / 2, h / 2 + 10);
    g.shadowBlur = 0; g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,.85)'; g.strokeText('PULSYNC', w / 2, h / 2 + 10);
  });
  const neonMat = new THREE.MeshBasicMaterial({ map: neonTex, transparent: true, depthWrite: false });
  const neon = mesh(new THREE.PlaneGeometry(1800, 360), neonMat, 0, 2420, WZ + 30); neon.receiveShadow = false;
  const neonLight = new THREE.PointLight(0xffffff, 0.4, 2600, 1.4); neonLight.position.set(0, 2400, WZ + 350); room.add(neonLight);
  // monitors on stands either side of the screen, woofers bounce on the bass
  const woofers = [];
  for (const sx of [-1, 1]) {
    const mon = new THREE.Group(); mon.position.set(sx * 1850, 0, WZ + 450); mon.rotation.y = -sx * 0.35; room.add(mon);
    cyl(25, 25, 1150, mSteel, 0, FLOOR + 575, 0, false, mon); cyl(160, 160, 20, mSteel, 0, FLOOR + 10, 0, false, mon);
    box(300, 470, 330, M(0x121316, { roughness: 0.6 }), 0, FLOOR + 1150 + 235, 0, true, mon);
    const w1 = mesh(new THREE.CylinderGeometry(105, 105, 20, 32).rotateX(Math.PI / 2), M(0x2a2b30, { roughness: .9 }), 0, FLOOR + 1150 + 175, 170, mon);
    mesh(new THREE.CylinderGeometry(35, 35, 22, 20).rotateX(Math.PI / 2), M(0x8d9098, { metalness: .8, roughness: .3 }), 0, FLOOR + 1150 + 175, 176, mon);
    mesh(new THREE.CylinderGeometry(35, 35, 20, 20).rotateX(Math.PI / 2), M(0x2a2b30), 0, FLOOR + 1150 + 380, 170, mon);
    woofers.push(w1);
  }
  const SW = 2600, SH = 1300, SY = 1250, SZ = WZ + 20;
  box(SW + 80, SH + 80, 50, M(0x050506, { roughness: 0.4 }), 0, SY, SZ - 30);
  const sc = document.createElement('canvas'); sc.width = 1280; sc.height = 640;
  const stex = new THREE.CanvasTexture(sc);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: stex }));
  screen.position.set(0, SY, SZ + 1); screen.userData.screen = true; room.add(screen);
  const glow = new THREE.PointLight(0x6d7cff, 0.5, 3800, 1.4); glow.position.set(0, SY, SZ + 600); room.add(glow);
  let lastDraw = '', drawAt = 0;
  function drawScreen(now, st) {
    const key = [st.step, st.playing, S.mode, S.bpm, S.pattern.map(r => r.map(Number).join('')).join('|')].join(';');
    if (key === lastDraw && now - drawAt < 1) return; lastDraw = key; drawAt = now;
    const g = sc.getContext('2d'), w = 1280, h = 640;
    g.fillStyle = '#0b0c10'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#eceef2'; g.font = `700 44px ${SG}`; g.textAlign = 'left';
    g.fillText('PULSYNC', 60, 88);
    g.font = "600 26px Inter, sans-serif"; g.fillStyle = '#8b8f99';
    g.fillText((S.mode === 'feel' ? 'FEEL' : 'CREATE') + ' · ' + S.bpm + ' BPM · ' + (st.playing ? 'playing' : 'paused'), 290, 86);
    const gx = 60, gy = 130, cw = (w - 120) / 16, ch = 92;
    for (let v = 0; v < 4; v++) for (let s = 0; s < 16; s++) {
      const on = S.pattern[v][s], now_ = s === st.step;
      g.globalAlpha = on ? (now_ ? 1 : 0.8) : 1;
      g.fillStyle = on ? VOICES[v].col : now_ ? '#2b2e38' : (s % 4 === 0 ? '#1c1e25' : '#16181e');
      g.fillRect(gx + s * cw + 4 + (s >= 8 ? 3 : 0), gy + v * (ch + 10), cw - 8, ch);
    }
    g.globalAlpha = 1;
    g.fillStyle = '#8b8f99'; g.font = "500 24px Inter, sans-serif";
    g.fillText('Click the screen to take the controls  ·  ← kick  ↑ snare  ↓ bass  → hi-hat', 60, h - 40);
    stex.needsUpdate = true;
  }

  /* ---------- floor: rug, cables, plant, stool ---------- */
  const rug = canvasTex(1024, 640, (g, w, h) => {
    g.fillStyle = '#16171c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * .04})`; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
    const cols = ['#e5484d', '#f0a20b', '#8a5cf6', '#12a58a'];
    for (let v = 0; v < 4; v++) for (let s = 0; s < 16; s++) { if (!S.pattern[v]?.[s]) continue; g.fillStyle = cols[v]; g.globalAlpha = .55; g.fillRect(70 + s * 55, 470 + v * 30, 44, 20); }
    g.globalAlpha = 1; g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 6; g.strokeRect(24, 24, w - 48, h - 48);
  });
  const rugM = mesh(new THREE.PlaneGeometry(3400, 2200), M(0xffffff, { map: rug, roughness: 1 }), 0, FLOOR + 2, 150); rugM.rotation.x = -Math.PI / 2;
  const mCable = M(0x0e0e10, { roughness: 0.6 });
  const cable = (pts, r = 9) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 40, r, 8), mCable, 0, 0, 0);
  cable([[300, TOP - 20, -500], [380, -300, -560], [500, FLOOR + 10, -800], [900, FLOOR + 10, -1800], [1500, FLOOR + 10, WZ + 300], [1800, FLOOR + 300, WZ + 450]]);
  cable([[-200, TOP - 20, -520], [-300, -400, -600], [-600, FLOOR + 10, -1200], [-1700, FLOOR + 10, -2300], [-1850, FLOOR + 300, WZ + 450]]);
  cable([[900, TOP - 20, -450], [980, -350, -520], [1200, FLOOR + 10, -900], [2000, FLOOR + 12, -600], [WX - 40, FLOOR + 200, -500]], 7);
  // plant
  const plant = new THREE.Group(); plant.position.set(-2700, FLOOR, -2350); room.add(plant);
  cyl(260, 200, 560, M(0xd9d6cf, { roughness: .9 }), 0, 280, 0, true, plant);
  const mLeaf = M(0x2f6a3a, { roughness: .7, side: THREE.DoubleSide });
  for (let i = 0; i < 14; i++) {
    const stem = new THREE.Group(); stem.position.y = 540; stem.rotation.set((rnd() - .5) * 1.2, rnd() * 6.28, (rnd() - .5) * 1.2); plant.add(stem);
    cyl(8, 10, 700 + rnd() * 500, M(0x3d5a2e), 0, 400, 0, false, stem, 6);
    const leaf = mesh(new THREE.SphereGeometry(160, 12, 8), mLeaf, 0, 800 + rnd() * 400, 0, stem, true); leaf.scale.set(1, .18, .55); leaf.rotation.z = rnd();
  }
  // stool
  const stool = new THREE.Group(); stool.position.set(1450, FLOOR, 650); room.add(stool);
  cyl(210, 210, 50, M(0xe5484d, { roughness: .6 }), 0, 700, 0, true, stool);
  for (let i = 0; i < 3; i++) { const a = i * 2.09; const lg = cyl(14, 14, 720, mSteel, Math.cos(a) * 130, 350, Math.sin(a) * 130, true, stool, 8); lg.rotation.set(Math.sin(a) * .18, 0, -Math.cos(a) * .18); }
  const ring = mesh(new THREE.TorusGeometry(150, 10, 8, 30), mSteel, 0, 280, 0, stool); ring.rotation.x = Math.PI / 2;

  /* ---------- the table ---------- */
  const woodTex = canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#5a3d29'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { const y = rnd() * h; g.strokeStyle = `rgba(${rnd() > .5 ? '30,16,8' : '120,84,52'},${.15 + rnd() * .25})`; g.lineWidth = 1 + rnd() * 3; g.beginPath(); g.moveTo(0, y); for (let x = 0; x < w; x += 40) g.lineTo(x, y + Math.sin(x / 90 + i) * 6); g.stroke(); }
  });
  const mWood = M(0xffffff, { map: woodTex, roughness: 0.55 }), mLeg = M(0x222327, { roughness: 0.4, metalness: 0.6 });
  box(2100, 40, 1050, mWood, 0, TOP - 20, 0, true);
  for (const [x, z] of [[-1000, -470], [1000, -470], [-1000, 470], [1000, 470]]) box(40, -FLOOR + TOP - 40, 40, mLeg, x, (FLOOR + TOP - 40) / 2, z, true);
  box(2000, 30, 30, mLeg, 0, FLOOR + 150, -470); box(2000, 30, 30, mLeg, 0, FLOOR + 150, 470);

  /* ---------- table decorations ---------- */
  const on = (x, z, ry = 0) => { const g = new THREE.Group(); g.position.set(x, TOP, z); g.rotation.y = ry; room.add(g); return g; };
  // laptop with the CAD open
  const cad = canvasTex(620, 400, (g, w, h) => {
    g.fillStyle = '#1d2330'; g.fillRect(0, 0, w, h); g.fillStyle = '#2c3446'; g.fillRect(0, 0, w, 26); g.fillRect(0, 26, 90, h);
    g.strokeStyle = '#7fb2ff'; g.lineWidth = 2;
    g.strokeRect(160, 170, 380, 110); for (let i = 0; i < 4; i++) { g.strokeRect(200 + i * 85, 60, 36, 110); g.beginPath(); g.arc(218 + i * 85, 150, 12, 0, 7); g.stroke(); }
    g.fillStyle = '#9aa3b2'; g.font = '500 14px Inter'; g.fillText('PULSYNC_assembly_v7 · Fusion', 110, 18);
  });
  const lap = on(820, -300, -0.5);
  const mAlu = M(0x8d9098, { roughness: 0.35, metalness: 0.8 });
  box(330, 14, 230, mAlu, 0, 7, 0, true, lap);
  const lid = new THREE.Group(); lid.position.set(0, 14, -115); lid.rotation.x = -0.28; lap.add(lid);
  box(330, 220, 8, mAlu, 0, 110, 0, true, lid);
  mesh(new THREE.PlaneGeometry(310, 200), new THREE.MeshBasicMaterial({ map: cad }), 0, 112, 4.5, lid);
  // desk lamp with a real light
  const lamp = on(-930, -440, 0);
  const mLampC = M(0x12a58a, { roughness: 0.45, metalness: 0.2 });
  cyl(70, 80, 22, mLampC, 0, 11, 0, true, lamp);
  const arm1 = new THREE.Group(); arm1.position.y = 24; arm1.rotation.z = -0.35; lamp.add(arm1);
  cyl(9, 9, 300, mSteel, 0, 150, 0, true, arm1, 10);
  const arm2 = new THREE.Group(); arm2.position.y = 300; arm2.rotation.z = -1.5; arm1.add(arm2);
  cyl(9, 9, 260, mSteel, 0, 130, 0, true, arm2, 10);
  const shade = new THREE.Group(); shade.position.y = 260; shade.rotation.z = 1.75; arm2.add(shade);
  mesh(new THREE.ConeGeometry(78, 120, 24, 1, true), M(0x12a58a, { side: THREE.DoubleSide, roughness: .45 }), 0, -60, 0, shade, true);
  mesh(new THREE.SphereGeometry(26, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe7c2 }), 0, -40, 0, shade);
  const lampLight = new THREE.SpotLight(0xffd9a8, 1.1, 2600, 0.75, 0.6, 1.3);
  lampLight.castShadow = true; lampLight.shadow.mapSize.set(1024, 1024); lampLight.shadow.bias = -0.0008; lampLight.shadow.camera.near = 50; lampLight.shadow.camera.far = 2600;
  room.updateMatrixWorld(true);
  const lp = new THREE.Vector3(); shade.getWorldPosition(lp); lampLight.position.copy(lp); lampLight.target.position.set(-250, TOP, 60); room.add(lampLight, lampLight.target);
  // mug with a coffee
  const mug = on(-880, -150);
  cyl(42, 38, 95, M(0xe5484d, { roughness: 0.5 }), 0, 47, 0, true, mug);
  cyl(36, 36, 4, M(0x2a170c, { roughness: .2 }), 0, 88, 0, false, mug);
  const handle = mesh(new THREE.TorusGeometry(24, 7, 8, 16, Math.PI), M(0xe5484d, { roughness: 0.5 }), 44, 50, 0, mug); handle.rotation.z = -Math.PI / 2;
  // pen pot
  const pot = on(-960, 130);
  cyl(45, 45, 110, M(0x2a2c31, { roughness: .5, metalness: .4 }), 0, 55, 0, true, pot);
  [0xe5484d, 0x1b3a8a, 0x12a58a, 0x111111, 0xf0a20b].forEach((c, i) => { const p = cyl(6, 6, 170, M(c), Math.cos(i * 1.3) * 18, 130, Math.sin(i * 1.3) * 18, true, pot, 8); p.rotation.set(Math.sin(i * 1.3) * .2, 0, Math.cos(i * 1.3) * .2); });
  // tray of spare balls, one per voice colour
  const tray = on(-30, -400, 0.1);
  box(260, 24, 110, M(0x1a1b1f, { roughness: .7 }), 0, 12, 0, true, tray);
  VOICES.forEach((v, i) => mesh(new THREE.SphereGeometry(20, 20, 14), M(0xffffff, { roughness: .3, emissive: new THREE.Color(v.col), emissiveIntensity: .25 }), -90 + i * 60, 40, 0, tray, true));
  // soldering iron in its stand
  const iron = on(220, -440, -0.4);
  box(150, 40, 110, M(0x30323a, { roughness: .5, metalness: .4 }), 0, 20, 0, true, iron);
  const spring = mesh(new THREE.TorusGeometry(26, 5, 6, 20), mSteel, 30, 70, 0, iron); spring.rotation.y = Math.PI / 2;
  const handleI = cyl(14, 10, 200, M(0x1b3a8a, { roughness: .5 }), 70, 120, 0, true, iron, 12); handleI.rotation.z = -0.9;
  cyl(4, 2, 90, mSteel, -10, 70, 0, false, iron, 8).rotation.z = -0.9;
  const sponge = box(60, 14, 60, M(0xf0c040, { roughness: 1 }), -40, 47, 0, false, iron);
  // multimeter
  const mm = on(980, 10, -0.2);
  box(90, 30, 170, M(0xf0a20b, { roughness: .6 }), 0, 15, 0, true, mm);
  const mmScreen = canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#9fb59a'; g.fillRect(0, 0, w, h); g.fillStyle = '#1a2018'; g.font = 'bold 40px monospace'; g.fillText('3.30', 10, 48); });
  const mms = mesh(new THREE.PlaneGeometry(64, 34), M(0xffffff, { map: mmScreen, roughness: .4 }), 0, 31, -45, mm); mms.rotation.x = -Math.PI / 2;
  const knob = cyl(22, 22, 12, M(0x222), 0, 36, 25, false, mm);
  cable([[1000, TOP + 20, 90], [930, TOP + 6, 200], [870, TOP + 6, 120]], 4);
  // headphones
  const hp = on(930, 400, 0.8);
  const band = mesh(new THREE.TorusGeometry(95, 12, 10, 24, Math.PI), M(0x18191d, { roughness: .4 }), 0, 30, 0, hp, true); band.rotation.x = -Math.PI / 2;
  for (const sx of [-1, 1]) { const cup = cyl(48, 48, 40, M(0x232429, { roughness: .5 }), sx * 95, 25, 0, true, hp); cup.rotation.z = Math.PI / 2; }
  // wire spool, sticky notes, a breadboard offcut, a ruler
  const spool = on(470, 470);
  cyl(55, 55, 10, M(0x222), 0, 5, 0, true, spool); cyl(38, 38, 40, M(0xe5484d, { roughness: .5 }), 0, 30, 0, true, spool); cyl(55, 55, 10, M(0x222), 0, 55, 0, true, spool);
  const notes = [['#ffe066', 'tighten\nspring?'], ['#7ee0c3', '220 Ω\nall gates'], ['#ff9ec4', 'FEEL first\nbeat 1:04']];
  notes.forEach(([c, txt], i) => {
    const t = canvasTex(256, 256, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, 0, w, 40); g.fillStyle = '#1a1a1a'; g.font = `600 40px ${SG}`; txt.split('\n').forEach((l, k) => g.fillText(l, 20, 110 + k * 54)); });
    const n = mesh(new THREE.PlaneGeometry(76, 76), M(0xffffff, { map: t, roughness: .9 }), [-130, 600, 1000][i], TOP + 2 + i * .3, [-500, -470, 230][i]);
    n.rotation.set(-Math.PI / 2, 0, (rnd() - .5) * .6);
  });
  const ruler = mesh(new THREE.BoxGeometry(300, 3, 34), M(0xd9d6cf, { roughness: .5 }), -420, TOP + 2, -470); ruler.rotation.y = 0.15;
  const bb = on(600, -100, 0.3);
  box(165, 10, 55, M(0xf2f1ec, { roughness: .7 }), 0, 5, 0, true, bb);
  for (let i = 0; i < 8; i++) { const w = cyl(2.5, 2.5, 60, M(VOICES[i % 4].col), -60 + i * 17, 22, 0, false, bb, 6); w.rotation.x = Math.PI / 2 - .5; }

  /* ---------- documents, one per section, each its own object ---------- */
  const DOCS = [
    { id: 'intro', title: 'Introduction', no: '01', c: '#e5484d', x: -560, z: -255, r: 0.2 },
    { id: 'howto', title: 'How to play', no: '02', c: '#f0a20b', x: -690, z: 225, r: -0.14 },
    { id: 'system', title: 'How it works', no: '03', c: '#12a58a', x: 470, z: -270, r: -0.2 },
    { id: 'wiring', title: 'Wiring', no: '04', c: '#8a5cf6', x: 700, z: 200, r: 0.16 },
    { id: 'build', title: 'Build', no: '05', c: '#9aa3b2', x: 240, z: 335, r: -0.08 },
    { id: 'team', title: 'Team', no: '06', c: '#d6d5cf', x: -250, z: 350, r: 0.12 },
  ];
  const head = (g, d, w, ink = '#121316', sub = '#6b6a64') => {
    g.fillStyle = d.c; g.fillRect(0, 0, w, 22);
    g.fillStyle = sub; g.font = `600 26px ${SG}`; g.fillText('PULSYNC · ' + d.no, 36, 72);
    g.fillStyle = ink; g.font = `700 ${d.title.length > 10 ? 64 : 80}px ${SG}`; g.fillText(d.title, 36, 160);
  };
  const paper = (g, w, h, col = '#ecebe4') => {
    g.fillStyle = col; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * .025})`; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
    g.strokeStyle = 'rgba(0,0,0,.1)'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
  };
  const lines = (g, x, y, w, n, gap = 30, col = '#cfcec6') => { g.fillStyle = col; for (let i = 0; i < n; i++) g.fillRect(x, y + i * gap, w * (i % 4 === 3 ? .55 : .92), 10); };
  const arrowKey = (g, x, y, s, rot, col, label) => {
    g.save(); g.translate(x, y);
    g.fillStyle = '#fafaf7'; g.strokeStyle = '#121316'; g.lineWidth = 4; g.beginPath(); g.roundRect ? g.roundRect(-s / 2, -s / 2, s, s, 12) : g.rect(-s / 2, -s / 2, s, s); g.fill(); g.stroke();
    g.rotate(rot); g.fillStyle = col; g.beginPath(); g.moveTo(0, -s * .3); g.lineTo(s * .24, 0); g.lineTo(s * .09, 0); g.lineTo(s * .09, s * .28); g.lineTo(-s * .09, s * .28); g.lineTo(-s * .09, 0); g.lineTo(-s * .24, 0); g.fill();
    g.restore(); g.fillStyle = col; g.font = `700 24px ${SG}`; g.textAlign = 'center'; g.fillText(label, x, y + s / 2 + 30); g.textAlign = 'left';
  };
  const coffeeRing = (g, x, y, r) => { g.strokeStyle = 'rgba(120,70,30,.22)'; g.lineWidth = 7; g.beginPath(); g.arc(x, y, r, 0.3, 5.6); g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(x + 3, y + 2, r - 8, 1, 6); g.stroke(); };
  const DRAW = {
    intro: (g, d, w, h) => {
      paper(g, w, h); head(g, d, w);
      g.fillStyle = '#3a3a36'; g.font = `500 italic 34px ${SG}`; g.fillText('A multisensory experience', 36, 214);
      VOICES.forEach((v, i) => { g.fillStyle = v.col; g.fillRect(36 + i * 102, 250, 90, 150 - i * 22); });
      lines(g, 36, 440, w - 72, 5);
      g.fillStyle = '#6b6a64'; g.font = `500 22px ${SG}`; g.fillText('F. Soo-Hoo · C. Afoka', 36, h - 40);
    },
    howto: (g, d, w, h) => {
      paper(g, w, h, '#f6f1e2'); head(g, d, w);
      arrowKey(g, w / 2, 290, 96, 0, VOICES[1].col, 'Snare');
      arrowKey(g, w / 2 - 110, 400, 96, -Math.PI / 2, VOICES[0].col, 'Kick');
      arrowKey(g, w / 2, 400, 96, Math.PI, VOICES[2].col, 'Bass');
      arrowKey(g, w / 2 + 110, 400, 96, Math.PI / 2, VOICES[3].col, 'Hi-hat');
      g.fillStyle = '#121316'; g.font = `600 26px ${SG}`; g.fillText('Space  play / pause', 60, 530); g.fillText('F  palm on the pad', 60, 572);
      coffeeRing(g, w - 120, h - 120, 70);
    },
    system: (g, d, w, h) => {
      paper(g, w, h); head(g, d, w);
      const bx = (x, y, bw, bh, t, c) => { g.fillStyle = c; g.globalAlpha = .18; g.fillRect(x, y, bw, bh); g.globalAlpha = 1; g.strokeStyle = c; g.lineWidth = 4; g.strokeRect(x, y, bw, bh); g.fillStyle = '#121316'; g.font = `600 22px ${SG}`; g.fillText(t, x + 10, y + bh / 2 + 8); };
      const ar = (x1, y1, x2, y2) => { g.strokeStyle = '#121316'; g.lineWidth = 3; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); const a = Math.atan2(y2 - y1, x2 - x1); g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - 14 * Math.cos(a - .4), y2 - 14 * Math.sin(a - .4)); g.lineTo(x2 - 14 * Math.cos(a + .4), y2 - 14 * Math.sin(a + .4)); g.fill(); };
      ['Joystick', 'Palm pad', 'Switches'].forEach((t, i) => { bx(30, 220 + i * 100, 130, 64, t, '#6b6a64'); ar(160, 252 + i * 100, 200, 352); });
      bx(200, 300, 90, 110, 'Bela', '#121316');
      ['Launchers', 'Tappers', 'Bass', '3D view'].forEach((t, i) => { bx(330, 200 + i * 86, 126, 60, t, VOICES[[0, 1, 2, 3][i]].col); ar(290, 355, 330, 230 + i * 86); });
      lines(g, 36, 580, w - 72, 2);
    },
    wiring: (g, d, w, h) => {
      g.fillStyle = '#1e3a78'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1; for (let x = 0; x < w; x += 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 24) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      head(g, d, w, '#ffffff', '#a9c0f0');
      g.strokeStyle = '#ffffff'; g.lineWidth = 3;
      g.strokeRect(190, 250, 110, 260); g.fillStyle = '#fff'; g.font = `600 22px ${SG}`; g.fillText('BELA', 210, 385);
      for (let i = 0; i < 6; i++) { const y = 270 + i * 40; g.beginPath(); g.moveTo(190, y); g.lineTo(130, y); g.stroke(); g.beginPath(); for (let k = 0; k < 6; k++) g.lineTo(130 - k * 10, y + (k % 2 ? -10 : 10)); g.stroke(); g.beginPath(); g.moveTo(70, y); g.lineTo(40, y); g.stroke(); }
      for (let i = 0; i < 5; i++) { const y = 270 + i * 50; g.beginPath(); g.moveTo(300, y); g.lineTo(380, y); g.stroke(); g.beginPath(); g.arc(405, y, 22, 0, 7); g.stroke(); g.font = '600 18px monospace'; g.fillText('D' + i, 316, y - 6); }
      g.fillStyle = '#ffd166'; g.font = `500 italic 24px ${SG}`; g.fillText('3.3 V only!', 250, 580);
    },
    build: (g, d, w, h) => {
      paper(g, w, h, '#e8e6dd'); head(g, d, w);
      lines(g, 36, 470, w - 72, 4);
      g.fillStyle = '#6b6a64'; g.font = `500 22px ${SG}`; g.fillText('11 photos · laser-cut ply, 3D prints', 36, h - 40);
    },
    team: (g, d, w, h) => {
      paper(g, w, h); head(g, d, w);
      lines(g, 36, 520, w - 72, 3);
    },
  };
  const DW = 240, DH = 320;
  const targets = [screen];
  const mClip = M(0xb7bcc6, { metalness: .9, roughness: .25 });
  DOCS.forEach((d, i) => {
    const grp = new THREE.Group(); grp.position.set(d.x, TOP + 1.2 + i * 0.5, d.z); grp.rotation.y = d.r; room.add(grp);
    const tex = canvasTex(480, 640, (g, w, h) => DRAW[d.id](g, d, w, h));
    const sheet = mesh(new THREE.PlaneGeometry(DW, DH), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.05 }), 0, 0, 0, grp);
    sheet.rotation.x = -Math.PI / 2;
    const parts = [sheet];
    if (d.id === 'intro') { // manila folder underneath with a tab
      const f = mesh(new THREE.PlaneGeometry(DW + 40, DH + 20), M(0xc9a66b, { roughness: .9 }), 14, -0.6, 10, grp); f.rotation.x = -Math.PI / 2; parts.push(f);
      const tab = mesh(new THREE.PlaneGeometry(90, 30), M(0xc9a66b, { roughness: .9 }), -60, -0.6, -DH / 2 - 10, grp); tab.rotation.x = -Math.PI / 2; parts.push(tab);
    }
    if (d.id === 'howto') { const card = mesh(new THREE.BoxGeometry(DW, 3, DH), M(0xf6f1e2), 0, -1.6, 0, grp); parts.push(card); }
    if (d.id === 'system') { const staple = box(30, 2, 4, mClip, -DW / 2 + 26, 1, -DH / 2 + 20, false, grp); staple.rotation.y = .7; for (let k = 1; k < 3; k++) { const p = mesh(new THREE.PlaneGeometry(DW, DH), M(0xe4e3dc, { roughness: .95 }), k * 5, -k * .5, k * 6, grp); p.rotation.x = -Math.PI / 2; parts.push(p); } }
    if (d.id === 'wiring') { const pencil = new THREE.Group(); pencil.position.set(30, 6, 40); pencil.rotation.y = 0.9; grp.add(pencil); const b = cyl(6, 6, 200, M(0xf0c040, { roughness: .6 }), 0, 0, 0, true, pencil, 6); b.rotation.z = Math.PI / 2; const tip = mesh(new THREE.ConeGeometry(6, 26, 6), M(0xd9b48a), 113, 0, 0, pencil); tip.rotation.z = -Math.PI / 2; parts.push(b); }
    if (d.id === 'build') { // a desaturated print of the real build, held by a paperclip
      const ph = new THREE.Group(); ph.position.set(4, 2, -18); ph.rotation.y = -0.12; grp.add(ph);
      const frame = mesh(new THREE.PlaneGeometry(190, 170), M(0xfafaf7, { roughness: .8 }), 0, 0, 0, ph); frame.rotation.x = -Math.PI / 2; parts.push(frame);
      const img = new Image(); const ptex = new THREE.Texture(img);
      img.onload = () => { const c = document.createElement('canvas'); c.width = 320; c.height = 240; const g = c.getContext('2d'); g.filter = 'grayscale(1) contrast(1.1) brightness(.9)'; g.drawImage(img, 0, 0, 320, 240); ptex.image = c; ptex.needsUpdate = true; };
      img.src = '../media/overview.jpg';
      const pm_ = mesh(new THREE.PlaneGeometry(170, 128), M(0xffffff, { map: ptex, roughness: .6 }), 0, 0.5, -12, ph); pm_.rotation.x = -Math.PI / 2; parts.push(pm_);
      const clip = mesh(new THREE.TorusGeometry(14, 2.5, 6, 20), mClip, -40, 2, -88, ph); clip.rotation.x = -Math.PI / 2; clip.scale.set(1, 2.4, 1);
    }
    if (d.id === 'team') { // two ID badges on lanyards
      [['FRANCIS SOO-HOO', 'Launchers · haptics · pad', '#e5484d'], ['CHINEMEREM AFOKA', 'App · integration', '#12a58a']].forEach(([n, role, c], k) => {
        const bt = canvasTex(256, 360, (g, w, h) => { g.fillStyle = '#fafaf7'; g.fillRect(0, 0, w, h); g.fillStyle = c; g.fillRect(0, 0, w, 70); g.fillStyle = '#fff'; g.font = `700 28px ${SG}`; g.fillText('PULSYNC', 20, 46); g.fillStyle = '#d6d5cf'; g.fillRect(64, 100, 128, 128); g.fillStyle = '#9a9a92'; g.beginPath(); g.arc(128, 150, 34, 0, 7); g.fill(); g.fillRect(78, 196, 100, 32); g.fillStyle = '#121316'; g.font = `700 20px ${SG}`; g.textAlign = 'center'; g.fillText(n, w / 2, 270); g.fillStyle = '#6b6a64'; g.font = `500 17px ${SG}`; g.fillText(role, w / 2, 302); });
        const badge = mesh(new THREE.BoxGeometry(84, 2, 118), M(0xffffff, { map: bt, roughness: .4 }), -52 + k * 104, 3 + k, 30 + k * 8, grp, true); badge.rotation.y = (k ? 0.15 : -0.12); parts.push(badge);
        const lan = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, -60], [30, 0, -130], [90, 0, -150], [140, 0, -90]].map(p => new THREE.Vector3(p[0] - 52 + k * 104, 3, p[2] + 30))), 20, 3, 5), M(c, { roughness: .6 }));
        grp.add(lan);
      });
    }
    d.grp = grp; d.y0 = grp.position.y; d.sheet = sheet;
    parts.forEach(p => { p.userData.doc = d; targets.push(p); });
  });
  document.fonts?.load(`700 80px 'Space Grotesk'`).then(() => { seed = 7; redraws.forEach(f => f()); }).catch(() => {});

  /* ---------- lights: dim room, the model lit from above, colour washes on each hit ---------- */
  scene.traverse(o => {
    if (o.isHemisphereLight) o.intensity = 0.38;
    else if (o.isDirectionalLight) o.intensity = o.castShadow ? 0.85 : 0.16;
  });
  const wash = VOICES.map((v, i) => { const l = new THREE.PointLight(v.col, 0, 5200, 1.2); l.position.set(-2400 + i * 1600, 1800, -1900); room.add(l); return l; });

  /* ---------- picking ---------- */
  const ray = new THREE.Raycaster(), pm = new THREE.Vector2();
  let down = null, hover = null, mode = 'room', hoverXY = [0, 0];
  const isTarget = o => targets.includes(o);
  function pick(e) {
    const r = cv.getBoundingClientRect();
    pm.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(pm, camera);
    for (const h of ray.intersectObjects(scene.children, true)) {
      const m = h.object.material; if (!h.object.visible || !m || (m.transparent && m.opacity < 0.5) || h.object.isLine) continue;
      if (m.isShadowMaterial || h.object === neon) continue;
      return isTarget(h.object) ? (h.object.userData.doc || h.object) : null;
    }
    return null;
  }
  cv.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; }, { capture: true });
  cv.addEventListener('pointerup', e => {
    if (mode !== 'room' || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const t = pick(e); if (!t) return;
    e.stopImmediatePropagation();
    if (t === screen) toScreen(); else openDoc(t.id);
  }, { capture: true });
  let hoverEv = null;
  cv.addEventListener('pointermove', e => { if (!e.buttons) { hoverEv = e; const r = stage.getBoundingClientRect(); hoverXY = [e.clientX - r.left, e.clientY - r.top]; } });
  cv.addEventListener('pointerleave', () => { hoverEv = null; hover = null; cv.style.cursor = ''; tip.style.opacity = 0; });

  function openDoc(id) {
    if (inFrame) parent.postMessage({ pulsyncDoc: id }, location.origin);
    else location.href = '../#' + id;
  }

  /* ---------- screen view ---------- */
  const dock = $('#dock');
  let back = null;
  function screenView() {
    const t = Math.tan(camera.fov * Math.PI / 360);
    const d = Math.max((SH / 2) / t, (SW / 2) / (t * camera.aspect)) * 1.1;
    return [new THREE.Vector3(0, SY, SZ + d), new THREE.Vector3(0, SY, SZ)];
  }
  function toScreen() {
    if (mode !== 'room') return;
    mode = 'flying'; P.closeInfo(); tip.style.opacity = 0;
    back = [camera.position.clone(), controls.target.clone()];
    controls.enabled = false; controls.autoRotate = false;
    controls.maxDistance = 4200;
    const [p, t] = screenView(); P.fly(p, t);
    waitFly(() => { mode = 'screen'; document.body.classList.add('onscreen'); place(); setTimeout(() => $('#play')?.focus({ preventScroll: true }), 50); });
  }
  function toRoom() {
    if (mode !== 'screen') return;
    mode = 'flying'; document.body.classList.remove('onscreen');
    const [p, t] = back || roomHome(); P.fly(p, t);
    waitFly(() => { mode = 'room'; controls.enabled = true; controls.maxDistance = 3000; $('#roomScreen').focus({ preventScroll: true }); });
  }
  function waitFly(done) { const f = () => P.flying() ? requestAnimationFrame(f) : done(); requestAnimationFrame(f); }
  const v3 = new THREE.Vector3();
  function place() {
    if (mode !== 'screen') return;
    const r = cv.getBoundingClientRect();
    const proj = (x, y) => { v3.set(x, y, SZ + 1).project(camera); return [(v3.x + 1) / 2 * r.width + r.left, (1 - v3.y) / 2 * r.height + r.top]; };
    const [x0, y0] = proj(-SW / 2, SY + SH / 2), [x1, y1] = proj(SW / 2, SY - SH / 2);
    const pad = 10;
    Object.assign(dock.style, { left: Math.round(x0 + pad) + 'px', top: Math.round(Math.max(52, y0 + pad)) + 'px', width: Math.round(x1 - x0 - 2 * pad) + 'px', height: Math.round(y1 - Math.max(52, y0 + pad) - pad) + 'px' });
  }
  $('#roomScreen').onclick = toScreen;
  backBtn.onclick = toRoom;
  addEventListener('keydown', e => { if (e.key === 'Escape' && mode === 'screen') { e.preventDefault(); toRoom(); } });
  addEventListener('message', e => {
    if (e.origin !== location.origin || !e.data) return;
    if (e.data.pulsyncRoom === 'screen') toScreen();
    if (e.data.pulsyncRoom === 'room') toRoom();
  });

  /* ---------- per frame ---------- */
  let beatPh = 0;
  window.__pvTick = (dt, now) => {
    if (scene.background !== BG) scene.background = BG; // readTheme() replaces it on theme changes
    const g = P.grid(); if (g) g.visible = false;
    const st = P.state();
    drawScreen(now, st);
    st.flash.forEach((f, i) => { wash[i].intensity = reduce ? 0.12 : 0.08 + f * 1.4; });
    const maxF = Math.max(...st.flash), bassF = st.flash[2];
    glow.intensity = 0.35 + (st.playing ? 0.15 : 0);
    neonMat.opacity = reduce ? 0.9 : 0.72 + 0.28 * maxF + (st.playing ? 0 : 0.1 * Math.sin(now * 2.2));
    neonLight.intensity = 0.3 + 0.6 * maxF;
    if (!reduce) woofers.forEach(w => { w.position.z = 170 + bassF * 18; w.scale.set(1 + bassF * .06, 1 + bassF * .06, 1); });
    if (hoverEv && mode === 'room') {
      const t = pick(hoverEv); hoverEv = null;
      if (t !== hover) { hover = t; cv.style.cursor = t ? 'pointer' : ''; }
    }
    if (hover && mode === 'room') { tip.textContent = hover === screen ? 'Control screen' : hover.title; tip.style.left = hoverXY[0] + 'px'; tip.style.top = hoverXY[1] + 'px'; tip.style.opacity = 1; } else tip.style.opacity = 0;
    for (const d of DOCS) {
      const lift = hover === d;
      d.grp.position.y += ((lift ? d.y0 + 18 : d.y0) - d.grp.position.y) * Math.min(1, dt * 10);
      d.sheet.material.emissiveIntensity = lift ? 0.2 : 0.05;
    }
    if (mode === 'screen') { const [p, t] = screenView(); camera.position.copy(p); controls.target.copy(t); camera.lookAt(t); place(); }
  };

  // Establishing shot: start back by the door and walk in to the usual view.
  // The room's resting view sits further back than the bare model's, so the whole desk is in frame.
  const roomHome = () => { const [p, t] = P.home(); t.set(0, 40, 60); p.sub(new THREE.Vector3(0, 175, 0)).multiplyScalar(camera.aspect < 1 ? 1.25 : 1.5).add(t); p.y = Math.max(p.y, 950); return [p, t]; };
  const [hp_, ht] = roomHome();
  if (reduce) { camera.position.copy(hp_); controls.target.copy(ht); }
  else { camera.position.set(-1500, 1100, 2700); controls.target.copy(ht); P.fly(hp_, ht); }
  window.dispatchEvent(new Event('pv-room-ready'));
})();
