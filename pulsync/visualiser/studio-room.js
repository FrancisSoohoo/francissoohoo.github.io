/* PULSYNC studio: the room the corridor door opens into. Loaded only with ?room=1.
   The set itself comes from room-kit.js (shared with the corridor, so it is the same room you saw
   through the door). This file adds the lights, the live screen and the controls:
   left click enters (the model zooms in, the screen takes the controls, a document opens, an
   instrument plays its PULSYNC voice); right click goes back to where you were; R resets. */
(() => {
  const P = window.__pv; if (!P || !window.buildPulsyncRoom) return;
  const { THREE, scene, camera, controls, cv, stage, VOICES, S, reduce } = P;
  const $ = s => document.querySelector(s);
  const inFrame = window.parent !== window;
  const params = new URLSearchParams(location.search);

  /* ---------- page chrome ---------- */
  document.body.classList.add('roomview');
  const css = document.createElement('style');
  css.textContent = `
body.roomview{grid-template-rows:minmax(0,1fr)}
body.roomview #stage{position:fixed;inset:0;height:auto!important;background:#07080b}
body.roomview #dock{display:none}
body.roomview .brand,body.roomview .hint{display:none}
#roomHint{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:center;font:500 13px Inter,sans-serif;color:#a9adb6;pointer-events:none;max-width:calc(100% - 24px);text-align:center;text-shadow:0 1px 8px #000}
#roomHint button{pointer-events:auto;height:32px;padding:0 12px;border-radius:8px;border:1px solid #3a3d46;background:rgba(14,15,19,.8);color:#eceef2}
#roomHint button:hover{background:#eceef2;color:#0b0c10}
#roomHint kbd{font:600 12px Inter,sans-serif;padding:1px 6px;border:1px solid #4a4d56;border-radius:4px;color:#eceef2}
#roomBack{display:none;position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:6;height:34px;padding:0 14px;border-radius:8px;border:1px solid #3a3d46;background:#0e0f13;color:#eceef2}
#roomTip{position:absolute;left:0;top:0;pointer-events:none;font:600 13px Inter,sans-serif;padding:5px 9px;border-radius:7px;background:#eceef2;color:#0b0c10;white-space:nowrap;opacity:0;transition:opacity .15s;transform:translate(-50%,-140%)}
#roomToast{position:absolute;left:50%;top:56px;transform:translate(-50%,-6px);pointer-events:none;font:600 14px Inter,sans-serif;padding:8px 14px;border-radius:9px;background:rgba(14,15,19,.9);border:1px solid #3a3d46;color:#eceef2;opacity:0;transition:opacity .25s,transform .25s}
#roomToast.on{opacity:1;transform:translate(-50%,0)}
body.roomview.onscreen #roomBack{display:block}
body.roomview.onscreen #dock{display:grid;position:fixed;z-index:5;overflow:auto;border:0;border-radius:6px;max-height:none;background:rgba(12,13,17,.985);box-shadow:0 0 0 1px #24262d,0 0 60px rgba(120,140,255,.12)}
body.roomview.onscreen #roomHint,body.roomview.onscreen .tools,body.roomview.onscreen #info,body.roomview.onscreen #roomTip{display:none}
@media(max-width:760px){#roomHint{bottom:150px}#roomHint span{display:none}body.roomview.onscreen #dock{left:6px!important;right:6px;width:auto!important;top:52px!important;height:calc(100% - 60px)!important}}`;
  document.head.appendChild(css);
  const hint = document.createElement('div'); hint.id = 'roomHint';
  hint.innerHTML = '<span>Click to go in · right-click to go back · <kbd>R</kbd> reset · click the screen to play</span><button type="button" id="roomScreen">Open the control screen</button>';
  stage.appendChild(hint);
  const tip = document.createElement('div'); tip.id = 'roomTip'; stage.appendChild(tip);
  const toastEl = document.createElement('div'); toastEl.id = 'roomToast'; toastEl.setAttribute('role', 'status'); stage.appendChild(toastEl);
  let toastT = 0; const toast = t => { toastEl.textContent = t; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 1800); };
  const backBtn = document.createElement('button'); backBtn.id = 'roomBack'; backBtn.type = 'button'; backBtn.textContent = '← Back to the studio  (Esc or right-click)';
  document.body.appendChild(backBtn);

  /* ---------- the set ---------- */
  const BG = new THREE.Color(0x07080b);
  scene.background = BG; scene.fog = new THREE.Fog(0x07080b, 4200, 10000);
  controls.maxDistance = 3000;
  const kit = window.buildPulsyncRoom(THREE, { pattern: () => S.pattern.map(r => r.map(Number)), colors: VOICES.map(v => v.col), media: '../media/', frontWall: true });
  scene.add(kit.group);
  const { screen, SCREEN: SC } = kit;
  document.fonts?.load("700 80px 'Space Grotesk'").then(() => kit.redraw()).catch(() => {});

  /* ---------- lights: dim room, the model lit from above, colour washes on each hit ---------- */
  scene.traverse(o => {
    if (o.isHemisphereLight) o.intensity = 0.38;
    else if (o.isDirectionalLight) o.intensity = o.castShadow ? 0.85 : 0.16;
  });
  const wash = VOICES.map((v, i) => { const l = new THREE.PointLight(v.col, 0, 5200, 1.2); l.position.set(-2400 + i * 1600, 1800, -1900); scene.add(l); return l; });
  const moon = new THREE.PointLight(0x6d7fc9, 0.35, 5200, 1.2); moon.position.set(-kit.WX + 500, 1400, -1400); scene.add(moon);
  const neonLight = new THREE.PointLight(0xffffff, 0.4, 2600, 1.4); neonLight.position.set(0, 2400, kit.WZ + 350); scene.add(neonLight);
  const glow = new THREE.PointLight(0x6d7cff, 0.5, 3800, 1.4); glow.position.set(0, SC.y, SC.z + 600); scene.add(glow);
  const kitLight = new THREE.PointLight(0xffc89a, 0.45, 2400, 1.5); kitLight.position.set(1900, 900, -1100); scene.add(kitLight);
  const lampLight = new THREE.SpotLight(0xffd9a8, 1.1, 2600, 0.75, 0.6, 1.3);
  lampLight.castShadow = true; lampLight.shadow.mapSize.set(1024, 1024); lampLight.shadow.bias = -0.0008; lampLight.shadow.camera.near = 50; lampLight.shadow.camera.far = 2600;
  kit.group.updateMatrixWorld(true); kit.lamp.head.getWorldPosition(lampLight.position); lampLight.target.position.copy(kit.lamp.aim);
  scene.add(lampLight, lampLight.target);

  /* ---------- targets ---------- */
  const PRODUCT_T = new THREE.Vector3(0, 175, 0);
  const targets = new Map(); // mesh -> what a click does
  targets.set(screen, { kind: 'screen', name: 'Control screen' });
  kit.docs.forEach(d => d.parts.forEach(p => targets.set(p, { kind: 'doc', name: d.title, doc: d })));
  kit.instruments.forEach(ins => ins.obj.traverse(o => { if (o.isMesh) targets.set(o, { kind: 'ins', name: ins.name + (ins.voice != null ? ' · plays ' + VOICES[ins.voice].name : ''), ins }); }));
  const partOf = o => { while (o) { if (o.userData?.part) return o; o = o.parent; } return null; };

  /* ---------- camera moves, with a history for right-click ---------- */
  const hist = [];
  const here = () => [camera.position.clone(), controls.target.clone()];
  const roomHome = () => { const [p, t] = P.home(); t.set(0, 40, 60); p.sub(new THREE.Vector3(0, 175, 0)).multiplyScalar(camera.aspect < 1 ? 1.25 : 1.5).add(t); p.y = Math.max(p.y, 950); return [p, t]; };
  let walk = null, mode = 'room';
  // A slower, eased move for walking (P.fly is a quick 0.7 s cut).
  function walkTo(p, t, dur, done) {
    if (reduce) { camera.position.copy(p); controls.target.copy(t); done?.(); return; }
    walk = { fp: camera.position.clone(), ft: controls.target.clone(), tp: p.clone(), tt: t.clone(), k: 0, dur, done };
    controls.enabled = false;
  }
  function go(p, t) { hist.push(here()); if (hist.length > 12) hist.shift(); P.fly(p, t); }
  function back() {
    if (mode === 'screen') return toRoom();
    if (mode !== 'room' || walk) return;
    P.closeInfo();
    const prev = hist.pop() || roomHome();
    P.fly(prev[0], prev[1]);
  }
  function zoomProduct() {
    const dir = camera.position.clone().sub(PRODUCT_T); dir.y = Math.max(dir.y, dir.length() * 0.35); dir.normalize();
    const t = Math.tan(camera.fov * Math.PI / 360), dist = Math.max(560 / (2 * t), 740 / (2 * t * camera.aspect));
    go(PRODUCT_T.clone().add(dir.multiplyScalar(dist)), PRODUCT_T.clone());
  }
  const productNear = () => camera.position.distanceTo(controls.target) < 1500 && controls.target.distanceTo(PRODUCT_T) < 250;

  /* ---------- picking ---------- */
  const ray = new THREE.Raycaster(), pm = new THREE.Vector2();
  let down = null, hover = null, hoverXY = [0, 0];
  function pick(e) {
    const r = cv.getBoundingClientRect();
    pm.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(pm, camera);
    for (const h of ray.intersectObjects(scene.children, true)) {
      const m = h.object.material; if (!h.object.visible || !m || (m.transparent && m.opacity < 0.5) || h.object.isLine) continue;
      if (m.isShadowMaterial || h.object === kit.neon) continue;
      const act = targets.get(h.object); if (act) return act;
      const part = partOf(h.object); if (part) return { kind: 'product', name: productNear() ? 'Click a part for details' : 'PULSYNC · click to zoom in' };
      return null;
    }
    return null;
  }
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; }, { capture: true });
  cv.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    if (e.button === 2) { e.stopImmediatePropagation(); back(); return; }
    if (mode !== 'room' || walk || e.button !== 0) return;
    const t = pick(e); if (!t) return;
    if (t.kind === 'product') { if (productNear()) return; e.stopImmediatePropagation(); zoomProduct(); return; } // once close, the model's own picker shows the part
    e.stopImmediatePropagation();
    if (t.kind === 'screen') toScreen();
    else if (t.kind === 'doc') openDoc(t.doc.id);
    else if (t.kind === 'ins') { if (t.ins.voice != null) { P.hit(t.ins.voice); t.ins.kick = 1; } else toast('Just for show: the arrow keys are the instrument.'); }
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
  let screenBack = null;
  function screenView() {
    const t = Math.tan(camera.fov * Math.PI / 360);
    const d = Math.max((SC.h / 2) / t, (SC.w / 2) / (t * camera.aspect)) * 1.1;
    return [new THREE.Vector3(0, SC.y, SC.z + d), new THREE.Vector3(0, SC.y, SC.z)];
  }
  function toScreen() {
    if (mode !== 'room') return;
    mode = 'flying'; P.closeInfo(); tip.style.opacity = 0;
    screenBack = here();
    controls.enabled = false; controls.autoRotate = false; controls.maxDistance = 4200;
    const [p, t] = screenView(); P.fly(p, t);
    waitFly(() => { mode = 'screen'; document.body.classList.add('onscreen'); place(); setTimeout(() => $('#play')?.focus({ preventScroll: true }), 50); });
  }
  function toRoom() {
    if (mode !== 'screen') return;
    mode = 'flying'; document.body.classList.remove('onscreen');
    const [p, t] = screenBack || roomHome(); P.fly(p, t);
    waitFly(() => { mode = 'room'; controls.enabled = true; controls.maxDistance = 3000; $('#roomScreen').focus({ preventScroll: true }); });
  }
  function waitFly(done) { const f = () => P.flying() ? requestAnimationFrame(f) : done(); requestAnimationFrame(f); }
  const v3 = new THREE.Vector3();
  function place() {
    if (mode !== 'screen') return;
    const r = cv.getBoundingClientRect();
    const proj = (x, y) => { v3.set(x, y, SC.z + 1).project(camera); return [(v3.x + 1) / 2 * r.width + r.left, (1 - v3.y) / 2 * r.height + r.top]; };
    const [x0, y0] = proj(-SC.w / 2, SC.y + SC.h / 2), [x1, y1] = proj(SC.w / 2, SC.y - SC.h / 2);
    const pad = 10;
    Object.assign(dock.style, { left: Math.round(x0 + pad) + 'px', top: Math.round(Math.max(52, y0 + pad)) + 'px', width: Math.round(x1 - x0 - 2 * pad) + 'px', height: Math.round(y1 - Math.max(52, y0 + pad) - pad) + 'px' });
  }
  // the control panel also hears right-click as "back"
  dock.addEventListener('contextmenu', e => { if (mode === 'screen' && !e.target.closest('input,textarea')) { e.preventDefault(); toRoom(); } });
  $('#roomScreen').onclick = toScreen;
  backBtn.onclick = toRoom;
  addEventListener('keydown', e => { if (e.key === 'Escape' && mode === 'screen') { e.preventDefault(); toRoom(); } });
  addEventListener('message', e => {
    if (e.origin !== location.origin || !e.data) return;
    if (e.data.pulsyncRoom === 'screen') toScreen();
    if (e.data.pulsyncRoom === 'room') toRoom();
  });
  window.__pvReset = msg => toast(msg);

  /* ---------- per frame ---------- */
  let lastKey = '', drawAt = 0;
  window.__pvTick = (dt, now) => {
    if (scene.background !== BG) scene.background = BG; // readTheme() replaces it on theme changes
    const g = P.grid(); if (g) g.visible = false;
    const st = P.state();
    const key = [st.step, st.playing, S.mode, S.bpm, S.pattern.map(r => r.map(Number).join('')).join('|')].join(';');
    if (key !== lastKey || now - drawAt > 1) { lastKey = key; drawAt = now; kit.drawScreen({ pattern: S.pattern, step: st.step, playing: st.playing, mode: S.mode, bpm: S.bpm }); }
    st.flash.forEach((f, i) => { wash[i].intensity = reduce ? 0.12 : 0.08 + f * 1.4; });
    const maxF = Math.max(...st.flash), bassF = st.flash[2];
    glow.intensity = 0.35 + (st.playing ? 0.15 : 0);
    kit.neonMat.opacity = reduce ? 0.9 : 0.72 + 0.28 * maxF + (st.playing ? 0 : 0.1 * Math.sin(now * 2.2));
    neonLight.intensity = 0.3 + 0.6 * maxF;
    if (!reduce) kit.woofers.forEach(w => { w.position.z = 170 + bassF * 18; w.scale.set(1 + bassF * .06, 1 + bassF * .06, 1); });
    kit.instruments.forEach(ins => { // instruments jolt when their voice fires
      const f = Math.max(ins.voice != null ? st.flash[ins.voice] : 0, ins.kick || 0); ins.kick = Math.max(0, (ins.kick || 0) - dt * 4);
      if (!ins.base) ins.base = ins.obj.scale.clone();
      if (!reduce) ins.obj.scale.copy(ins.base).multiplyScalar(1 + f * 0.035);
    });
    if (walk) {
      walk.k = Math.min(1, walk.k + dt / walk.dur);
      const k = walk.k < 0.5 ? 2 * walk.k * walk.k : 1 - Math.pow(-2 * walk.k + 2, 2) / 2;
      camera.position.lerpVectors(walk.fp, walk.tp, k); controls.target.lerpVectors(walk.ft, walk.tt, k);
      camera.position.y += Math.sin(walk.k * Math.PI * 6) * 9 * (1 - walk.k);
      if (walk.k >= 1) { const w = walk; walk = null; controls.enabled = mode === 'room'; w.done?.(); }
    }
    if (hoverEv && mode === 'room' && !walk) {
      const t = pick(hoverEv); hoverEv = null;
      if (t?.name !== hover?.name) { hover = t; cv.style.cursor = t ? 'pointer' : ''; }
    }
    if (hover && mode === 'room') { tip.textContent = hover.name; tip.style.left = hoverXY[0] + 'px'; tip.style.top = hoverXY[1] + 'px'; tip.style.opacity = 1; } else tip.style.opacity = 0;
    for (const d of kit.docs) {
      const lift = hover?.doc === d;
      d.grp.position.y += ((lift ? d.y0 + 18 : d.y0) - d.grp.position.y) * Math.min(1, dt * 10);
      d.sheet.material.emissiveIntensity = lift ? 0.2 : 0.05;
    }
    if (mode === 'screen') { const [p, t] = screenView(); camera.position.copy(p); controls.target.copy(t); camera.lookAt(t); place(); }
  };

  /* ---------- entrance ---------- */
  // ?arrive=1: you walked in through the corridor door, whose camera stopped exactly here.
  // Otherwise: start in the studio's own doorway and walk to the desk.
  const ARRIVE = [new THREE.Vector3(-1250, 1000, 1650), new THREE.Vector3(0, 40, 60)];
  const [hp, ht] = roomHome();
  if (params.has('arrive')) { camera.position.copy(ARRIVE[0]); controls.target.copy(ARRIVE[1]); setTimeout(() => walkTo(hp, ht, 1.2), 900); }
  else { camera.position.set(0, 900, kit.FZ + 500); controls.target.set(0, 500, 0); walkTo(hp, ht, 2.6); }
  window.dispatchEvent(new Event('pv-room-ready'));
  if (inFrame) requestAnimationFrame(() => requestAnimationFrame(() => parent.postMessage({ pulsyncRoom: 'ready' }, location.origin)));
})();
