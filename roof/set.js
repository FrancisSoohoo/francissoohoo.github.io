// The roof itself: floor, walls, fence, the stair house you come out of, the lift machine room with its boards, and what
// lies about up here. Metres. The doorstep is the origin, the harbour is at -z. Everything that never moves is joined per
// material, so the whole set is a few dozen draw calls, and its shadow is worked out once.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pen } from '../js/next.js';

export const ROOF = { x0: -12.6, x1: 10.6, z0: -17.2, z1: 5.2 }, FRONT = -0.2; // FRONT: the face of the stair house and the machine room
export const COURT = { x0: -10, x1: -2, z0: -15, z1: -3, net: -9, top: 2.43 };
export const WALL = { x0: 1.9, x1: 8.5, h: 3.35 };

const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
export const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(pen(c), w, h); return c; };
export function picture(renderer, w, h, draw, o = {}) { const t = new THREE.CanvasTexture(canvas(w, h, draw)); if (!o.data) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

/** Collects boxes and tubes, and joins them by material at the end. */
export class Kit {
  constructor() { this.by = new Map(); }
  put(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1))); if (!this.by.has(mat)) this.by.set(mat, []); this.by.get(mat).push(geo); return geo; }
  box(w, h, d, mat, x, y, z, rx, ry, rz) { return this.put(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz); }
  tube(a, b, r, mat, seg = 8) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), seg, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); return this.put(g, mat, ...A.add(B).multiplyScalar(.5).toArray()); }
  done(group, shadow = true) { for (const [m, list] of this.by) { const g = mergeGeometries(list.map(q => { const n = q.index ? q.toNonIndexed() : q; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k); return n; })), o = new THREE.Mesh(g, m); o.castShadow = shadow && !m.transparent; o.receiveShadow = shadow; group.add(o); } this.by.clear(); return group; }
}

/* ---------- surfaces drawn where they are looked at, so they stay sharp however close you stand ---------- */
const NOISE = 'float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); } float fbm(vec2 p) { return vn(p) * .5 + vn(p * 2.1 + 3.7) * .27 + vn(p * 4.3 + 9.1) * .15 + vn(p * 9.1) * .08; } float line(float d, float w) { float a = fwidth(d) + 1e-5; return 1. - smoothstep(w - a, w + a, abs(d)); } float inside(float d) { float a = fwidth(d) + 1e-5; return smoothstep(-a, a, d); }';
const gap = { value: 0 }, GAP = 'if (uGap > .5 && abs(wp.x) < 1.68 && wp.z > 0.) discard;'; // while the door stands open the corridor is there, not the back of the roof
function drawn(mat, code, key, shine = 1) { // code sets: vec3 col, float rough, from vec3 wp (where in the room) and vec3 wn. shine: how much of a lamp shows as a glare on it
  mat.onBeforeCompile = s => {
    s.uniforms.uGap = gap;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(position, 1.)).xyz; vWn = mat3(modelMatrix) * normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGap; varying vec3 vWp; varying vec3 vWn;\n' + NOISE).replace('#include <color_fragment>', '#include <color_fragment>\nvec3 col = diffuseColor.rgb; float rough = roughness; { vec3 wp = vWp, wn = vWn;\n' + code + '\n} diffuseColor.rgb = col;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= ' + shine.toFixed(2) + ';');
  }; mat.customProgramCacheKey = () => key; return mat;
}
const srgb = h => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };

