// How the figures of the games carry themselves. Legs run and walk on the measured joint angles of the volleyball players
// (players.js); what the arms and the trunk do comes in key poses, one blended into the next; tails, feathers and long hair
// trail behind on their own.
import * as THREE from 'three';
import { RUN, WALK } from './players.js';

const V3 = THREE.Vector3, RAD = Math.PI / 180;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, soft = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, turn = (a, b) => { let d = (a - b) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; }, near = (k, dt) => 1 - Math.exp(-k * dt);

/** Legs that carry the body where it goes: forwards, sideways or back. Speeds in the figure's own frame, metres a second. */
export class Stride {
  constructor(rig, o = {}) { const I = rig.i, r = rig.rest; this.r = rig; this.T = rig.len[I.legL]; this.S = rig.len[I.shinL]; this.H = r[I.legL][0].y; this.A = r[I.footL][0].y; this.side = r[I.legL][0].x; this.big = (this.T + this.S) / .99; this.stance = o.stance || [.14, .1]; this.u = 0; this.sp = 0; this.dir = 0; this.back = 1; this.on = 0; this.out = { L: new V3(), R: new V3(), pL: 0, pR: 0, yL: 0, yR: 0, y: 0, pel: 0, lean: 0, roll: 0, swing: 0, r: 0, on: 0, hit: 0 }; this.a = new V3(); }
  tick(dt, vx, vz, crouch = 0) {
    const o = this.out, b = this.big, sp = Math.hypot(vx, vz); this.sp += (sp - this.sp) * near(14, dt); const v = this.sp / b, r = soft(1.5, 3.6, v), on = soft(.12, .7, v), amp = clamp(.45 + v / 2.9, .5, 1); if (sp > .15) { let a = Math.atan2(vx, vz), back = Math.abs(a) > 1.95; if (back) a = a > 0 ? a - Math.PI : a + Math.PI; this.back += ((back ? -1 : 1) - this.back) * near(12, dt); this.dir += turn(a, this.dir) * near(12, dt); }
    const len = mix(WALK.len, RUN.len, r) * amp / 81 * .99 * b, was = this.u; this.u = (this.u + this.back * this.sp * dt / Math.max(.3, len) + 1) % 1; o.hit = on > .5 && Math.floor(was * 2) !== Math.floor(this.u * 2) ? 1 : 0; const low = 6 + crouch * 30, T = this.T, S = this.S;
    const leg = u => { const th = (mix(WALK.th(u), RUN.th(u), r) * amp + low * .9) * RAD, kn = (mix(WALK.kn(u), RUN.kn(u), r) * mix(.55, 1, amp) + low * 1.9) * RAD; return [T * Math.sin(th) + S * Math.sin(th - kn), -T * Math.cos(th) - S * Math.cos(th - kn), mix(WALK.ft(u), RUN.ft(u), r) * amp]; };
    const l = leg(this.u), q = leg((this.u + .5) % 1), duty = mix(WALK.duty, RUN.duty, r), uu = this.u % .5, air = r > 0 && uu > duty && duty < .5 ? Math.sin((uu - duty) / (.5 - duty) * Math.PI) * .05 * r * b : 0, still = Math.sqrt(Math.max(.01, (T + S) ** 2 * .992 - this.stance[1] ** 2)) - crouch * .24 * b, hy = mix(still, -Math.min(l[1] + Math.min(0, Math.sin(l[2] * RAD)) * .16, q[1] + Math.min(0, Math.sin(q[2] * RAD)) * .16) + air, on), sx = Math.sin(this.dir), cx = Math.cos(this.dir), wide = Math.abs(sx);
    for (const [s, k, g, f] of [['L', 1, l, 1], ['R', -1, q, -1]]) { const d = g[0] * (1 - .3 * wide), rest = this.stance; o[s].set(mix(k * rest[0] * b, k * this.side * (1 + .5 * wide) + sx * d, on), this.A + Math.max(0, (hy + g[1]) * on), mix(f * rest[1] * b, cx * d, on)); o['p' + s] = g[2] * RAD * on * (this.back < 0 ? .3 : 1) * (1 - wide * .6); o['y' + s] = mix(k * .22, this.dir * .75 + k * .06, on); }
    o.y = hy + this.A - this.H; o.on = on; o.r = r; o.pel = this.dir * .55 * on; o.lean = (r * .16 + on * .03) * this.back * cx; o.roll = -(r * .12) * sx * this.back; o.swing = Math.cos(this.u * 2 * Math.PI) * on * mix(.12, .3, r); return o;
  }
}

