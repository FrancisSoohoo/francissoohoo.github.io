/* A small rigid-body engine for the things lying about in the PULSYNC studio: pens, mugs, balls, books.
   Units: mm, seconds, grams. Only the studio loads it (the corridor just shows where things were left).

   A body is a handful of contact spheres plus, for boxy things, one box, so it can rest, slide, tip and roll:
     { obj, mass, com:[x,y,z], pts:[[x,y,z,r],...], box:[hx,hy,hz] | null, inertia:[x,y,z] (mm^2, per unit mass) }
   The room itself is planes (floor, walls) and oriented boxes (desk, laptop, ...). Boxes stay put, or are moved with
   move(): a drawer sliding out carries what is in it along.
   Every contact sphere remembers where it last was in the open, so however fast a thing is thrown or pulled it stops at
   the side it came from and never ends up under the table.
   Contacts are solved with sequential impulses (friction, bounce, rolling resistance). Things that have come to
   rest go to sleep and cost nothing until something touches them. */
window.PulsyncPhysics = function (THREE, { gravity = 9810, onHit = null } = {}) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const bodies = [], solids = [], planes = [], moving = [];
  const SUB = 1 / 240, SLOP = 0.25;
  const t1 = V(), t2 = V(), t3 = V(), t4 = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();

  function plane(n, d) { planes.push({ n: V(...n), d }); } // n.p >= d is free space
  function solid(center, half, quat = null, o = {}) {
    const s = Object.assign({ c: center.clone(), h: half.clone(), q: (quat || new THREE.Quaternion()).clone(), e: 0.25, mu: 0.45, on: true }, o);
    s.qi = s.q.clone().invert(); s.R = s.h.length(); solids.push(s); return s;
  }
  // slide a solid to a new place over the next dt seconds
  function move(s, to, dt) {
    if (!s.v) { s.v = V(); s.to = V(); } s.to.copy(to); wakeNear(s.c, s.R + 40); if (!moving.includes(s)) moving.push(s);
    if (busy()) s.v.copy(to).sub(s.c).divideScalar(Math.max(dt, SUB)); else { s.c.copy(to); s.v.set(0, 0, 0); }
  }
  // a solid from an object's own bounding box, turned with the object
  function solidFrom(obj, pad = 0, o = {}) {
    obj.updateWorldMatrix(true, true);
    const q = obj.getWorldQuaternion(new THREE.Quaternion()), p = obj.getWorldPosition(V()), inv = new THREE.Matrix4().compose(p, q, V(1, 1, 1)).invert(), b = new THREE.Box3(), m = new THREE.Matrix4();
    obj.traverse(ch => { if (!ch.isMesh || !ch.geometry) return; if (!ch.geometry.boundingBox) ch.geometry.computeBoundingBox(); m.multiplyMatrices(inv, ch.matrixWorld); b.union(ch.geometry.boundingBox.clone().applyMatrix4(m)); });
    if (b.isEmpty()) return null;
    const c = b.getCenter(V()).applyQuaternion(q).add(p), h = b.getSize(V()).multiplyScalar(0.5).addScalar(pad);
    return solid(c, h, q, o);
  }

  function add(d) {
    const com = V(...(d.com || [0, 0, 0])), I = d.inertia;
    const b = {
      obj: d.obj, com, im: 1 / d.mass, ii: V(1 / (d.mass * I[0]), 1 / (d.mass * I[1]), 1 / (d.mass * I[2])),
      pts: d.pts.map(([x, y, z, r]) => ({ o: V(x, y, z).sub(com), r, w: V(), f: V(), in: false })), box: d.box ? { h: V(...d.box), c: V(...(d.boxAt || [0, 0, 0])).sub(com), w: V() } : null,
      p: V(), q: new THREE.Quaternion(), qi: new THREE.Quaternion(), v: V(), w: V(),
      e: d.e ?? 0.25, mu: d.mu ?? 0.45, roll: d.roll ?? 1.5, air: d.air ?? 0.15, mat: d.mat || 'wood', data: d.data || null,
      asleep: true, still: 0, drive: null, ghost: false, off: false, pin: false, // pin: it hangs on a hook, and nothing knocks it off
      touch: 0, hitAt: 0, R: 0,
    };
    b.R = Math.max(...b.pts.map(p => p.o.length() + p.r), b.box ? b.box.h.length() + b.box.c.length() : 0);
    fromObj(b); b.rest = { p: b.p.clone(), q: b.q.clone() };
    bodies.push(b); return b;
  }
  function fromObj(b) { b.q.copy(b.obj.quaternion); b.p.copy(b.com).applyQuaternion(b.q).add(b.obj.position); place(b); }
  function toObj(b) { b.obj.quaternion.copy(b.q); b.obj.position.copy(b.p).sub(t1.copy(b.com).applyQuaternion(b.q)); }
  function refresh(b) {
    b.qi.copy(b.q).invert();
    for (const s of b.pts) s.w.copy(s.o).applyQuaternion(b.q).add(b.p);
    if (b.box) b.box.w.copy(b.box.c).applyQuaternion(b.q).add(b.p);
  }
  function place(b) { refresh(b); for (const s of b.pts) s.f.copy(s.w); } // put somewhere else by hand: it starts afresh from there
  const wake = b => { if (b.off || b.pin) return; b.asleep = false; b.still = 0; };
  function wakeNear(p, r) { for (const b of bodies) if (b.asleep && b.p.distanceTo(p) < r + b.R) wake(b); }

  /* ---- contacts ---- */
  const pool = []; let nC = 0;
  function contact(a, b, n, pt, pen, e, mu, sv = null) {
    let c = pool[nC]; if (!c) c = pool[nC] = { n: V(), ra: V(), rb: V(), jt: V() }; nC++;
    c.a = a; c.b = b; c.n.copy(n); c.ra.copy(pt).sub(a.p); if (b) c.rb.copy(pt).sub(b.p);
    c.pen = pen; c.mu = mu; c.sv = sv; c.so = null; c.jn = 0; c.jt.set(0, 0, 0); c.k = 1 / kAlong(c, c.n);
    const vn = relVel(c, t4).dot(c.n); c.vn0 = vn; c.goal = vn < -160 ? -e * vn : 0;
    c.goal = Math.max(c.goal, Math.min(900, Math.max(0, pen - SLOP) * 0.18 / SUB));
    a.touch = 8; if (b) b.touch = 8;
    return c;
  }
  const mulI = (b, v) => v.applyQuaternion(b.qi).multiply(b.ii).applyQuaternion(b.q);
  function kAlong(c, d) {
    let k = c.a.im; mulI(c.a, t2.copy(c.ra).cross(d)); k += t2.cross(c.ra).dot(d);
    if (c.b) { k += c.b.im; mulI(c.b, t2.copy(c.rb).cross(d)); k += t2.cross(c.rb).dot(d); }
    return k;
  }
  function relVel(c, out) {
    out.copy(c.a.w).cross(c.ra).add(c.a.v);
    if (c.b) out.sub(t3.copy(c.b.w).cross(c.rb)).sub(c.b.v); else if (c.sv) out.sub(c.sv);
    return out;
  }
  function impulse(c, j) {
    c.a.v.addScaledVector(j, c.a.im); c.a.w.add(mulI(c.a, t2.copy(c.ra).cross(j)));
    if (c.b) { c.b.v.addScaledVector(j, -c.b.im); c.b.w.sub(mulI(c.b, t2.copy(c.rb).cross(j))); }
  }
  // a sphere against a box (center c, half h, rotation q): the normal points out of the box. free: where the sphere last was
  // in the open. If the way from there to here goes into the box, or right through it, it comes out where it went in
  const L = V(), N = V(), P = V(), C = V(), F0 = V(), AX = ['x', 'y', 'z']; let INS = false;
  function sphereBox(s, r, c, h, q, qi, from, free = null) {
    L.copy(s).sub(c).applyQuaternion(qi); INS = false;
    const ax = Math.abs(L.x), ay = Math.abs(L.y), az = Math.abs(L.z), inside = ax < h.x && ay < h.y && az < h.z;
    if (free && (inside || free.distanceToSquared(s) > 1)) {
      C.copy(free).sub(c).applyQuaternion(qi); let a = 0, b = 1, k = null, sg = 0;
      for (const i of AX) {
        const d = L[i] - C[i]; if (Math.abs(d) < 1e-7) { if (Math.abs(C[i]) >= h[i]) { b = -1; break; } continue; }
        const g = d > 0 ? 1 : -1, t0 = (-g * h[i] - C[i]) / d, t1 = (g * h[i] - C[i]) / d; if (t0 >= a && t0 >= 0) { a = t0; k = i; sg = -g; } if (t1 < b) b = t1; if (a >= b) { b = -1; break; }
      }
      if (b >= 0 && k) { const deep = h[k] - sg * L[k] + r; INS = true; N.set(0, 0, 0); N[k] = sg; P.copy(L); P[k] = sg * h[k]; N.applyQuaternion(q); P.applyQuaternion(q).add(c); return deep; }
    }
    if (ax > h.x + r || ay > h.y + r || az > h.z + r) return -1;
    if (inside) { // out through the face on the side the whole thing is on
      C.copy(from).sub(c).applyQuaternion(qi);
      const mx = Math.abs(C.x) - h.x, my = Math.abs(C.y) - h.y, mz = Math.abs(C.z) - h.z, k = my >= mx && my >= mz ? 1 : mx >= mz ? 0 : 2, sg = C.getComponent(k) < 0 ? -1 : 1;
      const deep = h.getComponent(k) - sg * L.getComponent(k) + r; if (deep > 60) return -1;
      N.set(0, 0, 0).setComponent(k, sg); P.copy(L).setComponent(k, sg * h.getComponent(k)); N.applyQuaternion(q); P.applyQuaternion(q).add(c); return deep;
    }
    P.set(Math.max(-h.x, Math.min(h.x, L.x)), Math.max(-h.y, Math.min(h.y, L.y)), Math.max(-h.z, Math.min(h.z, L.z)));
    N.copy(L).sub(P); const d = N.length(); if (d > r || d < 1e-6) return -1;
    N.multiplyScalar(1 / d).applyQuaternion(q); P.applyQuaternion(q).add(c); return r - d;
  }
  // a sphere against a round ring that lies flat (radius so.ring, as thick as so.tube)
  function sphereRing(s, r, so) { N.copy(s).sub(so.c); INS = false; const d = Math.hypot(N.x, N.z); if (d < 1e-6) return -1; P.set(N.x / d * so.ring, 0, N.z / d * so.ring); N.sub(P); const l = N.length(); if (l > r + so.tube || l < 1e-6) return -1; N.multiplyScalar(1 / l); P.addScaledVector(N, so.tube).add(so.c); return r + so.tube - l; }
  function collect() {
    nC = 0; const n = bodies.length;
    for (let i = 0; i < n; i++) {
      const a = bodies[i]; if (a.off || a.asleep) continue;
      for (const s of a.pts) for (const pl of planes) { const d = s.w.dot(pl.n) - pl.d; if (d < s.r) contact(a, null, pl.n, P.copy(s.w).addScaledVector(pl.n, -d), s.r - d, a.e, a.mu); }
      for (const s of a.pts) { s.in = false; if (a.ghost || s.f.distanceToSquared(s.w) > 9e4) s.f.copy(s.w); }
      for (const so of solids) {
        if (!so.on || a.ghost || a.p.distanceToSquared(so.c) > (a.R + so.R + 40) ** 2) continue;
        for (const s of a.pts) {
          const f = so.v ? F0.copy(s.f).addScaledVector(so.v, SUB) : s.f, pen = so.ring ? sphereRing(s.w, s.r, so) : sphereBox(s.w, s.r, so.c, so.h, so.q, so.qi, a.p, f);
          if (pen > 0) { if (INS) { s.in = true; if (so.v) s.f.copy(f); } contact(a, null, N, P, pen, so.bounce ?? Math.max(a.e, so.e) * 0.9, Math.sqrt(a.mu * so.mu), so.v || null).so = so; }
        }
      }
      for (const s of a.pts) if (!s.in) s.f.copy(s.w);
      for (let k = 0; k < n; k++) {
        const b = bodies[k]; if (b === a || b.off || (!b.asleep && k < i)) continue;
        if (a.p.distanceToSquared(b.p) > (a.R + b.R) ** 2) continue;
        const e = Math.min(0.6, (a.e + b.e) / 2), mu = Math.sqrt(a.mu * b.mu), before = nC;
        // Something asleep counts as furniture for a slow touch. Anything faster wakes it first, so the two share the blow by
        // weight: a car sends a ball flying and hardly slows, and is itself stopped by something heavy.
        const quick = a.drive || a.v.lengthSq() > 2500 || a.w.lengthSq() > 4, touch = () => { if (b.asleep && quick) wake(b); return b.asleep ? null : b; };
        if (b.box) for (const s of a.pts) { const pen = sphereBox(s.w, s.r, b.box.w, b.box.h, b.q, b.qi, a.p); if (pen > 0) contact(a, touch(), N, P, pen, e, mu); }
        if (a.box) for (const s of b.pts) { const pen = sphereBox(s.w, s.r, a.box.w, a.box.h, a.q, a.qi, b.p); if (pen > 0) { if (touch()) contact(b, a, N, P, pen, e, mu); else contact(a, null, N.negate(), P, pen, e, mu); } }
        if (!a.box && !b.box) for (const s of a.pts) for (const u of b.pts) {
          N.copy(s.w).sub(u.w); const d = N.length(), r = s.r + u.r; if (d >= r || d < 1e-6) continue;
          N.multiplyScalar(1 / d); contact(a, touch(), N, P.copy(u.w).addScaledVector(N, u.r), r - d, e, mu);
        }
        if (b.asleep && quick && b.p.y > a.p.y && nC === before && a.p.distanceToSquared(b.p) < (a.R + b.R) ** 2 * 0.8) wake(b); // it may have been resting on what just moved away
      }
    }
  }
  const J = V(), T = V(), U = V();
  function solve() {
    for (let it = 0; it < 10; it++) for (let i = 0; i < nC; i++) {
      const c = pool[i];
      relVel(c, U); const vn = U.dot(c.n);
      let j = (c.goal - vn) * c.k; const old = c.jn; c.jn = Math.max(0, old + j); j = c.jn - old;
      if (j) impulse(c, J.copy(c.n).multiplyScalar(j));
      relVel(c, U); T.copy(U).addScaledVector(c.n, -U.dot(c.n)); const vt = T.length();
      if (vt > 0.5) {
        T.multiplyScalar(1 / vt); const k = 1 / kAlong(c, T); U.copy(c.jt); c.jt.addScaledVector(T, -vt * k);
        const m = c.mu * c.jn, l = c.jt.length(); if (l > m) c.jt.multiplyScalar(l ? m / l : 0);
        impulse(c, J.copy(c.jt).sub(U));
      }
    }
  }
  /* ---- one small step ---- */
  function sub(now) {
    for (let i = moving.length - 1; i >= 0; i--) { const s = moving[i]; t1.copy(s.to).sub(s.c); if (t1.lengthSq() <= s.v.lengthSq() * SUB * SUB * 1.02) { s.c.copy(s.to); s.v.set(0, 0, 0); moving.splice(i, 1); } else s.c.addScaledVector(s.v, SUB); }
    for (const b of bodies) {
      if (b.off || b.asleep) continue;
      const dr = b.drive;
      if (dr) { // in someone's hand: pulled towards the pointer, and turned towards how you would hold it
        t1.copy(dr.at).sub(b.p).multiplyScalar(dr.k || 16); const sp = t1.length(), max = dr.max || 6000; if (sp > max) t1.multiplyScalar(max / sp);
        b.v.lerp(t1, 1 - Math.exp(-SUB * 45));
        if (dr.q) {
          q1.copy(dr.q).multiply(q2.copy(b.q).invert()); if (q1.w < 0) q1.set(-q1.x, -q1.y, -q1.z, -q1.w);
          const s = Math.sqrt(Math.max(0, 1 - q1.w * q1.w)), ang = 2 * Math.acos(Math.min(1, q1.w));
          t1.set(q1.x, q1.y, q1.z).multiplyScalar(s > 1e-4 ? ang / s * 12 : 0);
          b.w.lerp(t1, 1 - Math.exp(-SUB * 20));
        }
      } else {
        b.v.y -= gravity * SUB; b.v.multiplyScalar(1 - b.air * SUB);
        b.w.multiplyScalar(1 - (b.touch > 0 ? b.roll : 0.4) * SUB);
      }
      if (b.touch > 0) { b.touch--; if (!dr && b.v.lengthSq() < 2500 && b.w.lengthSq() < 0.3) { b.v.multiplyScalar(0.985); b.w.multiplyScalar(0.97); } } // nearly still: let it settle
    }
    collect(); solve();
    for (let i = 0; i < nC; i++) { const c = pool[i]; if (onHit && c.vn0 < -260 && now - c.a.hitAt > 0.07) { c.a.hitAt = now; onHit(c.a, c.b, -c.vn0, c.so); } }
    for (const b of bodies) {
      if (b.off || b.asleep) continue;
      const wl = b.w.length(); if (wl > 120) b.w.multiplyScalar(120 / wl);
      b.p.addScaledVector(b.v, SUB);
      q1.set(b.w.x * SUB / 2, b.w.y * SUB / 2, b.w.z * SUB / 2, 0).multiply(b.q);
      b.q.set(b.q.x + q1.x, b.q.y + q1.y, b.q.z + q1.z, b.q.w + q1.w).normalize();
      refresh(b);
      if (!b.drive && b.v.lengthSq() < 260 && b.w.lengthSq() < 0.12 && b.touch > 0) { b.still += SUB; if (b.still > 0.35) { b.asleep = true; b.v.set(0, 0, 0); b.w.set(0, 0, 0); } }
      else b.still = 0;
    }
  }
  let acc = 0;
  const busy = () => bodies.some(b => !b.asleep && !b.off);
  function step(dt, now) {
    if (!busy()) { acc = 0; for (const s of moving) { s.c.copy(s.to); s.v.set(0, 0, 0); } moving.length = 0; return false; }
    acc = Math.min(acc + dt, 0.05); // after a hitch, carry on from here instead of catching up
    while (acc >= SUB) { sub(now); acc -= SUB; }
    for (const b of bodies) if (!b.asleep && !b.off) toObj(b);
    return true;
  }
  return { bodies, solids, planes, add, plane, solid, solidFrom, move, step, wake, wakeNear, fromObj, toObj, refresh: place, busy };
};

