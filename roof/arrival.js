/* Up from the corridor. The corridor hands over while its door is still shut: its last picture, with the spot it was taken from,
   is laid over a wall, a floor and a door that really stand here. So the first picture of this page is the last one of that page,
   and from then on everything is real: the door swings out, the evening comes in, and you walk through onto the terrace. */
import * as THREE from 'three';
import { picture } from '../js/picture.js';

const W = 3.2, H = 3, DW = 1, DH = 2.1, LEN = 3.4;
/** What the corridor left behind: the picture and the pose, or null. */
export function left(pic) {
  try { const src = pic || (document.prerendering ? sessionStorage.getItem('roof-snap') : null), at = JSON.parse(sessionStorage.getItem('roof-at')); return src && at ? { src, at } : null; } catch (e) { return null; }
}
export function makeArrival({ scene, renderer, pivot, bag }) {
  const { at } = bag, g = new THREE.Group(); scene.add(g); const E = new THREE.Vector3(...at.p), F = new THREE.Vector3(...at.d).normalize(), R = new THREE.Vector3().crossVectors(F, new THREE.Vector3(0, 1, 0)).normalize(), U = new THREE.Vector3().crossVectors(R, F), th = Math.tan(at.fov * Math.PI / 360);
  const blank = new THREE.DataTexture(new Uint8Array([8, 8, 12, 255]), 1, 1); blank.needsUpdate = true;
  const u = { map: { value: blank }, E: { value: E }, F: { value: F }, R: { value: R }, U: { value: U }, k: { value: new THREE.Vector2(th * at.aspect, th) }, open: { value: 0 } };
  const shut = pivot.matrixWorld.clone().compose(pivot.position, new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)); // the door's place while it is shut: what the picture shows
  const paint = (C, o = {}) => new THREE.ShaderMaterial({
    uniforms: { ...u, C: { value: C }, leaf: { value: o.leaf ? 1 : 0 }, a: o.a || { value: 1 } }, transparent: !!o.a, depthWrite: !o.a, toneMapped: false, side: o.side ?? THREE.FrontSide,
    vertexShader: 'uniform mat4 C; varying vec3 vP, vW; void main() { vP = (C * vec4(position, 1.)).xyz; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D map; uniform vec3 E, F, R, U; uniform vec2 k; uniform float open, leaf, a; varying vec3 vP, vW; void main() {
      vec3 p = vP; if (leaf > .5 && p.y > .93 && p.y < 1.11) p.y = 1.135; // (behind the push bar, which stands in front of the door: plain paint)
      vec3 d = p - E; vec2 q = vec2(dot(d, R), dot(d, U)) / (max(dot(d, F), .001) * k); vec3 c = texture2D(map, clamp(q * .5 + .5, .003, .997)).rgb * smoothstep(1.5, .98, max(abs(q.x), abs(q.y)));
      float z = max(0., vW.z), wide = .5 + z * .42, spill = exp(-z * .8) * smoothstep(wide + .3, wide - .25, abs(vW.x)) * smoothstep(.25, .0, vW.y) + .22 * exp(-z * 1.5) * smoothstep(1.6, 0., abs(abs(vW.x) - .5)); // the evening falls in through the gap
      c += open * (1. - leaf) * spill * vec3(.055, .036, .034); c *= 1. + leaf * open * 1.4; gl_FragColor = vec4(c, a);\n#include <colorspace_fragment>\n }` });
  const id = new THREE.Matrix4(), put = (geo, mat, to = g) => { const o = new THREE.Mesh(geo, mat); to.add(o); return o; }, bake = (geo, x, y, z) => geo.translate(x, y, z);
  // the end wall with its doorway, the frame, and the last metres of the corridor
  const wall = new THREE.Shape([[-W / 2, 0], [W / 2, 0], [W / 2, H], [-W / 2, H]].map(p => new THREE.Vector2(...p))); wall.holes.push(new THREE.Path([[-DW / 2, 0], [-DW / 2, DH], [DW / 2, DH], [DW / 2, 0]].map(p => new THREE.Vector2(...p))));
  const st = paint(id); put(bake(new THREE.ShapeGeometry(wall), 0, 0, .006), st); for (const s of [-1, 1]) put(bake(new THREE.BoxGeometry(.086, DH + .086, .06), s * (DW / 2 + .043), (DH + .086) / 2, .025), st); put(bake(new THREE.BoxGeometry(DW + .172, .086, .06), 0, DH + .043, .025), st);
  { const D = .137, z = .006 - D / 2 - .003; for (const s of [-1, 1]) put(new THREE.PlaneGeometry(D, DH).rotateY(-s * Math.PI / 2).translate(s * (DW / 2 - .003), DH / 2, z), st); put(new THREE.PlaneGeometry(DW, D).rotateX(Math.PI / 2).translate(0, DH - .003, z), st); put(new THREE.PlaneGeometry(DW, D + .1).rotateX(-Math.PI / 2).translate(0, .006, z), st); } // (and inside the frame, up to the door)
  put(new THREE.PlaneGeometry(W, LEN).rotateX(-Math.PI / 2).translate(0, 0, LEN / 2 + .006), st); put(new THREE.PlaneGeometry(W, LEN).rotateX(Math.PI / 2).translate(0, H, LEN / 2 + .006), st); for (const s of [-1, 1]) put(new THREE.PlaneGeometry(LEN, H).rotateY(-s * Math.PI / 2).translate(s * W / 2, H / 2, LEN / 2 + .006), st);
  // the corridor's side of the door: paint, push bar and closer, and two panes of wired glass
  const lw = DW - .008, lh = DH - .006, on = new THREE.Group(); pivot.add(on); const g0 = 1.2, g1 = 1.86, face = new THREE.Shape([[-lw, 0], [0, 0], [0, lh], [-lw, lh]].map(p => new THREE.Vector2(...p))), panes = [-.28, -(lw - .28)];
  for (const x of panes) face.holes.push(new THREE.Path([[x - .08, g0], [x - .08, g1], [x + .08, g1], [x + .08, g0]].map(p => new THREE.Vector2(...p))));
  put(bake(new THREE.ShapeGeometry(face), 0, 0, .0262), paint(shut, { leaf: true }), on); const m = paint(shut), bar = new THREE.Group(); on.add(bar); put(bake(new THREE.BoxGeometry(lw - .2, .05, .03), -lw / 2, 1.02, .075), m, bar); for (const x of [.11, lw - .11]) put(bake(new THREE.BoxGeometry(.05, .11, .05), -x, 1.02, .057), m, on); put(bake(new THREE.BoxGeometry(.3, .05, .05), -.2, lh - .06, .051), m, on);
  const fade = { value: 1 }, old = paint(shut, { a: fade }), c = document.createElement('canvas'); c.width = 128; c.height = 528; { const q = c.getContext('2d', { willReadFrequently: true }); q.fillStyle = 'rgba(255,214,170,.1)'; q.fillRect(0, 0, 128, 528); q.strokeStyle = 'rgba(38,26,24,.8)'; q.lineWidth = 2.5; q.beginPath(); for (let i = -528; i < 656; i += 37) { q.moveTo(i, 0); q.lineTo(i + 528, 528); q.moveTo(i, 0); q.lineTo(i - 528, 528); } q.stroke(); }
  const wire = new THREE.CanvasTexture(c), wm = new THREE.MeshBasicMaterial({ map: wire, transparent: true, depthWrite: false, toneMapped: false }); wire.colorSpace = THREE.SRGBColorSpace;
  for (const x of panes) { put(bake(new THREE.PlaneGeometry(.16, g1 - g0), x, (g0 + g1) / 2, .012), wm, on); const o = put(bake(new THREE.PlaneGeometry(.16, g1 - g0), x, (g0 + g1) / 2, .02), old, on); o.renderOrder = 2; o.userData.old = true; }
  const api = {
    at, ready: null, get shown() { return g.visible; },
    show(v) { g.visible = on.visible = v; },
    /** k: how far the door is open, b: how far the bar is pushed */ tick(k, b) { u.open.value = k; bar.position.z = -.022 * b; fade.value = Math.max(0, 1 - k * 6 - b * .4); on.children.forEach(o => { if (o.userData.old) o.visible = fade.value > 0; }); },
  };
  api.show(false);
  api.ready = (async () => { const t = await picture(bag.src); t.colorSpace = THREE.SRGBColorSpace; renderer.initTexture(t); u.map.value = t; return true; })().catch(() => false);
  return api;
}
