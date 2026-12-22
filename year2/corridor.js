// Year 2 corridor: one door per module. PULSYNC's door is ajar with its 90 BPM light leaking out;
// the others are locked. Click PULSYNC to walk up to it, read the plate and peek into the studio.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { foley } from '../js/foley.js';
import '../pulsync/visualiser/room-kit.js'; // the studio set, shared with the PULSYNC page so the room you see is the room you enter
import '../pulsync/visualiser/model/load.js'; // the product, exported from the team's Blender file

const host = document.getElementById('corridor');
const ui = document.getElementById('cor-ui');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Bail out to the plain page if there is no WebGL.
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); }
catch (e) { document.documentElement.classList.remove('has3d'); throw e; }
const fullRes = Math.min(devicePixelRatio, 1.75);
renderer.setPixelRatio(fullRes);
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
mWall.shadowSide = mCeil.shadowSide = mFloor.shadowSide = THREE.DoubleSide; // the far face of a wall stops the light too, or a bright line shows along every edge
const mFrame = std(0x3a3c44, { roughness: 0.55, metalness: 0.35 });
const mDoor = std(0x2c2e36, { roughness: 0.6 });
const mDoorP = std(0x1b1c22, { roughness: 0.5 });
const mBrass = std(0xb8913a, { roughness: 0.3, metalness: 0.9 });
const mSteel = std(0x9aa0aa, { roughness: 0.35, metalness: 0.9 });

