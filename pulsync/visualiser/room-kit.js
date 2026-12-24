/* PULSYNC studio set, shared by two scenes so they are the same room:
   - the studio around the 3D model (visualiser, three r128), and
   - the room you see through the PULSYNC door in the Year 2 corridor (three 0.160).
   Geometry and textures only: each scene adds its own lights and behaviour.
   Units mm. Floor y = -770, desk top y = -9.6, the model sits at the origin on a long desk against the
   back wall (z = -800) under the big screen; the entrance door is in the front wall (z = 3300) at x = 0.
   A dark, warm room: panelled walls, posters, blueprints of the machine, instruments around the edges. */
/* Slow machine? Draw fewer pixels. Feed it each frame's length in seconds; when most of a second and a half of frames
   run under ~40 a second it calls apply(k), k = share of full resolution (1 down to 0.5). If fewer pixels did not help
   (a 30 Hz screen, a busy processor) it goes back up and leaves things alone; if all has been well for a while it tries
   going up once, in case the machine was only busy starting. What it learns carries over to the next page. */
window.pulsyncTuner = function (apply) {
  let k = 1, n = 0, slow = 0, sum = 0, before = 0, last = 1, done = false, settle = 3, good = 0, tried = false;
  const set = v => { k = v; try { sessionStorage.setItem('pulsync-res', v); } catch (e) { } apply(v); };
  try { const v = +sessionStorage.getItem('pulsync-res'); if (v >= .5 && v < 1) { k = v; apply(v); } } catch (e) { }
  return dt => {
    if (done || document.hidden || !(dt > 0) || dt > .4) return; // (longer gaps are loading, or a tab out of sight)
    if (settle > 0) { settle -= dt; return; } // the first moments say little
    n++; sum += dt; if (dt > .025) slow++;
    if (sum < 1.5 || n < 20) return;
    const avg = sum / n, bad = slow / n > .7; n = slow = sum = 0;
    if (before) { if (avg > before * .93) { done = true; set(last); return; } before = 0; }
    if (!bad) { if (k < 1 && !tried && ++good >= 12) { tried = true; set(Math.min(1, k / .8)); } return; }
    good = 0; if (k <= .5) { done = true; return; }
    last = k; before = avg; set(Math.max(.5, k * .8));
  };
};
/* Fewer, larger meshes. The set is built from over a thousand small ones; those that hold still against the same parent
   and look the same are joined, so the graphics card is asked for a few hundred things a frame instead.
   home(mesh) is the object it moves with (null: leave it alone), look(mesh) is what has to match, done(joined, parts). */
window.pulsyncFuse = (...a) => { for (const _ of window.pulsyncFuseSteps(...a)); };
window.pulsyncFuseSteps = function* (THREE, meshes, home, look, done) {
  const sets = new Map(), v = new THREE.Vector3();
  for (const m of meshes) {
    const h = m.isMesh && !m.isInstancedMesh && !m.isSkinnedMesh && !m.children.length && m.visible && !Array.isArray(m.material) && m.geometry.attributes.normal && home(m); if (!h) continue;
    const kind = look(m); if (kind == null) continue; const id = h.uuid + kind + m.castShadow + m.receiveShadow + m.renderOrder + m.frustumCulled + Object.prototype.hasOwnProperty.call(m, 'raycast');
    let s = sets.get(id); if (!s) sets.set(id, s = { h, list: [] }); s.list.push(m);
  }
  let made = 0;
  for (const { h, list } of sets.values()) {
    if (list.length < 2) continue; if ((made += list.length) > 40) { made = 0; yield; }
    const uv = list.every(m => m.geometry.attributes.uv); let nv = 0, ni = 0;
    for (const { geometry: g } of list) { nv += g.attributes.position.count; ni += (g.index || g.attributes.position).count; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = uv && new Float32Array(nv * 2), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let a = 0, b = 0;
    for (const m of list) {
      const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv, x = g.index, M = new THREE.Matrix4();
      for (let o = m; o !== h; o = o.parent) { o.updateMatrix(); M.premultiply(o.matrix); }
      const Q = new THREE.Matrix3().getNormalMatrix(M), c = (x || p).count, back = M.determinant() < 0;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(M).toArray(P, (a + i) * 3);
        v.fromBufferAttribute(n, i).applyMatrix3(Q).normalize().toArray(N, (a + i) * 3);
        if (U) { U[(a + i) * 2] = t.getX(i); U[(a + i) * 2 + 1] = t.getY(i); }
      }
      for (let i = 0; i < c; i++) { const j = back ? i - i % 3 + 2 - i % 3 : i; I[b + i] = a + (x ? x.getX(j) : j); }
      a += p.count; b += c;
    }
    const g = new THREE.BufferGeometry(), m0 = list[0];
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); if (U) g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I, 1));
    const f = new THREE.Mesh(g, m0.material); f.castShadow = m0.castShadow; f.receiveShadow = m0.receiveShadow; f.renderOrder = m0.renderOrder; f.frustumCulled = m0.frustumCulled; if (Object.prototype.hasOwnProperty.call(m0, 'raycast')) f.raycast = m0.raycast; Object.assign(f.userData, m0.userData); f.matrixAutoUpdate = false;
    list.forEach(m => { m.parent.remove(m); m.geometry.dispose(); }); h.add(f); done?.(f, list);
  }
};
/* Work written in steps (a generator that yields where it can pause). done resolves with the result: the work goes into the
   gaps between the frames of whatever is on the screen, and runs at full speed when nothing is; it rests while may() says no,
   and when a step yields a promise, until that is kept. now() does what is left at once. */
window.pulsyncIdle = f => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 60 }) : setTimeout(() => f({ timeRemaining: () => 7 }), 6));
window.pulsyncGently = function (steps, may = () => true) {
  let r = { done: false }, over, wait = false; const done = new Promise(y => { over = y; });
  const run = until => {
    while (!r.done && performance.now() < until && (!wait || until === Infinity)) { r = steps.next(); if (!r.done && r.value?.then) { wait = true; r.value.then(() => { wait = false; }); } }
    if (r.done) over(r.value);
  };
  const turn = d => { if (r.done) return; if (wait || !may()) { setTimeout(() => window.pulsyncIdle(turn), wait ? 20 : 120); return; } run(performance.now() + Math.min(document.hidden ? 50 : 9, Math.max(2, d.timeRemaining() - 1))); if (!r.done) window.pulsyncIdle(turn); }; // (the browser offers up to 50 ms, and would be late for the next frame)
  window.pulsyncIdle(turn); return { done, now() { run(Infinity); return r.value; } };
};
/* The web fonts its pictures are written in are asked for first, or every picture would be drawn twice. Without them (no network,
   or a slow one) it goes on after `most` ms all the same, and late() is called when they do come. */
