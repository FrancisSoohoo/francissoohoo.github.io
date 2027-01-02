// Year 2 corridor: one door per module. PULSYNC's door is ajar with its 90 BPM light leaking out;
// the others are locked. Click PULSYNC to walk up to it, read the plate and peek into the studio.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { foley } from '../js/foley.js';
import { ready, once } from '../js/shaders.js';
import { picture } from '../js/picture.js';
import { wallArt, doorArt, floorArt } from './graffiti.js';
import { prepare, seen, unseen, pen, mayPlay } from '../js/next.js';
import '../pulsync/visualiser/room-shell.js'; import '../pulsync/visualiser/room-band.js'; import '../pulsync/visualiser/room-booth.js'; import '../pulsync/visualiser/room-art.js'; import '../pulsync/visualiser/room-signs.js'; import '../pulsync/visualiser/room-kit.js'; // the studio set, shared with the PULSYNC page so the room you see is the room you enter
import '../pulsync/visualiser/model/load.js'; // the product, exported from the team's Blender file

const host = document.getElementById('corridor');
const ui = document.getElementById('cor-ui');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Bail out to the plain page if there is no WebGL.
let renderer;
try { const gl = window.__gl; renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', ...(gl && { canvas: gl.canvas, context: gl }) }); } // (the one the head of the page has tried: making another, and throwing that one away, costs a fifth of a second)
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
const texts = []; // what is written and drawn in here: done just before the first picture, when the web fonts are in
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = pen(c, true), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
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
// on the right-hand wall, where a corridor has its noticeboard: a few flyers, one of them mine
const BOARD = { x: W / 2 - 0.02, y: 1.52, z: -1.95, w: 1.56, h: 1.04 };
const boardFace = (() => {
  const C = window.CONTACT, sans = (w, s) => `${w} ${s}px Archivo, 'Noto Sans TC', Arial, sans-serif`, mono = s => `600 ${s}px 'JetBrains Mono', monospace`;
  const t = canvasTex(1800, 1200, (g, w, h) => {
    let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    g.fillStyle = '#a9825a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(74,48,24,.28)' : 'rgba(232,200,160,.24)'; const s = 2 + r() * 7; g.fillRect(r() * w, r() * h, s, s * (0.4 + r())); } // cork
    const sized = (txt, max, w9, size, it) => { const f = s => (it ? 'italic ' : '') + sans(w9, s); g.font = f(size); const wide = g.measureText(txt).width; if (wide > max) g.font = f(Math.max(12, Math.floor(size * max / wide))); }; // as large as fits
    const fit = (txt, x, y, max, w9, size, it) => { sized(txt, max, w9, size, it); g.fillText(txt, x, y); };
    const lines = (list, x, y, max, w9, size, gap, it) => { g.font = sans(w9, size); const wide = list.map(t => g.measureText(t).width); sized(list[wide.indexOf(Math.max(...wide))], max, w9, size, it); list.forEach((t, i) => g.fillText(t, x, y + i * gap)); };
    const paper = (x, y, pw, ph, a, col, draw, pins) => { // a sheet with its shadow, its pins and a corner that has come up
      g.save(); g.translate(x + pw / 2, y + ph / 2); g.rotate(a); g.translate(-pw / 2, -ph / 2); g.shadowColor = 'rgba(20,10,0,.55)'; g.shadowBlur = 22; g.shadowOffsetX = 8; g.shadowOffsetY = 12; g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.lineTo(pw, 0); g.lineTo(pw, ph - 34); g.quadraticCurveTo(pw - 6, ph - 6, pw - 40, ph); g.lineTo(0, ph); g.closePath(); g.fill(); g.shadowColor = 'transparent'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; draw(pw, ph);
      for (const [px, py, pc] of pins) { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(px + 5, py + 8, 13, 0, 7); g.fill(); g.fillStyle = pc; g.beginPath(); g.arc(px, py, 13, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.arc(px - 4, py - 5, 4, 0, 7); g.fill(); } g.restore();
    };
    // mine: strips to tear off, two of them gone
    paper(70, 60, 690, 1060, -0.022, '#f4f2ea', (pw, ph) => {
      g.fillStyle = '#e3b505'; g.fillRect(0, 0, pw, 26); g.fillStyle = '#111'; fit('DESIGN ENGINEER', 48, 178, pw - 96, 900, 150);
      lines(['Year 2, Imperial College London.', 'Race-engine parts, machine learning,', 'and machines like the one next door.'], 48, 340, pw - 96, 600, 40, 54); g.fillStyle = '#111'; g.fillRect(48, 488, pw - 96, 5); fit('SUMMER 2027 INTERNSHIP WANTED', 48, 574, pw - 96, 900, 92);
      g.font = sans(700, 38); let y = 656; for (const [k, v] of C.lines) { g.fillStyle = '#6b675c'; g.font = sans(700, 26); g.fillText(k, 48, y); g.fillStyle = '#111'; fit(v, 200, y + 2, pw - 248, 800, 40); y += 56; }
      const n = 9, s0 = ph - 250, sw = pw / n; g.setLineDash([12, 9]); g.lineWidth = 3; g.strokeStyle = '#8a8678'; g.beginPath(); g.moveTo(0, s0); g.lineTo(pw, s0); for (let i = 1; i < n; i++) { g.moveTo(i * sw, s0); g.lineTo(i * sw, ph); } g.stroke(); g.setLineDash([]);
      for (let i = 0; i < n; i++) { if (i === 3 || i === 6) { g.fillStyle = '#9c7650'; g.beginPath(); g.moveTo(i * sw + 2, s0 + 3); g.lineTo(i * sw + sw * 0.5, s0 + 14); g.lineTo((i + 1) * sw - 2, s0 + 4); g.lineTo((i + 1) * sw - 2, ph + 2); g.lineTo(i * sw + 2, ph + 2); g.fill(); continue; } g.save(); g.translate(i * sw + sw / 2 + 12, ph - 18); g.rotate(-Math.PI / 2); g.fillStyle = '#111'; g.font = sans(850, 34); g.fillText('@' + C.instagram, 0, 0); g.restore(); }
    }, [[345, 44, '#c8102e']]);
    paper(820, 70, 430, 560, 0.03, '#e3b505', (pw, ph) => { g.fillStyle = '#111'; fit('VOLLEYBALL', 34, 130, pw - 68, 900, 110); g.lineWidth = 7; g.strokeStyle = '#111'; const cx = pw - 92, cy = 214, R = 66; g.beginPath(); g.arc(cx, cy, R, 0, 7); for (let k = 0; k < 3; k++) for (const o of [0, 0.42, 0.84]) { const a = k * 2.094 - 1.57 + o * 0.9, b = a + 0.75; g.moveTo(cx + Math.cos(a + o * 0.5) * R * o * 0.62, cy + Math.sin(a + o * 0.5) * R * o * 0.62); g.quadraticCurveTo(cx + Math.cos(a + 0.2) * R * 0.66, cy + Math.sin(a + 0.2) * R * 0.66, cx + Math.cos(b) * R, cy + Math.sin(b) * R); } g.lineWidth = 5; g.stroke(); lines(['On the roof, every evening.', 'Three a side. Jump, set', 'and spike it yourself.'], 34, 344, pw - 68, 800, 42, 50); g.fillRect(34, 470, pw - 68, 5); fit('↑ 天台 ROOF, end of the corridor', 34, 524, pw - 68, 850, 40); }, [[215, 38, '#1c4fb8']]);
    paper(1310, 110, 420, 470, -0.035, '#efe8da', (pw, ph) => { g.fillStyle = '#26221c'; g.fillRect(34, 40, pw - 68, 92); for (let i = 0; i < 15; i++) { g.fillStyle = '#f6f4ee'; g.fillRect(40 + i * 23, 44, 20, 84); } g.fillStyle = '#26221c'; for (let i = 0; i < 14; i++) if (![2, 6, 9, 13].includes(i)) g.fillRect(54 + i * 23, 44, 13, 50); fit('PIANO UPSTAIRS', 34, 214, pw - 68, 900, 80); lines(['Play it yourself, or let', 'the records play it.'], 34, 276, pw - 68, 700, 38, 50); g.fillStyle = '#7a4b12'; fit('Liszt · Debussy', 34, 418, pw - 68, 700, 30); fit('Beethoven · Rachmaninoff', 34, 452, pw - 68, 700, 30); }, [[210, 30, '#12a58a']]);
    paper(840, 690, 500, 420, -0.028, '#121318', (pw, ph) => { const gr = g.createLinearGradient(34, 0, pw - 34, 0); ['#e5484d', '#f0a20b', '#12a58a', '#8a5cf6'].forEach((c, i) => gr.addColorStop(i / 3, c)); g.fillStyle = '#9a9ea8'; g.font = mono(26); g.fillText('OPEN STUDIO · 90 BPM', 36, 74); g.fillStyle = gr; fit('PULSYNC', 32, 196, pw - 68, 900, 150); g.fillStyle = '#ecebe6'; lines(['A machine that throws the beat', 'in the air. Come and play it.'], 36, 262, pw - 72, 700, 38, 50); g.fillStyle = '#f0a20b'; fit('← first door on the left', 36, 374, pw - 68, 850, 44); }, [[40, 32, '#e5484d'], [460, 32, '#e5484d']]);
    paper(1390, 650, 350, 440, 0.045, '#fdf6c8', (pw, ph) => { g.fillStyle = '#1c2a6b'; fit('Francis!', 34, 96, 250, 700, 58, true); lines(['You left your', 'multimeter in the', 'studio. It is on the', 'amp, still on.'], 34, 160, pw - 64, 700, 42, 54, true); fit('– C.', 34, 392, 100, 700, 38, true); }, [[175, 28, '#f0a20b']]);
  });
  const root = new THREE.Group(); root.position.set(BOARD.x, BOARD.y, BOARD.z); root.rotation.y = -Math.PI / 2; scene.add(root); const wood = std(0x6b4a2c, { roughness: 0.6 });
  for (const [w, h, x, y] of [[BOARD.w + 0.1, 0.05, 0, BOARD.h / 2 + 0.025], [BOARD.w + 0.1, 0.05, 0, -BOARD.h / 2 - 0.025], [0.05, BOARD.h, -BOARD.w / 2 - 0.025, 0], [0.05, BOARD.h, BOARD.w / 2 + 0.025, 0]]) add(boxG(w, h, 0.045), wood, x, y, 0, root, false);
  const f = add(new THREE.PlaneGeometry(BOARD.w, BOARD.h), new THREE.MeshBasicMaterial({ map: t }), 0, 0, 0.004, root, false); f.userData.door = 'board'; return f;
})();
// the end wall: the volume mark, and under it a fire door. Dusk comes through its two panes, because behind it is the roof.
// The view out there is a picture taken on the roof from the doorstep, laid over a box like the workshop at the other end.
const DUSK = 'vec3 dusk(vec3 d) { float y = d.y; return mix(mix(vec3(1., .5, .2), vec3(.62, .3, .42), smoothstep(-.02, .2, y)), vec3(.1, .13, .34), smoothstep(.12, .62, y)); }';
const curveOff = { iIn: { value: new THREE.Matrix3().set(0.59719, 0.35458, 0.04823, 0.076, 0.90834, 0.01566, 0.0284, 0.13383, 0.83777).invert() }, iOut: { value: new THREE.Matrix3().set(1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602).invert() } };
// what is through a door: fetched once, when somebody comes near it
const beyond = (u, url) => { let asked = false; return () => { if (asked) return; asked = true; picture(url).then(t => { t.colorSpace = THREE.SRGBColorSpace; renderer.initTexture(t); u.map.value = t; u.on.value = 1; }, () => { asked = false; }); }; };
const roof = (() => {
  const w = 1, h = 2.1, z = L1, E = new THREE.Vector3(0, 1.62, z - 0.1), T = new THREE.Vector3(0.6, 1.5, z - 9), G = new THREE.Group(); scene.add(G);
  for (const k of [-1, 1]) { add(boxG(W / 2 + 0.2 - w / 2, H + 0.4, 0.2), mWall, k * (w / 2 + (W / 2 + 0.2 - w / 2) / 2), H / 2, z - 0.1, scene, false); add(boxG(0.086, h + 0.086, 0.3), mFrame, k * (w / 2 + 0.043), (h + 0.086) / 2, z - 0.1, scene, false); }
  add(boxG(w, H + 0.2 - h, 0.2), mWall, 0, (H + 0.2 + h) / 2, z - 0.1, scene, false); add(boxG(w + 0.172, 0.086, 0.3), mFrame, 0, h + 0.043, z - 0.1, scene, false);
  const F = T.clone().sub(E).normalize(), R = new THREE.Vector3().crossVectors(F, new THREE.Vector3(0, 1, 0)).normalize(), U = new THREE.Vector3().crossVectors(R, F);
  const u = { map: { value: null }, on: { value: 0 }, dim: { value: 0.75 }, E: { value: E }, F: { value: F }, R: { value: R }, U: { value: U }, k: { value: new THREE.Vector2(1.2, 0.77) }, ...curveOff };
  const out = new THREE.Mesh(new THREE.BoxGeometry(30, 20, 40), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: u, vertexShader: 'varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: DUSK + 'uniform sampler2D map; uniform float on, dim; uniform vec3 E, F, R, U; uniform vec2 k; uniform mat3 iIn, iOut; varying vec3 vP; void main() { vec3 d = vP - E; float w = dot(d, F); vec2 q = vec2(dot(d, R), dot(d, U)) / (max(w, .001) * k); vec3 c = mix(dusk(normalize(d)), texture2D(map, clamp(q * .5 + .5, .002, .998)).rgb, on * smoothstep(-.12, .42, w)); c = clamp(iOut * min(c, .93), 0., .96); vec3 a = .983729 * c - 1., b = .432951 * c - .0245786, e = .238081 * c + .000090537; gl_FragColor = vec4(iIn * ((-b - sqrt(b * b - 4. * a * e)) / (2. * a)) * dim / 1.75, 1.); }' }));
  out.position.set(0, 7, z - 0.2 - 20); scene.add(out);
  const pivot = new THREE.Group(); pivot.position.set(w / 2 - 0.004, 0.004, z - 0.16); scene.add(pivot); const paint = std(0x3f6a58, { roughness: 0.5 });
  const lw = w - 0.008, lh = h - 0.006, part = (a, b, c, m, x, y, zz) => { const o = add(boxG(a, b, c), m, -x, y, zz, pivot, false); o.userData.door = 'roof'; return o; };
  const g0 = 1.2, g1 = 1.86, wire = canvasTex(256, 1056, (g, cw, ch) => { g.clearRect(0, 0, cw, ch); g.fillStyle = 'rgba(255,214,170,.1)'; g.fillRect(0, 0, cw, ch); g.strokeStyle = 'rgba(38,26,24,.8)'; g.lineWidth = 5; g.beginPath(); for (let i = -ch; i < cw + ch; i += 74) { g.moveTo(i, 0); g.lineTo(i + ch, ch); g.moveTo(i, 0); g.lineTo(i - ch, ch); } g.stroke(); }); // two narrow panes of wired glass
  part(0.2, lh, 0.05, paint, 0.1, lh / 2, 0); part(lw - 0.72, lh, 0.05, paint, lw / 2, lh / 2, 0); part(0.2, lh, 0.05, paint, lw - 0.1, lh / 2, 0); for (const c of [0.28, lw - 0.28]) { part(0.16, g0, 0.05, paint, c, g0 / 2, 0); part(0.16, lh - g1, 0.05, paint, c, (lh + g1) / 2, 0); const gl = part(0.16, g1 - g0, 0.004, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), c, (g0 + g1) / 2, 0); gl.receiveShadow = false; gl.material.map = wire; gl.material.opacity = 1; }
  add(boxG(w, 0.03, 0.36), mSteel, 0, -0.0125, z - 0.16, scene, false);
  part(lw - 0.08, 0.2, 0.004, mSteel, lw / 2, 0.14, 0.028); part(lw - 0.2, 0.05, 0.03, mSteel, lw / 2, 1.02, 0.075); for (const x of [0.11, lw - 0.11]) part(0.05, 0.11, 0.075, mFrame, x, 1.02, 0.045); part(0.3, 0.05, 0.05, mFrame, 0.2, lh - 0.06, 0.05); // the kick plate, the push bar, the closer
  const tex = canvasTex(720, 1512, doorArt), plate = add(new THREE.PlaneGeometry(lw, lw * 2.1), new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.6, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.2 }), -lw / 2, lw * 1.05, 0.0295, pivot, false); plate.userData.door = 'roof'; plate.receiveShadow = false;
  const way = add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ visible: false }), 0, h / 2, z - 0.06, scene, false); way.userData.door = 'roof';
  // the lit box that hangs from the ceiling on the way there
  const lit = canvasTex(1024, 300, (g, cw, ch) => { g.fillStyle = '#0d7a4e'; g.fillRect(0, 0, cw, ch); g.fillStyle = '#eafff4'; g.textBaseline = 'middle'; g.font = "900 168px Archivo, 'Noto Sans TC', sans-serif"; g.fillText('天台 ROOF', 300, 158, cw - 340); g.strokeStyle = '#eafff4'; g.lineWidth = 24; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.arc(178, 66, 15, 0, 7); g.stroke(); g.beginPath(); g.moveTo(166, 104); g.lineTo(150, 170); g.lineTo(190, 204); g.lineTo(178, 262); g.moveTo(150, 170); g.lineTo(112, 214); g.lineTo(66, 212); g.moveTo(164, 112); g.lineTo(212, 132); g.lineTo(240, 112); g.moveTo(162, 112); g.lineTo(116, 124); g.lineTo(100, 160); g.stroke(); });
  const box = add(boxG(0.94, 0.29, 0.07), mFrame, 0, H - 0.27, -8.2, scene, false), litM = new THREE.MeshBasicMaterial({ map: lit }); const face = add(new THREE.PlaneGeometry(0.9, 0.2637), litM, 0, 0, 0.037, box, false); face.userData.door = 'roof'; for (const k of [-1, 1]) add(boxG(0.012, 0.14, 0.012), mFrame, k * 0.36, 0.2, 0, box, false);
  const glow = new THREE.PointLight(0xffb27a, 2, 6.5, 1.6); glow.position.set(0, 1.9, z + 1.15); scene.add(glow);
  return { id: 'roof', hits: [...pivot.children, way, face], pivot, u, eye: E, look: T, glow, litM, tex: [tex, lit], open: 0, to: 0, thru: 0,
    load: beyond(u, 'img/roof.webp') };
})();
// the wall round it has been written on: not Year 2 any more, but what goes on upstairs (graffiti.js)
const paintOn = t => new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.85, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.17 }), endTex = canvasTex(1536, 1440, wallArt);
add(new THREE.PlaneGeometry(W, H), paintOn(endTex), 0, H / 2, L1 + 0.006, scene, false);
const arrowTex = canvasTex(512, 768, floorArt), arrow = add(new THREE.PlaneGeometry(1, 3.4).rotateX(-Math.PI / 2), paintOn(arrowTex), 0, 0.006, L1 + 2.5, scene, false); arrow.receiveShadow = true; // the arrow lies on the floor in front of the door, drawn out long as on a road, so that it reads from where you stand
// the wall behind you, and in it the door to Year 1: the workshop's exit seen from this side (workshop/exit.js), at the same measures.
// Behind it stands a picture of the workshop taken from the doorstep and laid over a plain box from that very spot, so the last
// frame here and the first frame there are the same.
const y1 = (() => {
  const w = 1, h = 2.1, z = L0, E = new THREE.Vector3(0, 1.62, z + 0.1), T = new THREE.Vector3(0.9, 1.25, z + 9.2);
  for (const k of [-1, 1]) { add(boxG(W / 2 + 0.2 - w / 2, H + 0.4, 0.2), mWall, k * (w / 2 + (W / 2 + 0.2 - w / 2) / 2), H / 2, z + 0.1, scene, false); add(boxG(0.086, h + 0.086, 0.3), mFrame, k * (w / 2 + 0.043), (h + 0.086) / 2, z + 0.1, scene, false); }
  add(boxG(w, H + 0.2 - h, 0.2), mWall, 0, (H + 0.2 + h) / 2, z + 0.1, scene, false); add(boxG(w + 0.172, 0.086, 0.3), mFrame, 0, h + 0.043, z + 0.1, scene, false);
  const F = T.clone().sub(E).normalize(), R = new THREE.Vector3().crossVectors(F, new THREE.Vector3(0, 1, 0)).normalize(), U = new THREE.Vector3().crossVectors(R, F);
  const u = { map: { value: null }, on: { value: 0 }, dim: { value: 0.3 }, E: { value: E }, F: { value: F }, R: { value: R }, U: { value: U }, k: { value: new THREE.Vector2(1.2, 0.77) }, ...curveOff };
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
    g.font = "900 300px Archivo, 'Arial Narrow', sans-serif"; g.fillText('YEAR 1', cw / 2, 420, cw - 190);
  });
  const plate = add(new THREE.PlaneGeometry(0.6, 0.33), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.28 }), lw / 2, 0.69, -0.032, pivot, false); plate.rotation.y = Math.PI; plate.userData.door = 'year1';
  const way = add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ visible: false }), 0, h / 2, z + 0.12, scene, false); way.rotation.y = Math.PI; way.userData.door = 'year1';
  return { id: 'year1', tex, hits: [...pivot.children, way], pivot, u, eye: E, look: T, open: 0, to: 0, thru: 0,
    load: beyond(u, 'img/year1.webp') };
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
// Half a second of work, and at first the door is shut: so the corridor appears without it, and the room is built a few
// milliseconds at a time while you look round. Whoever needs it sooner asks haveRoom(), which does the rest at once.
let kit = null, room = null, balls = [], topLeds = [];
const S2C = (x, y, z) => new THREE.Vector3(-5.0 + z / 1000, 0.77 + y / 1000, PZ - x / 1000); // studio mm -> corridor m
function* furnish() {
  const k = yield* window.pulsyncRoomSteps(THREE, { product: true, media: '../pulsync/media/', blueprints: '../pulsync/visualiser/model/blueprints/', room: '../pulsync/visualiser/room/' });
  room = k.group; room.scale.setScalar(0.001); room.rotation.y = Math.PI / 2; room.position.set(-5.0, 0.77, PZ); yield;
  const prodC = new THREE.Group(); prodC.scale.setScalar(1.6); prodC.position.z = k.PROD_Z; room.add(prodC); k.balls.forEach(b => prodC.add(b)); const leds = k.productLeds(prodC); // the machine, larger than life as in the studio
  window.loadPulsyncModel?.(THREE, '../pulsync/visualiser/model/', { linearColors: true }).then(parts => { parts.forEach(({ mesh }) => prodC.add(mesh)); once(prodC); window.pulsyncFuse(THREE, parts.map(p => p.mesh), m => m.parent, m => m.material.uuid); shade = true; }).catch(() => {});
  yield; yield* k.fuseSteps(); k.shell.U.uMm.value = 1; // (the world is in metres here)
  { // what the brass, chrome and copper in there reflect: the same few soft lights as in the studio
    const env = new THREE.Scene(), bx = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial(m)); o.position.set(x, y, z); env.add(o); };
    bx(10, 6, 10, { color: 0x0e0e10, side: THREE.BackSide }); for (const [x, y, z, w, h, d, c] of [[0, 2.9, 1, 3, 0.1, 1, 0xffd9a8], [-4.9, 1.2, 1.5, 0.1, 2, 3, 0x5d6fc0], [0, 1.5, -4.9, 4, 2, 0.1, 0x6070d0], [3, 0.6, -2, 0.5, 0.5, 0.5, 0xff9a40]]) bx(w, h, d, { color: new THREE.Color().setHex(c, THREE.LinearSRGBColorSpace) }, z, y, -x); // (turned with the room; the studio takes these colours as they are)
    const pm = new THREE.PMREMGenerator(renderer); pm._setSize(256); const small = pm._allocateTargets(), blur = new THREE.Mesh(new THREE.PlaneGeometry(), pm._blurMaterial); env.add(blur);
    yield ready(renderer, env, new THREE.PerspectiveCamera(), { target: small }); env.remove(blur); small.dispose(); // (its shaders first, or the picture would stand still for them)
    const tex = pm.fromScene(env, 0.04).texture; pm.dispose(); room.traverse(o => { const m = o.material; if (m && m.isMeshStandardMaterial && m.metalness > 0.3) { m.envMap = tex; m.envMapIntensity = m.metalness > 0.5 ? 1 : 0.4; } });
  }
  yield; room.visible = false; scene.add(once(room)); room.updateMatrixWorld(true); k.lamp.head.getWorldPosition(lampR.position); balls = k.balls; topLeds = leds; kit = k; // (balls: kick, snare, bass, hi-hat)
  k.laptop.fit(host.clientWidth, host.clientHeight); seqStep = -1; drawSeq(0); shade = true; warmAt = 6;
}
let furnishing = null, plain = false; const writeRoom = () => { furnishing?.done.then(() => window.pulsyncGently(kit.redrawSteps(), calm)); }, kitFonts = window.pulsyncFonts(1500, writeRoom);
kitFonts.then(() => { if (plain) writeRoom(); plain = null; }); // plain: written before the web fonts were in, so once more with them
const furnishSoon = () => kitFonts.then(() => furnishing ||= window.pulsyncGently(furnish(), () => unseen() || (calm() && !(goingIn && !comeIn))));
const haveRoom = () => { if (kit) return; if (plain === false) plain = true; furnishing ||= window.pulsyncGently(furnish()); furnishing.now(); };
// Work that can wait (this room, and the studio's own page, which asks for this through its window) is done while you stand still,
// or while you are on your way in and need it.
const quietly = (f, n = 30) => setTimeout(() => (n && (!calm() || performance.now() - moved < 400) ? quietly(f, n - 1) : f()), 250); // (and the mouse rests too)
let goingIn = false, moved = 0, idle = 0; const calm = window.__calm = () => frozen || goingIn || !(fly || walk || glide || wkS !== wk); window.__still = () => !!embWait;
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
lampR.position.copy(S2C(-900, 400, -300)); lampR.target.position.copy(S2C(-800, -9.6, -100)); // (moved to the lamp's own head when the room is there)
scene.add(lampR, lampR.target); let lampOn = true; // switched off it only goes dark: taking a light away would make every material compile again
const screenGlow = new THREE.PointLight(0x6d7cff, 5, 6, 2); screenGlow.position.copy(S2C(0, 1450, -75)); scene.add(screenGlow);
const neonL = new THREE.PointLight(0xffffff, 3, 5, 2); neonL.position.copy(S2C(0, 2400, -400)); scene.add(neonL);
const moonL = new THREE.PointLight(0x6d7fc9, 5, 8, 2); moonL.position.copy(S2C(-2800, 1400, -1400)); scene.add(moonL);
const key = new THREE.SpotLight(0xfff1d6, 14, 7, 0.42, 0.7, 2); key.position.copy(S2C(380, 2900, 900)); key.target.position.copy(S2C(0, 0, 0)); scene.add(key, key.target); // the track light on the desk
const kitL = new THREE.PointLight(0xffc89a, 4, 4, 2); kitL.position.copy(S2C(1900, 900, -1100)); scene.add(kitL);
const deskL = new THREE.PointLight(0xffb46a, 0, 2.6, 1.6); deskL.position.copy(S2C(-250, 520, 250)); scene.add(deskL); // lamp and candle light spread over the desk
let seqStep = -1;
function drawSeq(step) { if (step === seqStep || !kit) return; seqStep = step; kit.drawScreen({ step }); }
// the screen in there as it really is: a copy of the studio's own, once the studio is waiting behind the door
function showDesk() { if (!kit || !emb) return; try { const pic = emb.contentWindow.document.getElementById('viz-frame').contentWindow.__pvScreen(), c = document.createElement('canvas'); c.width = pic.img.width; c.height = pic.img.height; c.getContext('2d').drawImage(pic.img, 0, 0); kit.drawScreen({ step: seqStep, pic: { img: c, cols: pic.cols } }); } catch (e) {} }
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
  board: { p: new THREE.Vector3(), t: new THREE.Vector3() },
  roof: { p: new THREE.Vector3(0.08, 1.6, L1 + 2.6), t: new THREE.Vector3(0, 1.42, L1) },
};
// where the walk in ends: exactly the studio's own home view (roomHome in studio-room.js), same lens
const HOME = window.buildPulsyncRoom.home, insideFov = () => HOME(camera.aspect).fov;
function setInside() { const h = HOME(camera.aspect); VIEWS.inside.p.copy(S2C(...h.p)); VIEWS.inside.t.copy(S2C(...h.t)); }
setInside();
const cam = { p: VIEWS.hall.p.clone(), t: VIEWS.hall.t.clone() };
let fly = null, view = 'hall';
function flyTo(k, dur = 1.6, done) {
  view = k;
  if (reduce) { cam.p.copy(VIEWS[k].p); cam.t.copy(VIEWS[k].t); done?.(); return; }
  fly = { fp: cam.p.clone(), ft: cam.t.clone(), tp: VIEWS[k].p, tt: VIEWS[k].t, t: 0, dur, done };
}
/** walks one way and turns about on the last steps */
function turnRound({ fp, ft, tp, tt, t }) {
  const s = k => k * k * (3 - 2 * k), k = s(Math.min(1, t / 0.86)), q = s(Math.min(1, Math.max(0, (t - 0.46) / 0.54))), a0 = Math.atan2(ft.x - fp.x, ft.z - fp.z), a1 = Math.atan2(tt.x - tp.x, tt.z - tp.z), a = a0 + (a1 - a0) * q, b0 = (ft.y - fp.y) / 8, b1 = (tt.y - tp.y) / 8.4, n = 8.4;
  cam.p.lerpVectors(fp, tp, k); cam.t.set(cam.p.x + Math.sin(a) * n, cam.p.y + (b0 + (b1 - b0) * q) * n, cam.p.z + Math.cos(a) * n);
}
const ease = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const look = new THREE.Vector2(), lookS = new THREE.Vector2();
// Hold the middle button and your head turns, as in the other rooms; walking on, or stepping up to something, brings it back.
const head = { y: 0, p: 0, ty: 0, tp: 0, by: null, wk: 0 };
{ const el = renderer.domElement, up = () => { head.by = null; };
  el.addEventListener('pointerdown', e => { if (e.button !== 1) return; e.preventDefault(); if (fly || walk || entering || glide) return; head.by = { x: e.clientX, y: e.clientY, ty: head.ty, tp: head.tp }; head.wk = wk; try { el.setPointerCapture(e.pointerId); } catch (_) {} });
  el.addEventListener('pointermove', e => { const b = head.by; if (!b) return; const k = camera.fov / 57.3 / el.clientHeight * 1.15; head.ty = b.ty + (e.clientX - b.x) * k; head.tp = Math.max(-1.2, Math.min(1.2, b.tp + (e.clientY - b.y) * k)); });
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); }); }
function turnHead(dt) {
  if (fly || walk || entering || glide || Math.abs(wk - head.wk) > .02) { head.by = null; head.wk = wk; head.ty = head.tp = 0; head.y -= Math.round(head.y / 6.2832) * 6.2832; }
  const k = 1 - Math.exp(-dt * 9); head.y += (head.ty - head.y) * k; head.p += (head.tp - head.p) * k; if (Math.abs(head.y) + Math.abs(head.p) < 1e-4) return; camera.rotateX(head.p); camera.rotateOnWorldAxis(UP, head.y);
}
const UP = new THREE.Vector3(0, 1, 0), fwd = new THREE.Vector3();
// the next move starts from where you are looking, with the head turned as it is
function faceOn() { camera.getWorldDirection(fwd); cam.t.copy(cam.p).addScaledVector(fwd, 6); head.y = head.p = head.ty = head.tp = 0; }
addEventListener('pointermove', e => { moved = performance.now(); look.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5); });