/** Two sets of numbers mixed: poses are plain lists by name. */
export const blendPose = (o, a, b, k) => { for (const key in o) for (let i = 0; i < o[key].length; i++) o[key][i] = mix(a[key][i], b[key][i], k); return o; };
const EASE = { 1: k => k * k * (3 - 2 * k), 2: k => k * k * k, 3: k => 1 - (1 - k) ** 3, 4: k => k };
/**
 * Someone who fights with a long thing in both hands. A pose: hip [height, forward], b [nod, turn, tilt], look [nod, turn], c the middle of the grip and
 * d where its far end points (before the turn of the body is added), l, r: the feet [x, z, lifted], w [how much the legs do as the pose says, turn of the whole body].
 */
export class Fighter {
  constructor(rig, o) { this.r = rig; this.P = o.poses; this.o = o; this.legs = new Stride(rig, o); this.now = structuredClone(o.poses.idle); this.from = structuredClone(this.now); this.keys = null; this.t = 0; this.i = 0; this.flinch = 0; this.breath = Math.random() * 6; this.d = new V3(...this.now.d).normalize(); this.d0 = this.d.clone(); this.c = new V3(); this.g = new V3(); this.f = new V3(); this.p = new V3(); this.eul = new THREE.Euler(); this.q = new THREE.Quaternion(); this.root = 0; this.lift = 0; this.spin = 0; this.rate = 1; }
  /** keys: [[seconds from the start, name of a pose, ease]…]. ease 1 soft, 2 thrown, 3 arriving, 4 even */
  play(keys, rate = 1) { blendPose(this.from, this.now, this.now, 0); this.d0.copy(this.d); this.keys = keys; this.t = 0; this.i = 0; this.rate = rate; return this; }
  get busy() { return !!this.keys; }
  tick(dt, vx = 0, vz = 0) {
    const P = this.P, n = this.now; if (!this.keys && P.run) { const to = clamp(Math.hypot(vx, vz) / (this.o.size || 1) / 2.4, 0, 1), k = near(9, dt); for (const key in n) for (let i = 0; i < n[key].length; i++) n[key][i] += (mix(P.idle[key][i], P.run[key][i], to) - n[key][i]) * k; this.d.set(...n.d).normalize(); } if (this.keys) { this.t += dt * this.rate; while (this.i < this.keys.length && this.t >= this.keys[this.i][0]) { const p = P[this.keys[this.i][1]]; blendPose(this.from, p, p, 0); this.d0.set(...p.d).normalize(); this.i++; } if (this.i >= this.keys.length) { blendPose(n, this.from, this.from, 0); this.d.copy(this.d0); this.keys = null; } else { const [t1, to, e = 1] = this.keys[this.i], t0 = this.i ? this.keys[this.i - 1][0] : 0, k = EASE[e](clamp((this.t - t0) / Math.max(.001, t1 - t0), 0, 1)); blendPose(n, this.from, P[to], k); this.f.set(...P[to].d).normalize(); const w = clamp(this.d0.dot(this.f), -1, 1), a = Math.acos(w); if (a > 3.05) { this.f.x += .12; this.f.normalize(); } const A = Math.acos(clamp(this.d0.dot(this.f), -1, 1)), s = Math.sin(A); if (s < .01) this.d.copy(this.f); else this.d.copy(this.d0).multiplyScalar(Math.sin((1 - k) * A) / s).addScaledVector(this.f, Math.sin(k * A) / s); } }
    this.breath += dt; this.flinch *= Math.exp(-dt * 10); const r = this.r, g = this.legs.tick(dt, vx, vz, n.w[2] || 0), w = n.w[0], m = 1 - w, br = Math.sin(this.breath * 1.7) * .012 * (1 - g.r), H = this.legs.H, s = this.o.size || 1; // (w: the pose has the legs; otherwise they run)
    const y = mix(g.y, n.hip[0] - H, w), z = n.hip[1] * mix(.4, 1, w), pel = mix(g.pel, n.b[1] * .3, w), tw = n.b[1] - pel - g.swing * m * .5; r.trunk([0, y + this.lift, z], [n.b[0] * .3 + g.lean * m * .5, pel, n.b[2] * .4 + g.roll * m], [n.b[0] * .3 + g.lean * m * .5 + br - this.flinch * .1, tw * .45, n.b[2] * .3], [n.b[0] * .4 + br - this.flinch * .16, tw * .55, n.b[2] * .3], [n.look[0] - n.b[0] * .55 - g.lean * m, n.look[1] - n.b[1] + this.flinch * .2, 0]);
    for (const [k, S] of [['l', 'L'], ['r', 'R']]) { const f = n[k], sd = S === 'L' ? 1 : -1; this.f.copy(g[S]).multiplyScalar(m); this.f.x += f[0] * w; this.f.y += (this.legs.A + (f[2] || 0)) * w + this.lift * (.75 + .25 * m); this.f.z += f[1] * w; r.leg(S, this.f, g['p' + S] * m - (f[2] || 0) * 1.2 * w - this.lift * .5, mix(g['y' + S], sd * .24, w)); }
    // the pole: held in the frame of the trunk, so it goes with a dip or a run
    this.c.set(...n.c); this.c.y += (y + H - P.idle.hip[0]) * (1 - w * .0) - (n.hip[0] - P.idle.hip[0]) * w + this.lift; this.c.z += g.lean * m * .5 * s; const lead = this.o.lead ?? (n.c[0] <= 0 ? 1 : -1), G = this.o.grip || .22, X = this.d; this.lead = mix(this.lead ?? lead, lead, near(16, dt)); const L = Math.abs(this.lead) < .35 ? .35 * Math.sign(this.lead || 1) : this.lead;
    for (const [S, k] of [['L', 1], ['R', -1]]) { if (this.o.one && k > 0) { const f = n.f || [.42, 1.0, .22]; this.g.set(...f); this.g.y += (y + H - P.idle.hip[0]) + this.lift; r.arm('L', this.g, this.f.set(...(n.fa || [0, .3, 1])), this.p.set(.6, -.5, -.6)); continue; } this.g.copy(this.c).addScaledVector(X, this.o.one ? 0 : k * L * -G); this.p.set(k * .7, -.55, -.35); r.arm(S, this.g, this.f.copy(X).multiplyScalar(k * L < 0 ? 1 : 1), this.p); }
    if (this.pole) { this.pole.position.copy(this.c); this.pole.quaternion.setFromUnitVectors(XA, X); if (this.spin) this.pole.rotateX(this.spin); } return g;
  }
}
const XA = new V3(1, 0, 0);