/* ---------- corridor shell (left wall has an opening for PULSYNC) ---------- */
const PZ = -2.6; // PULSYNC door centre z
add(boxG(W + 0.4, 0.1, L0 - L1), mFloor, 0, -0.05, (L0 + L1) / 2, scene);
add(boxG(W + 0.4, 0.3, L0 - L1), mCeil, 0, H + 0.15, (L0 + L1) / 2, scene);
// right wall
add(boxG(0.2, H + 0.4, L0 - L1), mWall, W / 2 + 0.1, H / 2, (L0 + L1) / 2, scene, false);
// left wall in segments around the PULSYNC opening
const lx = -W / 2 - 0.1;
add(boxG(0.2, H + 0.4, L0 - (PZ + DOOR_W / 2)), mWall, lx, H / 2, (L0 + PZ + DOOR_W / 2) / 2);
add(boxG(0.2, H + 0.4, (PZ - DOOR_W / 2) - L1), mWall, lx, H / 2, (PZ - DOOR_W / 2 + L1) / 2);
add(boxG(0.2, H - DOOR_H, DOOR_W), mWall, lx, DOOR_H + (H - DOOR_H) / 2, PZ);
// painted on the floor before the open door: this way in
const floorArrow = (() => {
  const t = canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#e8e6de'; g.beginPath(); g.moveTo(40, 256); g.lineTo(400, 40); g.lineTo(400, 168); g.lineTo(984, 168); g.lineTo(984, 344); g.lineTo(400, 344); g.lineTo(400, 472); g.closePath(); g.fill();
    g.globalCompositeOperation = 'destination-out'; // worn paint
    for (let i = 0; i < 1100; i++) { g.globalAlpha = Math.random() * 0.45; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 8, 2 + Math.random() * 3); }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), new THREE.MeshStandardMaterial({ map: t, color: 0x6a6a6a /* mostly its own light: the door's beat on white paint would set off the bloom and flash */, transparent: true, roughness: 0.6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.set(-Math.PI / 2, 0, 0); m.position.set(-0.72, 0.004, PZ - 0.05); m.userData.door = 'pulsync'; scene.add(m); return m;
})();
// on the right-hand wall: how to get around. Click it to read it close up.
const HELP = { x: W / 2 - 0.02, y: 1.5, z: -1.95, w: 1.5, h: 1.05 };
const helpFace = (() => {
  const mouse = (g, x, y, which) => { // which part is lit: -1 left, 0 wheel, 1 right
    const lit = '#f0a20b', ink = '#d6d5cf'; g.save(); g.lineWidth = 7; g.strokeStyle = ink;
    g.fillStyle = lit; g.save(); g.beginPath(); g.roundRect(x - 58, y - 88, 116, 176, 58); g.clip(); if (which) g.fillRect(which < 0 ? x - 58 : x, y - 88, 58, 74); g.restore();
    g.beginPath(); g.roundRect(x - 58, y - 88, 116, 176, 58); g.stroke(); g.beginPath(); g.moveTo(x, y - 88); g.lineTo(x, y - 14); g.moveTo(x - 58, y - 14); g.lineTo(x + 58, y - 14); g.stroke();
    g.fillStyle = which ? '#0d0e12' : lit; g.beginPath(); g.roundRect(x - 12, y - 68, 24, 42, 12); g.fill(); g.stroke(); g.restore();
  };
  const t = canvasTex(1500, 1050, (g, w, h) => {
    g.fillStyle = '#0d0e12'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2c2d33'; g.lineWidth = 6; g.strokeRect(16, 16, w - 32, h - 32);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; const X = 80;
    g.fillStyle = '#ecebe6'; let fs = 130; do { g.font = `900 ${fs -= 4}px Archivo, 'Arial Narrow', sans-serif`; } while (g.measureText('HOW TO GET AROUND').width > w - 2 * X && fs > 60); g.fillText('HOW TO GET AROUND', X, 168);
    const cols = [[-1, 'LEFT', [['Click', 'go to it, open it, play it'], ['Hold on a thing', 'pick it up and move it'], ['Hold on the room', 'slide the view']]], [0, 'MIDDLE', [['Scroll', 'closer or further'], ['Hold', 'turn the view'], ['Scroll while holding', 'lift it higher or lower']]], [1, 'RIGHT', [['Click', 'step back, put it down, close a paper']]]];
    cols.forEach(([k, name, rows], n) => {
      const x = X + n * 462; mouse(g, x + 60, 334, k); g.fillStyle = '#ecebe6'; g.font = "900 58px Archivo, 'Arial Narrow', sans-serif"; g.fillText(name, x + 148, 354);
      let y = 506; for (const [a, b] of rows) {
        g.fillStyle = '#ecebe6'; g.font = '700 36px Archivo, Arial, sans-serif'; g.fillText(a, x, y); y += 44; g.fillStyle = '#b4b7be'; g.font = '500 34px Archivo, Arial, sans-serif';
        let line = ''; for (const word of b.split(' ')) { if (g.measureText(line + ' ' + word).width > 410) { g.fillText(line, x, y); y += 40; line = word; } else line = line ? line + ' ' + word : word; } g.fillText(line, x, y); y += 58;
      }
    });
    g.fillStyle = '#2c2d33'; g.fillRect(X, 842, w - 2 * X, 3);
    const keys = [['T', 'tidy up'], ['Space', 'play or pause'], ['← ↑ ↓ →', 'the four drums'], ['A – K', 'piano, strings'], ['Esc', 'back']];
    const row = draw => { let x = 0; for (const [k, what] of keys) {
      g.font = '700 32px Archivo, Arial, sans-serif'; const kw = g.measureText(k).width + 34; if (draw) { g.strokeStyle = '#6a6d76'; g.lineWidth = 3; g.beginPath(); g.roundRect(x, -39, kw, 56, 10); g.stroke(); g.fillStyle = '#ecebe6'; g.fillText(k, x + 17, 0); }
      g.font = '500 31px Archivo, Arial, sans-serif'; if (draw) { g.fillStyle = '#b4b7be'; g.fillText(what, x + kw + 14, 0); } x += kw + 14 + g.measureText(what).width + 32;
    } return x - 32; };
    g.save(); g.translate(X, 931); const s = Math.min(1, (w - 2 * X) / row(false)); g.scale(s, s); row(true); g.restore();
  });
  const root = new THREE.Group(); root.position.set(HELP.x, HELP.y, HELP.z); root.rotation.y = -Math.PI / 2; scene.add(root);
  add(boxG(HELP.w + 0.05, HELP.h + 0.05, 0.03), std(0x3a3c44, { roughness: 0.55, metalness: 0.35 }), 0, 0, -0.006, root, false);
  const f = add(new THREE.PlaneGeometry(HELP.w, HELP.h), new THREE.MeshBasicMaterial({ map: t }), 0, 0, 0.012, root, false);
  f.userData.door = 'help'; return f;
})();
// end wall with the volume mark
const endTex = canvasTex(1024, 512, (g, w, h) => {
  g.fillStyle = '#24252b'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#d9d9d2'; g.textAlign = 'center';
  g.font = "900 230px Archivo, 'Arial Narrow', sans-serif"; g.fillText('YEAR 2', w / 2, 300);
  g.font = "700 64px 'Noto Sans TC', sans-serif"; g.fillStyle = '#7d7d76'; g.fillText('二 年 級', w / 2, 400);
});
add(boxG(W + 0.4, H + 0.4, 0.2), mWall, 0, H / 2, L1 - 0.1, scene, false);
const endSign = add(new THREE.PlaneGeometry(2.0, 1.0), new THREE.MeshStandardMaterial({ map: endTex, roughness: 0.9 }), 0, 1.75, L1 + 0.01, scene, false);
// the wall behind you, and in it the door to Year 1: the workshop's exit seen from this side (workshop/exit.js), at the same measures.
// Behind it stands a picture of the workshop taken from the doorstep and laid over a plain box from that very spot, so the last
// frame here and the first frame there are the same.
const y1 = (() => {
  const w = 1, h = 2.1, z = L0, E = new THREE.Vector3(0, 1.62, z + 0.1), T = new THREE.Vector3(0.9, 1.25, z + 9.2);
  for (const k of [-1, 1]) { add(boxG(W / 2 + 0.2 - w / 2, H + 0.4, 0.2), mWall, k * (w / 2 + (W / 2 + 0.2 - w / 2) / 2), H / 2, z + 0.1, scene, false); add(boxG(0.086, h + 0.086, 0.3), mFrame, k * (w / 2 + 0.043), (h + 0.086) / 2, z + 0.1, scene, false); }
  add(boxG(w, H + 0.2 - h, 0.2), mWall, 0, (H + 0.2 + h) / 2, z + 0.1, scene, false); add(boxG(w + 0.172, 0.086, 0.3), mFrame, 0, h + 0.043, z + 0.1, scene, false);
  const F = T.clone().sub(E).normalize(), R = new THREE.Vector3().crossVectors(F, new THREE.Vector3(0, 1, 0)).normalize(), U = new THREE.Vector3().crossVectors(R, F);
  const u = { map: { value: null }, on: { value: 0 }, dim: { value: 0.3 }, E: { value: E }, F: { value: F }, R: { value: R }, U: { value: U }, k: { value: new THREE.Vector2(1.2, 0.77) },
    iIn: { value: new THREE.Matrix3().set(0.59719, 0.35458, 0.04823, 0.076, 0.90834, 0.01566, 0.0284, 0.13383, 0.83777).invert() }, iOut: { value: new THREE.Matrix3().set(1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602).invert() } };
  const hall = new THREE.Mesh(new THREE.BoxGeometry(11, 9, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: u,
    vertexShader: 'varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    // the page's film curve is taken off the picture first, so it comes out the other end with its own colours
    fragmentShader: 'uniform sampler2D map; uniform float on, dim; uniform vec3 E, F, R, U; uniform vec2 k; uniform mat3 iIn, iOut; varying vec3 vP; void main() { vec3 d = vP - E; float w = dot(d, F); vec2 q = vec2(dot(d, R), dot(d, U)) / (max(w, .001) * k); vec3 c = mix(vec3(.72, .72, .69), texture2D(map, clamp(q * .5 + .5, .002, .998)).rgb, on * smoothstep(-.12, .42, w)); c = clamp(iOut * min(c, .93), 0., .96); vec3 a = .983729 * c - 1., b = .432951 * c - .0245786, e = .238081 * c + .000090537; gl_FragColor = vec4(iIn * ((-b - sqrt(b * b - 4. * a * e)) / (2. * a)) * dim / 1.75, 1.); }' }));
  hall.position.set(3.9, 4.5, z + 0.2 + 16); scene.add(hall);
  const pivot = new THREE.Group(); pivot.position.set(-w / 2 + 0.004, 0.004, z + 0.16); scene.add(pivot);
  const lw = w - 0.008, lh = h - 0.006, st = 0.15, g0 = 1.13, g1 = lh - 0.17, part = (a, b, c, m, x, y, zz) => { const o = add(boxG(a, b, c), m, x, y, zz, pivot, false); o.userData.door = 'year1'; return o; };
  part(st, lh, 0.05, mDoor, st / 2, lh / 2, 0); part(st, lh, 0.05, mDoor, lw - st / 2, lh / 2, 0); part(lw - st * 2, g0, 0.05, mDoor, lw / 2, g0 / 2, 0); part(lw - st * 2, lh - g1, 0.05, mDoor, lw / 2, (lh + g1) / 2, 0); part(lw - st * 2 + 0.02, 0.56, 0.008, mDoorP, lw / 2, 0.69, -0.026);
  part(0.064, 0.3, 0.008, mSteel, lw - 0.074, 1.04, -0.028); part(0.17, 0.026, 0.026, mSteel, lw - 0.138, 1.09, -0.078); part(0.024, 0.024, 0.052, mSteel, lw - 0.066, 1.09, -0.054);
  const glass = part(lw - st * 2, g1 - g0, 0.004, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.05, depthWrite: false }), lw / 2, (g0 + g1) / 2, 0); glass.receiveShadow = false;
  const tex = canvasTex(1200, 660, (g, cw, ch) => {
    g.fillStyle = '#E3B505'; g.fillRect(0, 0, cw, ch); g.strokeStyle = '#111'; g.lineWidth = 12; g.strokeRect(32, 32, cw - 64, ch - 64); g.fillStyle = '#111'; g.textAlign = 'center';
    for (const [a, b] of [[70, 70], [cw - 70, 70], [70, ch - 70], [cw - 70, ch - 70]]) { g.beginPath(); g.arc(a, b, 14, 0, 7); g.fill(); }
    g.font = "900 300px Archivo, 'Arial Narrow', sans-serif"; g.fillText('YEAR 1', cw / 2, 360, cw - 190); g.font = "700 150px 'Noto Sans TC', sans-serif"; g.fillText('一年級', cw / 2, 545);
  });
  const plate = add(new THREE.PlaneGeometry(0.6, 0.33), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.28 }), lw / 2, 0.69, -0.032, pivot, false); plate.rotation.y = Math.PI; plate.userData.door = 'year1';
  const way = add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ visible: false }), 0, h / 2, z + 0.12, scene, false); way.rotation.y = Math.PI; way.userData.door = 'year1';
  return { id: 'year1', tex, hits: [...pivot.children, way], pivot, u, eye: E, look: T, open: 0, to: 0, thru: 0,
    load() { if (u.map.value) return; u.map.value = new THREE.TextureLoader().load('img/year1.webp', t => { t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; const go = () => { renderer.initTexture(t); u.on.value = 1; drawnOnce(); }; t.image.decode ? t.image.decode().then(go, go) : go(); }); } };
})();
// skirting strips
for (const x of [-W / 2 + 0.01, W / 2 - 0.01]) add(boxG(0.02, 0.1, L0 - L1), mFrame, x, 0.05, (L0 + L1) / 2, scene, false);