window.pulsyncFonts = function (most, late) {
  const han = '廣東歌之夜香港攔桂坊大聲啲唔使怕醜到你畫', load = ([f, t]) => document.fonts.load(f, t);
  const has = /Archivo/.test([...document.fonts].map(f => f.family)), sheet = has ? null : new Promise(r => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.onload = l.onerror = r; l.href = 'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,300..900&family=JetBrains+Mono:wght@400;600&family=Noto+Sans+TC:wght@500;700;900&display=swap'; document.head.appendChild(l); });
  const all = Promise.resolve(sheet).then(() => Promise.all([["600 40px 'Space Grotesk'"], ["700 40px 'Space Grotesk'"], ['500 40px Inter'], ['600 40px Inter'], ['900 40px Archivo'], ["400 40px 'JetBrains Mono'"], ["600 40px 'JetBrains Mono'"], ["700 40px 'Noto Sans TC'", han], ["900 40px 'Noto Sans TC'", han]].map(load))).catch(() => { });
  let over = false; all.then(() => { if (over) late?.(); }); return Promise.race([all, new Promise(r => setTimeout(() => { over = true; r(); }, most))]);
};
window.buildPulsyncRoom = (THREE, opt) => window.pulsyncGently(window.pulsyncRoomSteps(THREE, opt)).now();
// where you stand when you come in: the desk and the big screen, the glass of the recording room on the right
window.buildPulsyncRoom.home = a => a < 1 ? { p: [-450, 1300, 3050], t: [0, 650, -300], fov: 58 } : { p: [-1050, 1230, 2900], t: [600, 590, -200], fov: 53 };
window.pulsyncRoomSteps = function* (THREE, opt = {}) { // every `yield` in here is a place to pause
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
    const rocker = box(46, 70, 14, M(0xcfc8b8, { roughness: .35, emissive: 0xff7a22, emissiveIntensity: 0 }), 0, 8, 10, false, sw); rocker.rotation.x = 0.25;
    const halo = glowDisc({ glow: new THREE.MeshBasicMaterial({ map: glowTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, color: 0x000000 }) }, 130, 0, 8, 20, sw); halo.renderOrder = 4;
    const word = mesh(new THREE.PlaneGeometry(78, 22), basic({ map: canvasTex(312, 88, (g, w, h) => { g.fillStyle = '#d8d2c4'; g.fillRect(0, 0, w, h); g.fillStyle = '#3b352b'; g.font = `700 50px ${SG}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('LIGHTS', w / 2, h / 2 + 3, w - 10); }), color: 0x8a8a8a }), 0, -52, 6.4, sw);
    // glow: how much the rocker shines in the dark, so you can find it (0 once the lights are on)
    const s = { group: sw, rocker, word, glow(k) { rocker.material.emissiveIntensity = .9 * k; halo.material.color.setRGB(.5 * k, .22 * k, .05 * k); } }; s.glow(1); lightSwitches.push(s); return s;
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
  function canvasTex(w, h, draw, repeat, k = 1, wait = false) { // k: draw finer than the drawing's own units
    const c = document.createElement('canvas'); c.width = w * k; c.height = h * k;
    const g = c.getContext('2d', { willReadFrequently: true }); const t = srgb(new THREE.CanvasTexture(c)); t.anisotropy = 8; // (drawn without the graphics card: it has the frames to draw meanwhile)
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    // (every drawing has its own dice. The first time they roll on into the room; drawn again later it leaves the room's dice alone)
    let first = true; const run = () => { const was = seed; seed = 7 + redraws.indexOf(run) * 131; g.save(); g.scale(k, k); g.clearRect(0, 0, w, h); const steps = draw(g, w, h); if (steps?.next) for (const _ of steps); g.restore(); t.needsUpdate = true; if (!first) seed = was; first = false; };
    redraws.push(run); t.userData = { canvas: c, ctx: g, redraw: run }; if (wait) first = false; else run(); return t;
  }
  // a big drawing, a few milliseconds at a time: draw is a generator that yields where it can pause
  function* canvasSteps(w, h, draw, repeat, k = 1) {
    const t = canvasTex(w, h, draw, repeat, k, true), g = t.userData.ctx; seed = 7 + redraws.indexOf(t.userData.redraw) * 131; g.save(); g.scale(k, k); yield* draw(g, w, h); g.restore(); t.needsUpdate = true; return t;
  }
  const basic = (o) => new THREE.MeshBasicMaterial(Object.assign({ toneMapped: false }, o));
  const noise = (g, w, h, n, a, light = 0.5) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() < light ? '255,255,255' : '0,0,0'},${rnd() * a})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3); } };

  /* ---------- shell: oak floor, slats and felt panels, and the recording room behind the glass (room-shell.js) ---------- */
  const sh = yield* window.pulsyncShell(THREE, { group, M, basic, canvasTex, canvasSteps, rnd, noise, glowTex, FLOOR, CEIL, WX, WZ, FZ, SHADOW, frontWall: !!opt.frontWall }), { bOak } = sh;
  yield; const band = window.pulsyncBand(THREE, { group, M, mesh, box, cyl, node, rbox, basic, canvasTex, canvasSteps, rnd, noise, glowTex, sh, FLOOR, TOP, WX, WZ, FZ, SHADOW, COLS });
  // front wall with the entrance (the studio only: in the corridor the corridor's own wall stands here)
  let spill = null;
  if (opt.frontWall) {
    const a = DOOR_W / 2, y = FLOOR + DOOR_H; bOak.box('front', -a - 70, -a, FLOOR, y, FZ - 46, FZ + 100).box('front', a, a + 70, FLOOR, y, FZ - 46, FZ + 100).box('front', -a - 70, a + 70, y, y + 70, FZ - 46, FZ + 100, { grain: 0 });
    // the leaf is the corridor's own door, swung open, nearly flat to the wall
    const leaf = node(a, FLOOR, FZ - 10, group, -(Math.PI - 0.35)), mLeaf = M(0x474b57, { roughness: .55 }), mPan = M(0x2d3039, { roughness: .5 }), mPull = M(0xa9afb9, { metalness: .85, roughness: .32 });
    sh.wear(box(DOOR_W - 10, DOOR_H - 10, 50, mLeaf, -DOOR_W / 2, DOOR_H / 2, 0, false, leaf), 'front'); for (const [py, ph] of [[1550, 900], [500, 750]]) sh.wear(box(DOOR_W - 260, ph, 12, mPan, -DOOR_W / 2, py, 31, false, leaf), 'front');
    cyl(35, 35, 30, mPull, 100 - DOOR_W, 1020, 40, false, leaf, 20).rotation.x = Math.PI / 2; box(140, 22, 22, mPull, 155 - DOOR_W, 1020, 65, false, leaf);
    // and outside it the corridor: a box of its real size, papered with pictures of the real one (made from year2/)
    const X0 = -5600, X1 = 10400, Y1 = FLOOR + 3000, Z0 = FZ + 100, Z1 = FZ + 3300, P = [], U = [], TW = 1600, TH = 2520;
    const quad = (A, B, C, D, x, y, w, h) => { const [u0, u1, v0, v1] = [(x + 1) / TW, (x + w - 1) / TW, 1 - (y + 1) / TH, 1 - (y + h - 1) / TH]; P.push(...A, ...C, ...B, ...B, ...C, ...D); U.push(u0, v0, u0, v1, u1, v0, u1, v0, u0, v1, u1, v1); }; // corners as on the picture: top left, top right, bottom left, bottom right
    quad([X1, Y1, Z1], [X0, Y1, Z1], [X1, FLOOR, Z1], [X0, FLOOR, Z1], 0, 1200, 1600, 300); quad([2000, Y1, Z1 - 4], [-2000, Y1, Z1 - 4], [2000, FLOOR, Z1 - 4], [-2000, FLOOR, Z1 - 4], 0, 0, 1600, 1200); // the wall across, sharp where you look at it
    quad([X1, FLOOR, Z1], [X0, FLOOR, Z1], [X1, FLOOR, Z0], [X0, FLOOR, Z0], 0, 1500, 1600, 320); quad([X0, Y1, Z1], [X1, Y1, Z1], [X0, Y1, Z0], [X1, Y1, Z0], 0, 1820, 1600, 320);
    quad([X1, Y1, Z0], [X1, Y1, Z1], [X1, FLOOR, Z0], [X1, FLOOR, Z1], 0, 2140, 400, 375); quad([X0, Y1, Z1], [X0, Y1, Z0], [X0, FLOOR, Z1], [X0, FLOOR, Z0], 400, 2140, 400, 375);
    const gHall = new THREE.BufferGeometry(); gHall.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gHall.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); gHall.computeVertexNormals();
    const tHall = srgb(new THREE.TextureLoader().load((opt.room || 'room/') + 'hall.webp')); tHall.anisotropy = 8; mesh(gHall, basic({ map: tHall, side: THREE.DoubleSide }), 0, 0, 0).receiveShadow = false;
    box(DOOR_W, 10, 110, M(0x8b8f98, { metalness: .8, roughness: .42 }), 0, FLOOR + 4, FZ + 45); // the sill between the two floors
    spill = basic({ map: canvasTex(128, 128, (g, w) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, w); g.filter = 'blur(5px)'; const r = g.createLinearGradient(0, w, 0, 0); r.addColorStop(0, '#fff'); r.addColorStop(.55, 'rgba(255,255,255,.4)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.beginPath(); g.moveTo(w * .33, w + 6); g.lineTo(w * .67, w + 6); g.lineTo(w * .9, 6); g.lineTo(w * .1, 6); g.fill(); }), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }); // light from the room on the corridor's floor
    const onFloor = mesh(new THREE.PlaneGeometry(2900, 2600), spill, 0, FLOOR + 3, FZ + 1380); onFloor.rotation.set(-Math.PI / 2, 0, Math.PI); onFloor.receiveShadow = false;
    makeSwitch(-a - 170, 1100 + FLOOR, FZ - 40, Math.PI); // light switch by the door
  }
  yield; makeSwitch(-760, TOP + 400, WZ + 18, 0); // and one on the wall right in front of you at the desk
  for (const x of [-1400, 1400]) { const s = node(x, FLOOR + 300, WZ + 38); rbox(140, 80, 12, 3, M(0xd8d2c4, { roughness: .4 }), 0, 0, 0, false, s); } // sockets above the skirting

  /* ---------- LED strip round the room (and under the desk) that bounces with the music ---------- */
  yield; const ledC = document.createElement('canvas'); ledC.width = 256; ledC.height = 4;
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
  yield; drawLeds([0.5, 0.3, 0.2, 0.1]);

  /* ---------- window on the left wall: the city at night through a wet pane. Three layers at real distances, worked out
     per pixel from where you stand, so near towers slide past far ones as you move. Blinds go up and down. ---------- */
  yield; const WIN = { z0: 800, z1: 2700, y0: 250, y1: 2350 };
  const raw = t => { if ('colorSpace' in t) t.colorSpace = ''; t.wrapS = THREE.RepeatWrapping; return t; };
  const lamp = () => { const c = rnd(); return c < .62 ? [255, 208 + rnd() * 24, 140 + rnd() * 40] : c < .84 ? [255, 236, 205] : c < .95 ? [176, 212, 255] : [150, 235, 210]; };
  // one tower: floors of windows, most dark, some lit, a few with curtains; sg = window size in px
  function tower(g, x, top, w, h, body, sg, lit, edge) {
    const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, body[0]); gr.addColorStop(1, body[1]); g.fillStyle = gr; g.fillRect(x, top, w, h - top);
    if (edge) { g.fillStyle = edge; g.fillRect(x, top, Math.max(1, sg * .18), h - top); }
    const gx = sg * 1.75, gy = sg * 1.9, n = Math.floor((w - sg) / gx), m = (w - n * gx + gx - sg) / 2, stair = Math.floor(rnd() * n);
    for (let y = top + sg; y < h; y += gy) for (let i = 0; i < n; i++) {
      const on = i === stair ? rnd() < .85 : rnd() < lit, xx = x + m + i * gx; if (!on) { if (sg > 6) { g.fillStyle = 'rgba(120,140,190,.05)'; g.fillRect(xx, y, sg, sg * 1.15); } continue; }
      const [r, G, b] = lamp(), a = (i === stair ? .35 : .45 + rnd() * .55); g.fillStyle = `rgba(${r},${G},${b},${a})`; g.fillRect(xx, y, sg, sg * 1.15);
      if (sg > 9) { g.fillStyle = `rgba(${r * .5},${G * .4},${b * .3},.55)`; const c = rnd(); if (c < .3) g.fillRect(xx, y, sg * .3, sg * 1.15); else if (c < .5) g.fillRect(xx, y, sg, sg * .4); else if (c < .58) { g.fillStyle = 'rgba(20,14,12,.8)'; g.beginPath(); g.arc(xx + sg * .55, y + sg * .62, sg * .16, 0, 7); g.fill(); g.fillRect(xx + sg * .36, y + sg * .76, sg * .38, sg * .4); } g.fillStyle = 'rgba(8,8,12,.8)'; g.fillRect(xx + sg * .47, y, sg * .06, sg * 1.15); }
    }
  }
  yield; const bloomOver = (g, w, h, px, a) => { const c = document.createElement('canvas'), s = c.getContext('2d', { willReadFrequently: true }); c.width = w / 2; c.height = h / 2; s.filter = `blur(${px / 2}px)`; s.drawImage(g.canvas, 0, 0, w / 2, h / 2); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(c, 0, 0, w, h); g.restore(); }; // (blurred at half the size: a quarter of the work)
  yield; const farT = raw(yield* canvasSteps(2048, 1024, function* (g, w, h) {
    const H = h * .5, sky = g.createLinearGradient(0, 0, 0, H); [[0, '#05070f'], [.55, '#0d1226'], [.85, '#231d3c'], [1, '#4a3044']].forEach(([a, c]) => sky.addColorStop(a, c)); g.fillStyle = sky; g.fillRect(0, 0, w, H);
    for (let i = 0; i < 26; i++) { const x = rnd() * w, y = 60 + rnd() * 330, r = 90 + rnd() * 190; for (const o of [-w, 0, w]) { const c = g.createRadialGradient(x + o, y, 0, x + o, y, r); c.addColorStop(0, `rgba(96,78,120,${.05 + y / 5200})`); c.addColorStop(1, 'rgba(96,78,120,0)'); g.fillStyle = c; g.save(); g.translate(0, y); g.scale(1, .32); g.translate(0, -y); g.fillRect(x + o - r, y - r, r * 2, r * 2); g.restore(); } }
    yield; for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * .4})`; g.fillRect(rnd() * w, rnd() * 240, 1.2, 1.2); }
    const ridge = (y0, a, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= w; x += 8) { const u = x / w * 6.2832; g.lineTo(x, y0 - a * (.5 + .3 * Math.sin(u * 2 + 1) + .2 * Math.sin(u * 5) + .06 * Math.sin(u * 17) + .03 * Math.sin(u * 41))); } g.lineTo(w, H); g.fill(); };
    ridge(H - 30, 120, '#151530'); ridge(H - 8, 74, '#0f1024');
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,200,140,${rnd() * .7})`; g.fillRect(rnd() * w, H - 20 - rnd() * 46, 1.6, 1.6); }
    yield; for (let x = 0; x < w;) { const bw = 12 + rnd() * 26, tall = rnd() < .16, bh = tall ? 90 + rnd() * 80 : 24 + rnd() * 62; tower(g, x, H - bh, bw, H + 2, ['#171a30', '#0e1020'], 1.75, .4); if (tall) { g.fillStyle = ['#7fb8ff', '#ff6fa8', '#ffd28a', '#7dffd8'][Math.floor(rnd() * 4)]; g.globalAlpha = .75; g.fillRect(x, H - bh - 2, bw, 2.4); g.fillRect(x + bw / 2 - .8, H - bh - 16, 1.6, 14); g.globalAlpha = 1; } x += bw + rnd() * 5; }
    // the harbour: the lights again, stretched down into the water
    yield; const water = g.createLinearGradient(0, H, 0, h); water.addColorStop(0, '#1a1a30'); water.addColorStop(.35, '#0b0d1b'); water.addColorStop(1, '#05060c'); g.fillStyle = water; g.fillRect(0, H, w, h - H);
    g.save(); g.globalAlpha = .5; g.filter = 'blur(2px)'; g.translate(0, H); g.scale(1, -1.7); g.drawImage(g.canvas, 0, H - 150, w, 150, 0, -150, w, 150); g.restore();
    yield; for (let i = 0; i < 900; i++) { const y = H + Math.pow(rnd(), 1.6) * 300; g.fillStyle = `rgba(5,7,14,${.25 + rnd() * .4})`; g.fillRect(rnd() * w, y, 14 + rnd() * 46, 1 + (y - H) / 120); }
    for (let i = 0; i < 9; i++) { const x = rnd() * w, y = H + 20 + rnd() * 120; g.fillStyle = 'rgba(255,220,160,.9)'; g.fillRect(x, y, 5, 1.6); g.fillStyle = 'rgba(255,220,160,.2)'; g.fillRect(x, y + 2, 5, 14); }
    yield; bloomOver(g, w, h, 5, .55);
  }));
  yield; const midT = raw(yield* canvasSteps(2048, 1024, function* (g, w, h) {
    for (let x = 6; x < w - 40;) { const bw = 74 + rnd() * 96, top = 400 + rnd() * 330 - (rnd() < .2 ? 150 : 0); if (x + bw > w - 6) break; tower(g, x, top, bw, h, ['#161a2b', '#0a0c16'], 5.6, .27, 'rgba(150,140,190,.10)'); g.fillStyle = '#0b0d17'; g.fillRect(x + bw * .3, top - 12, bw * .3, 12); g.fillRect(x + bw * .7, top - 26, 2, 26); if (rnd() < .5) { g.fillStyle = '#ff4a3a'; g.beginPath(); g.arc(x + bw * .7 + 1, top - 27, 2.4, 0, 7); g.fill(); }
      if (rnd() < .3) { g.fillStyle = ['#ff4f86', '#ffb03a', '#4fd6ff', '#8f6bff'][Math.floor(rnd() * 4)]; g.globalAlpha = .9; g.fillRect(x + 4, top + 26, 7, 70 + rnd() * 60); g.globalAlpha = 1; } x += bw + (rnd() < .4 ? 40 + rnd() * 90 : 6 + rnd() * 14); }
    yield; bloomOver(g, w, h, 6, .4); // haze towards the street
    const hz = g.createLinearGradient(0, 560, 0, h); hz.addColorStop(0, 'rgba(255,150,90,0)'); hz.addColorStop(1, 'rgba(255,150,90,.13)'); g.globalCompositeOperation = 'source-atop'; g.fillStyle = hz; g.fillRect(0, 0, w, h);
  }));
  yield; const nearT = raw(yield* canvasSteps(2048, 1024, function* (g, w, h) {
    // a block of flats across the street, and a lower roof with a tank, washing and a sign
    tower(g, 90, -20, 430, h, ['#1b1d2a', '#0c0d15'], 25, .3, 'rgba(255,190,130,.10)');
    for (let y = 20; y < h; y += 47.5) { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(90, y + 34, 430, 3); } for (let i = 0; i < 26; i++) { const x = 108 + Math.floor(rnd() * 9) * 43.7, y = 38 + Math.floor(rnd() * 20) * 47.5; g.fillStyle = '#2c2e3b'; g.fillRect(x + 4, y + 16, 17, 11); g.fillStyle = '#15161e'; g.beginPath(); g.arc(x + 10, y + 21.5, 4, 0, 7); g.fill(); }
    const T = 700; tower(g, 1080, T, 560, h, ['#191b27', '#0b0c14'], 23, .34, 'rgba(120,150,255,.12)'); g.fillStyle = '#12131c'; g.fillRect(1066, T - 14, 588, 16);
    g.fillStyle = '#0d0e16'; g.fillRect(1130, T - 92, 86, 60); for (const x of [1136, 1204]) g.fillRect(x, T - 34, 6, 24); g.fillRect(1560, T - 150, 4, 140); for (const y of [-140, -118, -96]) g.fillRect(1540, T + y, 44, 3);
    g.strokeStyle = '#20222e'; g.lineWidth = 2; g.beginPath(); g.moveTo(1240, T - 60); g.quadraticCurveTo(1330, T - 46, 1420, T - 62); g.stroke(); ['#3a4a7a', '#7a3a44', '#6a6a72', '#3a6a5a'].forEach((c, i) => { g.fillStyle = c; g.fillRect(1256 + i * 38, T - 54, 24, 32); }); g.fillStyle = '#12131c'; for (const x of [1238, 1418]) g.fillRect(x, T - 66, 4, 56);
    g.save(); g.font = `900 66px ${HAN}`; g.textAlign = 'center'; g.shadowColor = '#ff3d7f'; g.shadowBlur = 26; g.fillStyle = '#ffd0e0'; ['攔', '桂', '坊'].forEach((c, i) => { g.fillText(c, 1700, T - 22 + i * 82); g.fillText(c, 1700, T - 22 + i * 82); }); g.shadowBlur = 0; g.strokeStyle = 'rgba(255,120,170,.8)'; g.lineWidth = 3; g.strokeRect(1656, T - 92, 88, 268); g.restore(); g.fillStyle = '#12131c'; g.fillRect(1636, T + 20, 20, 6); g.fillRect(1636, T + 140, 20, 6); g.fillRect(1636, T - 70, 5, 90); g.fillRect(1636, T - 70, 20, 5);
    yield; bloomOver(g, w, h, 9, .35);
  }));
  // rain on the glass: each drop bends the view (red, green: which way; blue: how much)
  const dropT = raw(canvasTex(512, 512, (g, w) => {
    g.fillStyle = 'rgb(128,128,0)'; g.fillRect(0, 0, w, w);
    const drop = (x, y, r, s) => { for (const ox of [-w, 0, w]) for (const oy of [-w, 0, w]) { const X = x + ox, Y = y + oy; if (X < -r * 3 || X > w + r * 3 || Y < -r * 3 || Y > w + r * 3) continue; g.save(); g.beginPath(); g.ellipse(X, Y, r, r * s, 0, 0, 7); g.clip(); g.fillStyle = '#000'; g.fillRect(X - r, Y - r * s, r * 2, r * 2 * s); g.globalCompositeOperation = 'lighter'; let l = g.createLinearGradient(X - r, 0, X + r, 0); l.addColorStop(0, 'rgb(0,0,0)'); l.addColorStop(1, 'rgb(255,0,0)'); g.fillStyle = l; g.fillRect(X - r, Y - r * s, r * 2, r * 2 * s); l = g.createLinearGradient(0, Y - r * s, 0, Y + r * s); l.addColorStop(0, 'rgb(0,0,255)'); l.addColorStop(1, 'rgb(0,255,255)'); g.fillStyle = l; g.fillRect(X - r, Y - r * s, r * 2, r * 2 * s); g.restore(); } };
    for (let i = 0; i < 260; i++) drop(rnd() * w, rnd() * w, .8 + rnd() * 1.6, 1); for (let i = 0; i < 46; i++) drop(rnd() * w, rnd() * w, 2.6 + rnd() * 3.4, 1 + rnd() * .35);
  })); dropT.wrapT = THREE.RepeatWrapping;
  yield; const paneMat = new THREE.ShaderMaterial({
    uniforms: { tFar: { value: farT }, tMid: { value: midT }, tNear: { value: nearT }, tDrop: { value: dropT }, t: { value: 0 }, gap: { value: 0 }, wet: { value: .5 }, tReal: { value: null }, real: { value: 0 } }, // gap: how far the right half is slid open, mm; wet: how hard it rains; tReal, real: the photograph of the harbour (the one on the roof), once it is there, instead of the drawn one
    vertexShader: 'varying vec3 vP; varying vec3 vC; void main(){ vP = position; vC = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tFar, tMid, tNear, tDrop, tReal; uniform float t, gap, wet, real; varying vec3 vP; varying vec3 vC;
      float hs(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y); }
      vec3 shot(float a, float h, float b) { // the photograph at this angle and height above the far shore, turned from dusk into a night of rain: the sky goes, the lights stay
        float x = (a - 0.34) / 2.72 + 0.5, y = h / 0.4498 + 0.178, over = max(0.0, y - 0.985); x = x < 0.0 ? -x : x > 1.0 ? 2.0 - x : x;
        vec3 p = texture2D(tReal, vec2(x, min(y, 0.985)), b + min(5.0, over * 60.0)).rgb; float l = max(p.r, max(p.g, p.b));
        p = p * vec3(0.27, 0.25, 0.37) + p * smoothstep(0.38, 0.85, l) * vec3(0.95, 0.8, 0.62); return mix(p, vec3(0.035, 0.03, 0.07), 0.75 * smoothstep(0.1, 0.5, h)); }
      vec3 harbour(vec3 d) {
        float l = length(d.xz), a = atan(d.x, -d.z), h = d.y / l + 0.055; vec3 c = vec3(0.0);
        if (h > 0.0) { c = shot(a, h, 0.0); vec2 q = vec2(a * 2.6 + t * 0.006, h * 7.0); float n = ns(q * 1.7) * 0.6 + ns(q * 4.3 + 7.0) * 0.4; c += vec3(0.085, 0.065, 0.11) * smoothstep(0.35, 0.8, n) * smoothstep(0.06, 0.3, h); } // low cloud, lit from below
        else { float dn = -h, w = ns(vec2(a * 60.0, dn * 420.0 - t * 0.9)) - 0.5 + 0.6 * (ns(vec2(a * 170.0, dn * 900.0 + t * 1.6)) - 0.5); for (int i = 0; i < 4; i++) { float f = (float(i) + 0.5 + w) / 4.0; c += shot(a + w * 0.006, max(0.003, dn * (0.5 + 1.6 * f)), 2.0) * 0.25; } c = c * vec3(0.62, 0.64, 0.74) * (0.8 + 0.7 * w) + vec3(0.008, 0.01, 0.022); }
        return mix(c, vec3(0.15, 0.115, 0.16), 0.34 * exp(-abs(h) * 13.0)); } // and the rain hangs between here and there
      float fall(vec2 a, float s, float v) { vec2 q = vec2(a.x * 70.0 + a.y * 2.6, a.y * 4.2) * s; float c = floor(q.x), r = fract(sin(c * 127.1) * 43758.5); q.y += t * v * (0.85 + 0.3 * r) + r * 17.0; float k = fract(sin(floor(q.y) * 311.7 + c * 74.7) * 43758.5); vec2 w = fract(q); return step(0.7, k) * smoothstep(0.3, 0.02, abs(w.x - 0.5)) * smoothstep(0.0, 0.5, w.y) * smoothstep(1.0, 0.75, w.y); }
      vec2 at(vec3 d, float D, float H) { vec2 p = vP.xy + d.xy * (D / -d.z); return vec2(p.x / (H * 2.0), clamp(p.y / H + 0.5, 0.002, 0.998)); }
      void main() {
        vec3 d = vP - vC; d.z = min(d.z, -1.0); vec2 w0 = d.xy / -d.z; float glass = 1.0 - step(920.0 - gap, vP.x) * step(1.0, gap), f = pow(1.0 - abs(normalize(d).z), 3.0) * glass;
        vec2 g = vP.xy / 640.0; vec4 a = texture2D(tDrop, g), b = texture2D(tDrop, g * vec2(1.6, 0.55) + vec2(0.31, t * 0.012 + 0.02 * sin(t * 0.7 + floor(g.x * 9.0))));
        vec2 n = (a.rg - 0.5) * a.b + (b.rg - 0.5) * b.b * 0.8; n *= glass; d.xy += n * d.z * 0.34;
        vec2 uf = at(d, 60000.0, 66000.0); vec3 c = texture2D(tFar, uf).rgb; if (real > 0.0) c = mix(c, harbour(d), real);
        vec2 pl = vec2(fract(t * 0.004) * 1.4 - 0.7, 0.80 + 0.05 * fract(t * 0.004)); float pd = length((uf - pl) * vec2(2.0, 1.0)); c += (vec3(1.0, 0.9, 0.8) * 0.8 + vec3(1.0, 0.1, 0.1) * step(0.86, fract(t * 0.8))) * smoothstep(0.0035, 0.0, pd);
        vec4 m = texture2D(tMid, at(d, 19000.0, 21000.0) + vec2(0.18, 0.0)); c = mix(c, m.rgb, m.a * (1.0 - real));
        vec4 q = texture2D(tNear, at(d, 6500.0, 9000.0) + vec2(0.62, 0.0)); c = mix(c, q.rgb, q.a);
        c += length(n) * 0.17 * vec3(0.75, 0.8, 1.0);                      // drops catch the light
        c += vec3(0.62, 0.7, 0.95) * wet * (1.0 - 0.45 * glass) * (0.16 * fall(w0, 1.0, 5.2) + 0.11 * fall(w0 + 3.1, 1.9, 7.0) + 0.07 * fall(w0 + 7.7, 3.3, 9.0)); // rain, near and further off
        c = c * (0.94 - 0.35 * f) + (vec3(0.075, 0.05, 0.045) * f + 0.008) * glass; // and the pane gives back a little of the room
        gl_FragColor = vec4(pow(c, vec3(2.2)) * 1.1, 1.0);
        #include <${parseInt(THREE.REVISION) > 151 ? 'colorspace_fragment' : 'encodings_fragment'}>
      }` });
  yield; const winPlane = mesh(new THREE.PlaneGeometry(WIN.z1 - WIN.z0, WIN.y1 - WIN.y0), paneMat, -WX + 6, (WIN.y0 + WIN.y1) / 2, (WIN.z0 + WIN.z1) / 2); winPlane.receiveShadow = false;
  winPlane.rotation.y = Math.PI / 2;
  for (const z of [WIN.z0, (WIN.z0 + WIN.z1) / 2, WIN.z1]) bOak.box('left', -WX, -WX + 74, WIN.y0 - 30, WIN.y1 + 30, z - 30, z + 30);
  for (const y of [WIN.y0, WIN.y1]) bOak.box('left', -WX, -WX + 72, y - 30, y + 30, WIN.z0 - 60, WIN.z1 + 60, { grain: 2 });
  bOak.box('left', -WX, -WX + 210, WIN.y0 - 62, WIN.y0 - 28, WIN.z0 - 90, WIN.z1 + 90, { grain: 2, side: .8 }); // the sill
  // the right half (from inside) runs on a rail in front of the other one
  const WMID = (WIN.z0 + WIN.z1) / 2, SW = (WIN.z1 - WIN.z0) / 2 - 24, SH2 = WIN.y1 - WIN.y0 - 64, mSash = M(0x1d1f24, { roughness: .42, metalness: .55 }), sashObj = node(-WX + 80, (WIN.y0 + WIN.y1) / 2, WIN.z0 + 28 + SW / 2);
  for (const s of [-1, 1]) { box(11, SH2, 34, mSash, 0, 0, s * (SW / 2 - 17), false, sashObj); box(11, 34, SW - 68, mSash, 0, s * (SH2 / 2 - 17), 0, false, sashObj); }
  box(22, 150, 12, M(0xb9bec8, { metalness: .85, roughness: .3 }), 14, -150, -SW / 2 + 17, false, sashObj);
  for (const y of [WIN.y0 + 32, WIN.y1 - 32]) box(16, 9, WIN.z1 - WIN.z0 - 40, mSash, -WX + 80, y, WMID);
  let winK = 0; const winRest = sashObj.position.z, setWindow = k => { winK = k; sashObj.position.z = winRest + k * 790; paneMat.uniforms.gap.value = k * 790; };
  const mSlat = M(0x2a2622, { roughness: 0.55, side: THREE.DoubleSide }), blinds = node(-WX + 95, WIN.y1 - 30, (WIN.z0 + WIN.z1) / 2), SLATS = 42;
  const slats = new THREE.InstancedMesh(new THREE.BoxGeometry(14, 2, WIN.z1 - WIN.z0 - 40), mSlat, SLATS); slats.frustumCulled = false; blinds.add(slats);
  const rail = box(30, 40, WIN.z1 - WIN.z0, mSlat, 0, 0, 0, true, blinds); box(40, 60, WIN.z1 - WIN.z0 + 60, mSlat, -5, 40, 0, false, blinds);
  for (const z of [-600, 600]) cyl(1.5, 1.5, 1, mSlat, 10, 0, z, false, blinds, 4).name = 'cord';
  yield; let blindK = .3; const slatO = new THREE.Object3D();
  function setBlinds(k) { // 0 right up .. 1 right down
    blindK = k; const drop = 40 + k * (WIN.y1 - WIN.y0 - 190); let st = 0;
    for (let i = 0; i < SLATS; i++) { const y = i * 48; slatO.position.set(0, y < drop ? -y : -drop - st++ * 3.4, 0); slatO.rotation.z = y < drop ? .55 : .05; slatO.updateMatrix(); slats.setMatrixAt(i, slatO.matrix); }
    slats.instanceMatrix.needsUpdate = true; slats.boundingSphere = null; const bot = drop + st * 3.4 + 20; rail.position.y = -bot; blinds.children.forEach(c => { if (c.name === 'cord') { c.scale.y = bot; c.position.y = -bot / 2; } });
  }
  setBlinds(blindK);
  const rad = node(-WX + 70, FLOOR + 380, (WIN.z0 + WIN.z1) / 2, group, Math.PI / 2);
  for (let i = 0; i < 16; i++) rbox(70, 520, 70, 20, M(0x3a3936, { roughness: .5, metalness: .4 }), -600 + i * 80, 0, 0, false, rad);

  /* ---------- the desk against the back wall ---------- */
  yield; const DESK = { x0: -1600, x1: 1600, z0: WZ + 10, z1: 520 };
  yield; const woodTex = canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#3a2416'; g.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { const y = rnd() * h; g.strokeStyle = `rgba(${rnd() > .5 ? '18,9,4' : '96,62,36'},${.15 + rnd() * .25})`; g.lineWidth = 1 + rnd() * 3; g.beginPath(); g.moveTo(0, y); for (let x = 0; x < w; x += 40) g.lineTo(x, y + Math.sin(x / 90 + i) * 6); g.stroke(); } });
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
  // three drawers that slide out
  const drawers = [], mDrawer = M(0x221811, { roughness: .5 }), mInside = M(0x5a4028, { roughness: .8 });
  for (let i = 0; i < 3; i++) {
    const d = node(0, 120 + i * 230, 0, dr); box(460, 200, 8, mDrawer, 0, 0, 323, true, d); box(120, 14, 14, M(0xb08a4a, { metalness: .8, roughness: .3 }), 0, 70, 332, false, d);
    box(420, 6, 540, mInside, 0, -80, 50, false, d); for (const s of [-1, 1]) box(8, 130, 540, mInside, s * 210, -20, 50, false, d); box(420, 130, 8, mInside, 0, -20, -216, false, d);
    if (i === 2) { for (let q = 0; q < 3; q++) { const c = mesh(new THREE.TorusGeometry(56 - q * 5, 6, 8, 30), M([0x17181b, 0x8a1f24, 0x17181b][q], { roughness: .6 }), -90 + q * 12, -70 + q * 9, 190, d); c.rotation.x = Math.PI / 2; } box(110, 26, 74, M(0xd9b27a, { roughness: .9 }), 90, -64, 200, false, d); }
    if (i === 1) { box(210, 14, 150, M(0x2c3a24, { roughness: .8 }), -60, -70, 190, false, d).rotation.y = .2; const key = node(110, -74, 210, d, .7); mesh(new THREE.TorusGeometry(12, 3, 8, 20), M(0xc9a24a, { metalness: .9, roughness: .3 }), 0, 0, 0, key).rotation.x = Math.PI / 2; box(44, 4, 4, M(0xc9a24a, { metalness: .9, roughness: .3 }), 32, 0, 0, false, key); box(4, 4, 12, M(0xc9a24a, { metalness: .9, roughness: .3 }), 48, 0, 6, false, key); }
    if (i === 0) for (let q = 0; q < 5; q++) box(250, 10, 180, M([0xe6dcc4, 0x9a7a46][q % 2], { roughness: 1 }), -20 + q * 4, -70 + q * 10.5, 170 + q * 5, false, d).rotation.y = q * .03;
    drawers.push({ obj: d, k: 0, open: false });
  }

  /* ---------- back wall: neon, the big screen, studio monitors on stands ---------- */
  yield; const neonTex = canvasTex(1600, 320, (g, w, h) => {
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
  yield; drawScreen({ step: -1 });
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
  yield; const frameM = M(0x0c0c0d, { roughness: .4, metalness: .3 });
  function poster(w, h, x, y, z, ry, draw, framed = true) {
    const g = node(x, y, z, group, ry);
    const t = canvasTex(512, Math.round(512 * h / w), draw);
    const on = Math.abs(x) > WX - 60 ? (x < 0 ? 'left' : 'right') : z > 0 ? 'front' : 'back';
    if (framed) { box(w + 40, h + 40, 24, frameM, 0, 0, 12, false, g); sh.wear(mesh(new THREE.PlaneGeometry(w, h), M(0xffffff, { map: t, roughness: .25, metalness: .05 }), 0, 0, 25, g), on); }
    else { sh.wear(mesh(new THREE.PlaneGeometry(w, h), M(0xffffff, { map: t, roughness: .8 }), 0, 0, 4, g), on); for (const [tx, ty] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) box(60, 22, 2, M(0xd9cfa8, { roughness: 1, transparent: true, opacity: .8 }), tx * (w / 2 - 20), ty * (h / 2 - 8), 6, false, g).rotation.z = tx * ty * .6; }
    return g;
  }
  const txt = (g, s, x, y, font, col, align = 'center') => { g.font = font; g.fillStyle = col; g.textAlign = align; g.fillText(s, x, y); g.textAlign = 'left'; };
  const CT = window.CONTACT || {}; // (the small print on three of them is mine: js/contact.js)
  const POSTERS = {
    classical: (g, w, h) => { g.fillStyle = '#efe6d2'; g.fillRect(0, 0, w, h); for (let i = 0; i < 14; i++) { g.strokeStyle = `rgba(150,110,40,${.25 + i * .04})`; g.lineWidth = 2; g.beginPath(); g.arc(w / 2, h * .42, 30 + i * 14, 0, 7); g.stroke(); } g.fillStyle = '#1c1a17'; g.beginPath(); g.ellipse(w / 2, h * .42, 34, 46, 0, 0, 7); g.fill(); txt(g, 'SYMPHONY', w / 2, h * .78, "700 56px Georgia, serif", '#1c1a17'); txt(g, 'NIGHTS', w / 2, h * .85, "italic 400 40px Georgia, serif", '#8a6a2a'); txt(g, 'Beethoven · Chopin · Debussy', w / 2, h * .92, "400 22px Georgia, serif", '#4a443a'); },
    rap: (g, w, h) => { g.fillStyle = '#f5d000'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; for (let y = 0; y < h * .55; y += 16) for (let x = (y / 16 % 2) * 8; x < w; x += 16) { g.beginPath(); g.arc(x, y, 3 + 4 * (1 - y / (h * .55)), 0, 7); g.fill(); } g.fillRect(w / 2 - 30, h * .2, 60, 150); g.beginPath(); g.arc(w / 2, h * .2, 52, 0, 7); g.fill(); txt(g, 'MIC', w / 2, h * .68, "900 130px Archivo, Impact, sans-serif", '#111'); txt(g, 'CHECK', w / 2, h * .82, "900 110px Archivo, Impact, sans-serif", '#111'); txt(g, 'RAP LIVE · ONE NIGHT ONLY', w / 2, h * .915, "700 24px Archivo, sans-serif", '#111'); txt(g, 'bookings: @' + CT.instagram, w / 2, h * .955, "700 22px Archivo, sans-serif", '#111'); },
    hiphop: (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#ff5fa2'); gr.addColorStop(1, '#2f5bff'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.fillRect(w * .18, h * .22, w * .64, h * .24); g.fillStyle = '#f2f2ee'; for (const cx of [w * .33, w * .67]) { g.beginPath(); g.arc(cx, h * .34, 52, 0, 7); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(cx, h * .34, 24, 0, 7); g.fill(); g.fillStyle = '#f2f2ee'; } g.fillRect(w * .3, h * .16, w * .4, 14); txt(g, 'BOOM', w / 2, h * .66, "900 118px Archivo, Impact, sans-serif", '#fff'); txt(g, 'BAP', w / 2, h * .8, "900 118px Archivo, Impact, sans-serif", '#111'); txt(g, 'HIP-HOP BLOCK PARTY · 90 BPM', w / 2, h * .92, "700 22px Archivo, sans-serif", '#fff'); },
    pop: (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2b0b3f'); gr.addColorStop(1, '#ff4fa0'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd1ec'; g.beginPath(); const cx = w / 2, cy = h * .36, s = 120; g.moveTo(cx, cy + s * .9); g.bezierCurveTo(cx - s * 1.6, cy - s * .2, cx - s * .6, cy - s * 1.2, cx, cy - s * .35); g.bezierCurveTo(cx + s * .6, cy - s * 1.2, cx + s * 1.6, cy - s * .2, cx, cy + s * .9); g.fill(); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,255,255,${rnd()})`; g.fillRect(rnd() * w, rnd() * h * .6, 3, 3); } txt(g, 'NEON', w / 2, h * .72, "800 110px 'Space Grotesk', sans-serif", '#fff'); txt(g, 'HEART', w / 2, h * .84, "800 92px 'Space Grotesk', sans-serif", '#ffd1ec'); txt(g, 'POP · WORLD TOUR', w / 2, h * .93, "600 24px 'Space Grotesk', sans-serif", '#fff'); },
    canto: (g, w, h) => { g.fillStyle = '#7a0d12'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f3c14b'; g.lineWidth = 6; g.strokeRect(22, 22, w - 44, h - 44); for (let i = 0; i < 9; i++) { g.strokeStyle = ['#ff4f9a', '#4fd6ff', '#f3c14b'][i % 3]; g.globalAlpha = .7; g.lineWidth = 4; g.beginPath(); g.moveTo(40, h * .52 - i * 12); g.lineTo(w - 40, h * .52 - i * 12); g.stroke(); } g.globalAlpha = 1; txt(g, '廣東歌', w / 2, h * .3, `900 120px ${HAN}`, '#f3c14b'); txt(g, '之夜', w / 2, h * .44, `900 90px ${HAN}`, '#ffe9b0'); txt(g, 'CANTOPOP', w / 2, h * .68, "900 84px Archivo, Impact, sans-serif", '#fff'); txt(g, 'NIGHT', w / 2, h * .79, "900 84px Archivo, Impact, sans-serif", '#ff4f9a'); txt(g, '香港 · HONG KONG', w / 2, h * .885, `700 26px ${HAN}`, '#f3c14b'); txt(g, '@' + CT.instagram, w / 2, h * .93, `700 22px ${HAN}`, '#ffe9b0'); },
    jazz: (g, w, h) => { g.fillStyle = '#123a6b'; g.fillRect(0, 0, w, h); g.fillStyle = '#e9e2cf'; g.beginPath(); g.arc(w * .62, h * .3, 110, 0, 7); g.fill(); g.fillStyle = '#0b1526'; g.save(); g.translate(w * .4, h * .42); g.rotate(-.5); g.fillRect(-14, -170, 28, 300); g.beginPath(); g.ellipse(0, 150, 60, 34, 0, 0, 7); g.fill(); g.restore(); txt(g, 'LATE', 40, h * .72, "italic 700 92px Georgia, serif", '#e9e2cf', 'left'); txt(g, 'SET', 40, h * .83, "italic 700 92px Georgia, serif", '#f0a20b', 'left'); txt(g, 'JAZZ TRIO · AT MIDNIGHT', 40, h * .91, "600 22px Inter, sans-serif", '#e9e2cf', 'left'); txt(g, 'tables: ' + CT.email, 40, h * .95, "600 20px Inter, sans-serif", '#f0a20b', 'left'); },
    rock: (g, w, h) => { g.fillStyle = '#0d0d0d'; g.fillRect(0, 0, w, h); g.fillStyle = '#e5484d'; g.beginPath(); g.moveTo(w * .55, h * .06); g.lineTo(w * .3, h * .38); g.lineTo(w * .5, h * .38); g.lineTo(w * .38, h * .6); g.lineTo(w * .72, h * .28); g.lineTo(w * .52, h * .28); g.closePath(); g.fill(); txt(g, 'AMPLI', w / 2, h * .74, "900 116px Archivo, Impact, sans-serif", '#f2f2ee'); txt(g, 'FIED', w / 2, h * .86, "900 116px Archivo, Impact, sans-serif", '#e5484d'); txt(g, 'ROCK · LOUD SINCE 1969', w / 2, h * .94, "700 22px Archivo, sans-serif", '#999'); },
    electronic: (g, w, h) => { g.fillStyle = '#0a0a0f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 18; i++) { g.strokeStyle = `hsl(${170 + i * 6},90%,${40 + i * 2}%)`; g.lineWidth = 3; g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * .12 + i * 18 + Math.sin(x / 40 + i * .6) * 20); g.stroke(); } txt(g, 'WARE', 40, h * .7, "800 120px 'Space Grotesk', sans-serif", '#12e5b0', 'left'); txt(g, 'HOUSE', 40, h * .82, "800 120px 'Space Grotesk', sans-serif", '#fff', 'left'); txt(g, '128 BPM · ALL NIGHT', 40, h * .92, "600 24px 'Space Grotesk', sans-serif", '#12e5b0', 'left'); },
  };
  yield; const PH = 840, PW = 600;
  // on the felt between the slats, a hand's breadth off the wall; the whiteboard has the wall left of the door
  const HANG = 38;
  poster(PW, PH, -WX + HANG, 1650, -440, Math.PI / 2, POSTERS.classical);
  poster(PW, PH, -WX + HANG, 1650, 230, Math.PI / 2, POSTERS.canto, false);
  poster(PW, PH, WX - HANG, 1650, 2950, -Math.PI / 2, POSTERS.rap, false);
  if (opt.frontWall) { poster(PW, PH, 1985, 1650, FZ - HANG, Math.PI, POSTERS.hiphop); poster(PW, PH, 2735, 1650, FZ - HANG, Math.PI, POSTERS.electronic, false); }
  // the big ones over the recording room's window
  [[POSTERS.jazz, false], [POSTERS.rock, true], [POSTERS.pop, true]].forEach(([d, fr], i) => poster(560, 784, WX - HANG, 2130, -240 + i * 660, -Math.PI / 2, d, fr));

  /* ---------- blueprints of the machine, pinned up on the back wall (line art rendered from the Blender files) ---------- */
  yield; const bpImgs = {};
  const bpImg = name => bpImgs[name] || (bpImgs[name] = (() => { const im = new Image(); im.src = bpBase + name + '.webp'; return im; })());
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
    sh.wear(mesh(new THREE.PlaneGeometry(w, h), M(0xffffff, { map: t, roughness: .7 }), 0, 0, 3, g), 'back');
    for (const [px, py] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) mesh(new THREE.SphereGeometry(11, 10, 8), M(COLS[(px + 1 + py + 1) % 4], { roughness: .35 }), px * (w / 2 - 25), py * (h / 2 - 25), 10, g);
    return g;
  }
  yield; blueprint(1040, 735, -2730, 1560, WZ + HANG, 0, { title: 'LAUNCHER, RACK + PINION', no: '1 / 1',
    views: (W, H, tbY) => [['launcher-assembled', 60, 60, W * .45, tbY - 80], ['launcher-exploded', W * .5, 60, W * .46, H - 120]],
    notes: ['1  PLUNGER RACK m1', '2  PINION m1 22T, 4 TEETH CUT', '3  SPRING 8 x 50', '4  TT GEAR MOTOR + MOTOR BOX', '5  LIMIT SWITCH', 'STROKE 12.6 mm'] });
  yield; const art = window.pulsyncArt(THREE, { group, node, box, rbox, mesh, M, canvasTex, sh, COLS, WZ, base: opt.room || 'room/' }); // and the drawing on six sheets of acrylic (room-art.js)

  /* ---------- front wall, left of the door: whiteboard you can draw on ---------- */
  yield; const BOARD_BG = '#f1f1ec';
  yield; const sketch = canvasTex(1750, 1000, (g, w, h) => window.pulsyncSigns.sketch(g, w, h, { COLS, pattern, bg: BOARD_BG, launcher: bpImg('launcher-assembled') })); // (room-signs.js)
  bpImg('launcher-assembled').addEventListener('load', () => { if (!sketch.userData.inked) sketch.userData.redraw(); });
  const wb = node(-1780, 1180, FZ - 66, group, Math.PI); wb.visible = !!opt.frontWall; // (from the corridor the wall it hangs on is the corridor's own)
  const mAluB = M(0xbfc2c8, { metalness: .6, roughness: .3 });
  box(2300, 1340, 30, mAluB, 0, 0, -10, false, wb);
  const boardSheet = sh.wear(mesh(new THREE.PlaneGeometry(2240, 1280), M(0xffffff, { map: sketch, roughness: 0.3 }), 0, 0, 7, wb), 'front', .8);
  box(2200, 30, 80, mAluB, 0, -680, 30, false, wb);
  const markers = [['#1b3a8a', 0x1b3a8a, -560], ['#e5484d', 0xe5484d, -470], ['#12a58a', 0x12a58a, -380], ['#222222', 0x222222, -290]].map(([css, c, x]) => {
    const g = node(x, -650, 45, wb); const b = cyl(13, 13, 120, M(0xf2f2ee, { roughness: .4 }), 0, 0, 0, false, g, 12); b.rotation.z = Math.PI / 2;
    const cap = cyl(14, 14, 40, M(c, { roughness: .4 }), -70, 0, 0, false, g, 12); cap.rotation.z = Math.PI / 2;
    return { obj: g, color: css, base: g.position.clone() };
  });
  const eraser = node(-120, -640, 45, wb);
  rbox(130, 40, 55, 8, M(0x2a2c31, { roughness: .8 }), 0, 0, 0, false, eraser); box(126, 12, 50, M(0xd8d0bd, { roughness: 1 }), 0, -24, 0, false, eraser);
  yield; yield* window.pulsyncSigns.build(THREE, { group, node, mesh, M, canvasTex, sh, FZ, WX, WZ, FLOOR, front: !!opt.frontWall }); if (opt.frontWall) band.picture(-1780, 2330, FZ - 40, Math.PI, 760, 1, 270);
  const board = { sheet: boardSheet, tex: sketch, canvas: sketch.userData.canvas, ctx: sketch.userData.ctx, bg: BOARD_BG, markers, eraser, group: wb, w: 2240, h: 1280 };

  /* ---------- carpets, cables, plant ---------- */
  yield; yield* band.carpets(); yield;
  const mCable = M(0x0e0e10, { roughness: 0.6 });
  const cable = (pts, r = 9, parent = group) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 40, r, 8), mCable, 0, 0, 0, parent);
  cable([[300, TOP - 30, -500], [400, -300, -600], [600, FLOOR + 14, -700], [1900, FLOOR + 14, -700], [1900, FLOOR + 14, WZ + 450]]);
  cable([[-200, TOP - 30, -520], [-300, -400, -640], [-700, FLOOR + 14, -720], [-1900, FLOOR + 14, -700], [-1900, FLOOR + 14, WZ + 450]]);
  cable([[1400, FLOOR + 300, WZ + 10], [1300, FLOOR + 12, WZ + 120], [900, FLOOR + 12, -400], [700, TOP - 30, -400]], 6);
  yield; const plant = yield* band.plant(2900, -420, [2100, WX - 60, WZ + 60, 700]); // in the corner between the slats and the window: every leaf stays inside the walls
  const { group: chair, solid: chairSolid } = band.chair(720, 1050, 0.55); // pushed back from the desk

  /* ---------- instruments: every one of them plays ---------- */
  yield; const instruments = [];   // { obj, name, voice?, kind }
  const mChrome = M(0xd0d3d8, { metalness: .95, roughness: .18 });
  const mBrass = M(0xc9a24a, { metalness: .9, roughness: .28 });
  const mHead = M(0xf2f1ec, { roughness: .55 });
  const mSteel = M(0x2a2c31, { roughness: 0.45, metalness: 0.7 });
  // drum kit on the right, turned so that from the stool you look over the drums at the screen
  const kickHead = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#111215'; g.beginPath(); g.arc(256, 256, 256, 0, 7); g.fill(); g.font = `700 92px ${SG}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const gr = g.createLinearGradient(60, 0, 452, 0); COLS.forEach((c, i) => gr.addColorStop(i / 3, c)); g.fillStyle = gr; g.fillText('PULSYNC', 256, 256); g.strokeStyle = '#2a2b30'; g.lineWidth = 14; g.beginPath(); g.arc(256, 256, 240, 0, 7); g.stroke(); });
  yield; const drums = yield* band.drums(1980, 880, -2.12, kickHead); instruments.push(...drums.list);
  // amp stack in the back-right corner
  const grille = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#16171a'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 4) for (let x = (y / 4) % 2 * 2; x < w; x += 4) { g.fillStyle = `rgba(255,255,255,${.05 + rnd() * .05})`; g.fillRect(x, y, 2, 2); } });
  const stack = node(-2730, FLOOR, WZ + 330, group, 0.3);
  rbox(760, 760, 360, 14, M(0x18191c, { roughness: .8 }), 0, 380, 0, true, stack);
  mesh(new THREE.PlaneGeometry(680, 680), M(0xffffff, { map: grille, roughness: 1 }), 0, 380, 181, stack);
  rbox(760, 280, 320, 14, M(0x18191c, { roughness: .8 }), 0, 900, -10, true, stack);
  box(700, 90, 6, M(0xc9a24a, { metalness: .8, roughness: .3 }), 0, 870, 151, false, stack);
  for (let i = 0; i < 8; i++) cyl(14, 14, 18, M(0x111111, { roughness: .4 }), -300 + i * 70, 870, 160, false, stack, 16).rotation.x = Math.PI / 2;
  const stackLed = mesh(new THREE.CircleGeometry(9, 12), basic({ color: 0x331111 }), 300, 975, 152, stack);
  mesh(new THREE.PlaneGeometry(560, 100), M(0xffffff, { map: grille, roughness: 1 }), -60, 975, 151, stack);
  instruments.push({ obj: stack, name: 'Amp', kind: 'amp', led: stackLed });
  // front-right corner: guitar on a stand, tweed combo, pedalboard
  const gStand = node(2250, FLOOR, 2990, group, -2.8);
  for (let i = 0; i < 3; i++) { const a = i * 2.09; cyl(8, 8, 300, mSteel, Math.cos(a) * 120, 120, Math.sin(a) * 120, false, gStand, 6).rotation.set(Math.sin(a) * .5, 0, -Math.cos(a) * .5); }
  cyl(10, 10, 900, mSteel, 0, 450, -60, false, gStand, 8).rotation.x = -0.18;
  yield; const gtr = node(0, 280, 30, gStand); gtr.rotation.x = -0.2;
  const body = new THREE.Shape(); body.moveTo(0, -250); body.bezierCurveTo(190, -255, 215, -80, 150, 0); body.bezierCurveTo(130, 30, 150, 90, 165, 140); body.bezierCurveTo(150, 250, 40, 250, 20, 210); body.lineTo(-40, 180); body.bezierCurveTo(-60, 250, -180, 240, -175, 120); body.bezierCurveTo(-170, 60, -120, 30, -160, -20); body.bezierCurveTo(-225, -110, -180, -255, 0, -250);
  const bodyG = new THREE.ExtrudeGeometry(body, { depth: 40, bevelEnabled: true, bevelThickness: 8, bevelSize: 8, bevelSegments: 3, curveSegments: 24 });
  yield; const burst = canvasTex(512, 512, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w / 2); gr.addColorStop(0, '#f2b33d'); gr.addColorStop(0.55, '#c8641c'); gr.addColorStop(1, '#3a1206'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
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
  const guitarView = { p: new THREE.Vector3(1440, 820, 1640), t: new THREE.Vector3(2290, -100, 2930) }; // from the door's side: the drums stand between this corner and the desk
  const tweed = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#b89a5e'; g.fillRect(0, 0, w, h); for (let i = -h; i < w; i += 6) { g.strokeStyle = `rgba(70,45,15,${.25 + rnd() * .2})`; g.lineWidth = 2; g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); } noise(g, w, h, 2000, .08); }, [3, 3]);
  const combo = node(2890, FLOOR, 2890, group, -2.2);
  yield; rbox(620, 520, 280, 16, M(0xffffff, { map: tweed, roughness: .9 }), 0, 260, 0, true, combo);
  mesh(new THREE.PlaneGeometry(540, 330), M(0x4a321c, { roughness: 1 }), 0, 220, 141, combo);
  box(560, 70, 6, M(0x4a321c, { roughness: .6 }), 0, 445, 141, false, combo);
  for (let i = 0; i < 6; i++) cyl(12, 12, 14, M(0xe8e4d8, { roughness: .4 }), -200 + i * 70, 445, 148, false, combo, 14).rotation.x = Math.PI / 2;
  const comboLed = mesh(new THREE.CircleGeometry(8, 12), basic({ color: 0x331111 }), 240, 445, 149, combo);
  rbox(200, 30, 40, 14, M(0x2a1a0c, { roughness: .6 }), 0, 535, 0, true, combo);
  instruments.push({ obj: combo, name: 'Combo amp', kind: 'amp', led: comboLed });
  const pedals = node(2060, FLOOR, 2540, group, -2.9);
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
  const keys = node(-2900, FLOOR, 340, group, Math.PI / 2);
  yield; for (const sx of [-1, 1]) { const leg = box(40, 1100, 40, mSteel, sx * 520, 520, 0, true, keys); leg.rotation.x = 0.12; box(40, 30, 520, mSteel, sx * 520, 15, 0, true, keys); }
  box(1100, 30, 30, mSteel, 0, 700, 40, true, keys); box(1100, 30, 30, mSteel, 0, 1020, -80, true, keys);
  yield; const keyTex = (n) => canvasTex(1024, 160, (g, w, h) => { g.fillStyle = '#f5f4ef'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a9a8a0'; g.lineWidth = 2; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * w / n, 0); g.lineTo(i * w / n, h); g.stroke(); } g.fillStyle = '#111'; for (let i = 0; i < n; i++) { const k = i % 7; if (k === 2 || k === 6) continue; g.fillRect((i + 1) * w / n - w / n * 0.3, 0, w / n * 0.6, h * .6); } });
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
  // the recording room and what is in it (room-booth.js)
  yield; const booth = yield* window.pulsyncBooth(THREE, { group, M, mesh, box, cyl, node, rbox, basic, canvasTex, canvasSteps, rnd, sh, band, lit, glowDisc, stex, FLOOR, WX, WZ });
  yield; instruments.push({ obj: booth.mic.obj, name: 'Mic', kind: 'mic' });

  /* ---------- on the desk ---------- */
  yield; const on = (x, z, ry = 0) => node(x, TOP, z, group, ry);
  // the laptop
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
  yield; function drawLap() {
    const [cw, ch] = lapSize, S = 310 / (194 * lid.scale.y), W = 1280, H = Math.round(1280 / S);
    if (lapCanvas.width !== W || lapCanvas.height !== H) { lapCanvas.width = W; lapCanvas.height = H; lapTex.dispose(); }
    const g = lapCanvas.getContext('2d'), IN = "Inter, 'Segoe UI', sans-serif", clamp = (a, v, b) => Math.min(b, Math.max(a, v));
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#050608'; g.fillRect(0, 0, W, H);
    const pw = W * lapPage.w / 310, ph = pw * ch / cw, z = pw / cw;
    g.save(); g.beginPath(); g.rect((W - pw) / 2, (H - ph) / 2, pw, ph); g.clip(); g.translate((W - pw) / 2, (H - ph) / 2); g.scale(z, z);
    g.fillStyle = '#0b0c0f'; g.fillRect(0, 0, cw, ch);
    // section links
    g.font = `500 13px ${IN}`; const names = ['Introduction', 'How to play', 'How it works', 'Wiring', 'Bela', 'Build', 'Team'], pos = []; let x = 12, y = 8;
    for (const n of names) { const w = g.measureText(n).width + 20; if (x + w > cw - 12) { x = 12; y += 30; } pos.push([n, x + 10, y + 18]); x += w + 4; }
    const bar = y + 35; g.fillStyle = '#101116'; g.fillRect(0, 0, cw, bar); g.fillStyle = '#1d1f25'; g.fillRect(0, bar - 1, cw, 1);
    g.fillStyle = '#a9adb6'; pos.forEach(([n, a, b]) => g.fillText(n, a, b));
    const wrap = (txt, x0, y0, w, lh, font, col, colour = {}) => { g.font = font; let x = x0, y = y0; for (const word of txt.split(' ')) { const ww = g.measureText(word).width; if (x + ww > x0 + w && x > x0) { x = x0; y += lh; } g.fillStyle = colour[word.replace(/[^A-Z]/g, '')] || col; g.fillText(word, x, y); x += ww + g.measureText(' ').width; } return y; };
    const pad = clamp(16, cw * 0.04, 48), right = cw - pad - (cw > 700 ? 15 : 0), h2 = clamp(32, cw * 0.045, 54.4), le = clamp(17.6, cw * 0.0175 + 9, 22.4);
    g.fillStyle = '#ecebe6'; g.font = `700 ${h2}px ${SG}`; g.fillText('Introduction', pad, bar + 32 + h2 * 1.115);
    y = bar + 32 + h2 * 1.55 + 32;
    y = wrap('A multisensory rhythm instrument. Build a beat in CREATE, or feel a recorded performance in FEEL: four balls leap up clear tubes and a palm pad taps out every beat.', pad, y + le * 1.08, Math.min(735, right - pad), le * 1.45, `400 ${le}px ${IN}`, '#d6d5cf', { CREATE: '#e5484d', FEEL: '#12a58a' }) + le * 0.37;
    y = wrap('Francis Soo-Hoo & Chinemerem Afoka · Physical Computing, Dyson School of Design Engineering, Imperial College London · Dec 2026', pad, y + 13 + 15.5, right - pad, 21.7, `400 14px ${IN}`, '#a2a6ad') + 6;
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
  yield; function fitLaptop(cw, ch) {
    const a = cw / Math.max(1, ch), S = a >= 1.4 ? Math.min(a, 2.4) : 1.6, h = 310 / S;
    lapSize = [cw, ch]; lid.scale.y = h / 194;
    lapPage.w = Math.min(310, h * a); lapPage.h = lapPage.w / a; lapPage.hw = lapPage.w / 2; lapPage.hh = lapPage.h / 2 / lid.scale.y;
    drawLap();
  }
  fitLaptop(1280, 800); redraws.push(drawLap); // (again once the web fonts are in)
  // desk lamp (click to switch)
  const lampG = on(-1380, -560, 0.3); const mLampC = M(0x1f6b5a, { roughness: 0.4, metalness: 0.25 });
  cyl(70, 80, 22, mLampC, 0, 11, 0, true, lampG);
  const arm1 = new THREE.Group(); arm1.position.y = 24; arm1.rotation.z = -0.35; lampG.add(arm1); cyl(9, 9, 300, mSteel, 0, 150, 0, true, arm1, 10);
  const arm2 = new THREE.Group(); arm2.position.y = 300; arm2.rotation.z = -1.5; arm1.add(arm2); cyl(9, 9, 260, mSteel, 0, 130, 0, true, arm2, 10);
  const shade = new THREE.Group(); shade.position.y = 260; shade.rotation.z = 1.75; arm2.add(shade);
  mesh(new THREE.ConeGeometry(78, 120, 28, 1, true), M(0x1f6b5a, { side: THREE.DoubleSide, roughness: .4 }), 0, -60, 0, shade, true);
  yield; const bulbMat = basic({ color: 0xffe7c2 });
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
  yield; prop(glass, 'Glass of water', ['can', 40, 120, [0, 60, 0]], 420, 'glass', { up: true });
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
  yield; tray.updateMatrixWorld(true);
  COLS.forEach((c, i) => { const b = node(0, 0, 0); b.position.copy(tray.localToWorld(new THREE.Vector3(-90 + i * 60, 28.2, 0))); mesh(new THREE.SphereGeometry(20, 24, 16), M(c, { roughness: .3 }), 0, 0, 0, b, true); prop(b, 'Spare ball', ['ball', 20], 34, 'plastic', { e: .55, roll: .5 }); });
  const iron = on(430, -520, -0.4); rbox(150, 40, 110, 8, M(0x30323a, { roughness: .5, metalness: .4 }), 0, 20, 0, true, iron);
  mesh(new THREE.TorusGeometry(26, 5, 6, 20), mSteel, 30, 70, 0, iron).rotation.y = Math.PI / 2;
  cyl(14, 10, 200, M(0x1b3a8a, { roughness: .5 }), 70, 120, 0, true, iron, 12).rotation.z = -0.9;
  box(60, 14, 60, M(0xf0c040, { roughness: 1 }), -40, 47, 0, false, iron);
  const mm = on(1300, 20, -0.2); rbox(90, 30, 170, 8, M(0xf0a20b, { roughness: .6 }), 0, 15, 0, true, mm);
  yield; const mmScreen = canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#9fb59a'; g.fillRect(0, 0, w, h); g.fillStyle = '#1a2018'; g.font = 'bold 40px monospace'; g.fillText('3.30', 10, 48); });
  mesh(new THREE.PlaneGeometry(64, 34), M(0xffffff, { map: mmScreen, roughness: .4 }), 0, 31, -45, mm).rotation.x = -Math.PI / 2;
  cyl(22, 22, 12, M(0x222222), 0, 36, 25, false, mm); box(3, 3, 18, M(0xf2f1ec), 0, 43, 18, false, mm);
  prop(mm, 'Multimeter', ['box', 90, 30, 170, [0, 15, 0]], 320, 'plastic');
  const spool = on(720, -620); cyl(55, 55, 10, M(0x222222), 0, 5, 0, true, spool); cyl(38, 38, 40, M(0xe5484d, { roughness: .5 }), 0, 30, 0, true, spool); cyl(55, 55, 10, M(0x222222), 0, 55, 0, true, spool);
  prop(spool, 'Reel of wire', ['can', 55, 60, [0, 30, 0]], 260, 'plastic', { roll: .8 });
  [['#ffe066', 'tighten\nspring?'], ['#7ee0c3', '220 Ω\nall gates'], ['#ff9ec4', 'FEEL first\nbeat 1:04']].forEach(([c, tx], i) => {
    const t = canvasTex(256, 256, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, 0, w, 40); g.fillStyle = '#1a1a1a'; g.font = `600 40px ${SG}`; tx.split('\n').forEach((l, k) => g.fillText(l, 20, 110 + k * 54)); });
    const n = mesh(new THREE.PlaneGeometry(76, 76), M(0xffffff, { map: t, roughness: .9 }), [-130, 640, 1380][i], TOP + 2 + i * .3, [-560, -280, 400][i]);
    n.rotation.set(-Math.PI / 2, 0, [-0.2, 0.25, 0.1][i]);
  });
  const ruler = on(-960, -560, 0.15); box(300, 3, 34, M(0xc3c7cd, { roughness: .32, metalness: .85 }), 0, 3, 0, true, ruler); prop(ruler, 'Steel ruler', ['box', 300, 3, 34, [0, 3, 0], 1.4], 90, 'metal');
  const bb = on(712, -345, 0.3); box(165, 10, 55, M(0xf2f1ec, { roughness: .7 }), 0, 5, 0, true, bb);
  for (let i = 0; i < 8; i++) cyl(2.5, 2.5, 60, M(COLS[i % 4]), -60 + i * 17, 22, 0, false, bb, 6).rotation.x = Math.PI / 2 - .5;
  prop(bb, 'Breadboard', ['box', 165, 10, 55, [0, 5, 0]], 70, 'plastic');
  // scrap paper and a pencil to pick up
  const scrapTex = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#f2ecdc'; g.fillRect(0, 0, w, h); noise(g, w, h, 3000, .03, 0);
    g.strokeStyle = 'rgba(70,120,200,.28)'; g.lineWidth = 2; for (let y = 120; y < h; y += 56) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = 'rgba(229,72,77,.4)'; g.beginPath(); g.moveTo(110, 0); g.lineTo(110, h); g.stroke();
    g.fillStyle = '#5b5a55'; g.font = `400 40px ${HAND}`; g.fillText('scrap · pick up a pen', 140, 90);
  });
  yield; const scrap = on(-40, 400, 0.08);
  const scrapSheet = mesh(new THREE.PlaneGeometry(210, 210), M(0xffffff, { map: scrapTex, roughness: .95 }), 0, 1.5, 0, scrap); scrapSheet.rotation.x = -Math.PI / 2;
  surfs.push({ mesh: scrapSheet, tex: scrapTex, mm: 210 }); sheets.push({ grp: scrap, w: 210, h: 210, name: 'Scrap paper' });
  const scribble = { sheet: scrapSheet, tex: scrapTex, canvas: scrapTex.userData.canvas, ctx: scrapTex.userData.ctx, holder: scrap };
  // pencils and pens lying about the desk: pick any up and draw on any paper
  const pens = [];
  const PEN = { pen: { L: 150, r: 6.4, n: 18, m: 12 }, pencil: { L: 170, r: 5, n: 26, m: 7 }, felt: { L: 138, r: 6.6, n: 17, m: 11 }, marker: { L: 122, r: 10.6, n: 20, m: 24 }, high: { L: 112, r: 10.6, n: 17, m: 20 } }; // length, radius, nose, grams
  function penObj(x, z, ry, body, ink, kind, name) {
    const { L, r, n, m } = PEN[kind], p = node(x, TOP + r + 1.6, z, group, ry), X = o => { o.rotation.z = Math.PI / 2; return o; };
    if (kind === 'pen') {
      X(cyl(6, 6, L, M(body, { roughness: .35 }), 0, 0, 0, true, p, 14));
      X(cyl(6.6, 6.6, 52, M(0x16171a, { roughness: .4 }), L / 2 - 20, 0, 0, false, p, 14));
      box(30, 2, 3, mChrome, L / 2 - 26, 7, 0, false, p);
      X(mesh(new THREE.ConeGeometry(5, 18, 12), M(0x9a9da4, { metalness: .8, roughness: .3 }), -L / 2 - 9, 0, 0, p));
    } else if (kind === 'pencil') {
      X(cyl(5, 5, L, M(body, { roughness: .5 }), 0, 0, 0, true, p, 6));
      X(mesh(new THREE.ConeGeometry(5, 22, 6), M(0xd9b48a), -L / 2 - 11, 0, 0, p));
      X(mesh(new THREE.ConeGeometry(1.8, 7, 6), M(ink), -L / 2 - 23, 0, 0, p));
      X(cyl(5.4, 5.4, 18, M(0xe58fa0, { roughness: .8 }), L / 2 + 9, 0, 0, false, p, 8));
    } else { // a barrel, its cap pushed on the back, a collar and a nib in the ink's colour
      const fat = kind !== 'felt', mC = M(body, { roughness: .28 }), cap = fat ? 50 : 46;
      X(cyl(r - .9, r - .9, L, kind === 'high' ? mC : M(fat ? 0xf1efe8 : 0x1d1e22, { roughness: .35 }), 0, 0, 0, true, p, 20));
      X(cyl(r, r - .3, cap, mC, L / 2 - cap / 2 + 6, 0, 0, true, p, 20)); box(cap * .7, 1.8, 3.4, mC, L / 2 - cap / 2 + 4, r + .8, 0, false, p);
      if (fat) X(cyl(r - .7, r - .7, 16, M(kind === 'high' ? 0x1d1e22 : body, { roughness: .3 }), -L / 2 + 14, 0, 0, false, p, 20));
      X(cyl(r - 1.2, fat ? 4.4 : 2.2, n - 6, M(0x1d1e22, { roughness: .4 }), -L / 2 - (n - 6) / 2, 0, 0, false, p, 16));
      if (kind === 'high') box(8, 4.6, 5, M(ink, { roughness: .9 }), -L / 2 - n + 4, 0, 0, false, p); else X(cyl(fat ? 2.6 : 1.1, fat ? 1.9 : .6, 7, M(ink, { roughness: .8 }), -L / 2 - n + 3.5, 0, 0, false, p, 10));
    }
    const pen = { obj: p, name, ink: '#' + ink.toString(16).padStart(6, '0'), kind, tip: new THREE.Vector3(-L / 2 - n, 0, 0), slot: null, tipLen: L / 2 + n };
    pen.prop = prop(p, name, ['rod', kind === 'pencil' ? L + 34 : L + n, r, [kind === 'pencil' ? -8 : -n / 2, 0, 0]], m, kind === 'pencil' ? 'wood' : 'plastic', { pen, e: .32, mu: .4, roll: 1.1 });
    pens.push(pen); return pen;
  }
  yield; penObj(150, 410, 0.6, 0x0b3fd8, 0x0b3fd8, 'felt', 'Blue felt pen'); // the first one is what you get by clicking a sheet of paper
  penObj(-140, 440, 0.35, 0xe0101c, 0xe0101c, 'marker', 'Red marker');
  penObj(430, 480, -0.3, 0x00933f, 0x00933f, 'felt', 'Green felt pen');
  penObj(-80, 470, 0.2, 0x7a1fd6, 0x7a1fd6, 'felt', 'Purple felt pen');
  penObj(720, 380, 2.5, 0x2a2b30, 0x0c0c10, 'pen', 'Fine pen');
  penObj(-1050, 330, -0.9, 0xffe11a, 0xffee2e, 'high', 'Yellow highlighter');
  [[0xf0c040, 0x232327, 'pencil', 'Pencil'], [0x141416, 0x101014, 'marker', 'Black marker'], [0xff6a00, 0xff6a00, 'felt', 'Orange felt pen'], [0xe0101c, 0xe0101c, 'felt', 'Red felt pen'], [0x0097e6, 0x0097e6, 'marker', 'Sky blue marker'], [0xff5fa8, 0xff8cc6, 'high', 'Pink highlighter']]
    .forEach(([body, ink, kind, name], i) => { const pn = penObj(0, 0, 0, body, ink, kind, name), s = slotAt(i, pn.tipLen); pn.slot = i; pn.obj.position.copy(s.p); pn.obj.quaternion.copy(s.q); });

  /* ---------- a small LED inside each ball: a soft core of light seen through the shell, brighter on a hit ---------- */
  yield; function ledBall(mat, colour) {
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
  yield; const balls = [];
  if (opt.product) [-120, -40, 40, 120].forEach((x, i) => balls.push(mesh(new THREE.SphereGeometry(20, 20, 14), ledBall(new THREE.MeshStandardMaterial({ color: 0xfbfbf8, roughness: .42 }), COLS[i]), x, 106.7, -67, group, true)));

  /* ---------- documents, one per section, spread on the desk ---------- */
  yield; const DOCS = [
    { id: 'intro', title: 'Introduction', no: '01', c: COLS[0], x: -575, z: 235, r: 0.31 },
    { id: 'howto', title: 'How to play', no: '02', c: COLS[1], x: -1030, z: 70, r: -0.38 },
    { id: 'system', title: 'How it works', no: '03', c: COLS[3], x: 640, z: 225, r: -0.44 },
    { id: 'wiring', title: 'Wiring', no: '04', c: COLS[2], x: 865, z: -45, r: 0.16, w: 450, h: 318 },
    { id: 'build', title: 'Build', no: '05', c: '#9aa3b2', x: 285, z: 265, r: 0.13 },
    { id: 'team', title: 'Team', no: '06', c: '#d6d5cf', x: -225, z: 250, r: -0.19 },
    { id: 'bela', title: 'Bela handbook', no: '07', c: COLS[3], x: 468, z: -196, r: -0.06, thick: 7 },
  ];
  // coloured-pencil marks: many thin, slightly jittered strokes with grain
  const pencilLine = (g, pts, col, w = 6, passes = 3) => { g.save(); g.strokeStyle = col; g.lineCap = 'round'; g.lineJoin = 'round'; for (let k = 0; k < passes; k++) { g.globalAlpha = 0.35 + rnd() * 0.25; g.lineWidth = w * (0.5 + rnd() * 0.5); g.beginPath(); pts.forEach(([x, y], i) => { const jx = (rnd() - .5) * w * .5, jy = (rnd() - .5) * w * .5; i ? g.lineTo(x + jx, y + jy) : g.moveTo(x + jx, y + jy); }); g.stroke(); } g.restore(); };
  const hatch = (g, x, y, w, h, col) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.strokeStyle = col; g.lineWidth = 2.4; for (let i = -h; i < w; i += 7) { g.globalAlpha = 0.25 + rnd() * 0.3; g.beginPath(); g.moveTo(x + i + rnd() * 3, y + h); g.lineTo(x + i + h + rnd() * 3, y); g.stroke(); } g.restore(); };
  const head = (g, d, w, ink = '#121316', sub = '#6b6a64') => { pencilLine(g, [[10, 16], [w * .5, 20], [w - 10, 14]], d.c, 14, 4); g.fillStyle = sub; g.font = `400 26px ${HAND}`; g.fillText('PULSYNC · ' + d.no, 36, 76); g.fillStyle = ink; g.font = `700 ${d.title.length > 10 ? 54 : 66}px ${HAND}`; g.fillText(d.title, 32, 160); pencilLine(g, [[34, 178], [150, 182], [Math.min(w - 40, 60 + d.title.length * 34), 176]], d.c, 7, 3); };
  const paper = (g, w, h, col = '#f3efe4') => { g.fillStyle = col; g.fillRect(0, 0, w, h); noise(g, w, h, 1500, .025, 0); g.strokeStyle = 'rgba(0,0,0,.1)'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4); };
  yield; const lines = (g, x, y, w, n, gap = 30, col = '#8f8a7c') => { for (let i = 0; i < n; i++) { const L = w * (i % 4 === 3 ? .55 : .92), pts = []; for (let k = 0; k <= L; k += 18) pts.push([x + k, y + i * gap + Math.sin(k * .21 + i) * 4]); pencilLine(g, pts, col, 3, 2); } };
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
    wiring: (g, d, w, h) => { // an A3 blueprint: Francis's own schematic, small
      g.fillStyle = '#1e3a78'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff'; g.font = `700 44px ${HAND}`; g.fillText('Wiring', 32, 62); g.fillStyle = '#a9b6cc'; g.font = `400 20px ${HAND}`; g.fillText('PULSYNC · 04', 190, 60); g.fillStyle = '#ffd166'; g.fillText('3.3 V only!', w - 150, 60);
      if (plan.naturalWidth) { const iw = w - 44, ih = iw * 1485 / 2480; g.globalCompositeOperation = 'lighten'; g.drawImage(plan, 22, 80, iw, Math.min(ih, h - 98)); g.globalCompositeOperation = 'source-over'; }
      g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.strokeRect(12, 12, w - 24, h - 24);
    },
    build: (g, d, w, h) => { paper(g, w, h); head(g, d, w); lines(g, 36, 470, w - 72, 4); g.fillStyle = '#6b6a64'; g.font = `500 22px ${HAND}`; g.fillText('11 photos · laser-cut ply, 3D prints', 36, h - 40); },
    team: (g, d, w, h) => { paper(g, w, h); head(g, d, w); lines(g, 36, 520, w - 72, 3); },
    bela: (g, d, w, h) => { // the cover of a small spiral-bound book
      g.fillStyle = '#0f5f52'; g.fillRect(0, 0, w, h); noise(g, w, h, 2600, .05, 0); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, 0, 54, h);
      g.fillStyle = '#eafff8'; g.font = `700 84px ${SG}`; g.fillText('Bela', 84, 150); g.font = `500 34px ${SG}`; g.fillText('handbook', 88, 200); g.fillStyle = 'rgba(234,255,248,.75)'; g.font = `400 24px ${HAND}`; g.fillText('PULSYNC · 07', 88, 250);
      g.strokeStyle = 'rgba(234,255,248,.85)'; g.lineWidth = 3; g.strokeRect(150, 340, 210, 130); for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(234,255,248,.85)'; g.fillRect(166 + i * 23, 326, 10, 14); g.fillRect(166 + i * 23, 470, 10, 14); } g.font = '600 26px monospace'; g.fillText('BELA', 222, 414);
      g.beginPath(); for (let x = 0; x <= 320; x += 4) { const y = 560 + Math.sin(x * .07) * 30 * Math.sin(x / 320 * Math.PI); x ? g.lineTo(90 + x, y) : g.moveTo(90, y); } g.stroke();
    },
  };
  yield; const plan = new Image(); // the wiring sheet's drawing
  const mClip = M(0xb7bcc6, { metalness: .9, roughness: .25 });
  for (const [i, d] of DOCS.entries()) {
    yield; const grp = new THREE.Group(); grp.position.set(d.x, TOP + 1.2 + i * 0.5, d.z); grp.rotation.y = d.r; group.add(grp);
    const DW = d.w || 240, DH = d.h || 320, tex = canvasTex(DW * 2, DH * 2, (g, w, h) => DRAW[d.id](g, d, w, h), null, 1.6);
    if (d.id === 'wiring') { plan.onload = tex.userData.redraw; plan.src = media + 'wiring/schematic.svg'; }
    const sheet = mesh(new THREE.PlaneGeometry(DW, DH), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.05, side: THREE.DoubleSide }), 0, 0, 0, grp);
    sheet.rotation.x = -Math.PI / 2;
    const parts = [sheet], lift = [sheet];
    const flat = (w, h, m, x, y, z) => { const p = mesh(new THREE.PlaneGeometry(w, h), m, x, y, z, grp); p.rotation.x = -Math.PI / 2; parts.push(p); return p; };
    if (d.id === 'intro') { flat(DW + 40, DH + 20, M(0x9a7a46, { roughness: .9 }), 14, -0.6, 10); flat(90, 30, M(0x9a7a46, { roughness: .9 }), -60, -0.6, -DH / 2 - 10); }
    if (d.id === 'howto') { const c = mesh(new THREE.BoxGeometry(DW, 3, DH), M(0xf3efe4), 0, -1.6, 0, grp); parts.push(c); lift.push(c); }
    if (d.id === 'bela') { // pages, back cover, and the wire down the spine
      sheet.position.y = 6.4; const c = mesh(new THREE.BoxGeometry(DW - 5, 5, DH - 5), M(0xf3efe4, { roughness: .95 }), 1, 3.6, 0, grp, true), bk = mesh(new THREE.BoxGeometry(DW, 1, DH), M(0x0b463c, { roughness: .7 }), 0, .6, 0, grp), cv = mesh(new THREE.BoxGeometry(DW, .6, DH), bk.material, 0, 6, 0, grp); parts.push(c, bk, cv); lift.push(c, bk, cv);
      const coil = new THREE.InstancedMesh(new THREE.TorusGeometry(6.5, .9, 6, 16), mClip, 24), o3 = new THREE.Object3D(); for (let i = 0; i < 24; i++) { o3.position.set(-DW / 2 + 5, 4.4, -DH / 2 + 14 + i * 12.7); o3.updateMatrix(); coil.setMatrixAt(i, o3.matrix); } grp.add(coil); parts.push(coil); lift.push(coil);
    }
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
  }

  /* ---------- more paper: things that have nothing to do with anything, and drawings nobody finished ---------- */
  yield; function sheetOf(name, w, h, x, z, r, draw, o = {}) { // draw works in mm
    const y = o.y ?? TOP, k = o.k || 3, grp = node(x, y, z, group, r), tex = canvasTex(w, h, draw, null, k);
    const m = mesh(new THREE.PlaneGeometry(w, h), M(0xffffff, { map: tex, roughness: .95, side: THREE.DoubleSide }), 0, 0, 0, grp); m.rotation.x = -Math.PI / 2;
    const s = { grp, sheet: m, w, h, name, base: y }; surfs.push({ mesh: m, tex, mm: w }); sheets.push(s); return s;
  }
  const plain = (g, w, h, c = '#f4f0e6') => { g.fillStyle = c; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(90,70,40,${rnd() * .05})`; g.fillRect(rnd() * w, rnd() * h, .6, .6); } g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = .5; g.strokeRect(0, 0, w, h); };
  const crease = (g, w, h, n) => { for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, a = rnd() * 6.3, l = 20 + rnd() * 60; for (const [d, c] of [[0, 'rgba(0,0,0,.10)'], [.7, 'rgba(255,255,255,.5)']]) { g.strokeStyle = c; g.lineWidth = .5; g.beginPath(); g.moveTo(x + d, y + d); g.lineTo(x + Math.cos(a) * l + d, y + Math.sin(a) * l + d); g.stroke(); } } };
  const hand = (g, s, x, y, size, col = '#33322e', w = 400) => { g.fillStyle = col; g.font = `${w} ${size}px ${HAND}`; g.fillText(s, x, y); };
  const bpGrid = (g, w, h) => { g.fillStyle = '#1b3f7a'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = .3; for (let i = 0; i < w; i += 7) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); } for (let i = 0; i < h; i += 7) { g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = .7; g.strokeRect(6, 6, w - 12, h - 12); };
  const dash = (g, pts, on = true) => { g.setLineDash(on ? [5, 2, 1, 2] : []); g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.setLineDash([]); };
  // the pad housing: the left half is inked, the right half is still faint construction lines
  sheetOf('Half-finished blueprint', 420, 297, 30, 125, -0.11, (g, w, h) => {
    bpGrid(g, w, h); const x = 70, y = 70, bw = 210, bh = 150;
    g.save(); g.beginPath(); g.rect(0, 0, 176, h); g.clip(); g.strokeStyle = '#eaf1ff'; g.lineWidth = 1.1; g.strokeRect(x, y, bw, bh); g.lineWidth = .7; g.strokeRect(x + 10, y + 10, bw - 20, bh - 20); for (const cy of [y + 45, y + 105]) { g.beginPath(); g.arc(x + 58, cy, 16, 0, 7); g.stroke(); g.beginPath(); g.arc(x + 58, cy, 5, 0, 7); g.stroke(); } g.restore();
    g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = .4; g.strokeRect(x, y, bw, bh); g.strokeRect(x + 10, y + 10, bw - 20, bh - 20); g.beginPath(); g.arc(x + 152, y + 75, 30, 0, 7); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.4)'; dash(g, [[x - 20, y + 75], [x + bw + 30, y + 75]]); dash(g, [[x + 105, y - 20], [x + 105, y + bh + 25]]);
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = .5; dash(g, [[x, y + bh + 22], [x + 105, y + bh + 22]], false); for (const e of [x, x + 105]) dash(g, [[e, y + bh + 18], [e, y + bh + 26]], false);
    hand(g, '?', x + 48, y + bh + 19, 11, '#fff'); hand(g, 'PAD HOUSING', 24, 34, 13, '#fff', 700); hand(g, 'draft, not finished', 24, 47, 9, '#a9c0f0'); hand(g, 'other half tomorrow', 262, 122, 11, '#ffd166'); g.strokeStyle = '#ffd166'; g.lineWidth = .8; dash(g, [[258, 126], [236, 138], [244, 131]], false); dash(g, [[236, 138], [246, 139]], false);
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = .6; g.strokeRect(w - 126, h - 46, 114, 34); hand(g, 'SHEET  ? / ?', w - 120, h - 30, 9, '#cfdcf7'); hand(g, 'CHECKED BY', w - 120, h - 18, 7, '#a9c0f0');
  });
  yield; sheetOf('Half-finished blueprint', 297, 210, 1290, 45, 0.52, (g, w, h) => {
    bpGrid(g, w, h); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = .4; dash(g, [[60, 105], [200, 105]]); dash(g, [[130, 35], [130, 175]]);
    g.strokeStyle = '#eaf1ff'; g.lineWidth = 1; g.beginPath(); g.arc(130, 105, 48, -2.2, 1.3); g.stroke(); g.beginPath(); g.arc(130, 105, 20, 0, 7); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = .4; g.beginPath(); g.arc(130, 105, 48, 0, 7); g.stroke(); g.beginPath(); g.arc(130, 105, 34, 0, 7); g.stroke();
    hand(g, 'BALL CUP', 20, 28, 12, '#fff', 700); hand(g, 'side view here', 210, 100, 9, 'rgba(255,255,255,.45)'); g.strokeStyle = 'rgba(255,255,255,.25)'; g.setLineDash([3, 3]); g.strokeRect(204, 60, 78, 80); g.setLineDash([]); coffeeRing(g, 238, 176, 26);
  });
  sheetOf('Half a tune', 210, 297, -475, 30, 0.41, (g, w, h) => {
    plain(g, w, h, '#f6f1e2'); hand(g, 'idea no. 7', 18, 24, 12, '#3a3934', 700); g.strokeStyle = 'rgba(40,40,40,.75)'; g.lineWidth = .35;
    for (let s = 0; s < 7; s++) for (let l = 0; l < 5; l++) { const y = 42 + s * 35 + l * 4; g.beginPath(); g.moveTo(14, y); g.lineTo(w - 14, y); g.stroke(); }
    const tune = [3, 3, 4, 5, 5, 4, 3, 2, 1, 1, 2, 3, 3, 2, 2]; g.fillStyle = g.strokeStyle = '#1c1c1a';
    for (let i = 0; i < 22; i++) { const s = Math.floor(i / 9), k = i % 9, x = 36 + k * 19, y = 58 + s * 35 - (tune[i] ?? 3 + Math.round(rnd() * 3)) * 2; if (i > 20) break; g.save(); g.translate(x, y); g.rotate(-.35); g.beginPath(); g.ellipse(0, 0, 2.7, 1.9, 0, 0, 7); g.fill(); g.restore(); g.lineWidth = .7; g.beginPath(); g.moveTo(x + 2.4, y); g.lineTo(x + 2.4, y - 13); g.stroke(); if (k % 4 === 3) { g.lineWidth = .4; g.beginPath(); g.moveTo(x + 10, 42 + s * 35); g.lineTo(x + 10, 58 + s * 35); g.stroke(); } }
    pencilLine(g, [[34, 116], [110, 126], [60, 121], [150, 112]], '#8a8880', 1.2, 3); hand(g, 'then what?', 86, 150, 11, '#b0282e');
  });
  sheetOf('Doodles', 148, 210, -845, 325, -0.56, (g, w, h) => {
    plain(g, w, h, '#fbf8ef'); g.strokeStyle = 'rgba(80,130,200,.22)'; g.lineWidth = .3; for (let i = 0; i < w; i += 5) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); } for (let i = 0; i < h; i += 5) { g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
    const P = (pts, c = '#2b2b30', lw = 1.1) => pencilLine(g, pts, c, lw, 2), cir = (x, y, r, c, a0 = 0, a1 = 6.4) => { const p = []; for (let a = a0; a <= a1; a += .3) p.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); P(p, c); };
    P([[24, 60], [24, 28], [58, 28], [58, 60], [24, 60]]); P([[24, 28], [36, 18], [70, 18], [58, 28]]); P([[70, 18], [70, 50], [58, 60]]);
    P([[92, 30], [120, 30], [120, 54], [92, 54], [92, 30]]); cir(100, 40, 3); cir(112, 40, 3); P([[98, 48], [114, 48]]); P([[106, 30], [106, 22]]); cir(106, 20, 2, '#b0282e'); P([[96, 54], [96, 64]]); P([[116, 54], [116, 64]]);
    const sp = []; for (let a = 0; a < 22; a += .3) sp.push([40 + Math.cos(a) * a, 110 + Math.sin(a) * a]); P(sp, '#1b3a8a', .9); const sr = []; for (let i = 0; i < 60; i++) sr.push([96 + Math.sin(i * .9) * 12, 84 + i * 1]); P(sr, '#6b6a64'); const st = []; for (let i = 0; i <= 5; i++) { const a = i * 2.513 - 1.57; st.push([40 + Math.cos(a) * 16, 168 + Math.sin(a) * 16]); } P(st, '#d99a00', 1.4); hand(g, 'zzz', 100, 180, 16, '#8a8880'); hand(g, 'zz', 122, 168, 11, '#a5a39a');
  });
  yield; sheetOf('To-do list', 100, 150, 462, 55, 0.27, (g, w, h) => { plain(g, w, h, '#fff6c9'); hand(g, 'To do', 10, 18, 12, '#222', 700); ['milk', 'solder', 'AA batteries', 'new strings', 'tidy the desk', 'sleep'].forEach((t, i) => { const y = 36 + i * 17; g.strokeStyle = '#444'; g.lineWidth = .6; g.strokeRect(10, y - 7, 7, 7); hand(g, t, 23, y, 10); if (i < 2) pencilLine(g, [[10, y - 5], [13, y], [21, y - 10]], '#12a58a', 1.4, 2); if (i === 4) pencilLine(g, [[22, y - 3], [80, y - 4]], '#b0282e', 1, 2); }); });
  sheetOf('Noughts and crosses', 120, 120, 842, 398, -0.31, (g, w, h) => { plain(g, w, h); const L = p => pencilLine(g, p, '#2b2b30', 1.2, 2); L([[46, 16], [45, 102]]); L([[76, 16], [77, 102]]); L([[16, 44], [104, 45]]); L([[16, 74], [104, 73]]); const X = (x, y) => { pencilLine(g, [[x - 8, y - 8], [x + 8, y + 8]], '#b0282e', 1.5, 2); pencilLine(g, [[x + 8, y - 8], [x - 8, y + 8]], '#b0282e', 1.5, 2); }, O = (x, y) => { const p = []; for (let a = 0; a < 6.5; a += .4) p.push([x + Math.cos(a) * 9, y + Math.sin(a) * 9]); pencilLine(g, p, '#1b3a8a', 1.5, 2); }; X(60, 59); O(30, 30); X(91, 30); O(30, 89); hand(g, 'your turn', 62, 114, 9, '#8a8880'); });
  sheetOf('Receipt', 58, 140, 1405, 175, 0.74, (g, w, h) => { plain(g, w, h, '#fbfbf8'); g.fillStyle = '#444'; g.textAlign = 'center'; g.font = '700 6px monospace'; g.fillText('TEA', w / 2, 12); g.font = '400 4.6px monospace'; ['- - - - - - - -', '1 x milk tea', 'less sugar', 'no ice', '1 x egg waffle', '- - - - - - - -', 'number 88', 'thank you'].forEach((t, i) => g.fillText(t, w / 2, 24 + i * 9)); for (let i = 0; i < 34; i++) if (rnd() > .4) g.fillRect(10 + i * 1.1, 104, .4 + rnd() * .6, 18); g.textAlign = 'left'; crease(g, w, h, 6); });
  sheetOf('Blank sheet', 210, 148, -905, -175, 0.32, (g, w, h) => plain(g, w, h));
  sheetOf('Blank sheet', 210, 297, -1345, 300, 0.22, (g, w, h) => { plain(g, w, h); crease(g, w, h, 5); });
  const RUG = FLOOR + 10;
  sheetOf('Half-finished blueprint', 420, 297, -620, 900, 0.7, (g, w, h) => { bpGrid(g, w, h); g.strokeStyle = '#eaf1ff'; g.lineWidth = 1; dash(g, [[60, 220], [60, 90], [150, 90]], false); g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = .4; g.strokeRect(60, 90, 250, 130); hand(g, 'LID v3 ?', 24, 36, 14, '#fff', 700); pencilLine(g, [[70, 100], [300, 210]], '#e5484d', 2.4, 3); pencilLine(g, [[300, 100], [70, 212]], '#e5484d', 2.4, 3); crease(g, w, h, 16); }, { y: RUG, k: 2 });
  sheetOf('Blank sheet', 210, 297, 420, 1290, -0.5, (g, w, h) => { plain(g, w, h); crease(g, w, h, 12); }, { y: RUG, k: 2 });

  /* ---------- small things with weight ---------- */
  // the Bela itself: a Gem on its PocketBeagle (drawn at the machine's scale)
  yield; const belaT = canvasTex(360, 560, (g, w, h) => {
    g.fillStyle = '#15171c'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(120,150,140,.25)'; g.lineWidth = 3; for (let i = 0; i < 26; i++) { const x = 70 + (i * 53) % 220, y = 40 + (i * 97) % 460; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 30, y + 30); g.lineTo(x + 30, y + 80); g.stroke(); }
    g.fillStyle = '#c9a84a'; for (const x of [22, 318]) for (let i = 0; i < 18; i++) { g.beginPath(); g.arc(x, 60 + i * 26, 7, 0, 7); g.arc(x + (x < 99 ? 24 : -24) * .9, 60 + i * 26, 7, 0, 7); g.fill(); }
    g.fillStyle = '#f2f2ee'; g.font = `700 54px ${SG}`; g.fillText('Bela', 108, 96); g.font = `500 22px ${SG}`; g.fillText('GEM STEREO', 108, 126); g.font = '600 18px monospace'; g.fillText('3.3 V I/O', 116, 520);
  });
  const belaB = on(664, -205, .2), belaLeds = [];
  { const Z = 1.5, g = node(0, 0, 0, belaB); g.scale.setScalar(Z); const pcb = M(0x15171c, { roughness: .5 }), pin = M(0x0d0e10, { roughness: .5 }), tin = M(0xbfc3ca, { metalness: .85, roughness: .3 });
    box(35, 1.6, 55, pcb, 0, 3, 0, true, g); box(36, 1.6, 56, pcb, 0, 12.4, 0, true, g); const top = mesh(new THREE.PlaneGeometry(36, 56), M(0xffffff, { map: belaT, roughness: .42 }), 0, 13.3, 0, g); top.rotation.x = -Math.PI / 2;
    for (const s of [-1, 1]) box(5, 8, 46, pin, s * 14.2, 8, 0, true, g); box(13, 1.6, 13, pin, 0, 14, 5, true, g); box(7, 1.4, 7, pin, -1, 14, -9, false, g); box(9, 3.4, 7, tin, 0, 5.2, 26, false, g); // the chips, the USB socket
    for (const s of [-1, 1]) box(8.5, 5.4, 7, M(0xf1efe8, { roughness: .5 }), s * 6.5, 15.6, -23.5, true, g); // the audio in and out plugs
    for (let i = 0; i < 4; i++) { const m = new THREE.MeshBasicMaterial({ color: 0x2f7bff }); belaLeds.push(mesh(new THREE.BoxGeometry(1.8, .9, 1.1), m, -6 + i * 4, 13.8, 19, g)); }
    prop(belaB, 'Bela board', ['box', 54, 22, 84, [0, 12, 0]], 60, 'plastic', { id: 'bela', up: true, tip: ' · the brain of PULSYNC' }); }
  const mBlk = M(0x17181b, { roughness: .45 }), mRub = M(0x101113, { roughness: .9 });
  // screwed-up paper, and a wire bin to throw it at
  const ballGeo = (() => { const g = new THREE.IcosahedronGeometry(31, 3), p = g.attributes.position, h = (x, y, z) => { const s = Math.sin(Math.round(x * 9) * 12.99 + Math.round(y * 9) * 78.2 + Math.round(z * 9) * 37.7) * 43758.5; return s - Math.floor(s); }; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .8 + .26 * h(x, y, z); p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; })();
  yield; const mPaper = M(0xe9e4d6, { roughness: 1, flatShading: true });
  const bin = node(-2170, FLOOR, 640), BIN = { x: -2170, z: 640, r: 130, h: 300 }; // (clear of the big carpet, which starts at -2000)
  yield; { const t = canvasTex(256, 256, (g, w) => { g.strokeStyle = '#fff'; g.lineWidth = 5; for (let i = -w; i < w * 2; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + w, w); g.moveTo(i + w, 0); g.lineTo(i, w); g.stroke(); } }, [6, 2]);
    mesh(new THREE.CylinderGeometry(130, 105, 300, 28, 1, true), M(0x55585f, { alphaMap: t, alphaTest: .4, side: THREE.DoubleSide, roughness: .4, metalness: .8 }), 0, 150, 0, bin, true); cyl(105, 105, 6, mBlk, 0, 3, 0, false, bin); mesh(new THREE.TorusGeometry(130, 5, 8, 36), mBlk, 0, 300, 0, bin).rotation.x = Math.PI / 2; }
  const boxes = [{ c: [-200, FLOOR + 5, 1800], h: [1800, 5, 1300] }, { c: [BIN.x, FLOOR + 3, BIN.z], h: [90, 4, 90] }]; // rug, bin floor, then the bin's wall
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; boxes.push({ c: [BIN.x + Math.cos(a) * 124, FLOOR + 150, BIN.z + Math.sin(a) * 124], h: [33, 150, 6], ry: -(a + Math.PI / 2) }); }
  [[-2020, FLOOR + 27, 440], [-1590, FLOOR + 27, 430], [-1610, RUG + 27, 660], [-2085, FLOOR + 27, 810], [-1500, RUG + 27, 1010], [-1185, TOP + 27, 215], [1000, TOP + 27, 175]].forEach(([x, y, z], i) => { const b = node(x, y, z, group, i); b.rotation.x = i * 1.3; mesh(ballGeo, mPaper, 0, 0, 0, b, true); prop(b, 'Screwed-up paper', ['ball', 27], 9, 'paper', { id: 'ball', e: .3, mu: .8, roll: 5, air: .9, tip: ' · throw it in the bin' }); });
  // a rolled-up drawing with an elastic band
  { const r = node(-790, TOP + 21.5, -690, group, .06); cyl(20, 20, 380, M(0x234a8a, { roughness: .8, side: THREE.DoubleSide }), 0, 0, 0, true, r, 24).rotation.z = Math.PI / 2; for (const s of [-1, 1]) { cyl(18, 18, 2, M(0xf1ede2, { roughness: 1 }), s * 190, 0, 0, false, r, 24).rotation.z = Math.PI / 2; mesh(new THREE.TorusGeometry(10, 1, 6, 20), M(0x234a8a), s * 191.2, 0, 0, r).rotation.y = Math.PI / 2; } mesh(new THREE.TorusGeometry(20.6, 1.4, 6, 24), M(0xb0282e, { roughness: .7 }), 40, 0, 0, r).rotation.y = Math.PI / 2; prop(r, 'Rolled-up drawing', ['rod', 380, 20], 60, 'paper', { roll: 1.6 }); }
  // dice (opposite faces add up to seven), batteries, a rubber, a screwdriver, sticky tape
  const dieTex = canvasTex(384, 64, g => { g.fillStyle = '#f3efe4'; g.fillRect(0, 0, 384, 64); g.fillStyle = '#141416'; [1, 6, 2, 5, 3, 4].forEach((n, f) => { const at = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]] }[n]; at.forEach(([i, j]) => { g.beginPath(); g.arc(f * 64 + 16 + i * 16, 16 + j * 16, 6, 0, 7); g.fill(); }); }); });
  const dieGeo = new THREE.BoxGeometry(18, 18, 18); { const uv = dieGeo.attributes.uv; for (let i = 0; i < 24; i++) uv.setX(i, (Math.floor(i / 4) + uv.getX(i)) / 6); }
  [[566, 462, .4], [600, 440, 1.2]].forEach(([x, z, r]) => { const d = node(x, TOP + 10.6, z, group, r); mesh(dieGeo, M(0xffffff, { map: dieTex, roughness: .3 }), 0, 0, 0, d, true); prop(d, 'Die', ['box', 18, 18, 18], 8, 'plastic', { id: 'die', e: .42, tip: ' · click to roll' }); });
  [[770, -190, .5], [800, -168, .9]].forEach(([x, z, r]) => { const b = node(x, TOP + 8.6, z, group, r); cyl(7, 7, 33, M(0x1b1c20, { roughness: .3, metalness: .4 }), -8, 0, 0, true, b, 20).rotation.z = Math.PI / 2; cyl(7.05, 7.05, 16, M(0xc98a2b, { roughness: .25, metalness: .8 }), 16, 0, 0, true, b, 20).rotation.z = Math.PI / 2; cyl(2.6, 2.6, 2, mChrome, 25, 0, 0, false, b, 12).rotation.z = Math.PI / 2; prop(b, 'AA battery', ['rod', 50, 7], 23, 'metal', { roll: .5 }); });
  { const e = on(268, 478, -.3); box(46, 14, 22, M(0xf4f3ef, { roughness: .9 }), 6, 8.5, 0, true, e); box(30, 14.6, 22.6, M(0x2b5fc0, { roughness: .7 }), -8, 8.5, 0, true, e); prop(e, 'Rubber', ['box', 58, 14, 22, [0, 8.5, 0]], 18, 'rubber', { id: 'rubber', e: .5, mu: .9 }); }
  { const s = node(668, TOP + 13, -22, group, .85); const h = mesh(new THREE.LatheGeometry([[0, 0], [9, 0], [11, 6], [10, 30], [11.5, 60], [8, 78], [5, 82], [0, 82]].map(([x, y]) => new THREE.Vector2(x, y)), 16), M(0xc23b22, { roughness: .35 }), 10, 0, 0, s, true); h.rotation.z = -Math.PI / 2; cyl(2.6, 2.6, 92, mChrome, -34, 0, 0, true, s, 10).rotation.z = Math.PI / 2; box(9, 1.2, 5, mChrome, -82, 0, 0, false, s); prop(s, 'Screwdriver', ['rod', 178, 8, [4, 0, 0]], 70, 'metal', { roll: .9 }); }
  { const t = on(-425, -625); mesh(new THREE.LatheGeometry([[25, 1.5], [36, 1.5], [36, 20], [25, 20], [25, 1.5]].map(([x, y]) => new THREE.Vector2(x, y)), 36), M(0xd8cfa6, { roughness: .2, transparent: true, opacity: .92 }), 0, 0, 0, t, true); cyl(25.4, 25.4, 18, M(0xb98f5a, { roughness: .9, side: THREE.DoubleSide }), 0, 10.7, 0, false, t, 36).geometry = new THREE.CylinderGeometry(25.4, 25.4, 18.4, 36, 1, true); prop(t, 'Sticky tape', ['can', 36, 19, [0, 11, 0]], 40, 'plastic', { roll: .6 }); }
  // studio headphones: padded band, steel sliders, cups with soft rings
  { const h = on(1050, 330, .8), mCup = M(0x1b1c20, { roughness: .32, metalness: .35 }), mPad = M(0x0f0f11, { roughness: .85 }), arc = (R, z0, y, a0, a1, r, m, sq = 1) => { const p = []; for (let i = 0; i <= 20; i++) { const a = a0 + (a1 - a0) * i / 20; p.push(new THREE.Vector3(Math.cos(a) * R * .92, y, z0 - Math.sin(a) * R)); } const t = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 40, r, 10), m, 0, 0, 0, h, true); t.scale.y = sq; t.position.y = y * (1 - sq); return t; };
    arc(97, 4, 46, .12, Math.PI - .12, 5, mChrome, 2.2); arc(95, 4, 46, .5, Math.PI - .5, 9.5, mPad, 1.9);
    for (const s of [-1, 1]) { const c = node(s * 86, 46, 14, h, s * .06); c.rotation.z = s * .05;
      const L = (pts, m) => { const o = mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 36), m, 0, 0, 0, c, true); o.rotation.z = -s * Math.PI / 2; return o; };
      L([[0, 26], [22, 26], [36, 21], [42, 12], [42, 0], [0, 0]], mCup); L([[24, 0], [42, 0], [44.5, -6], [43, -15], [35, -19], [26, -15], [24, -6]], mPad); L([[0, 26.6], [15, 26.6]], M(0x8a5cf6, { roughness: .3, metalness: .5 })); L([[0, -4], [26, -4]], M(0x26272c, { roughness: 1, side: THREE.DoubleSide }));
      box(6, 9, 46, mChrome, s * 13, 0, -26, true, c); }
    const cb = [[-88, 6, 52], [-110, 4, 90], [-60, 4, 130], [20, 4, 118], [60, 4, 150], [130, 4, 140]]; mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cb.map(p => new THREE.Vector3(...p))), 40, 2.4, 6), mRub, 0, 0, 0, h);
    const pts = []; for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; for (const x of [68, 104]) pts.push([s * x, 46 + Math.cos(a) * 39, 14 + Math.sin(a) * 39, 5.5]); } for (const a of [.5, 1.1, 1.57, 2.04, 2.64]) pts.push([Math.cos(a) * 88, 46, 4 - Math.sin(a) * 96, 14]);
    prop(h, 'Headphones', ['pts', pts, [0, 46, 0], [3200, 7600, 7000]], 290, 'plastic', { id: 'phones', up: true, e: .12, tip: ' · put them on' }); }

  /* ---------- more instruments, small and big ---------- */
  yield; const varnish = canvasTex(256, 512, (g, w, h) => { const r = g.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, h * .55); r.addColorStop(0, '#d9812e'); r.addColorStop(.6, '#a84d16'); r.addColorStop(1, '#4a1a08'); g.fillStyle = r; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(60,20,5,${rnd() * .16})`; g.lineWidth = 1 + rnd() * 2; const x = rnd() * w; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 6, h * .3, x - 6, h * .6, x + rnd() * 8, h); g.stroke(); } });
  varnish.repeat.set(1 / 220, 1 / 370); varnish.offset.set(.5, .5);
  const mVarn = M(0xffffff, { map: varnish, roughness: .16, metalness: .08 }), mEbony = M(0x0f0c0a, { roughness: .35 }), mMaple = M(0x8a4a1c, { roughness: .3 });
  // the violin family: one drawing, two sizes
  function fiddle(parent, x, y, z, s, thick) {
    const v = node(x, y, z, parent); v.scale.setScalar(s); const b = new THREE.Shape(), half = [[60, -180, 104, -152, 104, -96], [104, -58, 82, -46, 68, -40], [50, -18, 50, 24, 62, 40], [80, 52, 86, 78, 84, 104], [82, 152, 50, 178, 0, 178]];
    b.moveTo(0, -178); half.forEach(c => b.bezierCurveTo(...c)); const ends = [[0, -178], ...half.map(c => [c[4], c[5]])]; for (let i = half.length - 1; i >= 0; i--) { const c = half[i], e = ends[i]; b.bezierCurveTo(-c[2], c[3], -c[0], c[1], -e[0], e[1]); }
    mesh(new THREE.ExtrudeGeometry(b, { depth: thick, bevelEnabled: true, bevelThickness: 7, bevelSize: 5, bevelSegments: 4, curveSegments: 16 }), mVarn, 0, 0, 0, v, true); const F = thick + 7;
    for (const k of [-1, 1]) mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-9, 34], [-4, 38], [-2, 30], [2, 2], [6, -28], [10, -34], [15, -30]].map(([a, c]) => new THREE.Vector3(k * (40 + a), c - 8, 0))), 24, 1.7, 6), mEbony, 0, 0, F + .2, v);
    const nk = box(24, 150, 18, mMaple, 0, 246, F - 6, true, v); nk.rotation.x = -.04; const fb = box(30, 262, 6, mEbony, 0, 190, F + 11, true, v); fb.rotation.x = -.035;
    box(26, 44, 20, mMaple, 0, 340, F - 4, true, v); const sc = cyl(13, 13, 22, mMaple, 0, 372, F - 8, true, v, 20); sc.rotation.z = Math.PI / 2; mesh(new THREE.TorusGeometry(7, 2.2, 6, 18), mEbony, 11.4, 372, F - 8, v).rotation.y = Math.PI / 2;
    for (let i = 0; i < 4; i++) { const p = cyl(3.2, 4.6, 46, mEbony, (i % 2 ? 1 : -1) * 16, 328 + i * 9, F - 4, false, v, 8); p.rotation.z = Math.PI / 2; }
    box(42, 4, 28, M(0xd9b27a, { roughness: .6 }), 0, -14, F + 14, true, v); const tp = box(34, 96, 7, mEbony, 0, -104, F + 14, true, v); tp.rotation.x = .05; if (s < 2) mesh(new THREE.SphereGeometry(30, 18, 10), mEbony, -52, -140, F + 8, v, true).scale.set(1.15, .8, .28); // chin rest
    for (let i = 0; i < 4; i++) { const w = [1, .85, .7, .5][i], st = cyl(w, w, 346, mChrome, -9 + i * 6, 148, F + 21.4, false, v, 5); st.rotation.x = -.028; const tl = cyl(w * .9, w * .9, 44, mChrome, -9 + i * 5, -36, F + 22.6, false, v, 4); tl.rotation.x = .13; }
    box(30, 4, 9, M(0xe9dfc6, { roughness: .5 }), 0, 322, F + 14, false, v);
    return v;
  }
  yield; function bowOf(parent, x, y, z, rz, s = 1) { const b = node(x, y, z, parent); b.rotation.z = rz; b.scale.setScalar(s); cyl(3, 4, 720, mMaple, 0, 0, 0, true, b, 8); box(3, 690, 1.6, M(0xefe9dc, { roughness: .8 }), 15, -4, 0, false, b); box(16, 34, 12, mEbony, 9, -330, 0, true, b); box(14, 10, 8, M(0xf0ead8), 7, 346, 0, false, b); return b; }
  const wallPlate = (x, y) => { const h = node(x, y, WZ + 2); rbox(70, 110, 18, 5, M(0x3a2417, { roughness: .5 }), 0, 0, 9, false, h); for (const s of [-1, 1]) { const c = cyl(5, 5, 60, mBlk, s * 22, 0, 45, false, h, 8); c.rotation.x = Math.PI / 2; } return h; };
  const violin = node(-1490, 1420, WZ + 26); wallPlate(-1490, 1420 + 1.35 * 315); const vio = fiddle(violin, 0, 0, 14, 1.35, 30), vioBow = bowOf(violin, 190, 60, 20, .05, 1.15); instruments.push({ obj: violin, name: 'Violin', kind: 'violin', tip: 'Violin · take it down and play', str: { node: vio, nut: 320, saddle: -14, end: 57, z: 58.4, open: [55, 62, 69, 76], names: 'GDAE', bow: vioBow, mid: 98, len: 590, out: true } });
  const cello = node(-2820, FLOOR, 2920, group, 2.2); // in the corner by the window
  { const c = node(0, 0, 0, cello); c.rotation.x = -.13; cello.userData.v = fiddle(c, 0, 520, 0, 2.15, 48); cyl(5, 5, 170, mChrome, 0, 70, 45, true, c, 8); for (const s of [-1, 1]) { const l = cyl(9, 9, 560, mBlk, s * 150, 250, -90, true, cello, 8); l.rotation.set(.32, 0, s * .22); } box(360, 16, 30, mBlk, 0, 330, -20, true, cello); cello.userData.bow = bowOf(c, 285, 560, 90, .02, 1.05); }
  instruments.push({ obj: cello, name: 'Cello', kind: 'cello', tip: 'Cello · sit down and play', str: { node: cello.userData.v, nut: 320, saddle: -14, end: 57, z: 76.4, open: [36, 43, 50, 57], names: 'CGDA', bow: cello.userData.bow, mid: 120, len: 470, turn: .62 } });
  // a ukulele on the other side of the screen
  const uke = node(1490, 1400, WZ + 26); wallPlate(1490, 1400 + 345);
  { const b = new THREE.Shape(); b.moveTo(0, -140); b.bezierCurveTo(80, -142, 102, -95, 92, -50); b.bezierCurveTo(84, -16, 66, -12, 68, 18); b.bezierCurveTo(72, 40, 76, 62, 70, 84); b.bezierCurveTo(60, 116, 30, 122, 0, 122); b.bezierCurveTo(-30, 122, -60, 116, -70, 84); b.bezierCurveTo(-76, 62, -72, 40, -68, 18); b.bezierCurveTo(-66, -12, -84, -16, -92, -50); b.bezierCurveTo(-102, -95, -80, -142, 0, -140);
    const g = node(0, 0, 14, uke); g.scale.setScalar(1.35); mesh(new THREE.ExtrudeGeometry(b, { depth: 52, bevelEnabled: true, bevelThickness: 3, bevelSize: 3, bevelSegments: 2, curveSegments: 16 }), M(0xb9793a, { roughness: .3 }), 0, 0, 0, g, true); mesh(new THREE.CircleGeometry(27, 30), M(0x120b07), 0, 26, 55.4, g); mesh(new THREE.RingGeometry(28, 33, 36), M(0xf0e2bd, { roughness: .5 }), 0, 26, 55.5, g); box(66, 12, 8, mEbony, 0, -66, 58, true, g); box(34, 250, 12, M(0x6e3f1c, { roughness: .4 }), 0, 215, 52, true, g); box(33, 196, 4, mEbony, 0, 190, 60, false, g); for (let i = 1; i <= 12; i++) box(33, 1.6, 1.4, mChrome, 0, 290 - 356 * (1 - 2 ** (-i / 12)), 62.4, false, g); for (const i of [5, 7, 10]) { const y = n => 290 - 356 * (1 - 2 ** (-n / 12)), d = mesh(new THREE.CircleGeometry(2.4, 14), M(0xf4f2ea, { roughness: .4 }), 0, (y(i) + y(i - 1)) / 2, 62.1, g); } box(34, 4, 6, M(0xf0ead8, { roughness: .5 }), 0, 291, 62, false, g); uke.userData.v = g; rbox(50, 76, 13, 5, M(0x6e3f1c, { roughness: .4 }), 0, 338, 50, true, g); for (let i = 0; i < 4; i++) { cyl(.9, .9, 356, M(0xf4f2ea), -9 + i * 6, 112, 64, false, g, 4); cyl(5, 5, 10, M(0xf0ead8), (i % 2 ? 1 : -1) * 31, 322 + (i >> 1) * 30, 50, false, g, 10).rotation.z = Math.PI / 2; } }
  instruments.push({ obj: uke, name: 'Ukulele', kind: 'uke', tip: 'Ukulele · take it down and play', str: { node: uke.userData.v, nut: 290, saddle: -66, end: 104, z: 64, open: [67, 60, 64, 69], names: 'GCEA', frets: 12, mid: 118, len: 540, out: true } });
  // The corner by the window: a low oak bench under the sill with the glockenspiel on it, a box drum at its end, the handpan on a rug of
  // its own in front, the cello beyond it. The middle of the room stays free.
  const NOOK = { x: -2950, z: 1890, h: 400, l: 1160, d: 330 }, bench = node(NOOK.x, FLOOR, NOOK.z, group, 0), BENCH = FLOOR + NOOK.h;
  { const wood = M(0x9b6a3a, { roughness: .5, map: woodTex }); rbox(NOOK.d, 34, NOOK.l, 6, wood, 0, NOOK.h - 17, 0, true, bench); for (const z of [-1, 1]) { rbox(NOOK.d - 40, NOOK.h - 34, 34, 5, wood, 0, (NOOK.h - 34) / 2, z * (NOOK.l / 2 - 110), true, bench); } box(26, 90, NOOK.l - 240, wood, 0, NOOK.h - 80, 0, true, bench);
    const r = canvasTex(512, 512, (g, w) => { g.clearRect(0, 0, w, w); for (const [q, c] of [[1, '#5a2030'], [.95, '#d9b77c'], [.92, '#6d2a38'], [.7, '#d9b77c'], [.68, '#3b2a4a'], [.34, '#d9b77c'], [.31, '#6d2a38']]) { g.fillStyle = c; g.beginPath(); g.arc(w / 2, w / 2, w / 2 * q, 0, 7); g.fill(); } g.fillStyle = '#d9b77c'; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; g.save(); g.translate(w / 2 + Math.cos(a) * w * .405, w / 2 + Math.sin(a) * w * .405); g.rotate(a + .785); g.fillRect(-7, -7, 14, 14); g.restore(); } for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,240,220'},${rnd() * .12})`; g.fillRect(rnd() * w, rnd() * w, 3, 1.3); } });
    yield; const m = mesh(new THREE.CylinderGeometry(450, 450, 8, 64), M(0xffffff, { map: r, roughness: 1 }), -2490, FLOOR + 4, 1990); m.receiveShadow = true; sh.wear(m, 'floor'); }
  const cajon = node(-2830, FLOOR, 1090, group, 1.2); rbox(300, 470, 300, 8, M(0x9b6a3a, { roughness: .45, map: woodTex }), 0, 247, 0, true, cajon); { const v = canvasTex(256, 400, (g, w, h) => { g.fillStyle = '#c99a5f'; g.fillRect(0, 0, w, h); const m = w / 2; for (let i = 0; i < 60; i++) { const x = 1 + (i / 60) ** 1.25 * m, b = 5 + rnd() * 9; g.strokeStyle = rnd() > .35 ? `rgba(104,60,24,${.1 + rnd() * .26})` : `rgba(244,212,156,${.1 + rnd() * .2})`; g.lineWidth = .7 + rnd() * 2.2; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(m + s * x, 0); g.bezierCurveTo(m + s * (x + b * 1.6), h * .3, m + s * (x - b), h * .62, m + s * (x + b * .5), h); g.stroke(); } } g.fillStyle = 'rgba(60,32,12,.5)'; g.fillRect(m - .5, 0, 1, h); g.textAlign = 'center'; g.font = '800 15px Archivo, sans-serif'; g.fillStyle = 'rgba(48,26,10,.78)'; g.fillText('CAJÓN', m, h - 20); }); box(288, 456, 5, M(0xffffff, { roughness: .4, map: v, emissive: 0x4a3a28, emissiveMap: v }), 0, 247, 151, false, cajon); } // two leaves of the same veneer, opened like a book for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [-1, 0], [1, 0]]) cyl(5, 5, 3, mChrome, x * 134, 247 + y * 214, 154.5, false, cajon, 8).rotation.x = Math.PI / 2; mesh(new THREE.CircleGeometry(55, 28), M(0x0c0806), 0, 247, -151, cajon).rotation.y = Math.PI; for (const x of [-1, 1]) for (const z of [-1, 1]) cyl(14, 14, 12, mRub, x * 120, 6, z * 120, false, cajon, 12);
  instruments.push({ obj: cajon, name: 'Cajón', kind: 'cajon', tip: 'Cajón · hit it: low in the middle, sharp at the top' });
  const glock = node(NOOK.x + 10, BENCH, NOOK.z - 270, group, Math.PI / 2), glockBars = [];
  yield; for (const s of [-1, 1]) { const r = box(430, 26, 16, M(0x7a4a24, { roughness: .5 }), 0, 16, s * 48, true, glock); r.rotation.y = s * .07; } ['#e5484d', '#f0762b', '#f0a20b', '#7fbf3a', '#12a58a', '#3a8fd0', '#5a5cf0', '#b04fd0'].forEach((c, i) => { const L = 190 - i * 11, b = rbox(40, 9, L, 2.5, M(c, { roughness: .22, metalness: .75 }), -182 + i * 52, 36, 0, true, glock); for (const s of [-1, 1]) cyl(4, 4, 4, mChrome, b.position.x, 42, s * (L / 2 - 26), false, glock, 8); glockBars.push(b); });
  instruments.push({ obj: glock, name: 'Glockenspiel', kind: 'glock', tip: 'Glockenspiel · play the bars', keys: glockBars });
  // what blows, rings and hums: each with a lamp of its own
  yield; const sax = yield* band.sax(-1935, 100, .1);
  yield; const recorder = band.recorder(-1490, 900, WZ + 34), triangle = band.triangle(1470, 900, WZ + 34);
  yield; const handpan = yield* band.handpan(-2490, 1990, 1.1, FLOOR + 8, [-2110, 1560]);
  instruments.push(Object.assign(sax, { tip: 'Saxophone · take it and play' }), Object.assign(recorder, { tip: 'Recorder · take it down and play' }), Object.assign(triangle, { tip: 'Triangle · hit it' }), Object.assign(handpan, { tip: 'Handpan · touch the dimples' }));
  yield; band.tripodLamp(-2230, -520, 1590, 1.7, 0); band.tripodLamp(1724, FZ - 300, 1370, 1.5, 0, 240, -Math.PI / 2); // two standing lamps that go on with the room lights; this one between the open door and the guitar, clear of both
  /* ---------- a little lamp on every instrument (the drums, winds and the handpan bring their own) ---------- */
  { const lampOn = (o, p, I) => sh.own(o, { p, I }), up = o => { o.updateWorldMatrix(true, true); return o; };
    lampOn(violin, band.picture(-1450, 2010, WZ + 34, 0, 250, .62, 165), .5); lampOn(uke, band.picture(1490, 1985, WZ + 34, 0, 230, .6, 165), .5);
    lampOn(up(keys), band.goose(keys, [-590, 1120, -190], [-300, 1560, -150], [-40, 1080, 40], .5), .42);
    lampOn(up(gStand), band.floorSpot(2010, 2640, [2230, FLOOR + 760, 2950], .55), .8);
    lampOn(up(pedals), band.goose(pedals, [-372, 40, -140], [-190, 430, -150], [30, 40, 20], .3, .8), .16);
    lampOn(up(stack), band.table(stack, -210, 1040, -20, 1.15, .4), .5); lampOn(up(combo), band.table(combo, 200, 520, 0, .9, .32), .34);
    lampOn(up(cajon), band.floorSpot(-2420, 1290, [-2830, FLOOR + 270, 1090], .42), .24); { const p = band.table(bench, 0, NOOK.h, 60, 1.05, .4); lampOn(up(glock), p, .4); lampOn(bench, p, .5); }
    lampOn(up(cello), band.floorSpot(-2340, 2620, [-2820, FLOOR + 640, 2920], .5), .8); }
  // small ones you can pick up
  { const h = on(452, 428, .45); rbox(104, 9, 26, 2, M(0x2a1a10, { roughness: .5 }), 0, 11, 0, true, h); for (const s of [-1, 1]) { const c = rbox(100, 7, 24, 3, mChrome, 0, 11 + s * 6.6, -.6, true, h); c.scale.z = .98; } for (let i = 0; i < 10; i++) box(6, 5, 1, mBlk, -40.5 + i * 9, 11, 13.2, false, h); prop(h, 'Harmonica', ['box', 104, 22, 27, [0, 12.6, 0]], 110, 'metal', { id: 'harmonica', tip: ' · click to play' }); }
  { const k = on(-1135, -165, .33); rbox(120, 28, 150, 9, M(0x9a5f2c, { roughness: .4 }), 0, 15.5, 0, true, k); mesh(new THREE.CircleGeometry(17, 26), M(0x120b07), 0, 30.2, 34, k).rotation.x = -Math.PI / 2; box(104, 5, 6, mChrome, 0, 33, -40, false, k); box(104, 6, 5, mMaple, 0, 32, -52, false, k); for (let i = 0; i < 9; i++) { const L = 96 - Math.abs(i - 4) * 9, t = box(7, 1.6, L, mChrome, -44 + i * 11, 37, -58 + L / 2, true, k); t.rotation.x = -.05; } prop(k, 'Kalimba', ['box', 120, 28, 150, [0, 15.5, 0]], 330, 'wood', { id: 'kalimba', tip: ' · click to play' }); }
  for (const [x, z, r, c] of [[-1410, -40, .7, 0xc23b22], [-1352, 30, 1.15, 0x12a58a]]) { const m = node(x, TOP + 28.4, z, group, r); m.rotation.z = -.19; const hd = mesh(new THREE.SphereGeometry(37, 24, 16), M(c, { roughness: .3 }), -58, 0, 0, m, true); hd.scale.x = 1.15; mesh(new THREE.TorusGeometry(35.5, 1.6, 6, 30), M(0xf0e2bd, { roughness: .5 }), -58, 0, 0, m).rotation.y = Math.PI / 2; const hn = mesh(new THREE.CylinderGeometry(9, 7, 128, 14), M(0xd9b27a, { roughness: .5 }), 40, 0, 0, m, true); hn.rotation.z = Math.PI / 2; mesh(new THREE.SphereGeometry(9.5, 12, 8), M(0xd9b27a, { roughness: .5 }), 104, 0, 0, m);
    prop(m, 'Maraca', ['pts', [[-58, 0, 0, 37], [-20, 0, 0, 9], [20, 0, 0, 8.5], [60, 0, 0, 8], [104, 0, 0, 9.5]], [-40, 0, 0], [560, 2700, 2700]], 95, 'wood', { id: 'maraca', shake: 'maraca', e: .3, tip: ' · pick it up and shake it' }); }
  { const t = node(NOOK.x + 10, BENCH + 24, NOOK.z + 360, group, .3); mesh(new THREE.LatheGeometry([[112, -22], [122, -22], [122, 22], [112, 22], [112, -22]].map(([x, y]) => new THREE.Vector2(x, y)), 48), M(0xb9793a, { roughness: .4, side: THREE.DoubleSide }), 0, 0, 0, t, true); const jg = new THREE.CylinderGeometry(19, 19, 1.6, 18); const J = new THREE.InstancedMesh(jg, mBrass, 14), o = new THREE.Object3D(); for (let i = 0; i < 14; i++) { const a = Math.floor(i / 2) / 7 * 6.283; o.position.set(Math.cos(a) * 117, i % 2 ? 3 : -3, Math.sin(a) * 117); o.updateMatrix(); J.setMatrixAt(i, o.matrix); } J.castShadow = SHADOW; t.add(J); mesh(new THREE.CylinderGeometry(118, 118, 1.5, 40), mHead, 0, 21, 0, t);
    prop(t, 'Tambourine', ['can', 124, 46, [0, 0, 0], 18], 300, 'wood', { id: 'tambourine', shake: 'tambourine', e: .2, roll: .7, tip: ' · click it, or pick it up and shake it' }); }

  // any loose sheet can be screwed up and binned: its ball waits here, hidden, until then
  const mBlueP = M(0x24488c, { roughness: 1, flatShading: true });
  yield; sheets.forEach((s, i) => { if (s.id) return; const b = node(BIN.x, FLOOR + 400, BIN.z, group, i); b.visible = false; mesh(ballGeo, /blueprint/.test(s.name) ? mBlueP : mPaper, 0, 0, 0, b, true); s.ball = prop(b, 'Screwed-up paper', ['ball', 27], 9, 'paper', { id: 'ball', of: s, e: .3, mu: .8, roll: 5, air: .9, tip: ' · throw it in the bin' }); });
  // furniture that things can land on or bounce off (boxes round these objects)
  const solids = [lap.children[0], lid, lampG.children[0], penPot, iron, ...trayParts, dr, rad, plant.group.children[plant.group.children.length - 1], bench, ...chairSolid, ...candles.map(c => c.obj), drums.thronePad,
    ...speakers.flatMap(s => s.cab.parent.children), ...booth.solids, ...instruments.filter(i => !['Crash', 'Second crash', 'Ride', 'Hi-hat', 'Mic'].includes(i.name)).map(i => i.obj)];

  /* ---------- how the paper lies: each sheet just above whatever it overlaps ---------- */
  yield; const rectOf = s => { const c = Math.cos(s.grp.rotation.y), n = Math.sin(s.grp.rotation.y); return { x: s.grp.position.x, z: s.grp.position.z, u: [c, -n], v: [n, c], a: s.w / 2, b: s.h / 2 }; };
  const overlap = (p, q) => { for (const [ax, az] of [p.u, p.v, q.u, q.v]) { const r = o => o.a * Math.abs(o.u[0] * ax + o.u[1] * az) + o.b * Math.abs(o.v[0] * ax + o.v[1] * az); if (Math.abs((p.x - q.x) * ax + (p.z - q.z) * az) > r(p) + r(q)) return false; } return true; };
  function restack(top) { // top: the sheet that was moved last, so it lies above the others
    if (top) { sheets.splice(sheets.indexOf(top), 1); sheets.push(top); }
    const rs = sheets.map(rectOf), lv = [], B = s => s.base ?? TOP;
    sheets.forEach((s, i) => { let l = 0; for (let k = 0; k < i; k++) if (!sheets[k].gone && Math.abs(B(s) - B(sheets[k])) < 20 && overlap(rs[i], rs[k])) l = Math.max(l, lv[k] + (sheets[k].thick || 0.7)); lv.push(l); s.y0 = B(s) + 1 + l; });
  }
  // the machine is solid: a sheet that is pushed into it slides along its edge instead
  const FOOT = { x: 0, z: PROD_Z - 6.5, u: [1, 0], v: [0, 1], a: 330, b: 182 };
  function clearOf(s) {
    if ((s.base ?? TOP) < TOP - 20) return; const p = rectOf(s); let best = 1e9, bx = 0, bz = 0;
    for (const [ax, az] of [p.u, p.v, FOOT.u, FOOT.v]) { const r = o => o.a * Math.abs(o.u[0] * ax + o.u[1] * az) + o.b * Math.abs(o.v[0] * ax + o.v[1] * az), d = (p.x - FOOT.x) * ax + (p.z - FOOT.z) * az, over = r(p) + r(FOOT) - Math.abs(d); if (over <= 0) return; if (over < best) { best = over; const g = d < 0 ? -1 : 1; bx = ax * g; bz = az * g; } }
    s.grp.position.x += bx * best; s.grp.position.z += bz * best;
  }
  yield; sheets.forEach(clearOf); restack(); sheets.forEach(s => { s.grp.rotation.order = 'YXZ'; s.grp.position.y = s.y0; });
  const sheetIds = sheets.slice();
  // the studio hands over where everything was left, so the corridor's copy of the room matches as you walk out
  function placeThings(t) {
    if (!t) return;
    if (t.blinds != null) setBlinds(t.blinds); if (t.win != null) setWindow(t.win); t.art?.forEach((v, i) => art.set(i, v)); t.drawers?.forEach((v, i) => { drawers[i].obj.position.z = v * 300; }); t.candles?.forEach((v, i) => { candles[i].flame.visible = !!v; }); if (t.chair != null) chair.rotation.y = t.chair;
    t.props?.forEach((v, i) => { const p = props[i]; if (p) { p.obj.position.fromArray(v); p.obj.quaternion.fromArray(v, 3); } });
    t.sheets?.forEach(([i, , , , , gone]) => { const s = sheetIds[i]; if (s && s.ball) { s.grp.visible = !gone; s.ball.obj.visible = !!gone; } });
    t.sheets?.forEach(([i, x, y, z, r]) => { const s = sheetIds[i]; if (s) { s.grp.position.set(x, y, z); s.grp.rotation.y = r; } });
  }

  // Joins whatever in the set never moves on its own. Anything this function hands out below may be moved or recoloured
  // by the page, so those objects, and the blinds, keep their own mesh. same(mesh): parts are only joined if this matches.
  function* fuseSteps(same = () => '', done) {
    const loose = new Set(), seen = new Set(); let depth = 0;
    const visit = x => {
      if (!x || typeof x !== 'object' || seen.has(x) || depth > 7 || x === solids) return; seen.add(x); depth++;
      if (x.isObject3D) { if (x !== group) loose.add(x); visit(x.userData); if (x.isMesh && !Array.isArray(x.material)) loose.add(x.material); }
      else if (x.isMaterial || x.isTexture) loose.add(x);
      else if (Array.isArray(x) || x instanceof Map || Object.getPrototypeOf(x) === Object.prototype) for (const y of x instanceof Map ? x.values() : Object.values(x)) visit(y);
      depth--;
    };
    visit(this);
    const inBlinds = o => { for (; o; o = o.parent) if (o === blinds) return true; return false; };
    const home = m => { if (loose.has(m) || inBlinds(m)) return null; let o = m.parent; while (o && o.parent !== group && !loose.has(o)) o = o.parent; return o; };
    const n = x => x.toFixed(4), hue = c => c ? n(c.r) + n(c.g) + n(c.b) : '', tex = t => t ? t.uuid : '';
    const look = m => {
      const s = m.material; if (s.transparent && !s.userData.join || s.isShaderMaterial || Object.prototype.hasOwnProperty.call(s, 'onBeforeCompile') && !s.userData.own || s.visible === false) return null;
      return same(m) + '|' + (s.userData.own || '') + (loose.has(s) ? s.uuid : [s.type, hue(s.color), s.roughness, s.metalness, tex(s.map), hue(s.emissive), s.emissiveIntensity, tex(s.emissiveMap), tex(s.bumpMap), s.bumpScale, tex(s.normalMap), tex(s.roughnessMap), tex(s.alphaMap), s.side, s.flatShading, s.toneMapped, s.fog, s.envMapIntensity, s.alphaTest, s.polygonOffset, s.polygonOffsetFactor, s.polygonOffsetUnits, s.depthWrite, s.depthTest, s.opacity].join());
    };
    yield* window.pulsyncFuseSteps(THREE, built.filter(m => m.isMesh), home, look, done);
    // and what never moves need not work out where it is every frame
    for (const o of built) if (o !== group && o.parent && !loose.has(o) && !inBlinds(o)) { o.updateMatrix(); o.matrixAutoUpdate = false; }
  }
  yield* sh.done(); // the light picture, and the walls
  const built = []; group.traverse(o => built.push(o));

  return {
    home: window.buildPulsyncRoom.home,
    shell: sh, booth, fuseSteps, group, screen, SCREEN, drawScreen, drawLeds, neon, neonMat, speakers, docs: DOCS, instruments, balls, ledBall, candles, keyboards, pedals: pedalList, pens, lightSwitches,
    COLS, setBlinds, blinds: { obj: blinds, get k() { return blindK; } }, pane: paneMat.uniforms.t, drawers, boxes, bin: { obj: bin, ...BIN }, PROD_Z, productLeds, solids, props, surfs, sheets, sheetIds, restack, clearOf, placeThings, belaLeds, RUG, pot: { obj: penPot, r: 45, h: 110, slots: SLOTS, at: slotAt }, trayParts,
    lamp: { head: shade, aim: new THREE.Vector3(-800, TOP, -100), bulbMat, group: lampG, on: true },
    drum: { seat: drums.seat, look: drums.look, group: drums.group, list: drums.list, sticks: drums.sticks },
    views: { guitar: guitarView, keys: keysView, art: { p: new THREE.Vector3(2540, 1580, WZ + 1840), t: new THREE.Vector3(2730, 1670, WZ + 130) }, window: { p: new THREE.Vector3(-1640, 930, WMID + 130), t: new THREE.Vector3(-WX, 1080, WMID - 40) } },
    board, scribble, laptop: { screen: lapScreen, group: lap, lid, page: lapPage, fit: fitLaptop }, chair, desk: DESK,
    art, sash: { obj: sashObj, pane: winPlane, set: setWindow, get k() { return winK; }, wet: paneMat.uniforms.wet, photo: paneMat.uniforms.tReal, real: paneMat.uniforms.real, at: [-WX, 1150, WMID] }, spill,
    window: WIN, FLOOR, TOP, WX, WZ, CEIL, FZ,
    redrawSteps: function* () { for (const f of redraws) { f(); yield; } },
  };
};