const cD = new V3(), cU = new V3(), cZ = new V3(), cP = new V3(), cQ = new V3(), cE = new V3(), cM = new THREE.Matrix4(), cF = new V3();
/** Someone with a rifle, legs as g (Stride.out) says. o: ready (1 at the shoulder, 0 low across the body), pitch and yaw of the aim, kick, hurt, lift, load (0..1: the left hand is at the magazine) */
export function carry(r, g, rifle, o = {}) {
  const A = o.ready ?? 1, pitch = o.pitch || 0, yaw = o.yaw || 0, kick = o.kick || 0, hurt = o.hurt || 0, lift = o.lift || 0, open = mix(-.2, -.5, A), tw = open - g.pel - g.swing * .5 * (1 - A), lean = g.lean + .07 * A;
  r.trunk([0, g.y + lift, 0], [lean * .4, g.pel, g.roll], [lean * .35 - pitch * .2, tw * .4 + yaw * .3, 0], [lean * .35 - pitch * .3 - kick * .06 + hurt * .12, tw * .6 + yaw * .7, .05 * A], [-lean + .1 * A - pitch * .45, -open, -.12 * A]);
  const aim = cD.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)); if (A < 1) aim.lerp(cF.set(.74, -.5, .5), 1 - A).normalize(); cU.set(0, 1, 0).addScaledVector(aim, -aim.y).normalize(); cZ.crossVectors(aim, cU);
  r.on('chest', cE.set(mix(-.16, -.2, A), mix(1.33, 1.455, A), mix(.12, .085, A)), cP); const at = cP.addScaledVector(aim, mix(.12, .315, A) - kick * .035); if (rifle) { rifle.position.copy(at); rifle.quaternion.setFromRotationMatrix(cM.makeBasis(aim, cU, cZ)); }
  const grip = cQ.copy(at).addScaledVector(aim, -.018).addScaledVector(cU, -.055); r.arm('R', grip, cF.copy(cU).multiplyScalar(.95).addScaledVector(aim, .28), cE.set(-.75, -.75, -.25)); const m = o.load || 0; cQ.copy(at).addScaledVector(aim, mix(.27, .09, m)).addScaledVector(cU, mix(-.012, -.13, m)); r.arm('L', cQ, cF.copy(aim), cE.set(.35, -1, -.1), 0);
  for (const s of ['L', 'R']) { cF.copy(g[s]); cF.y += lift; r.leg(s, cF, g['p' + s] - lift * .5, g['y' + s]); } return at;
}