/* ---------- ceiling lights: dim, flickering one far down ---------- */
const hemi = new THREE.HemisphereLight(0x8890a0, 0x1a1a20, 1.1); scene.add(hemi);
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
  // plate (the open door has a sign on the wall beside it instead)
  let plate = null;
  if (plateLines) { const tex = plateTex(plateLines, { top: plateLines.top });
  plate = add(new THREE.PlaneGeometry(0.36, 0.225), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, metalness: 0.35, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.28 }), -DOOR_W / 2, 1.62, 0.046, pivot, false); }
  let lock = null;
  if (locked) {
    // small padlock hanging on a hasp
    lock = new THREE.Group(); lock.position.set(-(DOOR_W - 0.1), 0.86, 0.07); pivot.add(lock);
    add(boxG(0.075, 0.065, 0.03), mBrass, 0, 0, 0, lock);
    const sh = add(new THREE.TorusGeometry(0.026, 0.007, 8, 20, Math.PI), mSteel, 0, 0.032, 0, lock); sh.castShadow = false;
  }
  slab.userData.door = id; if (plate) plate.userData.door = id;
  const d = { id, root, pivot, slab, plate, lock, locked, title, sub, sgn, z, open: 0, shake: 0 };
  doors.push(d);
  return d;
}
const pul = makeDoor({ id: 'pulsync', side: 'L', z: PZ, title: 'PULSYNC', locked: false });
makeDoor({ id: 'fea', side: 'R', z: -4.6, title: 'FEA', sub: 'Finite element analysis', locked: true,
  plateLines: Object.assign([['FEA', "900 120px Archivo, sans-serif", 80], ['Finite element analysis', "600 40px Archivo, sans-serif", 70], ['— locked —', "italic 500 32px Archivo, sans-serif", 0]], { top: 190 }) });
makeDoor({ id: 'thermo', side: 'L', z: -6.8, title: 'Thermofluids', locked: true,
  plateLines: Object.assign([['THERMOFLUIDS', "900 86px Archivo, sans-serif", 80], ['Year 2 module', "600 40px Archivo, sans-serif", 70], ['— locked —', "italic 500 32px Archivo, sans-serif", 0]], { top: 190 }) });
makeDoor({ id: 'elec', side: 'R', z: -9.0, title: 'Electronics 2', locked: true,
  plateLines: Object.assign([['ELECTRONICS 2', "900 80px Archivo, sans-serif", 76], ['Signals, systems & control', "600 36px Archivo, sans-serif", 70], ['— locked —', "italic 500 32px Archivo, sans-serif", 0]], { top: 190 }) });
// the sign beside it, on the corridor wall on the near side of the door
const signTex = canvasTex(1024, 820, (g, w, h) => {
  g.fillStyle = '#0d0e12'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#2c2d33'; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28);
  g.textAlign = 'left'; g.fillStyle = '#8b8f99'; g.font = "600 34px 'JetBrains Mono', monospace";
  g.fillText('PHYSICAL COMPUTING · YEAR 2', 70, 120);
  const grd = g.createLinearGradient(70, 0, w - 70, 0); ['#e5484d', '#f0a20b', '#12a58a', '#8a5cf6'].forEach((c, i) => grd.addColorStop(i / 3, c));
  let fs = 220; g.font = `900 ${fs}px Archivo, 'Arial Narrow', sans-serif`; while (g.measureText('PULSYNC').width > w - 140 && fs > 80) { fs -= 6; g.font = `900 ${fs}px Archivo, 'Arial Narrow', sans-serif`; }
  g.fillStyle = grd; g.fillText('PULSYNC', 66, 340);
  g.fillStyle = '#d6d5cf'; g.font = "italic 600 54px Archivo, sans-serif"; g.fillText('A multisensory experience', 70, 430);
  g.fillStyle = '#a2a6ad'; g.font = "700 40px Archivo, sans-serif"; g.fillText('Francis Soo-Hoo & Chinemerem Afoka', 70, 510);
  g.fillStyle = '#2c2d33'; g.fillRect(70, 570, w - 140, 3);
  g.fillStyle = '#ecebe6'; g.font = "900 62px Archivo, sans-serif"; g.fillText('READY TO DIVE INTO', 70, 670); g.fillText('THE WORLD OF PULSYNC?', 70, 740);
});
const sign = new THREE.Group(); sign.position.set(-W / 2 + 0.02, 1.42, PZ + DOOR_W / 2 + 0.52); sign.rotation.y = Math.PI / 2; scene.add(sign);
add(boxG(0.66, 0.54, 0.025), mFrame, 0, 0, -0.005, sign, false);
const signFace = add(new THREE.PlaneGeometry(0.62, 0.497), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.35, metalness: 0.1, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.55 }), 0, 0, 0.01, sign, false);
signFace.userData.door = 'pulsync';
const AJAR = 0.8; // radians: half open, once you have come up to it. Until then it is shut, dark and quiet

