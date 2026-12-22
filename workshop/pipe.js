// A tall glass pipe that fills up with stress: blue at the bottom, red at the limit. Reads from across the room.
// On top, if asked for, a warning triangle that lights up red.
import * as THREE from 'three';
import { thing, print, paint, write, ext, shape, raw, LINE, FINE, PAPER, INK, GREY, RULE, ZINC, MONO } from './look.js';
import { clamp, reduced } from '../js/util.js';

export const RED = 0xE11919, BANDS = ['#1E3CC8', '#0072E4', '#00AAFF', '#14B98A', '#28C850', '#93D028', '#FFD700', '#F88A0C', '#E11919'];
export const bandAt = v => BANDS[clamp(Math.floor(v * 9), 0, 8)];
let ramp = null; // blue to red up to the limit (at 1/top of the height), red above it
/* o: x, z, ry, y (where it stands), h (length of the glass), r, max (value at the top), limit, step, unit, name [en, zh], warn */
export function buildPipe(ws, o) {
  const { x, z, y = 0, ry = 0, h = 1500, r = 62, max, limit, step, unit = 'MPa', name, warn = false } = o, G = new THREE.Group(), y0 = o.foot ?? 180, k = h / max; G.position.set(x, y, z); G.rotation.y = ry; ws.scene.add(G);
  const W = 330, sc = paint(W * 2, h * 2 + 80, (g, w) => { const Y = v => h * 2 + 40 - v * k * 2; for (let v = 0; v <= max; v += step / 5) { const big = Math.round(v / (step / 5)) % 5 === 0; g.fillRect(w / 2 + r * 2 + 14, Y(v) - (big ? 4 : 2), big ? 54 : 30, big ? 8 : 4); if (big && Math.abs(v - limit) > step * .34) write(g, String(v), w / 2 + r * 2 + 80, Y(v) + 18, 52, { w: 700, font: MONO }); } if (o.lim === '') { write(g, String(limit), w / 2 + r * 2 + 80, Y(limit) + 18, 52, { w: 700, font: MONO }); return; } g.fillStyle = '#E11919'; g.fillRect(0, Y(limit) - 6, w, 12); g.fillStyle = '#E11919'; g.fillRect(0, Y(limit) - 74, 150, 62); write(g, o.lim || 'LIMIT', 75, Y(limit) - 26, 46, { w: 900, wide: 'condensed', align: 'center', color: '#F2F2EE', max: 136 }); write(g, String(limit), w / 2 + r * 2 + 80, Y(limit) - 18, 52, { w: 900, font: MONO, color: '#E11919' }); });
  thing(b => {
    b.box(W + 40, 60, 260, 0, 30, 0, INK); b.box(120, y0 - 60, 60, 0, 60 + (y0 - 60) / 2, -60, GREY, { line: FINE }); b.box(W + 26, h + 66, 26, 0, y0 + h / 2, -r - 24, INK); b.sign(sc, W, h + 40, 0, y0 + h / 2, -r - 10, { m: { amb: .85, glow: 1 } });
    for (const v of [y0 - 14, y0 + h + 14]) b.cyl(r + 16, r + 16, 34, 0, v, 0, ZINC, { n: 30, m: { amb: .5, glow: 1 }, line: FINE });
    if (name) { const t = paint(W * 2 + 80, 170, g => { g.fillStyle = '#111'; g.fillRect(0, 0, W * 2 + 80, 170); write(g, name[0], (W * 2 + 80) / 2, 76, 70, { w: 900, wide: 'extra-condensed', align: 'center', color: '#F2F2EE', max: W * 2 }); write(g, `${name[1]} · ${unit}`, (W * 2 + 80) / 2, 146, 48, { w: 800, align: 'center', color: '#E3B505' }); }); b.sign(t, W + 40, 85, 0, y0 + h + 82, -r - 8, { m: { amb: 1, glow: 1 } }); b.box(W + 40, 90, 20, 0, y0 + h + 82, -r - 20, INK, { line: FINE }); }
  }, G);
  const top = max / limit; ramp ||= {}; const rt = ramp[top.toFixed(2)] ||= paint(8, 512, (g, w, H) => { for (let i = 0; i < H; i++) { g.fillStyle = bandAt((1 - i / H) * top); g.fillRect(0, i, w, 1); } });
  const map = rt.clone(); map.needsUpdate = true; const liq = new THREE.Mesh(new THREE.CylinderGeometry(r - 10, r - 10, 1, 24, 1).translate(0, .5, 0), new THREE.MeshBasicMaterial({ map })), lid = new THREE.Mesh(new THREE.CircleGeometry(r - 10, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: raw(ZINC) })); liq.position.y = y0; for (const m of [liq, lid]) { m.raycast = () => { }; G.add(m); }
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 28, 1, true), new THREE.MeshBasicMaterial({ color: raw(0xDDE6EA), transparent: true, opacity: .22, depthWrite: false })); glass.position.y = y0 + h / 2; glass.raycast = () => { }; G.add(glass); thing(b => { for (const a of [.5, Math.PI - .5]) b.stroke([Math.cos(a) * r, y0, Math.sin(a) * r, Math.cos(a) * r, y0 + h, Math.sin(a) * r], LINE); b.stroke([-r * .5, y0 + 90, r * .8, -r * .5, y0 + h - 160, r * .8], FINE); }, G);
  ws.solid([x, y + (y0 + h) / 2, z], [W / 2 + 13, (y0 + h) / 2, 80], { r: [0, ry, 0] });
  const lamp = warn ? buildWarning(G, [0, y0 + h + 290, -r - 14], 300) : null;
  let level = 0, to = 0, t = 0; const put = () => { const v = clamp(level, .004, 1); liq.scale.y = v * h; map.repeat.y = v; lid.position.y = y0 + v * h + .5; lid.material.color.set(bandAt(v * top)); lid.material.color.convertLinearToSRGB(); }; put();
  return { G, lamp, get level() { return level * max; },
    set(v) { to = clamp(v / max, 0, 1); }, // a little inertia, like liquid
    step(dt) { t += dt; const l = lamp?.step(dt); if (Math.abs(to - level) < .0008) { if (level !== to) { level = to; put(); return true; } return !!l; } level += (to - level) * (1 - Math.exp(-dt * 14)); put(); return true; } };
}
// a red warning triangle: dark when all is well, shining when it is not
export function buildWarning(parent, at, size = 300) {
  const g = new THREE.Group(); g.position.set(...at); parent.add(g); const s = size, H = s * .87, tri = k => shape([[-s / 2 * k, -H / 3 * k], [s / 2 * k, -H / 3 * k], [0, H * 2 / 3 * k]]), mat = new THREE.MeshBasicMaterial({ color: raw(RULE) });
  thing(b => { b.geo(ext(tri(1.12), s * .1), [0, 0, 0], INK, { line: LINE }); }, g); const f = new THREE.Mesh(new THREE.ShapeGeometry(tri(.94)), mat); f.position.z = s * .052; f.raycast = () => { }; g.add(f); const ex = new THREE.Mesh(new THREE.PlaneGeometry(s * .3, s * .58), new THREE.MeshBasicMaterial({ transparent: true, map: paint(150, 290, c => { c.fillStyle = '#F2F2EE'; c.beginPath(); c.moveTo(48, 10); c.lineTo(102, 10); c.lineTo(90, 192); c.lineTo(60, 192); c.fill(); c.beginPath(); c.arc(75, 244, 29, 0, 7); c.fill(); }, { bg: 'none' }) })); ex.position.set(0, s * .02, s * .056); ex.raycast = () => { }; g.add(ex);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(s * 3, s * 3), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, color: raw(RED), map: glow() })); halo.position.z = s * .04; halo.raycast = () => { }; g.add(halo); const off = raw(RULE), on = raw(RED); let lit = false, k = 0, t = 0;
  return { g, set(v) { if (v !== lit) { lit = v; t = 0; } }, get lit() { return lit; }, step(dt) { if (!lit && k === 0) return false; t += dt; const want = lit ? reduced ? 1 : .72 + .28 * Math.cos(t * 6.5) : 0, was = k; k = lit || k > .02 ? k + (want - k) * (1 - Math.exp(-dt * 16)) : 0; mat.color.lerpColors(off, on, Math.min(1, k * 1.25)); halo.material.opacity = k * .5; return Math.abs(k - was) > 1e-4 || lit && !reduced; } };
}
let G1 = null; const glow = () => { if (G1) return G1; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return G1 = new THREE.CanvasTexture(c); };
// for the desks: a slider that runs along a groove. get() and set(k) with k from 0 to 1
export function slider(P, [x0, x1], b, o) {
  const g = P.put(new THREE.Group(), 0, b); thing(q => { q.box(x1 - x0 + 34, 6, 16, (x0 + x1) / 2, 3, 0, INK, { line: FINE }); for (let i = 0; i <= 10; i++) q.box(2.4, 1.4, i % 5 ? 10 : 18, x0 + (x1 - x0) * i / 10, 1, -20, INK, { line: 0 }); }, g); const kn = thing(q => { q.box(32, 30, 46, 0, 18, 0, ZINC, { m: { amb: .5, glow: 1 } }); q.box(5, 2, 40, 0, 34, 0, INK, { line: 0 }); }, g);
  const put = () => { kn.position.x = x0 + (x1 - x0) * o.get(); }, pl = new THREE.Plane(), n = new THREE.Vector3(), p = new THREE.Vector3(), use = ray => { P.top.updateWorldMatrix(true, false); n.set(0, 1, 0).transformDirection(P.top.matrixWorld); pl.setFromNormalAndCoplanarPoint(n, p.set(0, 50, b).applyMatrix4(P.top.matrixWorld)); if (ray.intersectPlane(pl, p)) { const k = clamp((P.local(p).x - x0) / (x1 - x0), 0, 1); if (Math.abs(k - o.get()) > .002) { o.set(k); put(); } } };
  put(); P.control([x0 - 26, x1 + 26, b - 34, b + 34], null, { hint: o.hint, hold: true, down: h => use({ intersectPlane: (_, v) => v.copy(h.point) }), paint: use, up: () => o.done?.() }); return { put };
}