/* Shapes: what a thing feels like to the engine, from its size. All centred on `at`. */
window.PulsyncPhysics.shape = {
  // any shape, as a list of spheres
  pts(pts, com, inertia) { return { pts, com, inertia }; },
  // lying along x: pens, batteries
  rod(L, r, at = [0, 0, 0], n = 7) { const pts = []; for (let i = 0; i < n; i++) pts.push([at[0] - L / 2 + r + (L - 2 * r) * i / (n - 1), at[1], at[2], r]); const I = L * L / 12; return { pts, com: at, inertia: [Math.max(r * r * 0.5, 14), I, I] }; },
  ball(r, at = [0, 0, 0]) { const I = 0.4 * r * r; return { pts: [[...at, r]], com: at, inertia: [I, I, I] }; },
  box(w, h, d, at = [0, 0, 0], r = Math.min(6, w * .2, h * .3, d * .2)) {
    const pts = [], a = w / 2 - r, b = h / 2 - r, c = d / 2 - r; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) pts.push([at[0] + x * a, at[1] + y * b, at[2] + z * c, r]);
    return { pts, com: at, box: [w / 2, h / 2, d / 2], boxAt: at, inertia: [(h * h + d * d) / 12, (w * w + d * d) / 12, (w * w + h * h) / 12] };
  },
  // standing upright (y): mugs, candles, reels. Two rings of small spheres, so it stands, tips and rolls
  can(r, h, at = [0, 0, 0], n = 16) {
    const pts = [], s = 2.5; for (const y of [-1, 1]) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; pts.push([at[0] + Math.cos(a) * (r - s), at[1] + y * (h / 2 - s), at[2] + Math.sin(a) * (r - s), s]); }
    const k = r * 0.8, I = (3 * r * r + h * h) / 12; return { pts, com: at, box: [k, h / 2, k], boxAt: at, inertia: [I, r * r / 2, I] };
  },
};
