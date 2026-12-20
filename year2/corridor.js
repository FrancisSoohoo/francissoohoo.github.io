// Year 2 corridor: one door per module. PULSYNC's door is ajar with its 90 BPM light leaking out;
// the others are locked. Click PULSYNC to walk up to it, read the plate and peek into the studio.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import '../pulsync/visualiser/room-kit.js'; // the studio set, shared with the PULSYNC page so the room you see is the room you enter

const host = document.getElementById('corridor');
const ui = document.getElementById('cor-ui');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Bail out to the plain page if there is no WebGL.
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); }
catch (e) { document.documentElement.classList.remove('has3d'); throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
host.prepend(renderer.domElement);
renderer.domElement.setAttribute('aria-hidden', 'true');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x07070a);
scene.fog = new THREE.FogExp2(0x07070a, 0.055);
const camera = new THREE.PerspectiveCamera(55, 1, 0.05, 60);

const BEAT = 60 / 90;
const VOICE = [0xe5484d, 0xf0a20b, 0x12a58a, 0x8a5cf6]; // kick, snare, hi-hat, bass: the cut-scene order
const W = 3.2, H = 3, L0 = 3, L1 = -13; // corridor width, height, z extent
const DOOR_W = 1.0, DOOR_H = 2.2;

/* ---------- helpers ---------- */
const std = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.8, metalness: 0 }, o));
const add = (geo, m, x, y, z, parent = scene, cast = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; };
const boxG = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const texts = [];
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  texts.push(() => { g.clearRect(0, 0, w, h); draw(g, w, h); t.needsUpdate = true; });
  return t;
}

/* ---------- materials ---------- */
const mWall = std(0x34363d, { roughness: 0.92 });
const mFloor = std(0x101114, { roughness: 0.38, metalness: 0.2 });
const mCeil = std(0x0d0d10);
const mFrame = std(0x3a3c44, { roughness: 0.55, metalness: 0.35 });
const mDoor = std(0x2c2e36, { roughness: 0.6 });
const mDoorP = std(0x1b1c22, { roughness: 0.5 });
const mBrass = std(0xb8913a, { roughness: 0.3, metalness: 0.9 });
const mSteel = std(0x9aa0aa, { roughness: 0.35, metalness: 0.9 });

/* ---------- corridor shell (left wall has an opening for PULSYNC) ---------- */
const PZ = -2.6; // PULSYNC door centre z
add(boxG(W, 0.1, L0 - L1), mFloor, 0, -0.05, (L0 + L1) / 2, scene, false);
add(boxG(W + 0.4, 0.1, L0 - L1), mCeil, 0, H + 0.05, (L0 + L1) / 2, scene);
// right wall
add(boxG(0.2, H + 0.4, L0 - L1), mWall, W / 2 + 0.1, H / 2, (L0 + L1) / 2, scene, false);
// left wall in segments around the PULSYNC opening
const lx = -W / 2 - 0.1;
add(boxG(0.2, H + 0.4, L0 - (PZ + DOOR_W / 2)), mWall, lx, H / 2, (L0 + PZ + DOOR_W / 2) / 2);
add(boxG(0.2, H + 0.4, (PZ - DOOR_W / 2) - L1), mWall, lx, H / 2, (PZ - DOOR_W / 2 + L1) / 2);
add(boxG(0.2, H - DOOR_H, DOOR_W), mWall, lx, DOOR_H + (H - DOOR_H) / 2, PZ);
// end wall with the volume mark
const endTex = canvasTex(1024, 512, (g, w, h) => {
  g.fillStyle = '#24252b'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#d9d9d2'; g.textAlign = 'center';
  g.font = "900 230px Archivo, 'Arial Narrow', sans-serif"; g.fillText('YEAR 2', w / 2, 300);
  g.font = "700 64px 'Noto Sans TC', sans-serif"; g.fillStyle = '#7d7d76'; g.fillText('二 年 級', w / 2, 400);
});
add(boxG(W + 0.4, H + 0.4, 0.2), mWall, 0, H / 2, L1 - 0.1, scene, false);
const endSign = add(new THREE.PlaneGeometry(2.0, 1.0), new THREE.MeshStandardMaterial({ map: endTex, roughness: 0.9 }), 0, 1.75, L1 + 0.01, scene, false);
// back wall behind the camera
add(boxG(W + 0.4, H + 0.4, 0.2), mWall, 0, H / 2, L0 + 0.1, scene, false);
// skirting strips
for (const x of [-W / 2 + 0.01, W / 2 - 0.01]) add(boxG(0.02, 0.1, L0 - L1), mFrame, x, 0.05, (L0 + L1) / 2, scene, false);