/* ---------- the studio behind PULSYNC's door: the same set as the studio page ---------- */
// room-kit.js works in mm with the entrance in its front wall (z = +3300) at x = 0. Here that wall is
// the corridor's left wall, so the kit is turned a quarter, scaled to metres and slid behind the door.
const kit = window.buildPulsyncRoom(THREE, { product: true, media: '../pulsync/media/', blueprints: '../pulsync/visualiser/model/blueprints/' });
const room = kit.group;
room.scale.setScalar(0.001); room.rotation.y = Math.PI / 2; room.position.set(-5.0, 0.77, PZ);
scene.add(room);
const S2C = (x, y, z) => new THREE.Vector3(-5.0 + z / 1000, 0.77 + y / 1000, PZ - x / 1000); // studio mm -> corridor m
const TX = -5.0, TZ = PZ; // the table
const balls = kit.balls; // kick, snare, bass, hi-hat
const prodC = new THREE.Group(); prodC.scale.setScalar(1.6); prodC.position.z = kit.PROD_Z; room.add(prodC); balls.forEach(b => prodC.add(b)); const topLeds = kit.productLeds(prodC); // the machine, larger than life as in the studio
window.loadPulsyncModel?.(THREE, '../pulsync/visualiser/model/', { linearColors: true }).then(parts => { parts.forEach(({ mesh }) => prodC.add(mesh)); window.pulsyncFuse(THREE, parts.map(p => p.mesh), m => m.parent, m => m.material.uuid); shade = true; }).catch(() => {});
kit.fuse(); room.updateMatrixWorld(true);
// lights for the room (physical units here)
// The beat's light throws shadows in six directions, so the whole room is drawn six more times for it. Little in there moves,
// so they are only drawn again when the door does, or when something in the room has been put somewhere else.
let shade = true, shadeOpen = -1; renderer.shadowMap.autoUpdate = false;
renderer.domElement.addEventListener('webglcontextrestored', () => { shade = true; });
const pulse = new THREE.PointLight(0xffffff, 0, 14, 1.6);
pulse.position.set(-3.2, 2.4, PZ + 0.3); pulse.castShadow = true;
pulse.shadow.mapSize.set(512, 512); pulse.shadow.bias = -0.002; pulse.shadow.normalBias = 0.03; pulse.shadow.camera.near = 0.1; pulse.shadow.camera.far = 12;
scene.add(pulse);
const lampR = new THREE.SpotLight(0xffd9a8, 0.6, 3, 0.75, 0.6, 2);
kit.lamp.head.getWorldPosition(lampR.position); lampR.target.position.copy(S2C(kit.lamp.aim.x, kit.lamp.aim.y, kit.lamp.aim.z));
scene.add(lampR, lampR.target); let lampOn = true; // switched off it only goes dark: taking a light away would make every material compile again
const screenGlow = new THREE.PointLight(0x6d7cff, 5, 6, 2); screenGlow.position.copy(S2C(0, kit.SCREEN.y, kit.SCREEN.z + 700)); scene.add(screenGlow);
const neonL = new THREE.PointLight(0xffffff, 3, 5, 2); neonL.position.copy(S2C(0, 2400, kit.WZ + 400)); scene.add(neonL);
const moonL = new THREE.PointLight(0x6d7fc9, 5, 8, 2); moonL.position.copy(S2C(-kit.WX + 500, 1400, -1400)); scene.add(moonL);
const key = new THREE.SpotLight(0xfff1d6, 14, 7, 0.42, 0.7, 2); key.position.copy(S2C(380, 2900, 900)); key.target.position.copy(S2C(0, 0, 0)); scene.add(key, key.target); // the track light on the desk
const kitL = new THREE.PointLight(0xffc89a, 4, 4, 2); kitL.position.copy(S2C(1900, 900, -1100)); scene.add(kitL);
const deskL = new THREE.PointLight(0xffb46a, 0, 2.6, 1.6); deskL.position.copy(S2C(-250, 520, 250)); scene.add(deskL); // lamp and candle light spread over the desk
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
  inside: { p: new THREE.Vector3(), t: new THREE.Vector3() },
  help: { p: new THREE.Vector3(), t: new THREE.Vector3() },
};
// where the walk in ends: exactly the studio's own home view (roomHome in studio-room.js), same lens
const insideFov = () => (camera.aspect < 1 ? 58 : 50);
function setInside() {
  const tall = camera.aspect < 1;
  VIEWS.inside.p.copy(tall ? S2C(-450, 1300, 3050) : S2C(-650, 1150, 2950)); VIEWS.inside.t.copy(tall ? S2C(0, 650, -300) : S2C(0, 620, -300));
}
setInside();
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
let ac = null, lp = null, out = null, bar = null, src = null, loopT0 = 0;
const BAR = BEAT * 4;
// The beat is one pre-mixed bar that the audio thread loops, so a busy frame can never push it off. The lights
// follow it: p0 is when a bar started on the page clock, corrected to the audio clock whenever the two part.
let p0 = performance.now() / 1000;
function beatNow() {
  const w = performance.now() / 1000;
  if (src && ac.state === 'running') { const a = ac.currentTime - loopT0; if (Math.abs(a - (w - p0)) > 0.03) p0 = w - a; }
  return w - p0;
}
function mixBar(smp) {
  const n = Math.round(BAR * ac.sampleRate), b = ac.createBuffer(2, n, ac.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    smp.forEach((s, i) => { if (!s) return; const x = s.getChannelData(Math.min(c, s.numberOfChannels - 1)), o = Math.round(i * BEAT * ac.sampleRate); for (let k = 0; k < x.length; k++) d[(o + k) % n] += x[k]; });
  }
  return b;
}
function startLoop(barMs) { // barMs: when a bar started, in absolute ms (the studio's beat, on the way out)
  if (barMs) p0 = (barMs - performance.timeOrigin) / 1000;
  if (!ac || !bar || ac.state !== 'running') return;
  try { src?.stop(); } catch (e) {}
  const at = ac.currentTime + 0.03, off = (((performance.now() / 1000 + 0.03 - p0) % BAR) + BAR) % BAR;
  src = ac.createBufferSource(); src.buffer = bar; src.loop = true; src.connect(lp); src.start(at, off); loopT0 = at - off;
}
// Opening the sound device can stop everything for a fifth of a second, so that is done early, while the visitor stands in
// the hall (warmRoom); it stays silent until they click something.
let mixed = null, soundOn = false;
function audioReady() {
  if (ac || muted || vol === 0) return;
  try { ac = new AudioContext(); } catch (e) { return; }
  ac.suspend().catch(() => {});
  lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; lp.Q.value = 0.7;
  out = ac.createGain(); out.gain.value = 0; lp.connect(out).connect(ac.destination);
  stepOut = ac.createGain(); stepOut.gain.value = vol * 1.3; stepOut.connect(ac.destination);
  mixed = Promise.all(['Kick', 'Snare', 'HiHat', 'Bass'].map(n => fetch(`../pulsync/visualiser/audio/${n}.wav`).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).catch(() => null)))
    .then(s => { bar = mixBar(s); });
}
function audioOn() {
  audioReady(); if (!ac || soundOn) return; soundOn = true;
  ac.resume().catch(() => {}); // (in the click itself, or some browsers refuse)
  feet.warm(); mixed.then(() => ac.resume()).then(() => { if (!embIn) startLoop(); }).catch(() => {});
}
document.addEventListener('visibilitychange', () => { // the beat rests while the tab is hidden, as on the Year 1 page
  if (!soundOn || embIn) return; if (document.hidden) ac.suspend().catch(() => {}); else ac.resume().then(() => { if (!embIn) startLoop(); }).catch(() => {});
});
const HALL = 0.028, DOOR = 0.11; // faint in the hall once the door is open; a soft thud beside it
function setMuffle(level, open, tc = 0.25) { // level 0..1 loudness, open 0..1 filter
  if (!ac) return; const t = ac.currentTime;
  out.gain.setTargetAtTime(level * vol * 0.9, t, tc);
  lp.frequency.setTargetAtTime(260 + open * open * 4200, t, 0.25);
}
// footsteps, and the door: recordings, shared with the workshop
const feet = foley(() => ac && soundOn && ac.state === 'running' && !muted ? { c: ac, to: stepOut } : null); let stepOut = null;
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
const hits = doors.flatMap(d => [d.slab, d.plate]).filter(Boolean).concat(doorway, signFace, floorArrow, helpFace, y1.hits), help = { id: 'help' };
let hover = null;
function pick(e) {
  const r = renderer.domElement.getBoundingClientRect();
  ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  const h = ray.intersectObjects(hits, false)[0];
  const id = h?.object.userData.door; return id === 'help' ? help : id === 'year1' ? y1 : id ? doors.find(d => d.id === id) : null;
}
renderer.domElement.addEventListener('pointermove', e => {
  hover = view === 'hall' ? pick(e) : (view === 'pulsync' ? (pick(e)?.locked ? null : pul) : view === 'help' ? help : null);
  renderer.domElement.style.cursor = hover ? 'pointer' : '';
});
const toast = document.getElementById('cor-toast');
let toastT = 0;
function say(html) { toast.innerHTML = html; toast.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('on'), 2200); }
renderer.domElement.addEventListener('click', e => {
  audioOn(); if (ac?.state === 'suspended') ac.resume();
  if (fly || glide || walk) return;
  if (view === 'help') { closeHelp(); return; }
  const d = pick(e);
  if (d === y1) { toYear1(); return; }
  if (d === help) { if (view === 'hall') openHelp(); else enter(); return; }
  if (d?.locked) { d.shake = 1; rattle(); say(`<b>${d.title}</b> · locked. This project is still being written.`); return; }
  if (view === 'pulsync') enter(); // at the door, a click anywhere goes in
  else if (d && view === 'hall') approach();
});
// right-click: step back to where you were
renderer.domElement.addEventListener('contextmenu', e => { e.preventDefault(); if (fly) return; if (view === 'help') closeHelp(); else if (view === 'pulsync' && !entering) back(); else if (view === 'hall' && wk < 0 && !walk) glideTo(0); });
// the instructions on the wall: walk up to them, and back
function setHelp() { const th = Math.tan(corridorFov() * Math.PI / 360), d = Math.min(2.9, Math.max(HELP.h / 2 / th * 1.28, HELP.w / 2 / (th * camera.aspect) * 1.08)); VIEWS.help.p.set(HELP.x - d, HELP.y - 0.02, HELP.z); VIEWS.help.t.set(HELP.x, HELP.y - 0.04, HELP.z); }
function openHelp() { if (fly || walk || entering || view !== 'hall') return; setHelp(); hover = null; ui.dataset.view = 'moving'; flyTo('help', 1.4, () => { ui.dataset.view = 'help'; document.getElementById('cor-help-back').focus({ preventScroll: true }); }); }
function closeHelp() { if (fly || view !== 'help') return; ui.dataset.view = 'moving'; flyTo('hall', 1.3, () => { ui.dataset.view = 'hall'; document.getElementById('cor-controls').focus({ preventScroll: true }); }); }
document.getElementById('cor-controls').onclick = openHelp; document.getElementById('cor-help-back').onclick = closeHelp;
// The door is shut when you arrive. Coming up to it swings it half open: that is when the light and the music come.
let met = false;
function meet() {
  if (met) return; met = true; openTarget = AJAR; feet.play('open', 0.5); feet.play('creak', 0.2, { wait: 0.25 }); setMuffle(DOOR, 0.03, 0.9);
}
function atDoor() { view = 'pulsync'; ui.dataset.view = 'pulsync'; setMuffle(DOOR, 0.03); setTimeout(embed, 60); }
function approach() {
  ui.dataset.view = 'moving'; if (!emb) prefetch(); if (reduce) meet();
  if (met) setMuffle(DOOR, 0.03);
  flyTo('pulsync', 2.3, () => { wk = wkS = 1; ui.dataset.view = 'pulsync'; document.getElementById('cor-enter').focus({ preventScroll: true }); setTimeout(embed, 60); }); // (loading it is heavy: never during the walk)
}
function back() {
  ui.dataset.view = 'moving'; setMuffle(HALL, 0);
  flyTo('hall', 1.7, () => { wk = wkS = 0; ui.dataset.view = 'hall'; });
}
// scrolling (or a finger moved up the screen) walks you to the door, and on through it
// (-1 is the other way: turned round, in front of the door back to Year 1)
let wk = 0, wkS = 0, push = 0, rest = 0, restFor = 0;
const TURN = { p: new THREE.Vector3(0.22, 1.62, 0.35), a0: Math.atan2(-0.6, -8.4), a1: Math.atan2(-0.22, 2.75), b0: -0.032, b1: -0.12 };
function pose() {
  const k = Math.abs(wkS), e = k * k * (3 - 2 * k);
  if (wkS >= 0) { cam.p.lerpVectors(VIEWS.hall.p, VIEWS.pulsync.p, e); cam.t.lerpVectors(VIEWS.hall.t, VIEWS.pulsync.t, e); return; }
  const a = TURN.a0 + (TURN.a1 - TURN.a0) * e, b = TURN.b0 + (TURN.b1 - TURN.b0) * e, n = 8.4 - 5 * e; cam.p.lerpVectors(VIEWS.hall.p, TURN.p, e); cam.t.set(cam.p.x + Math.sin(a) * n, cam.p.y + Math.tan(b) * n, cam.p.z + Math.cos(a) * n);
}
let glide = null;
// the first drawing of anything costs a moment: the wall behind you is drawn once, unseen, while you stand still
function drawnOnce() {
  if (fly || walk || glide || entering || wkS !== wk || toLoad.length || warmAt) { setTimeout(drawnOnce, 400); return; }
  const c = camera.clone(), was = renderer.getRenderTarget(); c.position.copy(TURN.p); c.lookAt(0, 1.3, L0); c.updateMatrixWorld(); renderer.setRenderTarget(composer.readBuffer); renderer.render(scene, c); renderer.setRenderTarget(was);
}
function glideTo(to, done) { if (to < 0) y1.load(); if (reduce) { wk = wkS = to; view = 'hall'; pose(); done?.(); return; } glide = { a: wkS, b: to, t: 0, dur: 0.7 + Math.abs(wkS - to) * 1.15, done }; }
// back into the workshop: turn round, the door opens, and you walk through it
function toYear1() {
  if (walk || entering || fly || glide || embIn) return; audioOn(); prefetchYear1();
  if (view === 'help') { ui.dataset.view = 'moving'; flyTo('hall', 1.1, () => { wk = wkS = 0; toYear1(); }); return; }
  if (wkS > -0.97) glideTo(-1, through); else through();
}
function through() {
  if (walk || entering) return; if (reduce) { leaveYear1(); return; } y1.load(); y1.to = 1; ui.dataset.view = 'entering'; feet.play('open', 0.5); feet.play('creak', 0.2, { wait: 0.15 }); setMuffle(0, 0, 0.7);
  const a = camera.aspect, k = Math.tan(23 * Math.PI / 180), lens = Math.min(74, Math.max(46, 2 * Math.atan(a >= 1.5 ? k : k * 1.5 / a) * 180 / Math.PI)); // the workshop's own
  walk = { path: new THREE.CatmullRomCurve3([cam.p.clone(), new THREE.Vector3(0.1, 1.62, 1.8), y1.eye.clone()]), even: true, ft: cam.t.clone(), tt: y1.look.clone(), tk: 1, fov0: camera.fov, fov1: lens, fa: 0, fb: 1, k: 0, dur: 2.3, wait: 0.55, each: k => { y1.thru = k; }, done: leaveYear1 };
}
let leftFor1 = false;
function leaveYear1() {
  leftFor1 = true; let snap = null; if (!reduce) try { snap = snapshot(); } catch (e) {} frozen = true;
  try { sessionStorage.setItem('year2-walk', '1'); if (snap) sessionStorage.setItem('year2-snap', snap); } catch (e) { try { sessionStorage.removeItem('year2-snap'); } catch (_) {} }
  location.href = '../';
}
let fetched1 = false;
function prefetchYear1() { if (fetched1) return; fetched1 = true; for (const h of ['../', '../css/style.css', '../workshop/workshop.css', '../workshop/workshop.js', '../workshop/look.js', '../workshop/shell.js', '../workshop/decor.js']) { const l = document.createElement('link'); l.rel = 'prefetch'; l.href = h; document.head.appendChild(l); } }
function walkBy(d) {
  if (fly || walk || entering || embIn || glide) return; if (view === 'help') { if (d < 0) closeHelp(); return; }
  audioOn(); if (reduce) { push += d; if (Math.abs(push) > 160) { const on = push > 0; push = 0; if (view === 'hall') { if (wk < 0) { if (on) glideTo(0); else through(); } else if (on) approach(); else glideTo(-1); } else if (on) enter(); else back(); } return; }
  if (view === 'pulsync' && d > 0 && wk === 1) { if ((push += d) > 380) { push = 0; enter(); } return; }
  if (wk === -1 && d < 0) { if ((push -= d) > 380) { push = 0; through(); } else if (push > 60) say('Keep scrolling to go back into Year 1'); return; }
  push = 0; const now = performance.now(), was = wk;
  if (wk === 0 && now - rest < 320 && Math.sign(d) === restFor) { rest = now; return; } // coming back from a door you stop in the middle; the same push does not carry you on to the other one
  wk = Math.min(1, Math.max(-1, wk + d / 1100)); if (was * wk < 0) { wk = 0; rest = now; restFor = Math.sign(d); }
  if (wk > 0.1 && !emb) prefetch(); if (wk < 0) { y1.load(); if (wk < -0.3) prefetchYear1(); }
}
host.addEventListener('wheel', e => { e.preventDefault(); walkBy(Math.min(160, Math.max(-160, e.deltaY * (e.deltaMode ? 32 : 1)))); }, { passive: false });
let ty = null; renderer.domElement.addEventListener('touchstart', e => { ty = e.touches.length === 1 ? e.touches[0].clientY : null; }, { passive: true });
renderer.domElement.addEventListener('touchmove', e => { if (ty === null) return; const y = e.touches[0].clientY; walkBy((ty - y) * 3); ty = y; }, { passive: true });
let entering = false, walk = null;
// Load the studio's files while the visitor stands at the door, so the room is ready when they walk in.
let fetched = false;
function prefetch() {
  if (fetched) return; fetched = true;
  const v = '../pulsync/visualiser/';
  ['../pulsync/', '../pulsync/pulsync.css', '../pulsync/pulsync.js', v + '?theme=dark&room=1&arrive=1', v + 'vendor/three.min.js', v + 'vendor/OrbitControls.js', v + 'patterns.js', v + 'studio-project.js', v + 'live-bela.js', v + 'studio-room.js', v + 'room-kit.js', v + 'room-physics.js', v + 'model/load.js', v + 'model/pulsync.json', v + 'model/pulsync.bin.gz',
   v + 'audio/room.mp3', v + 'audio/Kick.wav', v + 'audio/Snare.wav', v + 'audio/Bass.wav', v + 'audio/HiHat.wav', v + 'audio/events.csv', v + 'audio/create_backing.mp3']
    .forEach(href => { const l = document.createElement('link'); l.rel = 'prefetch'; l.href = href; document.head.appendChild(l); });
}
// The last frame of the walk is handed to the PULSYNC page, which holds it until the studio,
// standing on the same spot with the same lens, is ready underneath, and then dissolves into it.
function snapshot() {
  composer.render();
  const src = renderer.domElement, k = Math.min(1, 1600 / src.width);
  const c = document.createElement('canvas'); c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.82);
}
let frozen = false;
/* ---------- seamless entry: the PULSYNC page is loaded underneath while you walk, waiting at the door ----------
   It sits in a hidden full-window frame with the studio held at the spot where the walk ends; at the end of
   the walk it fades in over the frozen corridor and walks on to the desk, and the address becomes /pulsync/.
   Back (the browser's, the page's '← Year 2', or right-clicking out of the room) fades it away and walks you
   back out to the door. If it is not ready in time, the page is opened the old way. */
