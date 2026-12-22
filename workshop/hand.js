// A tool in your hand. One click picks it up and it follows the pointer, held the way you would hold it. The next click uses
// it on what you point at (h.uses says which tools work on a thing), or lays it down there. Right click puts it back.
import * as THREE from 'three';
import { reduced, easeInOut, clamp } from '../js/util.js';

const V = () => new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export function buildHand(ws) {
  let it = null, last = null, work = null, on = null, stroke = null, drag = false; // on: what the tool would be used on from here
  const at = V(), n = V(0, 1, 0), pos = V(), q = new THREE.Quaternion(), rt = V(), vw = V(), hd = V(), X = V(), Y = V(), Z = V(), m = new THREE.Matrix4(), tp = V(), tq = new THREE.Quaternion(), tip = V(), rest = V(), flying = []; n.set(0, 1, 0);
  const tool = () => it?.grip;
  // where a hammer will come down: a small white dot that stays the same size, however near you are
  const dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.beginPath(); g.arc(32, 32, 19, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 9; g.strokeStyle = '#111'; g.stroke(); return new THREE.CanvasTexture(c); })(), depthTest: false, depthWrite: false, transparent: true })); dot.renderOrder = 60; dot.visible = false; dot.raycast = () => { }; ws.scene.add(dot);
  // how it is held: its working end at the point p, n away from the surface; k: 0 = ready, 1 = doing it; turn: round its own working axis
  function pose(p, nn, k, turn = 0) {
    const c = ws.camera; rt.set(1, 0, 0).applyQuaternion(c.quaternion); vw.copy(c.position).sub(p).normalize(); const G = tool();
    if (G.kind === 'driver' || G.kind === 'marker') { hd.copy(nn).multiplyScalar(G.kind === 'driver' ? 1 : .8).addScaledVector(rt, G.kind === 'driver' ? .34 * (1 - k) : .55).addScaledVector(vw, .25 * (1 - (G.kind === 'driver' ? k : 0))); if (G.kind === 'marker') hd.y -= Math.abs(nn.y) < .5 ? .3 : 0; hd.normalize(); X.copy(hd).negate(); Y.copy(Math.abs(X.y) > .9 ? rt : UP).addScaledVector(X, -X.dot(Math.abs(X.y) > .9 ? rt : UP)).normalize(); Z.crossVectors(X, Y); }
    else {
      hd.copy(rt).multiplyScalar(.8).addScaledVector(vw, .6); if (Math.abs(nn.y) < .5) hd.y -= .55; hd.addScaledVector(nn, -hd.dot(nn)).normalize(); if (turn) hd.applyAxisAngle(nn, -turn); hd.addScaledVector(nn, G.kind === 'hammer' ? .62 * (1 - k) + .05 : .12).normalize(); X.copy(hd).negate();
      if (G.kind === 'hammer') { Z.copy(nn).negate().addScaledVector(X, nn.dot(X)).normalize(); Y.crossVectors(Z, X); } else { Y.copy(nn).addScaledVector(X, -nn.dot(X)).normalize(); Z.crossVectors(X, Y); }
    }
    q.setFromRotationMatrix(m.makeBasis(X, Y, Z)); if (G.kind === 'driver' && turn) q.multiply(tq.setFromAxisAngle(tp.set(1, 0, 0), turn));
    pos.copy(p).addScaledVector(nn, G.kind === 'hammer' ? (1 - k) * 150 : G.kind === 'marker' ? (1 - k) * 14 : (1 - k) * 26 + 3).sub(tip.set(...G.tip).applyQuaternion(q));
  }
  const near = () => it.hook && at.distanceTo(it.b.rest.p) < 330;
  const A = {
    get it() { return it; }, get busy() { return !!it || flying.length > 0; }, get drag() { return drag; }, set drag(v) { drag = v; },
    take(i, e) { if (it === i || i.fly) return; if (it) A.back(); it = i; work = on = null; ws.unhot(i.hot); i.b.drive = null; i.b.off = true; i.b.asleep = true; ws.phys.wakeNear(i.b.p, 60); if (e) last = e; i.g.visible = true; ws.snd.clink(i.b.mat === 'tool' ? 'tool' : 'bolt', i.b.mat === 'tool' ? .16 : .03); if (last) A.aim(last); ws.say(i.grip.say); ws.canvas.style.cursor = 'none'; ws.wake(); },
    // back to where it lives, in an arc
    back() { if (!it) return false; A.stopLine(); const i = it, o = i.g; it = null; drag = false; flying.push({ i, t: 0, p: o.position.clone(), q: o.quaternion.clone(), d: clamp(o.position.distanceTo(i.b.rest.p) / 2600, .25, .7) }); i.fly = true; ws.canvas.style.cursor = ''; ws.say(''); ws.wake(); return true; },
    // laid down where you point, or dropped if there is nothing under it
    put() {
      A.stopLine(); if (near()) return A.back(); const i = it, b = i.b, o = i.g; it = null; drag = false;
      if (n.y > .7 && last) { X.set(1, 0, 0).applyQuaternion(o.quaternion).setY(0); if (X.lengthSq() < .01) X.set(1, 0, 0); o.quaternion.setFromAxisAngle(UP, Math.atan2(-X.z, X.x)); o.position.copy(at); o.position.y += i.K.h + 5; }
      b.off = b.pin = false; ws.phys.fromObj(b); b.v.set(0, -120, 0); b.w.set(0, 0, 0); ws.phys.wake(b); ws.hot(i.pick, i.hot); ws.canvas.style.cursor = ''; ws.say(''); ws.wake();
    },
    aim(e, p = null) { // p: what pick() found there
      last = e; if (!it || work) return null; p ||= ws.pick(e); const u = p && !p.st && p.h?.uses?.[it.kind], hit = p?.hit || ws.surface(e); on = u ? { u, h: p.h, hit: p.hit } : null; if (stroke) return p;
      if (hit && hit.distance < 6500) { at.copy(hit.point); if (u?.at) at.copy(u.at(hit)); else if (u?.aim) u.aim(ws.rayAt(e), at); n.copy(u?.n || hit.face.normal); if (!u?.n) n.transformDirection(hit.object.matrixWorld); } else { ws.point(e, 1500, at); n.copy(ws.camera.position).sub(at).normalize(); }
      ws.wake(); return p;
    },
    hint(p) { if (p?.st) return p.st.name; if (!on && A.other(p)) return typeof p.h.hint === 'function' ? p.h.hint() : p.h.hint; if (on) return typeof on.u.hint === 'function' ? on.u.hint(it) : on.u.hint; return near() ? 'Click: hang it back up 掛返' : it.grip.say; },
    other: p => !!(it && p?.h?.click && !p.st && !p.h.uses?.[it.kind] && !p.h.body), // a drawer or a switch still works with a tool in your hand
    click(e) { // returns true when the tool did something
      if (!it || work) return true; const p = A.aim(e); if (p?.st) return false; if (on) { const u = on.u, hit = on.hit; if (u.down) return true; work = { u, hit, t: 0, k: 0, turn: 0, hits: 0, d: it.kind === 'hammer' ? .34 : .9 }; ws.wake(); return true; }
      if (it.kind === 'hammer' && !near() && !drag && knock()) return true; A.put(); return true;
    },
    // a pen on a sheet
    startLine(e) { if (!it) return false; const p = A.aim(e); if (!on?.u.down || p?.st) return false; stroke = on; stroke.u.down(on.hit, it); at.copy(on.hit.point); return true; },
    line(e) { if (!stroke) return; last = e; const h = ws.rayOn(e, stroke.h.mesh); if (h) { stroke.u.move(h, it); at.copy(h.point); } else stroke.u.lift?.(); ws.wake(); },
    stopLine() { if (stroke) { stroke.u.up?.(); stroke = null; } },
    get writing() { return !!stroke; },
  };
  // a hammer works on anything: it knocks, and what lies near jumps
  function knock() { const hit = ws.surface(last); if (!hit || hit.distance > 3600) return false; const p = hit.point.clone(), nn = hit.face.normal.clone().transformDirection(hit.object.matrixWorld); work = { u: { hits: 1, do() { ws.snd.bump(.5, 1.15 + Math.random() * .2, 2400); ws.snd.clink('plate', .1); ws.jolt(.25); for (const b of ws.phys.bodies) if (!b.off && b.p.distanceTo(p) < 650 && nn.y > .7) { ws.phys.wake(b); b.v.y += 700 * (1 - b.p.distanceTo(p) / 700); b.w.x += (Math.random() - .5) * 6; b.w.z += (Math.random() - .5) * 6; } } }, t: 0, k: 0, turn: 0, hits: 0, d: .34 }; at.copy(p); n.copy(nn); ws.wake(); return true; }
  const camP = V(), camQ = new THREE.Quaternion();
  ws.ticks.push(dt => {
    let live = false;
    for (let i = flying.length - 1; i >= 0; i--) { const f = flying[i], b = f.i.b, o = f.i.g; f.t = Math.min(1, f.t + dt / (reduced ? .01 : f.d)); const e = easeInOut(f.t); rest.copy(b.rest.p).sub(tp.copy(b.com).applyQuaternion(b.rest.q)); o.position.lerpVectors(f.p, rest, e); if (!f.i.hook) o.position.y += Math.sin(e * Math.PI) * 160; else { const s = Math.sin(e * Math.PI) * 120; o.position.addScaledVector(X.copy(ws.camera.position).sub(o.position).setY(0).normalize(), s); } o.quaternion.slerpQuaternions(f.q, b.rest.q, e); live = true; if (f.t >= 1) { flying.splice(i, 1); f.i.fly = false; b.off = false; f.i.home(); ws.hot(f.i.pick, f.i.hot); ws.snd.clink(b.mat === 'tool' ? 'tool' : 'bolt', b.mat === 'tool' ? .3 : .04); ws.shadows(); } }
    if (dot.visible !== (it?.kind === 'hammer')) { dot.visible = !dot.visible; live = true; } if (!it) return live; const c = ws.camera; if (dot.visible) { dot.position.copy(at); dot.scale.setScalar(at.distanceTo(c.position) * .018 * Math.tan(c.fov * Math.PI / 360) / .4245); }
    if (!work && !stroke && last && (camP.distanceToSquared(c.position) > 1 || Math.abs(camQ.dot(c.quaternion)) < .999999)) { camP.copy(c.position); camQ.copy(c.quaternion); A.aim(last); }
    let k = stroke ? 1 : 0, turn = 0;
    if (work) {
      const w = work, u = w.u; w.t += dt / (reduced ? w.d / 4 : w.d); const t = w.t; if (it.kind === 'hammer') { k = t < .3 ? -t * 1.6 : t < .5 ? -.48 + (t - .3) * 7.4 : 1 - (t - .5) * 2; if (t >= .5 && !w.hits) { w.hits = 1; u.do?.(w.hit, it, at); } }
      else { k = 1; turn = easeInOut(clamp((t - .12) / .72, 0, 1)) * (it.kind === 'driver' ? 9 : 1.05); u.turn?.(clamp((t - .12) / .72, 0, 1), w.hit, it); const c2 = Math.floor(turn * (it.kind === 'driver' ? .9 : 6)); if (c2 > w.k) { w.k = c2; ws.tick(.22); } if (t >= .86 && !w.hits) { w.hits = 1; u.do?.(w.hit, it); } }
      if (t >= 1) { work = null; if (last) A.aim(last); }
    }
    pose(at, n, k, turn); const o = it.g, e = reduced || work || stroke ? 1 - Math.exp(-dt * 60) : 1 - Math.exp(-dt * 20), d = o.position.distanceTo(pos); o.position.lerp(pos, e); o.quaternion.slerp(q, e); it.b.p.copy(o.position); if (d > .3 || work) { ws.shadows(); return true; } return live;
  });
  return A;
}
