/* PULSYNC studio: the room the corridor door opens into. Loaded only with ?room=1.
   The set comes from room-kit.js (shared with the corridor, so it is the room you saw through the door)
   and the product is the Blender model of the latest design (model/, from render 17 Dec), fitted onto
   the visualiser's moving rigs so every function still works.
   The big screen on the wall IS the control panel: the real #dock is laid behind a hole in the canvas,
   in perspective, so it is live from every angle; clicking the screen walks up to it and makes it usable.
   Mouse: left click goes to things, left drag pans, middle drag turns, wheel zooms, right click goes
   back (and, from the start view, back out through the door). R clears the pattern.
   ?hold=1: load and wait at the door (the corridor preloads the studio this way); 'enter' walks in. */
(async () => {
  const P = window.__pv; if (!P || !window.buildPulsyncRoom) { window.__pvBegun = true; window.__pvSkip = null; return; } // (the model on its own)
  const { THREE, scene, camera, controls, renderer, cv, stage, VOICES, S, reduce } = P;
  const $ = s => document.querySelector(s);
  const inFrame = window.parent !== window;
  const params = new URLSearchParams(location.search);
  // Getting ready takes the better part of a second. Behind the corridor (?hold=1) somebody is walking about out there meanwhile,
  // so it is cut into pieces that fit between the frames; on its own page it is done in one go.
  const gently = params.has('hold'), may = () => { try { return top.__calm?.() ?? true; } catch (e) { return true; } }; // (the corridor's window knows whether they stand still)
  const inSteps = steps => { const g = window.pulsyncGently(steps, may); return gently ? g.done : g.now(); };
  const breathe = () => gently ? inSteps((function* () { })()) : null;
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
body.roomview.reach #stage,body.roomview.reach #cv{pointer-events:none}body.roomview.reach #dock{pointer-events:auto}
body.roomview .brand,body.roomview .hint{display:none}
body.roomview .tools,body.roomview #labels{opacity:0;visibility:hidden;transition:opacity .35s,visibility 0s .35s}
body.roomview.nearprod .tools,body.roomview.nearprod #labels{opacity:1;visibility:visible;transition:opacity .35s}
body.roomview:not(.nearprod) #info{display:none}
#roomHint{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);font:550 17px/1.6 Inter,sans-serif;color:#eef0f4;pointer-events:none;width:max-content;max-width:min(calc(100% - 24px),700px);box-sizing:border-box;padding:10px 20px;border-radius:12px;background:rgba(9,10,13,.76);text-align:center;text-wrap:balance}
#roomHint .k{white-space:nowrap}
#roomHint kbd{font:650 15px Inter,sans-serif;padding:1px 6px;border:1px solid #5a5e69;border-radius:4px;color:#f3f4f7}
#roomBack{display:none;position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:6;height:34px;padding:0 14px;border-radius:8px;border:1px solid #3a3d46;background:#0e0f13;color:#eceef2}
#roomTip{position:absolute;left:0;top:0;pointer-events:none;font:650 21px/1.25 Inter,sans-serif;padding:11px 18px;border-radius:11px;background:#f4f5f8;color:#0b0c10;box-shadow:0 6px 26px rgba(0,0,0,.5);width:max-content;max-width:min(520px,calc(100% - 20px));box-sizing:border-box;text-align:center;text-wrap:balance;opacity:0;transition:opacity .15s;transform:translate(-50%,calc(-100% - 22px))}
#roomToast{position:absolute;left:50%;top:64px;transform:translate(-50%,-6px);pointer-events:none;font:650 20px/1.3 Inter,sans-serif;padding:12px 20px;border-radius:12px;background:rgba(14,15,19,.94);border:1px solid #3a3d46;color:#eceef2;opacity:0;transition:opacity .25s,transform .25s;max-width:calc(100% - 24px);text-align:center}
#roomToast.on{opacity:1;transform:translate(-50%,0)}
#roomSr{position:fixed;left:8px;top:60px;z-index:7}
#roomSr button{position:absolute;left:0;top:0;opacity:0;pointer-events:none;height:32px;padding:0 12px;border-radius:8px;border:1px solid #3a3d46;background:#0e0f13;color:#eceef2;white-space:nowrap}
#roomSr button:focus-visible{opacity:1;pointer-events:auto}
body.roomview.onscreen #roomBack{display:block}
body.roomview.onscreen #roomHint,body.roomview.onscreen .tools,body.roomview.onscreen #info,body.roomview.onscreen #roomTip,body.roomview.onscreen #labels{display:none}
@media(min-width:761px){body.roomview.inframe .tools{top:62px}}
body.roomview.drawing #cv{cursor:crosshair!important}
#boothBar{display:none;position:fixed;right:12px;top:60px;z-index:5;flex-direction:column;gap:8px}
body.inbooth.roomview:not(.onscreen) #boothBar{display:flex}
body.roomview:not(.inframe) #boothBar{top:12px}
#boothBar button{height:38px;padding:0 14px;border-radius:9px;border:1px solid #3a3d46;background:rgba(14,15,19,.88);color:#eceef2;font:600 14px Inter,sans-serif;cursor:pointer}
#boothBar button:hover{border-color:#8b8f98}
@media(max-width:760px){body.roomview #boothBar{left:10px;right:10px;top:104px;flex-direction:row;flex-wrap:wrap;justify-content:flex-end;gap:6px}body.roomview:not(.inframe) #boothBar{top:54px}#boothBar button{height:34px;padding:0 10px;font-size:13px}}
@media(max-height:480px){#boothBar button{height:32px;padding:0 10px;font-size:13px}}
#roomBackT{display:none;position:fixed;left:10px;top:60px;z-index:6;height:36px;padding:0 14px;border-radius:9px;border:1px solid #3a3d46;background:rgba(14,15,19,.85);color:#eceef2;font:600 14px Inter,sans-serif}
@media(hover:none){body.roomview:not(.onscreen) #roomBackT{display:block}}
body.roomview:not(.inframe) #roomBackT{top:10px}
@media(max-width:760px){#roomHint{font-size:14px;padding:7px 14px}#roomHint kbd{font-size:13px}#roomTip,#roomToast{font-size:17px;padding:9px 14px}body.roomview.nearprod #roomHint{bottom:150px}#roomHint .long{display:none}
 body.roomview.onscreen #dock{transform:none!important;left:6px!important;top:52px!important;width:calc(100% - 12px)!important;height:calc(100% - 104px)!important;padding:10px!important;border-radius:6px}}`;
  document.head.appendChild(css);
  const hint = document.createElement('div'); hint.id = 'roomHint'; stage.appendChild(hint);
  const touch = matchMedia('(hover: none)').matches;
  const HINT_BOOTH = (touch ? 'Tap' : 'Click') + ' the microphone to record your own part C, and work the screen from there · shut the door and the music stays outside, until you put the headphones on · ' + (touch ? 'Back' : 'right-click') + ' to go out again';
  const HINT_ROOM = touch ? 'Tap things to go to them · drag things to move or throw them · two fingers to turn and zoom'
    : 'Click things to go to them · drag things to move them (scroll to lift) · drag the room to pan · middle-drag to turn · right-click to go back<span class="long"> · <kbd>T</kbd> tidy up · <kbd>L</kbd> lights</span>';
  const LETTERS = '<span class="k"><kbd>A</kbd>–<kbd>K</kbd></span> and <span class="k"><kbd>W</kbd> <kbd>E</kbd> <kbd>T</kbd> <kbd>Y</kbd> <kbd>U</kbd></span>'; // the piano on a keyboard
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
  sr.innerHTML = ['screen:Use the control screen', 'product:Look at the machine', 'drums:Sit at the drums', 'keys:Play the keyboards', 'guitar:Pick up the guitar', 'board:Go to the whiteboard', 'lamp:Switch the desk lamp', 'lights:Switch the room lights', 'violin:Take down the violin and play it', 'cello:Play the cello by the window', 'uke:Take down the ukulele and play it', 'glock:Play the glockenspiel', 'cajon:Play the cajón', 'sax:Play the saxophone', 'recorder:Take down the recorder and play it', 'triangle:Strike the triangle', 'handpan:Play the handpan', 'booth:Go into the recording room', 'record:Record your own sound onto the track', 'leaf:Open or close the door of the recording room', 'ears:Put the headphones in the recording room on, or take them off', 'window:Go to the window and hear the rain', 'art:Go to the drawing in acrylic, and pull it apart', 'blinds:Raise or lower the blinds', 'tidy:Tidy the desk', 'read:Read the full write-up', 'back:Go back']
    .map(s => { const [k, t] = s.split(':'); return `<button type="button" data-go="${k}">${t}</button>`; }).join('');
  document.body.appendChild(sr);

  /* ---------- the set ---------- */
  const BG = new THREE.Color(0x050507);
  scene.background = BG; scene.fog = new THREE.Fog(0x050507, 8500, 20000);
  const FARTHEST = 3700; // a little more than from the home view to the desk
  controls.maxDistance = FARTHEST; controls.minDistance = 120; controls.maxPolarAngle = Math.PI * 0.6;
  // the machine, a bit larger than life so it holds its own on the desk
  const PS = 1.6, prod = new THREE.Group(); prod.name = 'pulsync-product';
  scene.children.slice().forEach(o => { if (!o.isLight && !o.isCamera && o !== P.grid()) prod.add(o); });
  prod.scale.setScalar(PS); scene.add(prod);
  let stands; const standing = new Promise(r => { stands = r; }); // (fonts that come late: everything is written once more, as soon as the room stands)
  await window.pulsyncFonts(gently ? 1500 : 500, () => standing.then(() => window.pulsyncGently(kit.redrawSteps(), may)));
  const kit = await inSteps(window.pulsyncRoomSteps(THREE, { pattern: () => S.pattern.map(r => r.map(Number)), colors: VOICES.map(v => v.col), media: '../media/', blueprints: 'model/blueprints/', frontWall: true })); stands();
  scene.add(kit.group); prod.position.z = kit.PROD_Z; P.setScale?.(PS, kit.PROD_Z);
  const { SCREEN: SC, booth: BO } = kit;
  // Two screens show the control panel, the big one and the one in the recording room. In the room you are in, it is a window onto the
  // real panel behind the canvas; the other one shows a picture of it.
  const PICTURE = BO.screen.material, HOLE = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, blending: THREE.NoBlending, fog: false, toneMapped: false });
  const SCRS = [{ mesh: kit.screen, x: 0, ...SC }, { mesh: BO.screen, ...BO.SCREEN }]; let scr = SCRS[0]; scr.mesh.material = HOLE;

  /* ---------- mouse: left pans, middle turns, right is ours (back) ---------- */
  controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.ROTATE, RIGHT: -1 };
  controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
  controls.screenSpacePanning = true; controls.autoRotate = false;
  cv.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); });
  cv.addEventListener('contextmenu', e => e.preventDefault());

  /* ---------- lights: a dark room. The desk lamp, candles, the screen and the LED strip; the switch by the door does the rest ----------
     Walls, floor and what hangs on them are lit from the room's own light picture (room-shell.js): the downlights, the instruments'
     little lamps and the LED strip cost nothing there. The real lights here are for what stands free. Their number never changes:
     one that is off is only dark, because taking it away would make every material compile again. */
  let hemi = null; scene.traverse(o => { if (o.isHemisphereLight) hemi = o; else if (o.isDirectionalLight) { o.visible = false; o.castShadow = false; } else if (o.material?.isShadowMaterial) o.visible = false; }); // (the sheet that catches the machine's shadow in the plain visualiser reaches far past the table: here it would hang in mid-air)
  hemi.color.set(0xffe6c8); hemi.groundColor.set(0x5a4230);
  const TOP = kit.TOP, WZ = kit.WZ, sh = kit.shell;
  const point = (col, I, x, y, z, dist, decay = 1.7) => { const l = new THREE.PointLight(col, I, dist, decay); l.position.set(x, y, z); l.userData.I = I; scene.add(l); return l; };
  const moon = point(0x5a6bc0, .5, -kit.WX + 400, 1500, 1750, 3200, 1.6), neonLight = point(0xffffff, .25, 0, 2500, WZ + 300, 2000), glow = point(0x6d7cff, .55, 0, SC.y - 200, WZ + 500, 2400);
  const spot = (col, I, from, to, angle = 0.5, shadow = false, dist = 5200) => {
    const s = new THREE.SpotLight(col, I, dist, angle, 0.7, 1.4); s.position.copy(from); s.target.position.copy(to); s.userData.I = I;
    if (shadow) { s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.0006; s.shadow.camera.near = 200; s.shadow.camera.far = 5000; }
    scene.add(s, s.target); return s;
  };
  // the light the corridor walk leaves you in: the beat's colour washing over the room, and a soft warm pool on the desk
  const beatL = point(0x8a5cf6, .3, -300, 1630, 1800, 7000, 1.3);
  const pool = spot(0xfff1d6, 0.42, new THREE.Vector3(380, 2900, 900), new THREE.Vector3(0, 0, 0), 0.44);
  // the room lights, off until you flip the switch: one over the desk that throws shadows, and warm light from the ceiling on both sides
  const roomLights = [spot(0xffd2a0, 1.3, new THREE.Vector3(-380, kit.CEIL - 360, 1250), new THREE.Vector3(-100, TOP, -150), .46, true), point(0xffcf98, .72, 1900, 2350, 1500, 5600, 1.2), point(0xffcf98, .62, -1900, 2350, 1500, 5600, 1.2)];
  let lightsOn = false, roomK = 0; const DIM = kit.DIM; // how bright the little lamps and the beat are with the ceiling off (the corridor uses the same)
  const lampLight = spot(0xffc27a, 1.6, new THREE.Vector3(), new THREE.Vector3(), .85, true, 2600); lampLight.penumbra = .55; lampLight.decay = 1.35; lampLight.shadow.bias = -.0008; lampLight.shadow.camera.near = 50; lampLight.shadow.camera.far = 2600;
  kit.group.updateMatrixWorld(true); kit.lamp.head.getWorldPosition(lampLight.position); lampLight.target.position.copy(kit.lamp.aim);
  const lampFill = point(0xffb870, .35, lampLight.position.x + 150, lampLight.position.y - 150, lampLight.position.z + 150, 1600, 2);
  const setLamp = () => { for (const l of [lampLight, lampFill]) l.intensity = kit.lamp.on ? l.userData.I : 0; lampLight.shadow.autoUpdate = kit.lamp.on; };
  // candle light flickers
  const candleL = [[-1130, -630], [1420, -640], [-760, 420]].map(([x, z], i) => { const l = point(0xff9a40, .75, x, TOP + 220, z, 1500, 2); l.userData.ph = i * 1.7; return l; });
  function roomTo(k) { // 0 dark .. 1 every lamp in the ceiling on
    roomK = k; roomLights.forEach(l => { l.intensity = l.userData.I * k; }); roomLights[0].shadow.autoUpdate = k > 0; hemi.intensity = .018 + .267 * k; pool.intensity = pool.userData.I * (.5 + .5 * k); for (const sw of kit.lightSwitches) sw.glow(1 - k); moon.intensity = .3 + .3 * k; renderer.shadowMap.needsUpdate = true;
  }
  roomTo(0);
  function setLights(on) {
    lightsOn = on; if (reduce) roomTo(on ? 1 : 0);
    kit.lightSwitches.forEach(sw => { sw.rocker.rotation.x = on ? -0.25 : 0.25; });
  }

  /* ---------- shaders ---------- */
  // They are built in the background, so the page never stops for them (on a first visit they take seconds). Three asks each new
  // shader for its inputs at once, and that question is what makes the page wait: the ones that f asks for in order(f) give an
  // empty answer until built() has seen them finished, and after again() a material asks once more when it is drawn. (r128 insides)
  const gl = renderer.getContext(), par = gl.getExtension('KHR_parallel_shader_compile'), blank = { seq: [], map: {} }; renderer.debug.checkShaderErrors = false;
  function order(f) {
    const list = renderer.info.programs, made = []; if (!par) { f(); return made; }
    list.push = p => { made.push([p, p.getUniforms]); p.getUniforms = () => blank; return Array.prototype.push.call(list, p); };
    try { f(); } catch (e) { } finally { delete list.push; } return made;
  }
  async function built(made) {
    const t0 = performance.now(); while (performance.now() - t0 < 20000 && !made.every(([p]) => gl.getProgramParameter(p.program, par.COMPLETION_STATUS_KHR))) await new Promise(r => setTimeout(r, 30));
    for (const [p, ask] of made) p.getUniforms = ask;
  }
  const again = m => { const p = renderer.properties.get(m); p.currentProgram = undefined; p.__version = -1; };

  /* ---------- realism: colour-managed output, filmic tone mapping, soft reflections ---------- */
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.3;
  try {
    const env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.BoxGeometry(10, 6, 10), new THREE.MeshBasicMaterial({ color: 0x0e0e10, side: THREE.BackSide })));
    for (const [x, y, z, w, h, d, c] of [[0, 2.9, 1, 3, 0.1, 1, 0xffd9a8], [-4.9, 1.2, 1.5, 0.1, 2, 3, 0x5d6fc0], [0, 1.5, -4.9, 4, 2, 0.1, 0x6070d0], [3, 0.6, -2, 0.5, 0.5, 0.5, 0xff9a40]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: c })); p.position.set(x, y, z); env.add(p); }
    let pm; await built(order(() => { pm = new THREE.PMREMGenerator(renderer); })); again(pm._blurMaterial);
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
  // Shadows are drawn again at most 60 times a second, 30 when nobody is moving anything
  let shadeAt = 0; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  const shade = now => { if (now - shadeAt > (hand || slide || walk || play ? .0155 : .032)) { shadeAt = now; renderer.shadowMap.needsUpdate = true; } };
  const fullRes = Math.min(devicePixelRatio, 2), tune = window.pulsyncTuner(k => { renderer.setPixelRatio(Math.max(.75, fullRes * k)); });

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
      Mo.L.forEach(l => hideProc(l.g));
      window.pulsyncFuse(THREE, parts.map(p => p.mesh), m => m.parent, m => m.material.uuid);
      linearise(Mo.gBase.parent);
      lastShell = null;
    }).catch(e => { console.warn('PULSYNC model', e); return P.loadCad?.(); });
  }
  let lastShell = null;
  function applyShell() {
    if (S.shell === lastShell) return; lastShell = S.shell;
    const see = S.shell && S.shell !== 'solid';
    for (const [k, op] of [['walls', .12], ['lid', .4], ['haptic', .35]]) { const m = blendMats[k]; if (!m) continue; m.transparent = see; m.opacity = see ? op : 1; m.depthWrite = !see; m.needsUpdate = true; }
  }

  /* ---------- sound for the instruments (through the visualiser's master, so Mute works) ---------- */
  // Recordings, cut into two small files. room.mp3: page turns, a pen writing, a shaker. kit.mp3: paper being crumpled, and the drums and
  // cymbals the sequencer does not play (those are worked out, not recorded). Credits are in the page's Team section. [start, length] in seconds.
  const CUTS = { turn: [[.05, .92], [1.06, .91], [2.06, 1], [3.15, 1.15], [4.39, 1.02], [5.5, .82]], down: [[6.41, .78], [7.28, .48], [7.85, .56], [8.5, .6]], shake: [[9.19, .38], [9.66, .33], [10.08, .31], [10.48, .23], [10.8, .23], [11.12, .24]], write: [[11.45, 1.38]] };
  const KIT = { crumple: [[.05, 1.05], [1.16, .85], [2.07, .78], [2.91, .92], [3.89, .8]], crash: [[4.75, 3.6]], crash2: [[8.41, 4]], ride: [[12.47, 3.4]], tomhi: [[15.93, 1.1]], tommid: [[17.09, 1.3]] };
  const tape = u => fetch(u).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null), recFile = tape('audio/room.mp3'), kitFile = tape('audio/kit.mp3');
  let AU = null;
  const RAIN = 3.2; // how loud the recording is played at the open window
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
    let rec = null, kitRec = null; recFile.then(b => b && ac.decodeAudioData(b)).then(b => { rec = b || null; }).catch(() => { }); kitFile.then(b => b && ac.decodeAudioData(b)).then(b => { kitRec = b || null; }).catch(() => { });
    const lastCut = {};
    function cut(kind, vel = 1, rate = 1, out = master, when = 0) { // plays one of that kind, never the same one twice running; false if the recording is not in yet
      const list = CUTS[kind] || KIT[kind], from = CUTS[kind] ? rec : kitRec; if (!from) return false; let i; do { i = Math.floor(Math.random() * list.length); } while (list.length > 1 && i === lastCut[kind]); lastCut[kind] = i;
      const n = ac.createBufferSource(), g = ac.createGain(); n.buffer = from; n.playbackRate.value = rate; g.gain.value = vel; n.connect(g); g.connect(out); n.start(ac.currentTime + when, ...list[i]); return true;
    }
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
    // a sheet pushed along the desk: a short, soft piece of the same recording
    function brush(vel, len) { const g = ac.createGain(), t = ac.currentTime; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(1, t + .02); g.gain.setTargetAtTime(0, t + len * .45, len * .16); g.connect(master); cut('down', vel, 1.05 + Math.random() * .2, g); setTimeout(() => g.disconnect(), 1500); }
    function sfx(kind) {
      const t = ac.currentTime + 0.01;
      if (kind === 'paper' || kind === 'paperUp') cut('turn', 1.7, .94 + Math.random() * .14) || paper('up'); // a sheet sweeping through the air
      else if (kind === 'slide') brush(.3, .2); // taken hold of on the desk: hardly anything
      else if (kind === 'slideEnd') brush(.38, .24);
      else if (kind === 'paperDown') cut('down', 1, .94 + Math.random() * .16) || paper('down');
      else if (kind === 'crumple') cut('crumple', .72, .94 + Math.random() * .14) || paper('up');
      else if (kind === 'click') { grain(t, 0.012, 3200, 2, 0.9); grain(t + 0.035, 0.02, 1500, 2, 0.5); }
      else if (kind === 'tick') grain(t, 0.02, 2400, 3, 0.5);
    }
    // the new instruments
    // the body of an instrument: the ring of its own wood and air, as a short echo that every note goes through
    function body(modes, size, hill) {
      const sr = ac.sampleRate, len = Math.floor(sr * .16), b = ac.createBuffer(1, len, sr), d = b.getChannelData(0), all = modes.map(([f, q, a]) => [f, q, a]);
      for (let f = 1500 * size; f < 7000; f *= 1.045 + Math.random() * .03) all.push([f, 26 + Math.random() * 16, (.16 + hill * Math.exp(-(((f / size - 2600) / 900) ** 2))) * (Math.random() < .5 ? -1 : 1)]);
      for (const [f, q, a] of all) { const w = 2 * Math.PI * f / sr, k = Math.exp(-Math.PI * f / q / sr); let e = a * Math.sqrt(f / 400); for (let n = 0; n < len; n++) { d[n] += e * Math.sin(w * n); e *= k; } }
      const c = ac.createConvolver(); c.buffer = b; return c;
    }
    const BODY = {
      violin: () => body([[275, 14, .9], [405, 18, .3], [462, 22, 1], [552, 24, 1.1], [700, 24, .4], [850, 26, .5], [1010, 28, .45], [1240, 30, .5]], 1, .9),
      cello: () => body([[98, 12, .9], [178, 18, 1], [203, 20, .9], [290, 22, .5], [385, 24, .55], [510, 26, .5], [640, 28, .4]], .42, .8),
      uke: () => body([[262, 11, 1], [415, 16, .9], [560, 18, .6], [735, 20, .5], [980, 22, .4]], 1.1, .35),
    }, bodies = {};
    const bodyOf = k => bodies[k] ||= (() => { const c = BODY[k](), g = ac.createGain(); g.gain.value = { violin: 18, cello: 14, uke: 9.5 }[k]; c.connect(g); g.connect(kOut); return c; })();
    let hiss = null; const noiseBuf = () => hiss ||= (() => { const b = ac.createBuffer(1, ac.sampleRate * 1.7, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
    // a bow on a string: the string sticks and slips (a saw), the hair hisses, vibrato comes in once the note has settled
    function bowOn(m, kind) {
      const t = ac.currentTime + .005, low = kind === 'cello', f = hz(m), A = low ? .2 : .15, g = ac.createGain(), lp = ac.createBiquadFilter(), oscs = [[0, .8], [4, .35]].map(([d, a]) => { const o = ac.createOscillator(), og = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.setValueAtTime(d - 28, t); o.detune.setTargetAtTime(d, t, .03); og.gain.value = a; o.connect(og); og.connect(lp); o.start(t); return o; });
      lp.type = 'lowpass'; lp.Q.value = .3; lp.frequency.setValueAtTime(1400, t); lp.frequency.setTargetAtTime(low ? 3600 : 6800, t + .02, .07); lp.connect(g);
      const n = ac.createBufferSource(), nb = ac.createBiquadFilter(), ng = ac.createGain(); n.buffer = noiseBuf(); n.loop = true; nb.type = 'bandpass'; nb.frequency.value = low ? 1500 : 3400; nb.Q.value = .5; ng.gain.setValueAtTime(.3, t); ng.gain.setTargetAtTime(.055, t + .03, .05); n.connect(nb); nb.connect(ng); ng.connect(g); n.start(t);
      const v = ac.createOscillator(), vg = ac.createGain(), v2 = ac.createOscillator(), v2g = ac.createGain(); v.frequency.value = low ? 5.1 : 5.9; vg.gain.setValueAtTime(0, t); vg.gain.setValueAtTime(0, t + .22); vg.gain.linearRampToValueAtTime(low ? 13 : 16, t + .7); v2.frequency.value = .83; v2g.gain.value = 3; v.connect(vg); v2.connect(v2g); for (const o of oscs) { vg.connect(o.detune); v2g.connect(o.detune); } v.start(t); v2.start(t);
      const am = ac.createGain(); am.gain.value = 0; v.connect(am); am.connect(g.gain); am.gain.setTargetAtTime(A * .09, t + .3, .2); // the wood answers the vibrato
      g.connect(bodyOf(kind)); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(A * 1.12, t + .075); g.gain.setTargetAtTime(A, t + .08, .12);
      let on = true;
      return { to(m2, glide = .035) { oscs.forEach(o => o.frequency.setTargetAtTime(hz(m2), ac.currentTime, glide)); }, off() { if (!on) return; on = false; const e = ac.currentTime; g.gain.cancelScheduledValues(e); g.gain.setTargetAtTime(0, e, .055); am.gain.cancelScheduledValues(e); am.gain.setTargetAtTime(0, e, .03); [...oscs, n, v, v2].forEach(o => o.stop(e + .5)); } };
    }
    // a nylon string plucked with a finger: tuned to the exact pitch, softening as it rings
    const nylons = new Map();
    function nylon(m) {
      if (nylons.has(m)) return nylons.get(m);
      const sr = ac.sampleRate, P0 = sr / hz(m), N = Math.floor(P0 - .5 - .3), fr = P0 - .5 - N, c = (1 - fr) / (1 + fr), len = Math.floor(sr * 2), b = ac.createBuffer(1, len, sr), d = b.getChannelData(0), ring = new Float32Array(N), T60 = 2.1 * Math.pow(2, -(m - 60) / 20), g = Math.pow(10, -3 * P0 / (sr * T60));
      let y = 0, z = 0; for (let i = 0; i < N; i++) { y += ((Math.random() * 2 - 1) - y) * .55; z += (y - z) * .6; ring[i] = z; }
      const pk = Math.max(1, Math.round(N * .19)), ex = ring.slice(); let mean = 0; for (let i = 0; i < N; i++) { ring[i] = ex[i] - ex[(i + N - pk) % N]; mean += ring[i] / N; } for (let i = 0; i < N; i++) ring[i] -= mean; // plucked a fifth of the way along
      let p = 0, last = 0, ax = 0, ay = 0, mx = 0;
      for (let i = 0; i < len; i++) { const x = ring[p], av = (x + last) * .5 * g; last = x; const o = c * av + ax - c * ay; ax = av; ay = o; ring[p] = o; d[i] = x; mx = Math.max(mx, Math.abs(x)); p = (p + 1) % N; }
      for (let i = 0; i < len; i++) d[i] *= .9 / mx * Math.min(1, i / 30) * Math.min(1, (len - i) / 2000);
      nylons.set(m, b); return b;
    }
    const ringing = [null, null, null, null]; // one note at a time on each string
    function pluckU(i, m, vel = .5, when = 0) { const t = ac.currentTime + .004 + when, n = ac.createBufferSource(), g = ac.createGain(), dry = ac.createGain(); ringing[i]?.gain.setTargetAtTime(0, t, .012); n.buffer = nylon(m); g.gain.value = vel; dry.gain.value = .25; n.connect(g); g.connect(bodyOf('uke')); g.connect(dry); dry.connect(kOut); n.start(t); ringing[i] = g; }
    let hi = 0; function harp() { const ch = [[60, 64, 67, 72], [62, 65, 71, 74], [64, 67, 72, 76], [62, 65, 69, 74]][hi++ % 4], t = ac.currentTime + .01, g = ac.createGain(), bp = ac.createBiquadFilter(), tr = ac.createOscillator(), tg = ac.createGain(); bp.type = 'peaking'; bp.frequency.value = 1700; bp.gain.value = 7; tr.frequency.value = 5.2; tg.gain.value = .018; tr.connect(tg); tg.connect(g.gain); tr.start(t); tr.stop(t + 1.3); ch.forEach(m => { for (const d of [-5, 5]) { const o = ac.createOscillator(), og = ac.createGain(); o.type = 'square'; o.frequency.value = hz(m); o.detune.value = d; og.gain.value = .27; o.connect(og); og.connect(bp); o.start(t); o.stop(t + 1.3); } }); bp.connect(g); g.connect(kOut); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.085, t + .06); g.gain.setValueAtTime(.085, t + .75); g.gain.linearRampToValueAtTime(.0001, t + 1.15); }
    const ring = (f, parts, vel) => { const t = ac.currentTime + .005; for (const [h, a, d] of parts) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * h; o.connect(g); g.connect(kOut); env(g, t, Math.max(.0002, a * vel), d, .002); o.start(t); o.stop(t + d + .1); } };
    let ki = 0; function kalimba() { const T = [60, 67, 72, 64, 76, 69, 67, 72]; [0, 1].forEach(i => setTimeout(() => { ring(hz(T[ki++ % T.length]), [[1, 1, 1.1], [2, .12, .5], [5.4, .16, .09]], .26); grain(ac.currentTime, .01, 1800, 2, .12); }, i * 170)); }
    const glock = n => { ring(hz([72, 74, 76, 77, 79, 81, 83, 84][n] + 12), [[1, 1, 1.5], [2.76, .35, .7], [5.4, .16, .3]], .28); };
    function cajon(top) { const t = ac.currentTime + .005; if (top > .72) { grain(t, .09, 2100, .7, 2); ring(260, [[1, .7, .1]], 1); } else { ring(82, [[1, 1.5, .34], [1.9, .5, .14]], 1); grain(t, .02, 700, 1, 1.2); } }
    let tamb = null;
    function shake(kind, k) {
      const v = .3 + .75 * Math.min(1, k), t = ac.currentTime + .003;
      if (kind === 'maraca') { if (!cut('shake', v * 1.25, .94 + Math.random() * .14)) grain(t, .055, 6200, .8, .75 * k); return; }
      if (!tamb) { tamb = ac.createBiquadFilter(); tamb.type = 'highpass'; tamb.frequency.value = 4200; tamb.connect(master); }
      cut('shake', v * .8, 1.35 + Math.random() * .15, tamb); // seven pairs of little cymbals, none of them quite in step
      for (let i = 0; i < 5; i++) { const at = t + i * .011 * Math.random(), f0 = 4300 + Math.random() * 1500; for (const [h, a, d] of [[1, .05, .16], [1.34, .045, .2], [1.79, .035, .13], [2.2, .02, .1]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f0 * h; o.connect(g); g.connect(kOut); env(g, at, a * v, d * (.7 + Math.random() * .6), .001); o.start(at); o.stop(at + .4); } }
    }
    // things landing: a short knock and a few ringing tones, by what they are made of
    const RING = { wood: [[1150, .035, .5], [430, .05, .8]], plastic: [[1900, .03, .5], [820, .04, .6]], metal: [[2150, .3, .35], [3420, .22, .25], [5300, .14, .15]], glass: [[2650, .28, .4], [4180, .2, .22], [6900, .1, .1]],
      mug: [[1480, .11, .6], [2790, .08, .3]], pot: [[880, .16, .5], [1770, .14, .35], [2960, .1, .2]], book: [[130, .09, 1], [240, .05, .5]], paper: [], rubber: [[310, .05, .6]] };
    function hit(mat, k) {
      if (k < 0.04) return; const t = ac.currentTime + 0.004, A = 0.3 * Math.pow(k, 1.2), jit = 0.94 + Math.random() * 0.12;
      grain(t, mat === 'paper' ? 0.06 : 0.012, mat === 'book' ? 500 : 2600, 1, A * (mat === 'paper' ? .7 : 1));
      for (const [f, d, a] of RING[mat] || RING.wood) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * jit; o.connect(g); g.connect(kOut); env(g, t, Math.max(0.0002, A * a), d, 0.001); o.start(t); o.stop(t + d + 0.05); }
    }
    // a pen moving on paper: the recording loops, and is only heard while the pen moves (faster is louder and a little brighter)
    let scr = null;
    function scratch(v) {
      if (!scr) { if (!v || !rec) return; const n = ac.createBufferSource(), [at, len] = CUTS.write[0]; n.buffer = rec; n.loop = true; n.loopStart = at + .05; n.loopEnd = at + .05 + len; scr = ac.createGain(); scr.gain.value = 0; scr.src = n; n.connect(scr); scr.connect(master); n.start(0, at + .05); }
      const t = ac.currentTime; scr.gain.cancelScheduledValues(t); scr.gain.setTargetAtTime(v ? .5 + v * 1.2 : 0, t, .025); if (v) { scr.src.playbackRate.setTargetAtTime(.88 + v * .3, t, .05); scr.gain.setTargetAtTime(0, t + .09, .04); }
    }
    // the rest of the drum kit, and the instruments you blow and strike (studio-voices.js)
    const LOUD = { crash: .62, crash2: .6, ride: .7, tomhi: 1.05, tommid: 1.1 }, drum = s => cut(s, LOUD[s] * (.92 + Math.random() * .16), .985 + Math.random() * .03);
    const { blow, pan, triangle: tri, ready, PAN } = window.PulsyncVoices({ ac, out: kOut, noiseBuf, hz });
    const keyClick = () => { grain(ac.currentTime + .002, .012, 1500 + Math.random() * 500, 2.5, .16); }, tap = () => { grain(ac.currentTime + .002, .02, 900, 1.2, .4); ring(210, [[1, .08, .09]], 1); };
    update();
    // the rain outside the window: a recording that runs round without a seam; level 0 lets it stop
    let wet = null; function rain(level, cut) {
      if (!wet) { if (!level) return; const lp = ac.createBiquadFilter(), g = ac.createGain(); lp.type = 'lowpass'; lp.frequency.value = cut; lp.Q.value = .3; g.gain.value = 0; lp.connect(g); g.connect(master); wet = { lp, g, src: null, buf: null }; fetch('audio/rain.mp3').then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(b => { wet.buf = b; }).catch(() => { }); }
      const t = ac.currentTime; if (level && !wet.src && wet.buf) { const s = wet.src = ac.createBufferSource(); s.buffer = wet.buf; s.loop = true; s.loopStart = .25; s.loopEnd = 28.25; s.connect(wet.lp); s.start(t, .25 + Math.random() * 26); }
      wet.g.gain.setTargetAtTime(level * RAIN, t, level ? .45 : .7); wet.lp.frequency.setTargetAtTime(cut, t, .3);
      if (level) wet.off = 0; else if (wet.src) { wet.off ||= t; if (t - wet.off > 6) { wet.src.stop(); wet.src = null; } }
    }
    return (AU = window.__au = { rain, ac, fx, amps, update, strum, piano, synth, thump, ref, sfx, hit, scratch, cut, bowOn, pluckU, harp, kalimba, glock, cajon, shake, drum, blow, pan, tri, ready, PAN, keyClick, tap });
  }

  const sfx = k => { try { audio()?.sfx(k); } catch (e) { } };

  /* ---------- targets ---------- */
  const PRODUCT_T = new THREE.Vector3(0, 165 * PS, kit.PROD_Z);
  const targets = new Map(); // mesh -> what a click does
  const tag = (root, act) => root.traverse(o => { if (o.isMesh) targets.set(o, act); });
  tag(kit.drum.group, { kind: 'drum', name: 'Drum kit · sit down and play' });
  const INS_NAME = { guitar: 'Guitar · strum it', keys: 'Keyboards · play them', amp: null, pedal: null, mic: 'Microphone · record your own sound', sax: 'Saxophone · play it', recorder: 'Recorder · play it', triangle: 'Triangle · strike it', handpan: 'Handpan · play it' };
  kit.instruments.forEach(ins => tag(ins.obj, ins.kind === 'drum' ? { kind: 'drum', name: ins.name + (ins.voice != null ? ' · plays ' + VOICES[ins.voice].name.toLowerCase() : ''), ins }
    : { kind: ins.kind, name: ins.tip || INS_NAME[ins.kind] || ins.name + ' · on / off', ins }));
  kit.instruments.forEach(ins => ins.keys?.forEach((m, n) => targets.set(m, { kind: ins.kind, name: ins.tip, ins, n })));
  kit.sheets.forEach(q => { if (!q.id) tag(q.grp, { kind: 'sheet', name: (q.name || 'Paper') + ' · draw on it, or slide it', sheet: q }); });
  kit.candles.forEach((c, i) => { c.lit = true; tag(c.obj, { kind: 'candle', name: 'Candle · blow it out or light it', c, i }); });
  kit.drawers.forEach(d => tag(d.obj, { kind: 'drawer', name: 'Drawer · open or close', d }));
  tag(kit.blinds.obj, { kind: 'blinds', name: 'Blinds · raise or lower' });
  const WINDOW = { kind: 'window', get name() { return mode === 'window' ? winTo ? 'Shut the window' : 'Open the window' : 'Window · it is raining, come and listen'; } }; tag(kit.sash.obj, WINDOW); targets.set(kit.sash.pane, WINDOW);
  tag(kit.art.group, { kind: 'art', get name() { return mode === 'art' ? artTo ? 'Push the sheets back' : 'Pull the sheets apart' : 'Drawing on acrylic · look closer, pull it apart'; } });
  tag(kit.chair, { kind: 'chair', name: 'Chair · give it a spin' });
  tag(kit.bin.obj, { kind: 'bin', name: 'Bin · throw the paper balls in' });
  SCRS.forEach(s => targets.set(s.mesh, { kind: 'screen', name: 'Control screen · step up to use it', s }));
  const DOOR = { kind: 'bdoor', get name() { return inside ? 'Back out to the studio' : 'Recording room · step inside'; } }; const LEAF = { kind: 'leaf', get name() { return !inside ? DOOR.name : doorTo === 0 ? 'Open the door' : 'Close the door · the music stays outside'; } }; tag(BO.door, LEAF); tag(BO.phones, { kind: 'ears', get name() { return ears ? 'Hang the headphones back up' : 'Headphones · put them on'; } }); tag(BO.note.group, { kind: 'note', name: 'How to record · read it' });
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
  const roomHome = () => { const h = kit.home(camera.aspect); return [new THREE.Vector3(...h.p), new THREE.Vector3(...h.t)]; };
  let walk = null, mode = 'room', drawOnce = 0, inside = false; // inside: you are in the recording room
  let hand = null, press = null, slide = null; // what you are holding, what the button went down on, a sheet being slid about
  // the corridor's walk ends exactly on the home view, and picks you up again wherever you stand when you leave
  const roomFov = () => kit.home(camera.aspect).fov;
  const setFov = f => { if (Math.abs(camera.fov - f) > 0.01) { camera.fov = f; camera.updateProjectionMatrix(); } };
  function walkTo(p, t, dur, after, bob = false, fov = null) {
    if (reduce) { camera.position.copy(p); controls.target.copy(t); camera.lookAt(t); if (fov) setFov(fov); after?.(); return; }
    walk = { fp: camera.position.clone(), ft: controls.target.clone(), tp: p.clone(), tt: t.clone(), k: 0, dur, after, bob, f0: camera.fov, f1: fov || camera.fov };
    controls.enabled = false;
  }
  function go(p, t, dur = 0.9, after, fov) { hist.push(here()); if (hist.length > 16) hist.shift(); walkTo(p, t, dur, after, false, fov); }
  const fitTo = (center, normal, w, h, pad = 1.12) => { const t = Math.tan(camera.fov * Math.PI / 360); const d = Math.max((h / 2) / t, (w / 2) / (t * camera.aspect)) * pad; return [center.clone().add(normal.clone().normalize().multiplyScalar(d)), center.clone()]; };
  function setMode(m) {
    if (play && play.to && mode === 'strings' && m !== 'strings') putBack(m === 'leaving' || m === 'held');
    if (solo.at() && m !== 'solo' && m !== 'flying') solo.close(m === 'leaving' || m === 'held');
    if (mode === 'art' && m !== 'art' && artTo) { artTo = 0; artT = 0; }
    if (m === 'window') duck(.5); else if (mode === 'window') duck(1); // the music steps back while you listen to the rain
    mode = m;
    document.body.classList.toggle('drawing', m === 'board' || m === 'pen'); document.body.classList.toggle('atmic', m === 'mic'); if (m !== 'mic' && m !== 'flying' && !(m === 'screen' && inside) && tk?.busy()) tk.cancel(''); if (m !== 'mic') reach(false);
    syncCtl();
    const bk = touch ? 'Back' : 'right-click';
    const ck = touch ? 'Tap' : 'Click';
    setHint(m === 'drums' ? ck + ' a drum or a cymbal' + (touch ? '' : ' · <span class="k"><kbd>←</kbd> <kbd>↑</kbd> <kbd>↓</kbd> <kbd>→</kbd></span> the four coloured ones, <span class="k"><kbd>1</kbd>–<kbd>5</kbd></span> the rest') + ' · in Create, while playing, the coloured four are recorded · ' + bk + ' to stand up'
      : m === 'solo' ? solo.hint(bk)
      : m === 'keys' ? ck + ' or drag across the keys' + (touch ? '' : ' · or type ' + LETTERS) + ' · top: piano, bottom: synth · ' + bk + ' to step back'
        : m === 'guitar' ? ck + ' the guitar to strum (C, G, Am, F) · ' + ck.toLowerCase() + ' pedals and amps to switch them · ' + bk + ' to put it down'
          : m === 'strings' ? (play?.S.bow ? 'Hold a string to bow it' : ck + ' a string to pluck it, drag across them to strum') + ' · where you press along the neck sets the note' + (touch ? '' : play?.S.bow ? ' · slide along it, or type <span class="k"><kbd>A</kbd>–<kbd>K</kbd></span>' : ' · <span class="k"><kbd>1</kbd>–<kbd>4</kbd></span> hold a chord') + ' · ' + bk + ' to put it back'
          : m === 'board' ? 'Drag to draw · ' + ck.toLowerCase() + ' a marker to change colour, the eraser to rub out · ' + bk + ' to step back'
            : m === 'pen' ? (hand ? 'Drag on paper to draw · ' + ck.toLowerCase() + ' off the paper' + (touch ? '' : ' or right-click') + ' to let go · let go while moving to throw it' : ck + ' a pen to draw · drag anything to move or throw it' + (touch ? '' : ' · <kbd>T</kbd> to tidy up') + ' · ' + bk + ' to step back')
              : m === 'laptop' ? (touch ? 'Swipe up to read on' : 'Scroll to read on') + ' · ' + bk + ' to sit back'
              : m === 'art' ? (touch ? 'Drag to look round it · tap' : 'Move the mouse to look round it · click') + ' to ' + (artTo ? 'push the sheets back' : 'pull the sheets apart') + ' · ' + bk + ' to step back'
              : m === 'window' ? ck + ' the window to ' + (winTo ? 'shut it' : 'open it') + ' · left open, you hear the rain in the whole room · ' + bk + ' to step back'
              : inside ? HINT_BOOTH : HINT_ROOM);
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
    if (inside) return pass(false);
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
  function toDrums() { fly(kit.drum.seat, kit.drum.look, 1.3, 'drums', null, camera.aspect < 0.7 ? 82 : camera.aspect < 1.1 ? 70 : 62); toast('At the kit: the coloured drums are the four parts of the sequencer', 3000); audio(); }
  function toKeys() { fly(kit.views.keys.p, kit.views.keys.t, 1.2, 'keys'); audio(); }
  function toGuitar() { fly(kit.views.guitar.p, kit.views.guitar.t, 1.2, 'guitar'); audio(); }
  function toBoard() {
    const b = kit.board.group; const c = b.getWorldPosition(new THREE.Vector3()), n = new THREE.Vector3(0, 0, 1).applyQuaternion(b.getWorldQuaternion(new THREE.Quaternion()));
    const [p, t] = fitTo(c, n, 2400, 1440, 1.04); fly(p, t, 1.1, 'board');
  }
  /* ---------- the recording room behind the glass: in and out through its door ---------- */
  const OPEN = -1.5, AJAR = -1.18, SIDE = kit.WX + 20, BZ = (sh.BDOOR.z0 + sh.BDOOR.z1) / 2, at3 = l => l.map(q => q.map(v => new THREE.Vector3(...v))); let doorTo = AJAR, outHist = [], tk = null;
  const boothHome = () => at3([camera.aspect < .9 ? [[4060, 900, 2010], [4500, 640, 100]] : [[5760, 940, 2180], [4060, 620, 730]]])[0], micView = () => at3([camera.aspect < .9 ? [[4400, 800, 1330], [4430, 600, 210]] : behind()])[0];
  // behind the microphone: it stands at the left edge of what you see, and beside it the whole screen, straight on, so that you can use it from there
  const behind = () => { const w = Math.tan(roomFov() * Math.PI / 360) * camera.aspect, M = BO.mic.at, r = 60, l = scr2.x - scr2.w / 2 + 4, near = M[2], far = near - scr2.z, at = z => ((M[0] + r) * (z - scr2.z) - l * (z - near)) / far; // at: from where the microphone's edge just meets the edge of the screen
    let z = 400; while (z < 1400 && (scr2.x + scr2.w / 2 - at(z)) / (z - scr2.z) > .95 * w) z += 10; const y = scr2.y - .07 * (z - scr2.z); return [[at(z), y, z], [at(z), y, near]]; }, scr2 = BO.SCREEN;
  const DOORWAY = at3([[[2480, 880, BZ], [1200, 700, BZ - 500]]])[0];
  // a walk along a line of points ([where you are, what you look at]), at an even pace
  function stroll(pts, after, into = null) {
    setMode('flying'); const a = here(), all = [a, ...pts], end = all[all.length - 1]; if (reduce) { if (into != null) setZone(into); return walkTo(end[0], end[1], 0, after, false, roomFov()); }
    const path = [0, 1].map(i => new THREE.CatmullRomCurve3(all.map(q => q[i]))), L = path[0].getLength(); walkTo(end[0], end[1], Math.max(1.1, Math.min(2.5, .5 + L / 2700)), after, false, roomFov()); Object.assign(walk, { path, into });
  }
  // into: which way; to: where it ends if not at the usual spot; m: what you do there
  function pass(into, to, m = 'room', after) {
    if (walk || inside === into) return; P.closeInfo(); tip.style.opacity = 0; if (BO.door.rotation.y > -.4) feet?.play('open', .12, { len: .5, lp: 2600 }); doorTo = OPEN; const a = here(); let end = to;
    if (into) { outHist = [...hist, a]; hist.length = 0; if (to) hist.push([...boothHome(), roomFov()]); end ||= boothHome(); } else { hist.length = 0; if (!to) end = outHist.pop() || roomHome(); hist.push(...outHist); outHist = []; }
    const line = at3(into ? [[[2480, 880, BZ], [3700, 820, BZ - 130]], [[3330, 860, BZ], [4260, 780, 900]], [[4300, 880, BZ - 20], [4600, 730, 500]]] : [[[3930, 860, BZ - 200], [3000, 820, BZ]], [[3330, 860, BZ], [2300, 780, BZ - 40]], DOORWAY.map(v => v.toArray())]);
    if (into && a[0].x > 2100) line.shift(); if (into && to) line[line.length - 1] = at3([[[3930, 860, BZ - 200], [4480, 730, 100]]])[0]; if (!into && to === DOORWAY) line.pop();
    stroll([...line, end], () => { setMode(m); after?.(); }, into);
  }
  function setZone(z) { if (inside === z) return; inside = z; scr.mesh.material = PICTURE; scr = SCRS[z ? 1 : 0]; scr.mesh.material = HOLE; scrPts = corners(scr); dockShown = null; if (!z) { doorTo = AJAR; ears = false; } listen(); }
  // The door shut, the music stays outside: hardly more than its lowest notes come through. The headphones on the stand bring it back.
  let ears = false, earsK = 0; const PHONES = BO.phones, HOOK = PHONES.position.clone(), HANG = PHONES.quaternion.clone(), earAt = new THREE.Vector3(), earQ = new THREE.Quaternion();
  function listen(tc = .3) { P.wall?.(...(!inside || worn || ears ? [20000, 1] : doorTo === 0 ? [210, .12] : [7000, .85]), tc); duck(1); paintBooth(); }
  function leaf(shut = doorTo !== 0) { if (!inside || tk.busy()) return; audio(); if (shut) feet?.play('open', .1, { len: .4, lp: 1800 }); else feet?.play('open', .16, { lp: 2600 }); doorTo = shut ? 0 : OPEN; listen(shut ? .28 : .4); if (!ears && !worn) toast(shut ? 'Door shut: the music stays outside' : 'Door open', 1700); }
  function wear(on = !ears) { if (ears === on) return; audio(); ears = on; sfx('click'); listen(on ? .12 : .3); toast(on ? 'Headphones on' : 'Headphones off', 1300); }
  const boothBar = document.createElement('div'); boothBar.id = 'boothBar'; boothBar.setAttribute('role', 'group'); boothBar.setAttribute('aria-label', 'Recording room'); boothBar.innerHTML = '<button type="button"></button><button type="button"></button><button type="button">Closer to the screen</button>'; document.body.appendChild(boothBar); const [leafB, earsB, nearB] = boothBar.children; nearB.onclick = () => { nearB.blur(); toScreen(); }; leafB.onclick = () => { leaf(); leafB.blur(); }; earsB.onclick = () => { wear(); earsB.blur(); };
  function paintBooth() { document.body.classList.toggle('inbooth', !!inside); leafB.textContent = doorTo === 0 ? 'Open the door' : 'Close the door'; earsB.textContent = touch ? (ears ? 'Headphones off' : 'Headphones on') : ears ? 'Take the headphones off' : 'Put the headphones on'; nearB.textContent = touch ? 'To the screen' : 'Closer to the screen'; }
  function toMic(rec) { const go = () => { audio(); if (rec) tk.record(); }; if (!inside) pass(true, micView(), 'mic', go); else fly(...micView(), 1.1, 'mic', go); }
  function doorTick(dt) {
    const d = BO.door.rotation, was = d.y; if (Math.abs(doorTo - was) > .002) { d.y = reduce ? doorTo : was + (doorTo - was) * (1 - Math.exp(-dt * 4.2)); if (doorTo === 0 && d.y > -.02) { d.y = 0; AU?.hit('wood', .4); } }
    if (earsK !== +ears) { earsK = reduce ? +ears : Math.max(0, Math.min(1, earsK + (ears ? dt : -dt) / .55)); const k = earsK * earsK * (3 - 2 * earsK); PHONES.visible = earsK < 1; camera.updateMatrixWorld(); earAt.set(0, 95, -40).applyMatrix4(camera.matrixWorld); PHONES.parent.worldToLocal(earAt); PHONES.position.lerpVectors(HOOK, earAt, k); PHONES.quaternion.copy(HANG).slerp(earQ.copy(camera.quaternion), k); } // off the hook and over your head
    const s = tk.state(), on = s === 'rec' || s === 'count' && performance.now() % 660 < 330; if (on !== doorTick.on) { doorTick.on = on; BO.rec.set(on ? 1 : .04); }
    micK += (micTo - micK) * Math.min(1, dt * (micTo > micK ? 30 : 7)); BO.mic.led.set(.2 + 1.3 * micK, s === 'rec' || s === 'count' ? '#ff3b30' : '#12a58a');
  }
  let micK = 0, micTo = 0;
  // From behind the microphone the mouse works the screen itself: over it, the picture lets the mouse through to the panel behind
  let reaching = false; const reach = on => { if (reaching === on) return; reaching = on; document.body.classList.toggle('reach', on); if (on) { hover = null; cv.style.cursor = ''; } };
  addEventListener('pointermove', e => { if (reaching && !e.buttons) hoverEv = e; });
  function toPanel(obj, w, h, after) {
    const c = obj.getWorldPosition(new THREE.Vector3()), n = new THREE.Vector3(0, 0, 1).applyQuaternion(obj.getWorldQuaternion(new THREE.Quaternion()));
    const [p, t] = fitTo(c, n, w * 1.25, h * 1.25); go(p, t, 1.0, after);
  }
  // The laptop shows the write-up. Click it to sit at it: the page that holds this studio lays its real reader exactly
  // on the laptop's screen (its four corners, every frame), and scrolling brings you closer until it fills the window.
  // It is the same page all the way, so there is no change-over: scroll on and you are reading, scroll back up
  // at the top and it shrinks into the laptop again.
  let lap = null, lapA = 0; // lap: { c, n, d0, d1, k: where the scroll wants it, s: where it is (0 on the desk .. 1 the whole window), phase }
  const duck = (k, tc) => { try { P.duck?.(k * (worn ? 1.5 : ears ? 1.15 : 1), tc); } catch (e) { } }; // (with the headphones on everything is louder)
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
    kit.lamp.on = !kit.lamp.on; setLamp(); renderer.shadowMap.needsUpdate = true; sfx('click');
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
  /* the drawing on six sheets of acrylic: your pointer moves your head, a click pulls the sheets apart */
  let artTo = 0, artT = 0, artX = 0, artY = 0; const artP = [0, 0], artC = new THREE.Vector3();
  function toArt() { audio(); artX = -190 / 400; artY = 60 / 260; const v = kit.views.art; fly(v.p, v.t, 1.4, 'art'); }
  function pullArt() { artTo = artTo ? 0 : 1; artT = 0; setMode('art'); }
  cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); artP[0] = (e.clientX - r.left) / r.width * 2 - 1; artP[1] = (e.clientY - r.top) / r.height * 2 - 1; });
  function artTick(dt, flash) {
    const A = kit.art; A.flash(flash, reduce); artT += dt;
    A.sheets.forEach((s, i) => { if (s.k === artTo) return; const w = (artTo ? i : 5 - i) * .07; if (!reduce && artT < w) return; if (!reduce && artT - dt < w) AU?.hit('glass', .1 + .02 * i); const k = reduce ? artTo : s.k + (artTo - s.k) * (1 - Math.exp(-dt * 4.2)); A.set(i, Math.abs(artTo - k) < .002 ? artTo : k); });
    if (mode !== 'art' || walk) return; const v = kit.views.art, q = 1 - Math.exp(-dt * 5), u = A.sheets[0].k; if (!reduce) { artX += (artP[0] - artX) * q; artY += (artP[1] - artY) * q; }
    camera.position.set(v.p.x + 190 + artX * 400, v.p.y + 60 - artY * 260, v.p.z + 160 * u); controls.target.copy(artC.set(v.t.x, v.t.y, v.t.z + 230 * u)); camera.lookAt(controls.target);
  }
  /* the window: go and stand at it and you hear the rain through the glass; slide it open and it comes in */
  let winTo = 0, raining = false, rainAt = 0, dryAt = -99, asked = false, calm = 0;
  // The harbour outside is the photograph the roof has as well (Diliff, CC BY-SA 3.0), fetched once you are in and standing still. Without it the drawn city stays
  async function realView() {
    if (asked) return; asked = true; const url = `https://upload.wikimedia.org/wikipedia/commons/thumb/4/41/Hong_Kong_Skyline_Panorama_-_Dec_2008.jpg/${Math.max(innerWidth, innerHeight) * devicePixelRatio < 1300 || innerWidth < 700 ? 1920 : 3840}px-Hong_Kong_Skyline_Panorama_-_Dec_2008.jpg`;
    try {
      let t; if ('createImageBitmap' in window && /Chrome\/|Firefox\/(9[89]|\d{3})/.test(navigator.userAgent)) { t = new THREE.Texture(await createImageBitmap(await (await fetch(url)).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); t.flipY = false; } else t = await new THREE.TextureLoader().loadAsync(url);
      t.anisotropy = 4; t.needsUpdate = true; while (walk) await new Promise(r => setTimeout(r, 60)); renderer.initTexture(t); kit.sash.photo.value = t; kit.sash.real.value = .001;
    } catch (e) { }
  }
  function toWindow() { realView(); audio(); raining = true; const v = kit.views.window; fly(v.p, v.t, 1.5, 'window'); }
  function slideWindow() { winTo = winTo ? 0 : 1; AU?.hit('metal', .25); feet?.play('open', .1, { len: .4, lp: 1500, rate: 1.3 }); if (mode === 'window') setMode('window'); }
  function winTick(dt, now) {
    if (!asked && mode === 'room' && !walk && begun && (calm += dt) > 1.5) realView(); { const r = kit.sash.real; if (r.value > 0 && r.value < 1) r.value = reduce ? 1 : Math.min(1, r.value + dt / 1.2); }
    const k = kit.sash.k; if (k !== winTo) { const n = reduce ? winTo : k + (winTo - k) * (1 - Math.exp(-dt * 3.4)); kit.sash.set(Math.abs(winTo - n) < .002 ? winTo : n); }
    if (now - rainAt < .12 || !raining && now - dryAt > 9) return; rainAt = now;
    const [x, y, z] = kit.sash.at, d = Math.hypot(camera.position.x - x, camera.position.y - y, camera.position.z - z) / 1000, near = 1 / (1 + (Math.max(0, d - 1.7) / .9) ** 2), o = kit.sash.k;
    const at = !raining || inside || mode === 'leaving' || mode === 'held' ? 0 : .5 * near * (1 - o) + (.26 + .74 * near * near) * o; AU?.rain(at, 700 * Math.pow(19, o * (.55 + .45 * near)));
    kit.sash.wet.value += ((reduce ? .4 : .6 + .4 * o) - kit.sash.wet.value) * .1; if (raining && !o && !winTo && mode !== 'window' && mode !== 'flying') { raining = false; dryAt = now; } // shut it and step back: quiet again
  }
  function toggleBlinds() { blindTo = kit.blinds.k > .5 ? .08 : kit.blinds.k > .2 ? .02 : .95; if (Math.abs(blindTo - kit.blinds.k) < .02) blindTo = .95; AU?.hit('plastic', .4); }
  function thingsTick(dt) {
    if (blindTo != null) { const k = kit.blinds.k, n = reduce ? blindTo : k + Math.sign(blindTo - k) * Math.min(Math.abs(blindTo - k), dt * .9); kit.setBlinds(n); if (n === blindTo) blindTo = null; }
    for (const d of kit.drawers) { const to = d.open ? 1 : 0; if (d.k !== to) { d.k = reduce ? to : d.k + (to - d.k) * Math.min(1, dt * 7); if (Math.abs(d.k - to) < .002) d.k = to; d.obj.position.z = d.k * 300; } }
    if (Math.abs(spin) > .01) { kit.chair.rotation.y += (reduce ? 0 : spin) * dt; spin *= Math.exp(-dt * 1.1); }
  }
  const DOWN = { glock: [-2940, -334, 1620, Math.PI / 2, 430, 520, 'Click the bars, long ones are low'], cajon: [-2830, -540, 1090, 1.2, 860, 430, 'Click the front: low in the middle, sharp at the top'] }; // on the floor: x y z, which way it faces, how far in front and above you crouch
  function playIns(ins, n) {
    const d = DOWN[ins.kind]; if (d && mode === 'room' && !walk) { const t = new THREE.Vector3(...d); const k = camera.aspect < .9 ? 1.5 : 1, p = new THREE.Vector3(d[0] + Math.sin(d[3]) * d[4] * k, d[1] + d[5] * k, d[2] + Math.cos(d[3]) * d[4] * k); if (camera.position.distanceTo(p) > 600 || controls.target.distanceTo(t) > 500) { audio(); go(p, t, 1.2, () => toast(d[6], 2200)); return; } } // go down to it first; the next click plays it
    const a = audio(); if (!ins.str) ins.kick = 1;
    if (!a) { toast('Sound is not available in this browser', 1600); return; }
    if (ins.kind === 'guitar') { const c = a.strum(); toast(c, 500); }
    else if (ins.str) toStrings(ins);
    else if (ins.kind === 'cajon') a.cajon(hitAt ? (hitAt.y - kit.FLOOR) / 480 : 0);
    else if (ins.kind === 'glock') a.glock(n ?? Math.floor(Math.random() * 8));
    else if (ins.kind === 'amp') { const on = !a.amps.get(ins); a.amps.set(ins, on); setLed(ins, on, 0xff3030); a.update(); if (on) a.thump(); toast(ins.name + (on ? ' on' : ' off'), 900); }
    else if (ins.kind === 'pedal') {
      const on = a.fx[ins.fx] = !a.fx[ins.fx]; setLed(ins, on, 0xff2a2a); a.update();
      if (ins.fx === 'tuner' && on) { a.ref(); setTimeout(() => { a.fx.tuner = false; setLed(ins, false); }, 1500); }
      toast(ins.name.replace(' pedal', '') + (ins.fx === 'tuner' ? ': A 440' : on ? ' on' : ' off') + (ins.fx !== 'tuner' ? ' · strum the guitar to hear it' : ''), 1400);
    }
  }
  /* ---------- violin, cello, ukulele: take it down and play it, string by string ---------- */
  // Clicking one brings it off the wall and lays it across the view, neck to the left. Where you press along a string sets
  // the note, as on the real thing; past the end of the fingerboard (where you would bow or strum) the string rings open.
  const NOTE = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'], noteName = m => NOTE[m % 12] + (Math.floor(m / 12) - 1);
  const CHORD = { 1: ['C', [0, 0, 0, 3]], 2: ['Am', [2, 0, 0, 0]], 3: ['F', [2, 0, 1, 0]], 4: ['G7', [0, 2, 1, 2]] };
  let play = null, bowing = null, plucking = null;
  // the soft spot over the desk is lent to whatever you are playing
  let poolWas = null; const lightUp = (from, at) => { poolWas ||= [pool.position.clone(), pool.target.position.clone(), pool.intensity, pool.angle]; pool.position.copy(from); pool.target.position.copy(at); pool.intensity = .62; pool.angle = .75; };
  const lightBack = () => { if (!poolWas) return; pool.position.copy(poolWas[0]); pool.target.position.copy(poolWas[1]); [, , pool.intensity, pool.angle] = poolWas; poolWas = null; };
  const sGeo = (() => { const n = 20, p = [], ix = []; for (let i = 0; i <= n; i++) { const t = i / n, w = Math.sin(Math.PI * t); p.push(-w, t, 0, w, t, 0); if (i < n) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; })();
  const glowM = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const wob = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(sGeo, glowM(0xfff0cf, .5)); m.visible = false; return { m, k: 0, hold: false }; }); // a sounding string blurs into a thin lens
  const dots = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(new THREE.CircleGeometry(2.7, 20), glowM(0xf0a20b, .95)); m.visible = false; return m; }), finger = new THREE.Mesh(new THREE.CircleGeometry(3, 22), glowM(0xffffff, .5)); finger.visible = false;
  const inv = new THREE.Matrix4(), so = new THREE.Vector3(), sd = new THREE.Vector3(), RZ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
  const stringX = i => -9 + i * 6, fretY = (S, f) => S.nut - (S.nut - S.saddle) * (1 - Math.pow(2, -f / 12));
  function toStrings(ins) {
    if (play || mode !== 'room') return; const S = ins.str, o = ins.obj, sc = S.node.scale.x, fov = roomFov(), th = Math.tan(fov * Math.PI / 360);
    const c = new THREE.Vector3(), n = new THREE.Vector3(0, .1, 1).normalize(), q1 = o.quaternion.clone(), p1 = o.position.clone(); let d;
    if (S.out) {
      c.set(Math.sign(o.position.x) * 900, 1180, WZ + 1050); d = Math.max(S.len * sc / 2 / (th * camera.aspect), 210 / th) * 1.12;
      q1.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n).multiply(RZ); p1.copy(c).sub(new THREE.Vector3(0, S.mid, S.z).multiplyScalar(sc).add(S.node.position).applyQuaternion(q1));
    } else { S.node.updateWorldMatrix(true, false); c.set(0, S.mid, S.z); S.node.localToWorld(c); n.set(0, 0, 1).applyQuaternion(S.node.getWorldQuaternion(new THREE.Quaternion())).applyAxisAngle(UP, S.turn || 0); d = Math.max(S.len * sc / 2 / th, 230 / (th * camera.aspect)) * 1.08; }
    play = { ins, S, p0: o.position.clone(), q0: o.quaternion.clone(), p1, q1, k: 0, to: 1, chord: null, f: -1, u: 0, dir: 1, b0: S.bow && { p: S.bow.position.clone(), q: S.bow.quaternion.clone() } };
    for (const w of wob) { S.node.add(w.m); w.k = 0; w.m.visible = false; } dots.forEach(m => { S.node.add(m); m.visible = false; }); S.node.add(finger);
    lightUp(c.clone().addScaledVector(n, d * .8).add(new THREE.Vector3(-260, 620, 0)), c);
    sfx('tick'); fly(c.clone().addScaledVector(n, d), c, 1.1, 'strings', null, fov);
  }
  function putBack(now) { // hang it up again
    if (!play) return; if (bowing) { bowing.v.off(); bowing = null; } plucking = null; strQuiet(); play.to = 0; finger.visible = false; dots.forEach(m => { m.visible = false; }); wob.forEach(w => { w.k = 0; w.hold = false; w.m.visible = false; });
    lightBack();
    if (now || reduce) { play.k = 0; playTick(0); }
  }
  // which string is under the pointer, and how far along it
  function stringAt(e) {
    const S = play.S; setRay(e); S.node.updateWorldMatrix(true, false); inv.copy(S.node.matrixWorld).invert(); so.copy(ray.ray.origin).applyMatrix4(inv); sd.copy(ray.ray.origin).add(ray.ray.direction).applyMatrix4(inv).sub(so);
    const t = (S.z - so.z) / sd.z, x = so.x + sd.x * t, y = so.y + sd.y * t; if (!(t > 0) || Math.abs(x) > 17 || y < S.saddle - 14 || y > S.nut + 18) return null;
    const i = Math.max(0, Math.min(3, Math.round((x + 9) / 6))), r = Math.max(.001, Math.min(1, (y - S.saddle) / (S.nut - S.saddle))); let f = 0;
    if (y > S.end) { const st = -12 * Math.log2(r); f = S.frets ? Math.max(0, Math.min(S.frets, Math.ceil(st - .12))) : Math.max(0, Math.round(st)); } else if (play.chord) f = CHORD[play.chord][1][i];
    return { i, f, y, open: y <= S.end, m: S.open[i] + f, at: f ? (S.frets && !S.free ? (fretY(S, f) + fretY(S, f - 1)) / 2 : fretY(S, f)) : S.nut };
  }
  function showFinger(h) { finger.visible = !!h && h.f > 0 && !h.open; if (finger.visible) finger.position.set(stringX(h.i), h.at, play.S.z + 1.4); }
  function sound(h, hold) { const w = wob[h.i], S = play.S; w.k = 1; w.hold = hold; w.m.position.set(stringX(h.i), S.saddle, S.z + .6); w.m.scale.set(1, (h.f ? fretY(S, h.f) : S.nut) - S.saddle, 1); w.m.visible = true; }
  const label = h => (h ? play.S.names[h.i] + ' string · ' + noteName(h.m) + (h.open && play.chord ? ' (' + CHORD[play.chord][0] + ')' : h.f ? '' : ' open') : null);
  function say(h, e) { const r = stage.getBoundingClientRect(); hoverXY = [e.clientX - r.left, e.clientY - r.top - 14]; const n = label(h); hover = n ? { name: n } : null; }
  function strDown(e) {
    const h = stringAt(e), a = audio(); if (!h || !a) return; try { cv.setPointerCapture(e.pointerId); } catch (x) { }
    if (play.S.bow) { bowing = { v: a.bowOn(h.m, play.ins.kind), i: h.i, m: h.m }; sound(h, true); } else { a.pluckU(h.i, h.m, .55); sound(h, false); plucking = { i: h.i, f: h.f }; }
    showFinger(h); say(h, e);
  }
  function strMove(e) {
    const evs = e.getCoalescedEvents?.() || [], a = AU; if (!a) return;
    for (const c of evs.length ? evs : [e]) {
      const h = stringAt(c); if (!h) continue;
      if (bowing) { if (h.i !== bowing.i) { wob[bowing.i].hold = false; bowing.v.off(); bowing = { v: a.bowOn(h.m, play.ins.kind), i: h.i, m: h.m }; } else if (h.m !== bowing.m) { bowing.v.to(h.m); bowing.m = h.m; } sound(h, true); }
      else if (plucking) {
        if (h.i !== plucking.i) { const st = Math.sign(h.i - plucking.i); for (let i = plucking.i + st; ; i += st) { const f = h.open ? (play.chord ? CHORD[play.chord][1][i] : 0) : h.f, g = { i, f }; a.pluckU(i, play.S.open[i] + f, .5); sound(g, false); if (i === h.i) break; } plucking = { i: h.i, f: h.f }; }
        else if (h.f !== plucking.f && !h.open) { a.pluckU(h.i, h.m, .34); sound(h, false); plucking.f = h.f; }
      }
      showFinger(h); say(h, e);
    }
  }
  function strUp() { if (bowing) { wob[bowing.i].hold = false; bowing.v.off(); bowing = null; } plucking = null; }
  cv.addEventListener('pointerdown', e => { if (mode === 'strings' && e.button === 0) strDown(e); }, true);
  cv.addEventListener('pointermove', e => { if (mode === 'strings') { if (bowing || plucking) strMove(e); else if (!e.buttons || e.pointerType === 'touch') { const h = stringAt(e); showFinger(h); say(h, e); cv.style.cursor = h ? 'pointer' : ''; } } });
  addEventListener('pointerup', strUp); addEventListener('pointercancel', strUp); addEventListener('blur', () => { strUp(); strQuiet(); });
  /* ---------- saxophone, recorder, triangle, handpan, and the sticks at the drums (studio-solo.js) ---------- */
  const TYPE = { a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12 }; // typing plays: A S D F G H J K are the white keys, W E T Y U the black
  const solo = window.PulsyncSolo(THREE, {
    kit, camera, S, audio, toast, touch, reduce, noteName, setRay, TYPE, LETTERS, get ray() { return ray; }, fov: roomFov, bar: () => P.bar(), hit: v => P.hit(v), light: lightUp, unlight: lightBack,
    get PAN() { return AU?.PAN || []; }, fly: (p, t, dur) => fly(p, t, dur, 'solo'), cursor: c => { cv.style.cursor = c; },
    label(e, n) { const r = stage.getBoundingClientRect(); hoverXY = [e.clientX - r.left, e.clientY - r.top - 14]; hover = n ? { name: n } : null; },
  });
  window.__pvHit = v => { if (mode === 'drums') solo.voiceHit(v); }; // the arrow keys move the sticks too
  cv.addEventListener('pointerdown', e => { if (mode === 'solo' && e.button === 0) solo.down(e); }, true);
  cv.addEventListener('pointermove', e => { if (mode === 'solo') solo.move(e); });
  addEventListener('pointerup', solo.up); addEventListener('pointercancel', solo.up); addEventListener('blur', solo.letGo);
  addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (mode === 'solo' ? solo.key(e, true) : mode === 'drums' && solo.drumKey(e)) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  addEventListener('keyup', e => { if (mode === 'solo' && solo.key(e, false)) e.stopImmediatePropagation(); }, true);

  function setChord(n) { play.chord = play.chord === n ? null : n; const c = play.chord && CHORD[n][1]; dots.forEach((m, i) => { m.visible = !!c && c[i] > 0; if (m.visible) m.position.set(stringX(i), (fretY(play.S, c[i]) + fretY(play.S, c[i] - 1)) / 2, play.S.z + 1.2); }); toast(c ? CHORD[n][0] + ' · strum near the sound hole' : 'Open strings', 1400); }
  function strumAll() { const a = audio(); if (!a) return; for (let i = 0; i < 4; i++) { const f = play.chord ? CHORD[play.chord][1][i] : 0; a.pluckU(i, play.S.open[i] + f, .5, i * .02); sound({ i, f }, false); } }
  // from the keyboard: the same letters as the pianos; on the ukulele 1 to 4 hold a chord and Enter strums it
  const strKeys = new Map(), strQuiet = () => { strKeys.forEach(q => { if (q) { q.v.off(); wob[q.i].hold = false; } }); strKeys.clear(); };
  addEventListener('keydown', e => {
    if (mode !== 'strings' || !play || e.ctrlKey || e.metaKey || e.altKey) return; const S = play.S, k = e.key.toLowerCase();
    if (!S.bow && (CHORD[k] || k === '0')) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) setChord(k === '0' ? play.chord : +k); return; }
    if (!S.bow && k === 'enter' && !e.target.closest?.('button')) { e.preventDefault(); strumAll(); return; }
    const st = TYPE[k]; if (st == null) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat || strKeys.has(k)) return;
    const m = (play.ins.kind === 'cello' ? 48 : 60) + st, a = audio(); if (!a) return; let i = 0; S.open.forEach((o, j) => { if (o <= m && (S.open[i] > m || o > S.open[i])) i = j; }); const h = { i, f: m - S.open[i], m, open: false }; h.at = fretY(S, h.f);
    if (S.bow) { const v = a.bowOn(m, play.ins.kind); strKeys.set(k, { v, i }); sound(h, true); play.u = 0; } else { a.pluckU(i, m, .5); sound(h, false); strKeys.set(k, null); } showFinger(h);
  }, true);
  addEventListener('keyup', e => { const k = e.key.toLowerCase(), r = strKeys.get(k); strKeys.delete(k); if (r) { r.v.off(); if (![...strKeys.values()].some(q => q?.i === r.i)) wob[r.i].hold = false; } });
  const bq = new THREE.Quaternion(), RY = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2), YA = new THREE.Vector3(0, 1, 0), bp = new THREE.Vector3();
  function playTick(dt) {
    if (!play) return; const P1 = play, { S } = P1, o = P1.ins.obj;
    P1.k = reduce ? P1.to : P1.k + Math.max(-dt / .8, Math.min(dt / 1.0, P1.to - P1.k)); const k = P1.k * P1.k * (3 - 2 * P1.k);
    o.position.lerpVectors(P1.p0, P1.p1, k); if (S.out) o.position.z += Math.sin(Math.PI * k) * 120; o.quaternion.copy(P1.q0).slerp(P1.q1, k);
    const live = bowing || [...strKeys.values()].find(Boolean);
    if (S.bow) { // the bow lies across the strings; it moves while a note sounds, and turns round at each end
      const B = S.bow, bs = B.scale.x, sc = S.node.scale.x, i = live ? live.i : 1.5; P1.i = (P1.i ?? 1.5) + (i - (P1.i ?? 1.5)) * Math.min(1, dt * 16);
      if (live) { P1.u += P1.dir * dt * 420; if (Math.abs(P1.u) > 230) { P1.dir = -Math.sign(P1.u); P1.u = Math.sign(P1.u) * 230; } } P1.lift = (P1.lift ?? 1) + ((live ? 0 : 1) - (P1.lift ?? 1)) * Math.min(1, dt * 14);
      const roll = (P1.i - 1.5) * .07; bq.setFromAxisAngle(YA, roll).multiply(RZ).multiply(RY); bp.set((-9 + P1.i * 6) * sc, 24 * sc, (S.z + .8) * sc + 16 * bs + P1.lift * 26).add(S.node.position); bp.x += P1.u * Math.cos(roll); bp.z -= P1.u * Math.sin(roll);
      B.position.copy(P1.b0.p).lerp(bp, k); B.quaternion.copy(P1.b0.q).slerp(bq, k);
    }
    for (const w of wob) if (w.k > 0) { w.k = w.hold ? 1 : w.k * Math.exp(-dt * (S.bow ? 14 : 2.6)); w.m.scale.x = 1.5 * w.k * (reduce ? 1 : .75 + .25 * Math.random()); w.m.material.opacity = .55 * Math.min(1, w.k * 1.5); if (w.k < .03) { w.k = 0; w.m.visible = false; } }
    if (P1.to === 0 && P1.k <= 0) { o.position.copy(P1.p0); o.quaternion.copy(P1.q0); if (S.bow) { S.bow.position.copy(P1.b0.p); S.bow.quaternion.copy(P1.b0.q); } play = null; }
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
  let pen = { color: '#1b3a8a', size: 8.5 }; // the whiteboard marker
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
    surf.tex.userData.inked = true; line = { surf, tool, u: surf.mm ? surf.canvas.width / surf.mm : 1, sx: x, sy: y, cx: x, cy: y, mx: x, my: y, left: 0 };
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
    if (t.kind !== 'pencil') { // ink: one solid stroke. A highlighter tints what is under it, however often you go over it
      g.strokeStyle = t.ink; g.lineWidth = t.size || { pen: .9, felt: 1.8, marker: 4.4, high: 9 }[t.kind] * u; if (t.kind === 'high') g.globalCompositeOperation = 'darken'; g.beginPath(); g.moveTo(l.mx, l.my); g.quadraticCurveTo(qx, qy, x, y); g.stroke();
    } else {
      const w = 1.35 * u, gap = 0.2 * w, len = Math.hypot(qx - l.mx, qy - l.my) + Math.hypot(x - qx, y - qy);
      g.fillStyle = t.ink;
      for (let d = l.left; ; d += gap) {
        if (d > len) { l.left = d - len; break; }
        const k = len ? d / len : 0, a = (1 - k) * (1 - k), b = 2 * k * (1 - k), c = k * k, px = a * l.mx + b * qx + c * x, py = a * l.my + b * qy + c * y;
        for (let i = 0; i < 7; i++) { // the paper's tooth takes some grains and misses others
          const r = Math.sqrt(Math.random()) * w / 2, th = Math.random() * 6.283, s = (0.16 + Math.random() * 0.2) * u;
          g.globalAlpha = 0.5 + Math.random() * 0.4; g.fillRect(px + Math.cos(th) * r - s / 2, py + Math.sin(th) * r - s / 2, s, s);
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
    kit.boxes.forEach((b, i) => { PH.solid(V3(...b.c), V3(...b.h), new THREE.Quaternion().setFromAxisAngle(UP, b.ry || 0)).bin = i > 0; });
    PH.solids.forEach(o => { const e = new THREE.Matrix4().makeRotationFromQuaternion(o.q).elements, h = o.h, k = i => Math.abs(e[i]) * h.x + Math.abs(e[i + 4]) * h.y + Math.abs(e[i + 8]) * h.z, x = k(0), y = k(1), z = k(2); o.a = { x0: o.c.x - x, x1: o.c.x + x, y0: o.c.y - y, y1: o.c.y + y, z0: o.c.z - z, z1: o.c.z + z }; });
    kit.props.forEach(pr => {
      const [k, ...a] = pr.shape, b = pr.body = PH.add(Object.assign({ obj: pr.obj, mass: pr.mass, mat: pr.mat, e: pr.e, mu: pr.mu, roll: pr.roll, air: pr.air, data: pr }, SH[k](...a)));
      pr.home = { p: pr.obj.position.clone(), q: pr.obj.quaternion.clone(), slot: pr.pen ? pr.pen.slot : null };
      if (pr.home.slot != null || pr.of) b.off = true; // standing in the pot; or a ball no sheet has been made into yet
    });
  }
  // now that the furniture has been measured, join the parts that never move; what a click does must be the same for all of them
  { const ids = new Map([[undefined, 0]]); await inSteps(kit.fuseSteps(m => { const a = targets.get(m); if (!ids.has(a)) ids.set(a, ids.size); return ids.get(a); }, (m, old) => { const a = targets.get(old[0]); old.forEach(o => targets.delete(o)); if (a) targets.set(m, a); })); }
  let letGoAt = -1e9, ptr = null, inkOn = false; // (ptr: the last pointer event)
  P.things = { PH, kit, under: e => pick(e)?.name || null, tidy: () => tidy(), hand: () => hand?.pr.name || null, mode: () => mode, screenOf: o => { const v = o.getWorldPosition(new THREE.Vector3()).project(camera), r = cv.getBoundingClientRect(); return [(v.x + 1) / 2 * r.width + r.left, (1 - v.y) / 2 * r.height + r.top]; } }; // for checks
  const PEN_HOLD = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -0.6, 0.85)), hv = V3(), hq = new THREE.Quaternion(), hq2 = new THREE.Quaternion(), hp2 = V3(), hn = V3();
  // where the pointer touches the room: the first wall, floor or piece of furniture along its ray
  let touched = null;
  function touchPoint() {
    const o = ray.ray.origin, d = ray.ray.direction; let best = 9000; hn.set(0, 1, 0); touched = null;
    for (const p of PH.planes) { const k = d.dot(p.n); if (k < -1e-4) { const t = (p.d - o.dot(p.n)) / k; if (t > 0 && t < best) { best = t; hn.copy(p.n); } } }
    for (const s of PH.solids) {
      hv.copy(o).sub(s.c).applyQuaternion(s.qi); hp2.copy(d).applyQuaternion(s.qi); let t0 = -1e9, t1 = 1e9, ax = 0, sg = 1;
      for (let i = 0; i < 3; i++) {
        const v = hp2.getComponent(i), p = hv.getComponent(i), h = s.h.getComponent(i); if (Math.abs(v) < 1e-6) { if (Math.abs(p) > h) t0 = 2e9; continue; }
        const a = (-h - p) / v, b = (h - p) / v, lo = Math.min(a, b), up = Math.max(a, b); if (lo > t0) { t0 = lo; ax = i; sg = v > 0 ? -1 : 1; } t1 = Math.min(t1, up);
      }
      if (t0 < t1 && t0 > 60 && t0 < best) { best = t0; touched = s; hn.set(0, 0, 0).setComponent(ax, sg).applyQuaternion(s.q); }
    }
    return hv.copy(d).multiplyScalar(best).add(o);
  }
  function take(pr, drag) {
    const b = pr.body; if (hand) drop(); gliding.forEach(g => { if (g.pr === pr) gliding.delete(g); });
    if (pr.pen) pr.pen.slot = null;
    PH.fromObj(b); b.off = false; PH.wake(b); PH.wakeNear(b.p, 40);
    b.drive = { at: b.p.clone(), q: b.q.clone(), k: pr.pen ? 26 : 16, max: 7000 };
    b.ghost = false; hand = { up: 0, stuck: 0, pr, b, drag, q0: pr.pen ? PEN_HOLD.clone() : pr.up ? new THREE.Quaternion().setFromAxisAngle(UP, new THREE.Euler().setFromQuaternion(b.q, 'YXZ').y) : b.q.clone(), lift: pr.pen ? 45 : Math.min(150, b.R * .8 + 35) };
    audio(); sfx(pr.mat === 'paper' ? 'paperUp' : 'tick'); document.body.classList.toggle('holding', true); syncCtl();
  }
  // let go: it keeps whatever speed your hand had
  function drop() {
    const h = hand; if (!h) return; hand = null; inkOn = false; lineEnd(); letGoAt = performance.now();
    const b = h.b; if (b.ghost) { b.p.copy(b.drive.at); b.ghost = false; } b.drive = null; b.off = false; PH.wake(b); ring.visible = false; document.body.classList.remove('holding');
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
      if (pr.of) { const q = pr.of; if (q.gone) { q.gone = false; q.grp.visible = true; pr.obj.visible = false; pr.body.off = true; n++; } continue; } // screwed-up sheets are smoothed out again
      const h = pr.home, b = pr.body; if (pr.obj.position.distanceTo(h.p) < 3 && Math.abs(pr.obj.quaternion.dot(h.q)) > .9999 && (!pr.pen || pr.pen.slot === h.slot)) continue;
      if (pr.pen) pr.pen.slot = h.slot; n++;
      glide(pr, h.p, h.q, 0.7 + Math.random() * .4, 220, () => { if (h.slot == null) { b.off = false; b.asleep = true; } });
    }
    for (const s of kit.sheets) if (s.home && (s.grp.position.distanceTo(s.home.p) > 12 || Math.abs(s.grp.rotation.y - s.home.r) > .02)) { s.back = 0; s.from = { p: s.grp.position.clone(), r: s.grp.rotation.y }; if (s.base !== s.home.b) { s.base = s.home.b; } n++; }
    if (n) { sfx('paperDown'); toast('Tidied up', 1000); }
  }
  kit.sheets.forEach(s => { s.home = { p: s.grp.position.clone(), r: s.grp.rotation.y, b: s.base }; });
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
    if (pr.id === 'phones') { worn = !worn; listen(); sfx('click'); return toast(worn ? 'Headphones on: louder' : 'Headphones off', 1300); }
    if (pr.shake) AU?.shake(pr.shake, .8);
    if (pr.id === 'die') return rollDice();
    if (pr.id === 'bela') { belaFlash = 1; toast('Bela reads every sensor and plays every sound. Its handbook is beside it', 3000); }
    if (b.off) return; PH.wake(b); PH.wakeNear(b.p, 30);
    b.v.set((Math.random() - .5) * 260, 900, (Math.random() - .3) * 200); b.w.set((Math.random() - .5) * 5, (Math.random() - .5) * 4, (Math.random() - .5) * 5); AU?.hit(pr.mat, .5);
  }
  let worn = false, rolled = null, belaFlash = 0;
  function rollDice() { const ds = kit.props.filter(p => p.id === 'die'); rolled = ds; ds.forEach(p => { const b = p.body; PH.wake(b); b.v.set((Math.random() - .5) * 500, 1100 + Math.random() * 500, -150 - Math.random() * 350); b.w.set((Math.random() - .5) * 50, (Math.random() - .5) * 50, (Math.random() - .5) * 50); }); }
  const DIE = [[1, 0, 0, 1], [-1, 0, 0, 6], [0, 1, 0, 2], [0, -1, 0, 5], [0, 0, 1, 3], [0, 0, -1, 4]];
  const face = p => DIE.reduce((m, [x, y, z, n]) => { const u = hv.set(x, y, z).applyQuaternion(p.obj.quaternion).y; return u > m[0] ? [u, n] : m; }, [-2, 0])[1];
  const lastV = V3();
  function watchThings(now, dt) { // a shaken shaker rattles, dice are read when they stop, and paper in the bin counts
    if (hand?.pr.shake) { const h = hand, a = hp2.copy(h.b.v).sub(lastV).length() / Math.max(dt, .002); h.acc = (h.acc || 0) + (a - (h.acc || 0)) * Math.min(1, dt * 60); if (h.acc > 9000 && now - (h.at || 0) > .085) { h.at = now; AU?.shake(h.pr.shake, Math.min(1, h.acc / 45000)); } lastV.copy(h.b.v); }
    if (rolled && rolled.every(p => p.body.asleep)) { const n = rolled.map(face); rolled = null; toast('You rolled ' + n.join(' and '), 1800); }
    for (const p of kit.props) if (p.id === 'ball' && !p.of) { const o = p.obj.position, B = kit.bin, q = Math.hypot(o.x - B.x, o.z - B.z) < B.r - 20 && o.y < kit.FLOOR + B.h - 30; if (q && p.binned === false && p.body.asleep) { toast('In the bin!', 1200); p.binned = true; } if (!q) p.binned = false; else if (p.binned == null) p.binned = true; }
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
    const t = pick(e); if (!t || inside || !(t.prop || t.kind === 'doc' || t.kind === 'sheet' || t.kind === 'scrap')) return;
    press = { t, x: e.clientX, y: e.clientY }; controls.enabled = false; try { cv.setPointerCapture(e.pointerId); } catch (x) { }
  }, true);
  cv.addEventListener('pointermove', e => {
    const from = ptr; ptr = e;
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
    if (hand) { const v = from ? Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY) / Math.max(4, e.timeStamp - from.timeStamp) : 0; AU?.scratch(line && v > .02 ? Math.min(1, v / 1.5) : 0); } // pixels a millisecond
  });
  const release = () => {
    if (hand?.drag) drop(); if (slide) { const q = slide; slide = null; letGoAt = performance.now(); if (q.bin) crumple(q.s); else sfx(q.top > 60 ? 'paperDown' : 'slideEnd'); }
    if (inkOn) { inkOn = false; lineEnd(); AU?.scratch(0); if (hand) { hand.b.off = false; PH.wake(hand.b); hand.b.v.set(0, 0, 0); hand.b.w.set(0, 0, 0); } }
    if (press) { press = null; syncCtl(); }
  };
  addEventListener('pointerup', release, true); addEventListener('pointercancel', release, true); addEventListener('blur', release);
  addEventListener('keydown', e => { if (e.key.toLowerCase() === 't' && !e.ctrlKey && !e.metaKey && !e.altKey && (mode === 'room' || mode === 'pen') && !e.target.closest?.('input,textarea,select')) tidy(); });
  // A sheet is held by the spot you took it by: it lifts off, leans with the movement, and goes wherever you point,
  // desk or floor. Over the bin it lets itself be screwed up (loose sheets only: the documents are too important).
  const FLOORS = { x0: -2150, x1: 1500, z0: kit.desk.z1 + 60, z1: 2950 }, onRug = p => p.x > -2000 && p.x < 1600 && p.z > 500 && p.z < 3100;
  const levelAt = (y, out) => { sheetPlane.constant = -y; return ray.ray.intersectPlane(sheetPlane, out); };
  function slideStart(pr) {
    const s = pr.t.doc || pr.t.sheet; setRay({ clientX: pr.x, clientY: pr.y }); const p = ray.ray.intersectPlane(planeOf(s), V3(0, 0, 0)); if (!s || !p) return;
    p.sub(s.grp.position).setY(0).applyAxisAngle(UP, -s.grp.rotation.y); slide = { s, l: p, vx: 0, vz: 0, up: 0, top: 0 }; s.back = null; kit.restack(s); audio(); sfx('slide'); syncCtl();
  }
  function slideMove(e) {
    slide.top = Math.max(slide.top, slide.up); setRay(e); const { s, l } = slide, g = s.grp, D = kit.desk, BN = kit.bin; touchPoint();
    slide.bin = !!touched?.bin && !!s.ball;
    if (slide.bin) { g.position.x = BN.x; g.position.z = BN.z; return; }
    let t = levelAt(TOP + slide.up, hp2), desk = !!t && t.x > D.x0 && t.x < D.x1 && t.z > D.z0 - 400 && t.z < D.z1 && camera.position.y > TOP;
    if (!desk) { t = levelAt(kit.FLOOR + slide.up, hp2); if (!t) return; }
    s.base = desk ? (s.home.b == null || s.home.b > TOP - 100 ? s.home.b : TOP) : onRug(t) ? kit.RUG : kit.FLOOR + 1;
    const x0 = g.position.x, z0 = g.position.z;
    hv.copy(l).applyAxisAngle(UP, g.rotation.y); const dx = t.x - g.position.x - hv.x, dz = t.z - g.position.z - hv.z;
    g.rotation.y += Math.max(-.25, Math.min(.25, (hv.z * dx - hv.x * dz) / (hv.x * hv.x + hv.z * hv.z + 9000) * .7));
    hv.copy(l).applyAxisAngle(UP, g.rotation.y); const R = desk ? D : FLOORS;
    g.position.x = Math.max(R.x0 + 60, Math.min(R.x1 - 60, t.x - hv.x)); g.position.z = Math.max(R.z0 + 60, Math.min(R.z1 - 60, t.z - hv.z)); kit.clearOf(s); kit.restack(s);
    slide.vx += (g.position.x - x0) * .3; slide.vz += (g.position.z - z0) * .3;
  }
  function crumple(s) {
    const pr = s.ball, b = pr.body; s.gone = true; s.grp.visible = false; s.grp.rotation.x = s.grp.rotation.z = 0;
    pr.obj.position.set(kit.bin.x, kit.FLOOR + kit.bin.h + 90, kit.bin.z); pr.obj.visible = true; b.off = false; PH.fromObj(b); b.v.set(0, -200, 0); b.w.set(4, 2, 5); PH.wake(b);
    kit.restack(); sfx('crumple'); toast('In the bin!' + (touch ? '' : ' · T brings it back'), 1800);
  }
  // scrolling while you hold something lifts it higher or brings it down
  cv.addEventListener('wheel', e => { const h = hand?.drag ? hand : slide; if (!h) return; e.preventDefault(); e.stopImmediatePropagation(); h.up = Math.max(0, Math.min(1100, h.up - e.deltaY * (e.deltaMode === 1 ? 33 : 1) * .55)); if (h === slide && ptr) slideMove(ptr); }, { capture: true, passive: false });
  // a faint ring on whatever is below the thing in your hand: that is where it will land
  const ring = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffe2b0, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); ring.rotation.x = -Math.PI / 2; ring.visible = false; scene.add(ring);
  function below(p) { let y = kit.FLOOR; for (const s of PH.solids) { if (s.a.y1 > p.y || s.a.y1 <= y) continue; hv.set(p.x, s.c.y, p.z).sub(s.c).applyQuaternion(s.qi); if (Math.abs(hv.x) <= s.h.x && Math.abs(hv.z) <= s.h.z) y = s.a.y1; } return y; }
  // where your hand wants the thing it holds
  const TABLE = { x0: kit.desk.x0, x1: kit.desk.x1, y0: TOP - 48, y1: TOP + 2, z0: kit.desk.z0, z1: kit.desk.z1 };
  const inBox = (q, a, m) => q.x > a.x0 - m && q.x < a.x1 + m && q.z > a.z0 - m && q.z < a.z1 + m;
  function crosses(p, q, a, m) { let t0 = 0, t1 = 1; for (const [o, d, lo, up] of [[p.x, q.x - p.x, a.x0 - m, a.x1 + m], [p.z, q.z - p.z, a.z0 - m, a.z1 + m]]) { if (Math.abs(d) < 1e-3) { if (o < lo || o > up) return false; continue; } const u = (lo - o) / d, v = (up - o) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } return t0 < t1; }
  // A hand goes round things, not into them: up and over the edge of the table, out from under it, over the rim of the bin.
  function route(b, at) {
    const p = b.p, r = Math.min(b.R, 95), T = TABLE, over = T.y1 + r * .8 + 20;
    if (p.y < T.y1 - 4) {
      if (inBox(p, T, r * .3) && p.y < T.y0 + 12) { if (at.y > T.y0 || !inBox(at, T, 0)) { at.set(p.x, Math.min(p.y + 40, T.y0 - r * .6), T.z1 + r + 60); return; } } // under the table: come out at the front first
      else if (at.y > T.y0 && crosses(p, at, T, r * .6)) { if (p.y < T.y1 + r * .4) at.set(p.x, over, Math.max(p.z, p.z > T.z1 - 5 ? T.z1 + r * .7 : p.z)); return; }
    } else if (inBox(p, T, r * .5)) {
      if (at.y < T.y0) { if (inBox(at, T, r)) at.z = T.z1 + r + 60; at.y = over; return; } // off the table before going down
    } else if (at.y > T.y0 && p.y < T.y1 + r * .4 && crosses(p, at, T, r * .4)) { at.set(p.x, over, p.z); return; }
    let top = -1e9;
    for (const s of PH.solids) { const a = s.a; if (a.y1 < p.y - r * .4 || a.y1 - p.y > 900 || a.y1 - a.y0 < 14 || a.x1 - a.x0 > 2400) continue; if (a.y0 > Math.max(p.y, at.y) + r) continue; if (crosses(p, at, a, inBox(p, a, r * .5) ? 0 : r * .5)) top = Math.max(top, a.y1); }
    if (top > -1e8) { const y = top + r * .6 + 22; if (p.y < y - r * .35 - 10) at.set(p.x, y + 10, p.z); else at.y = Math.max(at.y, y); }
  }
  function handAim(dt = 0) {
    setRay(ptr); const b = hand.b, d = b.drive, pen = hand.pr.pen, held = pen && !hand.drag, over = held && mode === 'pen' ? paperHit(ptr) : null, lift = (over ? 16 : hand.lift) + hand.up, o = ray.ray.origin, dir = ray.ray.direction;
    if (over) { hp2.copy(over.point); hn.copy(UP); touched = null; } else hp2.copy(touchPoint());
    if (touched?.bin) d.at.set(kit.bin.x, kit.FLOOR + kit.bin.h + Math.min(b.R, 90) + 45 + hand.up, kit.bin.z); // over the bin: let go and it drops in
    else if (hn.y > .5 && !over && dir.y < -.03) d.at.copy(dir).multiplyScalar(Math.max(260, (hp2.y + lift - o.y) / dir.y)).add(o); // stays under the pointer, however high you lift it
    else if (hn.y < .5 && touched && touched.a.y1 - hp2.y < 90 && touched.a.x1 - touched.a.x0 > 250) d.at.copy(hp2).addScaledVector(hn, -Math.min(b.R, 90) - 25).setY(touched.a.y1 + lift); // the front edge of a table or shelf means the top of it
    else { d.at.copy(hp2).addScaledVector(hn, lift); if (hn.y < .5) d.at.y = Math.max(d.at.y, kit.FLOOR + 60); }
    // things lean into the way they are carried
    hv.copy(UP).cross(b.v).multiplyScalar(0.00022); const a = Math.min(.7, hv.length()); if (a > .01) d.q.setFromAxisAngle(hv.normalize(), a).multiply(hand.q0); else d.q.copy(hand.q0);
    if (held && !touched?.bin) d.at.sub(hp2.copy(pen.tip).applyQuaternion(d.q)).add(hp2.copy(b.com).applyQuaternion(d.q)); // the point leads, the hand follows
    if (!over) route(b, d.at);
    // wedged behind something for half a second: let it through
    if (b.p.distanceTo(d.at) > 130 && b.v.length() < 90) hand.stuck += dt; else hand.stuck = Math.max(0, hand.stuck - dt * 2);
    if (hand.stuck > .5) b.ghost = true; else if (b.ghost && b.p.distanceTo(d.at) < 60) b.ghost = false;
    const y = below(b.p), h = b.p.y - y; ring.visible = !over && h > 45; if (ring.visible) { ring.position.set(b.p.x, y + 3.5, b.p.z); ring.scale.setScalar(Math.max(16, Math.min(60, b.R * .7)) * (1 + Math.min(1, h / 900) * .5)); ring.material.opacity = .5 * Math.min(1, (h - 45) / 120); }
  }
  function handTick(dt, now) {
    if (hand && !inkOn && ptr) handAim(dt); else ring.visible = false;
    for (const g of gliding) {
      g.k = Math.min(1, g.k + dt / g.dur); const k = g.k * g.k * (3 - 2 * g.k), o = g.pr.obj;
      o.position.lerpVectors(g.p0, g.p, k); o.position.y += Math.sin(Math.PI * k) * g.arc; o.quaternion.copy(g.q0).slerp(g.q, k);
      if (g.k >= 1) { gliding.delete(g); PH.fromObj(g.pr.body); g.end?.(); }
    }
    for (const s of kit.sheets) if (s.back != null) { s.back = Math.min(1, s.back + dt / (reduce ? .01 : .7)); const k = s.back * s.back * (3 - 2 * s.back); s.grp.position.x = s.from.p.x + (s.home.p.x - s.from.p.x) * k; s.grp.position.z = s.from.p.z + (s.home.p.z - s.from.p.z) * k; s.grp.rotation.y = s.from.r + (s.home.r - s.from.r) * k; if (s.back >= 1) s.back = null; kit.restack(); }
    PH.step(dt, now); watchThings(now, dt); thingsTick(dt); playTick(dt); solo.tick(dt, mode);
  }
  function chooseMarker(mk) {
    kit.board.markers.forEach(m => m.obj.position.copy(m.base)); kit.board.eraser.position.y = -640;
    if (mk) { pen = { color: mk.color, size: 8.5 }; mk.obj.position.y = mk.base.y + 30; }
    else { pen = { color: kit.board.bg, size: 60 }; kit.board.eraser.position.y = -610; }
    sfx('tick');
  }

  /* ---------- picking (the visualiser hands us every click first) ---------- */
  let hover = null, hoverXY = [0, 0], hoverEv = null, hitAt = null;
  function pick(e) {
    setRay(e);
    for (const h of ray.intersectObjects(scene.children, true)) {
      const o = h.object, m = o.material;
      if (o === scr.mesh) { hitAt = h.point; return targets.get(o); }
      if (o.userData.hit) { let on = true; for (let a = o.parent; a; a = a.parent) if (!a.visible) on = false; const act = on && targets.get(o); if (act && !(hand && act === hand.pr.act)) { hitAt = h.point; return act; } continue; }
      if (!o.visible || !m || m.visible === false || o.isLine || o.isPoints || m.isShadowMaterial || o === kit.neon) continue;
      let hidden = false; for (let a = o.parent; a; a = a.parent) if (!a.visible) { hidden = true; break; }
      if (hidden || (m.transparent && m.opacity < 0.3)) continue;
      const act = targets.get(o); if (act) { if (hand && act === hand.pr.act) continue; hitAt = h.point; return act; }
      hitAt = h.point; if (partOf(o)) return PRODUCT;
      return inside ? (hitAt.x < kit.WX - 5 ? DOOR : null) : hitAt.x > kit.WX + 45 ? DOOR : null; // through the glass: anything over there means going there
    }
    return null;
  }
  const PRODUCT = { kind: 'product', get name() { return productNear() ? 'Click a part for details' : 'PULSYNC · click to look closer'; } };
  const INSTR = { guitar: 1, amp: 1, pedal: 1 }, PLAYS = { violin: 1, cello: 1, uke: 1, cajon: 1, glock: 1 };
  window.__pvPick = e => {
    if (performance.now() - letGoAt < 500) return true; // that click was the hand letting go
    if (e.button === 2) { back(); return true; }
    if (e.button !== 0 || walk) return true;
    if (mode === 'screen' || mode === 'flying' || mode === 'leaving' || mode === 'held' || mode === 'keys' || mode === 'laptop' || mode === 'strings' || mode === 'solo') return true;
    const t = pick(e);
    if (mode === 'pen') { if (t?.kind === 'pen') pickPen(t.pen); else if (!hand && t?.kind === 'prop') useProp(t.prop); else if (!hand && t?.kind === 'pot') potClick(); else if (!hand && t?.kind === 'doc') openDoc(t.doc); return true; }
    if (mode === 'drums') { if (t?.ins?.kind === 'drum') solo.drum(t.ins, hitAt.clone()); return true; }
    if (mode === 'board') { if (t?.kind === 'marker') chooseMarker(t.mk); else if (t?.kind === 'eraser') chooseMarker(null); return true; }
    if (mode === 'guitar') { if (t && INSTR[t.kind]) playIns(t.ins); return true; }
    if (mode === 'art') { if (t?.kind === 'art') pullArt(); return true; }
    if (mode === 'window') { if (t?.kind === 'window') slideWindow(); else if (t?.kind === 'blinds') roomThing(t); return true; }
    if (t === LEAF && inside && (mode === 'mic' || mode === 'room')) { leaf(); return true; } if (t?.kind === 'ears' && inside && (mode === 'mic' || mode === 'room')) { wear(); return true; }
    if (mode === 'mic') { if (t?.kind === 'mic') tk.record(); else if (t?.kind === 'screen') { if (touch) toScreen(); else { reach(true); const el = document.elementFromPoint(e.clientX, e.clientY); if (el?.closest('#dock')) el.click(); } } return true; } // (a click quicker than the pointer: it is passed on)
    if (!t) return false;
    if (t === DOOR || t === LEAF) { pass(!inside); return true; }
    const there = hitAt.x > SIDE; if (there !== inside && t.kind !== 'mic') { pass(there, there ? null : DOORWAY, 'room', () => act(t)); return true; } // through the door first
    if (t.kind === 'product' && productNear()) return false;
    act(t); return true;
  };
  function act(t) {
    if (t.kind === 'product') zoomProduct();
    else if (t.kind === 'mic') toMic();
    else if (t.kind === 'ears') wear();
    else if (t.kind === 'note') toPanel(BO.note.mesh, 264, 352);
    else if (t.kind === 'screen') toScreen();
    else if (t.kind === 'doc') openDoc(t.doc);
    else if (t.kind === 'drum') toDrums();
    else if (t.kind === 'keys') toKeys();
    else if (t.kind === 'guitar') toGuitar();
    else if (t.kind === 'amp' || t.kind === 'pedal') playIns(t.ins);
    else if (t.kind === 'lamp') toggleLamp();
    else if (t.kind === 'board' || t.kind === 'marker' || t.kind === 'eraser') toBoard();
    else if (t.kind === 'scrap') pickPen(kit.pens[0]);
    else if (t.kind === 'pen') pickPen(t.pen);
    else if (t.kind === 'prop') useProp(t.prop);
    else if (t.kind === 'pot') potClick();
    else if (t.kind === 'sheet') pickPen(kit.pens[0]);
    else if (solo.kinds[t.kind]) solo.open(t.kind);
    else if (PLAYS[t.kind]) playIns(t.ins, t.n);
    else if (t.kind === 'switch') { setLights(!lightsOn); sfx('click'); toast(lightsOn ? 'Lights on' : 'Lights off', 900); }
    else if (t.kind === 'laptop') openReader();
    else if (t.kind === 'window') toWindow();
    else if (t.kind === 'art') toArt();
    else roomThing(t);
  }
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
    let W = 1200;
    for (; W < 2240; W += 120) { dock.style.setProperty('width', W + 'px', 'important'); dock.style.setProperty('height', 'auto', 'important'); if (dock.scrollHeight <= W / 2 + 4) break; }
    DW = W; DH = W / 2; dock.style.setProperty('width', DW + 'px', 'important'); dock.style.setProperty('height', DH + 'px', 'important');
  }
  const corners = s => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => new THREE.Vector3(x * s.w / 2, y * s.h / 2, 0)); let scrPts = corners(scr);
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
    const q = screenQuad(scr.mesh, scrPts);
    const show = !!q && mode !== 'held';
    if (show !== dockShown) { dockShown = show; document.body.classList.toggle('dockon', show); }
    if (show && !(mode === 'screen' && narrow.matches)) dock.style.transform = rectToQuad(DW, DH, q);
  }
  let screenBack = null, screenFrom = 'room'; const NEAR = camera.near;
  const roundMic = () => screenFrom === 'mic' ? [] : at3([[[5060, 900, 1150], [4780, 860, -738]]]); // in the recording room: past the stool and the microphone; from behind the microphone straight on
  function screenView() {
    const t = Math.tan(camera.fov * Math.PI / 360);
    const d = Math.max((scr.h / 2) / t, (scr.w / 2) / (t * camera.aspect)) * 1.08;
    return [new THREE.Vector3(scr.x, scr.y, scr.z + d), new THREE.Vector3(scr.x, scr.y, scr.z)];
  }
  function toScreen() {
    if (mode !== 'room' && mode !== 'mic') return;
    P.closeInfo(); tip.style.opacity = 0; screenBack = here(); screenFrom = mode; controls.maxDistance = 4200;
    const v = screenView(); (f => inside ? stroll([...roundMic(), v], f) : (setMode('flying'), walkTo(...v, 0.9, f)))(() => { setMode('screen'); controls.enabled = false; document.body.classList.add('onscreen'); fitDock(true); setTimeout(() => $('#play')?.focus({ preventScroll: true }), 50); });
  }
  function toRoom() {
    if (mode !== 'screen') return;
    document.body.classList.remove('onscreen'); setMode('flying'); fitDock(true);
    const [p, t] = screenBack || roomHome();
    const there = () => { setMode(screenFrom); controls.maxDistance = FARTHEST; }; if (inside) stroll([...roundMic().reverse(), [p, t]], there); else walkTo(p, t, 0.9, there);
  }
  dock.addEventListener('contextmenu', e => { if ((mode === 'screen' || mode === 'mic') && !e.target.closest('input,textarea')) { e.preventDefault(); mode === 'mic' ? back() : toRoom(); } });
  backBtn.onclick = toRoom; backT.onclick = back;
  sr.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const k = b.dataset.go, need = ['record', 'leaf', 'ears'].includes(k) ? true : ['screen', 'lights', 'tidy', 'back', 'booth'].includes(k) ? inside : false;
    const now = () => { if (need !== inside && k !== 'record') pass(need, need ? null : DOORWAY, 'room', () => goThere(k)); else goThere(k); };
    const once = (n = 0) => { if (mode === 'room' && !walk) return now(); if (!walk && mode !== 'flying') back(); if (n < 60) setTimeout(once, 90, n + 1); }; // from a close-up: step back first
    if ({ art: 'art', window: 'window', record: 'mic' }[k] === mode || need === inside && ['lamp', 'lights', 'blinds', 'tidy', 'back'].includes(k)) goThere(k); else once();
  });
  function goThere(k) {
    ({ booth: () => { if (mode === 'room') pass(!inside); }, leaf: () => leaf(), ears: () => wear(), record: () => { if (mode === 'mic') tk.record(); else if (mode === 'room') toMic(true); }, screen: toScreen, product: zoomProduct, drums: toDrums, keys: toKeys, guitar: toGuitar, board: toBoard, art: () => { if (mode === 'art') pullArt(); else if (mode === 'room' && !walk) toArt(); }, window: () => { if (mode === 'window') slideWindow(); else if (mode === 'room' && !walk) toWindow(); }, lamp: toggleLamp, lights: () => { setLights(!lightsOn); sfx('click'); }, read: openReader, blinds: () => { audio(); toggleBlinds(); }, tidy, back })[k]?.(); const ins = kit.instruments.find(i => PLAYS[i.kind] && i.kind === k); if (ins) playIns(ins); else if (solo.kinds[k] && mode === 'room' && !walk) solo.open(k);
  }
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
    if (inside) { walk = null; return pass(false, null, 'room', leave); } // out of the recording room first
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
    const o = { p: r(camera.position), t: r(controls.target), fov: camera.fov, lights: lightsOn, lamp: kit.lamp.on, bar: P.bar(), playing: P.state().playing }; try { sessionStorage.setItem('studio-quiet', o.playing ? '' : '1'); } catch (e) { } // (paused in here, it stays quiet out there)
    letGo(); o.things = { win: kit.sash.k, art: kit.art.sheets.map(s => s.k), blinds: kit.blinds.k, drawers: kit.drawers.map(d => d.open ? 1 : 0), candles: kit.candles.map(c => c.lit ? 1 : 0), chair: kit.chair.rotation.y, props: kit.props.map(q => [...q.obj.position.toArray(), ...q.obj.quaternion.toArray()].map(x => +x.toFixed(4))), sheets: kit.sheets.map(q => [kit.sheetIds.indexOf(q), q.grp.position.x, q.y0, q.grp.position.z, q.grp.rotation.y, q.gone ? 1 : 0].map(x => +x.toFixed(4))) };
    standStill(); P.sleep(1.25); gone = true; return o; // (it dies away while you walk out)
  };
  // preloaded by the corridor: wait at the end of its walk, asleep, until you come in
  function toHome() { const [p, t] = roomHome(); camera.position.copy(p); controls.target.copy(t); setFov(roomFov()); camera.lookAt(t); }
  let gone = false;
  function hold() {
    gone = false;
    if (lap) { lap = null; duck(1); page()?.close(); }
    walk = null; hist.length = 0; document.body.classList.remove('onscreen');
    letGo();
    controls.maxDistance = FARTHEST; setZone(false); BO.door.rotation.y = doorTo = AJAR; ears = false; listen(); toHome();
    P.closeInfo(); setMode('held'); controls.enabled = false; P.sleep(); drawOnce = 2;
  }
  function enter(bar) {
    if (mode !== 'held') return;
    P.wake(bar); toHome(); setMode('room');
  }
  // Out of sight, out of hearing: the music rests while the tab is hidden and joins in again when you come back (Year 1 does the same)
  let dozing = false;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (!P.asleep()) { dozing = true; P.sleep(.08); } }
    else if (dozing) { dozing = false; if (mode !== 'held' && !gone) P.wake(); }
  });
  // While held nothing is drawn: the canvas keeps its last picture and the corridor has the graphics card to itself.
  let begun = false;
  window.__pvSkip = () => { if (!begun || reading() || gone) return true; if (mode !== 'held') return false; if (drawOnce > 0) { drawOnce--; return false; } return true; };
  async function build() {
    if (!par) return; const seen = new Set(), list = [], made = [];
    scene.traverse(o => { const ms = [].concat(o.material || []); if (ms.some(m => !seen.has(m))) { ms.forEach(m => seen.add(m)); list.push(o); } });
    for (let i = 0; i < list.length; i += 6) { scene.traverse = f => list.slice(i, i + 6).forEach(f); made.push(...order(() => renderer.compile(scene, camera))); delete scene.traverse; await breathe(); }
    await built(made); seen.forEach(again);
  }
  // One lighting for everything, so once these are there no switch ever makes the room stop; drawn once while nobody is looking
  async function warm() {
    await build(); const seen = new Set(); scene.traverse(o => { for (const m of [].concat(o.material || [])) for (const t of Object.values(m)) if (t?.isTexture && t.image && !t.isCubeTexture && !t.isVideoTexture) seen.add(t); });
    for (const t of seen) if (!begun && t.image.complete !== false) { try { renderer.initTexture(t); } catch (e) { } await breathe(); }
    // everything is drawn a handful at a time and out of sight (that is when the shapes go to the graphics card), then once as it is
    const all = [], eye = camera.clone(), tiny = new THREE.WebGLRenderTarget(8, 8, { encoding: renderer.outputEncoding }); eye.layers.set(5); scene.traverse(o => { if (o.isLight) o.layers.enable(5); else if (o.isMesh) all.push([o, o.frustumCulled]); });
    for (let i = 0; i < all.length && !begun; i += 40) {
      const some = all.slice(i, i + 40); some.forEach(([o]) => { o.layers.enable(5); o.frustumCulled = false; }); renderer.setRenderTarget(tiny); try { renderer.shadowMap.needsUpdate = true; renderer.render(scene, eye); } catch (e) { } renderer.setRenderTarget(null); some.forEach(([o, c]) => { o.layers.disable(5); o.frustumCulled = c; }); await breathe();
    }
    tiny.dispose(); renderer.shadowMap.needsUpdate = true; if (begun) return; try { renderer.render(scene, camera); } catch (e) { } await new Promise(r => setTimeout(r, 60));
  }

  /* ---------- per frame ---------- */
  let ledAt = 0, top = 2; // top: the voice you hear most right now, it colours the room
  const beatC = new THREE.Color(), LO = at3([[[-3000, -700, -600], [3500, -700, -700]]])[0], HI = at3([[[3000, 2600, 3100], [6100, 1900, 2500]]])[0], d0 = new THREE.Vector3(); // how far you can pan, in each of the two rooms
  // Turning or backing away never takes you through a wall or into the furniture: the view comes closer instead, and goes back
  // out by itself once there is room again. (rad: how far away you asked to be; held: how far away you were put last frame)
  const BB = sh.BOOTH, ROOMS = [{ a: [-kit.WX + 150, kit.FLOOR + 260, WZ + 150], b: [kit.WX - 150, kit.CEIL - 300, kit.FZ - 150] }, { a: [BB.x0 + 130, kit.FLOOR + 260, BB.z0 + 130], b: [BB.x1 - 130, BB.top - 160, BB.z1 - 130] }], cd = new THREE.Vector3(); let rad = 0, held = 0;
  const bulky = PH.solids.filter(s => !s.bin && s.a.x1 - s.a.x0 > 160 && s.a.y1 - s.a.y0 > 160 && s.a.z1 - s.a.z0 > 120);
  function keepIn(dt) {
    if (walk || (mode !== 'room' && mode !== 'pen')) { held = 0; return; }
    const IN = ROOMS[inside ? 1 : 0], T = controls.target, now = cd.copy(camera.position).sub(T).length(); if (now < 1) return; cd.multiplyScalar(1 / now);
    if (!held) rad = now; else if (now < held * .9995) rad = now; else if (now > held * 1.0005) rad = Math.min(FARTHEST, rad * now / held);
    let far = 1e9; for (let i = 0; i < 3; i++) { const d = cd.getComponent(i), o = T.getComponent(i); if (d > 1e-5) far = Math.min(far, (IN.b[i] - o) / d); else if (d < -1e-5) far = Math.min(far, (IN.a[i] - o) / d); } far = Math.max(130, far);
    for (let n = 0, r = Math.min(rad, far), again = true; again && n < 4; n++) { again = false; for (const { a } of bulky) { // standing inside something big: come out on the near side
      const x = T.x + cd.x * r, y = T.y + cd.y * r, z = T.z + cd.z * r, m = 70; if (x < a.x0 - m || x > a.x1 + m || y < a.y0 - m || y > a.y1 + m || z < a.z0 - m || z > a.z1 + m) continue;
      let t0 = 0; for (const [o, d, l, h] of [[T.x, cd.x, a.x0 - m, a.x1 + m], [T.y, cd.y, a.y0 - m, a.y1 + m], [T.z, cd.z, a.z0 - m, a.z1 + m]]) if (Math.abs(d) > 1e-5) t0 = Math.max(t0, Math.min((l - o) / d, (h - o) / d)); if (t0 > 130 && t0 < r) { r = far = t0; again = true; } } }
    let r = Math.min(rad, far); if (held && r > held) r = Math.min(r, now > held * 1.0005 ? now : held + (r - held) * (1 - Math.exp(-dt * 5))); held = r; if (Math.abs(r - now) > .01) camera.position.copy(T).addScaledVector(cd, r);
  }
  let copyScreen = () => { }; let feet = null; import('../../js/foley.js').then(m => { feet = m.foley(() => { const a = AU && P.audio?.(); return a && a.ac.state === 'running' && !a.muted() ? { c: a.ac, to: a.master } : null; }); }).catch(() => { });
  let tickAt = 0;
  window.__pvTick = (dt, now) => {
    if (scene.background !== BG) scene.background = BG; // readTheme() replaces it on theme changes
    const g = P.grid(); if (g) g.visible = false;
    applyShell(); shade(now); tune(now - tickAt); tickAt = now;
    const st = P.state();
    const maxF = Math.max(...st.flash); st.flash.forEach((f, i) => { if (f > 0.35 && f >= st.flash[top] - 0.02) top = i; });
    topLeds.forEach((L, i) => L.set(reduce ? 0.45 : 0.22 + 1.2 * st.flash[i] ** 1.3));
    leds.forEach((set, i) => set(0.22 + (reduce ? 0.2 : 1.25) * st.flash[i] ** 1.5));
    if (now - ledAt > 1 / 30) { ledAt = now; kit.drawLeds(reduce ? [0.3, 0.2, 0.2, 0.2] : st.flash, now); }
    const dim = DIM + (1 - DIM) * roomK; glow.intensity = (0.55 + (st.playing ? 0.12 : 0) + maxF * 0.15) * dim; beatC.set(VOICES[top].col).convertSRGBToLinear(); beatL.color.lerp(beatC, Math.min(1, dt * 14)); beatL.intensity = (reduce ? 0.35 : 0.2 + 0.95 * maxF) * dim;
    const want = lightsOn ? 1 : 0; if (roomK !== want) { const k = roomK + (want - roomK) * (1 - Math.exp(-dt * 4.5)); roomTo(Math.abs(want - k) < .004 ? want : k); }
    sh.set(roomK, dim, beatL.color, (reduce ? .25 : .12 + .9 * maxF) * dim); { const b = beatL.color, q = reduce ? .05 : .03 + .14 * maxF; kit.spill.color.setRGB(.05 + .35 * roomK + b.r * q, .037 + .248 * roomK + b.g * q, .027 + .148 * roomK + b.b * q); }
    kit.neonMat.opacity = reduce ? 0.9 : 0.72 + 0.28 * maxF + (st.playing ? 0 : 0.1 * Math.sin(now * 2.2));
    neonLight.intensity = (0.35 + 0.5 * maxF) * dim;
    kit.pane.value = reduce ? 0 : now % 3600; const lit = [kit.candles[0].lit || kit.candles[1].lit, kit.candles[2].lit, kit.candles[3].lit];
    candleL.forEach((l, i) => { const f = !lit[i] ? 0 : reduce ? 1 : 0.85 + 0.1 * Math.sin(now * 9 + l.userData.ph) + 0.06 * Math.sin(now * 23 + i); l.intensity = 0.75 * f; });
    if (!reduce) kit.candles.forEach((c, i) => { const s = 0.9 + 0.12 * Math.sin(now * 11 + i * 2) + 0.05 * Math.sin(now * 29 + i); c.flame.scale.set(c.base.x * (2 - s), c.base.y * s, c.base.z * (2 - s)); });
    if (!reduce) kit.speakers.forEach(s => { const k = Math.max(maxF * 0.6, st.flash[2]); s.cab.scale.setScalar(1 + k * 0.03); s.woofer.position.z = 141 + k * 18; s.woofer.scale.set(1 + k * .06, 1 + k * .06, 1); s.led.set(0.18 + k * 1.3, VOICES[top].col); });
    kit.instruments.forEach(ins => { // instruments jolt when their voice fires, or when you play them
      const f = Math.max(ins.voice != null ? st.flash[ins.voice] : 0, ins.kick || 0); ins.kick = Math.max(0, (ins.kick || 0) - dt * 5);
      if (!ins.base) ins.base = ins.obj.scale.clone();
      if (ins.move) { ins.ring = Math.max(f, (ins.ring || 0) * Math.exp(-dt * 1.5)); if (!reduce) ins.move(ins.voice != null ? f : ins.ring, now); }
      else if (!reduce && ins !== play?.ins) ins.obj.scale.copy(ins.base).multiplyScalar(1 + f * (ins.kind === 'keys' ? 0.004 : 0.035));
    });
    keyHi.forEach(h => { h.k = Math.max(0, h.k - dt * 3); h.m.material.opacity = h.k * 0.7; });
    belaFlash = Math.max(0, belaFlash - dt * .8); kit.belaLeds.forEach((m, i) => { const b = i === 0 ? (now % 1.2 < .09 || (now % 1.2 > .22 && now % 1.2 < .31) ? 1 : .12) : i === 1 ? (st.playing && Math.sin(now * 37 + Math.sin(now * 11) * 4) > .2 ? .9 : .1) : .1; m.material.color.setRGB(.02, .12, 1).multiplyScalar(reduce ? .6 : Math.max(b, belaFlash > 0 && Math.floor(now * 14) % 4 === i ? 1.6 : 0)); });
    lapTick(dt);
    if (walk) {
      walk.k = Math.min(1, walk.k + dt / walk.dur);
      const k = walk.k < 0.5 ? 2 * walk.k * walk.k : 1 - Math.pow(-2 * walk.k + 2, 2) / 2;
      if (walk.path) { const u = walk.path[0].getUtoTmapping(k); walk.path[0].getPoint(u, camera.position); walk.path[1].getPoint(u, controls.target); if (walk.into != null && camera.position.x > SIDE === walk.into) setZone(walk.into); }
      else { camera.position.lerpVectors(walk.fp, walk.tp, k); controls.target.lerpVectors(walk.ft, walk.tt, k); }
      if (walk.bob) camera.position.y += Math.abs(Math.sin(walk.k * Math.PI * 4)) * 14 * Math.sin(walk.k * Math.PI);
      setFov(walk.f0 + (walk.f1 - walk.f0) * k);
      camera.lookAt(controls.target);
      if (walk.k >= 1) { const w = walk; walk = null; controls.enabled = ctlOn(); w.after?.(); }
    }
    if (feet) feet.walk(dt, walk ? camera.position.x : NaN, walk ? camera.position.z : 0, 'wood', inside ? .1 : .16, inside ? 900 : 0); // (carpet in the recording room)
    if (mode === 'room' && !walk) { const z = inside ? 1 : 0; d0.copy(controls.target).clamp(LO[z], HI[z]).sub(controls.target); if (d0.lengthSq() > 0) { controls.target.add(d0); camera.position.add(d0); } }
    keepIn(dt);
    document.body.classList.toggle('nearprod', mode === 'room' && !walk && productNear());
    const tipMode = mode === 'room' || mode === 'mic' || mode === 'window' || mode === 'art' || mode === 'drums' || mode === 'board' || mode === 'guitar' || mode === 'pen'; const onKeys = mode === 'strings' || mode === 'solo'; if (!tipMode && !onKeys) hover = null;
    if (onKeys) hoverEv = null;
    if (hoverEv && tipMode && !walk) {
      const t = pick(hoverEv); hoverEv = null;
      if (mode === 'mic' && !touch) reach(t?.kind === 'screen'); const show = mode === 'room' ? t : mode === 'window' ? (t?.kind === 'window' || t?.kind === 'blinds' ? t : null) : mode === 'art' ? (t?.kind === 'art' ? t : null) : mode === 'mic' ? (t?.kind === 'mic' ? { name: tk.busy() ? 'Stop' : tk.get() ? 'Record again' : 'Record' } : t?.kind === 'screen' && touch ? t : null) : mode === 'drums' ? (t?.ins?.kind === 'drum' ? t : null) : mode === 'guitar' ? (t && INSTR[t.kind] ? t : null) : mode === 'pen' ? (t && (t.kind === 'pen' || !hand && ['prop', 'pot', 'doc', 'sheet'].includes(t.kind)) ? t : null) : (t?.kind === 'marker' || t?.kind === 'eraser' ? t : null);
      if (show?.name !== hover?.name) { hover = show; cv.style.cursor = show ? 'pointer' : ''; }
    }
    if (mode === 'keys') cv.style.cursor = 'pointer';
    if (hover && (tipMode || onKeys) && !walk) {
      if (tip.textContent !== hover.name) tip.textContent = hover.name;
      const hw = tip.offsetWidth / 2 + 8; tip.style.left = Math.min(stage.clientWidth - hw, Math.max(hw, hoverXY[0])) + 'px'; tip.style.top = Math.max(tip.offsetHeight + 30, hoverXY[1]) + 'px'; tip.style.opacity = 1;
    } else tip.style.opacity = 0;
    for (const d of kit.sheets) {
      if (docOpen === d) continue;
      const lift = d.id && mode === 'room' && !slide && hover?.doc === d;
      const held = slide?.s === d ? slide : null, R = d.grp.rotation;
      d.grp.position.y += ((held ? (held.bin ? kit.FLOOR + kit.bin.h + 110 : d.y0 + 42 + held.up) : lift ? d.y0 + 18 : d.y0) - d.grp.position.y) * Math.min(1, dt * (held ? 20 : 10));
      if (held) { held.vx *= Math.exp(-dt * 9); held.vz *= Math.exp(-dt * 9); const c = Math.cos(R.y), n = Math.sin(R.y), m = v => Math.max(-.3, Math.min(.3, v)), fx = held.vx * c - held.vz * n, fz = held.vx * n + held.vz * c; R.x += (m(-fz * .012) + .05 - R.x) * Math.min(1, dt * 14); R.z += (m(fx * .012) - R.z) * Math.min(1, dt * 14); }
      else if (R.x || R.z) { const k = Math.exp(-dt * 12); R.x *= k; R.z *= k; if (Math.abs(R.x) + Math.abs(R.z) < 1e-3) R.x = R.z = 0; }
      if (d.id) d.sheet.material.emissiveIntensity = lift ? 0.25 : 0.05;
    }
    handTick(dt, now); tk.tick(); desk.tick(now); doorTick(dt); winTick(dt, now); artTick(dt, st.flash);
    if (mode === 'screen') { const [p, t] = screenView(); camera.position.copy(p); controls.target.copy(t); camera.lookAt(t); }
    { const n = mode === 'screen' && inside ? Math.max(NEAR, camera.position.z - scr.z - 820) : NEAR; if (Math.abs(camera.near - n) > .5) { camera.near = n; camera.updateProjectionMatrix(); } } // from far off (a narrow window) the microphone would stand before the screen
    if (now - fitAt > 1) { fitAt = now; fitDock(); }
    camera.updateMatrixWorld(); placeDock(); lapPlace(); copyScreen(now);
  };

  /* ---------- your own sound (studio-take.js) ---------- */
  tk = window.__take = window.PulsyncTake({ P, audio, toast, touch, reduce, duck, toBar: () => { desk.page('song'); if (mode === 'mic' && touch) toScreen(); }, onTake: () => { if (mode === 'screen' || mode === 'mic') desk.page('song'); }, onLevel: k => { micTo = k; }, onState(s) { if (s === 'count') { doorTo = 0; audio(); if (!worn && !ears) wear(true); else listen(); } hover = null; } });
  const desk = window.PulsyncDesk({ P, tk, touch, narrow, record: () => { if (inside && (mode === 'mic' || mode === 'screen')) tk.record(); else sr.querySelector('[data-go=record]').click(); }, relayout: () => fitDock(true) });
  // the screen of the room you are not in, seen through the glass: a copy of this one, step by step
  const mirror = window.PulsyncMirror(dock, kit.screenCv); PICTURE.toneMapped = false; let mirrored = false;
  window.__pvScreen = () => { mirror.draw(true); return { img: kit.screenCv, cols: mirror.cols() }; };
  copyScreen = now => { if (mode === 'held' || mode === 'leaving' || mode === 'screen' && !inside) return; if (mirror.tick(now, !walk || !mirrored)) { mirrored = true; kit.stex.needsUpdate = true; } };
  addEventListener('keydown', e => { // L: the room lights, from anywhere but the control screen
    if (e.key.toLowerCase() !== 'l' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,textarea,select') || !['room', 'mic', 'window', 'art', 'drums', 'guitar', 'board'].includes(mode)) return; e.preventDefault(); setLights(!lightsOn); sfx('click'); toast(lightsOn ? 'Lights on' : 'Lights off', 900);
  });
  addEventListener('keydown', e => { if ((mode === 'mic' || mode === 'screen' && inside) && e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) tk.record(); } }, true);

  /* ---------- entrance ---------- */
  // ?hold=1: preloaded by the corridor, wait at the door for 'enter'.
  // ?arrive=1: you walked in through the corridor door, whose camera stopped exactly on the home view.
  // Otherwise: start in the studio's own doorway and walk to the desk.
  if (params.has('arrive') || params.has('hold')) toHome();
  else { setFov(roomFov()); camera.position.set(0, 900, kit.FZ + 500); controls.target.set(0, 500, 0); }
  camera.lookAt(controls.target); controls.enabled = false;
  setMode('flying');
  const begin = async () => {
    window.dispatchEvent(new Event('pv-room-ready'));
    const ready = () => requestAnimationFrame(() => requestAnimationFrame(() => post({ pulsyncRoom: 'ready' })));
    if (params.has('hold')) { hold(); warm().then(() => { begun = window.__pvBegun = true; drawOnce = 2; ready(); }); return; }
    await build(); begun = window.__pvBegun = true; ready();
    const [hp, ht] = roomHome();
    const settle = () => setMode('room');
    if (params.has('arrive')) settle();
    else walkTo(hp, ht, 2.6, settle, true, roomFov());
  };
  Promise.race([modelReady, new Promise(r => setTimeout(r, 6000))]).then(begin);
})();
