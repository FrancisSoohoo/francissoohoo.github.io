// The way out: a bay painted black, a dark door like the ones in Year 2, and behind it the Year 2 corridor itself. The
// corridor is a plain box with a picture of the real page laid on it from the very spot where Year 2 begins, so the last
// frame here and the first frame there are the same.
import * as THREE from 'three';
import { unseen } from '../js/next.js';
import { thing, paint, write, ink, flat, print, FINE, PAPER, INK, GREY, RULE, ZINC } from './look.js';

const PI = Math.PI, PALEINK = ink(2, 0x7B7D86), DARK = 0x24262E, DEEP = 0x15161B, FRAME = 0x3A3C44;
/* year2/corridor.js, in metres: where its visitor stands and looks, and how far its picture reaches (img/year2.webp) */
const EYE = [.35, 1.62, 2.4], LOOK = [-.25, 1.35, -6], BACK = 3, LONG = 16, TAN = Math.tan(50 * PI / 180), WIDE = 1.6;

export function buildExit(S, scene, out, EXIT, HALL) {
  const { x, w, h } = EXIT, z = HALL.back, lit = { m: { amb: 1, glow: 1 } }, dark = { m: { amb: .8, glow: 1 } }, left = x < 0, x0 = left ? -HALL.x : 2960, x1 = left ? -2960 : HALL.x, top = 3420;
  const at = ([a, b, c]) => new THREE.Vector3(x + a * 1000, b * 1000, z - 200 + (c - BACK) * 1000), eye = at(EYE), look = at(LOOK);
  // the wall around it is painted
  for (const [a, b, c, d] of [[x0, x - w / 2 - 80, 0, top], [x + w / 2 + 80, x1, 0, top], [x - w / 2 - 80, x + w / 2 + 80, h + 80, top]]) S.box(b - a, d - c, 5, (a + b) / 2, (c + d) / 2, z + 3, INK, { line: 0, cast: false, m: { amb: .9 } });
  S.box(x1 - x0, 150, 14, (x0 + x1) / 2, 75, z + 8, INK, { line: 0, cast: false }); S.box(14, top, 7, left ? x1 : x0, top / 2, z + 4, ZINC, { line: 0, cast: false, ...lit });
  // the frame, deep, with a yellow edge
  for (const k of [-1, 1]) { S.box(86, h + 86, 300, x + k * (w / 2 + 43), (h + 86) / 2, z - 80, FRAME, { line: 0, m: { amb: .6 } }); S.box(10, h + 40, 6, x + k * (w / 2 + 8), (h + 40) / 2, z + 74, ZINC, { line: 0, cast: false, ...lit }); } S.box(w + 172, 86, 300, x, h + 43, z - 80, FRAME, { line: 0, m: { amb: .6 } }); S.box(w + 26, 10, 6, x, h + 36, z + 74, ZINC, { line: 0, cast: false, ...lit });
  S.box(w + 60, 14, 300, x, 5, z - 60, RULE, { line: FINE });
  const sheet = (W, H, k, f) => { const t = paint(W * k, H * k, g => { g.fillStyle = '#111'; g.fillRect(0, 0, W * k, H * k); g.scale(k, k); f(g); }); t.anisotropy = 16; return t; };
  // what it says, painted beside the door as large as the wall allows
  const name = sheet(900, 2500, 1.4, g => {
    write(g, 'YEAR', 450, 420, 470, { w: 900, wide: 'extra-condensed', align: 'center', max: 860, color: '#F2F2EE' }); write(g, '2', 450, 1500, 1400, { w: 900, wide: 'condensed', align: 'center', max: 860, color: '#E3B505' });
    write(g, '二年級', 450, 1880, 262, { w: 900, align: 'center', max: 840, color: '#F2F2EE' }); g.fillStyle = '#F2F2EE';
    if (left) { g.translate(900, 0); g.scale(-1, 1); } // the arrow points at the door
    g.beginPath(); g.moveTo(40, 2170); g.lineTo(290, 2020); g.lineTo(290, 2110); g.lineTo(860, 2110); g.lineTo(860, 2230); g.lineTo(290, 2230); g.lineTo(290, 2320); g.closePath(); g.fill();
  });
  S.sign(name, 880, 2444, left ? (x0 + x - w / 2 - 80) / 2 + 4 : (x + w / 2 + 80 + x1) / 2 + 6, 1760, z + 8, lit);
  const ex = sheet(1000, 300, 1.6, g => { g.fillStyle = '#E3B505'; g.fillRect(0, 0, 1000, 300); g.fillStyle = '#111'; write(g, 'EXIT', 50, 236, 252, { w: 900, wide: 'condensed' }); write(g, '出口', 560, 228, 196, { w: 900, track: 6 }); });
  S.box(1040, 330, 120, x, h + 420, z + 62, INK, { line: 0 }); S.sign(ex, 1000, 300, x, h + 420, z + 123, lit); for (const k of [-1, 1]) S.rod(9, 500, x + k * 380, h + 830, z + 62, INK, { line: 0 });
  // the leaf
  const pivot = new THREE.Group(); pivot.position.set(x - w / 2, 0, z - 40); scene.add(pivot); const W = w - 8, H = h - 6, st = 150, g0 = 1130, g1 = H - 170, m = { m: { amb: .85, glow: 1 } };
  const plate = sheet(600, 330, 2, g => { const c = g.createLinearGradient(0, 0, 600, 330); c.addColorStop(0, '#F1CB3A'); c.addColorStop(.5, '#E3B505'); c.addColorStop(1, '#B88F00'); g.fillStyle = c; g.fillRect(0, 0, 600, 330); g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(16, 16, 568, 298); g.fillStyle = '#111'; for (const [a, b] of [[34, 34], [566, 34], [34, 296], [566, 296]]) { g.beginPath(); g.arc(a, b, 7, 0, 7); g.fill(); } write(g, 'YEAR 2', 300, 192, 176, { w: 900, wide: 'condensed', align: 'center', max: 500 }); write(g, '二年級', 300, 280, 78, { w: 900, align: 'center', track: 14 }); });
  const leaf = thing(b => { b.line = PALEINK; b.cast = false;
    b.box(st, H, 50, st / 2, H / 2, 0, DARK, { ...m, line: 0 }); b.box(st, H, 50, W - st / 2, H / 2, 0, DARK, { ...m, line: 0 }); b.box(W - st * 2, g0, 50, W / 2, g0 / 2, 0, DARK, { ...m, line: 0 }); b.box(W - st * 2, H - g1, 50, W / 2, (H + g1) / 2, 0, DARK, { ...m, line: 0 });
    for (const s of [-1, 1]) { const q = s * 26, f = (a, b1, c, d) => b.stroke([a, b1, q + s, c, b1, q + s, c, d, q + s, a, d, q + s, a, b1, q + s], PALEINK); f(3, 3, W - 3, H - 3); f(st, g0, W - st, g1); f(st - 16, g0 - 16, W - st + 16, g1 + 16); b.box(W - st * 2 + 20, 560, 8, W / 2, 690, q, DEEP, { ...m, line: 0 }); f(st - 10, 410, W - st + 10, 970);
      b.box(W - 60, 250, 4, W / 2, 150, q, RULE, { line: FINE }); for (const [a, c] of [[60, 50], [W - 60, 50], [60, 250], [W - 60, 250]]) b.cyl(7, 7, 4, a, c, q + s * 4, INK, { r: [PI / 2, 0, 0], line: 0 }); // kick plate
      b.box(64, 300, 8, W - 74, 1040, q + s * 2, RULE, { line: FINE }); b.rod(13, 170, W - 138, 1090, s * 78, RULE, { axis: 'x', line: FINE }); b.rod(12, 52, W - 66, 1090, s * 54, RULE, { axis: 'z', line: 0 }); b.cyl(14, 14, 6, W - 74, 950, q + s * 8, ZINC, { r: [PI / 2, 0, 0], line: FINE }); }
    b.sign(plate, 600, 330, W / 2, 690, 32, lit); b.box(320, 64, 64, 210, H - 70, 60, FRAME, { ...m, line: 0 });
    b.geo(new THREE.PlaneGeometry(W - st * 2, g1 - g0), [W / 2, (g0 + g1) / 2, 0], 0, { mat: flat(0xFFFFFF, { transparent: true, opacity: .045, depthWrite: false, side: THREE.DoubleSide }), line: 0, recv: false });
    const gx = W - st * 2, gy = g1 - g0; for (const [a, c, d, e] of [[.62, .95, .3, .5], [.74, .95, .36, .4]]) b.stroke([st + gx * a, g0 + gy * c, 6, st + gx * d, g0 + gy * e, 6], PALEINK);
  }); leaf.position.set(4, 4, 0); pivot.add(leaf);
  const pick = new THREE.Mesh(new THREE.BoxGeometry(w, h, 80), flat(INK)); pick.visible = false; pick.position.set(w / 2, h / 2, 0); pivot.add(pick);
  // the corridor
  const F = look.clone().sub(eye).normalize(), R = new THREE.Vector3().crossVectors(F, new THREE.Vector3(0, 1, 0)).normalize(), U = new THREE.Vector3().crossVectors(R, F), u = { map: { value: null }, on: { value: 0 }, E: { value: eye }, F: { value: F }, R: { value: R }, U: { value: U }, k: { value: new THREE.Vector2(TAN * WIDE, TAN) } };
  const hall = new THREE.Mesh(new THREE.BoxGeometry(3200, 3000, LONG * 1000), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: u,
    vertexShader: 'varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform sampler2D map; uniform float on; uniform vec3 E, F, R, U; uniform vec2 k; varying vec3 vP; void main() { vec3 d = vP - E; float w = dot(d, F); vec2 q = vec2(dot(d, R), dot(d, U)) / (max(w, 1.) * k); vec3 c = texture2D(map, clamp(q * .5 + .5, .002, .998)).rgb; gl_FragColor = vec4(mix(vec3(.035, .037, .052), c, on * smoothstep(-120., 420., w)), 1.); }' }));
  hall.position.set(x, 1500, z - 202 - LONG * 500); hall.userData.far = z; scene.add(hall);
  out.exit = { pivot, pick, eye, look, open: 0, set(k) { this.open = k; pivot.rotation.y = k * 1.72; },
    load(done) { if (u.map.value) return; u.map.value = new THREE.TextureLoader().load(new URL('./img/year2.webp', import.meta.url).href, t => { const go = () => { done?.(t); u.on.value = 1; }; unseen() || !t.image.decode ? go() : t.image.decode().then(go, go); }); u.map.value.generateMipmaps = false; u.map.value.minFilter = THREE.LinearFilter; } };
}
