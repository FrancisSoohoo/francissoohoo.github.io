// A bay for a game: a doorway in the right wall with another place behind it. Each place is a scene of its own, with its own light,
// drawn into the doorway only, so the three never mix and the terrace does not pay for them. When you play you step through, and
// only that place is left. Inside, x is to the right, y up and z back towards the terrace; the doorway stands at z = 0.
import * as THREE from 'three';
import { BAYS, BAY, picture, drawn } from './set.js';
import { ready } from '../js/shaders.js';

const V3 = THREE.Vector3, later = ms => new Promise(r => setTimeout(r, ms));
/** what stands in the wall: the name over the door, the frame, and the shutter that rolls up when the place behind it is ready */
export function makeBay(stage, i, { name, zh, colour }) {
  const { renderer, hits, M } = stage, main = stage.scene, Z = BAYS[i], scene = new THREE.Scene(), G = new THREE.Group(); G.position.set(BAY.x, 0, Z); G.rotation.y = -Math.PI / 2; scene.add(G);
  const id = stage.ids[i], frame = new THREE.Group(); frame.position.set(BAY.x, 0, Z); frame.rotation.y = -Math.PI / 2; main.add(frame);
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); frame.add(o); return o; }; for (const k of [-1, 1]) box(.06, BAY.h, .26, M.steel, k * (BAY.w / 2 - .03), BAY.h / 2, -.1); box(BAY.w, .06, .26, M.dark, 0, BAY.h - .03, -.1); box(BAY.w, .02, .3, M.steel, 0, .004, -.12);
  const signT = picture(renderer, 1024, 176, (g, w, h) => { g.fillStyle = '#0d0e12'; g.fillRect(0, 0, w, h); g.fillStyle = colour; g.textBaseline = 'middle'; const put = (s, size, x, right) => { g.font = `850 ${size}px Archivo, 'Noto Sans TC', sans-serif`; while (g.measureText(s).width > 560 - (right ? 160 : 0)) g.font = `850 ${size -= 2}px Archivo, 'Noto Sans TC', sans-serif`; g.textAlign = right ? 'right' : 'left'; g.fillText(s, x, h / 2 + 4); }; put(name, 74, 34); put(zh, 66, w - 34, true); });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.72, .2955), new THREE.MeshBasicMaterial({ map: signT, toneMapped: false })); sign.position.set(0, BAY.h + .222, .034); frame.add(sign); box(1.76, .33, .03, M.dark, 0, BAY.h + .222, .015); sign.userData.go = id; hits.push(sign);
  const shutter = new THREE.Mesh(new THREE.PlaneGeometry(BAY.w - .1, BAY.h - .06).translate(0, -(BAY.h - .06) / 2, 0), drawn(new THREE.MeshStandardMaterial({ color: 0x5c6067, roughness: .5, metalness: .4 }), 'float s = wp.y / .085, f = fract(s); col *= .55 + .7 * smoothstep(0., .45, f) * (1. - smoothstep(.8, 1., f)); col *= .9 + .2 * fbm(wp.zy * 5.); rough = .5;', 'bay-shutter', .5)); shutter.position.set(0, BAY.h - .06, -.12); frame.add(shutter); shutter.userData.go = id; hits.push(shutter);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(BAY.w - .1, BAY.h - .06), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); door.position.set(0, BAY.h / 2, -.1); frame.add(door); door.userData.go = id; hits.push(door); // (nothing to see: what a click on the doorway meets)

  frame.updateMatrixWorld(true); G.updateMatrixWorld(true);
  const world = (x, y, z) => [BAY.x - z, y, Z + x], q = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([x, y]) => new V3(...world(x * BAY.w / 2, y * BAY.h, 0))), cam = [0, 1, 2, 3].map(() => new V3()), a = new V3();
  const bay = {
    scene, G, id, ready: false, world, Z, pose: (p, t) => ({ p: world(...p), t: world(...t) }), local: (x, y, z) => [z - Z, y, BAY.x - x],
    /** the part of the picture the doorway takes, or null if it is out of sight: [x, y, w, h] in CSS pixels, from the bottom left */
    window(camera, W, H) {
      if (camera.position.x > BAY.x) return null; q.forEach((p, i) => cam[i].copy(p).applyMatrix4(camera.matrixWorldInverse)); let x0 = 9, x1 = -9, y0 = 9, y1 = -9, any = false; const near = -.06, put = v => { any = true; a.copy(v).applyMatrix4(camera.projectionMatrix); x0 = Math.min(x0, a.x); x1 = Math.max(x1, a.x); y0 = Math.min(y0, a.y); y1 = Math.max(y1, a.y); };
      for (let i = 0; i < 4; i++) { const A = cam[i], B = cam[(i + 1) % 4]; if (A.z < near) put(A); if ((A.z < near) !== (B.z < near)) put(A.clone().lerp(B, (near - A.z) / (B.z - A.z))); } if (!any) return null; x0 = Math.max(-1, x0); x1 = Math.min(1, x1); y0 = Math.max(-1, y0); y1 = Math.min(1, y1); if (x1 <= x0 || y1 <= y0) return null;
      const l = Math.floor((x0 + 1) / 2 * W), b = Math.floor((y0 + 1) / 2 * H); return [l, b, Math.ceil((x1 + 1) / 2 * W) - l, Math.ceil((y1 + 1) / 2 * H) - b];
    },
    /** what shiny things in there reflect */
    mirror(make) { const s = new THREE.Scene(); make(s, (w, h, r, g, b, x, y, z, rx = 0, ry = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide })); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); s.add(o); }); scene.environment = stage.pm.fromScene(s, 0, .1, 200).texture; },
    /** builds the place in small steps while you stand and look round (never while you walk), then rolls the shutter up */
    async open(steps, camera) { for (const _ of steps) { await later(14); while (!stage.calm()) await later(80); } G.updateMatrixWorld(true); await ready(renderer, scene, camera); bay.ready = true; bay.rise = 0; return bay; },
    rise: -1, tick(dt) { if (bay.rise < 0 || bay.rise >= 1) return; bay.rise = Math.min(1, bay.rise + dt / 1.1); const k = bay.rise; shutter.scale.y = 1 - k * k * (3 - 2 * k); if (k === 1) { shutter.visible = false; hits.splice(hits.indexOf(shutter), 1); } },
    unroll() { bay.rise = 1; shutter.visible = false; }, shut() { bay.ready = false; bay.rise = -1; shutter.visible = true; shutter.scale.y = 1; }, // (for the picture of the terrace seen through the corridor's door)
  };
  return bay;
}

/** Numbers that repeat: every rock and leaf lands in the same place each time. */
export const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
/** A chiselled block: a ball pulled towards a box. e: 1 round .. .2 square. */
export function block(w, h, d, e = .45, n = 14, rough = 0, seed = 7) { const g = new THREE.SphereGeometry(1, n * 2, n), p = g.attributes.position, r = seeded(seed * 97 + 13), v = new V3(), pw = x => Math.sign(x) * Math.pow(Math.abs(x), e), ph = r() * 9; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = rough ? 1 + rough * (Math.sin(v.x * 7 + ph) * Math.sin(v.y * 6 + ph * 2) * Math.sin(v.z * 8 + ph * 3)) : 1; p.setXYZ(i, pw(v.x) * w / 2 * k, pw(v.y) * h / 2 * k, pw(v.z) * d / 2 * k); } g.computeVertexNormals(); return g; }
