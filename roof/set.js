// The room at the top: a terrace under a concrete canopy, open to the harbour. You come up through the door in the back
// wall; the record hangs beside it, the volleyball corner is on the left, the games stand along the right wall, and
// the piano stands out in front, under the sky. Metres. The doorstep is the origin, the harbour is at -z.
// Everything that never moves is joined per material, so the whole set is a few dozen draw calls, and its shadow is worked
// out once.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pen } from '../js/next.js';

export const ROOM = { x0: -5.2, x1: 5.2, z0: -8.4, roof: -4.3, h: 2.95 }, FRONT = -0.2; // roof: how far the canopy reaches; FRONT: the face of the back wall
export const SEAT = [4.3, -7.2]; // a small table and two stools, out of the way under the canopy
export const MAT = { x0: -5.12, x1: -2.35, z0: -4.2, z1: -.38 }; // the piece of court

export const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(pen(c, true), w, h); return c; };
/** The largest size from px down at which s is no wider than max; g.font is left at it. font(px) writes the font. Every size not used before costs
    the browser a millisecond, so it starts from a good guess and does not try them all. */
export function fit(g, s, px, max, font) { const wide = k => { g.font = font(k); return g.measureText(s).width; }, w = wide(px); if (w <= max) return px; px = Math.min(px - 1, Math.ceil(px * max / w) + 1); while (wide(px) > max && px > 1) px--; return px; }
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
const NOISE = 'float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); } float fbm(vec2 p) { return vn(p) * .5 + vn(p * 2.1 + 3.7) * .27 + vn(p * 4.3 + 9.1) * .15 + vn(p * 9.1) * .08; } float line(float d, float w) { float a = fwidth(d) + 1e-5; return 1. - smoothstep(w - a, w + a, abs(d)); } float inside(float d) { float a = fwidth(d) + 1e-5; return smoothstep(-a, a, d); } float under(vec2 p, vec2 c, vec2 h, float r, float k) { vec2 q = max(abs(p - c) - h, 0.); return 1. - k * exp(-dot(q, q) / (r * r)); }';
export function drawn(mat, code, key, shine = 1, more = '') { // code sets: vec3 col, float rough, vec3 lite (light of its own), from vec3 wp (where in the room) and vec3 wn. shine: how much of a lamp shows as a glare on it; more: functions it needs
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(position, 1.)).xyz; vWn = mat3(modelMatrix) * normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;\n' + NOISE + more).replace('#include <color_fragment>', '#include <color_fragment>\nvec3 col = diffuseColor.rgb, lite = vec3(0.); float rough = roughness; { vec3 wp = vWp, wn = vWn;\n' + code + '\n} diffuseColor.rgb = col;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += lite;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= ' + shine.toFixed(2) + ';');
  }; mat.customProgramCacheKey = () => key; return mat;
}
export const srgb = h => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
const n2 = v => v.toFixed(3);

