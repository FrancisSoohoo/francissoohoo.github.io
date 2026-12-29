// The figures of the games: one file each (made by tools/forge), one skin that can be cloth, leather, fur, metal or light, and a
// skeleton you tell where the hips, the hands and the feet should be; knees and elbows find their own way.
import * as THREE from 'three';

const V3 = THREE.Vector3, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), cache = new Map();
/** Fetches a figure once. Resolves to { geometry, bones, seg }. */
export function figure(name) {
  if (!cache.has(name)) cache.set(name, fetch(new URL(`models/${name}.bin`, import.meta.url)).then(r => { if (!r.ok) throw new Error(name + ' ' + r.status); return r.arrayBuffer(); }).then(async b => (new Uint8Array(b, 0, 2).join() === '31,139' ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b)).then(open));
  return cache.get(name);
}
function open(b) {
  const B = new Uint8Array(b), hl = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(B.subarray(4, 4 + hl))), n = H.n, nt = H.t / 3, W = 25, S = 28, R = new Uint8Array(n * S), to = [0, 1, 2, 3, 4, 5, 8, 9, 10, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27]; let at = 4 + hl;
  for (let k = 0; k < W; k++) { let v = 0; for (let i = 0, o = to[k]; i < n; i++, o += S) R[o] = v = v + B[at++] & 255; } const ix = new Uint16Array(H.t), hi = at + H.t; let a = 0; for (let i = 0; i < nt; i++) { const g = k => B[at + nt * k + i] | B[hi + nt * k + i] << 8, z = g(2); a += g(0); const c = a + g(1); ix[i * 3] = a; ix[i * 3 + 1] = c; ix[i * 3 + 2] = c + (z >> 1 ^ -(z & 1)); }
  const P = new Int16Array(R.buffer), pos = new Float32Array(n * 3), k = H.size / 2 / 2047; for (let i = 0; i < n; i++) for (let q = 0; q < 3; q++) pos[i * 3 + q] = P[i * 14 + q] * k + H.mid[q];
  const g = new THREE.BufferGeometry(), U = new THREE.InterleavedBuffer(R, S), I = new THREE.InterleavedBuffer(new Int8Array(R.buffer), S), put = (buf, s, o, norm) => new THREE.InterleavedBufferAttribute(buf, s, o, norm); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', put(I, 3, 8, true)); g.setAttribute('color', put(U, 4, 12, true)); g.setAttribute('mt', put(U, 4, 16, true)); g.setAttribute('skinIndex', put(U, 4, 20)); g.setAttribute('skinWeight', put(U, 4, 24, true));
  g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.6; return { name: H.name, geometry: g, bones: H.bones, seg: H.seg };
}

/* ---------- the skin: colour, shade and matter come with every point; the fine relief is worked out from the place on the body ---------- */
const RELIEF = `
  float fh(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float fn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(fh(i), fh(i + vec3(1, 0, 0)), f.x), mix(fh(i + vec3(0, 1, 0)), fh(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(fh(i + vec3(0, 0, 1)), fh(i + vec3(1, 0, 1)), f.x), mix(fh(i + vec3(0, 1, 1)), fh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  // 1 woven cloth, 2 leather and heavy cloth, 3 hair and fur, 4 worn metal, 5 chased metal: scrolls, 6 small plates, 7 bark and stone
  float relief(vec3 p, float k) {
    if (k < .5) return 0.; if (k < 1.5) { vec3 q = p * 420.; return .22 * (sin(q.x + q.z) * sin(q.y)) + .5 * fn(p * 26.); } if (k < 2.5) return .8 * fn(p * 34.) + .3 * fn(p * 170.); if (k < 3.5) return 1.3 * fn(vec3(p.x * 150., p.y * 26., p.z * 150.)) + .7 * fn(vec3(p.x * 60., p.y * 14., p.z * 60.));
    if (k < 4.5) return .3 * fn(p * 60.) + .5 * smoothstep(.62, .7, fn(vec3(p.x * 20., p.y * 160., p.z * 20.))) * .25;
    if (k < 5.5) { vec3 q = p * 34.; q += .9 * vec3(sin(q.y * 1.3 + q.z), sin(q.z * 1.2 + q.x), sin(q.x * 1.4 + q.y)); float a = sin(q.x * 1.7) * sin(q.y * 1.7) + .6 * sin(q.z * 1.9 + q.y); return 1.7 * smoothstep(-.12, .22, abs(a) - .28) + .25 * fn(p * 90.); }
    if (k < 6.5) { vec2 q = vec2(atan(p.x, p.z) * 9., p.y * 46.); q.x += step(1., mod(q.y, 2.)) * .5; vec2 f = fract(q); return 1.5 * smoothstep(0., .16, f.x) * smoothstep(1., .84, f.x) * smoothstep(0., .3, f.y); }
    return 1.4 * fn(p * 18.) + .8 * fn(p * 55.); }`;
