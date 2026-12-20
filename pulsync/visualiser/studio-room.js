/* PULSYNC studio: the room the corridor door opens into. Loaded only with ?room=1.
   The set comes from room-kit.js (shared with the corridor, so it is the room you saw through the door)
   and the product is the Blender model of the latest design (model/, from render 17 Dec), fitted onto
   the visualiser's moving rigs so every function still works.
   Mouse: left click goes to things, left drag pans, middle drag turns, wheel zooms, right click goes
   back (and, from the start view, back out through the door). R resets the machine. */
(() => {
  const P = window.__pv; if (!P || !window.buildPulsyncRoom) return;
  const { THREE, scene, camera, controls, renderer, cv, stage, VOICES, S, reduce } = P;
  const $ = s => document.querySelector(s);
  const inFrame = window.parent !== window;
  const params = new URLSearchParams(location.search);

  /* ---------- page chrome ---------- */
  document.body.classList.add('roomview'); if (inFrame) document.body.classList.add('inframe');
  const css = document.createElement('style');
  css.textContent = `
body.roomview{grid-template-rows:minmax(0,1fr)}
body.roomview #stage{position:fixed;inset:0;height:auto!important;background:#07080b}
body.roomview #dock{display:none}
body.roomview .brand,body.roomview .hint{display:none}
body.roomview .tools,body.roomview #labels{opacity:0;visibility:hidden;transition:opacity .35s,visibility 0s .35s}
body.roomview.nearprod .tools,body.roomview.nearprod #labels{opacity:1;visibility:visible;transition:opacity .35s}
body.roomview:not(.nearprod) #info{display:none}
#roomHint{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);font:500 13px Inter,sans-serif;color:#a9adb6;pointer-events:none;max-width:calc(100% - 24px);text-align:center;text-shadow:0 1px 8px #000}
#roomHint kbd{font:600 12px Inter,sans-serif;padding:1px 6px;border:1px solid #4a4d56;border-radius:4px;color:#eceef2}
#roomBack{display:none;position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:6;height:34px;padding:0 14px;border-radius:8px;border:1px solid #3a3d46;background:#0e0f13;color:#eceef2}
#roomTip{position:absolute;left:0;top:0;pointer-events:none;font:600 13px Inter,sans-serif;padding:5px 9px;border-radius:7px;background:#eceef2;color:#0b0c10;white-space:nowrap;opacity:0;transition:opacity .15s;transform:translate(-50%,-140%)}
#roomToast{position:absolute;left:50%;top:64px;transform:translate(-50%,-6px);pointer-events:none;font:600 14px Inter,sans-serif;padding:8px 14px;border-radius:9px;background:rgba(14,15,19,.9);border:1px solid #3a3d46;color:#eceef2;opacity:0;transition:opacity .25s,transform .25s;max-width:calc(100% - 24px);text-align:center}
#roomToast.on{opacity:1;transform:translate(-50%,0)}
#roomSr{position:fixed;left:8px;top:60px;z-index:7}
#roomSr button{position:absolute;left:0;top:0;opacity:0;pointer-events:none;height:32px;padding:0 12px;border-radius:8px;border:1px solid #3a3d46;background:#0e0f13;color:#eceef2;white-space:nowrap}
#roomSr button:focus-visible{opacity:1;pointer-events:auto}
body.roomview.onscreen #roomBack{display:block}
body.roomview.onscreen #dock{display:grid;position:fixed;z-index:5;overflow:auto;border:0;border-radius:6px;max-height:none;background:rgba(12,13,17,.985);box-shadow:0 0 0 1px #24262d,0 0 60px rgba(120,140,255,.12)}
body.roomview.onscreen #roomHint,body.roomview.onscreen .tools,body.roomview.onscreen #info,body.roomview.onscreen #roomTip,body.roomview.onscreen #labels{display:none}
@media(min-width:761px){body.roomview.inframe .tools{top:62px}}
body.roomview.drawing #cv{cursor:crosshair!important}
#roomBackT{display:none;position:fixed;left:10px;top:60px;z-index:6;height:36px;padding:0 14px;border-radius:9px;border:1px solid #3a3d46;background:rgba(14,15,19,.85);color:#eceef2;font:600 14px Inter,sans-serif}
@media(hover:none){body.roomview:not(.onscreen) #roomBackT{display:block}}
body.roomview:not(.inframe) #roomBackT{top:10px}
@media(max-width:760px){body.roomview.nearprod #roomHint{bottom:150px}#roomHint .long{display:none}body.roomview.onscreen #dock{left:6px!important;right:6px;width:auto!important;top:52px!important;height:calc(100% - 60px)!important}}`;
  document.head.appendChild(css);
  const hint = document.createElement('div'); hint.id = 'roomHint'; stage.appendChild(hint);
  const touch = matchMedia('(hover: none)').matches;
  const HINT_ROOM = touch ? 'Tap things to go to them · drag to pan · two fingers to turn and zoom'
    : 'Click things to go to them · drag to pan · middle-drag to turn · right-click to go back<span class="long"> · <kbd>R</kbd> reset</span>';
  const setHint = h => { hint.innerHTML = h; };
  setHint(HINT_ROOM);
  const tip = document.createElement('div'); tip.id = 'roomTip'; stage.appendChild(tip);
  const toastEl = document.createElement('div'); toastEl.id = 'roomToast'; toastEl.setAttribute('role', 'status'); stage.appendChild(toastEl);
  let toastT = 0; const toast = (t, ms = 2000) => { toastEl.textContent = t; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), ms); };
  const backBtn = document.createElement('button'); backBtn.id = 'roomBack'; backBtn.type = 'button'; backBtn.textContent = '← Back to the studio  (Esc or right-click)';
  document.body.appendChild(backBtn);
  const backT = document.createElement('button'); backT.id = 'roomBackT'; backT.type = 'button'; backT.textContent = '← Back'; document.body.appendChild(backT);
  // keyboard route to the same places (each shows only while focused)
  const sr = document.createElement('div'); sr.id = 'roomSr';
  sr.innerHTML = '<button type="button" data-go="screen">Open the control screen</button><button type="button" data-go="product">Look at the machine</button><button type="button" data-go="drums">Sit at the drums</button><button type="button" data-go="board">Go to the whiteboard</button><button type="button" data-go="lamp">Switch the desk lamp</button><button type="button" data-go="back">Go back</button>';
  document.body.appendChild(sr);

  /* ---------- the set ---------- */
  const BG = new THREE.Color(0x07080b);
  scene.background = BG; scene.fog = new THREE.Fog(0x07080b, 5200, 11000);
  controls.maxDistance = 3400; controls.minDistance = 120; controls.maxPolarAngle = Math.PI * 0.6;
  const kit = window.buildPulsyncRoom(THREE, { pattern: () => S.pattern.map(r => r.map(Number)), colors: VOICES.map(v => v.col), media: '../media/', frontWall: true });
  scene.add(kit.group);
  const { screen, SCREEN: SC } = kit;
  document.fonts?.load("700 80px 'Space Grotesk'").then(() => kit.redraw()).catch(() => {});

  /* ---------- mouse: left pans, middle turns, right is ours (back) ---------- */
  controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.ROTATE, RIGHT: -1 };
  controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
  controls.screenSpacePanning = true; controls.autoRotate = false;
  cv.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); });
  cv.addEventListener('contextmenu', e => e.preventDefault());

  /* ---------- lights ---------- */
  scene.traverse(o => {
    if (o.isHemisphereLight) o.intensity = 0.42;
    else if (o.isDirectionalLight) o.intensity = o.castShadow ? 0.75 : 0.16;
  });
  const wash = VOICES.map((v, i) => { const l = new THREE.PointLight(v.col, 0, 5200, 1.2); l.position.set(-2400 + i * 1600, 1800, -1900); scene.add(l); return l; });
  const moon = new THREE.PointLight(0x6d7fc9, 0.5, 5200, 1.2); moon.position.set(-kit.WX + 500, 1400, -1400); scene.add(moon);
  const neonLight = new THREE.PointLight(0xffffff, 0.4, 2600, 1.4); neonLight.position.set(0, 2400, kit.WZ + 350); scene.add(neonLight);
  const glow = new THREE.PointLight(0x6d7cff, 0.5, 3800, 1.4); glow.position.set(0, SC.y, SC.z + 600); scene.add(glow);
  const kitLight = new THREE.PointLight(0xffc89a, 0.55, 2600, 1.5); kitLight.position.set(1900, 1000, -900); scene.add(kitLight);
  const cornerL = new THREE.PointLight(0xffd2a0, 0.45, 3000, 1.5); cornerL.position.set(2400, 1300, 1400); scene.add(cornerL);
  const lampLight = new THREE.SpotLight(0xffd9a8, 1.1, 2600, 0.75, 0.6, 1.3);
  lampLight.castShadow = true; lampLight.shadow.mapSize.set(1024, 1024); lampLight.shadow.bias = -0.0008; lampLight.shadow.camera.near = 50; lampLight.shadow.camera.far = 2600;
  kit.group.updateMatrixWorld(true); kit.lamp.head.getWorldPosition(lampLight.position); lampLight.target.position.copy(kit.lamp.aim);
  scene.add(lampLight, lampLight.target);

  /* ---------- realism: colour-managed output, filmic tone mapping, soft reflections ---------- */
  // the visualiser itself works in plain sRGB; in the room every colour is converted once to linear
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2;
  try {
    const env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.BoxGeometry(10, 6, 10), new THREE.MeshBasicMaterial({ color: 0x1c1d21, side: THREE.BackSide })));
    for (const [x, y, z, w, h, d, c] of [[0, 2.9, 1, 4, 0.1, 1, 0xfff1d6], [-4.9, 1.2, -1, 0.1, 2, 3, 0x6d7fc9], [0, 1.5, -4.9, 4, 2, 0.1, 0x8090ff], [4.9, 1, 2, 0.1, 1.5, 2, 0xffc89a]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: c })); p.position.set(x, y, z); env.add(p); }
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.04).texture; pm.dispose();
  } catch (e) { }
  const done = new WeakSet();
  function linearise(root = scene) {
    root.traverse(o => {
      if (o.isLight && !done.has(o)) { done.add(o); o.color.convertSRGBToLinear(); if (o.groundColor) o.groundColor.convertSRGBToLinear(); }
      const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of ms) {
        if (done.has(m)) continue; done.add(m);
        if (m.color && !(m.userData.linear)) m.color.convertSRGBToLinear();
        if (m.emissive) m.emissive.convertSRGBToLinear();
        for (const k of ['map', 'emissiveMap']) if (m[k] && m[k].encoding !== THREE.sRGBEncoding) { m[k].encoding = THREE.sRGBEncoding; m[k].needsUpdate = true; }
        if (m.isMeshStandardMaterial) m.envMapIntensity = m.metalness > 0.5 ? 1 : 0.4;
        m.needsUpdate = true;
      }
    });
  }
  BG.convertSRGBToLinear(); scene.fog.color.convertSRGBToLinear();
  linearise();
  // the visualiser recolours voice materials (emissive flashes) in sRGB every frame; that stays as it is

  /* ---------- the latest model (Blender), fitted onto the visualiser's rigs ---------- */
  const Mo = P.model;
  const blendMats = {};
  let modelReady = Promise.resolve();
  if (window.loadPulsyncModel && Mo) {
    const VI = { Kick: 0, Snare: 1, Bass: 2, 'Hi-hat': 3 };
    const baseG = Mo.gBase.children.find(c => c.userData.part === 'base') || Mo.gBase;
    const lidG = Mo.topMesh.parent;
    const keep = new Set();
    Mo.L.forEach(l => keep.add(l.ball));
    Mo.ripples.forEach(r => keep.add(r.m));
    [Mo.gEl, Mo.gPw, Mo.gWires].forEach(g => g.traverse(o => keep.add(o)));
    Mo.caps?.forEach?.(c => c && c.traverse?.(o => keep.add(o)));
    const own = (m, key) => (blendMats[key] ||= m.clone());
    const hideProc = root => root.traverse(o => { if (o.isMesh && !o.userData.blend && !keep.has(o)) o.visible = false; });
    modelReady = window.loadPulsyncModel(THREE, 'model/', { linearColors: true }).then(parts => {
      scene.updateMatrixWorld(true);
      for (const { name: n, mesh } of parts) {
        const sub = (n.split('|')[1] || '').trim();
        let parent = baseG;
        const lm = n.match(/^Launcher (Kick|Snare|Bass|Hi-hat)/);
        if (lm) { const l = Mo.L[VI[lm[1]]]; parent = /^(Plunger rack|Ball cup)/.test(sub) ? l.rack : /^Pinion/.test(sub) ? l.pinIn : /^Spring/.test(sub) ? l.sprIn : l.g; }
        else if (/^Joystick (stick|cap|dome)/.test(n)) parent = Mo.stick;
        else if (/^Joystick pod/.test(n)) parent = Mo.gJ;
        else if (/^Lid v2/.test(n)) { parent = lidG; mesh.material = own(mesh.material, 'lid'); }
        else if (/^Tube socket/.test(n)) parent = Mo.gCol;
        else if (/^Tube /.test(n)) parent = Mo.gTb;
        else if (/^Haptic top cloth/.test(n) || sub === 'haptic pad v2') parent = Mo.foam;
        else if (/^Solenoid pin/.test(sub)) {
          const c = mesh.geometry.boundingBox.getCenter(new THREE.Vector3()); c.y = 0;
          let best = null, bd = 1e9;
          Mo.pins.forEach(p => { if (!p) return; const w = p.getWorldPosition(new THREE.Vector3()); w.y = 0; const d = w.distanceTo(c); if (d < bd) { bd = d; best = p; } });
          parent = best || Mo.gH;
        }
        else if (sub === 'haptic box') { parent = Mo.gH; mesh.material = own(mesh.material, 'haptic'); }
        else if (/^(Haptic module|Solenoids|Speaker)/.test(n)) parent = Mo.gH;
        else if (/^L1 shelf - board/.test(n)) parent = Mo.gShelf;
        else if (/^L1 (shelf pillars|pillar risers)/.test(n)) parent = Mo.gPil;
        else if (/^Front wall/.test(n)) parent = Mo.gF;
        else if (/^Rear wall/.test(n)) parent = Mo.gR;
        else if (/^(Left wall|Pillar A left)/.test(n)) parent = Mo.gLw;
        else if (/^(Right wall|Pillar A right)/.test(n)) parent = Mo.gRw;
        else if (/^Corner filler/.test(n)) parent = mesh.geometry.boundingBox.getCenter(new THREE.Vector3()).x < 0 ? Mo.gLw : Mo.gRw;
        else if (/^Breadboard/.test(n)) parent = Mo.gBb;
        else if (/^Power board/.test(n)) parent = Mo.gPw;
        if (/^(Front|Rear|Left|Right) wall|^Corner filler|^Pillar A/.test(n)) mesh.material = own(mesh.material, 'walls');
        mesh.material.userData.linear = true;
        scene.add(mesh); parent.attach(mesh);
      }
      // the procedural stand-ins go; their groups stay, they carry the motion, picking and exploded view
      const nothing = new THREE.MeshBasicMaterial({ visible: false });
      Mo.pins.forEach(p => { if (p) p.material = nothing; });
      Mo.foam.material = nothing;
      [Mo.gBase, Mo.gL1, Mo.gTop, Mo.gTubes, Mo.gF, Mo.gR, Mo.gLw, Mo.gRw].forEach(g => g.traverse(o => { if (o.isMesh && !o.userData.blend && !keep.has(o) && o.material !== nothing) o.visible = false; }));
      P.cadReady?.then(() => Mo.L.forEach(l => hideProc(l.g)));
      linearise(Mo.gBase.parent);
      lastShell = null;
    }).catch(e => console.warn('PULSYNC model', e));
  }
  let lastShell = null;
  function applyShell() {
    if (S.shell === lastShell) return; lastShell = S.shell;
    const see = S.shell && S.shell !== 'solid';
    for (const [k, op] of [['walls', .12], ['lid', .4], ['haptic', .35]]) { const m = blendMats[k]; if (!m) continue; m.transparent = see; m.opacity = see ? op : 1; m.depthWrite = !see; m.needsUpdate = true; }
  }

  /* ---------- targets ---------- */
  const PRODUCT_T = new THREE.Vector3(0, 165, 0);
  const targets = new Map(); // mesh -> what a click does
  const tag = (root, act) => root.traverse(o => { if (o.isMesh) targets.set(o, act); });
  kit.drum.group.traverse(o => { if (o.isMesh) targets.set(o, { kind: 'drum', name: 'Drum kit · sit down and play' }); });
  kit.instruments.forEach(ins => tag(ins.obj, ins.voice != null ? { kind: 'drum', name: ins.name + ' · plays ' + VOICES[ins.voice].name.toLowerCase(), ins } : { kind: 'ins', name: ins.name, ins }));
  targets.set(screen, { kind: 'screen', name: 'Control screen' });
  kit.docs.forEach(d => d.parts.forEach(p => targets.set(p, { kind: 'doc', name: d.title, doc: d })));
  tag(kit.lamp.group, { kind: 'lamp', name: 'Desk lamp · click to switch' });
  tag(kit.board.group, { kind: 'board', name: 'Whiteboard · draw on it' });
  kit.board.markers.forEach(mk => tag(mk.obj, { kind: 'marker', name: 'Marker', mk }));
  tag(kit.board.eraser, { kind: 'eraser', name: 'Eraser' });
  tag(kit.scribble.holder, { kind: 'scrap', name: 'Scrap paper · pick up the pencil' });
  tag(kit.laptop.group, { kind: 'laptop', name: 'Laptop · the session' });
  tag(kit.monitor.group, { kind: 'monitor', name: 'Mixer' });
  const partOf = o => { while (o) { if (o.userData?.part) return o; o = o.parent; } return null; };

  /* ---------- camera moves, with a history for right-click ---------- */
  const hist = [];
  const here = () => [camera.position.clone(), controls.target.clone()];
  const roomHome = () => { const [p, t] = P.home(); t.set(0, 40, 60); p.sub(new THREE.Vector3(0, 175, 0)).multiplyScalar(camera.aspect < 1 ? 1.25 : 1.5).add(t); p.y = Math.max(p.y, 950); return [p, t]; };
  const ARRIVE = [new THREE.Vector3(-1250, 1000, 1650), new THREE.Vector3(0, 40, 60)];
  let walk = null, mode = 'room';
  function walkTo(p, t, dur, after, bob = false) {
    if (reduce) { camera.position.copy(p); controls.target.copy(t); after?.(); return; }
    walk = { fp: camera.position.clone(), ft: controls.target.clone(), tp: p.clone(), tt: t.clone(), k: 0, dur, after, bob };
    controls.enabled = false;
  }
  function go(p, t, dur = 0.9, after) { hist.push(here()); if (hist.length > 16) hist.shift(); walkTo(p, t, dur, after); }
  const fitTo = (center, normal, w, h, pad = 1.12) => { const t = Math.tan(camera.fov * Math.PI / 360); const d = Math.max((h / 2) / t, (w / 2) / (t * camera.aspect)) * pad; return [center.clone().add(normal.clone().normalize().multiplyScalar(d)), center.clone()]; };
  function setMode(m) {
    mode = m;
    document.body.classList.toggle('drawing', m === 'board' || m === 'scribble');
    controls.enabled = m === 'room' && !walk;
    const bk = touch ? 'Back' : 'right-click';
    setHint(m === 'drums' ? (touch ? 'Tap a drum' : 'Click a drum or use the arrow keys') + ' · in Create, while playing, every hit is recorded · ' + bk + ' to stand up'
      : m === 'board' ? 'Drag to draw · ' + (touch ? 'tap' : 'click') + ' a marker to change colour, the eraser to rub out · ' + bk + ' to step back'
        : m === 'scribble' ? 'Drag to scribble · ' + bk + ' to put the pencil down'
          : HINT_ROOM);
  }
  function back() {
    if (mode === 'screen') return toRoom();
    if (walk || mode === 'flying' || mode === 'leaving') return;
    if (mode === 'scribble') putPencilDown();
    if (mode !== 'room') setMode('room');
    P.closeInfo();
    const prev = hist.pop();
    if (prev) { walkTo(prev[0], prev[1], 0.8); return; }
    const [hp, ht] = roomHome();
    if (camera.position.distanceTo(hp) > 80 || controls.target.distanceTo(ht) > 80) { walkTo(hp, ht, 0.9); return; }
    leave();
  }
  function zoomProduct() {
    const dir = camera.position.clone().sub(PRODUCT_T); dir.y = Math.max(dir.y, dir.length() * 0.35); dir.normalize();
    const t = Math.tan(camera.fov * Math.PI / 360), dist = Math.max(560 / (2 * t), 740 / (2 * t * camera.aspect));
    go(PRODUCT_T.clone().add(dir.multiplyScalar(dist)), PRODUCT_T.clone());
  }
  const productNear = () => camera.position.distanceTo(controls.target) < 1500 && controls.target.distanceTo(PRODUCT_T) < 300;
  const fly = (p, t, dur, m, after) => { setMode('flying'); go(p, t, dur, () => { setMode(m); after?.(); }); };
  function toDrums() { fly(kit.drum.seat, kit.drum.look, 1.3, 'drums'); toast('At the kit: click a drum, or use the arrow keys', 2600); }
  function toBoard() {
    const b = kit.board.group; const c = b.getWorldPosition(new THREE.Vector3()), n = new THREE.Vector3(0, 0, 1).applyQuaternion(b.getWorldQuaternion(new THREE.Quaternion()));
    const [p, t] = fitTo(c, n, 2400, 1440, 1.04); fly(p, t, 1.1, 'board');
  }
  function toScrap() {
    const c = kit.scribble.sheet.getWorldPosition(new THREE.Vector3());
    fly(c.clone().add(new THREE.Vector3(0, 520, 150)), c.clone(), 1.0, 'scribble', pickPencil);
  }
  function toPanel(obj, w, h) {
    const c = obj.getWorldPosition(new THREE.Vector3()), n = new THREE.Vector3(0, 0, 1).applyQuaternion(obj.getWorldQuaternion(new THREE.Quaternion()));
    const [p, t] = fitTo(c, n, w * 1.25, h * 1.25); go(p, t, 1.0);
  }

  /* ---------- the lamp ---------- */
  const bulbOn = new THREE.Color(0xffe7c2).convertSRGBToLinear(), bulbOff = new THREE.Color(0x2a2622).convertSRGBToLinear();
  function toggleLamp() {
    kit.lamp.on = !kit.lamp.on; lampLight.visible = kit.lamp.on;
    kit.lamp.bulbMat.color.copy(kit.lamp.on ? bulbOn : bulbOff);
    toast(kit.lamp.on ? 'Lamp on' : 'Lamp off', 900);
  }

  /* ---------- drawing on the whiteboard and the scrap paper ---------- */
  const ray = new THREE.Raycaster(), pm = new THREE.Vector2();
  const setRay = e => { const r = cv.getBoundingClientRect(); pm.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(pm, camera); };
  let pen = { color: '#1b3a8a', size: 7 }, drawing = null;
  const uvOn = (e, sheet) => { setRay(e); const h = ray.intersectObject(sheet, false)[0]; return h ? { uv: h.uv, point: h.point } : null; };
  function stroke(surf, a, b, color, size) {
    const g = surf.ctx, W = surf.canvas.width, H = surf.canvas.height;
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = color; g.lineWidth = size;
    g.beginPath(); g.moveTo(a.x * W, (1 - a.y) * H); g.lineTo(b.x * W, (1 - b.y) * H); g.stroke(); g.restore();
    surf.tex.needsUpdate = true;
  }
  cv.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    const surf = mode === 'board' ? kit.board : mode === 'scribble' ? kit.scribble : null; if (!surf) return;
    const h = uvOn(e, surf.sheet); if (!h) return;
    drawing = { surf, last: h.uv.clone() };
    if (mode === 'scribble') pencilAt(e);
  });
  cv.addEventListener('pointermove', e => {
    if (mode === 'scribble') pencilAt(e);
    if (!drawing) return;
    const h = uvOn(e, drawing.surf.sheet); if (!h) return;
    const isBoard = drawing.surf === kit.board;
    stroke(drawing.surf, drawing.last, h.uv, isBoard ? pen.color : 'rgba(38,38,42,.9)', isBoard ? pen.size : 3.2);
    drawing.last.copy(h.uv);
  });
  addEventListener('pointerup', () => { drawing = null; });
  function chooseMarker(mk) {
    kit.board.markers.forEach(m => m.obj.position.copy(m.base)); kit.board.eraser.position.y = -640;
    if (mk) { pen = { color: mk.color, size: 7 }; mk.obj.position.y = mk.base.y + 30; }
    else { pen = { color: kit.board.bg, size: 48 }; kit.board.eraser.position.y = -610; }
  }
  // the pencil follows your hand over the paper, tip on the cursor
  const pTarget = new THREE.Vector3();
  function pickPencil() { const p = kit.scribble.pencil; p.rotation.set(0, -0.5, 0.75); p.position.set(0, 60, 0); }
  function putPencilDown() { const p = kit.scribble.pencil; p.position.copy(kit.scribble.rest.p); p.rotation.copy(kit.scribble.rest.r); }
  function pencilAt(e) {
    const h = uvOn(e, kit.scribble.sheet); if (!h) return;
    pTarget.copy(h.point); kit.scribble.holder.worldToLocal(pTarget);
    // the lead is at local x = -110 along the pencil; lift it back to the cursor through the tilt
    const p = kit.scribble.pencil, lift = drawing ? 0 : 10;
    const tipOff = new THREE.Vector3(-112, 0, 0).applyEuler(p.rotation);
    p.position.set(pTarget.x - tipOff.x, pTarget.y - tipOff.y + 2 + lift, pTarget.z - tipOff.z);
  }

  /* ---------- picking (the visualiser hands us every click first) ---------- */
  let hover = null, hoverXY = [0, 0], hoverEv = null;
  function pick(e) {
    setRay(e);
    for (const h of ray.intersectObjects(scene.children, true)) {
      const o = h.object, m = o.material;
      if (!o.visible || !m || m.visible === false || o.isLine || o.isPoints || m.isShadowMaterial || o === kit.neon) continue;
      let hidden = false; for (let a = o.parent; a; a = a.parent) if (!a.visible) { hidden = true; break; }
      if (hidden || (m.transparent && m.opacity < 0.3)) continue;
      const act = targets.get(o); if (act) return act;
      if (partOf(o)) return { kind: 'product', name: productNear() ? 'Click a part for details' : 'PULSYNC · click to look closer' };
      return null;
    }
    return null;
  }
  window.__pvPick = e => {
    if (e.button === 2) { back(); return true; }
    if (e.button !== 0 || walk) return true;
    if (mode === 'screen' || mode === 'flying' || mode === 'leaving' || mode === 'scribble') return true;
    const t = pick(e);
    if (mode === 'drums') { if (t?.ins && t.ins.voice != null) { P.hit(t.ins.voice); t.ins.kick = 1; } return true; }
    if (mode === 'board') { if (t?.kind === 'marker') chooseMarker(t.mk); else if (t?.kind === 'eraser') chooseMarker(null); return true; }
    if (!t) return false;
    if (t.kind === 'product') { if (productNear()) return false; zoomProduct(); return true; } // close up, the visualiser shows the part
    if (t.kind === 'screen') toScreen();
    else if (t.kind === 'doc') openDoc(t.doc);
    else if (t.kind === 'drum') toDrums();
    else if (t.kind === 'lamp') toggleLamp();
    else if (t.kind === 'board' || t.kind === 'marker' || t.kind === 'eraser') toBoard();
    else if (t.kind === 'scrap') toScrap();
    else if (t.kind === 'laptop') toPanel(kit.laptop.screen, 310, 194);
    else if (t.kind === 'monitor') toPanel(kit.monitor.screen, 960, 540);
    else if (t.kind === 'ins') toast(t.ins.name + ': for looks. The drums play PULSYNC', 1800);
    return true;
  };
  cv.addEventListener('pointermove', e => { if (!e.buttons) { hoverEv = e; const r = stage.getBoundingClientRect(); hoverXY = [e.clientX - r.left, e.clientY - r.top]; } });
  cv.addEventListener('pointerleave', () => { hoverEv = null; hover = null; cv.style.cursor = ''; tip.style.opacity = 0; });

  /* ---------- documents lift off the table toward you, then open as paper ---------- */
  let docAnim = null;
  function openDoc(d) {
    if (docAnim) return;
    const to = camera.position.clone().add(new THREE.Vector3(0, -0.05, -1).applyQuaternion(camera.quaternion).multiplyScalar(560));
    const q = camera.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)));
    d.grp.parent.updateMatrixWorld();
    const inv = new THREE.Matrix4().copy(d.grp.parent.matrixWorld).invert();
    const pq = new THREE.Quaternion(); d.grp.parent.getWorldQuaternion(pq);
    docAnim = { d, k: reduce ? 1 : 0, fp: d.home.p.clone(), tp: to.applyMatrix4(inv), fq: d.home.q.clone(), tq: pq.invert().multiply(q), out: true };
  }
  function sendDoc(id) { if (inFrame) parent.postMessage({ pulsyncDoc: id }, location.origin); else location.href = '../#' + id; }

  /* ---------- screen view ---------- */
  const dock = $('#dock');
  let screenBack = null;
  function screenView() {
    const t = Math.tan(camera.fov * Math.PI / 360);
    const d = Math.max((SC.h / 2) / t, (SC.w / 2) / (t * camera.aspect)) * 1.1;
    return [new THREE.Vector3(0, SC.y, SC.z + d), new THREE.Vector3(0, SC.y, SC.z)];
  }
  function toScreen() {
    if (mode !== 'room') return;
    P.closeInfo(); tip.style.opacity = 0; screenBack = here(); controls.maxDistance = 4200;
    const [p, t] = screenView(); setMode('flying');
    walkTo(p, t, 0.9, () => { setMode('screen'); controls.enabled = false; document.body.classList.add('onscreen'); place(); setTimeout(() => $('#play')?.focus({ preventScroll: true }), 50); });
  }
  function toRoom() {
    if (mode !== 'screen') return;
    document.body.classList.remove('onscreen'); setMode('flying');
    const [p, t] = screenBack || roomHome();
    walkTo(p, t, 0.9, () => { setMode('room'); controls.maxDistance = 3400; });
  }
  const v3 = new THREE.Vector3();
  function place() {
    if (mode !== 'screen') return;
    const r = cv.getBoundingClientRect();
    const proj = (x, y) => { v3.set(x, y, SC.z + 1).project(camera); return [(v3.x + 1) / 2 * r.width + r.left, (1 - v3.y) / 2 * r.height + r.top]; };
    const [x0, y0] = proj(-SC.w / 2, SC.y + SC.h / 2), [x1, y1] = proj(SC.w / 2, SC.y - SC.h / 2);
    const pad = 10, top = Math.max(52, y0 + pad);
    Object.assign(dock.style, { left: Math.round(x0 + pad) + 'px', top: Math.round(top) + 'px', width: Math.round(x1 - x0 - 2 * pad) + 'px', height: Math.round(y1 - top - pad) + 'px' });
  }
  dock.addEventListener('contextmenu', e => { if (mode === 'screen' && !e.target.closest('input,textarea')) { e.preventDefault(); toRoom(); } });
  backBtn.onclick = toRoom; backT.onclick = back;
  sr.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    ({ screen: toScreen, product: zoomProduct, drums: toDrums, board: toBoard, lamp: toggleLamp, back })[b.dataset.go]?.();
  });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (mode === 'screen') { e.preventDefault(); toRoom(); } else if (mode !== 'room') { e.preventDefault(); back(); }
  });
  addEventListener('message', e => {
    if (e.origin !== location.origin || !e.data) return;
    if (e.data.pulsyncRoom === 'screen') toScreen();
    if (e.data.pulsyncRoom === 'room') toRoom();
    if (e.data.pulsyncRoom === 'leave') { if (mode === 'screen') { document.body.classList.remove('onscreen'); setMode('room'); } hist.length = 0; leave(); }
  });
  window.__pvReset = msg => toast(msg);

  /* ---------- out through the door: walk back to where you came in, then the corridor takes over ---------- */
  function leave() {
    if (!inFrame) { toast('Open the PULSYNC page to walk back out through the door', 2200); return; }
    if (mode === 'leaving') return;
    setMode('leaving');
    walkTo(ARRIVE[0], ARRIVE[1], 1.1, () => {
      let snap = null; try { snap = P.snap(0.8); } catch (e) { }
      parent.postMessage({ pulsyncRoom: 'exit', snap }, location.origin);
      setTimeout(() => { if (mode === 'leaving') setMode('room'); }, 3000); // if the page stays, carry on
    }, true);
  }

  /* ---------- per frame ---------- */
  let lastKey = '', drawAt = 0, dawAt = 0;
  const lo = new THREE.Vector3(-3000, -700, -2700), hi = new THREE.Vector3(3000, 2600, 3100), d0 = new THREE.Vector3();
  window.__pvTick = (dt, now) => {
    if (scene.background !== BG) scene.background = BG; // readTheme() replaces it on theme changes
    const g = P.grid(); if (g) g.visible = false;
    applyShell();
    const st = P.state();
    const key = [st.step, st.playing, S.mode, S.bpm, S.pattern.map(r => r.map(Number).join('')).join('|')].join(';');
    if (key !== lastKey || now - drawAt > 1) { lastKey = key; drawAt = now; kit.drawScreen({ pattern: S.pattern, step: st.step, playing: st.playing, mode: S.mode, bpm: S.bpm }); }
    if (now - dawAt > 1 / 15) { dawAt = now; kit.drawDaw({ pattern: S.pattern.map(r => r.map(Number)), step: st.step, playing: st.playing, flash: st.flash, t: now }); }
    st.flash.forEach((f, i) => { wash[i].intensity = reduce ? 0.12 : 0.08 + f * 1.4; });
    const maxF = Math.max(...st.flash);
    glow.intensity = 0.35 + (st.playing ? 0.15 : 0);
    kit.neonMat.opacity = reduce ? 0.9 : 0.72 + 0.28 * maxF + (st.playing ? 0 : 0.1 * Math.sin(now * 2.2));
    neonLight.intensity = 0.3 + 0.6 * maxF;
    // the studio monitors pump on every hit, hardest on the bass
    if (!reduce) kit.speakers.forEach(s => { const k = Math.max(maxF * 0.6, st.flash[2]); s.cab.scale.setScalar(1 + k * 0.03); s.woofer.position.z = 152 + k * 16; s.woofer.scale.set(1 + k * .06, 1 + k * .06, 1); });
    kit.instruments.forEach(ins => { // instruments jolt when their voice fires, or when you hit them
      const f = Math.max(ins.voice != null ? st.flash[ins.voice] : 0, ins.kick || 0); ins.kick = Math.max(0, (ins.kick || 0) - dt * 5);
      if (!ins.base) ins.base = ins.obj.scale.clone();
      if (!reduce) ins.obj.scale.copy(ins.base).multiplyScalar(1 + f * 0.035);
    });
    if (walk) {
      walk.k = Math.min(1, walk.k + dt / walk.dur);
      const k = walk.k < 0.5 ? 2 * walk.k * walk.k : 1 - Math.pow(-2 * walk.k + 2, 2) / 2;
      camera.position.lerpVectors(walk.fp, walk.tp, k); controls.target.lerpVectors(walk.ft, walk.tt, k);
      if (walk.bob) camera.position.y += Math.abs(Math.sin(walk.k * Math.PI * 4)) * 14 * Math.sin(walk.k * Math.PI);
      camera.lookAt(controls.target);
      if (walk.k >= 1) { const w = walk; walk = null; controls.enabled = mode === 'room'; w.after?.(); }
    }
    // keep panning inside the room
    if (mode === 'room' && !walk) { d0.copy(controls.target).clamp(lo, hi).sub(controls.target); if (d0.lengthSq() > 0) { controls.target.add(d0); camera.position.add(d0); } }
    document.body.classList.toggle('nearprod', mode === 'room' && !walk && productNear());
    const tipMode = mode === 'room' || mode === 'drums' || mode === 'board';
    if (hoverEv && tipMode && !walk) {
      const t = pick(hoverEv); hoverEv = null;
      const show = mode === 'room' ? t : mode === 'drums' ? (t?.ins ? t : null) : (t?.kind === 'marker' || t?.kind === 'eraser' ? t : null);
      if (show?.name !== hover?.name) { hover = show; cv.style.cursor = show ? 'pointer' : ''; }
    }
    if (hover && tipMode && !walk) { tip.textContent = hover.name; tip.style.left = hoverXY[0] + 'px'; tip.style.top = hoverXY[1] + 'px'; tip.style.opacity = 1; } else tip.style.opacity = 0;
    for (const d of kit.docs) {
      if (docAnim?.d === d) continue;
      const lift = hover?.doc === d;
      d.grp.position.y += ((lift ? d.y0 + 18 : d.y0) - d.grp.position.y) * Math.min(1, dt * 10);
      d.sheet.material.emissiveIntensity = lift ? 0.2 : 0.05;
    }
    if (docAnim) {
      const a = docAnim; a.k = Math.min(1, a.k + dt / 0.5); const k = 1 - Math.pow(1 - a.k, 3);
      if (a.out) { a.d.grp.position.lerpVectors(a.fp, a.tp, k); a.d.grp.quaternion.copy(a.fq).slerp(a.tq, k); if (a.k >= 1) { sendDoc(a.d.id); a.out = false; a.wait = 0.6; } }
      else if ((a.wait -= dt) <= 0) { a.d.grp.position.copy(a.d.home.p); a.d.grp.quaternion.copy(a.d.home.q); docAnim = null; }
    }
    if (mode === 'screen') { const [p, t] = screenView(); camera.position.copy(p); controls.target.copy(t); camera.lookAt(t); place(); }
  };

  /* ---------- entrance ---------- */
  // ?arrive=1: you walked in through the corridor door, whose camera stopped exactly at ARRIVE.
  // Otherwise: start in the studio's own doorway and walk to the desk.
  const [hp, ht] = roomHome();
  if (params.has('arrive')) { camera.position.copy(ARRIVE[0]); controls.target.copy(ARRIVE[1]); }
  else { camera.position.set(0, 900, kit.FZ + 500); controls.target.set(0, 500, 0); }
  camera.lookAt(controls.target); controls.enabled = false;
  setMode('flying');
  const begin = () => {
    window.dispatchEvent(new Event('pv-room-ready'));
    if (inFrame) requestAnimationFrame(() => requestAnimationFrame(() => parent.postMessage({ pulsyncRoom: 'ready' }, location.origin)));
    const settle = () => setMode('room');
    if (params.has('arrive')) setTimeout(() => walkTo(hp, ht, 1.6, settle, true), 1000);
    else walkTo(hp, ht, 2.6, settle, true);
  };
  Promise.race([modelReady, new Promise(r => setTimeout(r, 6000))]).then(begin);
})();