/** stands: [x, z, half width, half depth, reach, strength] of what stands on the floor, for the soft dark round its feet. */
export function buildSet({ renderer, scene, stands = [] }) {
  const G = new THREE.Group(), K = new Kit(), R = ROOM, F = FRONT; scene.add(G);
  const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .85, ...o });
  const M = {
    steel: std(0x8d949c, { roughness: .42, metalness: .75 }), dark: std(0x1f2226, { roughness: .55, metalness: .35 }), white: std(0xe9e6dd, { roughness: .7 }), green: std(0x35584b, { roughness: .5 }), red: std(0xa8322a, { roughness: .45 }), blue: std(0x2c5f95, { roughness: .5 }), wood: std(0x9a6d45, { roughness: .6 }), leaf: std(0x44683a, { roughness: .8, side: THREE.DoubleSide }), pot: std(0x4b4a48), zinc: std(0xe3b505, { roughness: .55 }), black: std(0x0c0d10, { roughness: .3 }), cloth: std(0xc9c0ae), rubber: std(0x17181a, { roughness: .9 }),
    glass: new THREE.MeshStandardMaterial({ color: 0xcfe0e4, roughness: .04, metalness: .1, transparent: true, opacity: .1, envMapIntensity: 1.6, depthWrite: false }), lit: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.08, .66), toneMapped: false }),
  };

  /* the floor: boards that run to the harbour, and the piece of court on the left */
  const feet = stands.map(([x, z, a, b, r, k]) => `col *= under(wp.xz, vec2(${n2(x)}, ${n2(z)}), vec2(${n2(a)}, ${n2(b)}), ${n2(r)}, ${n2(k)});`).join(' '), C = MAT;
  const floorM = drawn(std(0xffffff, { roughness: .6 }), `
    vec2 p = wp.xz, b = vec2(p.x / .145, p.y); float id = floor(b.x), sh = h21(vec2(id, 3.)) * 7., cut = floor((p.y + sh) / 2.4), far = clamp(length(fwidth(p)) * 26., 0., 1.); vec2 u = vec2(id, cut); float k = h21(u + 5.), gx = abs(fract(b.x) - .5) * .145, gy = abs(fract((p.y + sh) / 2.4) - .5) * 2.4;
    float grain = fbm(vec2(p.x * 46. + k * 90., p.y * 2.1 + k * 40.)), ring = vn(vec2(p.x * 17. + k * 60. + vn(p * vec2(4., .9) + k * 9.) * 2.4, p.y * .8 + k * 30.)); col = mix(${srgb(0x5b3b26)}, ${srgb(0x8f6644)}, clamp(k * .55 + grain * .42 + ring * .2 - .1, 0., 1.)); col *= .9 + .2 * grain; rough = .5 + .22 * grain;
    float groove = max(inside(gx - .0705), inside(gy - 1.1978)); col *= 1. - .8 * groove * (1. - far * .75); rough = mix(rough, .95, groove);
    vec4 m = vec4(p.x - ${n2(C.x0)}, ${n2(C.x1)} - p.x, p.y - ${n2(C.z0)}, ${n2(C.z1)} - p.y); float dM = min(min(m.x, m.y), min(m.z, m.w)), on = inside(dM); // the piece of court: its corner, the end line, the three metre line
    vec2 q = vec2(${n2(C.x1 - .55)} - p.x, ${n2(C.z1 - .5)} - p.y); float play = min(q.x, q.y); vec3 paint = mix(${srgb(0xc25a34)}, ${srgb(0x14716f)}, inside(play)); paint = mix(paint, vec3(.8, .79, .75), max(line(play - .025, .025), inside(play) * line(q.y - 2.4, .025))); paint *= .93 + .12 * fbm(p * 60.) - .08 * smoothstep(.55, .8, fbm(p * 1.7 + 4.)); col = mix(col, paint, on); rough = mix(rough, .56, on); col *= 1. - .5 * (1. - on) * exp(-pow(max(0., -dM) / .02, 2.));
    ${feet} col *= 1. - .55 * exp(-pow(max(0., ${n2(F)} - p.y) / .16, 2.)) * inside(abs(p.x) - .55);`, 'terrace-floor', .35);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(R.x1 - R.x0 + .1, F - R.z0 + .3).rotateX(-Math.PI / 2), floorM); floor.position.set((R.x0 + R.x1) / 2, 0, (R.z0 + F + .1) / 2); floor.receiveShadow = true; G.add(floor);

  /* concrete, cast in boards: panels with their tie holes, a little rain on it, and the light that washes down it */
  const H = R.h, concrete = drawn(std(0xffffff, { roughness: .78 }), `
    vec3 n = abs(wn); vec2 p = n.x > .5 ? wp.zy : n.y > .5 ? wp.xz : wp.xy; vec2 s = vec2(1.8, .98), c = p / s + vec2(.06, .02), id = floor(c), f = (fract(c) - .5) * s; float far = clamp(length(fwidth(p)) * 40., 0., 1.);
    float cloud = fbm(p * vec2(1.1, 1.7) + id * 3.1), fine = fbm(p * 24.), k = h21(id + 2.); col = mix(${srgb(0x7d7a75)}, ${srgb(0xa9a49b)}, clamp(cloud * .85 + k * .22 - .04, 0., 1.)) * (.92 + .14 * fine);
    vec2 e = s * .5 - abs(f); float joint = max(line(e.x, .0035), line(e.y, .0035)); col *= 1. - .55 * joint * (1. - far * .5); col *= 1. - .1 * exp(-min(e.x, e.y) * 40.);
    vec2 t = abs(f) - vec2(.5, .27); float d = length(t), hole = inside(.0135 - d); col *= 1. - .72 * hole; col *= 1. - .16 * exp(-pow(max(0., d - .0135) * 60., 2.)) * (1. - hole); float pit = smoothstep(.83, .9, vn(p * 70. + 7.)) * smoothstep(.45, .7, cloud); col *= 1. - .3 * pit * (1. - far);
    if (n.y < .5) { col *= 1. - .16 * smoothstep(.5, .85, vn(vec2(p.x * 5., p.y * .4))) * smoothstep(0., 2.4, wp.y); col *= (1. - .5 * exp(-wp.y * 9.)) * (.8 + 1.15 * exp(-(${n2(H)} - wp.y) * 1.5)); } rough = .74 + .2 * fine - .2 * joint;`, 'terrace-concrete', .3); M.concrete = concrete;
  const W = new Kit(), D = { w: 1, h: 2.1 }, X1 = R.x1 + .2;
  const wx = (a, b, y0, y1, z, t = .2) => W.box(b - a, y1 - y0, t, concrete, (a + b) / 2, (y0 + y1) / 2, z), wz = (a, b, y0, y1, x, t = .2) => W.box(t, y1 - y0, b - a, concrete, x, (y0 + y1) / 2, (a + b) / 2);
  wx(R.x0 - .2, -D.w / 2, 0, H, F + .1); wx(D.w / 2, X1, 0, H, F + .1); wx(-D.w / 2, D.w / 2, D.h, H, F + .1); // the back wall round the door
  wz(R.roof, F, 0, H, R.x0 - .1); // the left wall, as far as the canopy goes
  wz(R.z0, F, 0, H, R.x1 + .1); wx(R.x1, X1, 0, H, R.z0 + .1);
  W.done(G);

  /* the canopy: a thin slab, oak slats underneath, a line of light along the walls */
  const slab = (x0, x1, z0, z1) => K.box(x1 - x0, .2, z1 - z0, M.dark, (x0 + x1) / 2, H + .12, (z0 + z1) / 2); slab(R.x0 - .2, X1 + .1, R.roof, F + .2); slab(3.55, X1 + .1, R.z0, R.roof);
  const slats = drawn(std(0xffffff, { roughness: .7 }), `float s = wp.x / .11, i = floor(s), f = abs(fract(s) - .5) * .11; float g = fbm(vec2(wp.x * 60. + h21(vec2(i, 1.)) * 50., wp.z * 1.6 + i)); col = mix(${srgb(0x6b482c)}, ${srgb(0xa37850)}, clamp(g * .8 + h21(vec2(i, 9.)) * .35 - .1, 0., 1.)); float gap = inside(f - .044); col *= 1. - .93 * gap; col *= .62 + .7 * exp(-abs(wp.z - (${n2(F - .34)})) * 1.1) + .3 * exp(-abs(wp.x - 4.86) * 1.4); rough = .8;`, 'terrace-slats', .03);
  for (const [x0, x1, z0, z1] of [[R.x0, X1, R.roof, F], [3.55, X1, R.z0, R.roof]]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(Math.PI / 2), slats); o.position.set((x0 + x1) / 2, H, (z0 + z1) / 2); G.add(o); }
  K.box(R.x1 - R.x0 - .1, .012, .035, M.lit, 0, H - .004, F - .16); K.box(.035, .012, F - R.z0 - .5, M.lit, R.x1 - .16, H - .004, (F + R.z0) / 2); K.box(.035, .012, F - R.roof - .3, M.lit, R.x0 + .16, H - .004, (F + R.roof) / 2);
  for (const [x, z] of [[3.62, R.z0 + .12], [R.x0 - .06, R.roof + .07]]) K.box(.1, H, .1, M.dark, x, H / 2, z);

  /* the edge: glass, a rail to lean on, a strip of stone outside it */
  K.box(3.62 - R.x0 + .3, .16, .3, M.pot, (3.62 + R.x0) / 2, -.09, R.z0 - .13); K.box(.3, .16, R.roof - R.z0 + .3, M.pot, R.x0 - .13, -.09, (R.roof + R.z0) / 2);
  const pane = (w, x, z, ry) => { const g = new THREE.Mesh(new THREE.BoxGeometry(w - .02, 1, .016), M.glass); g.position.set(x, .54, z); g.rotation.y = ry; g.renderOrder = 3; G.add(g); }; const n = 5, wF = (3.57 - R.x0) / n, wL = (R.roof - R.z0) / 3;
  for (let i = 0; i < n; i++) pane(wF, R.x0 + (i + .5) * wF, R.z0 + .05, 0); for (let i = 0; i < 3; i++) pane(wL, R.x0 + .05, R.z0 + (i + .5) * wL, Math.PI / 2);
  K.box(3.57 - R.x0, .035, .06, M.steel, (3.57 + R.x0) / 2, 1.07, R.z0 + .05); K.box(.06, .035, R.roof - R.z0, M.steel, R.x0 + .05, 1.07, (R.roof + R.z0) / 2); for (let i = 0; i <= n; i++) K.box(.05, .1, .05, M.steel, R.x0 + i * wF, .05, R.z0 + .05); for (let i = 1; i < 4; i++) K.box(.05, .1, .05, M.steel, R.x0 + .05, .05, R.z0 + i * wL);

  /* the door's frame, and a low lamp beside it */
  for (const k of [-1, 1]) K.box(.086, D.h + .086, .3, M.dark, k * (D.w / 2 + .043), (D.h + .086) / 2, F + .1); K.box(D.w + .172, .086, .3, M.dark, 0, D.h + .043, F + .1); K.box(D.w, .03, .36, M.steel, 0, -.0125, F + .04);

  /* plants: tall grass in long troughs, where the terrace meets the view */
  let q = 77; const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
  const grass = (x0, x1, z, d, tall, many) => { K.box(x1 - x0, .42, d, M.pot, (x0 + x1) / 2, .21, z); K.box(x1 - x0 - .05, .02, d - .05, M.rubber, (x0 + x1) / 2, .415, z); for (let i = 0; i < many; i++) { const l = tall * (.5 + r() * .6), g = new THREE.PlaneGeometry(.014 + r() * .01, l, 1, 4), p = g.attributes.position, lean = .2 + r() * .5; g.translate(0, l / 2, 0); for (let j = 0; j < p.count; j++) { const k = p.getY(j) / l; p.setZ(j, k * k * l * lean); p.setY(j, p.getY(j) * (1 - .18 * k * lean)); p.setX(j, p.getX(j) * (1 - k * .9)); } g.computeVertexNormals(); K.put(g, M.leaf, x0 + .06 + r() * (x1 - x0 - .12), .42, z + (r() - .5) * (d - .12), 0, r() * 6.28, 0); } };
  grass(-4.95, -3.35, R.z0 + .5, .36, .85, 190); grass(2.2, 3.4, R.z0 + .5, .36, .75, 150);
  // two red stools and a small table with a flask, for whoever listens
  const stool = (x, z, a) => { K.put(new THREE.CylinderGeometry(.15, .17, .03, 20), M.red, x, .445, z); for (let i = 0; i < 4; i++) { const b = a + i * 1.571 + .78; K.tube([x + Math.cos(b) * .12, .44, z + Math.sin(b) * .12], [x + Math.cos(b) * .185, 0, z + Math.sin(b) * .185], .017, M.red, 6); } K.put(new THREE.TorusGeometry(.155, .009, 5, 20).rotateX(1.571), M.red, x, .2, z); };
  const [sx, sz] = SEAT; stool(sx + .5, sz - .55, .2); stool(sx - .62, sz + .28, .7); K.put(new THREE.CylinderGeometry(.3, .3, .025, 28), M.dark, sx, .5, sz); K.tube([sx, 0, sz], [sx, .5, sz], .025, M.dark); K.put(new THREE.CylinderGeometry(.2, .2, .02, 24), M.dark, sx, .01, sz); K.put(new THREE.CylinderGeometry(.045, .05, .24, 16), M.red, sx - .1, .632, sz - .05); K.put(new THREE.CylinderGeometry(.034, .034, .06, 14), M.white, sx - .1, .782, sz - .05); for (const [x, z] of [[sx + .1, sz + .11], [sx + .15, sz - .09]]) K.put(new THREE.CylinderGeometry(.034, .026, .07, 14, 1, true), M.white, x, .548, z);

  /* the lamps over the boards */
  const lampAt = [[0, 2.5, F - .4], [2.75, 2.72, F - .42], [-1.78, 2.5, F - .42], [-3.0, 2.5, F - .42]];
  K.done(G);
  return { group: G, M, K, lampAt, floor };
}