/** own: lights or colours for this one: { rim: colour of the edge light, glow: how strong lit parts are, tint } */
export function skin(own = {}) {
  const u = { rim: { value: new THREE.Color(...(own.rim || [.25, .32, .42])) }, glow: { value: own.glow ?? 1.5 }, hurt: { value: 0 }, fade: { value: 0 }, fine: { value: own.fine ?? 1 }, warm: { value: new THREE.Color(...(own.warm || [1, 1, 1])) } }, m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: own.env ?? 1 }); m.userData.u = u;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 mt; ${own.still ? 'attribute vec3 bind; ' : ''}varying vec4 vMt; varying vec3 vBind; varying float vAo;`).replace('#include <color_vertex>', `vColor = vec4(color.rgb, 1.); vAo = color.a; vMt = mt; vBind = ${own.still ? 'bind' : 'position'};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vMt; varying vec3 vBind; varying float vAo; uniform vec3 rim, warm; uniform float glow, hurt, fade, fine;${RELIEF}`)
      .replace('#include <color_fragment>', `float kind = floor(vMt.w * 16. + .5), far = length(fwidth(vBind)), hgt = relief(vBind, kind) * fine; diffuseColor.rgb = vColor.rgb * warm * mix(.5, 1., vAo); if (kind > 2.5 && kind < 3.5) diffuseColor.rgb *= .62 + .42 * hgt; if (kind > 4.5 && kind < 5.5) diffuseColor.rgb *= mix(.34, 1.1, smoothstep(.2, 1.5, hgt)); if (kind > 5.5 && kind < 6.5) diffuseColor.rgb *= mix(.4, 1.05, smoothstep(.1, 1.2, hgt)); if (fade > 0.) { if (fn(vBind * 26.) < fade) discard; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vMt.y + (kind > 4.5 && kind < 5.5 ? .22 * (1. - smoothstep(.3, 1.4, hgt)) : 0.), .06, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMt.x;')
      .replace('#include <normal_fragment_maps>', `{ float k = kind > 2.5 && kind < 3.5 ? .0016 : kind > 4.5 ? .0022 : .0008; k *= 1. / (1. + far * far * 90000.); vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1), hx = dFdx(hgt), hy = dFdy(hgt); vec3 g = sign(det) * (hx * r1 + hy * r2); normal = normalize(abs(det) * normal - k * g); }`)
      .replace('#include <emissivemap_fragment>', `{ float f = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.2); totalEmissiveRadiance += rim * f * (.35 + .65 * vAo) * (1. - vMt.z); totalEmissiveRadiance += vColor.rgb * vMt.z * glow; totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(1.6, .5, .25), hurt * (.25 + .75 * f)); }`)
      .replace('#include <aomap_fragment>', '{ float ao = vAo * vAo; reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao; reflectedLight.directSpecular *= smoothstep(.1, .6, vAo); }'); };
  m.customProgramCacheKey = () => 'figure' + (own.still ? 's' : ''); return m;
}