/* ---------- ceiling lights: dim, flickering one far down ---------- */
scene.add(new THREE.HemisphereLight(0x8890a0, 0x1a1a20, 1.1));
const lamps = [];
for (const z of [1.2, -3.8, -8.8]) {
  const panel = add(boxG(0.9, 0.03, 0.22), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xdfe6ff, emissiveIntensity: 1.2 }), 0, H - 0.02, z, scene, false);
  const l = new THREE.PointLight(0xdfe6ff, 7, 10, 2); l.position.set(0, H - 0.25, z); scene.add(l);
  lamps.push({ panel, l, base: 7, z });
}

/* ---------- doors ---------- */
const doors = [];
function plateTex(lines, opts = {}) {
  return canvasTex(768, 480, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, '#d8c27a'); grd.addColorStop(0.5, '#b8913a'); grd.addColorStop(1, '#8c6a22');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(40,28,6,.75)'; g.lineWidth = 10; g.strokeRect(20, 20, w - 40, h - 40);
    for (const [x, y] of [[44, 44], [w - 44, 44], [44, h - 44], [w - 44, h - 44]]) { g.fillStyle = '#6d5216'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }
    g.fillStyle = '#2a1d05'; g.textAlign = 'center';
    let y = opts.top || 150;
    for (const [txt, font, gap] of lines) { g.font = font; g.fillText(txt, w / 2, y); y += gap; }
  });
}
function makeDoor({ id, side, z, title, sub, locked, plateLines }) {
  const sgn = side === 'L' ? 1 : -1;            // +1: door on the left wall facing +x
  const x = sgn * -(W / 2);                       // wall surface
  const root = new THREE.Group(); root.position.set(x, 0, z); root.rotation.y = sgn * Math.PI / 2; scene.add(root);
  // frame (in root space the door faces +z, width along x)
  const fw = 0.07, fd = 0.12;
  add(boxG(fw, DOOR_H + fw, fd), mFrame, -DOOR_W / 2 - fw / 2, (DOOR_H + fw) / 2, 0.02, root);
  add(boxG(fw, DOOR_H + fw, fd), mFrame, DOOR_W / 2 + fw / 2, (DOOR_H + fw) / 2, 0.02, root);
  add(boxG(DOOR_W + fw * 2, fw, fd), mFrame, 0, DOOR_H + fw / 2, 0.02, root);
  // hinge pivot on the left edge (root space)
  // hinge on the far edge, so an open door swings into its room with the gap facing the visitor
  const pivot = new THREE.Group(); pivot.position.set(DOOR_W / 2, 0, locked ? 0.03 : -0.02); root.add(pivot);
  const slab = add(boxG(DOOR_W - 0.01, DOOR_H - 0.01, 0.05), mDoor, -DOOR_W / 2, DOOR_H / 2, 0, pivot);
  // panels
  for (const [py, ph] of [[1.55, 0.9], [0.5, 0.75]]) add(boxG(DOOR_W - 0.26, ph, 0.012), mDoorP, -DOOR_W / 2, py, 0.031, pivot);
  // handle
  add(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 20).rotateX(Math.PI / 2), mSteel, -(DOOR_W - 0.1), 1.02, 0.04, pivot);
  add(boxG(0.14, 0.022, 0.022), mSteel, -(DOOR_W - 0.155), 1.02, 0.065, pivot);
  // plate
  const tex = plateTex(plateLines, { top: plateLines.top });
  const plate = add(new THREE.PlaneGeometry(0.36, 0.225), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, metalness: 0.35, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.28 }), -DOOR_W / 2, 1.62, 0.046, pivot, false);
  let lock = null;
  if (locked) {
    // small padlock hanging on a hasp
    lock = new THREE.Group(); lock.position.set(-(DOOR_W - 0.1), 0.86, 0.07); pivot.add(lock);
    add(boxG(0.075, 0.065, 0.03), mBrass, 0, 0, 0, lock);
    const sh = add(new THREE.TorusGeometry(0.026, 0.007, 8, 20, Math.PI), mSteel, 0, 0.032, 0, lock); sh.castShadow = false;
  }
  slab.userData.door = plate.userData.door = id;
  const d = { id, root, pivot, slab, plate, lock, locked, title, sub, sgn, z, open: 0, shake: 0 };
  doors.push(d);
  return d;
}
const pul = makeDoor({ id: 'pulsync', side: 'L', z: PZ, title: 'PULSYNC', locked: false,
  plateLines: Object.assign([["PULSYNC", "900 112px Archivo, 'Arial Narrow', sans-serif", 70], ['A multisensory experience', "italic 600 40px Archivo, sans-serif", 70], ['F. Soo-Hoo  ·  C. Afoka', "700 34px Archivo, sans-serif", 46], ['Physical Computing', "500 28px Archivo, sans-serif", 0]], { top: 160 }) });