/* ---------- sound: the beat leaking through the door, muffled ---------- */
let vol = 0.55, stepOut = null; // one volume and one mute for the whole site: the slider of the Year 1 page (js/sound.js), on its curve, 55 being the mix as it is here
const heard = () => { try { const v = localStorage.getItem('soohoo-volume'); vol = localStorage.getItem('soohoo-volume-muted') === '1' ? 0 : v === null || isNaN(+v) ? 0.55 : v * v / 5500; } catch (e) {} if (stepOut) stepOut.gain.value = vol * 1.3; };
seen(heard);
let ac = null, lp = null, out = null, echo = null, bar = null, src = null, loopT0 = 0;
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
// Opening the sound device can stop everything for a fifth of a second, so that is done before the first picture, while the
// graphics card is busy with it; it stays silent until they click something.
let mixed = null, soundOn = false;
function audioReady() {
  if (ac || !vol) return;
  try { ac = new AudioContext(); } catch (e) { return; }
  ac.suspend().catch(() => {});
  lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; lp.Q.value = 0.7;
  out = ac.createGain(); out.gain.value = 0; lp.connect(out).connect(ac.destination);
  const hallway = ac.createConvolver(), n = ac.sampleRate * 0.9 | 0, ir = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { y += ((Math.random() * 2 - 1) - y) * 0.45; d[i] = y * Math.exp(-i / n * 6.5) * Math.min(1, i / 400); } }
  hallway.buffer = ir; echo = ac.createGain(); echo.gain.value = 0; lp.connect(hallway).connect(echo).connect(out);
  stepOut = ac.createGain(); stepOut.gain.value = vol * 1.3; stepOut.connect(ac.destination);
  mixed = Promise.all(['Kick', 'Snare', 'HiHat', 'Bass'].map(n => fetch(`../pulsync/visualiser/audio/${n}.wav`).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).catch(() => null)))
    .then(s => { bar = mixBar(s); });
}
const soundUp = () => { if (window.door.from && mayPlay()) audioOn(); else audioReady(); }; // in from another room, the sound comes with you
function audioOn() {
  audioReady(); if (!ac || soundOn) return; soundOn = true;
  ac.resume().catch(() => {}); // (in the click itself, or some browsers refuse)
  feet.warm(); feet.warm(undefined, 'knob'); mixed.then(() => ac.resume()).then(() => { if (!embIn) startLoop(); }).catch(() => {});
}
document.addEventListener('visibilitychange', () => { // the beat rests while the tab is hidden, as on the Year 1 page
  if (!soundOn || embIn) return; if (document.hidden) ac.suspend().catch(() => {}); else ac.resume().then(() => { if (!embIn) startLoop(); }).catch(() => {});
});
// loudness and how much of the top gets through. At the shut door only the thud; once it is ajar the rest of the music and the
// echo of the corridor come with it; in the hall it stays in the distance.
const LEVEL = { shut: [0.11, 0.03], ajar: [0.2, 0.34], hall: [0.05, 0.1] };
// Whoever stops the music in the studio before walking out has it quiet out here too, until it plays again in there.
let quiet = false; try { quiet = sessionStorage.getItem('studio-quiet') === '1' && performance.getEntriesByType('navigation')[0]?.type !== 'reload'; if (!quiet) sessionStorage.removeItem('studio-quiet'); } catch (e) {}
function setMuffle(level, open, tc = 0.25) { // level 0..1 loudness, open 0..1 filter
  if (quiet) level = 0;
  if (!ac) return; const t = ac.currentTime;
  out.gain.setTargetAtTime(level * vol * 0.9, t, tc);
  lp.frequency.setTargetAtTime(260 + open * open * 4200, t, Math.max(0.25, tc * 0.6)); echo.gain.setTargetAtTime(Math.min(0.5, open), t, tc);
}
// footsteps, and the door: recordings, shared with the workshop
const feet = foley(() => ac && soundOn && ac.state === 'running' && vol ? { c: ac, to: stepOut } : null);
const rattle = () => feet.play('knob', 0.55); // a locked door: somebody tries the knob