let emb = null, embReady = false, embIn = false, embWait = 0;
const ORIGIN = location.origin, TITLE = document.title;
function embed() {
  if (emb || !('postMessage' in window)) return;
  emb = document.createElement('iframe');
  emb.id = 'pul-embed'; emb.title = 'PULSYNC studio'; emb.allow = 'autoplay; fullscreen'; emb.tabIndex = -1;
  emb.setAttribute('aria-hidden', 'true');
  emb.src = '../pulsync/?via=corridor';
  document.body.appendChild(emb);
}
// Load it while the visitor is still looking around the hall, so nothing heavy happens when the door is clicked.
// Not on phones or with data saving on: there it waits until they walk up to the door.
if (!matchMedia('(pointer: coarse), (max-width: 760px)').matches && !navigator.connection?.saveData) {
  const idle = window.requestIdleCallback || (f => setTimeout(f, 200));
  const soon = () => setTimeout(() => idle(() => embed(), { timeout: 3000 }), 1200);
  document.readyState === 'complete' ? soon() : addEventListener('load', soon, { once: true });
}
addEventListener('message', e => {
  if (e.origin !== ORIGIN || !e.data || !emb || e.source !== emb.contentWindow) return;
  const m = e.data.pulsyncEmbed;
  if (m === 'ready') { embReady = true; if (embWait) { clearTimeout(embWait); embWait = 0; showEmbed(); } }
  if (m === 'exit' && embIn) { if (history.state?.pulsync) history.back(); else hideEmbed(); }
  if (m === 'title') document.title = e.data.title || TITLE;
});
function showEmbed() {
  resetStudio();
  frozen = true; embIn = true;
  setMuffle(0, 0.7, 0.12); setTimeout(() => { if (embIn) ac?.suspend().catch(() => {}); }, 900); // the studio takes the beat over
  emb.removeAttribute('aria-hidden'); emb.tabIndex = 0;
  emb.classList.add('on'); document.documentElement.classList.add('in-studio');
  emb.contentWindow.postMessage({ pulsyncEmbed: 'enter', bar: performance.timeOrigin + p0 * 1000 }, ORIGIN);
  if (!history.state?.pulsync) history.pushState({ pulsync: 1 }, '', '../pulsync/');
  try { document.title = emb.contentDocument.title; } catch (e) {}
  setTimeout(() => { try { emb.focus(); emb.contentWindow.focus(); } catch (e) {} }, 50);
}
function hideEmbed() {
  if (!embIn) return; embIn = false;
  emb.classList.remove('on'); emb.setAttribute('aria-hidden', 'true'); emb.tabIndex = -1;
  document.documentElement.classList.remove('in-studio'); document.title = TITLE;
  let at = null; try { at = emb.contentWindow.document.getElementById('viz-frame').contentWindow.__pvOut(); } catch (e) {} // where you stood, and the studio's beat
  const barMs = at?.bar;
  if (soundOn) ac.resume().then(() => { if (!embIn) startLoop(barMs); }).catch(() => {}); else startLoop(barMs);
  clock.getDelta(); frozen = false; walk = null;
  returnFromStudio(at);
  resetDue = true;
}
// The studio goes back to its opening view (two frames of drawing) once you are standing still again, not while you walk out
let resetDue = false;
function resetStudio() { if (!resetDue) return; resetDue = false; try { emb.contentWindow.postMessage({ pulsyncEmbed: 'reset' }, ORIGIN); } catch (e) {} }
addEventListener('popstate', e => {
  if (e.state?.pulsync) { if (!embIn && emb && embReady) { view = 'inside'; setInside(); dark = 1; cam.p.copy(VIEWS.inside.p); cam.t.copy(VIEWS.inside.t); camera.fov = insideFov(); camera.updateProjectionMatrix(); entering = met = true; wk = wkS = 1; openTarget = pul.open = 1.65; showEmbed(); } }
  else if (embIn) hideEmbed();
});
function go() {
  if (emb && embReady) { showEmbed(); return; }
  if (emb && !embWait) { frozen = true; embWait = setTimeout(() => { embWait = 0; goPage(); }, 8000); return; }
  goPage();
}
function goPage() {
  let snap = null; try { snap = snapshot(); } catch (e) {}
  frozen = true;
  try { sessionStorage.setItem('pulsync-walk', '1'); if (snap) sessionStorage.setItem('pulsync-walk-snap', snap); } catch (e) { try { sessionStorage.removeItem('pulsync-walk-snap'); } catch (_) {} }
  location.href = '../pulsync/';
}
function enter() {
  if (entering || fly) return; entering = true; setInside(); roomLit = false; lampOn = true; resetStudio();
  embed();
  ui.dataset.view = 'entering';
  setMuffle(0.26, 0.7, 0.9);
  met = true; if (openTarget < 1) feet.play('creak', 0.12, { at: 0.4, len: 1.4 });
  openTarget = 1.65;
  view = 'inside';
  if (reduce) { cam.p.copy(VIEWS.inside.p); cam.t.copy(VIEWS.inside.t); camera.fov = insideFov(); camera.updateProjectionMatrix(); requestAnimationFrame(() => requestAnimationFrame(go)); return; }
  // through the doorway (the door swings first), then across the room towards the desk
  const path = new THREE.CatmullRomCurve3([cam.p.clone(), new THREE.Vector3(-0.55, 1.58, PZ + 0.35), new THREE.Vector3(-1.25, 1.68, PZ + 0.3), VIEWS.inside.p.clone()]);
  walk = { path, ft: cam.t.clone(), tt: VIEWS.inside.t.clone(), fov0: camera.fov, fov1: insideFov(), fa: 0.3, fb: 1, k: 0, dur: 3, wait: 0.35, done: go };
}
function stepWalk(dt) {
  if (walk.wait > 0) { walk.wait -= dt; if (walk.fa === 0) { camera.fov = walk.fov0; camera.updateProjectionMatrix(); } return; }
  walk.k = Math.min(1, walk.k + dt / walk.dur);
  const k = walk.k < 0.5 ? 2 * walk.k * walk.k : 1 - Math.pow(-2 * walk.k + 2, 2) / 2;
  if (walk.even) walk.path.getPointAt(k, cam.p); else walk.path.getPoint(k, cam.p);
  cam.p.y += Math.abs(Math.sin(k * Math.PI * 5)) * 0.03 * Math.sin(k * Math.PI); // footsteps
  cam.t.lerpVectors(walk.ft, walk.tt, Math.min(1, k * (walk.tk || 1.25)));
  // ease between the corridor's lens and the studio camera's
  const f = Math.min(1, Math.max(0, (k - walk.fa) / (walk.fb - walk.fa))); camera.fov = walk.fov0 + (walk.fov1 - walk.fov0) * f * f * (3 - 2 * f); camera.updateProjectionMatrix();
  walk.each?.(walk.k);
  if (walk.k >= 1) { const w = walk; walk = null; w.done?.(); }
}
const corridorFov = () => (camera.aspect < 0.8 ? 72 : 55);
// Back from the studio: you stand exactly where you stood in there, and back out through the door in one move.
// The room stays as dark as you left it; the light behind the door comes up again once you are outside.
function returnFromStudio(at) {
  view = 'inside'; entering = met = true; wk = wkS = 1; ui.dataset.view = 'entering'; setInside();
  kit.placeThings(at?.things); shade = true; // anything moved about in the studio lies where it was left
  if (at) { cam.p.copy(S2C(...at.p)); cam.t.copy(S2C(...at.t)); camera.fov = at.fov; roomLit = !!at.lights; lampOn = at.lamp !== false; }
  else { cam.p.copy(VIEWS.inside.p); cam.t.copy(VIEWS.inside.t); camera.fov = insideFov(); }
  camera.updateProjectionMatrix(); dark = 1; openTarget = pul.open = 1.65;
  setMuffle(0.16, 0.4);
  const arrive = () => { setMuffle(DOOR, 0.02); entering = false; openTarget = AJAR; view = 'pulsync'; ui.dataset.view = 'pulsync'; document.getElementById('cor-enter').focus({ preventScroll: true }); embed(); setTimeout(resetStudio, 250); };
  if (reduce) { cam.p.copy(VIEWS.pulsync.p); cam.t.copy(VIEWS.pulsync.t); camera.fov = corridorFov(); camera.updateProjectionMatrix(); arrive(); return; }
  const p = cam.p.clone(), pts = [p];
  if (p.x < -3.4) pts.push(new THREE.Vector3(-2.7, Math.max(1.75, (p.y + 1.9) / 2), PZ + 0.5)); // from deep in the room, over the desk first
  pts.push(new THREE.Vector3(-1.25, 1.62, PZ + 0.3), new THREE.Vector3(-0.55, 1.58, PZ + 0.35), VIEWS.pulsync.p.clone());
  const path = new THREE.CatmullRomCurve3(pts), dur = Math.min(3.8, 1.7 + path.getLength() * 0.4);
  walk = { path, even: true, ft: cam.t.clone(), tt: VIEWS.pulsync.t.clone(), tk: 1, fov0: camera.fov, fov1: corridorFov(), fa: 0, fb: 1, k: 0, dur, wait: 0,
    each: k => { if (k > 0.72) openTarget = AJAR; }, done: arrive };
}
document.getElementById('cor-go').onclick = () => { audioOn(); approach(); };
document.getElementById('cor-enter').onclick = () => { audioOn(); enter(); };
document.getElementById('cor-back').onclick = back;
document.getElementById('cor-y1').onclick = document.getElementById('cor-out-go').onclick = toYear1; document.getElementById('cor-out-back').onclick = () => { if (!walk && !glide) glideTo(0); };
document.getElementById('cor-year1').onclick = e => { if (e.ctrlKey || e.metaKey || e.shiftKey || e.button || walk || entering || fly || glide) return; e.preventDefault(); toYear1(); };
addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (view === 'pulsync') back(); else if (view === 'help') closeHelp(); else if (view === 'hall' && wk < 0 && !walk && !glide) glideTo(0); });
addEventListener('pageshow', e => { if (e.persisted) { clock.getDelta(); frozen = false; entering = false; walk = null; camera.fov = corridorFov(); camera.updateProjectionMatrix(); resize(); if (leftFor1) { leftFor1 = false; y1.open = y1.to = y1.thru = 0; glide = null; wk = wkS = 0; view = ui.dataset.view = 'hall'; pose(); setMuffle(HALL, 0); return; } met = true; wk = wkS = 1; openTarget = AJAR; pul.open = AJAR; cam.p.copy(VIEWS.pulsync.p); cam.t.copy(VIEWS.pulsync.t); view = 'pulsync'; ui.dataset.view = 'pulsync'; } });