makeDoor({ id: 'fea', side: 'R', z: -4.6, title: 'FEA', sub: 'Finite element analysis', locked: true,
  plateLines: Object.assign([['FEA', "900 120px Archivo, sans-serif", 80], ['Finite element analysis', "600 40px Archivo, sans-serif", 70], ['— locked —', "italic 500 32px Archivo, sans-serif", 0]], { top: 190 }) });
makeDoor({ id: 'thermo', side: 'L', z: -6.8, title: 'Thermofluids', locked: true,
  plateLines: Object.assign([['THERMOFLUIDS', "900 86px Archivo, sans-serif", 80], ['Year 2 module', "600 40px Archivo, sans-serif", 70], ['— locked —', "italic 500 32px Archivo, sans-serif", 0]], { top: 190 }) });
makeDoor({ id: 'elec', side: 'R', z: -9.0, title: 'Electronics 2', locked: true,
  plateLines: Object.assign([['ELECTRONICS 2', "900 80px Archivo, sans-serif", 76], ['Signals, systems & control', "600 36px Archivo, sans-serif", 70], ['— locked —', "italic 500 32px Archivo, sans-serif", 0]], { top: 190 }) });
const AJAR = 0.65; // radians, PULSYNC's resting gap
pul.open = AJAR;

/* ---------- the studio behind PULSYNC's door: the same set as the studio page ---------- */
// room-kit.js works in mm with the entrance in its front wall (z = +3300) at x = 0. Here that wall is
// the corridor's left wall, so the kit is turned a quarter, scaled to metres and slid behind the door.
const kit = window.buildPulsyncRoom(THREE, { product: true, media: '../pulsync/media/' });
const room = kit.group;
room.scale.setScalar(0.001); room.rotation.y = Math.PI / 2; room.position.set(-5.0, 0.77, PZ);
scene.add(room);
const S2C = (x, y, z) => new THREE.Vector3(-5.0 + z / 1000, 0.77 + y / 1000, PZ - x / 1000); // studio mm -> corridor m
const TX = -5.0, TZ = PZ; // the table
const balls = kit.balls; // kick, snare, bass, hi-hat
room.updateMatrixWorld(true);
// lights for the room (physical units here)
const pulse = new THREE.PointLight(0xffffff, 0, 14, 1.6);
pulse.position.set(-3.2, 2.4, PZ + 0.3); pulse.castShadow = true;
pulse.shadow.mapSize.set(512, 512); pulse.shadow.bias = -0.002; pulse.shadow.normalBias = 0.03; pulse.shadow.camera.near = 0.1; pulse.shadow.camera.far = 12;
scene.add(pulse);
const lampR = new THREE.SpotLight(0xffd9a8, 1.3, 3, 0.75, 0.6, 2);
kit.lamp.head.getWorldPosition(lampR.position); lampR.target.position.copy(S2C(kit.lamp.aim.x, kit.lamp.aim.y, kit.lamp.aim.z));
scene.add(lampR, lampR.target);
const screenGlow = new THREE.PointLight(0x6d7cff, 5, 6, 2); screenGlow.position.copy(S2C(0, kit.SCREEN.y, kit.SCREEN.z + 700)); scene.add(screenGlow);
const neonL = new THREE.PointLight(0xffffff, 3, 5, 2); neonL.position.copy(S2C(0, 2400, kit.WZ + 400)); scene.add(neonL);
const moonL = new THREE.PointLight(0x6d7fc9, 5, 8, 2); moonL.position.copy(S2C(-kit.WX + 500, 1400, -1400)); scene.add(moonL);
const key = new THREE.SpotLight(0xfff1d6, 14, 7, 0.42, 0.7, 2); key.position.copy(S2C(380, 2900, 900)); key.target.position.copy(S2C(0, 0, 0)); scene.add(key, key.target); // the track light on the desk
const kitL = new THREE.PointLight(0xffc89a, 4, 4, 2); kitL.position.copy(S2C(1900, 900, -1100)); scene.add(kitL);
let seqStep = -1;
function drawSeq(step) { if (step === seqStep) return; seqStep = step; kit.drawScreen({ step, playing: true }); }
drawSeq(0);
// gap glow strip (feeds the bloom)
const gapM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
const gapStrip = add(new THREE.PlaneGeometry(0.035, DOOR_H - 0.05), gapM, -W / 2 - 0.16, DOOR_H / 2, PZ + DOOR_W / 2 - 0.05, scene, false);
gapStrip.rotation.y = Math.PI / 2; gapStrip.castShadow = false; gapStrip.receiveShadow = false;
// an invisible pane across the doorway, so clicking the gap counts as clicking the door
const doorway = add(new THREE.PlaneGeometry(DOOR_W, DOOR_H), new THREE.MeshBasicMaterial({ visible: false }), -W / 2 - 0.12, DOOR_H / 2, PZ, scene, false);
doorway.rotation.y = Math.PI / 2; doorway.userData.door = 'pulsync';