/** The streak a fast weapon leaves: a ribbon between two points of it, gone in a tenth of a second. */
export class Ribbon {
  constructor(parent, colour, n = 14) { const M = this.M = (n - 1) * 4 + 1; this.n = n; this.a = Array.from({ length: n }, () => [new V3(), new V3(), 0]); this.c = 0; const g = this.g = new THREE.BufferGeometry(), ix = []; this.p = new Float32Array(M * 6); this.k = new Float32Array(M * 4); for (let i = 0; i < M - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(this.k, 2)); g.setIndex(ix); this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(...colour) } }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform vec3 c; void main() { float a = u.x * u.x * smoothstep(0., .5, u.y) * (.35 + .65 * smoothstep(.75, 1., u.y)); gl_FragColor = vec4(c * a, 1.); }' })); this.m.frustumCulled = false; this.m.visible = false; parent.add(this.m); }
  /** inner and outer point now, or nothing: the ribbon runs out. Between two pictures the way is bent, not straight */
  tick(dt, a, b) {
    for (let i = 0; i < this.c; i++) this.a[i][2] -= dt * 8.5; while (this.c && this.a[this.c - 1][2] <= 0) this.c--; if (a) { const l = this.a.pop(); l[0].copy(a); l[1].copy(b); l[2] = 1; this.a.unshift(l); this.c = Math.min(this.n, this.c + 1); } const C = this.c, A = this.a; this.m.visible = C > 1; if (C < 2) return;
    for (let i = 0; i < this.M; i++) { const f = Math.min(i / 4, C - 1), q = Math.min(Math.floor(f), C - 2), u = f - q, p0 = A[Math.max(0, q - 1)], p1 = A[q], p2 = A[q + 1], p3 = A[Math.min(C - 1, q + 2)], u2 = u * u, u3 = u2 * u, w0 = (2 * u2 - u - u3) / 2, w1 = (3 * u3 - 5 * u2 + 2) / 2, w2 = (4 * u2 + u - 3 * u3) / 2, w3 = (u3 - u2) / 2, o = i * 6; for (let s = 0; s < 2; s++) { this.p[o + s * 3] = p0[s].x * w0 + p1[s].x * w1 + p2[s].x * w2 + p3[s].x * w3; this.p[o + s * 3 + 1] = p0[s].y * w0 + p1[s].y * w1 + p2[s].y * w2 + p3[s].y * w3; this.p[o + s * 3 + 2] = p0[s].z * w0 + p1[s].z * w1 + p2[s].z * w2 + p3[s].z * w3; } const k = Math.max(0, p1[2] + (p2[2] - p1[2]) * u); this.k[i * 4] = this.k[i * 4 + 2] = k; this.k[i * 4 + 1] = 0; this.k[i * 4 + 3] = 1; }
    this.g.attributes.position.needsUpdate = this.g.attributes.uv.needsUpdate = true;
  }
}

/** What trails behind: a chain of bones that hangs from another. o: { from: bone it grows out of, stiff, damp, fall } */
export class Trail {
  constructor(rig, names, o = {}) { this.r = rig; this.n = names; this.o = { stiff: 60, damp: 5, fall: 4, ...o }; const s = names.map(b => rig.rest[rig.i[b]]); this.rest = [s[0][0], ...s.map(q => q[1])]; this.len = s.map(q => q[0].distanceTo(q[1])); this.p = this.rest.map(v => v.clone()); this.v = this.rest.map(() => new V3()); this.on = false; this.a = new V3(); this.b = new V3(); this.m = new THREE.Matrix4(); this.w = new THREE.Matrix4(); this.hint = new V3(0, 0, 1); this.loc = this.rest.map(v => v.clone()); }
  tick(dt, t) {
    const { r, o, p, v } = this, M = r.b[r.i[o.from]].matrixWorld; r.g.updateMatrixWorld(); this.w.copy(r.g.matrixWorld); this.m.multiplyMatrices(this.w, M); const S = this.w.getMaxScaleOnAxis(); dt = Math.min(dt, .033);
    for (let i = 0; i < p.length; i++) { this.a.copy(this.rest[i]).applyMatrix4(this.m); if (!i || !this.on) { p[i].copy(this.a); v[i].set(0, 0, 0); continue; } const k = o.stiff / i; this.b.subVectors(this.a, p[i]).multiplyScalar(k * dt); v[i].add(this.b); v[i].y -= o.fall * dt; if (o.sway) { v[i].x += Math.sin(t * 1.9 + i) * o.sway * dt; v[i].z += Math.cos(t * 1.3 + i * 1.4) * o.sway * dt; } v[i].multiplyScalar(Math.exp(-o.damp * dt)); this.b.copy(p[i]); p[i].addScaledVector(v[i], dt); this.a.subVectors(p[i], p[i - 1]).setLength(this.len[i - 1] * S); this.a.add(p[i - 1]); if (o.floor !== undefined) this.a.y = Math.max(this.a.y, o.floor); p[i].copy(this.a); v[i].subVectors(p[i], this.b).divideScalar(dt || .016); }
    this.on = true; this.m.copy(this.w).invert(); p.forEach((q, i) => this.loc[i].copy(q).applyMatrix4(this.m)); this.n.forEach((b, i) => r.set(b, this.loc[i], this.loc[i + 1], this.hint));
  }
}