/* ---------- loop ---------- */
let openTarget = 0, dark = 0, roomLit = false; // dark 0..1: the room as seen from inside (as dark as the studio), roomLit: its lights were left on
function resize() {
  const w = host.clientWidth, h = host.clientHeight;
  renderer.setSize(w, h, false); composer.setSize(w, h); bloom.setSize(w, h);
  if (w && h) kit.laptop.fit(w, h);
  camera.aspect = w / h; if (!walk && !entering) camera.fov = corridorFov(); camera.updateProjectionMatrix();
  if (view === 'help') { setHelp(); if (!fly) { cam.p.copy(VIEWS.help.p); cam.t.copy(VIEWS.help.t); } }
}
new ResizeObserver(resize).observe(host); resize();
// The room behind the door is made ready while the visitor is still in the hall: its materials are compiled in the background
// and its pictures go to the graphics card one a frame, so nothing catches when the door first comes into view.
const toLoad = []; let warmAt = 40;
function warmRoom() {
  const seen = new Set(); room.traverse(o => { for (const m of o.material ? [].concat(o.material) : []) for (const t of Object.values(m)) if (t?.isTexture && !seen.has(t)) { seen.add(t); toLoad.push(t); } });
  toLoad.push(y1.tex); const was = renderer.getRenderTarget(); renderer.setRenderTarget(composer.readBuffer); // (compiled for where the frames are really drawn)
  renderer.compileAsync(scene, camera).catch(() => {}); renderer.setRenderTarget(was);
  setTimeout(audioReady, 300); setTimeout(() => y1.load(), 2500);
}
const clock = new THREE.Clock(); let lastBeat = -1;
const tune = window.pulsyncTuner(k => { const r = Math.max(0.75, fullRes * k); renderer.setPixelRatio(r); composer.setPixelRatio(r); resize(); });
const embLoading = () => !!emb && !embReady; // (the studio loading behind the door makes frames late whatever the resolution)
function frame() {
  if (frozen) { requestAnimationFrame(frame); return; } // hold the last frame while the next page loads
  const took = clock.getDelta(), dt = Math.min(0.05, took), t = clock.elapsedTime;
  if (!embLoading()) tune(took);
  if (warmAt && !--warmAt) warmRoom(); else if (toLoad.length) { const t = toLoad.pop(); if (t.image?.complete !== false) renderer.initTexture(t); }
  // beat
  const bt = Math.max(0, beatNow()), b = Math.floor(bt / BEAT), ph = (bt / BEAT) % 1, v = b % 4;
  if (b !== lastBeat) {
    lastBeat = b; pulse.color.setHex(VOICE[v]); gapM.color.setHex(VOICE[v]);
  }
  const env = reduce ? 0.6 : Math.exp(-ph * 3.2);
  const outside = view !== 'inside';
  dark += ((outside ? 0 : 1) - dark) * Math.min(1, dt * (outside ? 1.6 : 2.2));
  const near = view === 'hall' ? 1 : 1.15, D0 = 1 - dark, glow = Math.min(1, pul.open / 0.5), D = D0 * glow * glow * (3 - 2 * glow); // no light at all while the door is shut
  pulse.intensity = (6 + 40 * env) * near * D + (2 + 13 * env) * dark;
  hemi.intensity = 1.1 * D0 + (roomLit ? 0.6 : 0.12) * dark;
  screenGlow.intensity = 5 * D + 2 * dark; neonL.intensity = 3 * D + (0.7 + env) * dark; moonL.intensity = 5 * D + 2 * dark;
  key.intensity = 14 * D + (roomLit ? 18 : 4) * dark; kitL.intensity = 4 * D + (roomLit ? 5 : 0) * dark; lampR.intensity = lampOn ? 0.6 + 1.1 * dark : 0; deskL.intensity = 0.8 * dark; bloom.strength = (0.9 - 0.65 * dark) * (1 - y1.thru); kit.group.visible = pul.open > 0.002;
  lamps.forEach((l, i) => { l.l.intensity = l.base * (1 - 0.85 * dark) * (i ? 1 : 1 + 1.4 * y1.open); }); // (daylight comes in when the Year 1 door opens)
  if (y1.open !== y1.to) { y1.open += (y1.to - y1.open) * (1 - Math.exp(-dt * 3.4)); if (Math.abs(y1.to - y1.open) < 0.001) y1.open = y1.to; } y1.pivot.rotation.y = y1.open * 1.72; y1.u.dim.value = 0.3 + 0.2 * y1.open + 0.5 * y1.thru * y1.thru;
  gapM.opacity = (0.2 + 0.6 * env) * (view === 'hall' ? 1 : 0.35) * D;
  drawSeq(Math.floor(bt / (BEAT / 4)) % 16);
  balls.forEach((m, i) => { const hit = i === [0, 1, 3, 2].indexOf(v); m.material.userData.led(0.22 + (hit ? 1.25 * env : 0)); m.position.y = 106.7 + (hit && !reduce ? 110 * Math.sin(Math.min(1, ph * 1.6) * Math.PI) : 0); });
  const kv = [0, 1, 3, 2][v]; // this beat's voice in the kit's order (kick, snare, bass, hi-hat)
  if (!reduce) kit.instruments.forEach(ins => { if (!ins.base) ins.base = ins.obj.scale.clone(); ins.obj.scale.copy(ins.base).multiplyScalar(1 + (ins.voice === kv ? 0.04 * env : 0)); });
  if (!reduce) kit.speakers.forEach(sp => { const k = (kv === 2 ? 1 : 0.55) * env; sp.cab.scale.setScalar(1 + k * 0.03); sp.woofer.position.z = 141 + k * 18; sp.woofer.scale.set(1 + k * 0.06, 1 + k * 0.06, 1); sp.led.set(0.18 + k * 1.3, kit.COLS[kv]); });
  topLeds.forEach((L, i) => L.set(reduce ? 0.45 : 0.22 + (i === kv ? 1.2 * env : 0)));
  if (signFace) signFace.material.emissiveIntensity = 0.5 + 0.12 * env;
  floorArrow.material.emissiveIntensity = (reduce || !met ? 0.44 : 0.34 + 0.18 * env) * D0; helpFace.material.color.setScalar((view === 'help' || hover === help ? 0.72 : 0.5) * D0); // it lights itself, so the light from the door never washes over the words
  kit.neonMat.opacity = 0.75 + 0.25 * env; kit.pane.value = reduce ? 0 : performance.now() / 1000 % 3600;
  // doors
  pul.open += (openTarget - pul.open) * Math.min(1, dt * (openTarget > 1 ? 2.2 : openTarget > pul.open ? 1.7 : 4));
  if (!reduce && met) pul.open += Math.sin(t * 0.9) * 0.0006; // draught
  for (const d of doors) {
    const s = d.shake > 0 ? Math.sin(d.shake * 60) * 0.03 * d.shake : 0;
    d.shake = Math.max(0, d.shake - dt * 2.2);
    d.pivot.rotation.y = d.locked ? s : -d.open;
    if (d.lock) d.lock.rotation.z = s * 6;
    d.slab.material = d === hover ? mDoorH : mDoor;
  }
  if (shade || Math.abs(pul.open - shadeOpen) > 0.004) { shade = false; shadeOpen = pul.open; renderer.shadowMap.needsUpdate = true; }
  // flicker the far lamp
  const far = lamps[2]; const fl = reduce ? 1 : (Math.sin(t * 13) > 0.97 || Math.sin(t * 3.1) > 0.995) ? 0.25 : 1;
  far.l.intensity *= fl; far.panel.material.emissiveIntensity = 1.2 * fl;
  // camera
  if (walk) stepWalk(dt);
  if (fly) { fly.t = Math.min(1, fly.t + dt / fly.dur); const k = ease(fly.t); cam.p.lerpVectors(fly.fp, fly.tp, k); cam.t.lerpVectors(fly.ft, fly.tt, k); if (fly.t >= 1) { const f = fly; fly = null; f.done?.(); } }
  if (!met && view !== 'help' && (fly ? view === 'pulsync' && fly.t > 0.4 : wkS > 0.45)) meet();
  if (!fly && !walk && !entering && (view === 'hall' || view === 'pulsync')) {
    if (glide) { const g = glide; g.t = Math.min(1, g.t + dt / g.dur); wk = wkS = g.a + (g.b - g.a) * g.t * g.t * (3 - 2 * g.t); pose(); if (g.t >= 1) { glide = null; g.done?.(); } }
    else if (wkS !== wk) { wkS += (wk - wkS) * (1 - Math.exp(-dt * 5)); if (Math.abs(wk - wkS) < 0.0015) wkS = wk; pose(); }
    if (view === 'hall' && wkS > 0.97) atDoor(); else if (view === 'pulsync' && wkS < 0.9) { view = 'hall'; setMuffle(HALL, 0); }
    if (view === 'hall' && !walk) { const u = wkS < -0.97 ? 'exit' : Math.abs(wkS) > 0.12 ? 'moving' : 'hall'; if (ui.dataset.view !== u) ui.dataset.view = u; }
  }
  feet.walk(dt, cam.p.x * 1000, cam.p.z * 1000, cam.p.x < -1.75 ? 'wood' : 'hard', 0.3);
  lookS.lerp(look, Math.min(1, dt * 3));
  camera.position.copy(cam.p);
  const par = reduce || walk || entering ? 0 : (view === 'hall' ? 0.5 : 0.18);
  const turned = wkS < 0 ? -Math.cos(TURN.a0 + (TURN.a1 - TURN.a0) * wkS * wkS * (3 + 2 * wkS)) : 1; // facing the other way, right is left
  camera.position.x += lookS.x * 0.25 * par * turned; camera.position.y -= lookS.y * 0.12 * par;
  camera.lookAt(cam.t.x + lookS.x * 1.2 * par * turned, cam.t.y - lookS.y * 0.6 * par, cam.t.z);
  composer.render();
  requestAnimationFrame(frame);
}
const mDoorH = std(0x363946, { roughness: 0.55, emissive: 0x111318 });
// Redraw the canvas textures once the web fonts are in (the first draw may have used a fallback).
Promise.all([document.fonts.load("900 100px Archivo"), document.fonts.load("italic 600 40px Archivo"), document.fonts.load("700 60px 'Noto Sans TC'")]).catch(() => {}).then(() => texts.forEach(f => f()));
document.fonts.load("700 80px 'Space Grotesk'").then(() => kit.redraw()).catch(() => {});
let back3d = false; try { back3d = sessionStorage.getItem('pulsync-exit') === '1'; sessionStorage.removeItem('pulsync-exit'); } catch (e) {}
if (back3d) { let at = null; try { at = JSON.parse(sessionStorage.getItem('pulsync-exit-at')); sessionStorage.removeItem('pulsync-exit-at'); } catch (e) {} returnFromStudio(at); }
camera.position.copy(cam.p); camera.lookAt(cam.t);
document.documentElement.classList.add('ready3d');
// the studio's last frame covers the page until the corridor has drawn its first frame from the same spot
requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('returned')));
requestAnimationFrame(frame);

