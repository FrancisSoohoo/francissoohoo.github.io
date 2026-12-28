// A place of its own for each game: a separate scene with its own light, built in small steps while you look at the harbour and
// drawn only while you are in it, so the terrace does not pay for it. You get there by diving into its stage on the table (den.js).
import * as THREE from 'three';
import { ready } from '../js/shaders.js';

const later = ms => new Promise(r => setTimeout(r, ms));
export function makePlace(stage) {
  const scene = new THREE.Scene(), G = new THREE.Group(); scene.add(G);
  const place = {
    scene, G, ready: false,
    /** what shiny things in there reflect */
    mirror(make) { const s = new THREE.Scene(); make(s, (w, h, r, g, b, x, y, z, rx = 0, ry = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide })); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); s.add(o); }); scene.environment = stage.pm.fromScene(s, 0, .1, 200).texture; },
    /** builds it step by step, never while you walk; hurry: you are waiting for it */
    open(build, camera) { return place.opening ||= (async () => { const steps = build(); let v; for (;;) { const s = steps.next(v); if (s.done) break; v = s.value?.then ? await s.value : undefined; if (!place.hurry) { await later(14); while (!stage.calm() && !place.hurry) await later(80); } } G.updateMatrixWorld(true); await ready(stage.renderer, scene, camera); place.ready = true; return place; })().catch(e => { place.opening = null; throw e; }); },
  };
  return place;
}

/** Numbers that repeat: every rock and leaf lands in the same place each time. */
export const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
/** A chiselled block: a ball pulled towards a box. e: 1 round .. .2 square. (a zero that is not quite zero would be pulled out too, and leave a slit down the seam) */
export function block(w, h, d, e = .45, n = 14, rough = 0, seed = 7) { const V3 = THREE.Vector3, g = new THREE.SphereGeometry(1, n * 2, n), p = g.attributes.position, r = seeded(seed * 97 + 13), v = new V3(), pw = x => (Math.abs(x) < 1e-6 ? 0 : Math.sign(x) * Math.pow(Math.abs(x), e)), ph = r() * 9; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = rough ? 1 + rough * (Math.sin(v.x * 7 + ph) * Math.sin(v.y * 6 + ph * 2) * Math.sin(v.z * 8 + ph * 3)) : 1; p.setXYZ(i, pw(v.x) * w / 2 * k, pw(v.y) * h / 2 * k, pw(v.z) * d / 2 * k); } g.computeVertexNormals(); return g; }
/** A rock with edges: a ball pushed in by flat planes, then roughened. */
export function rock(w, h, d, seed = 1, cuts = 9, n = 20) { const V3 = THREE.Vector3, g = new THREE.SphereGeometry(1, n * 2, n), p = g.attributes.position, r = seeded(seed * 131 + 17), v = new V3(), N = Array.from({ length: cuts }, () => [new V3(r() * 2 - 1, r() * 1.6 - .6, r() * 2 - 1).normalize(), .5 + r() * .34]); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [q, k] of N) { const a = v.dot(q); if (a > k) v.addScaledVector(q, (k - a) * .92); } const f = 1 + .035 * Math.sin(v.x * 13 + seed) * Math.sin(v.y * 15) * Math.sin(v.z * 12 + seed); p.setXYZ(i, v.x * w / 2 * f, v.y * h / 2 * f, v.z * d / 2 * f); } g.computeVertexNormals(); return g; }