/* ---------- post ---------- */
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.9, 0.6, 0.82);
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ---------- camera rig ---------- */
const VIEWS = {
  hall: { p: new THREE.Vector3(0.35, 1.62, 2.4), t: new THREE.Vector3(-0.25, 1.35, -6) },
  pulsync: { p: new THREE.Vector3(0.2, 1.52, PZ + 0.74), t: new THREE.Vector3(-3.9, 1.05, PZ + 0.12) },
  inside: { p: S2C(-1250, 1000, 1650), t: S2C(0, 40, 60) },
};
const cam = { p: VIEWS.hall.p.clone(), t: VIEWS.hall.t.clone() };
let fly = null, view = 'hall';
function flyTo(k, dur = 1.6, done) {
  view = k;
  if (reduce) { cam.p.copy(VIEWS[k].p); cam.t.copy(VIEWS[k].t); done?.(); return; }
  fly = { fp: cam.p.clone(), ft: cam.t.clone(), tp: VIEWS[k].p, tt: VIEWS[k].t, t: 0, dur, done };
}
const ease = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const look = new THREE.Vector2(), lookS = new THREE.Vector2();
addEventListener('pointermove', e => { look.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5); });

/* ---------- sound: the beat leaking through the door, muffled ---------- */
let vol = 0.55, muted = false;
try { const v = localStorage.getItem('soohoo-volume'); if (v !== null && !isNaN(+v)) vol = +v / 100; muted = localStorage.getItem('soohoo-volume-muted') === '1'; } catch (e) {}
let ac = null, lp = null, out = null; const smp = [];
function audioOn() {
  if (ac || muted || vol === 0) return;
  try { ac = new AudioContext(); } catch (e) { return; }
  lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; lp.Q.value = 0.7;
  out = ac.createGain(); out.gain.value = 0; lp.connect(out).connect(ac.destination);
  ['Kick', 'Snare', 'HiHat', 'Bass'].forEach((n, i) => fetch(`../pulsync/visualiser/audio/${n}.wav`).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(d => { smp[i] = d; }).catch(() => {}));
}
function setMuffle(level, open) { // level 0..1 loudness, open 0..1 filter
  if (!ac) return; const t = ac.currentTime;
  out.gain.setTargetAtTime(level * vol * 0.9, t, 0.25);
  lp.frequency.setTargetAtTime(380 + open * 4000, t, 0.25);
}
function thump(v) { if (!ac || !smp[v]) return; const s = ac.createBufferSource(); s.buffer = smp[v]; s.connect(lp); s.start(); }
function rattle() {
  if (!ac) return; const t = ac.currentTime, g = ac.createGain(); g.connect(ac.destination);
  for (let i = 0; i < 3; i++) {
    const n = ac.createBufferSource(), buf = ac.createBuffer(1, 2205, 44100), d = buf.getChannelData(0);
    for (let j = 0; j < d.length; j++) d[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / d.length, 3);
    n.buffer = buf; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900 + i * 300; f.Q.value = 3;
    n.connect(f).connect(g); n.start(t + i * 0.07);
  }
  g.gain.value = vol * 0.7;
}

