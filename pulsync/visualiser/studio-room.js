/* PULSYNC studio: the room the corridor door opens into. Loaded only with ?room=1.
   The set comes from room-kit.js (shared with the corridor, so it is the room you saw through the door)
   and the product is the Blender model of the latest design (model/, from render 17 Dec), fitted onto
   the visualiser's moving rigs so every function still works.
   The big screen on the wall IS the control panel: the real #dock is laid behind a hole in the canvas,
   in perspective, so it is live from every angle; clicking the screen walks up to it and makes it usable.
   Mouse: left click goes to things, left drag pans, middle drag turns, wheel zooms, right click goes
   back (and, from the start view, back out through the door). R clears the pattern.
   ?hold=1: load and wait at the door (the corridor preloads the studio this way); 'enter' walks in. */
(() => {
  const P = window.__pv; if (!P || !window.buildPulsyncRoom) return;
  const { THREE, scene, camera, controls, renderer, cv, stage, VOICES, S, reduce } = P;
  const $ = s => document.querySelector(s);
  const inFrame = window.parent !== window;
  const params = new URLSearchParams(location.search);
  const post = m => { if (inFrame) parent.postMessage(m, location.origin); };

  /* ---------- page chrome ---------- */
  document.body.classList.add('roomview'); if (inFrame) document.body.classList.add('inframe');
  const css = document.createElement('style');
  css.textContent = `
body.roomview{grid-template-rows:minmax(0,1fr);background:#07080b}
body.roomview #stage{position:fixed;inset:0;height:auto!important;background:transparent;z-index:1}
body.roomview #dock{position:fixed!important;left:0!important;top:0!important;width:1280px!important;height:640px!important;max-height:none!important;margin:0;z-index:0;overflow:hidden!important;transform-origin:0 0;border:0!important;border-radius:0;background:#101116;pointer-events:none;visibility:hidden;box-sizing:border-box;padding:18px 26px!important;align-content:start}
body.roomview.dockon #dock{visibility:visible}
body.roomview.onscreen #dock{z-index:5;pointer-events:auto;overflow:auto!important}
body.roomview .brand,body.roomview .hint{display:none}
body.roomview .tools,body.roomview #labels{opacity:0;visibility:hidden;transition:opacity .35s,visibility 0s .35s}
body.roomview.nearprod .tools,body.roomview.nearprod #labels{opacity:1;visibility:visible;transition:opacity .35s}
body.roomview:not(.nearprod) #info{display:none}
#roomHint{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);font:500 13px Inter,sans-serif;color:#a9adb6;pointer-events:none;max-width:calc(100% - 24px);text-align:center;text-shadow:0 1px 8px #000}
#roomHint kbd{font:600 12px Inter,sans-serif;padding:1px 6px;border:1px solid #4a4d56;border-radius:4px;color:#eceef2}
#roomBack{display:none;position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:6;height:34px;padding:0 14px;border-radius:8px;border:1px solid #3a3d46;background:#0e0f13;color:#eceef2}
#roomTip{position:absolute;left:0;top:0;pointer-events:none;font:600 13px Inter,sans-serif;padding:5px 9px;border-radius:7px;background:#eceef2;color:#0b0c10;white-space:nowrap;opacity:0;transition:opacity .15s;transform:translate(-50%,-140%)}
#roomToast{position:absolute;left:50%;top:64px;transform:translate(-50%,-6px);pointer-events:none;font:600 14px Inter,sans-serif;padding:8px 14px;border-radius:9px;background:rgba(14,15,19,.9);border:1px solid #3a3d46;color:#eceef2;opacity:0;transition:opacity .25s,transform .25s;max-width:calc(100% - 24px);text-align:center}
#roomToast.on{opacity:1;transform:translate(-50%,0)}
#roomSr{position:fixed;left:8px;top:60px;z-index:7}
#roomSr button{position:absolute;left:0;top:0;opacity:0;pointer-events:none;height:32px;padding:0 12px;border-radius:8px;border:1px solid #3a3d46;background:#0e0f13;color:#eceef2;white-space:nowrap}
#roomSr button:focus-visible{opacity:1;pointer-events:auto}
body.roomview.onscreen #roomBack{display:block}
body.roomview.onscreen #roomHint,body.roomview.onscreen .tools,body.roomview.onscreen #info,body.roomview.onscreen #roomTip,body.roomview.onscreen #labels{display:none}
@media(min-width:761px){body.roomview.inframe .tools{top:62px}}
body.roomview.drawing #cv{cursor:crosshair!important}
#roomBackT{display:none;position:fixed;left:10px;top:60px;z-index:6;height:36px;padding:0 14px;border-radius:9px;border:1px solid #3a3d46;background:rgba(14,15,19,.85);color:#eceef2;font:600 14px Inter,sans-serif}
@media(hover:none){body.roomview:not(.onscreen) #roomBackT{display:block}}
body.roomview:not(.inframe) #roomBackT{top:10px}
@media(max-width:760px){body.roomview.nearprod #roomHint{bottom:150px}#roomHint .long{display:none}
 body.roomview.onscreen #dock{transform:none!important;left:6px!important;top:52px!important;width:calc(100% - 12px)!important;height:calc(100% - 104px)!important;padding:10px!important;border-radius:6px}}`;
  document.head.appendChild(css);
  const hint = document.createElement('div'); hint.id = 'roomHint'; stage.appendChild(hint);
  const touch = matchMedia('(hover: none)').matches;
  const HINT_ROOM = touch ? 'Tap things to go to them · drag to pan · two fingers to turn and zoom'
    : 'Click things to go to them · drag to pan · middle-drag to turn · right-click to go back<span class="long"> · <kbd>R</kbd> clear</span>';
  const setHint = h => { hint.innerHTML = h; };
  setHint(HINT_ROOM);
  const tip = document.createElement('div'); tip.id = 'roomTip'; stage.appendChild(tip);
  const toastEl = document.createElement('div'); toastEl.id = 'roomToast'; toastEl.setAttribute('role', 'status'); stage.appendChild(toastEl);
  let toastT = 0; const toast = (t, ms = 2000) => { toastEl.textContent = t; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), ms); };
  const backBtn = document.createElement('button'); backBtn.id = 'roomBack'; backBtn.type = 'button'; backBtn.textContent = matchMedia('(hover: none)').matches ? '← Back to the room' : '← Step back from the screen  (Esc or right-click)';
  document.body.appendChild(backBtn);
  const backT = document.createElement('button'); backT.id = 'roomBackT'; backT.type = 'button'; backT.textContent = '← Back'; document.body.appendChild(backT);
  // keyboard route to the same places (each shows only while focused)
  const sr = document.createElement('div'); sr.id = 'roomSr';
  sr.innerHTML = ['screen:Use the control screen', 'product:Look at the machine', 'drums:Sit at the drums', 'keys:Play the keyboards', 'guitar:Pick up the guitar', 'board:Go to the whiteboard', 'lamp:Switch the desk lamp', 'back:Go back']
    .map(s => { const [k, t] = s.split(':'); return `<button type="button" data-go="${k}">${t}</button>`; }).join('');
  document.body.appendChild(sr);

  /* ---------- the set ---------- */
  const BG = new THREE.Color(0x050507);
  scene.background = BG; scene.fog = new THREE.Fog(0x050507, 5200, 11000);
  controls.maxDistance = 3400; controls.minDistance = 120; controls.maxPolarAngle = Math.PI * 0.6;
  const kit = window.buildPulsyncRoom(THREE, { pattern: () => S.pattern.map(r => r.map(Number)), colors: VOICES.map(v => v.col), media: '../media/', blueprints: 'model/blueprints/', frontWall: true });
  scene.add(kit.group);
  const { screen, SCREEN: SC } = kit;
  document.fonts?.load("700 80px 'Space Grotesk'").then(() => kit.redraw()).catch(() => {});
  // the screen is a window onto the real control panel behind the canvas
  screen.material = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, blending: THREE.NoBlending, fog: false, toneMapped: false });

  /* ---------- mouse: left pans, middle turns, right is ours (back) ---------- */
  controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.ROTATE, RIGHT: -1 };
  controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
  controls.screenSpacePanning = true; controls.autoRotate = false;
  cv.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); });
  cv.addEventListener('contextmenu', e => e.preventDefault());

  /* ---------- lights: a dark room, warm pools of light ---------- */
  scene.traverse(o => {
    if (o.isHemisphereLight) o.intensity = 0.16;
    else if (o.isDirectionalLight) o.intensity = o.castShadow ? 0.28 : 0.05;
  });
  const TOP = kit.TOP, WZ = kit.WZ;
  const wash = VOICES.map((v, i) => { const l = new THREE.PointLight(v.col, 0, 3000, 1.5); l.position.set(-2400 + i * 1600, 2300, WZ + 300); scene.add(l); return l; });
  const moon = new THREE.PointLight(0x5d6fc0, 0.45, 4200, 1.4); moon.position.set(-kit.WX + 400, 1500, 1750); scene.add(moon);
  const neonLight = new THREE.PointLight(0xffffff, 0.35, 2200, 1.6); neonLight.position.set(0, 2500, WZ + 300); scene.add(neonLight);
  const glow = new THREE.PointLight(0x7d8cff, 0.35, 2600, 1.6); glow.position.set(0, SC.y, WZ + 500); scene.add(glow);
  const spot = (col, I, from, to, angle = 0.5, shadow = false, dist = 5200) => {
    const s = new THREE.SpotLight(col, I, dist, angle, 0.7, 1.4); s.position.copy(from); s.target.position.copy(to);
    if (shadow) { s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.0006; s.shadow.camera.near = 200; s.shadow.camera.far = 5000; }
    scene.add(s, s.target); return s;
  };
  // track lights over the desk, and picture lights for the walls
  spot(0xffd2a0, 1.15, new THREE.Vector3(-380, kit.CEIL - 260, 1250), new THREE.Vector3(-150, TOP, -150), 0.42, true);
  spot(0xffd2a0, 0.8, new THREE.Vector3(380, kit.CEIL - 260, 1250), new THREE.Vector3(350, TOP, -250), 0.42);
  spot(0xffe0b8, 0.55, new THREE.Vector3(-2400, kit.CEIL - 200, 300), new THREE.Vector3(-2350, 1400, WZ), 0.5);
  spot(0xffe0b8, 0.55, new THREE.Vector3(2450, kit.CEIL - 200, 300), new THREE.Vector3(2450, 1400, WZ), 0.5);
  spot(0xffd2a0, 0.5, new THREE.Vector3(-2400, kit.CEIL - 200, -100), new THREE.Vector3(-kit.WX, 1500, -100), 0.6);
  spot(0xffd2a0, 0.55, new THREE.Vector3(2300, kit.CEIL - 200, 900), new THREE.Vector3(2350, FLOOR_Y(), 650), 0.55);
  spot(0xffd2a0, 0.45, new THREE.Vector3(2400, kit.CEIL - 200, 2400), new THREE.Vector3(kit.WX, 1300, 2500), 0.65);
  function FLOOR_Y() { return kit.FLOOR; }
  const lampLight = new THREE.SpotLight(0xffc98a, 1.25, 2400, 0.8, 0.6, 1.4);
  lampLight.castShadow = true; lampLight.shadow.mapSize.set(1024, 1024); lampLight.shadow.bias = -0.0008; lampLight.shadow.camera.near = 50; lampLight.shadow.camera.far = 2400;
  kit.group.updateMatrixWorld(true); kit.lamp.head.getWorldPosition(lampLight.position); lampLight.target.position.copy(kit.lamp.aim);
  scene.add(lampLight, lampLight.target);
  // candle light flickers
  const candleL = [[-1130, -630], [1420, -640], [-760, 420]].map(([x, z], i) => { const l = new THREE.PointLight(0xff9a40, 0.5, 1300, 2); l.position.set(x, TOP + 220, z); l.userData.ph = i * 1.7; scene.add(l); return l; });

  /* ---------- realism: colour-managed output, filmic tone mapping, soft reflections ---------- */
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25;
  try {
    const env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.BoxGeometry(10, 6, 10), new THREE.MeshBasicMaterial({ color: 0x0e0e10, side: THREE.BackSide })));
    for (const [x, y, z, w, h, d, c] of [[0, 2.9, 1, 3, 0.1, 1, 0xffd9a8], [-4.9, 1.2, 1.5, 0.1, 2, 3, 0x5d6fc0], [0, 1.5, -4.9, 4, 2, 0.1, 0x6070d0], [3, 0.6, -2, 0.5, 0.5, 0.5, 0xff9a40]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: c })); p.position.set(x, y, z); env.add(p); }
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

  /* ---------- sound for the instruments (through the visualiser's master, so Mute works) ---------- */
  let AU = null;
  function audio() {
    if (AU) return AU;
    const a = P.audio?.(); if (!a) return null;
    const { ac, master } = a;
    const fx = { drive: false, fuzz: false, boost: false, delay: false, chorus: false, octave: false, reverb: false, tuner: false };
    const amps = new Map(); kit.instruments.filter(i => i.kind === 'amp').forEach(i => amps.set(i, true));
    // guitar chain: in -> shaper -> tone -> (dry, chorus, delay, reverb) -> out
    const gIn = ac.createGain(), shaper = ac.createWaveShaper(), tone = ac.createBiquadFilter(), gOut = ac.createGain();
    tone.type = 'lowpass'; tone.frequency.value = 4200; shaper.oversample = '2x';
    gIn.connect(shaper); shaper.connect(tone); tone.connect(gOut); gOut.connect(master);
    const cho = ac.createDelay(0.05), lfo = ac.createOscillator(), lfoG = ac.createGain(), choG = ac.createGain();
    cho.delayTime.value = 0.012; lfo.frequency.value = 0.9; lfoG.gain.value = 0.004; lfo.connect(lfoG); lfoG.connect(cho.delayTime); lfo.start();
    tone.connect(cho); cho.connect(choG); choG.connect(gOut); choG.gain.value = 0;
    const dly = ac.createDelay(1), fb = ac.createGain(), dlyG = ac.createGain();
    dly.delayTime.value = 60 / (S.bpm || 90) * 0.75; fb.gain.value = 0.38; tone.connect(dly); dly.connect(fb); fb.connect(dly); dly.connect(dlyG); dlyG.connect(gOut); dlyG.gain.value = 0;
    const rev = ac.createConvolver(), revG = ac.createGain();
    { const len = ac.sampleRate * 2.2, b = ac.createBuffer(2, len, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); } rev.buffer = b; }
    tone.connect(rev); rev.connect(revG); revG.connect(gOut); revG.gain.value = 0;
    // keys go dry into a little room
    const kOut = ac.createGain(); kOut.gain.value = 0.9; kOut.connect(master); const kRev = ac.createGain(); kRev.gain.value = 0.18; kOut.connect(rev); rev.connect(kRev); kRev.connect(master);
    function curve(k) { const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / n * 2 - 1; c[i] = k ? Math.tanh(x * k) / Math.tanh(k) : x; } return c; }
    function update() {
      const ampOn = [...amps.values()].some(Boolean);
      const k = (fx.fuzz ? 14 : 0) + (fx.drive ? 5 : 0);
      shaper.curve = curve(k);
      gIn.gain.value = (fx.boost ? 1.8 : 1) * (k ? 0.8 : 1);
      tone.frequency.value = ampOn ? (k ? 3200 : 4600) : 1800;
      gOut.gain.value = ampOn ? (k ? 0.5 : 0.85) : 0.25;
      choG.gain.value = fx.chorus ? 0.7 : 0; dlyG.gain.value = fx.delay ? 0.45 : 0; revG.gain.value = fx.reverb ? 0.55 : 0;
    }
    const hz = m => 440 * Math.pow(2, (m - 69) / 12);
    // a plucked string (Karplus-Strong), rendered once per pitch and cached
    const strings = new Map();
    function pluck(m) {
      if (strings.has(m)) return strings.get(m);
      const sr = ac.sampleRate, len = Math.floor(sr * 2.2), N = Math.max(2, Math.round(sr / hz(m))), b = ac.createBuffer(1, len, sr), d = b.getChannelData(0);
      const ring = new Float32Array(N); for (let i = 0; i < N; i++) ring[i] = Math.random() * 2 - 1;
      let p = 0; const damp = 0.996 - Math.min(0.006, (m - 40) * 0.00012);
      for (let i = 0; i < len; i++) { const nx = (p + 1) % N, v = ring[p]; d[i] = v; ring[p] = (v + ring[nx]) * 0.5 * damp; p = nx; }
      strings.set(m, b); return b;
    }
    function note(m, t, vel = 0.5) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = pluck(m); g.gain.value = vel; s.connect(g); g.connect(gIn); s.start(t); }
    const CHORDS = [['C', [null, 48, 52, 55, 60, 64]], ['G', [43, 47, 50, 55, 59, 67]], ['Am', [null, 45, 52, 57, 60, 64]], ['F', [41, 48, 53, 57, 60, 65]]];
    let ci = 0;
    function strum(down = true) {
      update(); const [name, ns] = CHORDS[ci]; ci = (ci + 1) % CHORDS.length;
      const list = (down ? ns : [...ns].reverse()).filter(Boolean), t0 = ac.currentTime + 0.01;
      list.forEach((m, i) => { note(m, t0 + i * 0.016, 0.42); if (fx.octave) note(m - 12, t0 + i * 0.016, 0.22); });
      return name;
    }
    function piano(m) {
      const t = ac.currentTime + 0.005, f = hz(m), g = ac.createGain(); g.connect(kOut);
      env(g, t, 0.32, 2.4 - Math.min(1.6, (m - 36) * 0.03));
      [[1, 1], [2, 0.45], [3, 0.2], [4, 0.1], [5.02, 0.05]].forEach(([h, a]) => { const o = ac.createOscillator(), og = ac.createGain(); o.frequency.value = f * h; og.gain.value = a; o.connect(og); og.connect(g); o.start(t); o.stop(t + 3); });
    }
    function synth(m) {
      const t = ac.currentTime + 0.005, f = hz(m), lp = ac.createBiquadFilter(), g = ac.createGain();
      lp.type = 'lowpass'; lp.Q.value = 6; lp.frequency.setValueAtTime(f * 10, t); lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.6);
      lp.connect(g); g.connect(kOut); env(g, t, 0.2, 0.9, 0.01);
      for (const det of [-7, 7]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + 1.2); }
    }
    function thump() { const t = ac.currentTime + 0.01, o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.3); o.connect(g); g.connect(master); env(g, t, 0.35, 0.35); o.start(t); o.stop(t + 0.5); }
    function ref() { const t = ac.currentTime + 0.01, o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 440; o.connect(g); g.connect(master); env(g, t, 0.15, 1.4, 0.02); o.start(t); o.stop(t + 1.6); }
    function env(g, t, peak, dec, a = 0.003) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
    update();
    return (AU = { ac, fx, amps, update, strum, piano, synth, thump, ref });
  }

  /* ---------- targets ---------- */
  const PRODUCT_T = new THREE.Vector3(0, 165, 0);
  const targets = new Map(); // mesh -> what a click does
  const tag = (root, act) => root.traverse(o => { if (o.isMesh) targets.set(o, act); });
  kit.drum.group.traverse(o => { if (o.isMesh) targets.set(o, { kind: 'drum', name: 'Drum kit · sit down and play' }); });
  const INS_NAME = { guitar: 'Guitar · strum it', keys: 'Keyboards · play them', amp: null, pedal: null, mic: 'Mic · check, one, two' };
  kit.instruments.forEach(ins => tag(ins.obj, ins.voice != null ? { kind: 'drum', name: ins.name + ' · plays ' + VOICES[ins.voice].name.toLowerCase(), ins }
    : { kind: ins.kind, name: INS_NAME[ins.kind] || ins.name + ' · on / off', ins }));
  targets.set(screen, { kind: 'screen', name: 'Control screen · step up to use it' });
  kit.docs.forEach(d => d.parts.forEach(p => targets.set(p, { kind: 'doc', name: d.title, doc: d })));
  tag(kit.lamp.group, { kind: 'lamp', name: 'Desk lamp · click to switch' });
  tag(kit.board.group, { kind: 'board', name: 'Whiteboard · draw on it' });
  kit.board.markers.forEach(mk => tag(mk.obj, { kind: 'marker', name: 'Marker', mk }));
  tag(kit.board.eraser, { kind: 'eraser', name: 'Eraser' });
  tag(kit.scribble.holder, { kind: 'scrap', name: 'Scrap paper · pick up the pencil' });
  tag(kit.laptop.group, { kind: 'laptop', name: 'Laptop · the session' });
  const partOf = o => { while (o) { if (o.userData?.part) return o; o = o.parent; } return null; };

  /* ---------- camera moves, with a history for right-click ---------- */
  const hist = [];
  const here = () => [camera.position.clone(), controls.target.clone()];
  const roomHome = () => camera.aspect < 1
    ? [new THREE.Vector3(-450, 1300, 3050), new THREE.Vector3(0, 650, -300)]
    : [new THREE.Vector3(-650, 1150, 2950), new THREE.Vector3(0, 620, -300)];
  const ARRIVE = [new THREE.Vector3(-1250, 1000, 1650), new THREE.Vector3(0, 40, 60)];
  let walk = null, mode = 'room';
  // the room is seen through a wider lens; at the door it narrows to the corridor's, so the hand-off lines up
  const DOOR_FOV = 35, roomFov = () => camera.aspect < 1 ? 58 : 50;
  const setFov = f => { if (Math.abs(camera.fov - f) > 0.01) { camera.fov = f; camera.updateProjectionMatrix(); } };
  function walkTo(p, t, dur, after, bob = false, fov = null) {
    if (reduce) { camera.position.copy(p); controls.target.copy(t); camera.lookAt(t); if (fov) setFov(fov); after?.(); return; }
    walk = { fp: camera.position.clone(), ft: controls.target.clone(), tp: p.clone(), tt: t.clone(), k: 0, dur, after, bob, f0: camera.fov, f1: fov || camera.fov };
    controls.enabled = false;
  }
  function go(p, t, dur = 0.9, after) { hist.push(here()); if (hist.length > 16) hist.shift(); walkTo(p, t, dur, after); }
  const fitTo = (center, normal, w, h, pad = 1.12) => { const t = Math.tan(camera.fov * Math.PI / 360); const d = Math.max((h / 2) / t, (w / 2) / (t * camera.aspect)) * pad; return [center.clone().add(normal.clone().normalize().multiplyScalar(d)), center.clone()]; };
  function setMode(m) {
    mode = m;
    document.body.classList.toggle('drawing', m === 'board' || m === 'scribble');
    controls.enabled = m === 'room' && !walk;
    const bk = touch ? 'Back' : 'right-click';
    const ck = touch ? 'Tap' : 'Click';
    setHint(m === 'drums' ? ck + ' a drum' + (touch ? '' : ' or use the arrow keys') + ' · in Create, while playing, every hit is recorded · ' + bk + ' to stand up'
      : m === 'keys' ? ck + ' or drag across the keys' + (touch ? '' : ' · or type <kbd>A</kbd>–<kbd>K</kbd>, <kbd>W</kbd> <kbd>E</kbd> <kbd>T</kbd> <kbd>Y</kbd> <kbd>U</kbd>') + ' · top: piano, bottom: synth · ' + bk + ' to step back'
        : m === 'guitar' ? ck + ' the guitar to strum (C, G, Am, F) · ' + ck.toLowerCase() + ' pedals and amps to switch them · ' + bk + ' to put it down'
          : m === 'board' ? 'Drag to draw · ' + ck.toLowerCase() + ' a marker to change colour, the eraser to rub out · ' + bk + ' to step back'
            : m === 'scribble' ? 'Drag to scribble · ' + bk + ' to put the pencil down'
              : HINT_ROOM);
  }
  function back() {
    if (mode === 'screen') return toRoom();
    if (walk || mode === 'flying' || mode === 'leaving' || mode === 'held') return;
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
    const dir = camera.position.clone().sub(PRODUCT_T); dir.y = Math.max(dir.y, dir.length() * 0.35); dir.z = Math.max(dir.z, dir.length() * 0.3); dir.normalize();
    const t = Math.tan(camera.fov * Math.PI / 360), dist = Math.max(560 / (2 * t), 740 / (2 * t * camera.aspect));
    go(PRODUCT_T.clone().add(dir.multiplyScalar(dist)), PRODUCT_T.clone());
  }
  const productNear = () => camera.position.distanceTo(controls.target) < 1500 && controls.target.distanceTo(PRODUCT_T) < 300;
  const fly = (p, t, dur, m, after) => { setMode('flying'); go(p, t, dur, () => { setMode(m); after?.(); }); };
  function toDrums() { fly(kit.drum.seat, kit.drum.look, 1.3, 'drums'); toast('At the kit: click a drum, or use the arrow keys', 2600); }
  function toKeys() { fly(kit.views.keys.p, kit.views.keys.t, 1.2, 'keys'); audio(); }
  function toGuitar() { fly(kit.views.guitar.p, kit.views.guitar.t, 1.2, 'guitar'); audio(); }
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

  /* ---------- instruments ---------- */
  const ledOff = new THREE.Color(0x220808).convertSRGBToLinear();
  function setLed(ins, on, col) { ins.led.material.color.set(col).convertSRGBToLinear(); if (!on) ins.led.material.color.copy(ledOff); }
  kit.instruments.filter(i => i.kind === 'amp').forEach(i => setLed(i, true, 0xff3030));
  function playIns(ins) {
    const a = audio(); ins.kick = 1;
    if (!a) { toast('Sound is not available in this browser', 1600); return; }
    if (ins.kind === 'guitar') { const c = a.strum(); toast(c, 500); }
    else if (ins.kind === 'amp') { const on = !a.amps.get(ins); a.amps.set(ins, on); setLed(ins, on, 0xff3030); a.update(); if (on) a.thump(); toast(ins.name + (on ? ' on' : ' off'), 900); }
    else if (ins.kind === 'pedal') {
      const on = a.fx[ins.fx] = !a.fx[ins.fx]; setLed(ins, on, 0xff2a2a); a.update();
      if (ins.fx === 'tuner' && on) { a.ref(); setTimeout(() => { a.fx.tuner = false; setLed(ins, false); }, 1500); }
      toast(ins.name.replace(' pedal', '') + (ins.fx === 'tuner' ? ': A 440' : on ? ' on' : ' off') + (ins.fx !== 'tuner' ? ' · strum the guitar to hear it' : ''), 1400);
    }
    else if (ins.kind === 'mic') {
      if ('speechSynthesis' in window) { const u = new SpeechSynthesisUtterance('Check, one, two. Pul sync.'); u.rate = 0.95; u.pitch = 0.8; speechSynthesis.cancel(); speechSynthesis.speak(u); }
      else toast('Check, one, two', 1200);
    }
  }
  // keyboards: which key is under the pointer
  const WHITE = [0, 2, 4, 5, 7, 9, 11];
  const keyHi = kit.keyboards.map(kb => {
    const w = kb.mesh.geometry.parameters.width, h = kb.mesh.geometry.parameters.height;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w / kb.n * 0.86, h), new THREE.MeshBasicMaterial({ color: 0x6d7cff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    m.position.z = 0.6; kb.mesh.add(m); kb.w = w; kb.h = h; return { m, k: 0 };
  });
  function keyAt(kb, uv) {
    const x = uv.x * kb.n, i = Math.floor(x), f = x - i, top = uv.y > 0.4;
    const hasBlack = j => j >= 0 && j % 7 !== 2 && j % 7 !== 6;
    let white = i, black = 0;
    if (top && f > 0.7 && hasBlack(i)) black = 1;
    else if (top && f < 0.3 && hasBlack(i - 1)) { white = i - 1; black = 1; }
    const midi = kb.base + 12 * Math.floor(white / 7) + WHITE[white % 7] + black;
    return { midi, white, black };
  }
  function pressKey(kbi, k) {
    const a = audio(); if (!a) return; const kb = kit.keyboards[kbi];
    kb.kind === 'piano' ? a.piano(k.midi) : a.synth(k.midi);
    const hl = keyHi[kbi]; hl.k = 1;
    hl.m.position.x = -kb.w / 2 + (k.white + (k.black ? 1 : 0.5)) * kb.w / kb.n;
    hl.m.position.y = k.black ? kb.h * 0.2 : 0; hl.m.scale.set(k.black ? 0.6 : 1, k.black ? 0.6 : 1, 1);
    hl.m.material.color.set(k.black ? 0xf0a20b : 0x6d7cff);
  }
  let keyDrag = null;
  function keyFromEvent(e) {
    setRay(e);
    const hit = ray.intersectObjects(kit.keyboards.map(k => k.mesh), false)[0]; if (!hit) return null;
    const kbi = kit.keyboards.findIndex(k => k.mesh === hit.object); return { kbi, k: keyAt(kit.keyboards[kbi], hit.uv) };
  }
  cv.addEventListener('pointerdown', e => {
    if (mode !== 'keys' || e.button !== 0) return;
    const r = keyFromEvent(e); if (!r) return;
    keyDrag = r.kbi + ':' + r.k.midi; pressKey(r.kbi, r.k); e.stopPropagation();
  });
  cv.addEventListener('pointermove', e => {
    if (mode !== 'keys' || !keyDrag || !e.buttons) return;
    const r = keyFromEvent(e); if (!r) return; const id = r.kbi + ':' + r.k.midi;
    if (id !== keyDrag) { keyDrag = id; pressKey(r.kbi, r.k); }
  });
  addEventListener('pointerup', () => { keyDrag = null; });
  // typing plays the piano in the keys view: A S D F G H J K white, W E T Y U black
  const TYPE = { a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12 };
  addEventListener('keydown', e => {
    if (mode !== 'keys' || e.ctrlKey || e.metaKey || e.altKey) return;
    const s = TYPE[e.key.toLowerCase()]; if (s == null) return;
    e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return;
    const midi = 60 + s, oct = Math.floor((midi - 36) / 12), pc = (midi - 36) % 12, wi = WHITE.indexOf(pc);
    const k = wi >= 0 ? { midi, white: oct * 7 + wi, black: 0 } : { midi, white: oct * 7 + WHITE.indexOf(pc - 1), black: 1 };
    pressKey(0, k);
  }, true);

  /* ---------- drawing on the whiteboard and the scrap paper ---------- */
  const ray = new THREE.Raycaster(), pm = new THREE.Vector2();
  function setRay(e) { const r = cv.getBoundingClientRect(); pm.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(pm, camera); }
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
  const pTarget = new THREE.Vector3();
  function pickPencil() { const p = kit.scribble.pencil; p.rotation.set(0, -0.5, 0.75); p.position.set(0, 60, 0); }
  function putPencilDown() { const p = kit.scribble.pencil; p.position.copy(kit.scribble.rest.p); p.rotation.copy(kit.scribble.rest.r); }
  function pencilAt(e) {
    const h = uvOn(e, kit.scribble.sheet); if (!h) return;
    pTarget.copy(h.point); kit.scribble.holder.worldToLocal(pTarget);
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
      if (o === screen) return targets.get(screen);
      if (!o.visible || !m || m.visible === false || o.isLine || o.isPoints || m.isShadowMaterial || o === kit.neon) continue;
      let hidden = false; for (let a = o.parent; a; a = a.parent) if (!a.visible) { hidden = true; break; }
      if (hidden || (m.transparent && m.opacity < 0.3)) continue;
      const act = targets.get(o); if (act) return act;
      if (partOf(o)) return { kind: 'product', name: productNear() ? 'Click a part for details' : 'PULSYNC · click to look closer' };
      return null;
    }
    return null;
  }
  const INSTR = { guitar: 1, amp: 1, pedal: 1, mic: 1 };
  window.__pvPick = e => {
    if (e.button === 2) { back(); return true; }
    if (e.button !== 0 || walk) return true;
    if (mode === 'screen' || mode === 'flying' || mode === 'leaving' || mode === 'scribble' || mode === 'held' || mode === 'keys') return true;
    const t = pick(e);
    if (mode === 'drums') { if (t?.ins && t.ins.voice != null) { P.hit(t.ins.voice); t.ins.kick = 1; } return true; }
    if (mode === 'board') { if (t?.kind === 'marker') chooseMarker(t.mk); else if (t?.kind === 'eraser') chooseMarker(null); return true; }
    if (mode === 'guitar') { if (t && INSTR[t.kind]) playIns(t.ins); return true; }
    if (!t) return false;
    if (t.kind === 'product') { if (productNear()) return false; zoomProduct(); return true; }
    if (t.kind === 'screen') toScreen();
    else if (t.kind === 'doc') openDoc(t.doc);
    else if (t.kind === 'drum') toDrums();
    else if (t.kind === 'keys') toKeys();
    else if (t.kind === 'guitar') toGuitar();
    else if (t.kind === 'amp' || t.kind === 'pedal' || t.kind === 'mic') playIns(t.ins);
    else if (t.kind === 'lamp') toggleLamp();
    else if (t.kind === 'board' || t.kind === 'marker' || t.kind === 'eraser') toBoard();
    else if (t.kind === 'scrap') toScrap();
    else if (t.kind === 'laptop') toPanel(kit.laptop.screen, 310, 194);
    return true;
  };
  cv.addEventListener('pointermove', e => { if (!e.buttons) { hoverEv = e; const r = stage.getBoundingClientRect(); hoverXY = [e.clientX - r.left, e.clientY - r.top]; } });
  cv.addEventListener('pointerleave', () => { hoverEv = null; hover = null; cv.style.cursor = ''; tip.style.opacity = 0; });

  /* ---------- documents: the page opens out of the paper itself ---------- */
  // The page shows the real section in a dialog that starts exactly on the paper (its four corners on
  // screen) and lifts to the front; the paper on the desk hides meanwhile, and comes back on close.
  const vq = new THREE.Vector3();
  function screenQuad(obj, pts) {
    obj.updateMatrixWorld(); const r = cv.getBoundingClientRect(), out = [];
    for (const p of pts) { vq.copy(p).applyMatrix4(obj.matrixWorld).project(camera); if (vq.z > 1) return null; out.push([(vq.x + 1) / 2 * r.width + r.left, (1 - vq.y) / 2 * r.height + r.top]); }
    return out;
  }
  let docOpen = null;
  function openDoc(d) {
    if (docOpen) return;
    if (!inFrame) { location.href = '../#' + d.id; return; }
    const quad = screenQuad(d.grp, d.corners);
    docOpen = d; hover = null;
    post({ pulsyncDoc: d.id, quad });
    if (quad) requestAnimationFrame(() => d.lift.forEach(o => { o.visible = false; }));
  }
  function docClosed() { if (!docOpen) return; docOpen.lift.forEach(o => { o.visible = true; }); docOpen = null; }

  /* ---------- the control screen: the real panel, behind a hole in the canvas ---------- */
  const dock = $('#dock');
  const DW = 1280, DH = 640;
  const scrPts = [[-SC.w / 2, SC.h / 2], [SC.w / 2, SC.h / 2], [SC.w / 2, -SC.h / 2], [-SC.w / 2, -SC.h / 2]].map(([x, y]) => new THREE.Vector3(x, y, 0));
  // homography from the panel's own rectangle to the four corners on screen, as a CSS matrix3d
  function rectToQuad(W, H, q) {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
    const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    let a, b, c = x0, d, e, f = y0, g = 0, h = 0;
    const den = dx1 * dy2 - dx2 * dy1;
    if (Math.abs(dx3) > 1e-6 || Math.abs(dy3) > 1e-6) { g = (dx3 * dy2 - dx2 * dy3) / den; h = (dx1 * dy3 - dx3 * dy1) / den; }
    a = x1 - x0 + g * x1; b = x3 - x0 + h * x3; d = y1 - y0 + g * y1; e = y3 - y0 + h * y3;
    return `matrix3d(${a / W},${d / W},0,${g / W},${b / H},${e / H},0,${h / H},0,0,1,0,${c},${f},0,1)`;
  }
  let dockShown = null;
  function placeDock() {
    const q = screenQuad(screen, scrPts);
    const show = !!q && mode !== 'held';
    if (show !== dockShown) { dockShown = show; document.body.classList.toggle('dockon', show); }
    if (show) dock.style.transform = rectToQuad(DW, DH, q);
  }
  let screenBack = null;
  function screenView() {
    const t = Math.tan(camera.fov * Math.PI / 360);
    const d = Math.max((SC.h / 2) / t, (SC.w / 2) / (t * camera.aspect)) * 1.08;
    return [new THREE.Vector3(0, SC.y, SC.z + d), new THREE.Vector3(0, SC.y, SC.z)];
  }
  function toScreen() {
    if (mode !== 'room') return;
    P.closeInfo(); tip.style.opacity = 0; screenBack = here(); controls.maxDistance = 4200;
    const [p, t] = screenView(); setMode('flying');
    walkTo(p, t, 0.9, () => { setMode('screen'); controls.enabled = false; document.body.classList.add('onscreen'); setTimeout(() => $('#play')?.focus({ preventScroll: true }), 50); });
  }
  function toRoom() {
    if (mode !== 'screen') return;
    document.body.classList.remove('onscreen'); setMode('flying');
    const [p, t] = screenBack || roomHome();
    walkTo(p, t, 0.9, () => { setMode('room'); controls.maxDistance = 3400; });
  }
  dock.addEventListener('contextmenu', e => { if (mode === 'screen' && !e.target.closest('input,textarea')) { e.preventDefault(); toRoom(); } });
  backBtn.onclick = toRoom; backT.onclick = back;
  sr.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    ({ screen: toScreen, product: zoomProduct, drums: toDrums, keys: toKeys, guitar: toGuitar, board: toBoard, lamp: toggleLamp, back })[b.dataset.go]?.();
  });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (mode === 'screen') { e.preventDefault(); toRoom(); } else if (mode !== 'room') { e.preventDefault(); back(); }
  });
  addEventListener('message', e => {
    if (e.origin !== location.origin || !e.data) return;
    const m = e.data.pulsyncRoom;
    if (m === 'screen') toScreen();
    if (m === 'room') toRoom();
    if (m === 'docClosed') docClosed();
    if (m === 'leave') { if (mode === 'screen') { document.body.classList.remove('onscreen'); setMode('room'); } hist.length = 0; leave(); }
    if (m === 'enter') enter();
    if (m === 'reset') hold();
  });
  window.__pvReset = msg => toast(msg);

  /* ---------- out through the door: walk back to where you came in, then the corridor takes over ---------- */
  function leave() {
    if (!inFrame) { toast('Open the PULSYNC page to walk back out through the door', 2200); return; }
    if (mode === 'leaving' || mode === 'held') return;
    if (mode === 'scribble') putPencilDown();
    setMode('leaving');
    walkTo(ARRIVE[0], ARRIVE[1], 1.1, () => {
      let snap = null; if (!params.has('hold')) try { snap = P.snap(0.8); } catch (e) { }
      post({ pulsyncRoom: 'exit', snap });
      if (params.has('hold')) hold();
      else setTimeout(() => { if (mode === 'leaving') setMode('room'); }, 3000); // if the page stays, carry on
    }, true, DOOR_FOV);
  }
  // preloaded by the corridor: wait at the door, drawing only now and then, until you walk in
  function hold() {
    walk = null; hist.length = 0; document.body.classList.remove('onscreen');
    if (mode === 'scribble') putPencilDown();
    camera.position.copy(ARRIVE[0]); controls.target.copy(ARRIVE[1]); setFov(DOOR_FOV); camera.lookAt(ARRIVE[1]);
    P.closeInfo(); setMode('held'); controls.enabled = false;
  }
  function enter() {
    if (mode !== 'held') return;
    const [hp, ht] = roomHome(); setMode('flying');
    walkTo(hp, ht, 1.6, () => setMode('room'), true, roomFov());
  }
  let skipAt = 0;
  window.__pvSkip = ms => { if (mode !== 'held') return false; if (ms - skipAt < 250) return true; skipAt = ms; return false; };

  /* ---------- per frame ---------- */
  let dawAt = 0;
  const lo = new THREE.Vector3(-3000, -700, -600), hi = new THREE.Vector3(3000, 2600, 3100), d0 = new THREE.Vector3();
  window.__pvTick = (dt, now) => {
    if (scene.background !== BG) scene.background = BG; // readTheme() replaces it on theme changes
    const g = P.grid(); if (g) g.visible = false;
    applyShell();
    const st = P.state();
    if (now - dawAt > 1 / 15) { dawAt = now; kit.drawDaw({ pattern: S.pattern.map(r => r.map(Number)), step: st.step, playing: st.playing, flash: st.flash, t: now, bpm: S.bpm }); }
    st.flash.forEach((f, i) => { wash[i].intensity = reduce ? 0.08 : 0.04 + f * 1.1; });
    const maxF = Math.max(...st.flash);
    glow.intensity = 0.3 + (st.playing ? 0.12 : 0) + maxF * 0.15;
    kit.neonMat.opacity = reduce ? 0.9 : 0.72 + 0.28 * maxF + (st.playing ? 0 : 0.1 * Math.sin(now * 2.2));
    neonLight.intensity = 0.25 + 0.5 * maxF;
    candleL.forEach((l, i) => { const f = reduce ? 1 : 0.85 + 0.1 * Math.sin(now * 9 + l.userData.ph) + 0.06 * Math.sin(now * 23 + i) ; l.intensity = 0.5 * f; });
    if (!reduce) kit.candles.forEach((c, i) => { const s = 0.9 + 0.12 * Math.sin(now * 11 + i * 2) + 0.05 * Math.sin(now * 29 + i); c.flame.scale.set(c.base.x * (2 - s), c.base.y * s, c.base.z * (2 - s)); });
    if (!reduce) kit.speakers.forEach(s => { const k = Math.max(maxF * 0.6, st.flash[2]); s.cab.scale.setScalar(1 + k * 0.03); s.woofer.position.z = 152 + k * 16; s.woofer.scale.set(1 + k * .06, 1 + k * .06, 1); });
    kit.instruments.forEach(ins => { // instruments jolt when their voice fires, or when you play them
      const f = Math.max(ins.voice != null ? st.flash[ins.voice] : 0, ins.kick || 0); ins.kick = Math.max(0, (ins.kick || 0) - dt * 5);
      if (!ins.base) ins.base = ins.obj.scale.clone();
      if (!reduce) ins.obj.scale.copy(ins.base).multiplyScalar(1 + f * (ins.kind === 'keys' ? 0.004 : 0.035));
    });
    keyHi.forEach(h => { h.k = Math.max(0, h.k - dt * 3); h.m.material.opacity = h.k * 0.7; });
    if (walk) {
      walk.k = Math.min(1, walk.k + dt / walk.dur);
      const k = walk.k < 0.5 ? 2 * walk.k * walk.k : 1 - Math.pow(-2 * walk.k + 2, 2) / 2;
      camera.position.lerpVectors(walk.fp, walk.tp, k); controls.target.lerpVectors(walk.ft, walk.tt, k);
      if (walk.bob) camera.position.y += Math.abs(Math.sin(walk.k * Math.PI * 4)) * 14 * Math.sin(walk.k * Math.PI);
      setFov(walk.f0 + (walk.f1 - walk.f0) * k);
      camera.lookAt(controls.target);
      if (walk.k >= 1) { const w = walk; walk = null; controls.enabled = mode === 'room'; w.after?.(); }
    }
    if (mode === 'room' && !walk) { d0.copy(controls.target).clamp(lo, hi).sub(controls.target); if (d0.lengthSq() > 0) { controls.target.add(d0); camera.position.add(d0); } }
    document.body.classList.toggle('nearprod', mode === 'room' && !walk && productNear());
    const tipMode = mode === 'room' || mode === 'drums' || mode === 'board' || mode === 'guitar';
    if (hoverEv && tipMode && !walk) {
      const t = pick(hoverEv); hoverEv = null;
      const show = mode === 'room' ? t : mode === 'drums' ? (t?.ins && t.ins.voice != null ? t : null) : mode === 'guitar' ? (t && INSTR[t.kind] ? t : null) : (t?.kind === 'marker' || t?.kind === 'eraser' ? t : null);
      if (show?.name !== hover?.name) { hover = show; cv.style.cursor = show ? 'pointer' : ''; }
    }
    if (mode === 'keys') cv.style.cursor = 'pointer';
    if (hover && tipMode && !walk) { tip.textContent = hover.name; tip.style.left = hoverXY[0] + 'px'; tip.style.top = hoverXY[1] + 'px'; tip.style.opacity = 1; } else tip.style.opacity = 0;
    for (const d of kit.docs) {
      if (docOpen === d) continue;
      const lift = hover?.doc === d;
      d.grp.position.y += ((lift ? d.y0 + 18 : d.y0) - d.grp.position.y) * Math.min(1, dt * 10);
      d.sheet.material.emissiveIntensity = lift ? 0.25 : 0.05;
    }
    if (mode === 'screen') { const [p, t] = screenView(); camera.position.copy(p); controls.target.copy(t); camera.lookAt(t); }
    camera.updateMatrixWorld(); placeDock();
  };

  /* ---------- entrance ---------- */
  // ?hold=1: preloaded by the corridor, wait at the door for 'enter'.
  // ?arrive=1: you walked in through the corridor door, whose camera stopped exactly at ARRIVE.
  // Otherwise: start in the studio's own doorway and walk to the desk.
  if (params.has('arrive') || params.has('hold')) { camera.position.copy(ARRIVE[0]); controls.target.copy(ARRIVE[1]); setFov(DOOR_FOV); }
  else { setFov(roomFov()); camera.position.set(0, 900, kit.FZ + 500); controls.target.set(0, 500, 0); }
  camera.lookAt(controls.target); controls.enabled = false;
  setMode('flying');
  const begin = () => {
    try { renderer.compile(scene, camera); } catch (e) { }
    window.dispatchEvent(new Event('pv-room-ready'));
    requestAnimationFrame(() => requestAnimationFrame(() => post({ pulsyncRoom: 'ready' })));
    const [hp, ht] = roomHome();
    const settle = () => setMode('room');
    if (params.has('hold')) hold();
    else if (params.has('arrive')) setTimeout(() => walkTo(hp, ht, 1.6, settle, true, roomFov()), 300);
    else walkTo(hp, ht, 2.6, settle, true, roomFov());
  };
  Promise.race([modelReady, new Promise(r => setTimeout(r, 6000))]).then(begin);
})();
