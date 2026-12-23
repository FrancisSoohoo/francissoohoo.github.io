// The volleyball players of the match on the laptop, drawn in 2D from the side. Each is a skeleton: hips, spine, two arms and
// two legs with elbows and knees. A pose says where hands and feet want to be; the joints follow on springs, so one movement
// runs into the next, and the feet stand still on the ground while the body travels over them.
const TAU = Math.PI * 2, mix = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), soft = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
export const BODY = { thigh: 40, shin: 41, spine: 47, neck: 9, arm: 27, fore: 27, head: 12.6, hip: 81 }; // lengths; 82 of these are a metre
export const KITS = {
  gold: { shirt: '#e9a51f', shade: '#b87708', trim: '#1d2340', shorts: '#1d2340', shorts2: '#12162b' }, blue: { shirt: '#2f6fc4', shade: '#1d4a8c', trim: '#ffffff', shorts: '#f1f1ee', shorts2: '#c3c6cb' },
};
export const LOOKS = [{ skin: '#e0a57c', skin2: '#b87a55', hair: '#17120f', cut: 0 }, { skin: '#8a5a3c', skin2: '#67402a', hair: '#0f0c0b', cut: 1 }, { skin: '#edbd98', skin2: '#c68e69', hair: '#5a3820', cut: 2 }, { skin: '#c98e66', skin2: '#9c6846', hair: '#1c1512', cut: 0 }];

// two bones from a to b; bend: which side the joint goes to. Returns the joint; b is pulled in if it is out of reach.
function joint(ax, ay, bx, by, l1, l2, bend) { let dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1e-4; const most = (l1 + l2) * .998, least = Math.abs(l1 - l2) + 6; if (d > most || d < least) { const q = clamp(d, least, most) / d; dx *= q; dy *= q; d = Math.hypot(dx, dy); } const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)); return { jx: ax + dx / d * a - dy / d * h * bend, jy: ay + dy / d * a + dx / d * h * bend, bx: ax + dx, by: ay + dy }; }

/** A pose, in the player's own frame: x forward, y up from the ground. hip [x, y], lean of the spine (forward), look (head), hands and feet [x, y] (n: near side, f: far side). */
const P = {
  ready: (t, w) => ({ hip: [-3, 66 + Math.sin(t * 3.1 + w) * 1.5], lean: .5, look: -.32, hn: [34, 74 + Math.sin(t * 3.1 + w)], hf: [38, 70], fn: [-15, 0], ff: [19, 0] }),
  stand: (t, w) => ({ hip: [0, 79 + Math.sin(t * 1.7 + w) * .5], lean: .06, look: -.02, hn: [7, 74], hf: [3, 73], fn: [-8, 0], ff: [9, 0] }),
  bump: k => ({ hip: [mix(-9, -1, k), mix(56, 74, k)], lean: mix(.52, .3, k), look: -.3, hn: [mix(52, 60, k), mix(48, 84, k)], hf: [mix(54, 62, k), mix(47, 83, k)], fn: [-20, 0], ff: [21, 0] }),
  set: k => ({ hip: [0, mix(68, 83, k)], lean: mix(-.02, .06, k), look: -.62, hn: [mix(11, 17, k), mix(141, 181, k)], hf: [mix(20, 26, k), mix(142, 181, k)], fn: [-13, k > .7 ? 3 : 0], ff: [12, k > .7 ? 3 : 0] }),
  plant: () => ({ hip: [-6, 54], lean: .56, look: -.4, hn: [-44, 82], hf: [-40, 86], fn: [-18, 0], ff: [20, 0] }),
  block: k => ({ hip: [0, 82], lean: .05, look: -.22, hn: [mix(12, 21, k), mix(150, 193, k)], hf: [mix(18, 25, k), mix(152, 192, k)], fn: [-9, 4], ff: [2, 1] }),
};