export function buildSet({ renderer, scene, words }) {
  const maxAniso = renderer.capabilities.getMaxAnisotropy(), G = new THREE.Group(), K = new Kit(), r = seeded(77); scene.add(G);
  const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .85, ...o });
  const M = {
    steel: std(0x8d949c, { roughness: .42, metalness: .75 }), dark: std(0x24272c, { roughness: .6 }), white: std(0xe9e6dd, { roughness: .7 }), cap: std(0x9a968c), green: std(0x3f6a58, { roughness: .5 }), red: std(0xb8352b, { roughness: .45 }), blue: std(0x2c5f95, { roughness: .5 }), wood: std(0x8a5f3c, { roughness: .7 }), leaf: std(0x4f7a3c, { roughness: .8, side: THREE.DoubleSide }), pot: std(0xa3573a), foam: std(0xe8e9ea), tank: std(0xc9ccd1, { roughness: .35, metalness: .7 }), ac: std(0xcfcfc8, { roughness: .7 }), zinc: std(0xe3b505, { roughness: .55 }), black: std(0x0c0d10, { roughness: .3 }), cloth: std(0xd9d4c8, { side: THREE.DoubleSide }),
  };
  /* the floor: square clay tiles as on every roof here, and the painted court */
  const C = COURT, floorM = drawn(std(0xffffff, { roughness: .9 }), `${GAP}
    vec2 p = wp.xz; float wear = fbm(p * 1.3), fine = fbm(p * 9.), far = clamp(length(fwidth(p)) * 9., 0., 1.);
    vec2 t = p / .3, ti = floor(t), tf = abs(fract(t) - .5); float grout = max(line(tf.x - .5, .022), line(tf.y - .5, .022)) * (1. - far);
    vec3 tile = mix(${srgb(0x7a5448)}, ${srgb(0x8b6555)}, h21(ti)) * (.82 + .3 * fine); col = mix(tile, ${srgb(0x4a3a35)}, grout * .75); rough = .86;
    // the court, on its own coat of paint
    vec2 c = vec2(${((C.x0 + C.x1) / 2).toFixed(2)}, ${C.net.toFixed(2)}), q = p - c, h = vec2(${((C.x1 - C.x0) / 2).toFixed(2)}, ${((C.z1 - C.z0) / 2).toFixed(2)}); float dIn = min(h.x - abs(q.x), h.y - abs(q.y)), dOut = min(h.x + 1.25 - abs(q.x), h.y + 1.1 - abs(q.y));
    float coat = inside(dOut) * (1. - .8 * smoothstep(.66, .82, fbm(p * 2.4 + 17.)) * smoothstep(.5, -.1, dOut) ); vec3 outer = ${srgb(0xb4604c)}, field = ${srgb(0x1f7f80)}, sun = ${srgb(0xe6a92e)}, front = ${srgb(0x2b9a92)};
    vec3 paint = outer; if (true) { vec3 f = mix(field, front, inside(2. - abs(q.y))); float R = length(q - vec2(0., 0.)); f = mix(f, sun, inside(1.9 - R)); f = mix(f, ${srgb(0xd5742f)}, inside(1.25 - R)); paint = mix(paint, f, inside(dIn)); }
    float ln = max(line(dIn - .025, .025) , inside(dIn) * line(abs(q.y) - 2., .025)); ln = max(ln, inside(dIn) * line(q.y, .025)); paint = mix(paint, vec3(.86, .85, .8), ln);
    paint *= .84 + .26 * fine; paint = mix(paint, tile * .9, .34 * smoothstep(.58, .78, wear)); col = mix(col, paint, coat); rough = mix(rough, .62, coat);
    // what the last rain left
    float wet = smoothstep(.605, .63, fbm(p * .55 + vec2(9.7, 5.3)) + (fine - .5) * .02); col *= 1. - .5 * wet; rough = mix(rough, .19, wet); col *= .92 + .16 * wear;`, 'roof-floor', .07);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOF.x1 - ROOF.x0, ROOF.z1 - ROOF.z0).rotateX(-Math.PI / 2), floorM); floor.position.set((ROOF.x0 + ROOF.x1) / 2, 0, (ROOF.z0 + ROOF.z1) / 2); floor.receiveShadow = true; G.add(floor);

  /* walls in small mosaic tiles, green below and cream above */
  const mosaic = drawn(std(0xffffff, { roughness: .45 }), `
    vec3 n = abs(wn); vec2 p = n.x > .5 ? wp.zy : n.y > .5 ? wp.xz : wp.xy; float far = clamp(length(fwidth(p)) * 55., 0., 1.); vec2 t = p / .025, ti = floor(t), tf = abs(fract(t) - .5);
    float g = max(line(tf.x - .5, .075), line(tf.y - .5, .075)) * (1. - far), k = h21(ti), big = h21(floor(p / .3) + 3.); vec3 cream = mix(${srgb(0xcfc6ae)}, ${srgb(0xe2dcc8)}, mix(k, .5, far)), green = mix(${srgb(0x3d7462)}, ${srgb(0x5a9480)}, mix(k, .5, far)); col = wp.y < 1.06 ? green : cream; col = mix(col, ${srgb(0x2f5a4c)}, line(wp.y - 1.075, .0125 + .0125));
    col *= .94 + .1 * big; col = mix(col, ${srgb(0x7d776a)}, g * .6); float drip = smoothstep(.52, .8, vn(vec2(p.x * 5., p.y * .35)) ) * smoothstep(0., 2.6, wp.y); col *= 1. - .24 * drip - .2 * smoothstep(.35, 0., wp.y); rough = mix(.38, .8, g + drip * .5);`, 'roof-mosaic');
  const D = { w: 1, h: 2.1 }, F = FRONT, up = 3.05, back = 3.6;
  const wall = new THREE.Group(); G.add(wall); const W = new Kit();
  // the stair house round the door
  for (const k of [-1, 1]) W.box(1.4, up, .2, mosaic, k * (D.w / 2 + .7), up / 2, F + .1); W.box(D.w, up - D.h, .2, mosaic, 0, (up + D.h) / 2, F + .1);
  W.box(.2, up, back, mosaic, -1.8, up / 2, F + back / 2); W.box(WALL.x1 - WALL.x0, WALL.h, .2, mosaic, (WALL.x0 + WALL.x1) / 2, WALL.h / 2, F + .1); W.box(.2, WALL.h, back, mosaic, WALL.x1 - .1, WALL.h / 2, F + back / 2);
  W.done(wall); wall.children.forEach(m => { m.castShadow = true; });
  K.box(4.1, .16, back + .5, M.cap, 0, up + .08, F + back / 2 - .1); K.box(WALL.x1 - WALL.x0 + .3, .18, back + .5, M.cap, (WALL.x0 + WALL.x1) / 2 + .1, WALL.h + .09, F + back / 2 - .1);
  for (const k of [-1, 1]) K.box(.086, D.h + .086, .3, M.dark, k * (D.w / 2 + .043), (D.h + .086) / 2, F + .1); K.box(D.w + .172, .086, .3, M.dark, 0, D.h + .043, F + .1); K.box(D.w, .03, .36, M.steel, 0, -.0125, F + .04);
  K.box(1.9, .07, .75, M.cap, 0, 2.62, F - .36); // a little roof over the door

  /* the edge: a kerb and steel rails towards the harbour, a wall at the sides and behind */
  const E = ROOF, rail = (x0, z0, x1, z1) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.9); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; K.box(.045, 1.02, .045, M.steel, x, .69, z); } for (const y of [.46, .82, 1.2]) K.tube([x0, y, z0], [x1, y, z1], y > 1 ? .028 : .012, M.steel, 6); };
  K.box(E.x1 - E.x0, .2, .24, M.cap, (E.x0 + E.x1) / 2, .1, E.z0 + .12); rail(E.x0 + .1, E.z0 + .12, E.x1 - .1, E.z0 + .12);
  K.box(.24, .2, 9.2, M.cap, E.x1 - .12, .1, E.z0 + 4.6); rail(E.x1 - .12, E.z0 + .12, E.x1 - .12, E.z0 + 9.2);
  { const low = new Kit(), wallM = drawn(std(0xffffff), `${GAP} float s = fbm(wp.xy * 1.1 + wp.z), f = fbm((wp.xy + wp.zz) * 8.); col = mix(${srgb(0x9d968a)}, ${srgb(0xb9b2a3)}, s) * (.86 + .24 * f) * (1. - .28 * smoothstep(.5, .85, vn(vec2((wp.x + wp.z) * 4., wp.y * .5)))); rough = .9;`, 'roof-render'); low.box(.2, 1.12, 7, wallM, E.x1 - .1, .56, E.z1 - 3.5 - .1); low.box(.2, 1.12, E.z1 - E.z0, wallM, E.x0 + .1, .56, (E.z0 + E.z1) / 2); low.box(E.x1 - E.x0, 1.12, .2, wallM, (E.x0 + E.x1) / 2, .56, E.z1 - .1); low.done(G); M.render = wallM; }
  K.box(.3, .06, E.z1 - E.z0, M.cap, E.x0 + .1, 1.15, (E.z0 + E.z1) / 2); K.box(.3, .06, 7, M.cap, E.x1 - .1, 1.15, E.z1 - 3.6); const capB = new THREE.Mesh(new THREE.BoxGeometry(E.x1 - E.x0, .06, .3), M.cap); capB.position.set((E.x0 + E.x1) / 2, 1.15, E.z1 - .1); capB.receiveShadow = true; G.add(capB);

  /* the fence behind the court and along its side, so the ball stays up here */
  const mesh = picture(renderer, 128, 128, (g, w) => { g.clearRect(0, 0, w, w); g.strokeStyle = '#8fa89b'; g.lineWidth = 9; g.beginPath(); for (const k of [-1, 0, 1]) { g.moveTo(k * w, 0); g.lineTo(k * w + w, w); g.moveTo(k * w + w, 0); g.lineTo(k * w, w); } g.stroke(); }, { repeat: true });
  const fence = (x0, z0, x1, z1, h) => { const L = Math.hypot(x1 - x0, z1 - z0), g = new THREE.PlaneGeometry(L, h), t = mesh.clone(); t.repeat.set(L / .11, h / .11); t.needsUpdate = true; const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .7, side: THREE.DoubleSide, depthWrite: false })); m.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2); m.rotation.y = -Math.atan2(z1 - z0, x1 - x0); m.renderOrder = 2; G.add(m); const n = Math.round(L / 2.45); for (let i = 0; i <= n; i++) K.tube([x0 + (x1 - x0) * i / n, 0, z0 + (z1 - z0) * i / n], [x0 + (x1 - x0) * i / n, h + .05, z0 + (z1 - z0) * i / n], .034, M.green, 8); for (const y of [.12, h]) K.tube([x0, y, z0], [x1, y, z1], .024, M.green, 6); };
  fence(E.x0 + .75, E.z0 + .55, -.75, E.z0 + .55, 3.4); fence(E.x0 + .75, E.z0 + .55, E.x0 + .75, -1.2, 3.4);

  /* net posts */
  for (const x of [C.x0 - .55, C.x1 + .55]) { K.tube([x, 0, C.net], [x, 2.62, C.net], .05, M.zinc, 12); K.box(.5, .1, .7, M.dark, x, .05, C.net); K.tube([x, 1.5, C.net], [x + Math.sign(x - C.x0) * 0 + (x < -6 ? -.42 : .42), .08, C.net], .012, M.steel, 5); }

  /* what lives up here */
  const plant = (x, z, s, n, tall) => { const y = s * .5; for (let i = 0; i < n; i++) { const a = r() * 6.28, l = tall * (.55 + r() * .6), g = new THREE.PlaneGeometry(.09 * s + .03, l, 1, 3), p = g.attributes.position; g.translate(0, l / 2, 0); for (let j = 0; j < p.count; j++) { const k = p.getY(j) / l; p.setZ(j, k * k * l * (.35 + .3 * (i % 3) / 3)); p.setX(j, p.getX(j) * (1 - k * .75)); } g.computeVertexNormals(); K.put(g, M.leaf, x + Math.cos(a) * s * .16, y, z + Math.sin(a) * s * .16, 0, a, 0); } };
  const potted = (x, z, s, n = 16, tall = .7) => { K.put(new THREE.CylinderGeometry(s * .32, s * .24, s * .5, 18), M.pot, x, s * .25, z); plant(x, z, s, n, tall); };
  potted(-1.62, -.62, .6, 16, .55); potted(1.35, -.6, .62, 16, .55); potted(9.75, -15.9, 1.1, 30, 1.3); potted(8.9, -16.3, .7, 18, .7); potted(9.95, -8.6, .8, 18, .9); potted(9.6, -9.5, .55, 14, .5);
  for (let i = 0; i < 4; i++) { const x = 9.75, z = -10.7 - i * 1.02; K.box(.56, .3, .84, M.foam, x, .15, z); K.box(.48, .02, .76, M.dark, x, .29, z); for (let j = 0; j < 6; j++) plant(x - .12 + .24 * (j % 2), z - .25 + .25 * Math.floor(j / 2), .5, 5, .28 + r() * .16); } // vegetables in polystyrene boxes
  // the water tanks, the aerials and a dish on top of the machine room
  K.put(new THREE.CylinderGeometry(.72, .72, 1.35, 28), M.tank, 7.1, WALL.h + .95, 1.5); K.put(new THREE.SphereGeometry(.72, 24, 8, 0, 6.29, 0, 1.2).scale(1, .32, 1), M.tank, 7.1, WALL.h + 1.62, 1.5); for (const a of [0, 1.57, 3.14, 4.71]) K.box(.07, .3, .07, M.dark, 7.1 + Math.cos(a) * .6, WALL.h + .3, 1.5 + Math.sin(a) * .6); K.tube([6.4, WALL.h + .4, 1.5], [5.6, WALL.h + .4, 1.5], .03, M.steel); K.tube([5.6, WALL.h + .4, 1.5], [5.6, WALL.h + .1, .1], .03, M.steel);
  const aerial = (x, z, y0, h, n, a) => { K.tube([x, y0, z], [x, y0 + h, z], .02, M.steel, 6); const cx = Math.cos(a), sx = Math.sin(a), y = y0 + h - .05; K.tube([x - cx * .55, y, z - sx * .55], [x + cx * .65, y, z + sx * .65], .011, M.steel, 5); for (let i = 0; i < n; i++) { const k = -.5 + i * 1.1 / (n - 1), l = .42 - i * .022; K.tube([x + cx * k - sx * l, y, z + sx * k + cx * l], [x + cx * k + sx * l, y, z + sx * k - cx * l], .007, M.steel, 4); } };
  aerial(3.1, .5, WALL.h + .1, 1.75, 9, .5); aerial(-1.1, .8, up + .1, 1.5, 7, -.5); aerial(4.3, 1.7, WALL.h + .1, 2.4, 11, 1.1);
  { const g = new THREE.SphereGeometry(.62, 28, 12, 0, 6.29, 0, .85); g.scale(1, -.75, 1); K.put(g, M.white, 5.1, WALL.h + .8, .35, -1.05, .3, 0); K.tube([5.1, WALL.h + .1, .6], [5.1, WALL.h + .7, .5], .04, M.steel); }
  // air conditioning: three boxes on brackets at the side of the machine room, one on the floor
  for (const [x, y, z] of [[9.1, .42, .55], [9.1, 1.25, .55], [9.1, .42, 1.6]]) { K.box(.8, .62, .34, M.ac, x, y, z, 0, 1.57, 0); K.put(new THREE.CylinderGeometry(.24, .24, .01, 28), M.dark, x + .175, y, z + .12, 0, 0, 1.57); }
  for (const x of [8.32, 8.2]) K.tube([x, 0, F - .05], [x, WALL.h, F - .05], .035, M.steel); K.tube([-1.72, 0, F - .05], [-1.72, up, F - .05], .04, M.red); // pipes: the red one is for the fire brigade
  // three red stools, a table and a flask, for whoever listens
  const stool = (x, z, a) => { K.put(new THREE.CylinderGeometry(.15, .17, .03, 20), M.red, x, .445, z); for (let i = 0; i < 4; i++) { const b = a + i * 1.571 + .78; K.tube([x + Math.cos(b) * .12, .44, z + Math.sin(b) * .12], [x + Math.cos(b) * .185, 0, z + Math.sin(b) * .185], .017, M.red, 6); } K.put(new THREE.TorusGeometry(.155, .009, 5, 20).rotateX(1.571), M.red, x, .2, z); };
  stool(7.7, -8.2, .2); stool(8.25, -7.2, .7); stool(7.35, -9.5, 1.2); K.put(new THREE.CylinderGeometry(.34, .34, .025, 28), M.steel, 8.4, .58, -8.35); K.tube([8.4, 0, -8.35], [8.4, .58, -8.35], .03, M.steel); K.put(new THREE.CylinderGeometry(.22, .22, .02, 24), M.steel, 8.4, .01, -8.35); K.put(new THREE.CylinderGeometry(.045, .05, .24, 16), M.red, 8.32, .715, -8.42); K.put(new THREE.CylinderGeometry(.034, .034, .06, 14), M.white, 8.32, .865, -8.42); for (const [x, z] of [[8.5, -8.24], [8.56, -8.42]]) K.put(new THREE.CylinderGeometry(.034, .026, .07, 14, 1, true), M.white, x, .63, z);
  // the washing: bamboo poles on brackets over the back wall, as everybody dries it here
  for (const [z, n] of [[2.1, 0], [3, 3]]) { K.tube([-10.9, 1.95, z], [-4.6, 2, z], .022, M.zinc, 7); for (const x of [-10.6, -4.9]) K.tube([x, 0, z], [x, 2.05, z], .03, M.steel); for (let i = 0; i < 6; i++) { const w = .5 + r() * .3, h = .6 + r() * .4, g = new THREE.PlaneGeometry(w, h, 6, 4), p = g.attributes.position; for (let j = 0; j < p.count; j++) p.setZ(j, Math.sin(p.getX(j) * 9 + i) * .03 * (.5 - p.getY(j) / h)); g.computeVertexNormals(); K.put(g, [M.cloth, M.white, M.blue, M.cloth, M.zinc, M.white][(i + n) % 6], -10 + i * 1.02 + r() * .1, 1.96 - h / 2, z); } }
  // bench and a bag beside the court, the balls in a cart
  for (const o of [-.13, 0, .13]) K.box(.11, .035, 2.2, M.wood, -.95 + o, .45, -12.2); for (const z of [-13.05, -11.35]) { for (const o of [-.17, .17]) K.tube([-.95 + o, 0, z], [-.95 + o * .8, .43, z], .018, M.steel, 6); K.tube([-1.1, .42, z], [-.8, .42, z], .018, M.steel, 6); } K.put(new THREE.CapsuleGeometry(.17, .42, 6, 16), M.dark, -.95, .17, -10.6, 1.57, 0, .3); for (let i = 0; i < 3; i++) K.put(new THREE.CylinderGeometry(.033, .033, .2, 14), i === 1 ? M.red : M.blue, -.98, .565, -12.9 + i * .16);

  /* the lights: strings of bulbs over everything, one lamp over the door, one over each board */
  const bulbs = [], wire = []; const string = (a, b, sag, n) => { let q = null; for (let i = 0; i <= n * 3; i++) { const k = i / (n * 3), p = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - 4 * sag * k * (1 - k), a[2] + (b[2] - a[2]) * k]; if (q) wire.push(...q, ...p); q = p; if (i % 3 === 1) bulbs.push([p[0], p[1] - .09, p[2]]); } };
  const posts = [[-.55, 4.1, -15.6], [9.9, 4.1, -15.9], [9.9, 4.1, -6.4]]; for (const [x, y, z] of posts) { K.tube([x, 0, z], [x, y, z], .035, M.dark); K.box(.4, .08, .4, M.dark, x, .04, z); }
  string([-1.7, 3.95, -.35], posts[0], .85, 13); string([2.3, 4.15, -.35], posts[1], .95, 15); string([8.3, 4.1, -.35], posts[2], .35, 6); for (const [x, y] of [[-1.7, 3.95], [2.3, 4.15], [8.3, 4.1]]) K.tube([x, 3, -.35], [x, y, -.35], .022, M.dark); string(posts[2], posts[1], .5, 8); string(posts[0], posts[1], .55, 9); string([2.3, 4.15, -.35], posts[0], .95, 12);
  const wires = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(wire, 3)), new THREE.LineBasicMaterial({ color: 0x14141a })); G.add(wires);
  const bulbM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.12, .62), toneMapped: false }), bulb = new THREE.InstancedMesh(new THREE.SphereGeometry(.028, 10, 8), bulbM, bulbs.length); { const m = new THREE.Matrix4(); bulbs.forEach((p, i) => bulb.setMatrixAt(i, m.makeTranslation(...p))); } bulb.frustumCulled = false; G.add(bulb);
  const lampAt = [[0, 2.53, F - .5], [7.35, 2.62, F - .42], [5.1, 2.74, F - .42], [2.75, 2.4, F - .42]]; for (const [x, y, z] of lampAt.slice(1)) { K.tube([x, y + .1, F], [x, y + .16, z + .06], .014, M.dark, 6); K.put(new THREE.CylinderGeometry(.045, .15, .16, 20, 1, true), M.dark, x, y + .1, z, .25, 0, 0); }
  K.put(new THREE.SphereGeometry(.09, 16, 8, 0, 6.29, 0, 1.6), M.dark, 0, 2.52, F - .5);
  const glowT = picture(renderer, 64, 64, (g, w) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.18, 'rgba(255,240,214,.5)'); q.addColorStop(.5, 'rgba(255,220,170,.13)'); q.addColorStop(1, 'rgba(255,210,150,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); });
  const glows = [...bulbs, ...lampAt.map(([x, y, z]) => [x, y, z])], glow = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(glows.flat(), 3)), new THREE.PointsMaterial({ map: glowT, size: .62, color: 0xffb35a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .85, toneMapped: false })); glow.frustumCulled = false; glow.renderOrder = 5; G.add(glow);

  /* the houses next door: tall, close, and lit from inside */
  const house = seed => picture(renderer, 1024, 2048, (g, w, h) => { const q = seeded(seed), base = ['#4b4658', '#54474f', '#3f4557'][seed % 3]; g.fillStyle = base; g.fillRect(0, 0, w, h); const nx = 8, ny = 22, cw = w / nx, ch = h / ny; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = i * cw, y = j * ch, bay = i % 4 === 1 || i % 4 === 2; g.fillStyle = bay ? 'rgba(255,255,255,.045)' : 'rgba(0,0,0,.1)'; g.fillRect(x, y, cw, ch); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y + ch - 5, cw, 5); const lit = q() < .42, warm = q(); g.fillStyle = lit ? (warm < .62 ? `rgb(${236 + q() * 19 | 0},${170 + q() * 40 | 0},${96 + q() * 40 | 0})` : warm < .84 ? '#dfe9e2' : '#8fb4e8') : '#1d2130'; g.globalAlpha = lit ? .55 + q() * .4 : 1; g.fillRect(x + 22, y + 18, cw - 44, ch - 44); g.globalAlpha = 1; g.fillStyle = '#23222c'; for (const k of [.36, .66]) g.fillRect(x + 22 + (cw - 44) * k, y + 18, 5, ch - 44); g.fillRect(x + 22, y + 18 + (ch - 44) * .3, cw - 44, 4); if (lit && q() < .5) { g.fillStyle = 'rgba(40,24,20,.45)'; g.fillRect(x + 22, y + 18, (cw - 44) * (.15 + q() * .2), ch - 44); } if (q() < .55) { g.fillStyle = '#7d7a80'; g.fillRect(x + 30 + q() * 30, y + ch - 30, 44, 24); g.fillStyle = '#2b2a31'; g.beginPath(); g.arc(x + 62, y + ch - 18, 9, 0, 7); g.fill(); } if (q() < .16) for (let k = 0; k < 4; k++) { g.fillStyle = ['#b9b2a5', '#a34b41', '#4a6d92', '#c9a64e'][k]; g.fillRect(x + 26 + k * 22, y + ch - 34, 15, 26); } } const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, 'rgba(255,150,96,.13)'); s.addColorStop(.4, 'rgba(40,36,70,.12)'); s.addColorStop(1, 'rgba(10,12,30,.5)'); g.fillStyle = s; g.fillRect(0, 0, w, h); });
  const facade = (x, z, w, d, y0, y1, seed, dark) => { const H = y1 - y0, m = t => { const T = t.clone(); T.needsUpdate = true; T.wrapS = T.wrapT = THREE.RepeatWrapping; return T; }, base = house(seed); base.wrapS = base.wrapT = THREE.RepeatWrapping; const g = new THREE.BoxGeometry(w, H, d), uv = g.attributes.uv; for (let f = 0; f < 6; f++) { const u = (f < 2 ? d : w) / 22, v = H / 62; for (let i = 0; i < 4; i++) uv.setXY(f * 4 + i, uv.getX(f * 4 + i) * u + f * .25, uv.getY(f * 4 + i) * v); } const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: base, color: new THREE.Color(dark, dark, dark * 1.06) })); o.position.set(x, (y0 + y1) / 2, z); G.add(o); return o; };
  facade(-24, 3, 14, 25, -40, 24, 11, .62); facade(23, 6, 12, 20, -40, 31, 22, .55); facade(-4, 23, 24, 12, -40, 27, 33, .5); facade(17, 27, 13, 14, -40, 16, 44, .5);

  K.done(G); M.leaf.side = THREE.DoubleSide;
  return { doorOpen(v) { gap.value = v ? 1 : 0; capB.visible = !v; }, group: G, M, K, glow, bulbM, lampAt, posts, floor };
}