/* ---------- the skeleton ---------- */
const _x = new V3(), _y = new V3(), _z = new V3(), _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _d = new V3(), _h = new V3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const frame = (m, at, to, hint) => { _y.subVectors(to, at).normalize(); _z.copy(hint).addScaledVector(_y, -hint.dot(_y)); if (_z.lengthSq() < 1e-8) _z.set(0, 0, 1).addScaledVector(_y, -_y.z); _z.normalize(); _x.crossVectors(_y, _z); m.makeBasis(_x, _y, _z).setPosition(at); return m; };
/** A figure that can move. mat: its skin. Place it with rig.g; move it with the methods below, then rig.done(). All points are in its own space: y up, facing +z. */
export class Rig {
  constructor(F, mat) {
    this.F = F; this.g = new THREE.Group(); this.i = Object.fromEntries(F.bones.map((b, i) => [b, i])); const V = s => [new V3(s[0], s[1], s[2]), new V3(s[3], s[4], s[5])]; this.rest = F.seg.map(V); this.at = F.seg.map(V); this.hint0 = F.bones.map(b => (/^(foot)/.test(b) ? new V3(0, 1, 0) : new V3(0, 0, 1))); this.inv = this.rest.map(([a, b], i) => frame(new THREE.Matrix4(), a, b, this.hint0[i]).invert());
    this.b = F.bones.map(() => { const o = new THREE.Bone(); o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; return o; }); this.skeleton = new THREE.Skeleton(this.b, F.bones.map(() => new THREE.Matrix4())); this.mesh = new THREE.SkinnedMesh(F.geometry, mat); this.mesh.bindMode = 'detached'; this.mesh.bind(this.skeleton, new THREE.Matrix4()); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.g.add(this.mesh); this.mat = mat;
    this.len = F.seg.map(s => Math.hypot(s[3] - s[0], s[4] - s[1], s[5] - s[2])); if (/^bear/.test(F.name)) this.grip = [.17, .09]; this.body = {}; this.v = { S: { L: new V3(), R: new V3() }, H: { L: new V3(), R: new V3() } }; for (const k of ['hips', 'spine', 'chest', 'neck', 'head']) this.body[k] = new THREE.Matrix4();
  }
  set(name, a, b, hint) { const i = this.i[name]; if (i === undefined) return; frame(_m, a, b, hint); this.b[i].matrixWorld.multiplyMatrices(_m, this.inv[i]); }
  /** The trunk. hip [x, y, z]: moved from where it rests; pelvis, spine, chest, head: [nod, turn, tilt] each on top of the one before. */
  trunk(hip, pelvis, spine, chest, head) {
    const B = this.body, R = this.rest, I = this.i, step = (m, parent, pivot, r) => { _q.setFromEuler(_e.set(r[0], r[1], r[2], 'YXZ')); m.makeRotationFromQuaternion(_q); _n.makeTranslation(pivot.x, pivot.y, pivot.z); m.premultiply(_n); _n.makeTranslation(-pivot.x, -pivot.y, -pivot.z); m.multiply(_n); if (parent) m.premultiply(parent); return m; };
    step(B.hips, null, R[I.hips][0], pelvis); _n.makeTranslation(...hip); B.hips.premultiply(_n); step(B.spine, B.hips, R[I.spine][0], spine); step(B.chest, B.spine, R[I.chest][0], chest); step(B.neck, B.chest, R[I.neck][0], head.map(v => v * .4)); step(B.head, B.neck, R[I.head][0], head.map(v => v * .6)); for (const k in B) this.b[I[k]].matrixWorld.copy(B[k]);
    for (const s of ['L', 'R']) { this.v.S[s].copy(R[I['arm' + s]][0]).applyMatrix4(B.chest); this.v.H[s].copy(R[I['leg' + s]][0]).applyMatrix4(B.hips); } for (const k in this.extra || {}) this.b[I[k]].matrixWorld.copy(B[this.extra[k]] || this.b[I[this.extra[k]]].matrixWorld); return this;
  }
  bend(a, to, l1, l2, pole, mid, end) { _d.subVectors(to, a); let d = _d.length() || 1e-5; const D = clamp(d, Math.abs(l1 - l2) + .01, (l1 + l2) * .998); _d.divideScalar(d); d = D; const k = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - k * k)); _h.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize(); end.copy(a).addScaledVector(_d, d); mid.copy(a).addScaledVector(_d, k).addScaledVector(_h, h); }
  /** An arm: the hand's grip goes to `grip`; along: which way the thing in the fist points (thumb side), pole: where the elbow goes. palm: how the hand is turned round the thing, radians. */
  arm(s, grip, along, pole, palm = 0) {
    const I = this.i, l1 = this.len[I['arm' + s]], l2 = this.len[I['fore' + s]], S = this.v.S[s], W = Rig.W, E = Rig.E, dirY = Rig.Y, off = this.grip || [.078, .026], k = s === 'L' ? 1 : -1; dirY.subVectors(grip, S).normalize(); const X = Rig.X.copy(along).normalize(); // the hand lies across what it holds, as straight on from the arm as it can
    for (let n = 0; n < 3; n++) { dirY.addScaledVector(X, -dirY.dot(X)).normalize(); if (palm && !n) dirY.applyAxisAngle(X, palm); Rig.Z.crossVectors(X, dirY).multiplyScalar(-k); W.copy(grip).addScaledVector(dirY, -off[0]).addScaledVector(Rig.Z, -off[1]); this.bend(S, W, l1, l2, pole, E, W); if (n < 2) { dirY.copy(W).sub(E).normalize(); if (palm) { dirY.addScaledVector(X, -dirY.dot(X)).normalize().applyAxisAngle(X, palm); } } }
    this.set('arm' + s, S, E, Rig.P.copy(pole).multiplyScalar(-1)); this.set('fore' + s, E, W, X); this.set('hand' + s, W, Rig.T.copy(W).add(dirY), X); return this;
  }
  /** A front paw: the wrist goes from where the arm has put it towards `to`; pitch: how far the fingers point down; k: how much of that; pole: where the elbow was. On all fours the elbow is behind the line from shoulder to paw, wherever the paw is */
  reach(s, to, pitch, k, pole) {
    const I = this.i, S = this.v.S[s], W = Rig.W, E = Rig.E, q = s === 'L' ? 1 : -1, n = I['hand' + s], M = this.b[n].matrixWorld, r = this.rest[n], D = Rig.D.subVectors(r[1], r[0]).transformDirection(M), U = Rig.U.copy(this.hint0[n]).transformDirection(M); W.copy(r[0]).applyMatrix4(M).lerp(to, k); const p = Rig.P.set(q * .3, S.z - W.z, W.y - S.y).normalize().lerp(Rig.T.copy(pole).normalize(), 1 - k);
    this.bend(S, W, this.len[I['arm' + s]], this.len[I['fore' + s]], p, E, W); const h = Rig.X.copy(p).multiplyScalar(-1); this.set('arm' + s, S, E, h); this.set('fore' + s, E, W, U.lerp(h, k)); const c = Math.cos(pitch), z = Math.sin(pitch); this.set('hand' + s, W, D.lerp(Rig.T.set(q * .12, -z, c), k).add(W), U.lerp(Rig.Y.set(0, c, z), k)); }
  /** A leg: the ankle goes to `foot`; pitch, yaw of the foot; knee: where the knee points. */
  leg(s, foot, pitch = 0, yaw = 0, knee) { const I = this.i, l1 = this.len[I['leg' + s]], l2 = this.len[I['shin' + s]], H = this.v.H[s], K = Rig.E, A = Rig.W, p = knee || Rig.P.set(Math.sin(yaw) * .8, 0, Math.cos(yaw)); this.bend(H, foot, l1, l2, p, K, A); this.set('leg' + s, H, K, p); this.set('shin' + s, K, A, p); const r = this.rest[I['foot' + s]], q = Rig.T.subVectors(r[1], r[0]), lie = Math.atan2(q.y, Math.hypot(q.x, q.z)), a = lie - pitch, y = yaw + Math.atan2(q.x, q.z); Rig.Y.set(Math.sin(y) * Math.cos(a), Math.sin(a), Math.cos(y) * Math.cos(a)).add(A); this.set('foot' + s, A, Rig.Y, Rig.X.set(Math.sin(y) * -Math.sin(a), Math.cos(a), Math.cos(y) * -Math.sin(a))); return this; }
  /** where a point fixed to a bone is now */
  on(bone, p, out = new V3()) { return out.copy(p).applyMatrix4(this.b[this.i[bone]].matrixWorld); }
  /** hangs an object on a hand: its x axis along the grip */
  hold(o, bone) { o.matrixAutoUpdate = false; this.g.add(o); (this.held = this.held || []).push([o, bone]); return this; }
  done() { return this; }
}
for (const k of ['W', 'E', 'X', 'Y', 'Z', 'P', 'T', 'D', 'U']) Rig[k] = new V3();
/** the same thing standing still: its geometry in one pose, for the little stages (no bones left) */
const GET = ['getX', 'getY', 'getZ', 'getW'];
export function freeze(rig, scale = 1) { const g = rig.F.geometry, n = g.attributes.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), v = new V3(), w = new V3(), a = new V3(), m = rig.b.map(b => b.matrixWorld), si = g.attributes.skinIndex, sw = g.attributes.skinWeight; for (let i = 0; i < n; i++) { v.set(0, 0, 0); w.set(0, 0, 0); for (let k = 0; k < 4; k++) { const q = sw[GET[k]](i); if (!q) continue; const M = m[si[GET[k]](i)]; v.addScaledVector(a.fromBufferAttribute(g.attributes.position, i).applyMatrix4(M), q); w.addScaledVector(a.fromBufferAttribute(g.attributes.normal, i).transformDirection(M), q); } P.set([v.x * scale, v.y * scale, v.z * scale], i * 3); N.set([w.x, w.y, w.z], i * 3); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3)); o.setAttribute('color', g.attributes.color); o.setAttribute('mt', g.attributes.mt); o.setAttribute('bind', g.attributes.position); o.setIndex(g.index); return o; }
/** A thing that never moves: its points are put in place once and for all, and it keeps the place on its own body for the relief. */
export function still(geo, m) { const o = geo.clone(); o.setAttribute('bind', geo.attributes.position); o.setAttribute('position', geo.attributes.position.clone()); o.deleteAttribute('skinIndex'); o.deleteAttribute('skinWeight'); const n = new THREE.BufferAttribute(new Float32Array(geo.attributes.normal.count * 3), 3), v = new V3(); for (let i = 0; i < n.count; i++) { v.fromBufferAttribute(geo.attributes.normal, i); n.setXYZ(i, v.x, v.y, v.z); } o.setAttribute('normal', n); o.applyMatrix4(m); return o; }
