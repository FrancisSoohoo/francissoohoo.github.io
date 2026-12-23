// The players are artist's mannequins: turned wooden limbs on ball joints. Two draw calls for all of them. Hands and feet
// go to a point and the elbow or knee follows; every pose is only a set of such points.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), LIMBS = 11, BALLS = 16;
const WOOD = new THREE.Color(0xc99462), JOINT = new THREE.Color(0x8a5f38), SHORTS = new THREE.Color(0x23283a), A = V(), B = V(), D = V(), Q = new THREE.Quaternion(), S = V(), M = new THREE.Matrix4(), N = V(), K = V();

export function makeFigures(n, colours, material) {
  // a limb is thick near its start and runs out to the next joint, like the ones in every art room
  const prof = [[0, 0], [.55, .02], [.86, .1], [1, .26], [.92, .5], [.74, .76], [.58, .92], [.34, 1], [0, 1]].map(([r, y]) => new THREE.Vector2(r, y)), limbG = new THREE.LatheGeometry(prof, 14), ballG = new THREE.SphereGeometry(1, 16, 12);
  const limb = new THREE.InstancedMesh(limbG, material, n * LIMBS), ball = new THREE.InstancedMesh(ballG, material, n * BALLS); for (const m of [limb, ball]) { m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false; }
  // the balls in order: chest, waist, head, hips; shoulder, elbow, hand, hip, knee on the left, then on the right; crown, shorts
  const tint = i => j => (j < 2 ? colours[i] : j === 3 || j === 15 ? SHORTS : [2, 6, 11, 14].includes(j) ? WOOD : JOINT);
  for (let i = 0; i < n; i++) { const c = tint(i); for (let j = 0; j < LIMBS; j++) limb.setColorAt(i * LIMBS + j, WOOD); for (let j = 0; j < BALLS; j++) ball.setColorAt(i * BALLS + j, c(j)); }
  let li = 0, bi = 0;
  const seg = (a, b, r) => { D.subVectors(b, a); const l = D.length() || 1e-4; Q.setFromUnitVectors(UP, D.divideScalar(l)); M.compose(a, Q, S.set(r, l, r)); limb.setMatrixAt(li++, M); };
  const ell = (p, x, y, z, q) => { M.compose(p, q || Q.identity(), S.set(x, y, z)); ball.setMatrixAt(bi++, M); };
  /** where the middle joint goes when a limb of lengths a and b reaches from s for t (t is pulled in if it is too far) */
  const bend = (s, t, a, b, way, out) => { D.subVectors(t, s); let l = D.length(); const far = (a + b) * .995; if (l > far) { t.copy(s).addScaledVector(D, far / l); D.subVectors(t, s); l = far; } l = Math.max(l, Math.abs(a - b) + .02); D.normalize(); const x = (a * a - b * b + l * l) / (2 * l), h = Math.sqrt(Math.max(0, a * a - x * x)); N.copy(way).addScaledVector(D, -way.dot(D)); if (N.lengthSq() < 1e-5) N.set(0, 0, 1); N.normalize(); return out.copy(s).addScaledVector(D, x).addScaledVector(N, h); };
  const yaw = new THREE.Quaternion(), tilt = new THREE.Quaternion(), hip = V(), chest = V(), neck = V(), headP = V(), sh = V(), el = V(), ha = V(), hp = V(), kn = V(), fo = V(), way = V(), X = V(), Z = V();
  return {
    limb, ball,
    /** p: { x, z, yaw (0 faces -z), lift, crouch 0..1, lean, hands: [l, r] and feet: [l, r] as points in the figure's own space, twist } */
    draw(i, p) {
      li = i * LIMBS; bi = i * BALLS; yaw.setFromAxisAngle(UP, -p.yaw); X.set(1, 0, 0).applyQuaternion(yaw); Z.set(0, 0, -1).applyQuaternion(yaw); // X: its right, Z: its front
      const own = (o, v) => o.set(p.x, p.lift, p.z).addScaledVector(X, v.x).addScaledVector(Z, v.z).addScaledVector(UP, v.y), low = .98 - .26 * p.crouch;
      hip.set(p.x, p.lift + low, p.z).addScaledVector(Z, -.1 * p.crouch); const f = p.lean + .42 * p.crouch; chest.copy(hip).addScaledVector(UP, .36 * Math.cos(f)).addScaledVector(Z, .36 * Math.sin(f)); neck.copy(hip).addScaledVector(UP, .55 * Math.cos(f)).addScaledVector(Z, .55 * Math.sin(f)); headP.copy(neck).addScaledVector(UP, .185).addScaledVector(Z, .035 + .05 * p.crouch - .06 * (p.up || 0));
      tilt.setFromAxisAngle(X, -f).multiply(yaw); ell(chest, .17, .215, .115, tilt); ell(A.lerpVectors(hip, chest, .42), .125, .13, .1, tilt); ell(headP, .088, .125, .104, tilt); ell(hip, .145, .1, .105, yaw);
      seg(neck, A.copy(headP).addScaledVector(UP, -.05), .042);
      const tw = p.twist || 0;
      for (const k of [0, 1]) {
        const o = k ? 1 : -1; sh.copy(neck).addScaledVector(X, o * .2 * Math.cos(tw)).addScaledVector(Z, -o * .2 * Math.sin(tw)).addScaledVector(UP, -.055 + (p.hands[k].y > 1.75 ? .05 : 0)); own(ha, p.hands[k]); way.copy(X).multiplyScalar(o * .75).addScaledVector(UP, p.hands[k].y > 1.5 ? .1 : -.8).addScaledVector(Z, p.hands[k].y > 1.5 ? .5 : -.35); bend(sh, ha, .3, .29, way, el);
        seg(sh, el, .046); seg(el, ha, .038); ell(sh, .056, .056, .056); ell(el, .04, .04, .04); ell(B.copy(ha).addScaledVector(K.subVectors(ha, el).normalize(), .055), .034, .034, .034);
        hp.copy(hip).addScaledVector(X, o * .095).addScaledVector(UP, -.04); own(fo, p.feet[k]); fo.y += .075; way.copy(Z).addScaledVector(X, o * .18); bend(hp, fo, .46, .45, way, kn); seg(hp, kn, .074); seg(kn, fo, .052); ell(hp, .076, .076, .076); ell(kn, .052, .052, .052);
        seg(A.copy(fo).addScaledVector(Z, -.07).addScaledVector(UP, -.035), B.copy(fo).addScaledVector(Z, .17).addScaledVector(UP, -.045), .042);
      }
      ell(A.copy(headP).addScaledVector(UP, .025).addScaledVector(Z, .045), .06, .085, .065, tilt); ell(A.copy(hip).addScaledVector(UP, -.05), .125, .085, .1, yaw);
    },
    done() { limb.instanceMatrix.needsUpdate = ball.instanceMatrix.needsUpdate = true; },
  };
}