/* ---------- interaction ---------- */
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
const hits = doors.flatMap(d => [d.slab, d.plate]).filter(Boolean).concat(doorway, signFace, boardFace, y1.hits, roof.hits), board = { id: 'board' };
let hover = null;
// in front of the studio door a click anywhere goes in, but if you turned your head to something else, that is where you go
function atDoorPick(e) { const d = pick(e); return d || (Math.abs(head.y) > 0.35 ? null : pul); }
function pick(e) {
  const r = renderer.domElement.getBoundingClientRect();
  ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  const h = ray.intersectObjects(hits, false)[0];
  const id = h?.object.userData.door; return id === 'board' ? board : id === 'roof' ? roof : id === 'year1' ? y1 : id ? doors.find(d => d.id === id) : null;
}
renderer.domElement.addEventListener('pointermove', e => {
  hover = view === 'hall' ? pick(e) : (view === 'pulsync' ? atDoorPick(e) : view === 'board' ? board : view === 'roof' ? roof : null);
  renderer.domElement.style.cursor = hover ? 'pointer' : '';
});
const toast = document.getElementById('cor-toast');
let toastT = 0;
function say(html) { toast.innerHTML = html; toast.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('on'), 2200); }
renderer.domElement.addEventListener('click', e => {
  audioOn(); if (ac?.state === 'suspended') ac.resume();
  if (fly || glide || walk) return;
  if (helpOn) { closeHelp(); return; } if (view === 'board') { closeBoard(); return; } if (view === 'roof') { goUp(); return; }
  const d = view === 'pulsync' ? atDoorPick(e) : pick(e); if (entering) return;
  if (d === y1) { toYear1(); return; }
  if (d === board || d === roof) { if (view === 'pulsync') { view = 'hall'; faceOn(); if (met) setMuffle(...LEVEL.hall, 1.3); } if (view === 'hall') d === board ? openBoard() : toRoof(); return; }
  if (d?.locked) { d.shake = 1; rattle(); say(`<b>${d.title}</b> · locked. This project is still being written.`); return; }
  if (view === 'pulsync') { if (d) enter(); }
  else if (d && view === 'hall') approach();
});
// right-click: step back to where you were
renderer.domElement.addEventListener('contextmenu', e => { e.preventDefault(); if (fly) return; if (helpOn) closeHelp(); else if (view === 'board') closeBoard(); else if (view === 'roof') leaveRoof(); else if (view === 'pulsync' && !entering) back(); else if (view === 'hall' && wk < 0 && !walk) glideTo(0); });
// how to get around: a card over the picture, only when asked for
let helpOn = false;
function openHelp() { if (fly || walk || glide || entering || view !== 'hall') return; helpOn = true; hover = null; ui.dataset.view = 'help'; document.getElementById('cor-help-back').focus({ preventScroll: true }); }
function closeHelp() { if (!helpOn) return; helpOn = false; ui.dataset.view = 'hall'; document.getElementById('cor-controls').focus({ preventScroll: true }); }
document.getElementById('cor-controls').onclick = () => (helpOn ? closeHelp() : openHelp()); document.getElementById('cor-help-back').onclick = closeHelp;
// the noticeboard: walk up to it, and back
function setBoard() { const th = Math.tan(corridorFov() * Math.PI / 360), d = Math.min(2.9, Math.max(BOARD.h / 2 / th * 1.24, BOARD.w / 2 / (th * camera.aspect) * 1.08)); VIEWS.board.p.set(BOARD.x - d, BOARD.y - 0.02, BOARD.z); VIEWS.board.t.set(BOARD.x, BOARD.y - 0.05, BOARD.z); }
const backToHall = (dur, focus) => { ui.dataset.view = 'moving'; flyTo('hall', dur, () => { wk = wkS = 0; ui.dataset.view = 'hall'; document.getElementById(focus).focus({ preventScroll: true }); }); };
function openBoard() { if (fly || walk || glide || entering || view !== 'hall') return; setBoard(); hover = null; ui.dataset.view = 'moving'; flyTo('board', 1.5, () => { ui.dataset.view = 'board'; document.getElementById('cor-board-back').focus({ preventScroll: true }); }); }
function closeBoard() { if (!fly && view === 'board') backToHall(1.4, 'cor-board'); }
{ const row = document.getElementById('cor-contact'); for (const [k, v, copy] of window.CONTACT?.lines || []) { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'cor-btn cor-btn--ghost', textContent: v, title: `Copy: ${k}` }); b.onclick = () => navigator.clipboard?.writeText(copy).then(() => say(`${k} copied`), () => say(v)); row.prepend(b); } }
document.getElementById('cor-board').onclick = openBoard; document.getElementById('cor-board-back').onclick = closeBoard;
// the far end: down the corridor to the fire door, and out onto the roof
let leftForRoof = false; const roofFiles = ['', 'roof.css', 'roof.js', 'city.js', 'set.js', 'boards.js', 'piano.js', 'corner.js', 'matchpage.js', 'match.js', 'players.js', 'den.js', 'cave.js', 'figures.js', 'body.js', 'bay.js', 'hud.js', 'holds.js', 'wukong.js', 'range.js', 'arena.js', 'content.js', 'arrival.js', 'notes.json'].map(h => '../roof/' + h); // asked for once, on the way to its door
function toRoof() {
  if (fly || walk || glide || entering || embIn || view !== 'hall') return; audioOn(); hover = null; roof.load(); ui.dataset.view = 'moving'; for (const h of roofFiles.splice(0)) { const l = document.createElement('link'); l.rel = 'prefetch'; l.href = h; document.head.appendChild(l); }
  setMuffle(0, 0, 1.2); flyTo('roof', 3.6, () => { ui.dataset.view = 'roof'; handOver(); prepare('../roof/'); document.getElementById('cor-roof-go').focus({ preventScroll: true }); });
}
function leaveRoof() { if (fly || walk || view !== 'roof') return; if (met) setMuffle(...LEVEL.hall, 1.5); backToHall(3, 'cor-roof'); }
function goUp() {
  if (fly || walk || entering || view !== 'roof') return; entering = true; if (reduce) { gone('roof'); return; }
  gone('roof'); // (the door opens over there, where what is behind it is real)
}
/** For the roof's page: this very picture, and where it was taken from, so that it can go on from here (roof/arrival.js). */
const eyeNow = () => { const d = camera.getWorldDirection(new THREE.Vector3()); return JSON.stringify({ p: [camera.position.x, camera.position.y, camera.position.z - L1], d: d.toArray(), fov: camera.fov, aspect: camera.aspect }); };
function handOver() { if (reduce) return; try { sessionStorage.setItem('roof-snap', snapshot()); sessionStorage.setItem('roof-at', eyeNow()); } catch (e) { try { sessionStorage.removeItem('roof-snap'); } catch (_) {} } }
// back down from it: along the corridor, and round again, so that you stand where you always stand and all the doors are in front of you
function returnFromRoof() {
  view = 'hall'; wk = wkS = 0; const p = VIEWS.hall.p.clone(), t = VIEWS.hall.t.clone(), here = () => { ui.dataset.view = 'hall'; }; if (reduce) { pose(); here(); return; } y1.load(); roof.open = roof.to = 1; // (it falls shut once you are through)
  cam.p.set(0, 1.62, L1 - 0.02); cam.t.set(0.05, 1.4, L1 + 7.9); ui.dataset.view = 'moving'; fly = { fp: cam.p.clone(), ft: cam.t.clone(), tp: p, tt: t, t: 0, dur: 4.9, round: true, done: here };
}
document.getElementById('cor-roof').onclick = toRoof; document.getElementById('cor-roof-go').onclick = goUp; document.getElementById('cor-roof-back').onclick = leaveRoof;
// The door is shut when you arrive. Coming up to it swings it half open: that is when the light and the music come.
let met = false, stood = 0, waited = 0; // stood: how long you have been in front of it; waited: how much of that for the room behind it
function meet() { // it swings half open, and the light and the rest of the music come with it
  if (met) return; haveRoom(); met = true; embedSoon(); openTarget = AJAR; feet.play('open', 0.5); feet.play('creak', 0.2, { wait: 0.25 }); setMuffle(...LEVEL.ajar, 0.8);
}
const embedSoon = () => setTimeout(() => { if (met || allThere()) embed(); }, 60); // (the room behind the door comes first)
function atDoor() { view = 'pulsync'; ui.dataset.view = 'pulsync'; setMuffle(...LEVEL[met ? 'ajar' : 'shut'], 0.5); embedSoon(); }
function approach() {
  ui.dataset.view = 'moving'; if (!emb) prefetch(); if (reduce) stood = 1.35;
  setMuffle(...LEVEL[met ? 'ajar' : 'shut'], 0.8);
  flyTo('pulsync', 2.3, () => { wk = wkS = 1; ui.dataset.view = 'pulsync'; document.getElementById('cor-enter').focus({ preventScroll: true }); embedSoon(); }); // (loading it is heavy: never during the walk)
}
function back() {
  if (entering) return;
  ui.dataset.view = 'moving'; setMuffle(...(met ? LEVEL.hall : [0, 0]), 1.3);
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
function glideTo(to, done) { if (to < 0) y1.load(); if (reduce) { wk = wkS = to; view = 'hall'; pose(); done?.(); return; } glide = { a: wkS, b: to, t: 0, dur: 0.7 + Math.abs(wkS - to) * 1.15, done }; }
// back into the workshop: turn round, the door opens, and you walk through it
function toYear1() {
  if (walk || entering || fly || glide || embIn) return; audioOn(); prefetchYear1();
  helpOn = false; if (view === 'board' || view === 'roof') { ui.dataset.view = 'moving'; flyTo('hall', view === 'roof' ? 2.6 : 1.1, () => { wk = wkS = 0; toYear1(); }); return; }
  prepare('../'); if (wkS > -0.97) glideTo(-1, through); else through();
}
function through() {
  if (walk || entering) return; if (reduce) { leaveYear1(); return; } entering = true; y1.load(); y1.to = 1; ui.dataset.view = 'entering'; feet.play('open', 0.5); feet.play('creak', 0.2, { wait: 0.15 }); setMuffle(0, 0, 0.7);
  const a = camera.aspect, k = Math.tan(23 * Math.PI / 180), lens = Math.min(74, Math.max(46, 2 * Math.atan(a >= 1.5 ? k : k * 1.5 / a) * 180 / Math.PI)); // the workshop's own
  walk = { path: new THREE.CatmullRomCurve3([cam.p.clone(), new THREE.Vector3(0.1, 1.62, 1.8), y1.eye.clone()]), even: true, ft: cam.t.clone(), tt: y1.look.clone(), tk: 1, fov0: camera.fov, fov1: lens, fa: 0, fb: 1, k: 0, dur: 2.3, wait: 0.55, each: k => { y1.thru = k; }, done: leaveYear1 };
}
let leftFor1 = false;
function gone(to) { // the last frame goes along, and covers the next page until it stands there itself
  if (to === 'roof') { leftForRoof = true; handOver(); try { sessionStorage.setItem('roof-from', eyeNow()); } catch (e) {} } else leftFor1 = true; const key = to === 'roof' ? 'roof' : 'year2'; let snap = null; if (!reduce) try { if (to !== 'roof') snap = snapshot(); } catch (e) {} frozen = true;
  try { sessionStorage.setItem(key + '-walk', '1'); if (snap) sessionStorage.setItem(key + '-snap', snap); } catch (e) { try { sessionStorage.removeItem(key + '-snap'); } catch (_) {} }
  location.href = to === 'roof' ? '../roof/' : '../';
}
const leaveYear1 = () => gone('year1');
let fetched1 = false;
function prefetchYear1() { if (fetched1) return; fetched1 = true; for (const h of ['../', '../css/style.css', '../workshop/workshop.css', '../workshop/workshop.js', '../workshop/look.js', '../workshop/shell.js', '../workshop/decor.js']) { const l = document.createElement('link'); l.rel = 'prefetch'; l.href = h; document.head.appendChild(l); } }
function walkBy(d) {
  if (fly || walk || entering || embIn || glide) return; if (helpOn) { closeHelp(); return; } if (view === 'board') { if (d < 0) closeBoard(); return; }
  if (view === 'roof') { if (Math.sign(d) !== Math.sign(push)) push = 0; if (Math.abs(push += d) > 320) { const up = push > 0; push = 0; up ? goUp() : leaveRoof(); } return; }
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
  ['../pulsync/', '../pulsync/pulsync.css', '../pulsync/pulsync.js', v + '?theme=dark&room=1&arrive=1', v + 'vendor/three.min.js', v + 'vendor/OrbitControls.js', v + 'patterns.js', v + 'studio-project.js', v + 'live-bela.js', v + 'studio-room.js', v + 'room-shell.js', v + 'room-band.js', v + 'room-booth.js', v + 'room-art.js', v + 'room-signs.js', v + 'room-kit.js', v + 'room-physics.js', v + 'studio-voices.js', v + 'studio-solo.js', v + 'studio-take.js', v + 'room/hall.webp', v + 'model/load.js', v + 'model/pulsync.json', v + 'model/pulsync.bin.gz',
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
  const soon = () => setTimeout(() => idle(() => { if (kit && !warmAt && !toLoad.length && calm()) embed(); else soon(); }, { timeout: 3000 }), 500);
  seen(() => { document.readyState === 'complete' ? soon() : addEventListener('load', soon, { once: true }); });
}
addEventListener('message', e => {
  if (e.origin !== ORIGIN || !e.data || !emb || e.source !== emb.contentWindow) return;
  const m = e.data.pulsyncEmbed;
  if (m === 'ready') { embReady = true; quietly(showDesk); if (embWait) { clearTimeout(embWait); embWait = 0; showEmbed(); } }
  if (m === 'exit' && embIn) { if (history.state?.pulsync) history.back(); else hideEmbed(); }
  if (m === 'title') document.title = e.data.title || TITLE;
});
function showEmbed() {
  resetStudio();
  frozen = true; embIn = true; goingIn = false; wentIn = performance.now();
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
  if (at) quiet = at.playing === false; showDesk();
  const barMs = at?.bar; heard(); if (!soundOn && vol) audioOn(); // (it may have been turned up, down or off in there)
  // the beat goes on out here just as loud as it was in there, and dies away behind you the whole way out
  if (soundOn) ac.resume().then(() => { if (embIn) return; startLoop(barMs); setMuffle(0.95, 0.97, 0.015); setTimeout(() => { if (!embIn) setMuffle(...LEVEL.ajar, 2); }, 260); }).catch(() => {}); else startLoop(barMs);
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
  if (emb && !embWait) { frozen = true; embWait = setTimeout(() => { embWait = 0; goPage(); }, 20000); return; } // (opened as a page of its own it would have to start all over again)
  goPage();
}
function goPage() {
  let snap = null; try { snap = snapshot(); } catch (e) {}
  frozen = true;
  try { sessionStorage.setItem('pulsync-walk', '1'); if (snap) sessionStorage.setItem('pulsync-walk-snap', snap); } catch (e) { try { sessionStorage.removeItem('pulsync-walk-snap'); } catch (_) {} }
  location.href = '../pulsync/';
}
function enter() {
  if (entering || fly) return; prepare(''); entering = goingIn = true; setInside(); // (a room made ready elsewhere is let go of: the studio needs the memory)
  roomLit = false; lampOn = true; resetStudio();
  embed();
  ui.dataset.view = 'entering'; if (met || allThere()) walkIn(); else comeIn = performance.now() + 3000;
}
let shown = false, wentIn = 0, comeIn = 0; // until when you wait for the room, if you go in before it is there. After that you walk in without it: the studio itself is what counts now
function walkIn() {
  setMuffle(0.3, 0.75, 0.9);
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
  haveRoom(); kit.placeThings(at?.things); shade = true; // anything moved about in the studio lies where it was left
  if (at) { cam.p.copy(S2C(...at.p)); cam.t.copy(S2C(...at.t)); camera.fov = at.fov; roomLit = !!at.lights; lampOn = at.lamp !== false; }
  else { cam.p.copy(VIEWS.inside.p); cam.t.copy(VIEWS.inside.t); camera.fov = insideFov(); }
  camera.updateProjectionMatrix(); dark = 1; openTarget = pul.open = 1.65;
  const arrive = () => { setMuffle(...LEVEL.ajar, 2); entering = false; openTarget = AJAR; view = 'pulsync'; ui.dataset.view = 'pulsync'; document.getElementById('cor-enter').focus({ preventScroll: true }); embed(); setTimeout(resetStudio, 250); };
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
addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (view === 'pulsync') back(); else if (helpOn) closeHelp(); else if (view === 'board') closeBoard(); else if (view === 'roof') leaveRoof(); else if (view === 'hall' && wk < 0 && !walk && !glide) glideTo(0); });
addEventListener('pageshow', e => { if (e.persisted) { clock.getDelta(); frozen = false; entering = false; walk = null; camera.fov = corridorFov(); camera.updateProjectionMatrix(); resize(); if (leftForRoof) { leftForRoof = false; roof.thru = 0; if (ac && soundOn) ac.resume(); returnFromRoof(); return; } if (leftFor1) { leftFor1 = false; y1.open = y1.to = y1.thru = 0; glide = null; wk = wkS = 0; view = ui.dataset.view = 'hall'; pose(); if (met) setMuffle(...LEVEL.hall); return; } met = true; wk = wkS = 1; openTarget = AJAR; pul.open = AJAR; cam.p.copy(VIEWS.pulsync.p); cam.t.copy(VIEWS.pulsync.t); view = 'pulsync'; ui.dataset.view = 'pulsync'; } });

/* ---------- loop ---------- */
let openTarget = 0, dark = 0, roomLit = false; // dark 0..1: the room as seen from inside (as dark as the studio), roomLit: its lights were left on
function resize() {
  const w = host.clientWidth, h = host.clientHeight;
  renderer.setSize(w, h, false); composer.setSize(w, h); bloom.setSize(w, h);
  if (w && h) kit?.laptop.fit(w, h);
  camera.aspect = w / h; if (!walk && !entering) camera.fov = corridorFov(); camera.updateProjectionMatrix();
  if (view === 'board') { setBoard(); if (!fly) { cam.p.copy(VIEWS.board.p); cam.t.copy(VIEWS.board.t); } }
}
new ResizeObserver(resize).observe(host); resize();
// The room behind the door is made ready while the visitor is still in the hall, so nothing catches when the door first comes
// into view: its shaders are built in the background, and its pictures and shapes go to the graphics card a few at a time.
// `share` is how much of a frame each one takes; the next lot waits until the card has finished with an earlier one.
const toAsk = [], toLoad = []; const busy = []; let warmAt = 0; // toAsk: the shaders, which the card builds side by side, so they are asked for first and quickly
// Opened before all of it is there, the door would stop halfway while the page stands still, for seconds on a first visit. So it stays shut
// until then, but not for ever; and while somebody waits for it, more is under way at once.
const allThere = () => kit && !warmAt && !toAsk.length && !toLoad.length, wanted = () => goingIn || (view === 'pulsync' && !met);
const later = (share, f, last) => toLoad[last ? 'unshift' : 'push'](Object.assign(f, { share }));
function loadSome() {
  for (const until = performance.now() + (wanted() ? 8 : 3); toAsk.length;) { toAsk.pop()(); if (performance.now() > until) return; }
  const gl = renderer.getContext(); while (busy.length && gl.getSyncParameter(busy[0], gl.SYNC_STATUS) === gl.SIGNALED) gl.deleteSync(busy.shift()); if (busy.length >= (wanted() ? 3 : 1)) return;
  const until = performance.now() + 2; let used = 0;
  while (toLoad.length && used < 1 && performance.now() < until) { const f = toLoad.pop(); if (f() === false) { toLoad.push(f); break; } used += f.share; } // (false: not yet, once more next frame)
  if (used && gl.fenceSync) { busy.push(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)); gl.flush(); }
}
function warmRoom() {
  const seen = new Set(), pic = t => { if (!seen.has(t)) { seen.add(t); later((t.image?.width || 1000) * (t.image?.height || 1000) / 1e6, () => { if (t.image?.complete !== false) renderer.initTexture(t); }, true); } };
  room.traverse(o => { for (const m of o.material ? [].concat(o.material) : []) {
    const id = m.uuid + !!o.isInstancedMesh; if (!seen.has(id)) { seen.add(id); toAsk.push(() => { const was = renderer.getRenderTarget(); renderer.setRenderTarget(composer.readBuffer); renderer.compile(o, camera, scene); renderer.setRenderTarget(was); }); } // (compiled for where the frames are really drawn)
    for (const t of Object.values(m)) if (t?.isTexture) pic(t);
  } }); [y1.tex, ...roof.tex].forEach(pic);
  // Last of all everything in there is drawn once, a handful at a time and out of sight: that is when the shapes go to the graphics card.
  // The shaders have to be there by then: asked for too early, the page stands still until they are.
  let since = 0; later(0, () => (since ||= performance.now()) + 4000 < performance.now() || renderer.info.programs.every(p => p.isReady()), true);
  const all = [], eye = camera.clone(), tiny = new THREE.WebGLRenderTarget(8, 8); eye.layers.set(1); scene.traverse(o => { if (o.isLight) o.layers.enable(1); }); room.traverse(o => { if (o.isMesh) all.push([o, o.frustumCulled]); });
  for (let i = 0; i < all.length; i += 24) later(1, () => {
    const some = all.slice(i, i + 24), was = renderer.getRenderTarget(), seen = room.visible; some.forEach(([o]) => { o.layers.enable(1); o.frustumCulled = false; }); room.visible = true;
    renderer.setRenderTarget(tiny); renderer.shadowMap.needsUpdate = shade = true; renderer.render(scene, eye); renderer.setRenderTarget(was); if (i + 24 >= all.length) tiny.dispose();
    some.forEach(([o, c]) => { o.layers.disable(1); o.frustumCulled = c; }); room.visible = seen;
  }, true);
  // (and the wall behind you, for when you turn round)
  later(1, () => { const c = camera.clone(), was = renderer.getRenderTarget(); c.position.copy(TURN.p); c.lookAt(0, 1.3, L0); c.updateMatrixWorld(); renderer.setRenderTarget(composer.readBuffer); renderer.render(scene, c); renderer.setRenderTarget(was); }, true);
  setTimeout(() => quietly(() => y1.load()), 1800);
}
const clock = new THREE.Clock(); let lastBeat = -1, shutOn = false, drawn = 0;
const tune = window.pulsyncTuner(k => { const r = Math.max(0.75, fullRes * k); renderer.setPixelRatio(r); composer.setPixelRatio(r); resize(); });
const embLoading = () => !!emb && !embReady; // (the studio loading behind the door makes frames late whatever the resolution)
function frame() {
  if (frozen) { // hold the last frame while the next page loads
    if (embIn && kit && !allThere() && performance.now() - wentIn > 6000) { if (warmAt) { warmAt = 0; warmRoom(); } else loadSome(); } // (you went in before the room out here was done: it is there when you come back)
    requestAnimationFrame(frame); return;
  }
  const took = clock.getDelta(), dt = Math.min(0.05, took), t = clock.elapsedTime;
  if (!embLoading()) tune(took);
  if (++drawn === 20) furnishSoon();
  if (!kit && wanted()) furnishing?.more(8); // (somebody is waiting for it)
  if (warmAt && !--warmAt) warmRoom(); else if (toLoad.length && (calm() || openTarget)) loadSome();
  if (comeIn && (allThere() || performance.now() > comeIn)) { comeIn = 0; walkIn(); }
  // beat
  const bt = Math.max(0, beatNow()), b = Math.floor(bt / BEAT), ph = (bt / BEAT) % 1, v = b % 4;
  if (b !== lastBeat) {
    lastBeat = b; pulse.color.setHex(VOICE[v]); gapM.color.setHex(VOICE[v]);
  }
  const env = quiet ? 0.12 : reduce ? 0.6 : Math.exp(-ph * 3.2), low = roomLit ? 1 : kit?.DIM ?? 1, dk = dark * low; // low: the ceiling is off in there
  const outside = view !== 'inside';
  dark += ((outside ? 0 : 1) - dark) * Math.min(1, dt * (outside ? 1.6 : 2.2));
  const near = view === 'hall' ? 1 : 1.15, D0 = 1 - dark, glow = Math.min(1, pul.open / 0.5), D = D0 * glow * glow * (3 - 2 * glow); // no light at all while the door is shut
  pulse.intensity = (6 + 40 * env) * near * D + (2 + 13 * env) * dk;
  hemi.intensity = 1.1 * D0 + (roomLit ? 0.6 : 0.06) * dark;
  screenGlow.intensity = 5 * D + 2 * dk; neonL.intensity = 3 * D + (0.7 + env) * dk; moonL.intensity = 5 * D + 2 * dk;
  key.intensity = 14 * D + (roomLit ? 18 : 2) * dark; kitL.intensity = 4 * D + (roomLit ? 5 : 0) * dark; lampR.intensity = lampOn ? 0.6 + 1.1 * dark : 0; deskL.intensity = 0.8 * dark; { const q = Math.max(0, 1 - y1.thru / 0.42); bloom.strength = (0.9 - 0.65 * dark) * (1 - 0.6 * y1.open) * q * q * (1 - roof.thru); bloom.enabled = bloom.strength > 0.004; } // (the workshop is all white paper: its light must not turn to mist as you walk in)
  if (kit) { room.visible = pul.open > 0.002 && (shown ||= allThere() || !goingIn); kit.shell.set(roomLit ? D + dark : 0, D + dk, pulse.color, (reduce ? 0.25 : 0.12 + 0.9 * env) * (D0 + dk), renderer.toneMappingExposure ? 1.3 / renderer.toneMappingExposure : 1); } // walls, floor and the instruments' lamps (as bright as in the studio, which exposes at 1.3)
  lamps.forEach((l, i) => { l.l.intensity = l.base * (1 - 0.85 * dark) * (i ? 1 : 1 + 1.4 * y1.open); }); // (daylight comes in when the Year 1 door opens)
  if (y1.open !== y1.to) { y1.open += (y1.to - y1.open) * (1 - Math.exp(-dt * 3.4)); if (Math.abs(y1.to - y1.open) < 0.001) y1.open = y1.to; } y1.pivot.rotation.y = y1.open * 1.72; y1.u.dim.value = 0.3 + 0.2 * y1.open + 0.5 * y1.thru * y1.thru;
  gapM.opacity = (0.2 + 0.6 * env) * (view === 'hall' ? 1 : 0.35) * D;
  drawSeq(quiet ? -1 : Math.floor(bt / (BEAT / 4)) % 16);
  balls.forEach((m, i) => { const hit = i === [0, 1, 3, 2].indexOf(v); m.material.userData.led(0.22 + (hit ? 1.25 * env : 0)); m.position.y = 106.7 + (hit && !reduce && !quiet ? 110 * Math.sin(Math.min(1, ph * 1.6) * Math.PI) : 0); });
  const kv = [0, 1, 3, 2][v]; // this beat's voice in the kit's order (kick, snare, bass, hi-hat)
  if (kit) {
  if (!reduce) kit.instruments.forEach(ins => { if (!ins.base) ins.base = ins.obj.scale.clone(); if (ins.move) ins.move(ins.voice === kv ? env : 0, t); else ins.obj.scale.copy(ins.base).multiplyScalar(1 + (ins.voice === kv ? 0.04 * env : 0)); });
  if (!reduce) kit.speakers.forEach(sp => { const k = (kv === 2 ? 1 : 0.55) * env; sp.cab.scale.setScalar(1 + k * 0.03); sp.woofer.position.z = 141 + k * 18; sp.woofer.scale.set(1 + k * 0.06, 1 + k * 0.06, 1); sp.led.set(0.18 + k * 1.3, kit.COLS[kv]); });
  topLeds.forEach((L, i) => L.set(reduce ? 0.45 : 0.22 + (i === kv ? 1.2 * env : 0)));
  kit.neonMat.opacity = 0.75 + 0.25 * env; kit.pane.value = reduce ? 0 : performance.now() / 1000 % 3600;
  }
  if (signFace) signFace.material.emissiveIntensity = 0.5 + 0.12 * env;
  const seen = (view === 'board' || hover === board ? 0.8 : 0.5) * D0; boardFace.material.color.setScalar(boardFace.material.color.r + (seen - boardFace.material.color.r) * Math.min(1, dt * 6)); // it lights itself, so the light from the door never washes over the words
  if (roof.to === 1 && view === 'hall' && cam.p.z > L1 + 1.2) { roof.to = 0; feet.play('creak', 0.08); feet.play('open', 0.3, { wait: 0.8, len: 0.5 }); }
  if (roof.open !== roof.to) { roof.open += (roof.to - roof.open) * (1 - Math.exp(-dt * 3.2)); if (Math.abs(roof.to - roof.open) < 0.001) roof.open = roof.to; } roof.pivot.rotation.y = -roof.open * 1.7; roof.u.dim.value = 0.75 + 0.1 * roof.open + 0.15 * roof.thru; roof.glow.intensity = (hover === roof ? 2.6 : 1.7) * D0 * (1 + 3 * roof.open); roof.litM.color.setScalar((hover === roof ? 1.05 : 0.8) * D0);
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
  if (walk) stepWalk(dt); if (frozen) { requestAnimationFrame(frame); return; } // (the walk has just ended in the next room: its last picture stays, nothing is drawn over it)
  if (fly) { fly.t = Math.min(1, fly.t + dt / fly.dur); const k = ease(fly.t); if (fly.round) turnRound(fly); else { cam.p.lerpVectors(fly.fp, fly.tp, k); cam.t.lerpVectors(fly.ft, fly.tt, k); } if (fly.t >= 1) { const f = fly; fly = null; f.done?.(); } }
  if (!met && !fly && view === 'pulsync' && !entering) { stood += dt; if (stood > 1.35 && (allThere() || (waited += took) > 8)) meet(); } else if (!met && soundOn && !fly && !shutOn && wkS > 0.45) { shutOn = true; setMuffle(...LEVEL.shut, 0.9); } // first the thud through the shut door, then it opens
  if (!fly && !walk && !entering && (view === 'hall' || view === 'pulsync')) {
    if (glide) { const g = glide; g.t = Math.min(1, g.t + dt / g.dur); wk = wkS = g.a + (g.b - g.a) * g.t * g.t * (3 - 2 * g.t); pose(); if (g.t >= 1) { glide = null; g.done?.(); } }
    else if (wkS !== wk) { wkS += (wk - wkS) * (1 - Math.exp(-dt * 5)); if (Math.abs(wk - wkS) < 0.0015) wkS = wk; pose(); }
    if (view === 'hall' && wkS > 0.97) atDoor(); else if (view === 'pulsync' && wkS < 0.9) { view = 'hall'; if (met) setMuffle(...LEVEL.hall, 0.9); else setMuffle(0, 0, 0.9); }
    if (view === 'hall' && !walk && !helpOn) { const u = wkS < -0.97 ? 'exit' : Math.abs(wkS) > 0.12 ? 'moving' : 'hall'; if (ui.dataset.view !== u) { ui.dataset.view = u; if (u === 'exit') prepare('../'); } if (u !== 'hall' || !calm()) idle = 0; else if ((idle += dt) > 2.2) prepare('../'); }
  }
  feet.walk(dt, cam.p.x * 1000, cam.p.z * 1000, cam.p.x < -1.75 ? 'wood' : 'hard', 0.3);
  lookS.lerp(look, Math.min(1, dt * 3));
  camera.position.copy(cam.p);
  const par = reduce || walk || entering ? 0 : (view === 'hall' ? 0.5 : 0.18);
  const turned = wkS < 0 ? -Math.cos(TURN.a0 + (TURN.a1 - TURN.a0) * wkS * wkS * (3 + 2 * wkS)) : 1; // facing the other way, right is left
  camera.position.x += lookS.x * 0.25 * par * turned; camera.position.y -= lookS.y * 0.12 * par;
  camera.lookAt(cam.t.x + lookS.x * 1.2 * par * turned, cam.t.y - lookS.y * 0.6 * par, cam.t.z); turnHead(dt);
  composer.render();
  requestAnimationFrame(frame);
}
const mDoorH = std(0x363946, { roughness: 0.55, emissive: 0x111318 });
// The web fonts, with every Chinese character written in here; without them it goes on after a moment, and writes it all again when they do come.
const HAN = '天台', fontsIn = Promise.all([['900 100px Archivo'], ['italic 600 40px Archivo'], ["600 30px 'JetBrains Mono'"], ...[500, 700, 900].map(w => [`${w} 60px 'Noto Sans TC'`, HAN])].map(([f, t]) => document.fonts.load(f, t))).catch(() => {});
const write = () => texts.forEach(f => f()); let late = false; fontsIn.then(() => { if (late) write(); });
const written = Promise.race([fontsIn, new Promise(r => setTimeout(() => { late = true; r(); }, 600))]).then(write);
const made = unseen(); // made ready behind the door of another room (js/next.js)
seen(() => {
  const { from } = window.door; if (made) { resize(); clock.getDelta(); setTimeout(soundUp, 60); } // (the sound device while the two pictures still melt)
  if (from === 'pulsync-exit') { let at = null; try { at = JSON.parse(sessionStorage.getItem('pulsync-exit-at')); sessionStorage.removeItem('pulsync-exit-at'); } catch (e) {} returnFromStudio(at); }
  else if (from === 'roof-back') returnFromRoof();
});
camera.position.copy(cam.p); camera.lookAt(cam.t);
const there = ready(renderer, scene, camera, { composer }); if (!made) soundUp(); // (while the graphics card builds its shaders there is nothing else to do)
Promise.all([there, written]).then(() => {
  const root = document.documentElement; frame(); root.classList.add('ready3d');
  // made ready out of sight, there is time for the studio behind the door as well: then nothing is left to do when you come in
  if (unseen()) furnishSoon().then(f => f.done).then(() => { const turn = () => { if (!unseen()) return; if (warmAt) { warmAt = 0; warmRoom(); } loadSome(); if (toLoad.length) window.pulsyncIdle(turn); }; turn(); });
  // the studio's last frame covers the page until the corridor has drawn its first frame from the same spot
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('returned')));
});