export function makePlayer(side, i, kit, look, no) {
  const s = { hx: 0, hy: 79, lean: .1, look: 0, hn: [7, 74], hf: [3, 73], fn: [-8, 0], ff: [9, 0] };
  return { side, i, kit, look, no, x: 0, y: 0, vx: 0, vy: 0, face: -side, ground: true, z: 0, act: 'ready', actT: 0, step: Math.random(), pace: 0, s, w: i * 2.1 + side };
}

/** Moves the joints on: dt seconds, t the clock. p.act and p.actT (seconds since it began) say what the player is doing. */
export function movePlayer(p, dt, t) {
  const s = p.s, f = p.face, v = p.vx * f, speed = Math.abs(p.vx); let q, k = 14; p.actT += dt; const a = p.actT; p.pace += (speed - p.pace) * Math.min(1, dt * 10);
  if (p.act === 'dive') { const u = soft(a / .16); q = { hip: [mix(0, 6, u), mix(60, 20, u)], lean: mix(.7, 1.5, u), look: -.5, hn: [mix(40, 84, u), mix(60, 20, u)], hf: [mix(40, 74, u), mix(50, 7, u)], fn: [mix(-20, -74, u), mix(0, 20, u)], ff: [mix(10, -68, u), mix(0, 7, u)] }; k = 24; }
  else if (p.act === 'rise') { const u = soft(a / .42); q = { hip: [mix(4, -2, u), mix(24, 66, u)], lean: mix(1.35, .5, u), look: -.4, hn: [mix(46, 34, u), mix(4, 72, u)], hf: [mix(40, 38, u), mix(3, 70, u)], fn: [mix(-46, -15, u), 0], ff: [mix(14, 19, u), 0] }; k = 16; }
  else if (!p.ground) {
    const up = clamp(-p.vy / 600, -1, 1); // 1 leaving the ground, 0 at the top, -1 coming down
    if (p.act === 'block') { q = P.block(soft(a / .16)); k = 26; }
    else if (p.act === 'swing') { // the arm comes through: shoulder, elbow, hand, and the body folds after it
      const u = clamp(a / .13, 0, 1), th = mix(2.5, -.75, soft(u)); q = { hip: [mix(-4, -9, u), 79], lean: mix(-.2, .42, soft(u)), look: -.2, hn: [Math.cos(th) * 50 + 6, 121 + Math.sin(th) * 53], hf: [mix(30, 6, u), mix(150, 92, u)], fn: [mix(-32, 6, u), mix(22, 12, u)], ff: [mix(-14, 22, u), mix(12, 10, u)] }; k = 46; }
    else if (p.act === 'tip') { const u = soft(a / .12); q = { hip: [-3, 80], lean: .05, look: -.35, hn: [mix(8, 25, u), mix(160, 184, u)], hf: [26, 120], fn: [-22, 14], ff: [-8, 6] }; k = 30; }
    else if (p.act === 'land') { q = { hip: [-8, 80], lean: .3, look: -.1, hn: [30, 82], hf: [24, 88], fn: [-6, 4], ff: [12, 6] }; k = 14; }
    else { const u = soft((.75 - up) / .7); q = { hip: [mix(-2, -6, u), 80], lean: mix(.12, -.26, u), look: -.45, hn: [mix(20, -46, u), mix(168, 146, u)], hf: [mix(30, 31, u), mix(170, 172, u)], fn: [mix(-10, -36, u), mix(-1, 24, u)], ff: [mix(-4, -22, u), mix(-2, 13, u)] }; k = 19; } // off the ground: the hitting arm goes back like a bow, the other one points at the ball
  }
  else if (p.act === 'bump') { q = P.bump(soft((a - .02) / .13) * (1 - soft((a - .24) / .2))); k = 30; }
  else if (p.act === 'platform') { q = P.bump(0); k = 17; }
  else if (p.act === 'hands') { q = P.set(0); k = 17; }
  else if (p.act === 'set') { q = P.set(soft(a / .1) * (1 - .6 * soft((a - .26) / .2))); k = 32; }
  else if (p.act === 'plant') { q = P.plant(); k = 30; }
  else if (p.act === 'crouch') { const u = soft(a / .12); q = { hip: [-7, mix(60, 50, u)], lean: .46, look: -.2, hn: [26, 60], hf: [30, 64], fn: [-14, 0], ff: [16, 0] }; k = 24; } // landing
  else if (p.act === 'toss') { const u = soft(a / .34); q = { hip: [mix(-6, 1, u), mix(70, 79, u)], lean: mix(.12, -.16, u), look: -.6, hn: [mix(14, -24, u), mix(88, 142, u)], hf: [mix(36, 32, u), mix(84, 172, u)], fn: [-17, 0], ff: [15, 0] }; k = 15; }
  else if (p.act === 'swing') { const u = clamp(a / .15, 0, 1), th = mix(2.4, -.8, soft(u)); q = { hip: [mix(-2, 7, u), 78], lean: mix(-.16, .36, soft(u)), look: -.15, hn: [Math.cos(th) * 50 + 6, 121 + Math.sin(th) * 53], hf: [mix(30, 8, u), mix(150, 88, u)], fn: [-20, u > .6 ? 6 : 0], ff: [15, 0] }; k = 44; }
  else if (p.act === 'hold') q = { hip: [-3, 75], lean: .1, look: -.05, hn: [31, 98], hf: [39, 95], fn: [-13, 0], ff: [14, 0] }; // the ball in both hands, before the serve
  else if (p.act === 'cheer') { const u = Math.abs(Math.sin(a * 6.4 + p.w)); q = { hip: [0, 78 + u * 5], lean: -.08, look: -.32, hn: [mix(-10, 13, u), 172 + u * 12], hf: [mix(12, 28, u), 168 + u * 14], fn: [-10, u * 9], ff: [10, u * 9] }; k = 15; }
  else if (p.act === 'sorry') q = { hip: [-2, 78], lean: .34, look: .5, hn: [11, 78], hf: [14, 76], fn: [-9, 0], ff: [10, 0] };
  else if (p.pace > 46 || speed > 60) { // running, or the side step of a ready player
    const run = clamp(p.pace / 330, .2, 1), back = v < 0, stride = mix(24, 47, run) * (back ? .72 : 1); p.step = (p.step + speed * dt / (stride * 3.1) * (back ? -1 : 1) + 1) % 1; const leg = u => { u = (u + 1) % 1; if (u < .5) { const m = u / .5; return [mix(stride, -stride, m), 0]; } const m = (u - .5) / .5; return [mix(-stride, stride, soft(m)), Math.sin(m * Math.PI) * mix(9, 36, run) * (1 - m * .35)]; }, L1 = leg(p.step), L2 = leg(p.step + .5), bob = Math.abs(Math.sin(p.step * TAU)) * 3.4 * run, arm = Math.sin(p.step * TAU) * mix(16, 38, run);
    q = { hip: [2, mix(68, 73, run) + bob], lean: mix(.4, .3, run) * (back ? .55 : 1) + .06, look: -.24, hn: [6 - arm, 88 + Math.abs(arm) * .36], hf: [8 + arm, 88 + Math.abs(arm) * .36], fn: L1, ff: L2 }; k = 26;
  }
  else q = p.act === 'rest' ? P.stand(t, p.w) : P.ready(t, p.w);
  const g = 1 - Math.exp(-dt * k); s.hx = mix(s.hx, q.hip[0], g); s.hy = mix(s.hy, q.hip[1], g); s.lean = mix(s.lean, q.lean, g); s.look = mix(s.look, q.look, g); for (const n of ['hn', 'hf', 'fn', 'ff']) for (const i of [0, 1]) s[n][i] = mix(s[n][i], q[n][i], n[0] === 'f' && p.pace > 60 && p.ground ? Math.min(1, g * 1.7) : g);
}

