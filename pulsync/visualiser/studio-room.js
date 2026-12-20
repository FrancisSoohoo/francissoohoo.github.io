/* PULSYNC studio: the room the corridor door opens into. Loaded only with ?room=1.
   It adds a dark studio around the existing model (units mm, model base at y = -8.6):
   a table, a few props, one paper per section of the PULSYNC page, and a big screen on the
   back wall that shows the live sequencer. Click the screen and the real control panel
   (#dock) sits on it; click a paper and the parent page opens that section. */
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
body.roomview #dock{display:none}
body.roomview .brand,body.roomview .hint{display:none}
body.roomview #stage{background:#07080b}
#roomHint{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:center;font:500 13px Inter,sans-serif;color:#a9adb6;pointer-events:none;max-width:calc(100% - 24px);text-align:center}
#roomHint button{pointer-events:auto;height:32px;padding:0 12px;border-radius:8px;border:1px solid #3a3d46;background:rgba(14,15,19,.8);color:#eceef2}
#roomHint button:hover{background:#eceef2;color:#0b0c10}
#roomBack{display:none;position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:6;height:34px;padding:0 14px;border-radius:8px;border:1px solid #3a3d46;background:#0e0f13;color:#eceef2}
body.roomview.onscreen #roomBack{display:block}
body.roomview.onscreen #dock{display:grid;position:fixed;z-index:5;overflow:auto;border:0;border-radius:6px;max-height:none;background:rgba(12,13,17,.94);box-shadow:0 0 0 1px #24262d,0 0 60px rgba(120,140,255,.12)}
body.roomview.onscreen #roomHint,body.roomview.onscreen .tools,body.roomview.onscreen #info{display:none}
@media(max-width:760px){body.roomview.onscreen #dock{left:6px!important;right:6px;width:auto!important;top:52px!important;height:calc(100% - 60px)!important}}`;
  document.head.appendChild(css);
  const hint = document.createElement('div'); hint.id = 'roomHint';
  hint.innerHTML = '<span>Drag to look around · click the big screen to play · click a paper to read it</span><button type="button" id="roomScreen">Open the control screen</button>';
  stage.appendChild(hint);
  const backBtn = document.createElement('button'); backBtn.id = 'roomBack'; backBtn.type = 'button'; backBtn.textContent = '← Back to the studio  (Esc)';
  document.body.appendChild(backBtn);

  /* ---------- room ---------- */
  const BG = new THREE.Color(0x07080b);
  scene.background = BG; scene.fog = new THREE.Fog(0x07080b, 3600, 9000);
  controls.maxDistance = 4200;
  const M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85, metalness: 0 }, o));
  const room = new THREE.Group(); room.name = 'studio-room'; scene.add(room);
  const box = (w, h, d, m, x, y, z, cast = false) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.receiveShadow = true; o.castShadow = cast; room.add(o); return o; };
  const FLOOR = -770, TOP = -9.6, WX = 3300, WZ = -2900;
  box(9000, 20, 9000, M(0x0d0e11, { roughness: 0.55, metalness: 0.15 }), 0, FLOOR - 10, 0);
  const mWall = M(0x17181d);
  box(2 * WX, 4200, 40, mWall, 0, FLOOR + 2100, WZ - 20);
  box(40, 4200, 7000, mWall, -WX - 20, FLOOR + 2100, WZ + 3500);
  box(40, 4200, 7000, mWall, WX + 20, FLOOR + 2100, WZ + 3500);
  // acoustic panels on the side walls
  const mPanel = M(0x1f2128, { roughness: 1 });
  for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) box(30, 1100, 700, mPanel, sx * (WX - 15), FLOOR + 1600, WZ + 700 + i * 950);
  // table (top surface just under the model's shadow plane)
  const mWood = M(0x3a2a1f, { roughness: 0.6 }), mLeg = M(0x222327, { roughness: 0.4, metalness: 0.6 });
  box(2100, 40, 1050, mWood, 0, TOP - 20, 0, true);
  for (const [x, z] of [[-1000, -470], [1000, -470], [-1000, 470], [1000, 470]]) box(40, -FLOOR + TOP - 40, 40, mLeg, x, (FLOOR + TOP - 40) / 2, z, true);
  // props: laptop, mug, pen, a spare launcher tube
  const lap = new THREE.Group(); lap.position.set(800, TOP, -300); lap.rotation.y = -0.5; room.add(lap);
  const mAlu = M(0x8d9098, { roughness: 0.35, metalness: 0.8 });
  const lb = new THREE.Mesh(new THREE.BoxGeometry(330, 14, 230), mAlu); lb.position.y = 7; lb.castShadow = true; lap.add(lb);
  const ll = new THREE.Mesh(new THREE.BoxGeometry(330, 220, 8), mAlu); ll.position.set(0, 110, -115); ll.rotation.x = -0.25; ll.castShadow = true; lap.add(ll);
  const lscr = new THREE.Mesh(new THREE.PlaneGeometry(310, 200), new THREE.MeshBasicMaterial({ color: 0x1a2a4a })); lscr.position.set(0, 0, 4.5); ll.add(lscr);
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(42, 38, 95, 24), M(0xe5484d, { roughness: 0.5 })); mug.position.set(-880, TOP + 47, -180); mug.castShadow = true; room.add(mug);
  const pen = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 150, 8), M(0x111111)); pen.rotation.set(0, 0, Math.PI / 2); pen.rotation.y = 0.6; pen.position.set(-420, TOP + 5, 420); room.add(pen);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 420, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xdfeef5, transparent: true, opacity: 0.3, roughness: 0.1 }));
  tube.rotation.set(0, 0.4, Math.PI / 2); tube.position.set(560, TOP + 24, 380); room.add(tube);

  /* ---------- papers, one per page section ---------- */
  const DOCS = [
    { id: 'intro', title: 'Introduction', no: '01', c: '#e5484d', x: -560, z: -250, r: 0.22 },
    { id: 'howto', title: 'How to play', no: '02', c: '#f0a20b', x: -720, z: 230, r: -0.14 },
    { id: 'system', title: 'How it works', no: '03', c: '#12a58a', x: 470, z: -250, r: -0.2 },
    { id: 'wiring', title: 'Wiring', no: '04', c: '#8a5cf6', x: 720, z: 200, r: 0.16 },
    { id: 'build', title: 'Build', no: '05', c: '#9aa3b2', x: 260, z: 340, r: -0.08 },
    { id: 'team', title: 'Team', no: '06', c: '#d6d5cf', x: -260, z: 360, r: 0.1 },
  ];
  const paperTex = [];
  function drawPaper(g, d, w, h) {
    g.fillStyle = '#ecebe4'; g.fillRect(0, 0, w, h);
    g.fillStyle = d.c; g.fillRect(0, 0, w, 26);
    g.fillStyle = '#6b6a64'; g.font = "600 30px 'Space Grotesk', Inter, sans-serif"; g.textAlign = 'left';
    g.fillText('PULSYNC · ' + d.no, 40, 86);
    g.fillStyle = '#121316'; g.font = "700 " + (d.title.length > 10 ? 70 : 84) + "px 'Space Grotesk', Inter, sans-serif";
    const words = d.title.split(' '); let line = '', y = 190;
    for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (g.measureText(t).width > w - 80) { g.fillText(line, 40, y); y += 84; line = wd; } else line = t; }
    g.fillText(line, 40, y);
    g.fillStyle = '#c9c8c0';
    for (let i = 0; i < 9; i++) g.fillRect(40, y + 70 + i * 34, (w - 80) * (i % 3 === 2 ? 0.6 : 0.95), 12);
    g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
  }
  const targets = [];
  DOCS.forEach((d, i) => {
    const c = document.createElement('canvas'); c.width = 480; c.height = 640;
    const tex = new THREE.CanvasTexture(c); tex.anisotropy = 8;
    const draw = () => { drawPaper(c.getContext('2d'), d, 480, 640); tex.needsUpdate = true; };
    draw(); paperTex.push(draw);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(240, 320), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.06 }));
    m.rotation.set(-Math.PI / 2, 0, d.r); m.position.set(d.x, TOP + 1.2 + i * 0.4, d.z); m.receiveShadow = true;
    m.userData.doc = d; d.mesh = m; d.y0 = m.position.y; room.add(m); targets.push(m);
  });
  document.fonts?.load("700 80px 'Space Grotesk'").then(() => paperTex.forEach(f => f())).catch(() => {});

  /* ---------- the big screen ---------- */
  const SW = 2600, SH = 1300, SY = 1250, SZ = WZ + 20;
  box(SW + 80, SH + 80, 50, M(0x050506, { roughness: 0.4 }), 0, SY, SZ - 30);
  const sc = document.createElement('canvas'); sc.width = 1280; sc.height = 640;
  const stex = new THREE.CanvasTexture(sc);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: stex }));
  screen.position.set(0, SY, SZ + 1); screen.userData.screen = true; room.add(screen); targets.push(screen);
  const glow = new THREE.PointLight(0x6d7cff, 0.5, 3800, 1.4); glow.position.set(0, SY, SZ + 600); room.add(glow);
  let lastDraw = '', drawAt = 0;
  function drawScreen(now, st) {
    const key = [st.step, st.playing, S.mode, S.bpm, S.pattern.map(r => r.map(Number).join('')).join('|')].join(';');
    if (key === lastDraw && now - drawAt < 1) return; lastDraw = key; drawAt = now;
    const g = sc.getContext('2d'), w = 1280, h = 640;
    g.fillStyle = '#0b0c10'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#eceef2'; g.font = "700 44px 'Space Grotesk', Inter, sans-serif"; g.textAlign = 'left';
    g.fillText('PULSYNC', 60, 88);
    g.font = "600 26px Inter, sans-serif"; g.fillStyle = '#8b8f99';
    g.fillText((S.mode === 'feel' ? 'FEEL' : 'CREATE') + ' · ' + S.bpm + ' BPM · ' + (st.playing ? 'playing' : 'paused'), 290, 86);
    const gx = 60, gy = 130, cw = (w - 120) / 16, ch = 92;
    for (let v = 0; v < 4; v++) {
      for (let s = 0; s < 16; s++) {
        const on = S.pattern[v][s], now_ = s === st.step;
        g.globalAlpha = on ? (now_ ? 1 : 0.8) : 1;
        g.fillStyle = on ? VOICES[v].col : now_ ? '#2b2e38' : (s % 4 === 0 ? '#1c1e25' : '#16181e');
        g.fillRect(gx + s * cw + 4 + (s >= 8 ? 3 : 0), gy + v * (ch + 10), cw - 8, ch);
      }
    }
    g.globalAlpha = 1;
    g.fillStyle = '#8b8f99'; g.font = "500 24px Inter, sans-serif";
    g.fillText('Click the screen to take the controls  ·  ← kick  ↑ snare  ↓ bass  → hi-hat', 60, h - 40);
    stex.needsUpdate = true;
  }

  /* ---------- lights: dim room, the model lit from above, colour washes on each hit ---------- */
  scene.traverse(o => {
    if (o.isHemisphereLight) o.intensity = 0.42;
    else if (o.isDirectionalLight) o.intensity = o.castShadow ? 0.95 : 0.18;
  });
  const wash = VOICES.map((v, i) => { const l = new THREE.PointLight(v.col, 0, 5200, 1.2); l.position.set(-2400 + i * 1600, 1800, -1900); room.add(l); return l; });
  const lamp = new THREE.PointLight(0xffd6a0, 0.35, 2600, 1.5); lamp.position.set(-700, 900, 300); room.add(lamp);

  /* ---------- picking ---------- */
  const ray = new THREE.Raycaster(), pm = new THREE.Vector2();
  let down = null, hover = null, mode = 'room';
  function pick(e) {
    const r = cv.getBoundingClientRect();
    pm.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(pm, camera);
    for (const h of ray.intersectObjects(scene.children, true)) {
      const m = h.object.material; if (!h.object.visible || !m || (m.transparent && m.opacity < 0.5) || h.object.isLine) continue;
      if (m.isShadowMaterial) continue;
      return targets.includes(h.object) ? h.object : null;
    }
    return null;
  }
  cv.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; }, { capture: true });
  cv.addEventListener('pointerup', e => {
    if (mode !== 'room' || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const t = pick(e); if (!t) return;
    e.stopImmediatePropagation();
    if (t.userData.screen) toScreen(); else openDoc(t.userData.doc.id);
  }, { capture: true });
  let hoverEv = null;
  cv.addEventListener('pointermove', e => { if (!e.buttons) hoverEv = e; });
  cv.addEventListener('pointerleave', () => { hoverEv = null; hover = null; cv.style.cursor = ''; });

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
    mode = 'flying'; P.closeInfo();
    back = [camera.position.clone(), controls.target.clone()];
    controls.enabled = false; controls.autoRotate = false;
    const [p, t] = screenView(); P.fly(p, t);
    waitFly(() => { mode = 'screen'; document.body.classList.add('onscreen'); place(); setTimeout(() => $('#play')?.focus({ preventScroll: true }), 50); });
  }
  function toRoom() {
    if (mode !== 'screen') return;
    mode = 'flying'; document.body.classList.remove('onscreen');
    const [p, t] = back || P.home(); P.fly(p, t);
    waitFly(() => { mode = 'room'; controls.enabled = true; $('#roomScreen').focus({ preventScroll: true }); });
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
  addEventListener('resize', () => {
    if (mode === 'screen') { const [p, t] = screenView(); camera.position.copy(p); controls.target.copy(t); requestAnimationFrame(place); }
  });
  $('#roomScreen').onclick = toScreen;
  backBtn.onclick = toRoom;
  addEventListener('keydown', e => { if (e.key === 'Escape' && mode === 'screen') { e.preventDefault(); toRoom(); } });
  addEventListener('message', e => {
    if (e.origin !== location.origin || !e.data) return;
    if (e.data.pulsyncRoom === 'screen') toScreen();
    if (e.data.pulsyncRoom === 'room') toRoom();
  });

  /* ---------- per frame ---------- */
  window.__pvTick = (dt, now) => {
    if (scene.background !== BG) scene.background = BG; // readTheme() replaces it on theme changes
    const g = P.grid(); if (g) g.visible = false;
    const st = P.state();
    drawScreen(now, st);
    st.flash.forEach((f, i) => { wash[i].intensity = reduce ? 0.12 : 0.08 + f * 1.4; });
    glow.intensity = 0.35 + (st.playing ? 0.15 : 0);
    if (hoverEv && mode === 'room') {
      const t = pick(hoverEv); hoverEv = null;
      if (t !== hover) { hover = t; cv.style.cursor = t ? 'pointer' : ''; }
    }
    for (const d of DOCS) {
      const want = hover === d.mesh ? d.y0 + 14 : d.y0;
      d.mesh.position.y += (want - d.mesh.position.y) * Math.min(1, dt * 10);
      d.mesh.material.emissiveIntensity = hover === d.mesh ? 0.22 : 0.06;
    }
    if (mode === 'screen') place();
  };

  // Establishing shot: start back by the door and walk in to the usual view.
  const [hp, ht] = P.home();
  if (!reduce) { camera.position.set(-1900, 1150, 3300); controls.target.copy(ht); P.fly(hp, ht); }
  window.dispatchEvent(new Event('pv-room-ready'));
})();