/* ---------- interaction ---------- */
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
const hits = doors.flatMap(d => [d.slab, d.plate]).concat(doorway);
let hover = null;
function pick(e) {
  const r = renderer.domElement.getBoundingClientRect();
  ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  const h = ray.intersectObjects(hits, false)[0];
  return h ? doors.find(d => d.id === h.object.userData.door) : null;
}
renderer.domElement.addEventListener('pointermove', e => {
  hover = view === 'hall' ? pick(e) : (view === 'pulsync' ? (pick(e)?.locked ? null : pul) : null);
  renderer.domElement.style.cursor = hover ? 'pointer' : '';
});
const toast = document.getElementById('cor-toast');
let toastT = 0;
function say(html) { toast.innerHTML = html; toast.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('on'), 2200); }
renderer.domElement.addEventListener('click', e => {
  audioOn(); if (ac?.state === 'suspended') ac.resume();
  if (fly) return;
  const d = pick(e);
  if (d?.locked) { d.shake = 1; rattle(); say(`<b>${d.title}</b> · locked. This project is still being written.`); return; }
  if (view === 'pulsync') enter(); // at the door, a click anywhere goes in
  else if (d && view === 'hall') approach();
});
// right-click: step back to where you were
renderer.domElement.addEventListener('contextmenu', e => { e.preventDefault(); if (!fly && view === 'pulsync' && !entering) back(); });
function approach() {
  ui.dataset.view = 'moving'; prefetch();
  setMuffle(0.6, 0.12);
  flyTo('pulsync', 1.7, () => { ui.dataset.view = 'pulsync'; document.getElementById('cor-enter').focus({ preventScroll: true }); });
}
function back() {
  ui.dataset.view = 'moving'; setMuffle(0.25, 0);
  flyTo('hall', 1.3, () => { ui.dataset.view = 'hall'; });
}
let entering = false, walk = null;
const fade = document.createElement('div'); fade.id = 'cor-fade'; host.appendChild(fade);
// Load the studio's files while the visitor stands at the door, so the room is ready when they walk in.
let fetched = false;
function prefetch() {
  if (fetched) return; fetched = true;
  const v = '../pulsync/visualiser/';
  ['../pulsync/', '../pulsync/pulsync.css', '../pulsync/pulsync.js', v + '?theme=dark&room=1&arrive=1', v + 'vendor/three.min.js', v + 'vendor/OrbitControls.js', v + 'patterns.js', v + 'studio-project.js', v + 'live-bela.js', v + 'studio-room.js',
   v + 'cad/launcher-small.json', v + 'cad/launcher-big.json', v + 'audio/Kick.wav', v + 'audio/Snare.wav', v + 'audio/Bass.wav', v + 'audio/HiHat.wav', v + 'audio/events.csv', v + 'audio/create_backing.mp3', v + 'audio/feel_track.mp3']
    .forEach(href => { const l = document.createElement('link'); l.rel = 'prefetch'; l.href = href; document.head.appendChild(l); });
}
function go() {
  try { sessionStorage.setItem('pulsync-walk', '1'); } catch (e) {}
  location.href = '../pulsync/';
}
function enter() {
  if (entering) return; entering = true;
  prefetch();
  ui.dataset.view = 'entering';
  setMuffle(1, 1);
  openTarget = 1.65;
  view = 'inside';
  if (reduce) { cam.p.copy(VIEWS.inside.p); cam.t.copy(VIEWS.inside.t); fade.classList.add('on'); setTimeout(go, 350); return; }
  // through the doorway (the door swings first), then across the room towards the desk
  const path = new THREE.CatmullRomCurve3([cam.p.clone(), new THREE.Vector3(-0.55, 1.58, PZ + 0.35), new THREE.Vector3(-1.7, 1.6, PZ + 0.12), new THREE.Vector3(-2.6, 1.68, PZ + 0.55), VIEWS.inside.p.clone()]);
  walk = { path, ft: cam.t.clone(), tt: VIEWS.inside.t.clone(), fov0: camera.fov, k: 0, dur: 3.4, wait: 0.35 };
}
function stepWalk(dt) {
  if (walk.wait > 0) { walk.wait -= dt; return; }
  walk.k = Math.min(1, walk.k + dt / walk.dur);
  const k = walk.k < 0.5 ? 2 * walk.k * walk.k : 1 - Math.pow(-2 * walk.k + 2, 2) / 2;
  cam.p.copy(walk.path.getPoint(k));
  cam.p.y += Math.abs(Math.sin(k * Math.PI * 5)) * 0.03 * Math.sin(k * Math.PI); // footsteps
  cam.t.lerpVectors(walk.ft, walk.tt, Math.min(1, k * 1.25));
  // ease into the studio camera's lens over the last stretch
  const f = Math.max(0, (k - 0.55) / 0.45); camera.fov = walk.fov0 + (35 - walk.fov0) * f * f * (3 - 2 * f); camera.updateProjectionMatrix();
  if (walk.k > 0.86 && !fade.classList.contains('on')) { fade.classList.add('on'); setMuffle(0, 1); }
  if (walk.k >= 1) { walk = null; setTimeout(go, 380); }
}
document.getElementById('cor-go').onclick = () => { audioOn(); approach(); };
document.getElementById('cor-enter').onclick = () => { audioOn(); enter(); };
document.getElementById('cor-back').onclick = back;
addEventListener('keydown', e => { if (e.key === 'Escape' && view === 'pulsync') back(); });
addEventListener('pageshow', e => { if (e.persisted) { entering = false; walk = null; fade.classList.remove('on'); resize(); openTarget = AJAR; pul.open = AJAR; cam.p.copy(VIEWS.pulsync.p); cam.t.copy(VIEWS.pulsync.t); view = 'pulsync'; ui.dataset.view = 'pulsync'; } });