/** Every joint in the world: at(x, z, up) turns them into points of the picture. */
export function bones(p) {
  const s = p.s, B = BODY, up = Math.max(0, p.y), sx = Math.sin(s.lean), sy = Math.cos(s.lean), hip = [s.hx, s.hy], neck = [s.hx + sx * B.spine, s.hy + sy * B.spine], sh = [neck[0] - sx * 4, neck[1] - sy * 4], h = s.lean * .5 + s.look * -.5; const hd = [neck[0] + Math.sin(h) * (B.neck + B.head * .72), neck[1] + Math.cos(h) * (B.neck + B.head * .72)];
  const leg = f => { const j = joint(hip[0], hip[1], f[0], Math.max(f[1], 0) + 5, B.thigh, B.shin, 1); return { knee: [j.jx, j.jy], foot: [j.bx, j.by] }; }, arm = t => { const j = joint(sh[0], sh[1], t[0], t[1], B.arm, B.fore, t[0] < sh[0] - 4 ? 1 : -1); return { elbow: [j.jx, j.jy], hand: [j.bx, j.by] }; };
  return { hip, neck, sh, hd, tilt: h, ln: leg(s.fn), lf: leg(s.ff), an: arm(s.hn), af: arm(s.hf), up };
}

const limb = (g, a, b, r0, r1) => { const d = Math.atan2(b[1] - a[1], b[0] - a[0]); g.beginPath(); g.arc(a[0], a[1], r0, d + Math.PI / 2, d + Math.PI * 1.5); g.arc(b[0], b[1], r1, d - Math.PI / 2, d + Math.PI / 2); g.closePath(); g.fill(); };
/** Draws one player. g is set so that one unit is one unit of the game, y down; ox, oy: the point on the floor under the player. */
export function drawPlayer(g, p, ox, oy, size = 1, you = false) {
  const b = bones(p), L = LOOKS[p.look], K = KITS[p.kit], f = p.face; g.save(); g.translate(ox, oy - b.up * size); g.scale(f * size, -size);
  const two = (draw, base, shade, dark) => { g.fillStyle = dark ? shade : base; draw(1); if (!dark) { g.save(); g.globalAlpha *= .5; g.fillStyle = shade; draw(0); g.restore(); } };
  const lit = (a, c, r0, r1, base, shade, dark) => { g.fillStyle = dark ? shade : base; limb(g, a, c, r0, r1); if (dark) return; const d = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, nx = -(c[1] - a[1]) / d, ny = (c[0] - a[0]) / d, s = nx > 0 ? -1 : 1; g.save(); g.globalAlpha *= .55; g.fillStyle = shade; limb(g, [a[0] + nx * s * r0 * .45, a[1] + ny * s * r0 * .45], [c[0] + nx * s * r1 * .45, c[1] + ny * s * r1 * .45], r0 * .56, r1 * .56); g.restore(); };
  const legOf = (l, far) => {
    lit(b.hip, l.knee, 11.4, 8.2, L.skin, L.skin2, far); lit(l.knee, l.foot, 7.9, 4.6, L.skin, L.skin2, far);
    { const c = [mix(l.knee[0], l.foot[0], .24), mix(l.knee[1], l.foot[1], .24)]; g.fillStyle = far ? L.skin2 : L.skin; limb(g, l.knee, c, 7.8, 8.1); } // calf
    const d = Math.atan2(l.foot[1] - l.knee[1], l.foot[0] - l.knee[0]), u = [Math.cos(d), Math.sin(d)], m = (k, r) => [mix(l.knee[0], l.foot[0], k), mix(l.knee[1], l.foot[1], k)];
    g.fillStyle = far ? '#b9bcc2' : '#f4f4f1'; limb(g, m(.7), m(.97), 5.6, 5.4); // sock
    g.fillStyle = far ? '#0b0c10' : '#191b22'; limb(g, [mix(b.hip[0], l.knee[0], .86), mix(b.hip[1], l.knee[1], .86)], [mix(l.knee[0], l.foot[0], .1), mix(l.knee[1], l.foot[1], .1)], 9.2, 9.3); // knee pad
    // the shoe: flat on the floor when it stands there, pointing down in the air
    const air = l.foot[1] + b.up > 9, tip = air ? clamp(d + 1.05, -1.5, .5) : 0; g.save(); g.translate(l.foot[0], l.foot[1]); g.rotate(tip); g.fillStyle = far ? '#8f949c' : '#eceded'; g.beginPath(); g.moveTo(-8, 4.5); g.quadraticCurveTo(-9.5, -3, -7.5, -4.4); g.lineTo(17, -4.4); g.quadraticCurveTo(20, -2.4, 15.5, .6); g.quadraticCurveTo(8, 2.4, 4.8, 6); g.closePath(); g.fill(); g.fillStyle = far ? K.shade : K.shirt; g.fillRect(-8.2, -5.6, 26.4, 2.1); g.beginPath(); g.moveTo(-3, 3.8); g.lineTo(3, -3); g.lineTo(6, -3); g.lineTo(1, 4.6); g.fill(); g.restore();
    // shorts, down to the middle of the thigh
    const q = [mix(b.hip[0], l.knee[0], .56), mix(b.hip[1], l.knee[1], .56)]; g.fillStyle = far ? K.shorts2 : K.shorts; limb(g, b.hip, q, 13, 11.8);
  };
  const armOf = (a, far) => { lit(b.sh, a.elbow, 7.2, 5.4, L.skin, L.skin2, far); lit(a.elbow, a.hand, 5.4, 3.7, L.skin, L.skin2, far); const d = Math.atan2(a.hand[1] - a.elbow[1], a.hand[0] - a.elbow[0]); g.save(); g.translate(...a.hand); g.rotate(d); g.fillStyle = far ? L.skin2 : L.skin; g.beginPath(); g.ellipse(4.4, 0, 6.6, 4.1, 0, 0, TAU); g.fill(); g.restore(); const q = [mix(b.sh[0], a.elbow[0], .52), mix(b.sh[1], a.elbow[1], .52)]; g.fillStyle = far ? K.shade : K.shirt; limb(g, b.sh, q, 9, 8.2); g.strokeStyle = K.trim; g.lineWidth = 1.7; const e = Math.atan2(a.elbow[1] - b.sh[1], a.elbow[0] - b.sh[0]) + Math.PI / 2; g.beginPath(); g.moveTo(q[0] + Math.cos(e) * 8, q[1] + Math.sin(e) * 8); g.lineTo(q[0] - Math.cos(e) * 8, q[1] - Math.sin(e) * 8); g.stroke(); };
  armOf(b.af, true); legOf(b.lf, true); legOf(b.ln, false);
  // the shirt: from the hips to the shoulders, wider at the top
  const a = Math.atan2(b.neck[0] - b.hip[0], b.neck[1] - b.hip[1]), at = (u, w) => [mix(b.hip[0], b.neck[0], u) + Math.cos(a) * w, mix(b.hip[1], b.neck[1], u) - Math.sin(a) * w], T = (...pts) => pts.map(q => at(...q));
  { const [p0, p1, p2, p3, p4, p5, p6, p7] = T([-.14, -13], [.3, -11.6], [.72, -13.4], [.97, -7], [.99, 5], [.74, 13.8], [.32, 11.2], [-.14, 12.4]); g.fillStyle = K.shirt; g.beginPath(); g.moveTo(...p0); g.quadraticCurveTo(...p1, ...p2); g.quadraticCurveTo(...at(.93, -13), ...p3); g.lineTo(...p4); g.quadraticCurveTo(...at(.95, 12.6), ...p5); g.quadraticCurveTo(...p6, ...p7); g.closePath(); g.fill(); g.save(); g.clip(); g.globalAlpha = .55; g.fillStyle = K.shade; g.beginPath(); g.moveTo(...at(-.2, -16)); g.lineTo(...at(1.1, -16)); g.quadraticCurveTo(...at(.5, -2), ...at(-.2, -4)); g.fill(); g.globalAlpha = 1; g.strokeStyle = K.trim; g.lineWidth = 2.2; g.beginPath(); g.moveTo(...at(-.2, 1)); g.quadraticCurveTo(...at(.4, 3), ...at(.86, -13)); g.stroke(); g.restore(); }
  { g.save(); g.translate(...at(.55, 2.5)); g.rotate(-a); g.scale(f, -1); g.fillStyle = K.trim; g.font = "900 17px Archivo, sans-serif"; g.textAlign = 'center'; g.fillText(p.no, 0, 6); g.restore(); }
  // neck and head, from the side
  g.fillStyle = L.skin2; limb(g, b.neck, [mix(b.neck[0], b.hd[0], .6), mix(b.neck[1], b.hd[1], .6)], 6, 5.6);
  g.save(); g.translate(...b.hd); g.rotate(-b.tilt - p.s.look * .75); const R = BODY.head; g.fillStyle = L.skin; g.beginPath(); g.moveTo(-R * .78, -2); g.bezierCurveTo(-R * .95, R * .9, -R * .2, R * 1.12, R * .34, R * .98); g.bezierCurveTo(R * .82, R * .82, R * .8, R * .4, R * .84, R * .2); g.lineTo(R * 1.07, -R * .1); g.lineTo(R * .84, -R * .24); g.quadraticCurveTo(R * .92, -R * .5, R * .74, -R * .62); g.quadraticCurveTo(R * .78, -R * .98, R * .42, -R * 1.02); g.quadraticCurveTo(-R * .1, -R * .98, -R * .4, -R * .5); g.closePath(); g.fill();
  g.fillStyle = L.hair; g.beginPath(); if (L.cut === 1) { g.moveTo(-R * .84, -R * .3); g.bezierCurveTo(-R * 1.16, R * .86, -R * .3, R * 1.24, R * .38, R * 1.08); g.quadraticCurveTo(R * .72, R * .96, R * .74, R * .62); g.quadraticCurveTo(R * .1, R * .74, -R * .16, R * .3); g.lineTo(-R * .3, -R * .24); } else { g.moveTo(-R * .74, -R * .52); g.bezierCurveTo(-R * 1.3, R * .8, -R * .4, R * 1.42, R * .5, R * 1.24); g.quadraticCurveTo(R * 1.02, R * 1.1, R * .9, R * .56); g.quadraticCurveTo(R * .3, R * .92, -R * .06, R * .42); g.lineTo(-R * .16, -R * .1); g.lineTo(-R * .4, -R * .5); } g.closePath(); g.fill();
  if (L.cut === 2) { g.strokeStyle = K.trim; g.lineWidth = 2.6; g.beginPath(); g.moveTo(-R * .95, R * .34); g.quadraticCurveTo(0, R * .86, R * .84, R * .5); g.stroke(); }
  g.fillStyle = L.skin2; g.beginPath(); g.ellipse(-R * .2, -R * .02, 2.3, 3.2, .2, 0, TAU); g.fill(); g.fillStyle = '#14100e'; g.beginPath(); g.ellipse(R * .58, R * .14, 1.1, 1.6, 0, 0, TAU); g.fill(); g.strokeStyle = L.skin2; g.lineWidth = 1.1; g.beginPath(); g.moveTo(R * .5, -R * .54); g.lineTo(R * .74, -R * .5); g.stroke(); g.strokeStyle = L.hair; g.lineWidth = 1.5; g.beginPath(); g.moveTo(R * .4, R * .4); g.lineTo(R * .74, R * .38); g.stroke(); g.restore();
  armOf(b.an, false); g.restore();
  if (you) { g.fillStyle = '#fff'; const y = oy - (b.up + 206) * size - 4; g.beginPath(); g.moveTo(ox - 11 * size, y - 14 * size); g.lineTo(ox + 11 * size, y - 14 * size); g.lineTo(ox, y); g.fill(); }
  return b;
}
