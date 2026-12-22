/* PULSYNC studio set, shared by two scenes so they are the same room:
   - the studio around the 3D model (visualiser, three r128), and
   - the room you see through the PULSYNC door in the Year 2 corridor (three 0.160).
   Geometry and textures only: each scene adds its own lights and behaviour.
   Units mm. Floor y = -770, desk top y = -9.6, the model sits at the origin on a long desk against the
   back wall (z = -800) under the big screen; the entrance door is in the front wall (z = 3300) at x = 0.
   A dark, warm room: panelled walls, posters, blueprints of the machine, instruments around the edges. */
window.buildPulsyncRoom = function (THREE, opt = {}) {
  const COLS = opt.colors || ['#e5484d', '#f0a20b', '#8a5cf6', '#12a58a']; // kick, snare, bass, hi-hat
  const pattern = () => (opt.pattern ? opt.pattern() : null) || [[1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]];
  const SHADOW = opt.shadows !== false;
  const media = opt.media || '../media/';
  const bpBase = opt.blueprints || 'model/blueprints/';
  const SG = "'Space Grotesk', Inter, sans-serif";
  const HAND = "'Segoe Print', 'Ink Free', 'Bradley Hand', 'Noteworthy', 'Comic Sans MS', cursive"; // handwriting, from the system
  const HAN = "'Noto Sans TC', 'Microsoft JhengHei', 'PingFang TC', sans-serif";
  const FLOOR = -770, TOP = -9.6, WX = 3300, WZ = -800, CEIL = 3100, FZ = 3300;
  const DOOR_W = 1000, DOOR_H = 2200;
  // light switches: a plate, a rocker that flips, and a little orange light so you can find it in the dark
  const PROD_Z = -230; // the machine stands a little back from the middle of the desk
  // things that can be picked up (the studio gives each one weight and a shape), and paper that can be drawn on and slid about
  const props = [], surfs = [], sheets = [];
  const prop = (obj, name, shape, mass, mat, o = {}) => { const p = Object.assign({ obj, name, shape, mass, mat }, o); props.push(p); return p; };
  const lightSwitches = [];
  function makeSwitch(x, y, z, ry) {
    const sw = node(x, y, z, group, ry); rbox(100, 150, 12, 4, M(0xd8d2c4, { roughness: .4 }), 0, 0, 0, false, sw);
    const rocker = box(46, 70, 14, M(0xcfc8b8, { roughness: .35 }), 0, 0, 10, false, sw); rocker.rotation.x = 0.25;
    const led = mesh(new THREE.CircleGeometry(5, 10), basic({ color: 0xff8a3a }), 0, -55, 7, sw);
    const s = { group: sw, rocker, led }; lightSwitches.push(s); return s;
  }

  const group = new THREE.Group(); group.name = 'pulsync-room';
  const M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85, metalness: 0 }, o));
  const mesh = (geo, m, x, y, z, parent = group, cast = false) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.receiveShadow = SHADOW; o.castShadow = cast && SHADOW; parent.add(o); return o; };
  const box = (w, h, d, m, x, y, z, cast = false, parent = group) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z, parent, cast);
  const cyl = (rt, rb, h, m, x, y, z, cast = false, parent = group, seg = 24) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y, z, parent, cast);
  const node = (x, y, z, parent = group, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g); return g; };
  function rbox(w, h, d, r, m, x, y, z, cast = true, parent = group) {
    r = Math.min(r, w / 2 - 0.5, h / 2 - 0.5, d / 2 - 0.5);
    const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r;
    s.moveTo(-a, -b); s.absarc(a, -b, 0.001, -Math.PI / 2, 0); s.absarc(a, b, 0.001, 0, Math.PI / 2); s.absarc(-a, b, 0.001, Math.PI / 2, Math.PI); s.absarc(-a, -b, 0.001, Math.PI, Math.PI * 1.5);
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.5, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 4 });
    g.translate(0, 0, -(d - 2 * r) / 2);
    return mesh(g, m, x, y, z, parent, cast);
  }
  const srgb = t => { if ('colorSpace' in t) t.colorSpace = 'srgb'; return t; };
  // an LED: its lit parts share one material; set(k, colour) is brightness 0..1 and up
  const inLinear = c => { const o = new THREE.Color(c); if (!THREE.ColorManagement?.enabled) o.convertSRGBToLinear(); return o; };
  function lit(colour) {
    let base = inLinear(colour), last = colour; const mat = new THREE.MeshBasicMaterial({ toneMapped: false }), glow = new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, map: glowTex() });
    const L = { mat, glow, set(k, c) { if (c && c !== last) { last = c; base = inLinear(c); } mat.color.copy(base).multiplyScalar(.12 + k); if (k > .5) mat.color.addScalar((k - .5) * .25); glow.color.copy(base); glow.opacity = Math.min(1, k * .7); } };
    L.set(.3); return L;
  }
  let glowT = null; const glowTex = () => glowT ||= canvasTex(64, 64, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(.35, 'rgba(255,255,255,.28)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = '#000'; g.fillRect(0, 0, w, w); g.fillStyle = r; g.fillRect(0, 0, w, w); });
  const glowDisc = (L, r, x, y, z, parent) => { const m = mesh(new THREE.PlaneGeometry(r * 2, r * 2), L.glow, x, y, z, parent); m.receiveShadow = false; m.userData.glow = true; return m; };
  // lights on the machine: a lit collar round the foot of each tube and a small LED in front of it, one colour per voice
  function productLeds(parent) {
    return COLS.map((c, i) => {
      const L = lit(c), x = -120 + i * 80, parts = [mesh(new THREE.TorusGeometry(29, 1.7, 8, 48), L.mat, x, 130.5, -67, parent), mesh(new THREE.SphereGeometry(3.2, 12, 8), L.mat, x, 117, -24, parent), glowDisc(L, 46, x, 131.5, -67, parent), glowDisc(L, 13, x, 118.6, -24, parent)];
      parts[0].rotation.x = parts[2].rotation.x = parts[3].rotation.x = -Math.PI / 2; L.parts = parts; parts.forEach(m => { m.userData.blend = true; m.castShadow = false; }); return L; // (blend: part of the finished model, so it stays when the old shell is hidden)
    });
  }
  const redraws = [];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function canvasTex(w, h, draw, repeat, k = 1) { // k: draw finer than the drawing's own units
    const c = document.createElement('canvas'); c.width = w * k; c.height = h * k;
    const g = c.getContext('2d'); const t = srgb(new THREE.CanvasTexture(c)); t.anisotropy = 8;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    const run = () => { seed = 7 + redraws.indexOf(run) * 131; g.save(); g.scale(k, k); g.clearRect(0, 0, w, h); draw(g, w, h); g.restore(); t.needsUpdate = true; };
    redraws.push(run); run(); t.userData = { canvas: c, ctx: g, redraw: run }; return t;
  }
  const basic = (o) => new THREE.MeshBasicMaterial(Object.assign({ toneMapped: false }, o));
  const noise = (g, w, h, n, a, light = 0.5) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() < light ? '255,255,255' : '0,0,0'},${rnd() * a})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3); } };

  /* ---------- shell: dark walnut floor, panelled walls, dark ceiling with beams ---------- */
  const floorTex = canvasTex(1024, 1024, (g, w, h) => {
    const rows = 8, pw = h / rows;
    for (let r = 0; r < rows; r++) {
      let x = -rnd() * 400;
      while (x < w) {
        const len = 260 + rnd() * 420, tone = 34 + rnd() * 16;
        g.fillStyle = `rgb(${tone + 22},${tone + 9},${tone - 6})`; g.fillRect(x, r * pw, len, pw);
        for (let k = 0; k < 18; k++) { g.strokeStyle = `rgba(10,5,2,${0.1 + rnd() * 0.18})`; g.lineWidth = 1 + rnd() * 2; const yy = r * pw + rnd() * pw; g.beginPath(); g.moveTo(x, yy); g.bezierCurveTo(x + len * .3, yy + (rnd() - .5) * 8, x + len * .6, yy + (rnd() - .5) * 8, x + len, yy + (rnd() - .5) * 6); g.stroke(); }
        g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(x, r * pw, 2, pw);
        x += len;
      }
      g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(0, r * pw, w, 2);
    }
    noise(g, w, h, 6000, 0.04);
  }, [4, 3]);
  box(2 * WX + 200, 20, FZ - WZ + 200, M(0xffffff, { map: floorTex, roughness: 0.38, metalness: 0.05 }), 0, FLOOR - 10, (FZ + WZ) / 2);
  const wallTex = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#2b2a28'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 120 + rnd() * 220); gr.addColorStop(0, `rgba(${rnd() < .5 ? '0,0,0' : '255,240,220'},${rnd() * 0.04})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.setTransform(1, 0, 0, 1, rnd() * w, rnd() * h); g.fillStyle = gr; g.fillRect(-340, -340, 680, 680); }
    g.setTransform(1, 0, 0, 1, 0, 0); noise(g, w, h, 12000, 0.035);
  }, [5, 2]);
  const mWall = M(0xffffff, { map: wallTex, roughness: 0.95 });
  const RH = CEIL - FLOOR, WAIN = 1050; // wainscot height above the floor
  box(2 * WX, RH, 40, mWall, 0, (CEIL + FLOOR) / 2, WZ - 20);
  box(40, RH, FZ - WZ, mWall, -WX - 20, (CEIL + FLOOR) / 2, (FZ + WZ) / 2);
  box(40, RH, FZ - WZ, mWall, WX + 20, (CEIL + FLOOR) / 2, (FZ + WZ) / 2);
  box(2 * WX + 80, 40, FZ - WZ + 80, M(0x121110), 0, CEIL + 20, (FZ + WZ) / 2);
  const mBeam = M(0x1e1813, { roughness: 0.8 });
  for (let i = 0; i < 4; i++) box(2 * WX, 180, 140, mBeam, 0, CEIL - 90, WZ + 450 + i * 1150);
  // dark-stained wainscoting: panels, a rail on top and a skirting board
  const mPanelW = M(0x241a13, { roughness: 0.55 }), mRail = M(0x1a120c, { roughness: 0.45 });
  function wainscot(len, place) { // place(along, out) -> [x, z, ry]
    const n = Math.max(1, Math.round(len / 700)), pw = len / n;
    const g = new THREE.Group(); const [x, z, ry] = place; g.position.set(x, FLOOR, z); g.rotation.y = ry; group.add(g);
    box(len, WAIN, 16, mPanelW, 0, WAIN / 2, 8, false, g);
    for (let i = 0; i < n; i++) { const cx = -len / 2 + pw * (i + .5); for (const [py, ph] of [[WAIN * .62, WAIN * .5], [WAIN * .2, WAIN * .22]]) { box(pw - 120, ph, 10, mRail, cx, py, 18, false, g); box(pw - 160, ph - 40, 6, mPanelW, cx, py, 24, false, g); } }
    box(len, 40, 34, mRail, 0, WAIN, 17, false, g); box(len, 110, 26, mRail, 0, 55, 13, false, g);
  }
  wainscot(2 * WX, [0, WZ, 0]);
  wainscot(FZ - WZ, [-WX, (FZ + WZ) / 2, Math.PI / 2]);
  wainscot(FZ - WZ, [WX, (FZ + WZ) / 2, -Math.PI / 2]);
  // front wall with the entrance (the studio only: in the corridor the corridor's own wall stands here)
  if (opt.frontWall) {
    const side = (2 * WX - DOOR_W) / 2;
    box(side, RH, 40, mWall, -(DOOR_W / 2 + side / 2), (CEIL + FLOOR) / 2, FZ + 20);
    box(side, RH, 40, mWall, DOOR_W / 2 + side / 2, (CEIL + FLOOR) / 2, FZ + 20);
    box(DOOR_W, CEIL - (FLOOR + DOOR_H), 40, mWall, 0, (CEIL + FLOOR + DOOR_H) / 2, FZ + 20);
    wainscot(side - 140, [-(DOOR_W / 2 + 70 + (side - 140) / 2), FZ, Math.PI]);
    wainscot(side - 140, [DOOR_W / 2 + 70 + (side - 140) / 2, FZ, Math.PI]);
    const mFr = M(0x1a120c, { roughness: 0.5 });
    box(70, DOOR_H + 70, 120, mFr, -DOOR_W / 2 - 35, FLOOR + (DOOR_H + 70) / 2, FZ + 20);
    box(70, DOOR_H + 70, 120, mFr, DOOR_W / 2 + 35, FLOOR + (DOOR_H + 70) / 2, FZ + 20);
    box(DOOR_W + 140, 70, 120, mFr, 0, FLOOR + DOOR_H + 35, FZ + 20);
    const leaf = new THREE.Group(); leaf.position.set(DOOR_W / 2, FLOOR, FZ - 10); leaf.rotation.y = -(Math.PI - 0.35); group.add(leaf); // swung open, nearly flat to the wall
    box(DOOR_W - 10, DOOR_H - 10, 50, M(0x2c2e36, { roughness: 0.6 }), -DOOR_W / 2, DOOR_H / 2, 0, false, leaf);
    mesh(new THREE.PlaneGeometry(DOOR_W, DOOR_H), basic({ color: 0x0d0e12 }), 0, FLOOR + DOOR_H / 2, FZ + 90).rotation.y = Math.PI;
    // light switch by the door
    makeSwitch(-DOOR_W / 2 - 200, 1250 + FLOOR, FZ - 4, Math.PI);
  }
  // and one on the wall right in front of you at the desk
  makeSwitch(-760, TOP + 400, WZ + 6, 0);
  // sockets above the skirting on the back wall
  for (const x of [-1400, 1400]) { const s = node(x, FLOOR + 300, WZ + 4); rbox(140, 80, 12, 3, M(0xd8d2c4, { roughness: .4 }), 0, 0, 0, false, s); }

  /* ---------- LED strip round the room (and under the desk) that bounces with the music ---------- */
  const ledC = document.createElement('canvas'); ledC.width = 256; ledC.height = 4;
  const ledTex = srgb(new THREE.CanvasTexture(ledC)); ledTex.magFilter = THREE.LinearFilter;
  const ledMat = basic({ map: ledTex });
  const ledStrip = (len, x, y, z, ry, parent = group) => { const m = mesh(new THREE.PlaneGeometry(len, 26), ledMat, x, y, z, parent); m.rotation.y = ry; m.receiveShadow = false; return m; };
  const LEDY = CEIL - 330;
  ledStrip(2 * WX - 40, 0, LEDY, WZ + 6, 0);
  ledStrip(FZ - WZ - 40, -WX + 6, LEDY, (FZ + WZ) / 2, Math.PI / 2);
  ledStrip(FZ - WZ - 40, WX - 6, LEDY, (FZ + WZ) / 2, -Math.PI / 2);
  if (opt.frontWall) ledStrip(2 * WX - 40, 0, LEDY, FZ - 6, Math.PI);
  // levels: 0..1 per voice (kick, snare, bass, hi-hat); the strip lights from its middle outwards
  function drawLeds(levels = [0, 0, 0, 0], t = 0) {
    const g = ledC.getContext('2d'), n = ledC.width, c = n / 2;
    const L = Math.min(1, Math.max(...levels) * 1.1), idle = 0.08 + 0.04 * Math.sin(t * 1.3);
    let best = 0; levels.forEach((v, i) => { if (v > levels[best]) best = i; });
    g.fillStyle = '#050506'; g.fillRect(0, 0, n, 4);
    for (let i = 0; i < n; i += 2) {
      const d = Math.abs(i - c) / c, on = d < L * 0.95;
      const col = on ? COLS[d < 0.35 ? best : d < 0.7 ? (best + 1) % 4 : (best + 2) % 4] : '#8a5cf6';
      g.globalAlpha = on ? 0.95 - d * 0.4 : idle; g.fillStyle = col; g.fillRect(i, 0, 1.6, 4);
    }
    g.globalAlpha = 1; ledTex.needsUpdate = true;
  }
  drawLeds([0.5, 0.3, 0.2, 0.1]);

  /* ---------- track lights on a ceiling beam, aimed at the desk ---------- */
  const mBlack = M(0x101114, { roughness: 0.4, metalness: 0.5 });
  box(3000, 30, 50, mBlack, 0, CEIL - 200, 1250);
  const trackCans = [];
  for (const x of [-1100, -380, 380, 1100]) {
    const can = new THREE.Group(); can.position.set(x, CEIL - 260, 1250); group.add(can);
    can.lookAt(x * 0.5, TOP, -200);
    mesh(new THREE.CylinderGeometry(55, 70, 180, 20).rotateX(Math.PI / 2), mBlack, 0, 0, 0, can);
    mesh(new THREE.CircleGeometry(52, 20), basic({ color: 0xffe2b8 }), 0, 0, 91, can);
    trackCans.push(can);
  }

  /* ---------- window on the left wall: Hong Kong at night, half-lowered blinds, a radiator ---------- */
  const city = canvasTex(2048, 1024, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#03040a'); sky.addColorStop(0.55, '#0e1230'); sky.addColorStop(0.8, '#231a3a'); sky.addColorStop(1, '#30203a');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * 0.5})`; g.fillRect(rnd() * w, rnd() * h * 0.45, 2, 2); }
    g.fillStyle = '#080a14'; g.beginPath(); g.moveTo(0, h * .62); for (let x = 0; x <= w; x += 64) g.lineTo(x, h * (.55 + .07 * Math.sin(x / 260) + .03 * Math.sin(x / 90))); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    for (let layer = 0; layer < 2; layer++) {
      let x = -20;
      while (x < w) {
        const bw = 50 + rnd() * (layer ? 110 : 80), bh = (layer ? 260 : 380) + rnd() * (layer ? 380 : 420), top = h - bh;
        g.fillStyle = layer ? '#090b14' : '#10131f'; g.fillRect(x, top, bw, bh);
        const lit = layer ? 0.3 : 0.18;
        for (let yy = top + 10; yy < h - 6; yy += 14) for (let xx = x + 6; xx < x + bw - 6; xx += 11) {
          if (rnd() < lit) { const c = rnd(); g.fillStyle = c < .7 ? `rgba(255,214,150,${.5 + rnd() * .5})` : c < .85 ? 'rgba(170,210,255,.8)' : 'rgba(255,255,255,.9)'; g.fillRect(xx, yy, 6, 7); }
        }
        if (rnd() < 0.3) { g.fillStyle = '#ff3b3b'; g.fillRect(x + bw / 2 - 3, top - 8, 6, 6); }
        x += bw + (layer ? 4 : 30 + rnd() * 60);
      }
    }
    for (let i = 0; i < 14; i++) { g.fillStyle = ['#e5484d', '#f0a20b', '#8a5cf6', '#12a58a', '#ff5fa2'][i % 5]; g.globalAlpha = .85; g.fillRect(rnd() * w, h - 60 - rnd() * 260, 14, 30 + rnd() * 50); }
    g.globalAlpha = 1;
  });
  const WIN = { z0: 800, z1: 2700, y0: 250, y1: 2350 };
  const winPlane = mesh(new THREE.PlaneGeometry(WIN.z1 - WIN.z0, WIN.y1 - WIN.y0), basic({ map: city }), -WX + 6, (WIN.y0 + WIN.y1) / 2, (WIN.z0 + WIN.z1) / 2);
  winPlane.rotation.y = Math.PI / 2;
  const mFrame = M(0x1a120c, { roughness: 0.5 });
  for (const z of [WIN.z0, (WIN.z0 + WIN.z1) / 2, WIN.z1]) box(70, WIN.y1 - WIN.y0 + 70, 60, mFrame, -WX + 35, (WIN.y0 + WIN.y1) / 2, z);
  for (const y of [WIN.y0, WIN.y1]) box(70, 60, WIN.z1 - WIN.z0 + 70, mFrame, -WX + 35, y, (WIN.z0 + WIN.z1) / 2);
  box(200, 34, WIN.z1 - WIN.z0 + 240, mFrame, -WX + 100, WIN.y0 - 40, (WIN.z0 + WIN.z1) / 2);
  const mSlat = M(0x2a2622, { roughness: 0.55, side: THREE.DoubleSide });
  const blindTop = WIN.y1 - 30, blindBot = WIN.y0 + (WIN.y1 - WIN.y0) * 0.5;
  for (let y = blindTop; y > blindBot; y -= 48) { const s = box(14, 2, WIN.z1 - WIN.z0 - 40, mSlat, -WX + 95, y, (WIN.z0 + WIN.z1) / 2); s.rotation.z = 0.55; }
  box(30, 40, WIN.z1 - WIN.z0, mSlat, -WX + 95, blindBot - 20, (WIN.z0 + WIN.z1) / 2);
  box(40, 60, WIN.z1 - WIN.z0 + 60, mSlat, -WX + 90, WIN.y1 + 10, (WIN.z0 + WIN.z1) / 2);
  const rad = node(-WX + 70, FLOOR + 380, (WIN.z0 + WIN.z1) / 2, group, Math.PI / 2);
  for (let i = 0; i < 16; i++) rbox(70, 520, 70, 20, M(0x3a3936, { roughness: .5, metalness: .4 }), -600 + i * 80, 0, 0, false, rad);

  /* ---------- the desk against the back wall ---------- */
  const DESK = { x0: -1600, x1: 1600, z0: WZ + 10, z1: 520 };
  const woodTex = canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#3a2416'; g.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { const y = rnd() * h; g.strokeStyle = `rgba(${rnd() > .5 ? '18,9,4' : '96,62,36'},${.15 + rnd() * .25})`; g.lineWidth = 1 + rnd() * 3; g.beginPath(); g.moveTo(0, y); for (let x = 0; x < w; x += 40) g.lineTo(x, y + Math.sin(x / 90 + i) * 6); g.stroke(); } });
  woodTex.repeat.set(2, 1); woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;
  const mWood = M(0xffffff, { map: woodTex, roughness: 0.42 }), mLeg = M(0x16110c, { roughness: 0.5 });
  const dW = DESK.x1 - DESK.x0, dD = DESK.z1 - DESK.z0, dZ = (DESK.z0 + DESK.z1) / 2;
  rbox(dW, 50, dD, 6, mWood, 0, TOP - 25, dZ, true);
  for (const [x, z] of [[DESK.x0 + 60, DESK.z0 + 60], [DESK.x1 - 60, DESK.z0 + 60], [DESK.x0 + 60, DESK.z1 - 60], [DESK.x1 - 60, DESK.z1 - 60]]) box(70, -FLOOR + TOP - 50, 70, mLeg, x, (FLOOR + TOP - 50) / 2, z, true);
  box(dW - 160, 90, 30, mLeg, 0, TOP - 95, DESK.z1 - 60); box(dW - 160, 90, 30, mLeg, 0, TOP - 95, DESK.z0 + 60);
  for (const sx of [-1, 1]) box(30, 90, dD - 160, mLeg, sx * (dW / 2 - 60), TOP - 95, dZ);
  ledStrip(dW - 120, 0, TOP - 62, DESK.z1 - 30, 0).scale.y = 0.6;
  // a drawer unit under the left end
  const dr = node(-1250, FLOOR, -250); rbox(500, -FLOOR + TOP - 70, 640, 8, mLeg, 0, (-FLOOR + TOP - 70) / 2, 0, true, dr);
  for (let i = 0; i < 3; i++) { box(460, 200, 6, M(0x221811, { roughness: .5 }), 0, 120 + i * 230, 322, false, dr); box(120, 14, 14, M(0xb08a4a, { metalness: .8, roughness: .3 }), 0, 190 + i * 230, 330, false, dr); }

  /* ---------- back wall: neon, the big screen, studio monitors on stands ---------- */
  const neonTex = canvasTex(1600, 320, (g, w, h) => {
    g.font = `700 230px ${SG}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const gr = g.createLinearGradient(200, 0, w - 200, 0); ['#e5484d', '#f0a20b', '#8a5cf6', '#12a58a'].forEach((c, i) => gr.addColorStop(i / 3, c));
    g.shadowColor = '#fff'; g.shadowBlur = 30; g.strokeStyle = gr; g.lineWidth = 14; g.strokeText('PULSYNC', w / 2, h / 2 + 10);
    g.shadowBlur = 0; g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,.85)'; g.strokeText('PULSYNC', w / 2, h / 2 + 10);
  });
  const neonMat = basic({ map: neonTex, transparent: true, depthWrite: false });
  const neon = mesh(new THREE.PlaneGeometry(1500, 300), neonMat, 0, 2520, WZ + 30);
  const SCREEN = { w: 2400, h: 1200, y: 1450, z: WZ + 25 };
  rbox(SCREEN.w + 70, SCREEN.h + 70, 50, 14, M(0x050506, { roughness: 0.4 }), 0, SCREEN.y, SCREEN.z - 30, false);
  const sc = document.createElement('canvas'); sc.width = 1280; sc.height = 640;
  const stex = srgb(new THREE.CanvasTexture(sc));
  const screen = mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), basic({ map: stex }), 0, SCREEN.y, SCREEN.z + 1);
  screen.receiveShadow = false;
  // what the control panel looks like (the studio shows the real panel on this screen; the corridor shows this
  // drawing of it, laid out like the real one at 960 x 480, so the change-over at the door does not show)
  function drawScreen(st) {
    const g = sc.getContext('2d'), P = st.pattern || pattern(), IN = 'Inter, sans-serif';
    g.setTransform(sc.width / 960, 0, 0, sc.height / 480, 0, 0); g.textBaseline = 'middle';
    g.fillStyle = '#101116'; g.fillRect(0, 0, 960, 480);
    const rr = (x, y, w, h, r, fill, line) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = 1.5; g.stroke(); } };
    const txt = (s, x, y, f, col, al = 'left') => { g.font = f + ' ' + IN; g.fillStyle = col; g.textAlign = al; g.fillText(s, x, y); };
    const btn = (x, y, w, h, s, on, sz = 14) => { rr(x, y, w, h, 8, on === 2 ? '#7d97ff' : on ? '#ecebe6' : null, on ? null : '#2b2d33'); txt(s, x + w / 2, y + h / 2 + 1, '600 ' + sz + 'px', on ? '#0b0c10' : '#ecebe6', 'center'); };
    const knob = (x, y, w, k) => { rr(x, y - 2, w, 4, 2, '#3b3b3b'); g.fillStyle = '#7d97ff'; g.beginPath(); g.arc(x + w * k, y, 7, 0, 7); g.fill(); };
    btn(30, 22, 81, 38, 'Create', 1); btn(113, 22, 64, 38, 'Feel', 0); btn(195, 21, 92, 40, st.playing ? 'Pause' : 'Play', 2);
    txt('Tempo', 301, 41, '400 13px', '#a9adb6'); knob(353, 41, 110, .27); txt('90 BPM (track)', 475, 41, '600 13px', '#ecebe6'); rr(586, 32, 18, 18, 4, '#7d97ff'); txt('Backing loop', 612, 41, '400 13px', '#ecebe6');
    txt('Re-cock', 26, 93, '400 13px', '#a9adb6'); knob(88, 93, 110, .2); txt('0.25 s', 212, 93, '600 13px', '#ecebe6'); btn(276, 75, 58, 36, 'Mute', 0, 13); btn(747, 76, 103, 34, 'Offline Demo', 1, 13); btn(852, 76, 78, 34, 'Live Bela', 0, 13);
    [['←', 'Kick', 26, 184], ['↑', 'Snare', 94, 124], ['↓', 'Bass', 94, 184], ['→', 'Hi-hat', 162, 184]].forEach(([a, n, x, y], i) => { rr(x, y, 62, 54, 9, '#1b1d21', COLS[i]); txt(a, x + 31, y + 19, '600 18px', '#ecebe6', 'center'); txt(n, x + 31, y + 40, '600 12px', '#ecebe6', 'center'); });
    txt('Arrow keys = joystick. Space plays', 26, 256, '400 12px', '#a9adb6'); txt('or pauses; hold it 2 s to clear.', 26, 273, '400 12px', '#a9adb6');
    txt('One-bar exchange (legacy) · import & export', 258, 135, '400 12px', '#9db0ff');
    btn(250, 159, 58, 34, 'Demo', 1, 13); btn(310, 159, 62, 34, 'Studio', 0, 13); txt('Use the arrows to record · one new note per step each bar.', 384, 176, '400 13px', '#a9adb6');
    for (let s = 0; s < 16; s++) {
      const q = s && s % 4 === 0, x = 328 + s * 38.15 + (q ? 5 : 0), w = q ? 29 : 34, cur = s === st.step;
      txt(s + 1, x + w / 2, 207, '400 11px', cur ? '#ecebe6' : '#8b8f99', 'center');
      for (let v = 0; v < 4; v++) rr(x, 219 + v * 32, w, 28, 5, P[v][s] ? COLS[v] : '#25282d', cur ? '#ecebe6' : null);
    }
    ['Kick ←', 'Snare ↑', 'Bass ↓', 'Hi-hat →'].forEach((n, v) => { rr(246, 228 + v * 32, 10, 10, 3, COLS[v]); txt(n, 262, 233 + v * 32, '600 13px', '#ecebe6'); });
    txt('Pattern', 246, 361, '400 13px', '#a9adb6'); [[298, 68, 'Starter'], [375, 129, 'Four on the floor'], [512, 84, 'Half-time'], [603, 59, 'Clear'], [670, 147, 'Copy as events.csv']].forEach(([x, w, s]) => btn(x, 343, w, 36, s, 0, 13));
    txt("Playing over the team's backing track. Press the arrows to add beats.", 246, 397, '400 13px', '#a9adb6');
    g.setTransform(1, 0, 0, 1, 0, 0); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    stex.needsUpdate = true;
  }
  drawScreen({ step: -1 });
  const speakers = [];
  const mStand = M(0x16171a, { roughness: 0.4, metalness: 0.6 });
  const cone = (r, depth) => { const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(r * (0.25 + 0.75 * t), -depth * (1 - t) * (1 - t))); } return new THREE.LatheGeometry(pts, 32).rotateX(Math.PI / 2); };
  for (const sx of [-1, 1]) {
    const st = node(sx * 1900, 0, WZ + 450, group, -sx * 0.3);
    cyl(30, 30, 1050, mStand, 0, FLOOR + 525, 0, true, st); rbox(320, 20, 320, 6, mStand, 0, FLOOR + 10, 0, true, st); rbox(260, 16, 240, 4, mStand, 0, FLOOR + 1050, 0, true, st);
    const cab = node(0, FLOOR + 1060 + 230, 0, st);
    // a cabinet with a front board that has real holes in it, so the cone sits inside and jumps out on the beat
    const mCab = M(0x17181c, { roughness: 0.5 }); rbox(270, 460, 246, 22, mCab, 0, 0, -27, true, cab);
    const fs = new THREE.Shape(); fs.moveTo(-105, -224); fs.lineTo(105, -224); fs.absarc(105, -200, 24, -Math.PI / 2, 0); fs.absarc(105, 200, 24, 0, Math.PI / 2); fs.absarc(-105, 200, 24, Math.PI / 2, Math.PI); fs.absarc(-105, -200, 24, Math.PI, Math.PI * 1.5);
    for (const [hy, hr] of [[-60, 99], [125, 36]]) { const hole = new THREE.Path(); hole.absarc(0, hy, hr, 0, Math.PI * 2, true); fs.holes.push(hole); }
    mesh(new THREE.ExtrudeGeometry(fs, { depth: 50, bevelEnabled: true, bevelThickness: 5, bevelSize: 4, bevelSegments: 2, curveSegments: 24 }), mCab, 0, 0, 95, cab, true);
    for (const [hy, hr] of [[-60, 99], [125, 36]]) mesh(new THREE.CircleGeometry(hr, 32), M(0x08080a), 0, hy, 97, cab);
    for (let i = 0; i < 6; i++) cyl(4, 4, 4, M(0x8a8d94, { metalness: .9, roughness: .3 }), Math.cos(i * 1.047 + .5) * 109, -60 + Math.sin(i * 1.047 + .5) * 109, 151, false, cab, 6).rotation.x = Math.PI / 2;
    mesh(new THREE.TorusGeometry(98, 7, 10, 40), M(0x2a2b30, { roughness: .5, metalness: .4 }), 0, -60, 151, cab);
    const woofer = mesh(cone(93, 34), M(0xd9a300, { roughness: .62, side: THREE.DoubleSide }), 0, -60, 141, cab);
    // the dust cap and a small lit ring ride on the cone, so they jump with it
    mesh(new THREE.SphereGeometry(27, 24, 10, 0, Math.PI * 2, 0, 1.15).rotateX(Math.PI / 2), M(0x18191c, { roughness: .35, metalness: .3 }), 0, 0, -36, woofer);
    const led = lit('#8a5cf6'); mesh(new THREE.TorusGeometry(33, 2.6, 8, 48), led.mat, 0, 0, -22, woofer); mesh(new THREE.CircleGeometry(3.4, 14), led.mat, 0, 0, -8.6, woofer); glowDisc(led, 82, 0, 0, -12, woofer);
    mesh(new THREE.SphereGeometry(26, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), M(0x2a2b30, { roughness: .25, metalness: .6 }), 0, 125, 150, cab).rotation.x = Math.PI / 2;
    mesh(new THREE.CircleGeometry(5, 12), basic({ color: 0x4cf08a }), 0, -190, 151, cab);
    speakers.push({ cab, woofer, led });
  }

  /* ---------- posters: a wall of music, from Beethoven to Canto-pop ---------- */
  const frameM = M(0x0c0c0d, { roughness: .4, metalness: .3 });
  function poster(w, h, x, y, z, ry, draw, framed = true) {
    const g = node(x, y, z, group, ry);
    const t = canvasTex(512, Math.round(512 * h / w), draw);
    if (framed) { box(w + 40, h + 40, 24, frameM, 0, 0, 12, false, g); mesh(new THREE.PlaneGeometry(w, h), M(0xffffff, { map: t, roughness: .25, metalness: .05 }), 0, 0, 25, g); }
    else { const p = mesh(new THREE.PlaneGeometry(w, h), M(0xffffff, { map: t, roughness: .8 }), 0, 0, 4, g); for (const [tx, ty] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) box(60, 22, 2, M(0xd9cfa8, { roughness: 1, transparent: true, opacity: .8 }), tx * (w / 2 - 20), ty * (h / 2 - 8), 6, false, g).rotation.z = tx * ty * .6; }
    return g;
  }
  const txt = (g, s, x, y, font, col, align = 'center') => { g.font = font; g.fillStyle = col; g.textAlign = align; g.fillText(s, x, y); g.textAlign = 'left'; };
  const POSTERS = {
    classical: (g, w, h) => { g.fillStyle = '#efe6d2'; g.fillRect(0, 0, w, h); for (let i = 0; i < 14; i++) { g.strokeStyle = `rgba(150,110,40,${.25 + i * .04})`; g.lineWidth = 2; g.beginPath(); g.arc(w / 2, h * .42, 30 + i * 14, 0, 7); g.stroke(); } g.fillStyle = '#1c1a17'; g.beginPath(); g.ellipse(w / 2, h * .42, 34, 46, 0, 0, 7); g.fill(); txt(g, 'SYMPHONY', w / 2, h * .78, "700 56px Georgia, serif", '#1c1a17'); txt(g, 'NIGHTS', w / 2, h * .85, "italic 400 40px Georgia, serif", '#8a6a2a'); txt(g, 'Beethoven · Chopin · Debussy', w / 2, h * .92, "400 22px Georgia, serif", '#4a443a'); },
    rap: (g, w, h) => { g.fillStyle = '#f5d000'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; for (let y = 0; y < h * .55; y += 16) for (let x = (y / 16 % 2) * 8; x < w; x += 16) { g.beginPath(); g.arc(x, y, 3 + 4 * (1 - y / (h * .55)), 0, 7); g.fill(); } g.fillRect(w / 2 - 30, h * .2, 60, 150); g.beginPath(); g.arc(w / 2, h * .2, 52, 0, 7); g.fill(); txt(g, 'MIC', w / 2, h * .68, "900 130px Archivo, Impact, sans-serif", '#111'); txt(g, 'CHECK', w / 2, h * .82, "900 110px Archivo, Impact, sans-serif", '#111'); txt(g, 'RAP LIVE · ONE NIGHT ONLY', w / 2, h * .92, "700 24px Archivo, sans-serif", '#111'); },
    hiphop: (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#ff5fa2'); gr.addColorStop(1, '#2f5bff'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.fillRect(w * .18, h * .22, w * .64, h * .24); g.fillStyle = '#f2f2ee'; for (const cx of [w * .33, w * .67]) { g.beginPath(); g.arc(cx, h * .34, 52, 0, 7); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(cx, h * .34, 24, 0, 7); g.fill(); g.fillStyle = '#f2f2ee'; } g.fillRect(w * .3, h * .16, w * .4, 14); txt(g, 'BOOM', w / 2, h * .66, "900 118px Archivo, Impact, sans-serif", '#fff'); txt(g, 'BAP', w / 2, h * .8, "900 118px Archivo, Impact, sans-serif", '#111'); txt(g, 'HIP-HOP BLOCK PARTY · 90 BPM', w / 2, h * .92, "700 22px Archivo, sans-serif", '#fff'); },
    pop: (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2b0b3f'); gr.addColorStop(1, '#ff4fa0'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd1ec'; g.beginPath(); const cx = w / 2, cy = h * .36, s = 120; g.moveTo(cx, cy + s * .9); g.bezierCurveTo(cx - s * 1.6, cy - s * .2, cx - s * .6, cy - s * 1.2, cx, cy - s * .35); g.bezierCurveTo(cx + s * .6, cy - s * 1.2, cx + s * 1.6, cy - s * .2, cx, cy + s * .9); g.fill(); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,255,255,${rnd()})`; g.fillRect(rnd() * w, rnd() * h * .6, 3, 3); } txt(g, 'NEON', w / 2, h * .72, "800 110px 'Space Grotesk', sans-serif", '#fff'); txt(g, 'HEART', w / 2, h * .84, "800 92px 'Space Grotesk', sans-serif", '#ffd1ec'); txt(g, 'POP · WORLD TOUR', w / 2, h * .93, "600 24px 'Space Grotesk', sans-serif", '#fff'); },
    canto: (g, w, h) => { g.fillStyle = '#7a0d12'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f3c14b'; g.lineWidth = 6; g.strokeRect(22, 22, w - 44, h - 44); for (let i = 0; i < 9; i++) { g.strokeStyle = ['#ff4f9a', '#4fd6ff', '#f3c14b'][i % 3]; g.globalAlpha = .7; g.lineWidth = 4; g.beginPath(); g.moveTo(40, h * .52 - i * 12); g.lineTo(w - 40, h * .52 - i * 12); g.stroke(); } g.globalAlpha = 1; txt(g, '廣東歌', w / 2, h * .3, `900 120px ${HAN}`, '#f3c14b'); txt(g, '之夜', w / 2, h * .44, `900 90px ${HAN}`, '#ffe9b0'); txt(g, 'CANTOPOP', w / 2, h * .68, "900 84px Archivo, Impact, sans-serif", '#fff'); txt(g, 'NIGHT', w / 2, h * .79, "900 84px Archivo, Impact, sans-serif", '#ff4f9a'); txt(g, '香港 · HONG KONG', w / 2, h * .9, `700 26px ${HAN}`, '#f3c14b'); },
    jazz: (g, w, h) => { g.fillStyle = '#123a6b'; g.fillRect(0, 0, w, h); g.fillStyle = '#e9e2cf'; g.beginPath(); g.arc(w * .62, h * .3, 110, 0, 7); g.fill(); g.fillStyle = '#0b1526'; g.save(); g.translate(w * .4, h * .42); g.rotate(-.5); g.fillRect(-14, -170, 28, 300); g.beginPath(); g.ellipse(0, 150, 60, 34, 0, 0, 7); g.fill(); g.restore(); txt(g, 'LATE', 40, h * .72, "italic 700 92px Georgia, serif", '#e9e2cf', 'left'); txt(g, 'SET', 40, h * .83, "italic 700 92px Georgia, serif", '#f0a20b', 'left'); txt(g, 'JAZZ TRIO · AT MIDNIGHT', 40, h * .92, "600 22px Inter, sans-serif", '#e9e2cf', 'left'); },
    rock: (g, w, h) => { g.fillStyle = '#0d0d0d'; g.fillRect(0, 0, w, h); g.fillStyle = '#e5484d'; g.beginPath(); g.moveTo(w * .55, h * .06); g.lineTo(w * .3, h * .38); g.lineTo(w * .5, h * .38); g.lineTo(w * .38, h * .6); g.lineTo(w * .72, h * .28); g.lineTo(w * .52, h * .28); g.closePath(); g.fill(); txt(g, 'AMPLI', w / 2, h * .74, "900 116px Archivo, Impact, sans-serif", '#f2f2ee'); txt(g, 'FIED', w / 2, h * .86, "900 116px Archivo, Impact, sans-serif", '#e5484d'); txt(g, 'ROCK · LOUD SINCE 1969', w / 2, h * .94, "700 22px Archivo, sans-serif", '#999'); },
    electronic: (g, w, h) => { g.fillStyle = '#0a0a0f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 18; i++) { g.strokeStyle = `hsl(${170 + i * 6},90%,${40 + i * 2}%)`; g.lineWidth = 3; g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * .12 + i * 18 + Math.sin(x / 40 + i * .6) * 20); g.stroke(); } txt(g, 'WARE', 40, h * .7, "800 120px 'Space Grotesk', sans-serif", '#12e5b0', 'left'); txt(g, 'HOUSE', 40, h * .82, "800 120px 'Space Grotesk', sans-serif", '#fff', 'left'); txt(g, '128 BPM · ALL NIGHT', 40, h * .92, "600 24px 'Space Grotesk', sans-serif", '#12e5b0', 'left'); },
  };
  const PH = 840, PW = 600;
  poster(PW, PH, -WX + 14, 1650, -440, Math.PI / 2, POSTERS.classical);
  poster(PW, PH, -WX + 14, 1650, 230, Math.PI / 2, POSTERS.canto, false);
  poster(PW, PH, WX - 14, 1650, -280, -Math.PI / 2, POSTERS.rap, false);
  poster(PW, PH, WX - 14, 1650, 2950, -Math.PI / 2, POSTERS.rock);
  poster(PW, PH, -2600, 1650, FZ - 4, Math.PI, POSTERS.pop);
  poster(PW, PH, -1500, 1650, FZ - 4, Math.PI, POSTERS.jazz, false);
  poster(PW, PH, 1950, 1650, FZ - 4, Math.PI, POSTERS.hiphop);
  poster(PW, PH, 2850, 1650, FZ - 4, Math.PI, POSTERS.electronic, false);

  /* ---------- blueprints of the machine, pinned up on the back wall (line art rendered from the Blender files) ---------- */
  const bpImgs = {};
  const bpImg = name => bpImgs[name] || (bpImgs[name] = (() => { const im = new Image(); im.src = bpBase + name + '.png'; return im; })());
  function blueprint(w, h, x, y, z, ry, sheet) {
    const g = node(x, y, z, group, ry);
    const t = canvasTex(1600, Math.round(1600 * h / w), (c, W, H) => {
      c.fillStyle = '#173a6e'; c.fillRect(0, 0, W, H);
      c.strokeStyle = 'rgba(255,255,255,.06)'; c.lineWidth = 1; for (let i = 0; i < W; i += 40) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, H); c.stroke(); } for (let i = 0; i < H; i += 40) { c.beginPath(); c.moveTo(0, i); c.lineTo(W, i); c.stroke(); }
      c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 3; c.strokeRect(30, 30, W - 60, H - 60); c.lineWidth = 1.5; c.strokeRect(42, 42, W - 84, H - 84);
      const tbW = 560, tbH = 150, tbX = W - 42 - tbW, tbY = H - 42 - tbH;
      for (const [im, bx, by, bw, bh] of sheet.views(W, H, tbY)) {
        const img = bpImg(im); if (!img.complete || !img.naturalWidth) continue;
        const k = Math.min(bw / img.naturalWidth, bh / img.naturalHeight), dw = img.naturalWidth * k, dh = img.naturalHeight * k;
        c.globalAlpha = .92; c.drawImage(img, bx + (bw - dw) / 2, by + (bh - dh) / 2, dw, dh); c.globalAlpha = 1;
      }
      c.fillStyle = '#173a6e'; c.fillRect(tbX, tbY, tbW, tbH); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2; c.strokeRect(tbX, tbY, tbW, tbH);
      c.beginPath(); c.moveTo(tbX, tbY + 56); c.lineTo(tbX + tbW, tbY + 56); c.moveTo(tbX, tbY + 104); c.lineTo(tbX + tbW, tbY + 104); c.moveTo(tbX + 300, tbY + 56); c.lineTo(tbX + 300, tbY + tbH); c.stroke();
      c.fillStyle = '#fff'; c.font = "700 30px 'JetBrains Mono', 'Space Grotesk', monospace"; c.fillText('PULSYNC · ' + sheet.title, tbX + 14, tbY + 38);
      c.font = "500 20px 'JetBrains Mono', monospace"; c.fillStyle = 'rgba(255,255,255,.85)';
      c.fillText('DRAWN  F. SOO-HOO', tbX + 14, tbY + 88); c.fillText('SHEET ' + sheet.no, tbX + 314, tbY + 88);
      c.fillText('SCALE  NTS', tbX + 14, tbY + 136); c.fillText('17 DEC 2026', tbX + 314, tbY + 136);
      c.font = "500 19px 'JetBrains Mono', monospace"; c.fillStyle = 'rgba(255,255,255,.8)';
      sheet.notes.forEach((n, i) => c.fillText(n, 62, H - 62 - (sheet.notes.length - 1 - i) * 28));
    });
    Object.values(sheet.views(1, 1, 1)).forEach(v => { const im = bpImg(v[0]); im.addEventListener('load', t.userData.redraw); });
    mesh(new THREE.PlaneGeometry(w, h), M(0xffffff, { map: t, roughness: .7 }), 0, 0, 3, g);
    for (const [px, py] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) mesh(new THREE.SphereGeometry(11, 10, 8), M(COLS[(px + 1 + py + 1) % 4], { roughness: .35 }), px * (w / 2 - 25), py * (h / 2 - 25), 10, g);
    return g;
  }
  blueprint(1150, 813, -2350, 1500, WZ + 4, 0, { title: 'LAUNCHER, RACK + PINION', no: '1 / 3',
    views: (W, H, tbY) => [['launcher-assembled', 60, 60, W * .45, tbY - 80], ['launcher-exploded', W * .5, 60, W * .46, H - 120]],
    notes: ['1  PLUNGER RACK m1', '2  PINION m1 22T, 4 TEETH CUT', '3  SPRING 8 x 50', '4  TT GEAR MOTOR + MOTOR BOX', '5  LIMIT SWITCH', 'STROKE 12.6 mm'] });
  blueprint(600, 849, 2100, 1500, WZ + 4, 0, { title: 'EXPLODED', no: '2 / 3',
    views: (W, H, tbY) => [['product-exploded', 60, 60, W - 120, tbY - 90]],
    notes: ['LID v2, MDF 6 · TUBES x4 OD 50.5', 'L1 SHELF 6.5 · L0 BASE 8.5', 'BASE 401.5 x 210'] });
  blueprint(600, 849, 2800, 1500, WZ + 4, 0, { title: 'HAPTIC MODULE', no: '3 / 3',
    views: (W, H, tbY) => [['haptic-exploded', 60, 60, W - 120, tbY - 90]],
    notes: ['PAD v2 + CLOTH · SPEAKER 50 mm', 'SOLENOIDS x3 JF-0530B', 'PRINTED HAPTIC BOX'] });

  /* ---------- right wall: whiteboard you can draw on ---------- */
  const RX = WX - 20;
  const BOARD_BG = '#f1f1ec';
  const sketch = canvasTex(1400, 800, (g, w, h) => {
    g.fillStyle = BOARD_BG; g.fillRect(0, 0, w, h); g.lineCap = 'round'; g.lineJoin = 'round';
    const pen = (c, lw = 5) => { g.strokeStyle = c; g.fillStyle = c; g.lineWidth = lw; };
    const wob = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x + (rnd() - .5) * 3, y + (rnd() - .5) * 3) : g.moveTo(x, y)); g.stroke(); };
    pen('#1b3a8a'); g.font = `700 54px ${SG}`; g.fillText('PULSYNC v3', 60, 90); pen('#1b3a8a', 3); wob([[60, 108], [440, 112]]);
    pen('#222', 5); wob([[160, 160], [160, 520]]); wob([[230, 160], [230, 520]]); g.beginPath(); g.arc(195, 300, 30, 0, 7); g.stroke();
    wob([[175, 520], [175, 700]]); wob([[215, 520], [215, 700]]); for (let y = 530; y < 690; y += 20) wob([[215, y], [235, y + 10]]);
    g.beginPath(); g.arc(285, 610, 48, 0, 7); g.stroke();
    for (let a = 0; a < 6.28; a += .52) wob([[285 + Math.cos(a) * 48, 610 + Math.sin(a) * 48], [285 + Math.cos(a) * 62, 610 + Math.sin(a) * 62]]);
    pen('#e5484d', 4); wob([[340, 600], [470, 560]]); g.font = `500 34px ${SG}`; g.fillText('pinion cocks', 380, 540);
    wob([[110, 300], [40, 240]]); g.fillText('ball', 20, 225);
    pen('#12a58a', 4); g.fillText('spring!', 60, 760); wob([[150, 740], [170, 690]]);
    pen('#222', 3); const P = pattern();
    for (let v = 0; v < 4; v++) for (let s = 0; s < 16; s++) { const x = 620 + s * 44, y = 200 + v * 54; g.strokeRect(x, y, 36, 42); if (P[v][s]) { g.fillStyle = COLS[v]; g.fillRect(x + 4, y + 4, 28, 34); } }
    pen('#1b3a8a'); g.font = `600 36px ${SG}`; g.fillText('16 steps · 90 BPM · 4 voices', 620, 180);
    pen('#8a5cf6'); g.font = `500 32px ${SG}`; g.fillText('bass = 180 Hz into the palm', 620, 470);
    pen('#f0a20b'); g.fillText('tap ≤ 50 ms or it sticks', 620, 520);
    pen('#e5484d', 4); g.beginPath(); g.ellipse(990, 660, 300, 70, 0, 0, 7); g.stroke();
    pen('#e5484d'); g.font = `700 38px ${SG}`; g.fillText('DEMO DAY: does it FEEL like music?', 720, 673);
  });
  const wb = new THREE.Group(); wb.position.set(RX - 30, 1180, 1450); wb.rotation.y = -Math.PI / 2; group.add(wb);
  const mAluB = M(0xbfc2c8, { metalness: .6, roughness: .3 });
  box(2300, 1340, 30, mAluB, 0, 0, -10, false, wb);
  const boardSheet = mesh(new THREE.PlaneGeometry(2240, 1280), M(0xffffff, { map: sketch, roughness: 0.3 }), 0, 0, 7, wb);
  box(2200, 30, 80, mAluB, 0, -680, 30, false, wb);
  const markers = [['#1b3a8a', 0x1b3a8a, -560], ['#e5484d', 0xe5484d, -470], ['#12a58a', 0x12a58a, -380], ['#222222', 0x222222, -290]].map(([css, c, x]) => {
    const g = node(x, -650, 45, wb); const b = cyl(13, 13, 120, M(0xf2f2ee, { roughness: .4 }), 0, 0, 0, false, g, 12); b.rotation.z = Math.PI / 2;
    const cap = cyl(14, 14, 40, M(c, { roughness: .4 }), -70, 0, 0, false, g, 12); cap.rotation.z = Math.PI / 2;
    return { obj: g, color: css, base: g.position.clone() };
  });
  const eraser = node(-120, -640, 45, wb);
  rbox(130, 40, 55, 8, M(0x2a2c31, { roughness: .8 }), 0, 0, 0, false, eraser); box(126, 12, 50, M(0xd8d0bd, { roughness: 1 }), 0, -24, 0, false, eraser);
  const board = { sheet: boardSheet, tex: sketch, canvas: sketch.userData.canvas, ctx: sketch.userData.ctx, bg: BOARD_BG, markers, eraser, group: wb, w: 2240, h: 1280 };

  /* ---------- rug, cables, plant ---------- */
  const rug = canvasTex(1024, 768, (g, w, h) => {
    const n = 6, m = 4, tw = w / n, th = h / m;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      g.fillStyle = (i + j) % 2 === 0 ? '#1d1d20' : '#34343a'; g.fillRect(i * tw, j * th, tw, th);
      for (let k = 0; k < 700; k++) { g.fillStyle = `rgba(${rnd() < .5 ? '255,255,255' : '0,0,0'},${rnd() * .1})`; g.fillRect(i * tw + rnd() * tw, j * th + rnd() * th, 2, 6); }
    }
  });
  mesh(new THREE.BoxGeometry(3600, 10, 2600), M(0xffffff, { map: rug, roughness: 1 }), -200, FLOOR + 5, 1800);
  const mCable = M(0x0e0e10, { roughness: 0.6 });
  const cable = (pts, r = 9, parent = group) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 40, r, 8), mCable, 0, 0, 0, parent);
  cable([[300, TOP - 30, -500], [400, -300, -600], [600, FLOOR + 14, -700], [1900, FLOOR + 14, -700], [1900, FLOOR + 14, WZ + 450]]);
  cable([[-200, TOP - 30, -520], [-300, -400, -640], [-700, FLOOR + 14, -720], [-1900, FLOOR + 14, -700], [-1900, FLOOR + 14, WZ + 450]]);
  cable([[1400, FLOOR + 300, WZ + 10], [1300, FLOOR + 12, WZ + 120], [900, FLOOR + 12, -400], [700, TOP - 30, -400]], 6);
  seed = 321;
  const plant = new THREE.Group(); plant.position.set(-2750, FLOOR, 2800); group.add(plant);
  const pot = new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(200, 0), new THREE.Vector2(240, 80), new THREE.Vector2(265, 560), new THREE.Vector2(250, 560), new THREE.Vector2(240, 520), new THREE.Vector2(0, 520)], 32);
  mesh(pot, M(0x2a2826, { roughness: .9 }), 0, 0, 0, plant, true);
  const mLeaf = M(0x2a5232, { roughness: .6, side: THREE.DoubleSide });
  for (let i = 0; i < 16; i++) {
    const stem = new THREE.Group(); stem.position.y = 540; stem.rotation.set((rnd() - .5) * 1.2, rnd() * 6.28, (rnd() - .5) * 1.2); plant.add(stem);
    cyl(8, 10, 700 + rnd() * 500, M(0x3d5a2e), 0, 400, 0, false, stem, 6);
    const leaf = mesh(new THREE.SphereGeometry(170, 14, 8), mLeaf, 0, 800 + rnd() * 400, 0, stem, true); leaf.scale.set(1, .12, .5); leaf.rotation.z = rnd();
    // keep every leaf inside the walls (they used to come out into the corridor)
    const bb = new THREE.Box3();
    for (let k = 0; k < 24; k++) { plant.updateMatrixWorld(true); bb.setFromObject(leaf); if (bb.max.z < FZ - 60 && bb.min.x > -WX + 60) break; stem.rotation.x *= .8; stem.rotation.z *= .8; }
  }

  /* ---------- the chair, pushed back from the desk ---------- */
  const chair = node(720, FLOOR, 1050, group, 0.55);
  const mChairB = M(0x141416, { roughness: 0.7 }), mChairC = M(0x1d1e22, { roughness: 0.9 });
  for (let i = 0; i < 5; i++) { const arm = node(0, 70, 0, chair, i * 1.2566); box(330, 30, 50, mChairB, 165, 0, 0, true, arm); cyl(26, 26, 40, mChairB, 320, -30, 0, true, arm, 12).rotation.x = Math.PI / 2; }
  cyl(28, 28, 380, M(0x8d9098, { metalness: .9, roughness: .25 }), 0, 270, 0, true, chair, 14);
  rbox(540, 90, 520, 36, mChairC, 0, 500, 0, true, chair);
  rbox(500, 820, 110, 50, mChairC, 0, 960, 250, true, chair).rotation.x = -0.14;
  rbox(300, 120, 60, 26, mChairB, 0, 1320, 300, true, chair).rotation.x = -0.14;
  for (const sx of [-1, 1]) { box(40, 220, 40, mChairB, sx * 290, 600, 40, true, chair); rbox(70, 30, 280, 12, mChairB, sx * 290, 720, 20, true, chair); }

  /* ---------- instruments: every one of them plays ---------- */
  const instruments = [];   // { obj, name, voice?, kind }
  const mChrome = M(0xd0d3d8, { metalness: .95, roughness: .18 });
  const mBrass = M(0xc9a24a, { metalness: .9, roughness: .28 });
  const mHead = M(0xf2f1ec, { roughness: .55 });
  const mSteel = M(0x2a2c31, { roughness: 0.45, metalness: 0.7 });
  const tripod = (h, parent, x = 0, z = 0) => { cyl(10, 12, h, mChrome, x, h / 2, z, true, parent, 10); for (let i = 0; i < 3; i++) { const a = i * 2.09; const l = cyl(6, 6, 280, mChrome, x + Math.cos(a) * 95, 70, z + Math.sin(a) * 95, true, parent, 6); l.rotation.set(Math.sin(a) * .9, 0, -Math.cos(a) * .9); } };
  const cymbal = (r) => new THREE.LatheGeometry([new THREE.Vector2(0, 14), new THREE.Vector2(r * 0.16, 12), new THREE.Vector2(r * 0.2, 5), new THREE.Vector2(r, -8), new THREE.Vector2(r, -10), new THREE.Vector2(r * 0.2, 3), new THREE.Vector2(0, 10)], 48);
  // drum kit in the back-right of the room, facing the big screen; shells in the PULSYNC voice colours
  const kit = node(1980, FLOOR, 880, group, -2.12); // turned so that from the stool you look over the drums at the screen
  const kickHead = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#111215'; g.beginPath(); g.arc(256, 256, 256, 0, 7); g.fill(); g.font = `700 92px ${SG}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const gr = g.createLinearGradient(60, 0, 452, 0); COLS.forEach((c, i) => gr.addColorStop(i / 3, c)); g.fillStyle = gr; g.fillText('PULSYNC', 256, 256); g.strokeStyle = '#2a2b30'; g.lineWidth = 14; g.beginPath(); g.arc(256, 256, 240, 0, 7); g.stroke(); });
  const lugs = (parent, r, d, n, axis) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; box(14, axis === 'z' ? 14 : d * 0.5, axis === 'z' ? d * 0.5 : 14, mChrome, Math.cos(a) * (r + 6), axis === 'z' ? Math.sin(a) * (r + 6) : 0, axis === 'z' ? 0 : Math.sin(a) * (r + 6), false, parent); } };
  const kick = node(0, 290, 0, kit);
  mesh(new THREE.CylinderGeometry(280, 280, 420, 48, 1, true).rotateX(Math.PI / 2), M(COLS[0], { roughness: .25, metalness: .3, side: THREE.DoubleSide }), 0, 0, 0, kick, true);
  mesh(new THREE.CircleGeometry(276, 48), M(0xffffff, { map: kickHead, roughness: .5 }), 0, 0, 211, kick);
  mesh(new THREE.CircleGeometry(276, 48), mHead, 0, 0, -211, kick).rotation.y = Math.PI;
  for (const z of [210, -210]) mesh(new THREE.TorusGeometry(284, 12, 8, 48), mChrome, 0, 0, z, kick);
  lugs(kick, 280, 420, 10, 'z');
  instruments.push({ obj: kick, name: 'Kick drum', voice: 0, kind: 'drum' });
  const drum = (r, d, col, x, y, z, rx = 0, parent = kit) => { const g = node(x, y, z, parent); g.rotation.x = rx; mesh(new THREE.CylinderGeometry(r, r, d, 40), M(col, { roughness: .25, metalness: .3 }), 0, 0, 0, g, true); mesh(new THREE.CylinderGeometry(r - 3, r - 3, 2, 40), mHead, 0, d / 2 + 1, 0, g); for (const yy of [d / 2, -d / 2]) mesh(new THREE.TorusGeometry(r + 3, 6, 6, 40), mChrome, 0, yy, 0, g).rotation.x = Math.PI / 2; lugs(g, r, d, 8, 'y'); return g; };
  const snare = node(420, 0, -280, kit); tripod(560, snare); drum(180, 140, COLS[1], 0, 620, 0, 0.12, snare);
  instruments.push({ obj: snare, name: 'Snare', voice: 1, kind: 'drum' });
  const toms = node(0, 0, 0, kit);
  drum(150, 170, COLS[2], 150, 700, -60, 0.35, toms); drum(170, 190, COLS[2], -160, 710, -60, 0.35, toms);
  const floorTom = node(-460, 0, -300, kit);
  for (let i = 0; i < 3; i++) { const a = i * 2.09; cyl(8, 8, 480, mChrome, Math.cos(a) * 200, 240, Math.sin(a) * 200, false, floorTom, 6); }
  drum(220, 300, COLS[2], 0, 360, 0, 0, floorTom);
  instruments.push({ obj: toms, name: 'Toms', voice: 2, kind: 'drum' }, { obj: floorTom, name: 'Floor tom', voice: 2, kind: 'drum' });
  const hat = node(700, 0, -80, kit); tripod(900, hat);
  mesh(cymbal(180), mBrass, 0, 905, 0, hat, true); mesh(cymbal(180), mBrass, 0, 925, 0, hat, true).rotation.x = Math.PI;
  cyl(18, 18, 10, M(COLS[3]), 0, 945, 0, false, hat, 12);
  instruments.push({ obj: hat, name: 'Hi-hat', voice: 3, kind: 'drum' });
  const crash = node(380, 0, 250, kit); tripod(1250, crash);
  mesh(cymbal(240), mBrass, 0, 1260, 0, crash, true).rotation.x = -0.35;
  const ride = node(-420, 0, 180, kit); tripod(1150, ride);
  mesh(cymbal(270), mBrass, 0, 1160, 0, ride, true).rotation.x = -0.3;
  instruments.push({ obj: crash, name: 'Crash', voice: 3, kind: 'drum' }, { obj: ride, name: 'Ride', voice: 3, kind: 'drum' });
  const throne = node(-20, 0, -640, kit); tripod(480, throne); rbox(360, 90, 360, 40, M(0x18191d, { roughness: .8 }), 0, 520, 0, true, throne);
  const sticks = node(380, 700, -260, kit);
  for (let i = 0; i < 2; i++) cyl(7, 7, 400, M(0xe8d2a8), i * 22, 0, 0, false, sticks, 6).rotation.set(Math.PI / 2, 0, 0.5 + i * .2);
  kit.updateMatrixWorld(true);
  const drumSeat = new THREE.Vector3(0, 1430, -1270).applyMatrix4(kit.matrixWorld);
  const drumLook = new THREE.Vector3(-165, 1270, 0).applyMatrix4(kit.matrixWorld);
  // amp stack in the back-right corner
  const grille = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#16171a'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 4) for (let x = (y / 4) % 2 * 2; x < w; x += 4) { g.fillStyle = `rgba(255,255,255,${.05 + rnd() * .05})`; g.fillRect(x, y, 2, 2); } });
  const stack = node(2900, FLOOR, WZ + 330, group, -0.6);
  rbox(760, 760, 360, 14, M(0x18191c, { roughness: .8 }), 0, 380, 0, true, stack);
  mesh(new THREE.PlaneGeometry(680, 680), M(0xffffff, { map: grille, roughness: 1 }), 0, 380, 181, stack);
  rbox(760, 280, 320, 14, M(0x18191c, { roughness: .8 }), 0, 900, -10, true, stack);
  box(700, 90, 6, M(0xc9a24a, { metalness: .8, roughness: .3 }), 0, 870, 151, false, stack);
  for (let i = 0; i < 8; i++) cyl(14, 14, 18, M(0x111111, { roughness: .4 }), -300 + i * 70, 870, 160, false, stack, 16).rotation.x = Math.PI / 2;
  const stackLed = mesh(new THREE.CircleGeometry(9, 12), basic({ color: 0x331111 }), 300, 975, 152, stack);
  mesh(new THREE.PlaneGeometry(560, 100), M(0xffffff, { map: grille, roughness: 1 }), -60, 975, 151, stack);
  instruments.push({ obj: stack, name: 'Amp', kind: 'amp', led: stackLed });
  // front-right corner: guitar on a stand, tweed combo, pedalboard
  const gStand = node(2550, FLOOR, 2950, group, -2.3);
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
  instruments.push({ obj: gStand, name: 'Guitar', kind: 'guitar' });
  gStand.updateMatrixWorld(true);
  const guitarView = { p: new THREE.Vector3(-300, 1450, 2300).applyMatrix4(gStand.matrixWorld), t: new THREE.Vector3(-250, 620, -150).applyMatrix4(gStand.matrixWorld) };
  const tweed = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#b89a5e'; g.fillRect(0, 0, w, h); for (let i = -h; i < w; i += 6) { g.strokeStyle = `rgba(70,45,15,${.25 + rnd() * .2})`; g.lineWidth = 2; g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); } noise(g, w, h, 2000, .08); }, [3, 3]);
  const combo = node(2950, FLOOR, 2200, group, -Math.PI / 2 - 0.25);
  rbox(620, 520, 280, 16, M(0xffffff, { map: tweed, roughness: .9 }), 0, 260, 0, true, combo);
  mesh(new THREE.PlaneGeometry(540, 330), M(0x4a321c, { roughness: 1 }), 0, 220, 141, combo);
  box(560, 70, 6, M(0x4a321c, { roughness: .6 }), 0, 445, 141, false, combo);
  for (let i = 0; i < 6; i++) cyl(12, 12, 14, M(0xe8e4d8, { roughness: .4 }), -200 + i * 70, 445, 148, false, combo, 14).rotation.x = Math.PI / 2;
  const comboLed = mesh(new THREE.CircleGeometry(8, 12), basic({ color: 0x331111 }), 240, 445, 149, combo);
  rbox(200, 30, 40, 14, M(0x2a1a0c, { roughness: .6 }), 0, 535, 0, true, combo);
  instruments.push({ obj: combo, name: 'Combo amp', kind: 'amp', led: comboLed });
  const pedals = node(2300, FLOOR, 2450, group, -2.0);
  rbox(760, 40, 320, 8, M(0x1a1a1c, { roughness: .7 }), 0, 20, 0, true, pedals);
  const pedalList = [];
  [['#e5484d', 'Drive'], ['#f0a20b', 'Delay'], ['#12a58a', 'Chorus'], ['#8a5cf6', 'Octave'], ['#3e7bd6', 'Reverb'], ['#f2f1ec', 'Tuner'], ['#e5484d', 'Fuzz'], ['#2fbf71', 'Boost']].forEach(([c, nm], i) => {
    const p = node(-300 + (i % 4) * 200, 40, i < 4 ? -70 : 80, pedals);
    rbox(130, 55, 110, 8, M(c, { roughness: .4, metalness: .3 }), 0, 28, 0, true, p);
    cyl(10, 10, 16, mChrome, 0, 62, 30, false, p, 12); for (let k = 0; k < 2; k++) cyl(10, 10, 12, M(0x111111), -30 + k * 60, 60, -25, false, p, 12);
    const led = mesh(new THREE.CircleGeometry(6, 10), basic({ color: 0x220808 }), 40, 57, -40, p); led.rotation.x = -Math.PI / 2;
    const ped = { obj: p, name: nm + ' pedal', kind: 'pedal', fx: nm.toLowerCase(), led, on: false }; pedalList.push(ped); instruments.push(ped);
  });
  // keyboards on a two-tier stand against the left wall
  const keys = node(-2900, FLOOR, -50, group, Math.PI / 2);
  for (const sx of [-1, 1]) { const leg = box(40, 1100, 40, mSteel, sx * 520, 520, 0, true, keys); leg.rotation.x = 0.12; box(40, 30, 520, mSteel, sx * 520, 15, 0, true, keys); }
  box(1100, 30, 30, mSteel, 0, 700, 40, true, keys); box(1100, 30, 30, mSteel, 0, 1020, -80, true, keys);
  const keyTex = (n) => canvasTex(1024, 160, (g, w, h) => { g.fillStyle = '#f5f4ef'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a9a8a0'; g.lineWidth = 2; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * w / n, 0); g.lineTo(i * w / n, h); g.stroke(); } g.fillStyle = '#111'; for (let i = 0; i < n; i++) { const k = i % 7; if (k === 2 || k === 6) continue; g.fillRect((i + 1) * w / n - w / n * 0.3, 0, w / n * 0.6, h * .6); } });
  const synth = node(0, 760, 40, keys); synth.rotation.x = -0.12;
  rbox(1000, 90, 360, 10, M(0x18191d, { roughness: .45 }), 0, 0, 0, true, synth);
  for (const sx of [-1, 1]) rbox(40, 130, 380, 10, M(0x6b3e1f, { roughness: .5 }), sx * 520, 10, 0, true, synth);
  const synthKeys = mesh(new THREE.PlaneGeometry(900, 150), M(0xffffff, { map: keyTex(36), roughness: .5 }), 0, 47, 80, synth); synthKeys.rotation.x = -Math.PI / 2;
  for (let i = 0; i < 14; i++) cyl(14, 14, 18, M(i % 5 ? 0x2a2b30 : COLS[i % 4], { roughness: .4 }), -420 + i * 62, 52, -110, false, synth, 12);
  const piano = node(0, 1090, -80, keys); piano.rotation.x = -0.2;
  rbox(1300, 110, 340, 12, M(0x101113, { roughness: .35 }), 0, 0, 0, true, piano);
  const pianoKeys = mesh(new THREE.PlaneGeometry(1220, 150), M(0xffffff, { map: keyTex(52), roughness: .5 }), 0, 57, 70, piano); pianoKeys.rotation.x = -Math.PI / 2;
  instruments.push({ obj: keys, name: 'Keyboards', kind: 'keys' });
  keys.updateMatrixWorld(true);
  const keysView = { p: new THREE.Vector3(0, 1900, 900).applyMatrix4(keys.matrixWorld), t: new THREE.Vector3(0, 880, 0).applyMatrix4(keys.matrixWorld) };
  const keyboards = [{ mesh: pianoKeys, n: 52, base: 36, kind: 'piano' }, { mesh: synthKeys, n: 36, base: 48, kind: 'synth' }];
  // a mic on a stand next to the keys
  const mic = node(-2600, 0, 900);
  cyl(10, 12, 1500, mStand, 0, FLOOR + 750, 0, false, mic, 10);
  for (let i = 0; i < 3; i++) { const a = i * 2.09; const l = cyl(7, 7, 300, mStand, Math.cos(a) * 110, FLOOR + 70, Math.sin(a) * 110, false, mic, 8); l.rotation.set(Math.sin(a) * 1.0, 0, -Math.cos(a) * 1.0); }
  mesh(new THREE.SphereGeometry(48, 20, 14), M(0x2a2b30, { roughness: .35, metalness: .7 }), 0, FLOOR + 1560, 0, mic, true).scale.set(1, 1.4, 1);
  instruments.push({ obj: mic, name: 'Mic', kind: 'mic' });

  /* ---------- on the desk ---------- */
  const on = (x, z, ry = 0) => node(x, TOP, z, group, ry);
  // laptop running the session (drawDaw)
  const lapCanvas = document.createElement('canvas'); lapCanvas.width = 640; lapCanvas.height = 400;
  const lapTex = srgb(new THREE.CanvasTexture(lapCanvas));
  const lap = on(1080, -380, -0.35); const mAlu = M(0x9da1a8, { roughness: 0.3, metalness: 0.85 });
  rbox(330, 14, 230, 4, mAlu, 0, 7, 0, true, lap);
  box(290, 2, 110, M(0x222326, { roughness: .7 }), 0, 15, -30, false, lap);
  const lid = new THREE.Group(); lid.position.set(0, 14, -115); lid.rotation.x = -0.28; lap.add(lid);
  rbox(330, 220, 8, 3, mAlu, 0, 110, 0, true, lid);
  const lapScreen = mesh(new THREE.PlaneGeometry(310, 194), basic({ map: lapTex }), 0, 112, 4.5, lid); lapScreen.receiveShadow = false;
  // The laptop shows the top of the write-up, drawn where the real page puts it, and its lid takes the shape of the
  // window: scrolling in, the page on this screen grows into the page in front of you without changing shape.
  // On an upright phone the page stands in the middle of a normal wide screen.
  const lapPage = { w: 310, h: 194, hw: 155, hh: 97 }; // the page on the screen: size in mm, and half sizes in the screen's own units
  let lapSize = [1280, 800];
  function drawLap() {
    const [cw, ch] = lapSize, S = 310 / (194 * lid.scale.y), W = 1280, H = Math.round(1280 / S);
    if (lapCanvas.width !== W || lapCanvas.height !== H) { lapCanvas.width = W; lapCanvas.height = H; lapTex.dispose(); }
    const g = lapCanvas.getContext('2d'), IN = "Inter, 'Segoe UI', sans-serif", clamp = (a, v, b) => Math.min(b, Math.max(a, v));
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#050608'; g.fillRect(0, 0, W, H);
    const pw = W * lapPage.w / 310, ph = pw * ch / cw, z = pw / cw;
    g.save(); g.beginPath(); g.rect((W - pw) / 2, (H - ph) / 2, pw, ph); g.clip(); g.translate((W - pw) / 2, (H - ph) / 2); g.scale(z, z);
    g.fillStyle = '#0b0c0f'; g.fillRect(0, 0, cw, ch);
    // section links
    g.font = `500 13px ${IN}`; const names = ['Introduction', 'How to play', 'How it works', 'Wiring', 'Build', 'Team'], pos = []; let x = 12, y = 8;
    for (const n of names) { const w = g.measureText(n).width + 20; if (x + w > cw - 12) { x = 12; y += 30; } pos.push([n, x + 10, y + 18]); x += w + 4; }
    const bar = y + 35; g.fillStyle = '#101116'; g.fillRect(0, 0, cw, bar); g.fillStyle = '#1d1f25'; g.fillRect(0, bar - 1, cw, 1);
    g.fillStyle = '#a9adb6'; pos.forEach(([n, a, b]) => g.fillText(n, a, b));
    const wrap = (txt, x0, y0, w, lh, font, col, colour = {}) => { g.font = font; let x = x0, y = y0; for (const word of txt.split(' ')) { const ww = g.measureText(word).width; if (x + ww > x0 + w && x > x0) { x = x0; y += lh; } g.fillStyle = colour[word.replace(/[^A-Z]/g, '')] || col; g.fillText(word, x, y); x += ww + g.measureText(' ').width; } return y; };
    const pad = clamp(16, cw * 0.04, 48), right = cw - pad - (cw > 700 ? 15 : 0), h2 = clamp(32, cw * 0.045, 54.4), le = clamp(17.6, cw * 0.0175 + 9, 22.4);
    g.fillStyle = '#ecebe6'; g.font = `700 ${h2}px ${SG}`; g.fillText('Introduction', pad, bar + 32 + h2 * 1.115);
    y = bar + 32 + h2 * 1.55 + 32;
    y = wrap('A multisensory rhythm instrument. Build a beat in CREATE, or feel a recorded performance in FEEL: four balls leap up clear tubes and a palm pad taps out every beat.', pad, y + le * 1.08, Math.min(735, right - pad), le * 1.45, `400 ${le}px ${IN}`, '#d6d5cf', { CREATE: '#e5484d', FEEL: '#12a58a' }) + le * 0.37;
    y = wrap('Francis Soo-Hoo & Chinemerem \u201cChine\u201d Afoka · Physical Computing, Dyson School of Design Engineering, Imperial College London · Dec 2026', pad, y + 13 + 15.5, right - pad, 21.7, `400 14px ${IN}`, '#a2a6ad') + 6;
    const two = cw > 760, gap = 20, cwd = two ? (right - pad - gap) / 2 : right - pad;
    const card = (cx, cy, title, col, paras) => {
      g.fillStyle = '#1b1d21'; g.beginPath(); g.roundRect ? g.roundRect(cx, cy, cwd, two ? 356 : 480, 14) : g.rect(cx, cy, cwd, two ? 356 : 480); g.fill(); g.fillStyle = col; g.fillRect(cx + 12, cy, cwd - 24, 4);
      g.font = `700 35.2px ${SG}`; g.fillText(title, cx + 33, cy + 33 + 39); let yy = cy + 100 + 17;
      paras.forEach(([t, dot], i) => { if (dot) { g.fillStyle = '#6b6f78'; g.beginPath(); g.arc(cx + 40, yy - 5, 2.6, 0, 7); g.fill(); } yy = wrap(t, cx + (dot ? 52 : 33), yy, cwd - (dot ? 85 : 66), 24.8, `400 16px ${IN}`, dot ? '#a2a6ad' : '#d6d5cf') + (i ? 30 : 39); });
    };
    y += 36;
    card(pad, y, 'CREATE', '#e5484d', [["A 16-step loop at 90 BPM over the team's backing track. Push the joystick while it plays and that voice is recorded on the nearest step, one new note per step per bar, so a beat builds up layer by layer."], ['Demo: the four hardware voices on a 16-step grid', 1], ['Studio: 8 channels, patterns A\u2013H, per-step velocity, pitch and chance, an arrangement timeline, mixer and effects, export as events.csv', 1]]);
    card(two ? pad + cwd + gap : pad, two ? y : y + 500, 'FEEL', '#12a58a', [['Plays a recorded track exactly as mixed. Each of its 208 authored events fires a launcher and taps the palm pad, so you feel the rhythm as well as hear it. Tap along with the joystick; rest your palm on the pad.'], ['First beat lands at 1:04, after the intro', 1], ['Built for people who want to feel music through touch and sight, not only sound', 1]]);
    if (two && y + 428 + h2 < ch) { g.fillStyle = '#ecebe6'; g.font = `700 ${h2}px ${SG}`; g.fillText('How to play', pad, y + 428 + h2 * 1.115); }
    g.restore(); lapTex.needsUpdate = true;
  }
  function fitLaptop(cw, ch) {
    const a = cw / Math.max(1, ch), S = a >= 1.4 ? Math.min(a, 2.4) : 1.6, h = 310 / S;
    lapSize = [cw, ch]; lid.scale.y = h / 194;
    lapPage.w = Math.min(310, h * a); lapPage.h = lapPage.w / a; lapPage.hw = lapPage.w / 2; lapPage.hh = lapPage.h / 2 / lid.scale.y;
    drawLap();
  }
  const drawDaw = () => {};
  fitLaptop(1280, 800); redraws.push(drawLap); // (again once the web fonts are in)
  // desk lamp (click to switch)
  const lampG = on(-1380, -560, 0.3); const mLampC = M(0x1f6b5a, { roughness: 0.4, metalness: 0.25 });
  cyl(70, 80, 22, mLampC, 0, 11, 0, true, lampG);
  const arm1 = new THREE.Group(); arm1.position.y = 24; arm1.rotation.z = -0.35; lampG.add(arm1); cyl(9, 9, 300, mSteel, 0, 150, 0, true, arm1, 10);
  const arm2 = new THREE.Group(); arm2.position.y = 300; arm2.rotation.z = -1.5; arm1.add(arm2); cyl(9, 9, 260, mSteel, 0, 130, 0, true, arm2, 10);
  const shade = new THREE.Group(); shade.position.y = 260; shade.rotation.z = 1.75; arm2.add(shade);
  mesh(new THREE.ConeGeometry(78, 120, 28, 1, true), M(0x1f6b5a, { side: THREE.DoubleSide, roughness: .4 }), 0, -60, 0, shade, true);
  const bulbMat = basic({ color: 0xffe7c2 });
  mesh(new THREE.SphereGeometry(26, 16, 12), bulbMat, 0, -40, 0, shade);
  // candles, books, a vase of dried flowers, a glass of water
  const candles = [];
  const candle = (x, z, h, r = 38) => { const c = on(x, z); cyl(r, r, h, M(0xefe6d2, { roughness: .9 }), 0, h / 2, 0, true, c, 20); cyl(1.5, 1.5, 14, M(0x111111), 0, h + 6, 0, false, c, 6); const fl = mesh(new THREE.SphereGeometry(8, 10, 8), basic({ color: 0xffc46b }), 0, h + 22, 0, c); fl.scale.set(1, 2, 1); candles.push({ obj: c, flame: fl, pos: new THREE.Vector3(x, TOP + h + 30, z), base: fl.scale.clone() }); return c; };
  candle(-1180, -650, 120); candle(-1080, -610, 80, 30); candle(1420, -640, 150, 42); candle(-760, 420, 70, 34);
  [[0x5a1c1c, 260, 50], [0x1c2a4a, 240, 44], [0x2c3a24, 250, 40], [0x3a2a14, 230, 36]].reduce((y, [c, w, h], i) => { const b = on(-1250 + (i % 2) * 14, -330, 0.25 + (i - 1.5) * .06); b.position.y += y + h / 2 + 1.5; const cover = M(c, { roughness: .75 });
    for (const s of [-1, 1]) box(w, 3, 182, cover, 0, s * (h / 2 - 1.5), 0, true, b); box(5, h, 182, cover, -w / 2 + 2.5, 0, 0, true, b); // boards and spine round a block of pages
    box(w - 12, h - 6, 174, M(0xe6dcc4, { roughness: 1 }), 1, 0, 0, false, b); box(1, h * .5, 90, M(0xc9a24a, { metalness: .6, roughness: .4 }), -w / 2 - .2, 0, 0, false, b);
    prop(b, 'Book', ['box', w, h, 182], 700, 'book', { mu: .6, e: .08 }); return y + h; }, 0);
  const vase = on(1450, -380); mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(50, 0), new THREE.Vector2(70, 80), new THREE.Vector2(40, 190), new THREE.Vector2(32, 230), new THREE.Vector2(38, 250), new THREE.Vector2(0, 250)], 28), M(0x2a3c3a, { roughness: .15, metalness: .1, transparent: true, opacity: .8 }), 0, 0, 0, vase, true);
  for (let i = 0; i < 9; i++) { const st = new THREE.Group(); st.position.y = 220; st.rotation.set((rnd() - .5) * .7, rnd() * 6, (rnd() - .5) * .7); vase.add(st); cyl(2, 2, 340, M(0x6b5a3a), 0, 170, 0, false, st, 5); for (let k = 0; k < 6; k++) mesh(new THREE.SphereGeometry(6, 6, 5), M(0xe8e0c8, { roughness: 1 }), (rnd() - .5) * 40, 300 + rnd() * 60, (rnd() - .5) * 40, st); }
  prop(vase, 'Dried flowers', ['can', 60, 250, [0, 125, 0]], 900, 'glass', { up: true, e: .1 });
  const glass = on(-880, -260); mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(36, 0), new THREE.Vector2(40, 120), new THREE.Vector2(37, 120), new THREE.Vector2(33, 4), new THREE.Vector2(0, 4)], 24), M(0xdfeef2, { roughness: .05, transparent: true, opacity: .25, depthWrite: false, side: THREE.DoubleSide }), 0, 0, 0, glass);
  cyl(33, 33, 80, M(0x9fc4d0, { roughness: .05, transparent: true, opacity: .2, depthWrite: false }), 0, 44, 0, false, glass, 20);
  prop(glass, 'Glass of water', ['can', 40, 120, [0, 60, 0]], 420, 'glass', { up: true });
  const mug = on(1250, 250); const mugG = new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(38, 0), new THREE.Vector2(42, 95), new THREE.Vector2(38, 95), new THREE.Vector2(35, 8), new THREE.Vector2(0, 8)], 32);
  mesh(mugG, M(0xe5484d, { roughness: 0.35 }), 0, 0, 0, mug, true); cyl(36, 36, 3, M(0x2a170c, { roughness: .15 }), 0, 82, 0, false, mug);
  mesh(new THREE.TorusGeometry(24, 7, 8, 16, Math.PI), M(0xe5484d, { roughness: 0.35 }), 44, 50, 0, mug).rotation.z = -Math.PI / 2;
  prop(mug, 'Mug of coffee', ['can', 42, 95, [0, 47.5, 0]], 380, 'mug', { up: true });
  // an open metal pot; the pens in it are the same pens as on the desk, so they come out and go back in
  const penPot = on(-745, -30); const mPot = M(0x3a3d44, { roughness: .38, metalness: .65, side: THREE.DoubleSide });
  mesh(new THREE.LatheGeometry([[0, 0], [45, 0], [45, 110], [42, 111], [41, 108], [41, 4], [0, 4]].map(([x, y]) => new THREE.Vector2(x, y)), 36), mPot, 0, 0, 0, penPot, true);
  for (const y of [8, 102]) mesh(new THREE.TorusGeometry(45.4, 1.4, 6, 36), mPot, 0, y, 0, penPot).rotation.x = Math.PI / 2;
  const SLOTS = 9, slotAt = (i, tipLen) => { // how a pen stands in place i: point down on the floor of the pot, leaning on the rim
    const a = i * 2.4 + .3, d = new THREE.Vector3(-Math.cos(a) * .42, 1, -Math.sin(a) * .42).normalize();
    return { p: new THREE.Vector3(Math.cos(a) * 24, 6, Math.sin(a) * 24).add(penPot.position).addScaledVector(d, tipLen), q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d) };
  };
  const tray = on(-560, -420, 0.1), mTray = M(0x1a1b1f, { roughness: .7 }); const trayParts = [rbox(260, 8, 110, 3, mTray, 0, 4, 0, true, tray)];
  for (const s of [-1, 1]) trayParts.push(box(260, 26, 6, mTray, 0, 13, s * 52, true, tray), box(6, 26, 98, mTray, s * 127, 13, 0, true, tray));
  tray.updateMatrixWorld(true);
  COLS.forEach((c, i) => { const b = node(0, 0, 0); b.position.copy(tray.localToWorld(new THREE.Vector3(-90 + i * 60, 28.2, 0))); mesh(new THREE.SphereGeometry(20, 24, 16), M(c, { roughness: .3 }), 0, 0, 0, b, true); prop(b, 'Spare ball', ['ball', 20], 34, 'plastic', { e: .55, roll: .5 }); });
  const iron = on(430, -520, -0.4); rbox(150, 40, 110, 8, M(0x30323a, { roughness: .5, metalness: .4 }), 0, 20, 0, true, iron);
  mesh(new THREE.TorusGeometry(26, 5, 6, 20), mSteel, 30, 70, 0, iron).rotation.y = Math.PI / 2;
  cyl(14, 10, 200, M(0x1b3a8a, { roughness: .5 }), 70, 120, 0, true, iron, 12).rotation.z = -0.9;
  box(60, 14, 60, M(0xf0c040, { roughness: 1 }), -40, 47, 0, false, iron);
  const mm = on(1300, 20, -0.2); rbox(90, 30, 170, 8, M(0xf0a20b, { roughness: .6 }), 0, 15, 0, true, mm);
  const mmScreen = canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#9fb59a'; g.fillRect(0, 0, w, h); g.fillStyle = '#1a2018'; g.font = 'bold 40px monospace'; g.fillText('3.30', 10, 48); });
  mesh(new THREE.PlaneGeometry(64, 34), M(0xffffff, { map: mmScreen, roughness: .4 }), 0, 31, -45, mm).rotation.x = -Math.PI / 2;
  cyl(22, 22, 12, M(0x222222), 0, 36, 25, false, mm); box(3, 3, 18, M(0xf2f1ec), 0, 43, 18, false, mm);
  prop(mm, 'Multimeter', ['box', 90, 30, 170, [0, 15, 0]], 320, 'plastic');
  const hp = on(1050, 330, 0.8);
  mesh(new THREE.TorusGeometry(95, 12, 10, 24, Math.PI), M(0x18191d, { roughness: .4 }), 0, 30, 0, hp, true).rotation.x = -Math.PI / 2;
  for (const sx of [-1, 1]) cyl(48, 48, 40, M(0x232429, { roughness: .5 }), sx * 95, 25, 0, true, hp).rotation.z = Math.PI / 2;
  const spool = on(720, -620); cyl(55, 55, 10, M(0x222222), 0, 5, 0, true, spool); cyl(38, 38, 40, M(0xe5484d, { roughness: .5 }), 0, 30, 0, true, spool); cyl(55, 55, 10, M(0x222222), 0, 55, 0, true, spool);
  prop(spool, 'Reel of wire', ['can', 55, 60, [0, 30, 0]], 260, 'plastic', { roll: .8 });
  [['#ffe066', 'tighten\nspring?'], ['#7ee0c3', '220 Ω\nall gates'], ['#ff9ec4', 'FEEL first\nbeat 1:04']].forEach(([c, tx], i) => {
    const t = canvasTex(256, 256, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, 0, w, 40); g.fillStyle = '#1a1a1a'; g.font = `600 40px ${SG}`; tx.split('\n').forEach((l, k) => g.fillText(l, 20, 110 + k * 54)); });
    const n = mesh(new THREE.PlaneGeometry(76, 76), M(0xffffff, { map: t, roughness: .9 }), [-130, 640, 1380][i], TOP + 2 + i * .3, [-560, -280, 400][i]);
    n.rotation.set(-Math.PI / 2, 0, [-0.2, 0.25, 0.1][i]);
  });
  const ruler = on(-960, -560, 0.15); box(300, 3, 34, M(0xc3c7cd, { roughness: .32, metalness: .85 }), 0, 3, 0, true, ruler); prop(ruler, 'Steel ruler', ['box', 300, 3, 34, [0, 3, 0], 1.4], 90, 'metal');
  const bb = on(660, -330, 0.3); box(165, 10, 55, M(0xf2f1ec, { roughness: .7 }), 0, 5, 0, true, bb);
  for (let i = 0; i < 8; i++) cyl(2.5, 2.5, 60, M(COLS[i % 4]), -60 + i * 17, 22, 0, false, bb, 6).rotation.x = Math.PI / 2 - .5;
  prop(bb, 'Breadboard', ['box', 165, 10, 55, [0, 5, 0]], 70, 'plastic');
  // scrap paper and a pencil to pick up
  const scrapTex = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#f2ecdc'; g.fillRect(0, 0, w, h); noise(g, w, h, 3000, .03, 0);
    g.strokeStyle = 'rgba(70,120,200,.28)'; g.lineWidth = 2; for (let y = 120; y < h; y += 56) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = 'rgba(229,72,77,.4)'; g.beginPath(); g.moveTo(110, 0); g.lineTo(110, h); g.stroke();
    g.fillStyle = '#5b5a55'; g.font = `400 40px ${HAND}`; g.fillText('scrap · pick up a pen', 140, 90);
  });
  const scrap = on(-40, 400, 0.08);
  const scrapSheet = mesh(new THREE.PlaneGeometry(210, 210), M(0xffffff, { map: scrapTex, roughness: .95 }), 0, 1.5, 0, scrap); scrapSheet.rotation.x = -Math.PI / 2;
  surfs.push({ mesh: scrapSheet, tex: scrapTex, mm: 210 }); sheets.push({ grp: scrap, w: 210, h: 210, name: 'Scrap paper' });
  const scribble = { sheet: scrapSheet, tex: scrapTex, canvas: scrapTex.userData.canvas, ctx: scrapTex.userData.ctx, holder: scrap };
  // pencils and pens lying about the desk: pick any up and draw on any paper
  const pens = [];
  function penObj(x, z, ry, body, ink, kind, name) {
    const p = node(x, TOP + (kind === 'pen' ? 8 : 6.6), z, group, ry), L = kind === 'pen' ? 150 : 170;
    if (kind === 'pen') {
      cyl(6, 6, L, M(body, { roughness: .35 }), 0, 0, 0, true, p, 14).rotation.z = Math.PI / 2;
      cyl(6.6, 6.6, 52, M(0x16171a, { roughness: .4 }), L / 2 - 20, 0, 0, false, p, 14).rotation.z = Math.PI / 2;
      box(30, 2, 3, mChrome, L / 2 - 26, 7, 0, false, p);
      mesh(new THREE.ConeGeometry(5, 18, 12), M(0x9a9da4, { metalness: .8, roughness: .3 }), -L / 2 - 9, 0, 0, p).rotation.z = Math.PI / 2;
    } else {
      cyl(5, 5, L, M(body, { roughness: .5 }), 0, 0, 0, true, p, 6).rotation.z = Math.PI / 2;
      mesh(new THREE.ConeGeometry(5, 22, 6), M(0xd9b48a), -L / 2 - 11, 0, 0, p).rotation.z = Math.PI / 2;
      mesh(new THREE.ConeGeometry(1.8, 7, 6), M(ink), -L / 2 - 23, 0, 0, p).rotation.z = Math.PI / 2;
      if (kind === 'pencil') cyl(5.4, 5.4, 18, M(0xe58fa0, { roughness: .8 }), L / 2 + 9, 0, 0, false, p, 8).rotation.z = Math.PI / 2;
    }
    const pen = { obj: p, name, ink: typeof ink === 'number' ? '#' + ink.toString(16).padStart(6, '0') : ink, kind, tip: new THREE.Vector3(-L / 2 - (kind === 'pen' ? 18 : 26), 0, 0), slot: null, tipLen: L / 2 + (kind === 'pen' ? 18 : 26) };
    pen.prop = prop(p, name, ['rod', L + (kind === 'pen' ? 18 : 34), kind === 'pen' ? 6.4 : 5, [kind === 'pen' ? -9 : -8, 0, 0]], kind === 'pen' ? 12 : 7, kind === 'pen' ? 'plastic' : 'wood', { pen, e: .32, mu: .4, roll: 1.1 });
    pens.push(pen); return pen;
  }
  penObj(150, 410, 0.6, 0xf0c040, 0x2a2a2e, 'pencil', 'Pencil');
  penObj(-140, 440, 0.35, 0xd8333b, 0xd8333b, 'colour', 'Red pencil');
  penObj(430, 480, -0.3, 0x2b5fc0, 0x2b5fc0, 'colour', 'Blue pencil');
  penObj(-80, 470, 0.2, 0x1f9e78, 0x1f9e78, 'colour', 'Green pencil');
  penObj(720, 380, 2.5, 0x2a2b30, 0x111116, 'pen', 'Fine pen');
  penObj(-1050, 330, -0.9, 0xe8a10c, 0xe8a10c, 'colour', 'Orange pencil');
  [[0x7a4fd0, 0x7a4fd0, 'colour', 'Purple pencil'], [0x1b3a8a, 0x1b3a8a, 'pen', 'Blue pen'], [0xf0c040, 0x2a2a2e, 'pencil', 'Pencil'], [0xb0282e, 0xb0282e, 'pen', 'Red pen'], [0x5fb4e0, 0x5fb4e0, 'colour', 'Light blue pencil'], [0x6b4226, 0x6b4226, 'colour', 'Brown pencil']]
    .forEach(([body, ink, kind, name], i) => { const pn = penObj(0, 0, 0, body, ink, kind, name), s = slotAt(i, pn.tipLen); pn.slot = i; pn.obj.position.copy(s.p); pn.obj.quaternion.copy(s.q); });

  /* ---------- a small LED inside each ball: a soft core of light seen through the shell, brighter on a hit ---------- */
  function ledBall(mat, colour) {
    const m = mat.clone(), u = { ledC: { value: new THREE.Color(colour) }, ledK: { value: 0.2 } };
    if (!THREE.ColorManagement?.enabled) u.ledC.value.convertSRGBToLinear();
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 ledC; uniform float ledK;\nvoid main() {')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float ledF = max(dot(normalize(normal), normalize(vViewPosition)), 0.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, ledC, pow(ledF, 2.5) * min(0.85, 0.35 + 0.5 * ledK));
        totalEmissiveRadiance += (ledC * (0.08 + 1.1 * pow(ledF, 4.0)) + vec3(0.3) * pow(ledF, 60.0)) * ledK;`);
    };
    m.customProgramCacheKey = () => 'led-ball';
    m.userData.led = k => { u.ledK.value = k; };
    return m;
  }
  /* ---------- balls for scenes that do not run the real model (the corridor) ---------- */
  const balls = [];
  if (opt.product) [-120, -40, 40, 120].forEach((x, i) => balls.push(mesh(new THREE.SphereGeometry(20, 20, 14), ledBall(new THREE.MeshStandardMaterial({ color: 0xfbfbf8, roughness: .42 }), COLS[i]), x, 106.7, -67, group, true)));

  /* ---------- documents, one per section, spread on the desk ---------- */
  const DOCS = [
    { id: 'intro', title: 'Introduction', no: '01', c: COLS[0], x: -575, z: 235, r: 0.31 },
    { id: 'howto', title: 'How to play', no: '02', c: COLS[1], x: -1030, z: 70, r: -0.38 },
    { id: 'system', title: 'How it works', no: '03', c: COLS[3], x: 640, z: 225, r: -0.44 },
    { id: 'wiring', title: 'Wiring', no: '04', c: COLS[2], x: 905, z: -70, r: 0.27 },
    { id: 'build', title: 'Build', no: '05', c: '#9aa3b2', x: 285, z: 265, r: 0.13 },
    { id: 'team', title: 'Team', no: '06', c: '#d6d5cf', x: -225, z: 250, r: -0.19 },
  ];
  // coloured-pencil marks: many thin, slightly jittered strokes with grain
  const pencilLine = (g, pts, col, w = 6, passes = 3) => { g.save(); g.strokeStyle = col; g.lineCap = 'round'; g.lineJoin = 'round'; for (let k = 0; k < passes; k++) { g.globalAlpha = 0.35 + rnd() * 0.25; g.lineWidth = w * (0.5 + rnd() * 0.5); g.beginPath(); pts.forEach(([x, y], i) => { const jx = (rnd() - .5) * w * .5, jy = (rnd() - .5) * w * .5; i ? g.lineTo(x + jx, y + jy) : g.moveTo(x + jx, y + jy); }); g.stroke(); } g.restore(); };
  const hatch = (g, x, y, w, h, col) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.strokeStyle = col; g.lineWidth = 2.4; for (let i = -h; i < w; i += 7) { g.globalAlpha = 0.25 + rnd() * 0.3; g.beginPath(); g.moveTo(x + i + rnd() * 3, y + h); g.lineTo(x + i + h + rnd() * 3, y); g.stroke(); } g.restore(); };
  const head = (g, d, w, ink = '#121316', sub = '#6b6a64') => { pencilLine(g, [[10, 16], [w * .5, 20], [w - 10, 14]], d.c, 14, 4); g.fillStyle = sub; g.font = `400 26px ${HAND}`; g.fillText('PULSYNC · ' + d.no, 36, 76); g.fillStyle = ink; g.font = `700 ${d.title.length > 10 ? 54 : 66}px ${HAND}`; g.fillText(d.title, 32, 160); pencilLine(g, [[34, 178], [150, 182], [Math.min(w - 40, 60 + d.title.length * 34), 176]], d.c, 7, 3); };
  const paper = (g, w, h, col = '#f3efe4') => { g.fillStyle = col; g.fillRect(0, 0, w, h); noise(g, w, h, 1500, .025, 0); g.strokeStyle = 'rgba(0,0,0,.1)'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4); };
  const lines = (g, x, y, w, n, gap = 30, col = '#8f8a7c') => { for (let i = 0; i < n; i++) { const L = w * (i % 4 === 3 ? .55 : .92), pts = []; for (let k = 0; k <= L; k += 18) pts.push([x + k, y + i * gap + Math.sin(k * .21 + i) * 4]); pencilLine(g, pts, col, 3, 2); } };
  const arrowKey = (g, x, y, s, rot, col, label) => { g.save(); g.translate(x, y); g.fillStyle = '#fafaf7'; g.strokeStyle = '#121316'; g.lineWidth = 4; g.beginPath(); g.roundRect ? g.roundRect(-s / 2, -s / 2, s, s, 12) : g.rect(-s / 2, -s / 2, s, s); g.fill(); g.stroke(); g.rotate(rot); g.fillStyle = col; g.beginPath(); g.moveTo(0, -s * .3); g.lineTo(s * .24, 0); g.lineTo(s * .09, 0); g.lineTo(s * .09, s * .28); g.lineTo(-s * .09, s * .28); g.lineTo(-s * .09, 0); g.lineTo(-s * .24, 0); g.fill(); g.restore(); g.fillStyle = col; g.font = `700 24px ${SG}`; g.textAlign = 'center'; g.fillText(label, x, y + s / 2 + 30); g.textAlign = 'left'; };
  const coffeeRing = (g, x, y, r) => { g.strokeStyle = 'rgba(120,70,30,.22)'; g.lineWidth = 7; g.beginPath(); g.arc(x, y, r, 0.3, 5.6); g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(x + 3, y + 2, r - 8, 1, 6); g.stroke(); };
  const DRAW = {
    intro: (g, d, w, h) => { paper(g, w, h); head(g, d, w); g.fillStyle = '#3a3a36'; g.font = `500 italic 34px ${HAND}`; g.fillText('A multisensory experience', 36, 214); COLS.forEach((c, i) => { hatch(g, 36 + i * 102, 250 + i * 22, 90, 150 - i * 22, c); pencilLine(g, [[36 + i * 102, 400], [36 + i * 102, 250 + i * 22], [126 + i * 102, 250 + i * 22], [126 + i * 102, 400]], c, 5, 2); }); lines(g, 36, 440, w - 72, 5); g.fillStyle = '#6b6a64'; g.font = `500 22px ${HAND}`; g.fillText('F. Soo-Hoo · C. Afoka', 36, h - 40); },
    howto: (g, d, w, h) => { paper(g, w, h); head(g, d, w); arrowKey(g, w / 2, 290, 96, 0, COLS[1], 'Snare'); arrowKey(g, w / 2 - 110, 400, 96, -Math.PI / 2, COLS[0], 'Kick'); arrowKey(g, w / 2, 400, 96, Math.PI, COLS[2], 'Bass'); arrowKey(g, w / 2 + 110, 400, 96, Math.PI / 2, COLS[3], 'Hi-hat'); g.fillStyle = '#121316'; g.font = `600 26px ${HAND}`; g.fillText('Space  play / pause', 60, 530); g.fillText('R  clear · F  palm', 60, 572); coffeeRing(g, w - 120, h - 120, 70); },
    system: (g, d, w, h) => {
      paper(g, w, h); head(g, d, w);
      const bx = (x, y, bw, bh, t, c) => { hatch(g, x, y, bw, bh, c); pencilLine(g, [[x, y], [x + bw, y], [x + bw, y + bh], [x, y + bh], [x, y]], c, 5, 2); g.fillStyle = '#121316'; g.font = `600 22px ${HAND}`; g.fillText(t, x + 10, y + bh / 2 + 8); };
      const ar = (x1, y1, x2, y2) => { g.strokeStyle = '#121316'; g.fillStyle = '#121316'; g.lineWidth = 3; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); const a = Math.atan2(y2 - y1, x2 - x1); g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - 14 * Math.cos(a - .4), y2 - 14 * Math.sin(a - .4)); g.lineTo(x2 - 14 * Math.cos(a + .4), y2 - 14 * Math.sin(a + .4)); g.fill(); };
      ['Joystick', 'Palm pad', 'Switches'].forEach((t, i) => { bx(30, 220 + i * 100, 130, 64, t, '#6b6a64'); ar(160, 252 + i * 100, 200, 352); });
      bx(200, 300, 90, 110, 'Bela', '#121316');
      ['Launchers', 'Tappers', 'Bass', '3D view'].forEach((t, i) => { bx(330, 200 + i * 86, 126, 60, t, COLS[i]); ar(290, 355, 330, 230 + i * 86); });
      lines(g, 36, 580, w - 72, 2);
    },
    wiring: (g, d, w, h) => {
      g.fillStyle = '#1e3a78'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1;
      for (let x = 0; x < w; x += 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 24) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      head(g, d, w, '#ffffff', '#a9c0f0'); g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.strokeRect(190, 250, 110, 260); g.fillStyle = '#fff'; g.font = `600 22px ${HAND}`; g.fillText('BELA', 210, 385);
      for (let i = 0; i < 6; i++) { const y = 270 + i * 40; g.beginPath(); g.moveTo(190, y); g.lineTo(130, y); g.stroke(); g.beginPath(); for (let k = 0; k < 6; k++) g.lineTo(130 - k * 10, y + (k % 2 ? -10 : 10)); g.stroke(); g.beginPath(); g.moveTo(70, y); g.lineTo(40, y); g.stroke(); }
      for (let i = 0; i < 5; i++) { const y = 270 + i * 50; g.beginPath(); g.moveTo(300, y); g.lineTo(380, y); g.stroke(); g.beginPath(); g.arc(405, y, 22, 0, 7); g.stroke(); g.font = '600 18px monospace'; g.fillText('D' + i, 316, y - 6); }
      g.fillStyle = '#ffd166'; g.font = `500 italic 24px ${HAND}`; g.fillText('3.3 V only!', 250, 580);
    },
    build: (g, d, w, h) => { paper(g, w, h); head(g, d, w); lines(g, 36, 470, w - 72, 4); g.fillStyle = '#6b6a64'; g.font = `500 22px ${HAND}`; g.fillText('11 photos · laser-cut ply, 3D prints', 36, h - 40); },
    team: (g, d, w, h) => { paper(g, w, h); head(g, d, w); lines(g, 36, 520, w - 72, 3); },
  };
  const DW = 240, DH = 320, mClip = M(0xb7bcc6, { metalness: .9, roughness: .25 });
  DOCS.forEach((d, i) => {
    const grp = new THREE.Group(); grp.position.set(d.x, TOP + 1.2 + i * 0.5, d.z); grp.rotation.y = d.r; group.add(grp);
    const tex = canvasTex(480, 640, (g, w, h) => DRAW[d.id](g, d, w, h), null, 1.6);
    const sheet = mesh(new THREE.PlaneGeometry(DW, DH), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.05, side: THREE.DoubleSide }), 0, 0, 0, grp);
    sheet.rotation.x = -Math.PI / 2;
    const parts = [sheet], lift = [sheet];
    const flat = (w, h, m, x, y, z) => { const p = mesh(new THREE.PlaneGeometry(w, h), m, x, y, z, grp); p.rotation.x = -Math.PI / 2; parts.push(p); return p; };
    if (d.id === 'intro') { flat(DW + 40, DH + 20, M(0x9a7a46, { roughness: .9 }), 14, -0.6, 10); flat(90, 30, M(0x9a7a46, { roughness: .9 }), -60, -0.6, -DH / 2 - 10); }
    if (d.id === 'howto') { const c = mesh(new THREE.BoxGeometry(DW, 3, DH), M(0xf3efe4), 0, -1.6, 0, grp); parts.push(c); lift.push(c); }
    if (d.id === 'system') { const clip = box(30, 2, 4, mClip, -DW / 2 + 26, 1, -DH / 2 + 20, false, grp); clip.rotation.y = .7; lift.push(clip); for (let k = 1; k < 3; k++) flat(DW, DH, M(0xe4e0d4, { roughness: .95 }), k * 5, -k * .5, k * 6); }
    if (d.id === 'build') {
      const ph = new THREE.Group(); ph.position.set(4, 2, -18); ph.rotation.y = -0.12; grp.add(ph); lift.push(ph);
      const frT = canvasTex(380, 340, (g, w, h) => { g.fillStyle = '#fafaf7'; g.fillRect(0, 0, w, h); }), fr = mesh(new THREE.PlaneGeometry(190, 170), M(0xffffff, { map: frT, roughness: .8 }), 0, 0, 0, ph); surfs.push({ mesh: fr, tex: frT, mm: 190 }); fr.rotation.x = -Math.PI / 2; parts.push(fr);
      const img = new Image(), ptex = canvasTex(480, 360, (g, w, h) => { g.fillStyle = '#8d8d8a'; g.fillRect(0, 0, w, h); if (img.naturalWidth) { g.filter = 'grayscale(1) contrast(1.1) brightness(.9)'; g.drawImage(img, 0, 0, w, h); g.filter = 'none'; } });
      img.onload = ptex.userData.redraw; img.src = media + 'overview.jpg';
      const pm = mesh(new THREE.PlaneGeometry(170, 128), M(0xffffff, { map: ptex, roughness: .6 }), 0, 0.5, -12, ph); pm.rotation.x = -Math.PI / 2; parts.push(pm); surfs.push({ mesh: pm, tex: ptex, mm: 170 });
      const clip = mesh(new THREE.TorusGeometry(14, 2.5, 6, 20), mClip, -40, 2, -88, ph); clip.rotation.x = -Math.PI / 2; clip.scale.set(1, 2.4, 1);
    }
    if (d.id === 'team') {
      [['FRANCIS SOO-HOO', 'Launchers · haptics · pad', COLS[0]], ['CHINEMEREM AFOKA', 'App · integration', COLS[3]]].forEach(([n, role, c], k) => {
        const bt = canvasTex(256, 360, (g, w, h) => { g.fillStyle = '#fafaf7'; g.fillRect(0, 0, w, h); g.fillStyle = c; g.fillRect(0, 0, w, 70); g.fillStyle = '#fff'; g.font = `700 28px ${SG}`; g.fillText('PULSYNC', 20, 46); g.fillStyle = '#d6d5cf'; g.fillRect(64, 100, 128, 128); g.fillStyle = '#9a9a92'; g.beginPath(); g.arc(128, 150, 34, 0, 7); g.fill(); g.fillRect(78, 196, 100, 32); g.fillStyle = '#121316'; g.font = `700 20px ${SG}`; g.textAlign = 'center'; g.fillText(n, w / 2, 270); g.fillStyle = '#6b6a64'; g.font = `500 17px ${SG}`; g.fillText(role, w / 2, 302); });
        const badge = mesh(new THREE.BoxGeometry(84, 2, 118), M(0xffffff, { map: bt, roughness: .4 }), -52 + k * 104, 3 + k, 30 + k * 8, grp, true); badge.rotation.y = k ? 0.15 : -0.12; parts.push(badge); lift.push(badge); surfs.push({ mesh: badge, tex: bt, mm: 84 });
      });
    }
    // the sheet's corners (top-left, top-right, bottom-right, bottom-left of its face), in the group's space
    const corners = [[-DW / 2, -DH / 2], [DW / 2, -DH / 2], [DW / 2, DH / 2], [-DW / 2, DH / 2]].map(([x, z]) => new THREE.Vector3(x, 0, z));
    Object.assign(d, { grp, sheet, parts, lift, corners, w: DW, h: DH, name: d.title });
    surfs.push({ mesh: sheet, tex, mm: DW }); sheets.push(d);
  });

  // furniture that things can land on or bounce off (boxes round these objects)
  const solids = [lap.children[0], lid, lampG.children[0], penPot, iron, ...trayParts, dr, rad, plant.children[0], ...chair.children.filter(o => o.isMesh), ...candles.map(c => c.obj), throne.children[throne.children.length - 1],
    ...speakers.flatMap(s => s.cab.parent.children), ...instruments.filter(i => !['Crash', 'Ride', 'Hi-hat', 'Mic'].includes(i.name)).map(i => i.obj)];

  /* ---------- how the paper lies: each sheet just above whatever it overlaps ---------- */
  const rectOf = s => { const c = Math.cos(s.grp.rotation.y), n = Math.sin(s.grp.rotation.y); return { x: s.grp.position.x, z: s.grp.position.z, u: [c, -n], v: [n, c], a: s.w / 2, b: s.h / 2 }; };
  const overlap = (p, q) => { for (const [ax, az] of [p.u, p.v, q.u, q.v]) { const r = o => o.a * Math.abs(o.u[0] * ax + o.u[1] * az) + o.b * Math.abs(o.v[0] * ax + o.v[1] * az); if (Math.abs((p.x - q.x) * ax + (p.z - q.z) * az) > r(p) + r(q)) return false; } return true; };
  function restack(top) { // top: the sheet that was moved last, so it lies above the others
    if (top) { sheets.splice(sheets.indexOf(top), 1); sheets.push(top); }
    const rs = sheets.map(rectOf), lv = [];
    sheets.forEach((s, i) => { let l = 0; for (let k = 0; k < i; k++) if (overlap(rs[i], rs[k])) l = Math.max(l, lv[k] + 1); lv.push(l); s.y0 = TOP + 1 + l * 0.8; });
  }
  restack(); sheets.forEach(s => { s.grp.position.y = s.y0; });
  const sheetIds = sheets.slice();
  // the studio hands over where everything was left, so the corridor's copy of the room matches as you walk out
  function placeThings(t) {
    if (!t) return;
    t.props?.forEach((v, i) => { const p = props[i]; if (p) { p.obj.position.fromArray(v); p.obj.quaternion.fromArray(v, 3); } });
    t.sheets?.forEach(([i, x, y, z, r]) => { const s = sheetIds[i]; if (s) { s.grp.position.set(x, y, z); s.grp.rotation.y = r; } });
  }

  return {
    group, screen, SCREEN, drawScreen, drawDaw, drawLeds, neon, neonMat, speakers, docs: DOCS, instruments, balls, ledBall, candles, trackCans, keyboards, pedals: pedalList, pens, lightSwitches,
    COLS, PROD_Z, productLeds, solids, props, surfs, sheets, sheetIds, restack, placeThings, pot: { obj: penPot, r: 45, h: 110, slots: SLOTS, at: slotAt }, trayParts,
    lamp: { head: shade, aim: new THREE.Vector3(-800, TOP, -100), bulbMat, group: lampG, on: true },
    drum: { seat: drumSeat, look: drumLook, group: kit },
    views: { guitar: guitarView, keys: keysView },
    board, scribble, laptop: { screen: lapScreen, group: lap, page: lapPage, fit: fitLaptop }, chair, desk: DESK,
    window: WIN, FLOOR, TOP, WX, WZ, CEIL, FZ,
    redraw: () => redraws.forEach(f => f()),
  };
};