/* ---------- loop ---------- */
let openTarget = AJAR;
function resize() {
  const w = host.clientWidth, h = host.clientHeight;
  renderer.setSize(w, h, false); composer.setSize(w, h); bloom.setSize(w, h);
  camera.aspect = w / h; camera.fov = w / h < 0.8 ? 72 : 55; camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(host); resize();
const clock = new THREE.Clock(); let lastBeat = -1;
function frame() {
  const dt = Math.min(0.05, clock.getDelta()), t = clock.elapsedTime;
  // beat
  const b = Math.floor(t / BEAT), ph = (t / BEAT) % 1, v = b % 4;
  if (b !== lastBeat) {
    lastBeat = b; pulse.color.setHex(VOICE[v]); gapM.color.setHex(VOICE[v]);
    balls.forEach((m, i) => { m.material.emissiveIntensity = i === [0, 1, 3, 2].indexOf(v) ? 2 : 0; });
    if (view !== 'hall' || ac) thump(v);
  }
  const env = reduce ? 0.6 : Math.exp(-ph * 3.2);
  const near = view === 'hall' ? 1 : view === 'inside' ? 0.4 : 1.15;
  pulse.intensity = (6 + 40 * env) * near;
  gapM.opacity = (0.2 + 0.6 * env) * (view === 'hall' ? 1 : 0.35);
  drawSeq(Math.floor(t / (BEAT / 4)) % 16);
  balls.forEach((m, i) => { m.position.y = 210 + (m.material.emissiveIntensity > 0 ? 160 * Math.sin(Math.min(1, ph * 1.6) * Math.PI) : 0); });
  const kv = [0, 1, 3, 2][v]; // this beat's voice in the kit's order (kick, snare, bass, hi-hat)
  if (!reduce) kit.instruments.forEach(ins => { if (!ins.base) ins.base = ins.obj.scale.clone(); ins.obj.scale.copy(ins.base).multiplyScalar(1 + (ins.voice === kv ? 0.04 * env : 0)); });
  if (!reduce) kit.woofers.forEach(w => { w.position.z = 170 + (kv === 2 ? 18 * env : 0); });
  kit.neonMat.opacity = 0.75 + 0.25 * env;
  // doors
  pul.open += (openTarget - pul.open) * Math.min(1, dt * (openTarget > 1 ? 2.2 : 4));
  if (!reduce) pul.open += Math.sin(t * 0.9) * 0.0006; // draught
  for (const d of doors) {
    const s = d.shake > 0 ? Math.sin(d.shake * 60) * 0.03 * d.shake : 0;
    d.shake = Math.max(0, d.shake - dt * 2.2);
    d.pivot.rotation.y = d.locked ? s : -d.open;
    if (d.lock) d.lock.rotation.z = s * 6;
    d.slab.material = d === hover ? mDoorH : mDoor;
  }
  // flicker the far lamp
  const far = lamps[2]; const fl = reduce ? 1 : (Math.sin(t * 13) > 0.97 || Math.sin(t * 3.1) > 0.995) ? 0.25 : 1;
  far.l.intensity = far.base * fl; far.panel.material.emissiveIntensity = 1.2 * fl;
  // camera
  if (walk) stepWalk(dt);
  if (fly) { fly.t = Math.min(1, fly.t + dt / fly.dur); const k = ease(fly.t); cam.p.lerpVectors(fly.fp, fly.tp, k); cam.t.lerpVectors(fly.ft, fly.tt, k); if (fly.t >= 1) { const f = fly; fly = null; f.done?.(); } }
  lookS.lerp(look, Math.min(1, dt * 3));
  camera.position.copy(cam.p);
  const par = reduce || walk || entering ? 0 : (view === 'hall' ? 0.5 : 0.18);
  camera.position.x += lookS.x * 0.25 * par; camera.position.y -= lookS.y * 0.12 * par;
  camera.lookAt(cam.t.x + lookS.x * 1.2 * par, cam.t.y - lookS.y * 0.6 * par, cam.t.z);
  composer.render();
  requestAnimationFrame(frame);
}
const mDoorH = std(0x363946, { roughness: 0.55, emissive: 0x111318 });
// Redraw the canvas textures once the web fonts are in (the first draw may have used a fallback).
Promise.all([document.fonts.load("900 100px Archivo"), document.fonts.load("italic 600 40px Archivo"), document.fonts.load("700 60px 'Noto Sans TC'")]).catch(() => {}).then(() => texts.forEach(f => f()));
document.fonts.load("700 80px 'Space Grotesk'").then(() => kit.redraw()).catch(() => {});
camera.position.copy(cam.p); camera.lookAt(cam.t);
document.documentElement.classList.add('ready3d');
requestAnimationFrame(frame);
