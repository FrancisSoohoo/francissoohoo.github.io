// The comic-book part: speed lines and hand lettering when something revs, a star when something bursts.
// Drawn on twos (twelve pictures a second), like the films do. Nothing here runs with reduced motion.
import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { ink, paint, write, print } from './look.js';
import { reduced } from '../js/util.js';

export function buildFx(ws) {
  if (reduced) return { rev() { }, burst() { }, step() { return false; } };
  const R = Math.random, G = new THREE.Group(), mat = ink(2.4), sets = []; ws.scene.add(G); G.visible = false;
  for (let k = 0; k < 4; k++) { const p = []; for (let i = 0; i < 64; i++) { const a = R() * 6.283, r0 = .78 + R() * .35, r1 = r0 + .12 + R() * R() * .8; p.push(Math.cos(a) * r0 * .86, Math.sin(a) * r0, 0, Math.cos(a) * r1 * .86, Math.sin(a) * r1, 0); } const l = new LineSegments2(new LineSegmentsGeometry().setPositions(p), mat); l.raycast = () => { }; G.add(l); sets.push(l); }
  const word = (en, zh, w = 1024, h = 512) => paint(w, h, g => { g.lineJoin = 'round'; const put = (s, x, y, size, o) => { g.save(); g.translate(x, y); g.rotate(-.09); g.font = `900 ${size}px "Archivo","Noto Sans TC"`; if ('fontStretch' in g) g.fontStretch = o ? 'normal' : 'extra-condensed'; g.fillStyle = '#E3B505'; g.fillText(s, 16, 14); g.lineWidth = 34; g.strokeStyle = '#111'; g.strokeText(s, 0, 0); g.fillStyle = '#F2F2EE'; g.fillText(s, 0, 0); g.restore(); }; put(en, 60, 300, 250); put(zh, w - 310, 460, 210, 1); }, { bg: 'none' });
  const letter = (en, zh) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, .5), new THREE.MeshBasicMaterial({ map: word(en, zh), transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.raycast = () => { }; m.visible = false; m.renderOrder = 5; ws.scene.add(m); return m; };
  const vroom = letter('VROOM', '轟'), bang = letter('BANG', '砰'), stars = [];
  for (let k = 0; k < 3; k++) { const s = new THREE.Shape(); for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283, r = i % 2 ? .52 + R() * .12 : .85 + R() * .4; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: k % 2 ? 0xF2F2EE : 0xE3B505, transparent: true, depthWrite: false })); m.material.color.setHex(k % 2 ? 0xF2F2EE : 0xE3B505, THREE.LinearSRGBColorSpace); m.visible = false; m.renderOrder = 4; ws.scene.add(m); stars.push(m); }
  const at = new THREE.Vector3(), d = new THREE.Vector3(), rt = new THREE.Vector3(); let amt = 0, clock = 0, tick = 0, boom = 0, size = 1; const bAt = new THREE.Vector3();
  return {
    rev(p, k, sz = 1) { amt = k; at.copy(p); size = sz; }, burst(p, sz = 1) { boom = .62; bAt.copy(p); size = sz; },
    step(dt) {
      const live = amt > .3 || boom > 0 || G.visible || bang.visible; if (!live) return false; clock += dt; if (boom > 0) boom -= dt; if (clock < 1 / 12) return boom > 0; clock = 0; tick++;
      const cam = ws.camera; G.visible = amt > .3; vroom.visible = amt > .62; d.copy(at).sub(cam.position).normalize(); rt.crossVectors(d, cam.up).normalize();
      if (G.visible) { sets.forEach((s, i) => { s.visible = i === tick % 4; }); G.position.copy(at).addScaledVector(d, 520); G.quaternion.copy(cam.quaternion); G.rotateZ((R() - .5) * .3); G.scale.setScalar(size * (820 + 420 * amt)); }
      if (vroom.visible) { vroom.position.copy(at).addScaledVector(rt, 980 * size * (tick % 40 < 20 ? 1 : -1)).addScaledVector(cam.up, 430 * size); vroom.quaternion.copy(cam.quaternion); vroom.rotateZ((R() - .5) * .09); vroom.scale.setScalar(size * (600 + 200 * amt) * (.96 + R() * .08)); }
      const on = boom > 0; bang.visible = on; stars.forEach((s, i) => { s.visible = on && i === tick % 3; if (s.visible) { s.position.copy(bAt); s.quaternion.copy(cam.quaternion); s.rotateZ(R() * 6); s.scale.setScalar(size * 900 * (1.25 - boom)); } }); if (on) { d.copy(bAt).sub(cam.position).normalize(); bang.position.copy(bAt).addScaledVector(d, -300); bang.quaternion.copy(cam.quaternion); bang.rotateZ((R() - .5) * .12); bang.scale.setScalar(size * 1050); }
      return true;
    },
  };
}
