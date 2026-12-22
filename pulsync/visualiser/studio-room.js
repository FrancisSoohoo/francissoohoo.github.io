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
body.roomview #dock{position:fixed!important;left:0!important;top:0!important;width:960px!important;height:480px!important;max-height:none!important;margin:0;z-index:0;overflow:hidden!important;transform-origin:0 0;border:0!important;border-radius:0;background:#101116;pointer-events:none;visibility:hidden;box-sizing:border-box;padding:18px 26px!important;align-content:start}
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
  const HINT_ROOM = touch ? 'Tap things to go to them · drag things to move or throw them · two fingers to turn and zoom'
    : 'Click things to go to them · drag things to move them · drag the room to pan · middle-drag to turn · right-click to go back<span class="long"> · <kbd>T</kbd> tidy up</span>';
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
  sr.innerHTML = ['screen:Use the control screen', 'product:Look at the machine', 'drums:Sit at the drums', 'keys:Play the keyboards', 'guitar:Pick up the guitar', 'board:Go to the whiteboard', 'lamp:Switch the desk lamp', 'lights:Switch the room lights', 'violin:Play the violin', 'cello:Play the cello', 'uke:Strum the ukulele', 'glock:Play the glockenspiel', 'cajon:Play the cajón', 'blinds:Raise or lower the blinds', 'tidy:Tidy the desk', 'read:Read the full write-up', 'back:Go back']
    .map(s => { const [k, t] = s.split(':'); return `<button type="button" data-go="${k}">${t}</button>`; }).join('');
  document.body.appendChild(sr);

  /* ---------- the set ---------- */
  const BG = new THREE.Color(0x050507);
  scene.background = BG; scene.fog = new THREE.Fog(0x050507, 5200, 11000);
  controls.maxDistance = 3400; controls.minDistance = 120; controls.maxPolarAngle = Math.PI * 0.6;
  // the machine, a bit larger than life so it holds its own on the desk
  const PS = 1.6, prod = new THREE.Group(); prod.name = 'pulsync-product';
  scene.children.slice().forEach(o => { if (!o.isLight && !o.isCamera && o !== P.grid()) prod.add(o); });
  prod.scale.setScalar(PS); scene.add(prod);
  const kit = window.buildPulsyncRoom(THREE, { pattern: () => S.pattern.map(r => r.map(Number)), colors: VOICES.map(v => v.col), media: '../media/', blueprints: 'model/blueprints/', frontWall: true });
  scene.add(kit.group); prod.position.z = kit.PROD_Z; P.setScale?.(PS, kit.PROD_Z);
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

  /* ---------- lights: a dark room. The desk lamp, candles, the screen and the LED strip; the switch by the door does the rest ---------- */
  const amb = [];
  scene.traverse(o => { if (o.isHemisphereLight || o.isDirectionalLight) { amb.push([o, o.isHemisphereLight ? 0.25 : o.castShadow ? 0.32 : 0.06]); o.intensity = o.isHemisphereLight ? 0.035 : o.castShadow ? 0.04 : 0.0; } });
  const TOP = kit.TOP, WZ = kit.WZ;
  // the LED strip's colour spills onto the walls: one light per voice up at the cove
  const wash = VOICES.map((v, i) => { const l = new THREE.PointLight(v.col, 0, 2600, 1.6); l.position.set([-2200, -700, 700, 2200][i], kit.CEIL - 450, WZ + 250); scene.add(l); return l; });
  const sideWash = [-1, 1].map(sx => { const l = new THREE.PointLight(0x8a5cf6, 0, 2600, 1.6); l.position.set(sx * (kit.WX - 250), kit.CEIL - 450, 1300); scene.add(l); return l; });
  const moon = new THREE.PointLight(0x5a6bc0, 0.5, 3200, 1.6); moon.position.set(-kit.WX + 400, 1500, 1750); scene.add(moon);
  const neonLight = new THREE.PointLight(0xffffff, 0.25, 2000, 1.7); neonLight.position.set(0, 2500, WZ + 300); scene.add(neonLight);
  const glow = new THREE.PointLight(0x6d7cff, 0.55, 2400, 1.7); glow.position.set(0, SC.y - 200, WZ + 500); scene.add(glow);
  const spot = (col, I, from, to, angle = 0.5, shadow = false, dist = 5200) => {
    const s = new THREE.SpotLight(col, I, dist, angle, 0.7, 1.4); s.position.copy(from); s.target.position.copy(to);
    if (shadow) { s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.0006; s.shadow.camera.near = 200; s.shadow.camera.far = 5000; }
    scene.add(s, s.target); return s;
  };
  // the light the corridor walk leaves you in: the beat's colour washing over the room, and a soft warm pool on the desk
  const beatL = new THREE.PointLight(0x8a5cf6, 0.3, 7000, 1.3); beatL.position.set(-300, 1630, 1800); scene.add(beatL);
  const pool = spot(0xfff1d6, 0.42, new THREE.Vector3(380, 2900, 900), new THREE.Vector3(0, 0, 0), 0.44);
  // the room lights (off until you flip the switch): track lights over the desk and picture lights
  const roomLights = [
    spot(0xffd2a0, 1.15, new THREE.Vector3(-380, kit.CEIL - 260, 1250), new THREE.Vector3(-150, TOP, -150), 0.42, true),
    spot(0xffd2a0, 0.8, new THREE.Vector3(380, kit.CEIL - 260, 1250), new THREE.Vector3(350, TOP, -250), 0.42),
    spot(0xffe0b8, 0.55, new THREE.Vector3(-2400, kit.CEIL - 200, 300), new THREE.Vector3(-2350, 1400, WZ), 0.5),
    spot(0xffe0b8, 0.55, new THREE.Vector3(2450, kit.CEIL - 200, 300), new THREE.Vector3(2450, 1400, WZ), 0.5),
    spot(0xffd2a0, 0.5, new THREE.Vector3(-2400, kit.CEIL - 200, -100), new THREE.Vector3(-kit.WX, 1500, -100), 0.6),
    spot(0xffd2a0, 0.55, new THREE.Vector3(2300, kit.CEIL - 200, 900), new THREE.Vector3(1980, kit.FLOOR, 880), 0.55),
    spot(0xffd2a0, 0.45, new THREE.Vector3(2400, kit.CEIL - 200, 2400), new THREE.Vector3(kit.WX, 1300, 2500), 0.65),
  ];
  let lightsOn = false;
  roomLights.forEach(l => { l.userData.I = l.intensity; l.visible = false; });
  const lampLight = new THREE.SpotLight(0xffc27a, 1.6, 2600, 0.85, 0.55, 1.35);
  lampLight.castShadow = true; lampLight.shadow.mapSize.set(1024, 1024); lampLight.shadow.bias = -0.0008; lampLight.shadow.camera.near = 50; lampLight.shadow.camera.far = 2600;
  kit.group.updateMatrixWorld(true); kit.lamp.head.getWorldPosition(lampLight.position); lampLight.target.position.copy(kit.lamp.aim);
  scene.add(lampLight, lampLight.target);
  const lampFill = new THREE.PointLight(0xffb870, 0.35, 1600, 2); lampFill.position.copy(lampLight.position).add(new THREE.Vector3(150, -150, 150)); scene.add(lampFill);
  // candle light flickers
  const candleL = [[-1130, -630], [1420, -640], [-760, 420]].map(([x, z], i) => { const l = new THREE.PointLight(0xff9a40, 0.75, 1500, 2); l.position.set(x, TOP + 220, z); l.userData.ph = i * 1.7; scene.add(l); return l; });
  function setLights(on) {
    lightsOn = on;
    roomLights.forEach(l => { l.visible = on; });
    amb.forEach(([o, I]) => { o.intensity = on ? I : (o.isHemisphereLight ? 0.035 : o.castShadow ? 0.04 : 0); });
    moon.intensity = on ? 0.6 : 0.5;
    kit.lightSwitches.forEach(sw => { sw.rocker.rotation.x = on ? -0.25 : 0.25; sw.led.material.color.set(on ? 0x332211 : 0xff8a3a).convertSRGBToLinear(); });
  }

  /* ---------- realism: colour-managed output, filmic tone mapping, soft reflections ---------- */
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.3;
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
  const leds = Mo ? Mo.L.map((l, i) => { l.ball.material = kit.ledBall(l.ball.material, VOICES[i].col); return l.ball.material.userData.led; }) : [];
  const topLeds = kit.productLeds(prod); if (Mo) { prod.updateMatrixWorld(true); topLeds.forEach(L => L.parts.forEach(m => Mo.gCol.attach(m))); }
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
        prod.add(mesh); mesh.updateMatrixWorld(); // the exported meshes are in the model's own mm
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
          Mo.pins.forEach(p => { if (!p) return; const w = prod.worldToLocal(p.getWorldPosition(new THREE.Vector3())); w.y = 0; const d = w.distanceTo(c); if (d < bd) { bd = d; best = p; } });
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
        parent.attach(mesh);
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
    // small sounds of the room: paper being picked up or put down, switches, a pencil on the desk
    function grain(t, dur, f, q, amp) { const n = ac.createBufferSource(), len = Math.max(64, Math.floor(ac.sampleRate * dur)), b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.5); n.buffer = b; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; const g = ac.createGain(); g.gain.value = amp; n.connect(bp); bp.connect(g); g.connect(master); n.start(t); }
    // paper: a soft swish of air plus many tiny crackles as the sheet flexes (bursts of noise, most small, a few loud)
    function paperBuf(kind) {
      const sr = ac.sampleRate, dur = kind === 'up' ? 0.55 : 0.42, len = Math.floor(sr * dur), b = ac.createBuffer(1, len, sr), d = b.getChannelData(0);
      const moves = kind === 'up' ? [[0.04, 0.16, 1], [0.2, 0.22, 0.7]] : [[0.02, 0.2, 0.8]];
      const env = x => moves.reduce((m, [s, w, a]) => { const u = (x - s) / w; return u < 0 || u > 1 ? m : Math.max(m, a * Math.sin(Math.PI * u) ** 0.8); }, 0);
      let y = 0;
      for (let i = 0; i < len; i++) { y += ((Math.random() * 2 - 1) - y) * 0.35; d[i] = y * env(i / sr) * 0.09; }
      const n = kind === 'up' ? 150 : 90;
      for (let c = 0; c < n; c++) {
        let x; do { x = Math.random() * dur; } while (Math.random() > env(x));
        const A = 0.04 + Math.pow(Math.random(), 3) * 0.5, tau = (0.0002 + Math.random() * 0.0012) * sr, s0 = Math.floor(x * sr);
        for (let k = 0; k < tau * 5 && s0 + k < len; k++) d[s0 + k] += A * (Math.random() * 2 - 1) * Math.exp(-k / tau);
      }
      if (kind === 'down') { const s0 = Math.floor(0.2 * sr); let z = 0; for (let k = 0; k < 0.05 * sr && s0 + k < len; k++) { z += ((Math.random() * 2 - 1) - z) * 0.06; d[s0 + k] += z * 0.5 * Math.exp(-k / (0.012 * sr)); } }
      return b;
    }
    const paperBank = { up: [0, 1, 2].map(() => paperBuf('up')), down: [0, 1, 2].map(() => paperBuf('down')) };
    function paper(kind) {
      const src = ac.createBufferSource(); src.buffer = paperBank[kind][Math.floor(Math.random() * 3)]; src.playbackRate.value = 0.9 + Math.random() * 0.2;
      const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 450; const pk = ac.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 3800; pk.gain.value = 4; pk.Q.value = 0.8;
      const lp2 = ac.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 11000; const g = ac.createGain(); g.gain.value = 1.4;
      src.connect(hp); hp.connect(pk); pk.connect(lp2); lp2.connect(g); g.connect(master); src.start();
    }
    function sfx(kind) {
      const t = ac.currentTime + 0.01;
      if (kind === 'paper' || kind === 'paperUp') paper('up');
      else if (kind === 'paperDown') paper('down');
      else if (kind === 'click') { grain(t, 0.012, 3200, 2, 0.9); grain(t + 0.035, 0.02, 1500, 2, 0.5); }
      else if (kind === 'tick') grain(t, 0.02, 2400, 3, 0.5);
    }
    // the new instruments
    function pluckTo(m, t, vel, out) { const b = ac.createBufferSource(), g = ac.createGain(); b.buffer = pluck(m); g.gain.value = vel; b.connect(g); g.connect(out); b.start(t); }
    let ui = 0; const UKE = [['C', [67, 60, 64, 72]], ['Am', [69, 60, 64, 69]], ['F', [69, 60, 65, 69]], ['G7', [67, 62, 65, 71]]];
    function uke() { const [n, ns] = UKE[ui]; ui = (ui + 1) % UKE.length; const t = ac.currentTime + .01; ns.forEach((m, i) => pluckTo(m, t + i * .022, .34, kOut)); return n; }
    function bow(m, dur, low) { // two reedy strings through the body of the instrument, with a little vibrato that comes in late
      const t = ac.currentTime + .01, f = hz(m), lp = ac.createBiquadFilter(), p1 = ac.createBiquadFilter(), p2 = ac.createBiquadFilter(), g = ac.createGain(), vib = ac.createOscillator(), vg = ac.createGain();
      lp.type = 'lowpass'; lp.frequency.value = Math.min(6200, f * 8); lp.Q.value = .4; p1.type = p2.type = 'peaking'; p1.frequency.value = low ? 230 : 480; p1.gain.value = 5; p2.frequency.value = low ? 900 : 2700; p2.gain.value = 5; p2.Q.value = 1.2;
      vib.frequency.value = low ? 5 : 5.8; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * .007, t + .45); vib.connect(vg); vib.start(t); vib.stop(t + dur + .4);
      for (const [d, a] of [[-3, .6], [4, .5]]) { const o = ac.createOscillator(), og = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; og.gain.value = a; vg.connect(o.frequency); o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + .4); }
      lp.connect(p1); p1.connect(p2); p2.connect(g); g.connect(kOut); const A = low ? .19 : .17; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(A, t + .13); g.gain.setValueAtTime(A, t + dur * .7); g.gain.exponentialRampToValueAtTime(.0001, t + dur + .3);
    }
    const TUNE = { violin: [78, 78, 79, 81, 81, 79, 78, 76, 74, 74, 76, 78, 78, 76, 76], cello: [43, 50, 59, 57, 59, 50, 59, 50, 43, 52, 60, 59, 60, 52, 60, 52] }, tn = { violin: 0, cello: 0 }; // both long out of copyright
    function bowed(k) { const T = TUNE[k]; bow(T[tn[k]++ % T.length], k === 'cello' ? 1 : .8, k === 'cello'); }
    let hi = 0; function harp() { const ch = [[60, 64, 67, 72], [62, 65, 71, 74], [64, 67, 72, 76], [62, 65, 69, 74]][hi++ % 4], t = ac.currentTime + .01, g = ac.createGain(), bp = ac.createBiquadFilter(), tr = ac.createOscillator(), tg = ac.createGain(); bp.type = 'peaking'; bp.frequency.value = 1700; bp.gain.value = 7; tr.frequency.value = 5.2; tg.gain.value = .018; tr.connect(tg); tg.connect(g.gain); tr.start(t); tr.stop(t + 1.3); ch.forEach(m => { for (const d of [-5, 5]) { const o = ac.createOscillator(), og = ac.createGain(); o.type = 'square'; o.frequency.value = hz(m); o.detune.value = d; og.gain.value = .27; o.connect(og); og.connect(bp); o.start(t); o.stop(t + 1.3); } }); bp.connect(g); g.connect(kOut); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.085, t + .06); g.gain.setValueAtTime(.085, t + .75); g.gain.linearRampToValueAtTime(.0001, t + 1.15); }
    const ring = (f, parts, vel) => { const t = ac.currentTime + .005; for (const [h, a, d] of parts) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * h; o.connect(g); g.connect(kOut); env(g, t, Math.max(.0002, a * vel), d, .002); o.start(t); o.stop(t + d + .1); } };
    let ki = 0; function kalimba() { const T = [60, 67, 72, 64, 76, 69, 67, 72]; [0, 1].forEach(i => setTimeout(() => { ring(hz(T[ki++ % T.length]), [[1, 1, 1.1], [2, .12, .5], [5.4, .16, .09]], .26); grain(ac.currentTime, .01, 1800, 2, .12); }, i * 170)); }
    const glock = n => { ring(hz([72, 74, 76, 77, 79, 81, 83, 84][n] + 12), [[1, 1, 1.5], [2.76, .35, .7], [5.4, .16, .3]], .17); };
    function cajon(top) { const t = ac.currentTime + .005; if (top > .72) { grain(t, .09, 2100, .7, .9); ring(260, [[1, .3, .08]], 1); } else { ring(82, [[1, .6, .28], [1.9, .2, .1]], 1); grain(t, .02, 700, 1, .5); } }
    function shake(kind, k) { const t = ac.currentTime + .003; if (kind === 'maraca') grain(t, .055, 6200, .8, .75 * k); else { for (let i = 0; i < 4; i++) grain(t + i * .012 * Math.random(), .11, 6800 + Math.random() * 3000, 5, .7 * k); ring(5100 + Math.random() * 900, [[1, .03, .12], [1.51, .025, .1]], k); } }
    // things landing: a short knock and a few ringing tones, by what they are made of
    const RING = { wood: [[1150, .035, .5], [430, .05, .8]], plastic: [[1900, .03, .5], [820, .04, .6]], metal: [[2150, .3, .35], [3420, .22, .25], [5300, .14, .15]], glass: [[2650, .28, .4], [4180, .2, .22], [6900, .1, .1]],
      mug: [[1480, .11, .6], [2790, .08, .3]], pot: [[880, .16, .5], [1770, .14, .35], [2960, .1, .2]], book: [[130, .09, 1], [240, .05, .5]], paper: [], rubber: [[310, .05, .6]] };
    function hit(mat, k) {
      if (k < 0.04) return; const t = ac.currentTime + 0.004, A = 0.3 * Math.pow(k, 1.2), jit = 0.94 + Math.random() * 0.12;
      grain(t, mat === 'paper' ? 0.06 : 0.012, mat === 'book' ? 500 : 2600, 1, A * (mat === 'paper' ? .7 : 1));
      for (const [f, d, a] of RING[mat] || RING.wood) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * jit; o.connect(g); g.connect(kOut); env(g, t, Math.max(0.0002, A * a), d, 0.001); o.start(t); o.stop(t + d + 0.05); }
    }
    // a pencil moving on paper
    let scr = null;
    function scratch(v) {
      if (!scr) { if (!v) return; const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); let y = 0; for (let i = 0; i < d.length; i++) { y += ((Math.random() * 2 - 1) - y) * 0.6; d[i] = y * (0.6 + 0.4 * Math.sin(i / 37)); } const n = ac.createBufferSource(), bp = ac.createBiquadFilter(); n.buffer = b; n.loop = true; bp.type = 'bandpass'; bp.frequency.value = 2900; bp.Q.value = 0.7; scr = ac.createGain(); scr.gain.value = 0; n.connect(bp); bp.connect(scr); scr.connect(master); n.start(); }
      scr.gain.setTargetAtTime(v * 0.09, ac.currentTime, 0.03); if (v) scr.gain.setTargetAtTime(0, ac.currentTime + 0.12, 0.05);
    }
    update();
    return (AU = { ac, fx, amps, update, strum, piano, synth, thump, ref, sfx, hit, scratch, uke, bowed, harp, kalimba, glock, cajon, shake });
  }

  const sfx = k => { try { audio()?.sfx(k); } catch (e) { } };

  /* ---------- targets ---------- */
  const PRODUCT_T = new THREE.Vector3(0, 165 * PS, kit.PROD_Z);
  const targets = new Map(); // mesh -> what a click does
  const tag = (root, act) => root.traverse(o => { if (o.isMesh) targets.set(o, act); });
  kit.drum.group.traverse(o => { if (o.isMesh) targets.set(o, { kind: 'drum', name: 'Drum kit · sit down and play' }); });
  const INS_NAME = { guitar: 'Guitar · strum it', keys: 'Keyboards · play them', amp: null, pedal: null, mic: 'Mic · check, one, two' };
  kit.instruments.forEach(ins => tag(ins.obj, ins.voice != null ? { kind: 'drum', name: ins.name + ' · plays ' + VOICES[ins.voice].name.toLowerCase(), ins }
    : { kind: ins.kind, name: ins.tip || INS_NAME[ins.kind] || ins.name + ' · on / off', ins }));
  kit.instruments.forEach(ins => ins.keys?.forEach((m, n) => targets.set(m, { kind: ins.kind, name: ins.tip, ins, n })));
  kit.sheets.forEach(q => { if (!q.id) tag(q.grp, { kind: 'sheet', name: (q.name || 'Paper') + ' · draw on it, or slide it', sheet: q }); });
  kit.candles.forEach((c, i) => { c.lit = true; tag(c.obj, { kind: 'candle', name: 'Candle · blow it out or light it', c, i }); });
  kit.drawers.forEach(d => tag(d.obj, { kind: 'drawer', name: 'Drawer · open or close', d }));
  tag(kit.blinds.obj, { kind: 'blinds', name: 'Blinds · raise or lower' });
  tag(kit.chair, { kind: 'chair', name: 'Chair · give it a spin' });
  tag(kit.bin.obj, { kind: 'bin', name: 'Bin · throw the paper balls in' });
  targets.set(screen, { kind: 'screen', name: 'Control screen · step up to use it' });
  kit.docs.forEach(d => d.parts.forEach(p => targets.set(p, { kind: 'doc', name: d.title, doc: d })));
  tag(kit.lamp.group, { kind: 'lamp', name: 'Desk lamp · click to switch' });
  tag(kit.board.group, { kind: 'board', name: 'Whiteboard · draw on it' });
  kit.board.markers.forEach(mk => tag(mk.obj, { kind: 'marker', name: 'Marker', mk }));
  tag(kit.board.eraser, { kind: 'eraser', name: 'Eraser' });
  tag(kit.scribble.holder, { kind: 'scrap', sheet: kit.sheets.find(q => q.grp === kit.scribble.holder), name: 'Scrap paper · pick up a pen to draw' });
  kit.props.forEach(pr => tag(pr.obj, pr.act = pr.pen ? { kind: 'pen', name: pr.name + ' · pick it up and draw on any paper', pen: pr.pen, prop: pr } : { kind: 'prop', name: pr.name + (pr.tip || ''), prop: pr }));
  tag(kit.pot.obj, { kind: 'pot', name: 'Pen pot · take one, or drop one in' });
  kit.lightSwitches.forEach(sw => tag(sw.group, { kind: 'switch', name: 'Light switch · the room lights' }));
  tag(kit.laptop.group, { kind: 'laptop', name: 'Laptop · read the full write-up' });
  const partOf = o => { while (o) { if (o.userData?.part) return o; o = o.parent; } return null; };

  /* ---------- camera moves, with a history for right-click ---------- */
  const hist = [];
  const here = () => [camera.position.clone(), controls.target.clone(), camera.fov];
  const roomHome = () => camera.aspect < 1
    ? [new THREE.Vector3(-450, 1300, 3050), new THREE.Vector3(0, 650, -300)]
    : [new THREE.Vector3(-650, 1150, 2950), new THREE.Vector3(0, 620, -300)];
  let walk = null, mode = 'room', drawOnce = 0;
  let hand = null, press = null, slide = null; // what you are holding, what the button went down on, a sheet being slid about
  // the corridor's walk ends exactly on the home view, and picks you up again wherever you stand when you leave
  const roomFov = () => camera.aspect < 1 ? 58 : 50;
  const setFov = f => { if (Math.abs(camera.fov - f) > 0.01) { camera.fov = f; camera.updateProjectionMatrix(); } };
  function walkTo(p, t, dur, after, bob = false, fov = null) {
    if (reduce) { camera.position.copy(p); controls.target.copy(t); camera.lookAt(t); if (fov) setFov(fov); after?.(); return; }
    walk = { fp: camera.position.clone(), ft: controls.target.clone(), tp: p.clone(), tt: t.clone(), k: 0, dur, after, bob, f0: camera.fov, f1: fov || camera.fov };
    controls.enabled = false;
  }
  function go(p, t, dur = 0.9, after, fov) { hist.push(here()); if (hist.length > 16) hist.shift(); walkTo(p, t, dur, after, false, fov); }
  const fitTo = (center, normal, w, h, pad = 1.12) => { const t = Math.tan(camera.fov * Math.PI / 360); const d = Math.max((h / 2) / t, (w / 2) / (t * camera.aspect)) * pad; return [center.clone().add(normal.clone().normalize().multiplyScalar(d)), center.clone()]; };
  function setMode(m) {
    mode = m;
    document.body.classList.toggle('drawing', m === 'board' || m === 'pen');
    syncCtl();
    const bk = touch ? 'Back' : 'right-click';
    const ck = touch ? 'Tap' : 'Click';
    setHint(m === 'drums' ? ck + ' a drum' + (touch ? '' : ' or use the arrow keys') + ' · in Create, while playing, every hit is recorded · ' + bk + ' to stand up'
      : m === 'keys' ? ck + ' or drag across the keys' + (touch ? '' : ' · or type <kbd>A</kbd>–<kbd>K</kbd>, <kbd>W</kbd> <kbd>E</kbd> <kbd>T</kbd> <kbd>Y</kbd> <kbd>U</kbd>') + ' · top: piano, bottom: synth · ' + bk + ' to step back'
        : m === 'guitar' ? ck + ' the guitar to strum (C, G, Am, F) · ' + ck.toLowerCase() + ' pedals and amps to switch them · ' + bk + ' to put it down'
          : m === 'board' ? 'Drag to draw · ' + ck.toLowerCase() + ' a marker to change colour, the eraser to rub out · ' + bk + ' to step back'
            : m === 'pen' ? (hand ? 'Drag on paper to draw · ' + ck.toLowerCase() + ' off the paper' + (touch ? '' : ' or right-click') + ' to let go · let go while moving to throw it' : ck + ' a pen to draw · drag anything to move or throw it' + (touch ? '' : ' · <kbd>T</kbd> to tidy up') + ' · ' + bk + ' to step back')
              : m === 'laptop' ? (touch ? 'Swipe up to read on' : 'Scroll to read on') + ' · ' + bk + ' to sit back'
              : HINT_ROOM);
  }
  function back() {
    if (mode === 'screen') return toRoom();
    if (lap) return sitBack();
    if (walk || mode === 'flying' || mode === 'leaving' || mode === 'held') return;
    if (hand) return drop();
    if (mode !== 'room') setMode('room');
    P.closeInfo();
    const prev = hist.pop();
    if (prev) { walkTo(prev[0], prev[1], 0.8, null, false, prev[2]); return; }
    leave(); // nothing to go back to: straight out of the room, from wherever you stand
  }
  function zoomProduct() {
    const dir = camera.position.clone().sub(PRODUCT_T); dir.y = Math.max(dir.y, dir.length() * 0.35); dir.z = Math.max(dir.z, dir.length() * 0.3); dir.normalize();
    const t = Math.tan(camera.fov * Math.PI / 360), dist = Math.max(560 * PS / (2 * t), 740 * PS / (2 * t * camera.aspect));
    go(PRODUCT_T.clone().add(dir.multiplyScalar(dist)), PRODUCT_T.clone());
  }
  const productNear = () => camera.position.distanceTo(controls.target) < 1500 * PS && controls.target.distanceTo(PRODUCT_T) < 300 * PS;
  const ctlOn = () => (mode === 'room' || mode === 'pen') && !walk && !press && !hand?.drag && !slide;
  // with a pen in your hand the left button draws, otherwise it pans
  function syncCtl() { const d = mode === 'pen' && !!hand; controls.mouseButtons.LEFT = d ? -1 : THREE.MOUSE.PAN; controls.touches.ONE = d ? -1 : THREE.TOUCH.PAN; controls.enabled = ctlOn(); }
  const fly = (p, t, dur, m, after, fov) => { setMode('flying'); go(p, t, dur, () => { setMode(m); after?.(); }, fov); };
  function toDrums() { fly(kit.drum.seat, kit.drum.look, 1.3, 'drums', null, camera.aspect < 0.7 ? 82 : camera.aspect < 1.1 ? 70 : 62); toast('At the kit: click a drum, or use the arrow keys', 2600); }
  function toKeys() { fly(kit.views.keys.p, kit.views.keys.t, 1.2, 'keys'); audio(); }
  function toGuitar() { fly(kit.views.guitar.p, kit.views.guitar.t, 1.2, 'guitar'); audio(); }
  function toBoard() {
    const b = kit.board.group; const c = b.getWorldPosition(new THREE.Vector3()), n = new THREE.Vector3(0, 0, 1).applyQuaternion(b.getWorldQuaternion(new THREE.Quaternion()));
    const [p, t] = fitTo(c, n, 2400, 1440, 1.04); fly(p, t, 1.1, 'board');
  }
  function toPanel(obj, w, h, after) {
    const c = obj.getWorldPosition(new THREE.Vector3()), n = new THREE.Vector3(0, 0, 1).applyQuaternion(obj.getWorldQuaternion(new THREE.Quaternion()));
    const [p, t] = fitTo(c, n, w * 1.25, h * 1.25); go(p, t, 1.0, after);
  }
  // The laptop shows the write-up. Click it to sit at it: the page that holds this studio lays its real reader exactly
  // on the laptop's screen (its four corners, every frame), and scrolling brings you closer until it fills the window.
  // It is the same page all the way, so there is no change-over: scroll on and you are reading, scroll back up
  // at the top and it shrinks into the laptop again.
  let lap = null, lapA = 0; // lap: { c, n, d0, d1, k: where the scroll wants it, s: where it is (0 on the desk .. 1 the whole window), phase }
  const duck = k => { try { P.duck?.(k); } catch (e) { } };
  const page = () => { try { return parent.pulsyncLap; } catch (e) { return null; } };
  const smooth = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  const lapPts = () => { const { hw, hh } = kit.laptop.page; return [[-hw, hh], [hw, hh], [hw, -hh], [-hw, -hh]].map(([x, y]) => new THREE.Vector3(x, y, 0)); };
  function lapGeom() {
    const o = kit.laptop.screen; o.updateMatrixWorld(true); o.updateWorldMatrix(true, false);
    const c = o.getWorldPosition(new THREE.Vector3()), n = new THREE.Vector3(0, 0, 1).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion())).normalize();
    const t = Math.tan(roomFov() * Math.PI / 360), d1 = kit.laptop.page.h / 2 / t; // at d1 the page is exactly the window
    return { c, n, d1, d0: Math.max(d1 * 1.6, 155 / (t * camera.aspect) * 1.08) };
  }
  function openReader() {
    if (!inFrame) { location.href = '../#intro'; return; }
    if (lap) { lap.k = 1; return; }
    if (mode !== 'room' || !page()) return;
    P.closeInfo(); tip.style.opacity = 0;
    lap = Object.assign(lapGeom(), { k: reduce ? 1 : 0, s: reduce ? 1 : 0, phase: 'in' }); setMode('flying'); sfx('click');
    page().open();
    go(lap.c.clone().addScaledVector(lap.n, lap.d0), lap.c.clone(), 1.0, () => { if (lap) { lap.phase = 'on'; setMode('laptop'); } });
  }
  // while you read, the page hides the room completely, so nothing behind it is drawn
  const reading = () => mode === 'laptop' && !!lap && lap.s === 1 && lap.k === 1 && lap.shown;
  function lapTick(dt) {
    if (camera.aspect !== lapA) { lapA = camera.aspect; kit.laptop.fit(stage.clientWidth, stage.clientHeight); if (lap) Object.assign(lap, lapGeom()); }
    if (mode !== 'laptop' || !lap || walk) return;
    lap.s += (lap.k - lap.s) * Math.min(1, dt * (reduce ? 60 : 10)); if (Math.abs(lap.k - lap.s) < 0.0008) lap.s = lap.k;
    const d = 1 / (1 / lap.d0 + (1 / lap.d1 - 1 / lap.d0) * lap.s); // even growth: the page gets bigger by the same amount for the same scroll
    camera.position.copy(lap.c).addScaledVector(lap.n, d); controls.target.copy(lap.c); camera.lookAt(lap.c);
    duck(1 - 0.7 * lap.s);
  }
  function lapPlace() {
    if (!lap) return; const p = page(); if (!p) return;
    if (mode === 'leaving') return; // the page fades with everything else as the corridor takes over
    const a = lap.phase === 'in' ? smooth(0.45, 0.95, walk ? walk.k : 1) : lap.phase === 'out' ? 1 - smooth(0.2, 0.7, walk ? walk.k : 1) : 1;
    const full = lap.phase === 'on' && lap.s === 1;
    const q = full ? null : screenQuad(kit.laptop.screen, lapPts());
    if (full || q) p.place(q, a); lap.shown = full;
  }
  // out of the laptop: one move back to where you stood, the page shrinking onto the screen as you go
  function sitBack() {
    if (!lap || lap.phase === 'out' || mode === 'leaving' || mode === 'held') return;
    duck(1); lap.phase = 'out'; setMode('flying');
    const prev = hist.pop() || roomHome();
    walkTo(prev[0], prev[1], 1.2, () => { lap = null; page()?.close(); setMode('room'); });
  }
  window.__pvLap = {
    k: () => (lap ? lap.k : 0),
    nudge: dk => { if (!lap || lap.phase === 'out') return 0; if (reduce) return Math.max(0, dk); const v = lap.k + dk; lap.k = Math.min(1, Math.max(0, v)); return Math.max(0, v - 1); }, // returns what is left over for the page itself
    back: sitBack,
    exit: () => { hist.length = 0; leave(); },
  };

  /* ---------- the lamp ---------- */
  const bulbOn = new THREE.Color(0xffe7c2).convertSRGBToLinear(), bulbOff = new THREE.Color(0x2a2622).convertSRGBToLinear();
  function toggleLamp() {
    kit.lamp.on = !kit.lamp.on; lampLight.visible = lampFill.visible = kit.lamp.on; sfx('click');
    kit.lamp.bulbMat.color.copy(kit.lamp.on ? bulbOn : bulbOff);
    toast(kit.lamp.on ? 'Lamp on' : 'Lamp off', 900);
  }

  /* ---------- instruments ---------- */
  const ledOff = new THREE.Color(0x220808).convertSRGBToLinear();
  function setLed(ins, on, col) { ins.led.material.color.set(col).convertSRGBToLinear(); if (!on) ins.led.material.color.copy(ledOff); }
  kit.instruments.filter(i => i.kind === 'amp').forEach(i => setLed(i, true, 0xff3030));
  // the rest of the room: candles, drawers, blinds, the chair
  let blindTo = null, spin = 0;
  function roomThing(t) {
    audio();
    if (t.kind === 'candle') { t.c.lit = !t.c.lit; t.c.flame.visible = t.c.lit; if (t.c.lit) sfx('click'); else AU?.hit('paper', .5); }
    else if (t.kind === 'drawer') { t.d.open = !t.d.open; AU?.hit('wood', .4); }
    else if (t.kind === 'blinds') toggleBlinds();
    else if (t.kind === 'chair') { spin += (Math.random() < .5 ? -1 : 1) * (5 + Math.random() * 3); AU?.hit('plastic', .3); }
    else if (t.kind === 'bin') toast('Throw a paper ball in', 1400);
  }
  function toggleBlinds() { blindTo = kit.blinds.k > .5 ? .08 : kit.blinds.k > .2 ? .02 : .95; if (Math.abs(blindTo - kit.blinds.k) < .02) blindTo = .95; AU?.hit('plastic', .4); }
  function thingsTick(dt) {
    if (blindTo != null) { const k = kit.blinds.k, n = reduce ? blindTo : k + Math.sign(blindTo - k) * Math.min(Math.abs(blindTo - k), dt * .9); kit.setBlinds(n); if (n === blindTo) blindTo = null; }
    for (const d of kit.drawers) { const to = d.open ? 1 : 0; if (d.k !== to) { d.k = reduce ? to : d.k + (to - d.k) * Math.min(1, dt * 7); if (Math.abs(d.k - to) < .002) d.k = to; d.obj.position.z = d.k * 300; } }
    if (Math.abs(spin) > .01) { kit.chair.rotation.y += (reduce ? 0 : spin) * dt; spin *= Math.exp(-dt * 1.1); }
  }
  function playIns(ins, n) {
    const a = audio(); ins.kick = 1;
    if (!a) { toast('Sound is not available in this browser', 1600); return; }
    if (ins.kind === 'guitar') { const c = a.strum(); toast(c, 500); }
    else if (ins.kind === 'violin' || ins.kind === 'cello') a.bowed(ins.kind);
    else if (ins.kind === 'uke') toast(a.uke(), 500);
    else if (ins.kind === 'cajon') a.cajon(hitAt ? (hitAt.y - kit.FLOOR) / 480 : 0);
    else if (ins.kind === 'glock') a.glock(n ?? Math.floor(Math.random() * 8));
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

  /* ---------- drawing: markers on the whiteboard; pencils and pens on any paper ---------- */
  const ray = new THREE.Raycaster(), pm = new THREE.Vector2();
  function setRay(e) { const r = cv.getBoundingClientRect(); pm.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(pm, camera); }
  let pen = { color: '#1b3a8a', size: 7 }; // the whiteboard marker
  const uvOn = (e, sheet) => { setRay(e); const h = ray.intersectObject(sheet, false)[0]; return h ? { uv: h.uv, point: h.point } : null; };
  // Everything on the desk that is made of paper takes ink: sheets, photos, cards. The one on top is the one you draw on.
  const papers = kit.surfs.map(s => ({ mesh: s.mesh, tex: s.tex, canvas: s.tex.userData.canvas, ctx: s.tex.userData.ctx, mm: s.mm })), paperMeshes = papers.map(p => p.mesh);
  const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  function paperHit(e) { setRay(e); for (const h of ray.intersectObjects(paperMeshes, false)) if (shown(h.object)) return { surf: papers[paperMeshes.indexOf(h.object)], uv: h.uv.clone(), point: h.point.clone() }; return null; }

  // A line is a chain of curves through the pointer's path (every reading the mouse gives, not one a frame),
  // eased a little to take out hand shake. Pencil is laid down as fine grains along it, ink as one clean stroke.
  let line = null; // { surf, tool, u: canvas px per mm, sx, sy: eased point, cx, cy: last point, mx, my: last midpoint, left: distance to the next grain }
  function lineStart(surf, uv, tool) {
    const x = uv.x * surf.canvas.width, y = (1 - uv.y) * surf.canvas.height;
    line = { surf, tool, u: surf.mm ? surf.canvas.width / surf.mm : 1, sx: x, sy: y, cx: x, cy: y, mx: x, my: y, left: 0 };
    curve(line, x, y, x + 0.01, y);
  }
  function lineTo(uv, ease = 0.5) {
    const l = line, x = uv.x * l.surf.canvas.width, y = (1 - uv.y) * l.surf.canvas.height;
    l.sx += (x - l.sx) * ease; l.sy += (y - l.sy) * ease;
    if (Math.hypot(l.sx - l.cx, l.sy - l.cy) < 0.6) return;
    const ox = l.cx, oy = l.cy; l.cx = l.sx; l.cy = l.sy; curve(l, ox, oy, (ox + l.sx) / 2, (oy + l.sy) / 2);
  }
  function lineEnd() { if (line) { curve(line, line.cx, line.cy, line.cx, line.cy); line = null; } }
  function curve(l, qx, qy, x, y) { // from the last midpoint, bending through q, to (x, y)
    const g = l.surf.ctx, t = l.tool, u = l.u; g.save(); g.lineCap = g.lineJoin = 'round';
    if (t.kind === 'marker' || t.kind === 'pen') {
      g.strokeStyle = t.ink; g.lineWidth = t.size || 0.8 * u; g.beginPath(); g.moveTo(l.mx, l.my); g.quadraticCurveTo(qx, qy, x, y); g.stroke();
    } else {
      const colour = t.kind === 'colour', w = (colour ? 1.9 : 1.05) * u, gap = 0.22 * w, len = Math.hypot(qx - l.mx, qy - l.my) + Math.hypot(x - qx, y - qy);
      g.fillStyle = t.ink;
      for (let d = l.left; ; d += gap) {
        if (d > len) { l.left = d - len; break; }
        const k = len ? d / len : 0, a = (1 - k) * (1 - k), b = 2 * k * (1 - k), c = k * k, px = a * l.mx + b * qx + c * x, py = a * l.my + b * qy + c * y;
        for (let i = 0; i < (colour ? 5 : 4); i++) { // the paper's tooth takes some grains and misses others
          const r = Math.sqrt(Math.random()) * w / 2, th = Math.random() * 6.283, s = (0.16 + Math.random() * 0.2) * u;
          g.globalAlpha = (colour ? 0.3 : 0.32) + Math.random() * 0.3; g.fillRect(px + Math.cos(th) * r - s / 2, py + Math.sin(th) * r - s / 2, s, s);
        }
      }
    }
    g.restore(); l.mx = x; l.my = y; l.surf.tex.needsUpdate = true;
  }

  /* ---------- hands: pick things up, put them down, throw them (room-physics.js does the moving) ---------- */
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), UP = V3(0, 1, 0);
  const PH = window.PulsyncPhysics(THREE, { onHit: (a, b, v) => { if (mode === 'held') return; const k = Math.min(1, v / 3200); AU?.hit(a.mat, k); if (a.data?.shake) AU?.shake(a.data.shake, Math.min(1, k * 1.6)); if (b && b.mat !== a.mat) AU?.hit(b.mat, k * .6); } });
  {
    const D = kit.desk, SH = window.PulsyncPhysics.shape;
    PH.plane([0, 1, 0], kit.FLOOR); PH.plane([0, -1, 0], -kit.CEIL); PH.plane([1, 0, 0], -kit.WX); PH.plane([-1, 0, 0], -kit.WX); PH.plane([0, 0, 1], WZ); PH.plane([0, 0, -1], -kit.FZ);
    PH.solid(V3((D.x0 + D.x1) / 2, TOP - 23.5, (D.z0 + D.z1) / 2), V3((D.x1 - D.x0) / 2, 25, (D.z1 - D.z0) / 2)); // its top sits a hair above the wood, on the paper
    PH.solid(V3(0, TOP + 113, kit.PROD_Z), V3(201 * PS, 113, 105 * PS)); PH.solid(V3(0, 247 * PS, kit.PROD_Z - 67 * PS), V3(148 * PS, 106 * PS, 28 * PS)); // the machine, its tubes
    kit.solids.forEach(o => PH.solidFrom(o));
    kit.boxes.forEach(b => PH.solid(V3(...b.c), V3(...b.h), new THREE.Quaternion().setFromAxisAngle(UP, b.ry || 0)));
    kit.props.forEach(pr => {
      const [k, ...a] = pr.shape, b = pr.body = PH.add(Object.assign({ obj: pr.obj, mass: pr.mass, mat: pr.mat, e: pr.e, mu: pr.mu, roll: pr.roll, air: pr.air, data: pr }, SH[k](...a)));
      pr.home = { p: pr.obj.position.clone(), q: pr.obj.quaternion.clone(), slot: pr.pen ? pr.pen.slot : null };
      if (pr.home.slot != null) b.off = true; // standing in the pot
    });
  }
  let letGoAt = -1e9, ptr = null, inkOn = false;
  P.things = { PH, kit, tidy: () => tidy(), hand: () => hand?.pr.name || null, mode: () => mode, screenOf: o => { const v = o.getWorldPosition(new THREE.Vector3()).project(camera), r = cv.getBoundingClientRect(); return [(v.x + 1) / 2 * r.width + r.left, (1 - v.y) / 2 * r.height + r.top]; } }; // for checks
  const PEN_HOLD = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -0.6, 0.85)), hv = V3(), hq = new THREE.Quaternion(), hq2 = new THREE.Quaternion(), hp2 = V3(), hn = V3();
  // where the pointer touches the room: the first wall, floor or piece of furniture along its ray
  function touchPoint() {
    const o = ray.ray.origin, d = ray.ray.direction; let best = 9000; hn.set(0, 1, 0);
    for (const p of PH.planes) { const k = d.dot(p.n); if (k < -1e-4) { const t = (p.d - o.dot(p.n)) / k; if (t > 0 && t < best) { best = t; hn.copy(p.n); } } }
    for (const s of PH.solids) {
      hv.copy(o).sub(s.c).applyQuaternion(s.qi); hp2.copy(d).applyQuaternion(s.qi); let t0 = -1e9, t1 = 1e9, ax = 0, sg = 1;
      for (let i = 0; i < 3; i++) {
        const v = hp2.getComponent(i), p = hv.getComponent(i), h = s.h.getComponent(i); if (Math.abs(v) < 1e-6) { if (Math.abs(p) > h) t0 = 2e9; continue; }
        const a = (-h - p) / v, b = (h - p) / v, lo = Math.min(a, b), up = Math.max(a, b); if (lo > t0) { t0 = lo; ax = i; sg = v > 0 ? -1 : 1; } t1 = Math.min(t1, up);
      }
      if (t0 < t1 && t0 > 60 && t0 < best) { best = t0; hn.set(0, 0, 0).setComponent(ax, sg).applyQuaternion(s.q); }
    }
    return hv.copy(d).multiplyScalar(best).add(o);
  }
  function take(pr, drag) {
    const b = pr.body; if (hand) drop(); gliding.forEach(g => { if (g.pr === pr) gliding.delete(g); });
    if (pr.pen) pr.pen.slot = null;
    PH.fromObj(b); b.off = false; PH.wake(b); PH.wakeNear(b.p, 40);
    b.drive = { at: b.p.clone(), q: b.q.clone(), k: pr.pen ? 26 : 16, max: 7000 };
    hand = { pr, b, drag, q0: pr.pen ? PEN_HOLD.clone() : pr.up ? new THREE.Quaternion().setFromAxisAngle(UP, new THREE.Euler().setFromQuaternion(b.q, 'YXZ').y) : b.q.clone(), lift: pr.pen ? 45 : Math.min(150, b.R * .8 + 35) };
    audio(); sfx(pr.mat === 'paper' ? 'paperUp' : 'tick'); document.body.classList.toggle('holding', true); syncCtl();
  }
  // let go: it keeps whatever speed your hand had
  function drop() {
    const h = hand; if (!h) return; hand = null; inkOn = false; lineEnd(); letGoAt = performance.now();
    const b = h.b; b.drive = null; b.off = false; PH.wake(b); document.body.classList.remove('holding');
    const v = b.v.length();
    if (v > 250) b.w.add(hv.copy(UP).cross(b.v).multiplyScalar(0.004)).add(hv.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(v * 0.004));
    if (h.pr.pen) { const p = kit.pot.obj.position; if (Math.hypot(b.p.x - p.x, b.p.z - p.z) < 85 && b.p.y > TOP + 70 && b.p.y < TOP + 480 && v < 1800) intoPot(h.pr); }
    syncCtl(); if (mode === 'pen') setMode('pen');
  }
  // something else needs the room (leaving, reading): put it down gently
  function letGo() { press = slide = null; if (hand) { hand.b.v.multiplyScalar(.2); drop(); } letGoAt = -1e9; }
  // short guided moves: into the pot, and tidying up
  const gliding = new Set();
  function glide(pr, p, q, dur, arc, end) {
    const b = pr.body; b.off = true; b.drive = null; b.v.set(0, 0, 0); b.w.set(0, 0, 0);
    gliding.forEach(g => { if (g.pr === pr) gliding.delete(g); });
    gliding.add({ pr, p0: pr.obj.position.clone(), q0: pr.obj.quaternion.clone(), p: p.clone(), q: q.clone(), k: 0, dur: reduce ? 0.01 : dur, arc, end });
  }
  function intoPot(pr) {
    const used = new Set(kit.pens.map(p => p.slot)); let i = 0; while (used.has(i) && i < kit.pot.slots) i++; if (i >= kit.pot.slots) return; // full: it just bounces off
    const s = kit.pot.at(i, pr.pen.tipLen); pr.pen.slot = i; pr.obj.position.copy(pr.body.p).sub(hv.copy(pr.body.com).applyQuaternion(pr.body.q));
    glide(pr, s.p, s.q, 0.26, 30, () => AU?.hit('pot', .5));
  }
  function potClick() { const inPot = kit.pens.filter(p => p.slot != null); if (inPot.length) pickPen(inPot[Math.floor(Math.random() * inPot.length)]); }
  function tidy() {
    if (hand) drop(); letGoAt = -1e9;
    let n = 0;
    for (const pr of kit.props) {
      const h = pr.home, b = pr.body; if (pr.obj.position.distanceTo(h.p) < 3 && Math.abs(pr.obj.quaternion.dot(h.q)) > .9999 && (!pr.pen || pr.pen.slot === h.slot)) continue;
      if (pr.pen) pr.pen.slot = h.slot; n++;
      glide(pr, h.p, h.q, 0.7 + Math.random() * .4, 220, () => { if (h.slot == null) { b.off = false; b.asleep = true; } });
    }
    for (const s of kit.sheets) if (s.home && (s.grp.position.distanceTo(s.home.p) > 12 || Math.abs(s.grp.rotation.y - s.home.r) > .02)) { s.back = 0; s.from = { p: s.grp.position.clone(), r: s.grp.rotation.y }; n++; }
    if (n) { sfx('paperDown'); toast('Tidied up', 1000); }
  }
  kit.sheets.forEach(s => { s.home = { p: s.grp.position.clone(), r: s.grp.rotation.y }; });
  function pickPen(pn) {
    if (hand?.pr.pen === pn) return;
    take(pn.prop, false); letGoAt = -1e9;
    if (mode !== 'pen') { const [p, t] = DESK_VIEW(); fly(p, t, 1.0, 'pen'); } else setMode('pen');
    toast(pn.name + ' · drag on any paper to draw', 1800);
  }
  // a click on a thing without dragging it: play it if it plays, otherwise give it a flick
  function useProp(pr) {
    audio(); const b = pr.body;
    if (pr.id === 'harmonica') return AU?.harp(); if (pr.id === 'kalimba') return AU?.kalimba();
    if (pr.id === 'phones') { worn = !worn; duck(worn ? 1.5 : 1); sfx('click'); return toast(worn ? 'Headphones on: louder' : 'Headphones off', 1300); }
    if (pr.shake) AU?.shake(pr.shake, .8);
    if (pr.id === 'die') return rollDice();
    if (b.off) return; PH.wake(b); PH.wakeNear(b.p, 30);
    b.v.set((Math.random() - .5) * 260, 900, (Math.random() - .3) * 200); b.w.set((Math.random() - .5) * 5, (Math.random() - .5) * 4, (Math.random() - .5) * 5); AU?.hit(pr.mat, .5);
  }
  let worn = false, rolled = null;
  function rollDice() { const ds = kit.props.filter(p => p.id === 'die'); rolled = ds; ds.forEach(p => { const b = p.body; PH.wake(b); b.v.set((Math.random() - .5) * 500, 1100 + Math.random() * 500, -150 - Math.random() * 350); b.w.set((Math.random() - .5) * 50, (Math.random() - .5) * 50, (Math.random() - .5) * 50); }); }
  const DIE = [[1, 0, 0, 1], [-1, 0, 0, 6], [0, 1, 0, 2], [0, -1, 0, 5], [0, 0, 1, 3], [0, 0, -1, 4]];
  const face = p => DIE.reduce((m, [x, y, z, n]) => { const u = hv.set(x, y, z).applyQuaternion(p.obj.quaternion).y; return u > m[0] ? [u, n] : m; }, [-2, 0])[1];
  const lastV = V3();
  function watchThings(now) { // a shaken shaker rattles, dice are read when they stop, and paper in the bin counts
    if (hand?.pr.shake) { const j = hp2.copy(hand.b.v).sub(lastV).length(); if (j > 420 && now - (hand.at || 0) > .075) { hand.at = now; AU?.shake(hand.pr.shake, Math.min(1, j / 2600)); } lastV.copy(hand.b.v); }
    if (rolled && rolled.every(p => p.body.asleep)) { const n = rolled.map(face); rolled = null; toast('You rolled ' + n.join(' and '), 1800); }
    for (const p of kit.props) if (p.id === 'ball') { const o = p.obj.position, B = kit.bin, q = Math.hypot(o.x - B.x, o.z - B.z) < B.r - 20 && o.y < kit.FLOOR + B.h - 30; if (q && p.binned === false && p.body.asleep) { toast('In the bin!', 1200); p.binned = true; } if (!q) p.binned = false; else if (p.binned == null) p.binned = true; }
  }
  const DESK_VIEW = () => camera.aspect < 1 ? [V3(0, 1900, 1500), V3(0, TOP, 230)] : [V3(-60, 1330, 1230), V3(-60, TOP, 170)];
  const sheetPlane = new THREE.Plane(V3(0, 1, 0), -TOP), planeOf = s => { sheetPlane.constant = -(s?.base ?? TOP); return sheetPlane; };
  const penTool = () => { const p = hand.pr.pen; return { kind: p.kind, ink: p.ink }; };
  // the pen's point goes exactly where the pointer is while it is on the paper
  function penOnPaper(point) {
    const b = hand.b; b.off = true; hq.copy(b.obj.quaternion).slerp(hq2.copy(PEN_HOLD), .35); const o = b.obj; hv.copy(o.position);
    o.quaternion.copy(hq); o.position.copy(point).sub(hp2.copy(hand.pr.pen.tip).applyQuaternion(hq)); o.position.y += 0.6; hv.sub(o.position); PH.fromObj(b);
  }
  cv.addEventListener('pointerdown', e => {
    ptr = e; if (e.button === 2 && hand) { drop(); return; }
    if (e.button !== 0 || walk) return;
    if (mode === 'board') { const h = uvOn(e, kit.board.sheet); if (h) { inkOn = true; lineStart(kit.board, h.uv, { kind: 'marker', ink: pen.color, size: pen.size }); try { cv.setPointerCapture(e.pointerId); } catch (x) { } } return; }
    if (mode === 'pen' && hand && !hand.drag) {
      const h = paperHit(e), t = pick(e);
      if (h && (!t || ['doc', 'sheet', 'scrap'].includes(t.kind))) { inkOn = true; hand.seen = h.surf; penOnPaper(h.point); lineStart(h.surf, h.uv, penTool()); AU?.scratch(.2); try { cv.setPointerCapture(e.pointerId); } catch (x) { } }
      else if (t?.kind !== 'pen') { if (touch) { handAim(); hand.b.p.copy(hand.b.drive.at); } drop(); }
      return;
    }
    if (mode !== 'room' && mode !== 'pen') return;
    const t = pick(e); if (!t || !(t.prop || t.kind === 'doc' || t.kind === 'sheet' || t.kind === 'scrap')) return;
    press = { t, x: e.clientX, y: e.clientY }; controls.enabled = false; try { cv.setPointerCapture(e.pointerId); } catch (x) { }
  }, true);
  cv.addEventListener('pointermove', e => {
    ptr = e;
    if (press && !hand && !slide && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 5) {
      tip.style.opacity = 0; hover = null;
      if (press.t.prop) take(press.t.prop, true); else slideStart(press);
    }
    if (slide) return slideMove(e);
    if (!inkOn) return;
    const evs = e.getCoalescedEvents?.() || []; let n = 0;
    for (const c of evs.length ? evs : [e]) {
      if (mode === 'board') { const h = uvOn(c, kit.board.sheet); if (h) line ? lineTo(h.uv) : lineStart(kit.board, h.uv, { kind: 'marker', ink: pen.color, size: pen.size }); else lineEnd(); continue; }
      if (!hand) break;
      const h = paperHit(c);
      if (!h) { lineEnd(); continue; }
      if (line && line.surf === h.surf) lineTo(h.uv); else { lineEnd(); lineStart(h.surf, h.uv, penTool()); }
      if (++n) penOnPaper(h.point);
    }
    if (hand) { const v = Math.hypot(e.movementX || 0, e.movementY || 0); AU?.scratch(line ? Math.min(1, v / 40) : 0); }
  });
  const release = () => {
    if (hand?.drag) drop(); if (slide) { sfx('paperDown'); slide = null; letGoAt = performance.now(); }
    if (inkOn) { inkOn = false; lineEnd(); AU?.scratch(0); if (hand) { hand.b.off = false; PH.wake(hand.b); hand.b.v.set(0, 0, 0); hand.b.w.set(0, 0, 0); } }
    if (press) { press = null; syncCtl(); }
  };
  addEventListener('pointerup', release, true); addEventListener('pointercancel', release, true); addEventListener('blur', release);
  addEventListener('keydown', e => { if (e.key.toLowerCase() === 't' && !e.ctrlKey && !e.metaKey && !e.altKey && (mode === 'room' || mode === 'pen') && !e.target.closest?.('input,textarea,select')) tidy(); });
  // paper slides over the desk by the spot you hold, and swings round behind your finger
  function slideStart(pr) {
    const s = pr.t.doc || pr.t.sheet; setRay({ clientX: pr.x, clientY: pr.y }); const p = ray.ray.intersectPlane(planeOf(s), V3(0, 0, 0)); if (!s || !p) return;
    p.sub(s.grp.position).setY(0).applyAxisAngle(UP, -s.grp.rotation.y); slide = { s, l: p }; s.back = null; kit.restack(s); sfx('paperUp'); syncCtl();
  }
  function slideMove(e) {
    setRay(e); const t = ray.ray.intersectPlane(planeOf(slide.s), hp2); if (!t) return; const { s, l } = slide, g = s.grp, onFloor = s.base < TOP - 100;
    hv.copy(l).applyAxisAngle(UP, g.rotation.y); const dx = t.x - g.position.x - hv.x, dz = t.z - g.position.z - hv.z;
    g.rotation.y += Math.max(-.25, Math.min(.25, (hv.z * dx - hv.x * dz) / (hv.x * hv.x + hv.z * hv.z + 9000) * .7));
    hv.copy(l).applyAxisAngle(UP, g.rotation.y); const D = onFloor ? { x0: -1900, x1: 1500, z0: 620, z1: 2950 } : kit.desk;
    g.position.x = Math.max(D.x0 + 60, Math.min(D.x1 - 60, t.x - hv.x)); g.position.z = Math.max(D.z0 + 60, Math.min(D.z1 - 60, t.z - hv.z)); kit.restack(s);
  }
  // where your hand wants the thing it holds
  function handAim() {
    setRay(ptr); const b = hand.b, d = b.drive, pen = hand.pr.pen, over = pen && mode === 'pen' && !hand.drag ? paperHit(ptr) : null, lift = over ? 16 : hand.lift;
    if (over) { hp2.copy(over.point); hn.copy(UP); } else hp2.copy(touchPoint());
    d.at.copy(hp2).addScaledVector(hn, lift); if (hn.y < .5) d.at.y = Math.max(d.at.y, kit.FLOOR + 60);
    // things lean into the way they are carried
    hv.copy(UP).cross(b.v).multiplyScalar(0.00022); const a = Math.min(.7, hv.length()); if (a > .01) d.q.setFromAxisAngle(hv.normalize(), a).multiply(hand.q0); else d.q.copy(hand.q0);
    if (pen && !hand.drag) d.at.sub(hp2.copy(pen.tip).applyQuaternion(d.q)).add(hp2.copy(b.com).applyQuaternion(d.q)); // the point leads, the hand follows
  }
  function handTick(dt, now) {
    if (hand && !inkOn && ptr) handAim();
    for (const g of gliding) {
      g.k = Math.min(1, g.k + dt / g.dur); const k = g.k * g.k * (3 - 2 * g.k), o = g.pr.obj;
      o.position.lerpVectors(g.p0, g.p, k); o.position.y += Math.sin(Math.PI * k) * g.arc; o.quaternion.copy(g.q0).slerp(g.q, k);
      if (g.k >= 1) { gliding.delete(g); PH.fromObj(g.pr.body); g.end?.(); }
    }
    for (const s of kit.sheets) if (s.back != null) { s.back = Math.min(1, s.back + dt / (reduce ? .01 : .7)); const k = s.back * s.back * (3 - 2 * s.back); s.grp.position.x = s.from.p.x + (s.home.p.x - s.from.p.x) * k; s.grp.position.z = s.from.p.z + (s.home.p.z - s.from.p.z) * k; s.grp.rotation.y = s.from.r + (s.home.r - s.from.r) * k; if (s.back >= 1) s.back = null; kit.restack(); }
    PH.step(dt, now); watchThings(now); thingsTick(dt);
  }
  function chooseMarker(mk) {
    kit.board.markers.forEach(m => m.obj.position.copy(m.base)); kit.board.eraser.position.y = -640;
    if (mk) { pen = { color: mk.color, size: 7 }; mk.obj.position.y = mk.base.y + 30; }
    else { pen = { color: kit.board.bg, size: 48 }; kit.board.eraser.position.y = -610; }
    sfx('tick');
  }

  /* ---------- picking (the visualiser hands us every click first) ---------- */
  let hover = null, hoverXY = [0, 0], hoverEv = null, hitAt = null;
  function pick(e) {
    setRay(e);
    for (const h of ray.intersectObjects(scene.children, true)) {
      const o = h.object, m = o.material;
      if (o === screen) return targets.get(screen);
      if (!o.visible || !m || m.visible === false || o.isLine || o.isPoints || m.isShadowMaterial || o === kit.neon) continue;
      let hidden = false; for (let a = o.parent; a; a = a.parent) if (!a.visible) { hidden = true; break; }
      if (hidden || (m.transparent && m.opacity < 0.3)) continue;
      const act = targets.get(o); if (act) { if (hand && act === hand.pr.act) continue; hitAt = h.point; return act; }
      if (partOf(o)) return { kind: 'product', name: productNear() ? 'Click a part for details' : 'PULSYNC · click to look closer' };
      return null;
    }
    return null;
  }
  const INSTR = { guitar: 1, amp: 1, pedal: 1, mic: 1 }, PLAYS = { violin: 1, cello: 1, uke: 1, cajon: 1, glock: 1 };
  window.__pvPick = e => {
    if (performance.now() - letGoAt < 500) return true; // that click was the hand letting go
    if (e.button === 2) { back(); return true; }
    if (e.button !== 0 || walk) return true;
    if (mode === 'screen' || mode === 'flying' || mode === 'leaving' || mode === 'held' || mode === 'keys' || mode === 'laptop') return true;
    const t = pick(e);
    if (mode === 'pen') { if (t?.kind === 'pen') pickPen(t.pen); else if (!hand && t?.kind === 'prop') useProp(t.prop); else if (!hand && t?.kind === 'pot') potClick(); else if (!hand && t?.kind === 'doc') openDoc(t.doc); return true; }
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
    else if (t.kind === 'scrap') pickPen(kit.pens[0]);
    else if (t.kind === 'pen') pickPen(t.pen);
    else if (t.kind === 'prop') useProp(t.prop);
    else if (t.kind === 'pot') potClick();
    else if (t.kind === 'sheet') pickPen(kit.pens[0]);
    else if (PLAYS[t.kind]) playIns(t.ins, t.n);
    else if (t.kind === 'switch') { setLights(!lightsOn); sfx('click'); toast(lightsOn ? 'Lights on' : 'Lights off', 900); }
    else if (t.kind === 'laptop') openReader();
    else roomThing(t);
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
    docOpen = d; hover = null; sfx('paperUp');
    post({ pulsyncDoc: d.id, quad });
    if (quad) requestAnimationFrame(() => d.lift.forEach(o => { o.visible = false; }));
  }
  function docClosed() { if (!docOpen) return; sfx('paperDown'); docOpen.lift.forEach(o => { o.visible = true; }); docOpen = null; }

  /* ---------- the control screen: the real panel, behind a hole in the canvas ---------- */
  const dock = $('#dock');
  // the panel is laid out at the size its content needs (kept at the screen's 2:1), then mapped onto the screen
  let DW = 960, DH = 480, fitAt = -9, fitKey = '';
  const narrow = matchMedia('(max-width: 760px)');
  function fitDock(force) {
    if (mode === 'screen' && narrow.matches) { dock.style.removeProperty('width'); dock.style.removeProperty('height'); fitKey = ''; return; }
    const key = S.cv + S.mode + (document.body.className.includes('studio') ? 's' : '');
    if (!force && key === fitKey) return; fitKey = key;
    let W = 960;
    for (; W < 2240; W += 160) { dock.style.setProperty('width', W + 'px', 'important'); dock.style.setProperty('height', 'auto', 'important'); if (dock.scrollHeight <= W / 2 + 4) break; }
    DW = W; DH = W / 2; dock.style.setProperty('width', DW + 'px', 'important'); dock.style.setProperty('height', DH + 'px', 'important');
  }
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
    if (show && !(mode === 'screen' && narrow.matches)) dock.style.transform = rectToQuad(DW, DH, q);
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
    walkTo(p, t, 0.9, () => { setMode('screen'); controls.enabled = false; document.body.classList.add('onscreen'); fitDock(true); setTimeout(() => $('#play')?.focus({ preventScroll: true }), 50); });
  }
  function toRoom() {
    if (mode !== 'screen') return;
    document.body.classList.remove('onscreen'); setMode('flying'); fitDock(true);
    const [p, t] = screenBack || roomHome();
    walkTo(p, t, 0.9, () => { setMode('room'); controls.maxDistance = 3400; });
  }
  dock.addEventListener('contextmenu', e => { if (mode === 'screen' && !e.target.closest('input,textarea')) { e.preventDefault(); toRoom(); } });
  backBtn.onclick = toRoom; backT.onclick = back;
  sr.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    ({ screen: toScreen, product: zoomProduct, drums: toDrums, keys: toKeys, guitar: toGuitar, board: toBoard, lamp: toggleLamp, lights: () => { setLights(!lightsOn); sfx('click'); }, read: openReader, blinds: () => { audio(); toggleBlinds(); }, tidy, back })[b.dataset.go]?.(); const ins = kit.instruments.find(i => PLAYS[i.kind] && i.kind === b.dataset.go); if (ins) playIns(ins);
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
    if (m === 'readerClosed' && mode !== 'held' && mode !== 'leaving') { if (e.data.to === 'corridor') { document.body.classList.remove('onscreen'); hist.length = 0; leave(); } }
    if (m === 'leave') { if (mode === 'screen') { document.body.classList.remove('onscreen'); setMode('room'); } hist.length = 0; leave(); }
    if (m === 'enter') enter(e.data.bar);
    if (m === 'reset') hold();
  });
  window.__pvReset = msg => toast(msg);

  /* ---------- out through the door: walk back to where you came in, then the corridor takes over ---------- */
  function leave() {
    if (!inFrame) { toast('Open the PULSYNC page to walk back out through the door', 2200); return; }
    if (mode === 'leaving' || mode === 'held') return;
    if (lap && !params.has('hold')) { lap = null; page()?.close(); }
    let snap = null; if (!params.has('hold')) try { snap = P.snap(0.85); } catch (e) { }
    standStill();
    post({ pulsyncRoom: 'exit', snap });
    if (!params.has('hold')) setTimeout(() => { if (mode === 'leaving') { P.wake(); setMode('room'); } }, 3000); // if the page stays, carry on
  }
  function standStill() {
    letGo();
    P.closeInfo(); walk = null; hover = null; tip.style.opacity = 0; setMode('leaving'); controls.enabled = false;
  }
  // The corridor calls this as it takes over: the picture stops here, the sound fades, and it gets the spot
  // you are standing on, so its own copy of the room starts from the same view and walks you straight out.
  window.__pvOut = () => {
    const r = v => v.toArray().map(x => +x.toFixed(1));
    if (mode === 'held') return null;
    const o = { p: r(camera.position), t: r(controls.target), fov: camera.fov, lights: lightsOn, lamp: kit.lamp.on, bar: P.bar() };
    letGo(); o.things = { blinds: kit.blinds.k, drawers: kit.drawers.map(d => d.open ? 1 : 0), candles: kit.candles.map(c => c.lit ? 1 : 0), chair: kit.chair.rotation.y, props: kit.props.map(q => [...q.obj.position.toArray(), ...q.obj.quaternion.toArray()].map(x => +x.toFixed(4))), sheets: kit.sheets.map(q => [kit.sheetIds.indexOf(q), q.grp.position.x, q.y0, q.grp.position.z, q.grp.rotation.y].map(x => +x.toFixed(4))) };
    standStill(); P.sleep(0.1); return o;
  };
  // preloaded by the corridor: wait at the end of its walk, asleep, until you come in
  function toHome() { const [p, t] = roomHome(); camera.position.copy(p); controls.target.copy(t); setFov(roomFov()); camera.lookAt(t); }
  function hold() {
    if (lap) { lap = null; duck(1); page()?.close(); }
    walk = null; hist.length = 0; document.body.classList.remove('onscreen');
    letGo();
    controls.maxDistance = 3400; toHome();
    P.closeInfo(); setMode('held'); controls.enabled = false; P.sleep(); drawOnce = 2;
  }
  function enter(bar) {
    if (mode !== 'held') return;
    P.wake(bar); toHome(); setMode('room');
  }
  // While held nothing is drawn: the canvas keeps its last picture and the corridor has the graphics card to itself.
    window.__pvSkip = () => { if (reading()) return true; if (mode !== 'held') return false; if (drawOnce > 0) { drawOnce--; return false; } return true; };
  // Draw the room once in each lighting it can have, so no shader is left to build when you walk in or flip a switch.
  function warm() {
    const lamp = kit.lamp.on, tail = [[true, true], [true, false], [false, false], [false, true]];
    const step = () => {
      const s = tail.shift();
      if (!s) { setLights(false); lampLight.visible = lampFill.visible = lamp; return Promise.resolve(); }
      setLights(s[0]); lampLight.visible = lampFill.visible = s[1];
      try { renderer.render(scene, camera); } catch (e) { }
      return new Promise(r => setTimeout(r, 60)).then(step);
    };
    return step();
  }

  /* ---------- per frame ---------- */
  let dawAt = 0, ledAt = 0, top = 2; // top: the voice you hear most right now, it colours the room
  const beatC = new THREE.Color(), lo = new THREE.Vector3(-3000, -700, -600), hi = new THREE.Vector3(3000, 2600, 3100), d0 = new THREE.Vector3();
  window.__pvTick = (dt, now) => {
    if (scene.background !== BG) scene.background = BG; // readTheme() replaces it on theme changes
    const g = P.grid(); if (g) g.visible = false;
    applyShell();
    const st = P.state();
    if (now - dawAt > 1 / 15) { dawAt = now; kit.drawDaw({ pattern: S.pattern.map(r => r.map(Number)), step: st.step, playing: st.playing, flash: st.flash, t: now, bpm: S.bpm }); }
    const maxF = Math.max(...st.flash); st.flash.forEach((f, i) => { if (f > 0.35 && f >= st.flash[top] - 0.02) top = i; });
    topLeds.forEach((L, i) => L.set(reduce ? 0.45 : 0.22 + 1.2 * st.flash[i] ** 1.3));
    leds.forEach((set, i) => set(0.22 + (reduce ? 0.2 : 1.25) * st.flash[i] ** 1.5));
    st.flash.forEach((f, i) => { wash[i].intensity = reduce ? 0.12 : 0.06 + f * 1.5; });
    if (now - ledAt > 1 / 30) { ledAt = now; kit.drawLeds(reduce ? [0.3, 0.2, 0.2, 0.2] : st.flash, now); let bi = 0; st.flash.forEach((f, i) => { if (f > st.flash[bi]) bi = i; }); sideWash.forEach(l => { l.color.set(VOICES[bi].col).convertSRGBToLinear(); l.intensity = reduce ? 0.1 : 0.05 + maxF * 0.9; }); }
    glow.intensity = 0.55 + (st.playing ? 0.12 : 0) + maxF * 0.15; beatC.set(VOICES[top].col).convertSRGBToLinear(); beatL.color.lerp(beatC, Math.min(1, dt * 14)); beatL.intensity = reduce ? 0.35 : 0.2 + 0.95 * maxF;
    kit.neonMat.opacity = reduce ? 0.9 : 0.72 + 0.28 * maxF + (st.playing ? 0 : 0.1 * Math.sin(now * 2.2));
    neonLight.intensity = 0.35 + 0.5 * maxF;
    kit.pane.value = reduce ? 0 : now % 3600; const lit = [kit.candles[0].lit || kit.candles[1].lit, kit.candles[2].lit, kit.candles[3].lit];
    candleL.forEach((l, i) => { const f = !lit[i] ? 0 : reduce ? 1 : 0.85 + 0.1 * Math.sin(now * 9 + l.userData.ph) + 0.06 * Math.sin(now * 23 + i); l.intensity = 0.75 * f; });
    if (!reduce) kit.candles.forEach((c, i) => { const s = 0.9 + 0.12 * Math.sin(now * 11 + i * 2) + 0.05 * Math.sin(now * 29 + i); c.flame.scale.set(c.base.x * (2 - s), c.base.y * s, c.base.z * (2 - s)); });
    if (!reduce) kit.speakers.forEach(s => { const k = Math.max(maxF * 0.6, st.flash[2]); s.cab.scale.setScalar(1 + k * 0.03); s.woofer.position.z = 141 + k * 18; s.woofer.scale.set(1 + k * .06, 1 + k * .06, 1); s.led.set(0.18 + k * 1.3, VOICES[top].col); });
    kit.instruments.forEach(ins => { // instruments jolt when their voice fires, or when you play them
      const f = Math.max(ins.voice != null ? st.flash[ins.voice] : 0, ins.kick || 0); ins.kick = Math.max(0, (ins.kick || 0) - dt * 5);
      if (!ins.base) ins.base = ins.obj.scale.clone();
      if (!reduce) ins.obj.scale.copy(ins.base).multiplyScalar(1 + f * (ins.kind === 'keys' ? 0.004 : 0.035));
    });
    keyHi.forEach(h => { h.k = Math.max(0, h.k - dt * 3); h.m.material.opacity = h.k * 0.7; });
    lapTick(dt);
    if (walk) {
      walk.k = Math.min(1, walk.k + dt / walk.dur);
      const k = walk.k < 0.5 ? 2 * walk.k * walk.k : 1 - Math.pow(-2 * walk.k + 2, 2) / 2;
      camera.position.lerpVectors(walk.fp, walk.tp, k); controls.target.lerpVectors(walk.ft, walk.tt, k);
      if (walk.bob) camera.position.y += Math.abs(Math.sin(walk.k * Math.PI * 4)) * 14 * Math.sin(walk.k * Math.PI);
      setFov(walk.f0 + (walk.f1 - walk.f0) * k);
      camera.lookAt(controls.target);
      if (walk.k >= 1) { const w = walk; walk = null; controls.enabled = ctlOn(); w.after?.(); }
    }
    if (mode === 'room' && !walk) { d0.copy(controls.target).clamp(lo, hi).sub(controls.target); if (d0.lengthSq() > 0) { controls.target.add(d0); camera.position.add(d0); } }
    document.body.classList.toggle('nearprod', mode === 'room' && !walk && productNear());
    const tipMode = mode === 'room' || mode === 'drums' || mode === 'board' || mode === 'guitar' || mode === 'pen';
    if (hoverEv && tipMode && !walk) {
      const t = pick(hoverEv); hoverEv = null;
      const show = mode === 'room' ? t : mode === 'drums' ? (t?.ins && t.ins.voice != null ? t : null) : mode === 'guitar' ? (t && INSTR[t.kind] ? t : null) : mode === 'pen' ? (t && (t.kind === 'pen' || !hand && ['prop', 'pot', 'doc', 'sheet'].includes(t.kind)) ? t : null) : (t?.kind === 'marker' || t?.kind === 'eraser' ? t : null);
      if (show?.name !== hover?.name) { hover = show; cv.style.cursor = show ? 'pointer' : ''; }
    }
    if (mode === 'keys') cv.style.cursor = 'pointer';
    if (hover && tipMode && !walk) {
      if (tip.textContent !== hover.name) tip.textContent = hover.name;
      const hw = tip.offsetWidth / 2 + 8; tip.style.left = Math.min(stage.clientWidth - hw, Math.max(hw, hoverXY[0])) + 'px'; tip.style.top = Math.max(tip.offsetHeight * 1.4 + 8, hoverXY[1]) + 'px'; tip.style.opacity = 1;
    } else tip.style.opacity = 0;
    for (const d of kit.sheets) {
      if (docOpen === d) continue;
      const lift = d.id && mode === 'room' && !slide && hover?.doc === d;
      d.grp.position.y += ((slide?.s === d ? d.y0 + 5 : lift ? d.y0 + 18 : d.y0) - d.grp.position.y) * Math.min(1, dt * 10);
      if (d.id) d.sheet.material.emissiveIntensity = lift ? 0.25 : 0.05;
    }
    handTick(dt, now);
    if (mode === 'screen') { const [p, t] = screenView(); camera.position.copy(p); controls.target.copy(t); camera.lookAt(t); }
    if (now - fitAt > 1) { fitAt = now; fitDock(); }
    camera.updateMatrixWorld(); placeDock(); lapPlace();
  };

  /* ---------- entrance ---------- */
  // ?hold=1: preloaded by the corridor, wait at the door for 'enter'.
  // ?arrive=1: you walked in through the corridor door, whose camera stopped exactly on the home view.
  // Otherwise: start in the studio's own doorway and walk to the desk.
  if (params.has('arrive') || params.has('hold')) toHome();
  else { setFov(roomFov()); camera.position.set(0, 900, kit.FZ + 500); controls.target.set(0, 500, 0); }
  camera.lookAt(controls.target); controls.enabled = false;
  setMode('flying');
  const begin = () => {
    window.dispatchEvent(new Event('pv-room-ready'));
    const ready = () => requestAnimationFrame(() => requestAnimationFrame(() => post({ pulsyncRoom: 'ready' })));
    if (params.has('hold')) { hold(); warm().then(() => { drawOnce = 2; ready(); }); return; }
    try { renderer.compile(scene, camera); } catch (e) { }
    ready();
    const [hp, ht] = roomHome();
    const settle = () => setMode('room');
    if (params.has('arrive')) settle();
    else walkTo(hp, ht, 2.6, settle, true, roomFov());
  };
  Promise.race([modelReady, new Promise(r => setTimeout(r, 6000))]).then(begin);
})();
