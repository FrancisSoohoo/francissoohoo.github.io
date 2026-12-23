// The look of Year 1 in three dimensions: paper, ink, 45-degree halftone dots and one yellow.
// print() is a lit material whose shade is printed as dots. Build gathers boxes, cylinders and their ink outlines and
// joins them, so a wall of tools costs the graphics card a handful of draws. Units are millimetres.
import * as THREE from 'three';
import { pen } from '../js/next.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

export const PAPER = 0xF2F2EE, INK = 0x111111, GREY = 0x47473F, MID = 0x8C8C83, RULE = 0xC4C4BB, PALE = 0xE4E4DD, ZINC = 0xE3B505, OAK = 0xEBDDB4;
// Colours stay as they are on the page (no conversion to linear light), so lines and dots blend the way they do in Year 1's drawings.
export const raw = hex => new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace);

// shared by every material: dot size in pixels, and night (0 = printed on paper, 1 = the negative: lights off)
export const U = { uDot: { value: 5 }, uNight: { value: 0 }, uInk: { value: raw(INK) }, uPaper: { value: raw(PAPER) } };

const HEAD = /* glsl */`
uniform float uDot, uNight, uAmb, uGlow; uniform vec3 uInk, uPaper;
float dots(float tone) {
  vec2 p = gl_FragCoord.xy / uDot, q = vec2(p.x - p.y, p.x + p.y) * 0.70710678, f = fract(q) - 0.5;
  float r = sqrt(tone) * 0.62;
  return (1.0 - smoothstep(r - 0.09, r + 0.09, length(f))) * step(0.02, tone);
}
vec3 negative(vec3 c) {
  float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b));
  return mix(mix(uPaper, uInk * 1.35, smoothstep(0.05, 0.92, dot(c, vec3(0.3, 0.59, 0.11)))), c, smoothstep(0.3, 0.55, hi - lo));
}
`;
const BODY = /* glsl */`
  vec3 lit = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) / max(diffuseColor.rgb, vec3(0.002));
  float level = clamp(uAmb + (1.0 - uAmb) * dot(lit, vec3(0.3333)), 0.0, 1.0);
  float tone = clamp((0.93 - level) * 1.15, 0.0, 0.8);
  vec3 day = mix(diffuseColor.rgb, uInk, dots(tone));
  vec3 neg = negative(diffuseColor.rgb);
  neg = mix(neg, mix(neg, uPaper, 0.42), dots(clamp((level - 0.55) * 0.55, 0.0, 0.4)));
  outgoingLight = mix(mix(day, neg, uNight), diffuseColor.rgb, uGlow * uNight) + totalEmissiveRadiance;
`;
const cache = new Map();
export function print(color = PAPER, o = {}) {
  const { amb = 0.3, glow = 0, own = false, ...rest } = o;
  const id = own || rest.map ? null : JSON.stringify([color, amb, glow, rest]);
  if (id && cache.has(id)) return cache.get(id);
  const m = new THREE.MeshLambertMaterial({ color: raw(color), polygonOffset: true, polygonOffsetFactor: 1.2, polygonOffsetUnits: 2, ...rest });
  m.userData.u = { uAmb: { value: amb }, uGlow: { value: glow } }; m.userData.k = [amb, glow, !rest.map && !own && !rest.side && !rest.transparent];
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, m.userData.u);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <opaque_fragment>', BODY + '\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'print';
  if (id) cache.set(id, m);
  return m;
}
// plain surfaces are all drawn by one material: colour, brightness and glow travel with the corners, so a whole bay is one draw
const BULK = print(0xffffff, { own: true, vertexColors: true }); { const f = BULK.onBeforeCompile; BULK.onBeforeCompile = s => { f(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aK; varying vec2 vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = aK;'); s.fragmentShader = s.fragmentShader.replace('uNight, uAmb, uGlow;', 'uNight; varying vec2 vK;\n#define uAmb vK.x\n#define uGlow vK.y\n'); }; BULK.customProgramCacheKey = () => 'print-one'; }
export const flat = (color, o = {}) => new THREE.MeshBasicMaterial({ color: raw(color), ...o });

/* ---------- ink lines ---------- */
const inks = []; let sized = null; // the size of the picture, so a pen made later than the first frame knows it too
export function ink(width = 1.6, color = INK, o = {}) {
  const m = new LineMaterial({ color: raw(color), linewidth: width, fog: true, ...o });
  m.userData = { day: raw(color), flip: color !== ZINC, w: width }; inks.push(m); if (sized) fit(m); return m;
}
export const LINE = ink(1.7), FINE = ink(1.05), SOFT = ink(1, MID), HAIR = ink(0.8, RULE), DASH = ink(1.1, 0x6E6E66, { dashed: true, dashSize: 42, gapSize: 26 });
const PAPER_C = raw(PAPER);
export function setNight(k) { U.uNight.value = k; for (const m of inks) if (m.userData.flip) m.color.copy(m.userData.day).lerp(PAPER_C, k * (m.userData.day.r > .5 ? .35 : 1)); }
const fit = m => { m.resolution.set(sized[0], sized[1]); m.linewidth = m.userData.w * Math.min(1.15, Math.max(.72, sized[1] / 900)); };
export function sizeInk(w, h, dpr) { sized = [w, h]; inks.forEach(fit); U.uDot.value = Math.max(3.2, 4.5 * dpr); }

const edgeCache = new WeakMap();
function edgePts(geo, thr) { let e = edgeCache.get(geo); if (!e || e.thr !== thr) edgeCache.set(geo, e = { thr, a: new THREE.EdgesGeometry(geo, thr).attributes.position.array }); return e.a; }
export function lineObj(pts, mat) { const l = new LineSegments2(new LineSegmentsGeometry().setPositions(pts), mat); if (mat.dashed) l.computeLineDistances(); l.raycast = () => {}; l.userData.ink = true; return l; }

/* ---------- builder ---------- */
const v = new THREE.Vector3(), E = new THREE.Euler(), Q = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1);
const mat4 = (p, r) => new THREE.Matrix4().compose(new THREE.Vector3(...p), Q.setFromEuler(E.set(...(r || [0, 0, 0]))), ONE);
const geoCache = new Map(), geo = (k, f) => { let g = geoCache.get(k); if (!g) geoCache.set(k, g = f()); return g; };
export const boxGeo = (w, h, d) => geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
export const cylGeo = (a, b, h, n = 20, open = false) => geo(`c${a},${b},${h},${n},${open}`, () => new THREE.CylinderGeometry(a, b, h, n, 1, open));
export const shape = pts => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; };
export const ext = (s, depth, o = {}) => { const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 14, ...o }); g.translate(0, 0, -depth / 2); return g; };

// o: r rotation, line (material or 0 for none), thr crease angle for outlines, cast / recv shadows, mat a ready material, plus print() options in m
export class Build {
  constructor(zone = 0) { this.zone = zone; this.sets = new Map(); this.lines = new Map(); this.M = new THREE.Matrix4(); this.line = LINE; this.cast = true; }
  at(p, r, fn, s = 1) { const keep = this.M; this.M = keep.clone().multiply(mat4(p, r)); if (s !== 1) this.M.scale(new THREE.Vector3(s, s, s)); fn(this); this.M = keep; return this; }
  key(z) { return this.zone ? Math.floor(z / this.zone) : 0; }
  geo(g, p, color, o = {}) {
    const M = this.M.clone().multiply(mat4(p, o.r)), m = o.mat || print(color, o.m), z = this.key(M.elements[14]), cast = o.cast ?? this.cast, recv = o.recv !== false;
    const one = m.userData.k?.[2], id = (one ? 'one' : m.uuid) + z + cast + recv; let s = this.sets.get(id); if (!s) this.sets.set(id, s = { m: one ? BULK : m, z, one, cast, recv, list: [] }); s.list.push([g, M, m]);
    const lm = o.line === undefined ? this.line : o.line && this.only || o.line;
    if (lm) { const a = edgePts(g, o.thr ?? 28), out = this.bin(lm, z); for (let i = 0; i < a.length; i += 3) { v.set(a[i], a[i + 1], a[i + 2]).applyMatrix4(M); out.push(v.x, v.y, v.z); } }
    return this;
  }
  box(w, h, d, x, y, z, color = PAPER, o) { return this.geo(boxGeo(w, h, d), [x, y, z], color, o); }
  cyl(r1, r2, h, x, y, z, color = PAPER, o = {}) { return this.geo(cylGeo(r1, r2, h, o.n || 20, !!o.open), [x, y, z], color, o); }
  // axis along x or z
  rod(r, L, x, y, z, color = PAPER, o = {}) { return this.geo(cylGeo(r, r, L, o.n || 14), [x, y, z], color, { ...o, r: o.axis === 'x' ? [0, 0, Math.PI / 2] : o.axis === 'z' ? [Math.PI / 2, 0, 0] : o.r }); }
  ball(r, x, y, z, color = PAPER, o = {}) { return this.geo(geo(`s${r}`, () => new THREE.SphereGeometry(r, 20, 14)), [x, y, z], color, { line: 0, ...o }); }
  card(w, h, x, y, z, color = PAPER, o = {}) { return this.geo(geo(`p${w},${h}`, () => new THREE.PlaneGeometry(w, h)), [x, y, z], color, { cast: false, ...o }); }
  // a picture or a sign: a flat sheet with a canvas on it
  sign(tex, w, h, x, y, z, o = {}) { return this.card(w, h, x, y, z, 0xffffff, { mat: print(0xffffff, { map: tex, amb: 0.55, ...o.m }), line: 0, ...o }); }
  // loose ink: [x,y,z, x,y,z, ...] one long stroke
  stroke(pts, m = this.line, shut = false) {
    const p = []; for (let i = 0; i < pts.length; i += 3) p.push(new THREE.Vector3(pts[i], pts[i + 1], pts[i + 2]).applyMatrix4(this.M)); if (shut) p.push(p[0]);
    const out = this.bin(m, this.key(p[0].z)); for (let i = 1; i < p.length; i++) out.push(p[i - 1].x, p[i - 1].y, p[i - 1].z, p[i].x, p[i].y, p[i].z); return this;
  }
  ring(r, x, y, z, m = this.line, n = 40, ax = 'z') { const a = []; for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 2, c = Math.cos(t) * r, s = Math.sin(t) * r; a.push(...(ax === 'z' ? [x + c, y + s, z] : ax === 'y' ? [x + c, y, z + s] : [x, y + c, z + s])); } return this.stroke(a, m); }
  bin(m, z) { const id = m.uuid + z; let s = this.lines.get(id); if (!s) this.lines.set(id, s = Object.assign([], { m, z })); return s; }
  done(parent) { return whole(this.steps(parent)); }
  *steps(parent = new THREE.Group()) { // the same a little at a time, for what is built while somebody is looking
    const far = (o, z) => { if (this.zone) o.userData.far = z * this.zone + this.zone; return o; };
    for (const s of this.sets.values()) { const me = new THREE.Mesh(yield* join(s.list, s.one), s.m); me.castShadow = s.cast; me.receiveShadow = s.recv; parent.add(far(me, s.z)); yield; }
    for (const l of this.lines.values()) if (l.length) { parent.add(far(lineObj(l, l.m), l.z)); yield; }
    this.sets.clear(); this.lines.clear(); return parent;
  }
}
export function whole(steps) { let r; do r = steps.next(); while (!r.done); return r.value; } // all the steps at once
function* join(list, one) {
  let nv = 0, ni = 0; for (const [g] of list) { nv += g.attributes.position.count; ni += (g.index || g.attributes.position).count; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), T = new Float32Array(nv * 2), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), n3 = new THREE.Matrix3(), C = one && new Float32Array(nv * 3), K = one && new Float32Array(nv * 2); let a = 0, b = 0, far = 0;
  for (const [g, M, mt] of list) {
    const p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv, x = g.index, c = (x || p).count; n3.getNormalMatrix(M);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M).toArray(P, (a + i) * 3); v.fromBufferAttribute(n, i).applyMatrix3(n3).normalize().toArray(N, (a + i) * 3); if (t) { T[(a + i) * 2] = t.getX(i); T[(a + i) * 2 + 1] = t.getY(i); } if (one) { g.attributes.color ? C.set([g.attributes.color.getX(i), g.attributes.color.getY(i), g.attributes.color.getZ(i)], (a + i) * 3) : mt.color.toArray(C, (a + i) * 3); K[(a + i) * 2] = mt.userData.k[0]; K[(a + i) * 2 + 1] = mt.userData.k[1]; } }
    for (let i = 0; i < c; i++) I[b + i] = a + (x ? x.getX(i) : i);
    a += p.count; b += c; if ((far += p.count) > 4000) { far = 0; yield; }
  }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setAttribute('uv', new THREE.BufferAttribute(T, 2)); out.setIndex(new THREE.BufferAttribute(I, 1)); if (one) { out.setAttribute('color', new THREE.BufferAttribute(C, 3)); out.setAttribute('aK', new THREE.BufferAttribute(K, 2)); } return out;
}
// one moving thing, built with a Build of its own
export function thing(fn, parent, only) { const b = new Build(); if (only) b.line = b.only = only; fn(b); const g = b.done(); parent?.add(g); return g; }

/* ---------- print on canvas ---------- */
export const SANS = '"Archivo","Noto Sans TC",sans-serif', MONO = '"JetBrains Mono",monospace', SEAL = '"Noto Serif TC","Noto Sans TC",serif';
let aniso = 4; export const setAniso = a => { aniso = a; };
export function paint(w, h, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = pen(c, o.plain); g.fillStyle = o.bg || '#F2F2EE'; if (o.bg !== 'none') g.fillRect(0, 0, w, h);
  g.fillStyle = g.strokeStyle = '#111'; g.textBaseline = 'alphabetic'; draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = aniso; t.userData = { g, redraw(fn) { fn(g, w, h); t.needsUpdate = true; } }; return t;
}
// text in the page's own type: size px, weight, wide = Archivo's width axis; squeezed to max if it would not fit. Returns its width
export function write(g, s, x, y, size, o = {}) {
  const { w = 700, wide = 'condensed', max = 0, align = 'left', color = '#111', font = SANS, track = 0 } = o;
  g.save(); g.fillStyle = color; g.textAlign = align; g.font = `${w} ${size}px ${font}`; if ('fontStretch' in g) g.fontStretch = wide; if ('letterSpacing' in g) g.letterSpacing = track + 'px';
  let k = 1; const m = g.measureText(s).width; if (max && m > max) k = max / m; g.translate(x, y); g.scale(k, 1); g.fillText(s, 0, 0); g.restore(); return m * k;
}
export function dotsOn(g, x, y, w, h, tone = i => .3, step = 9, color = '#111') { // a halftone patch: tone(0..1 down)
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = color; const s = step * .7071;
  for (let j = 0, yy = y; yy < y + h + s; j++, yy += s) for (let xx = x + (j % 2 ? s : 0); xx < x + w + s; xx += s * 2) { const r = Math.sqrt(Math.max(0, tone((yy - y) / h, (xx - x) / w))) * step * .62; if (r > .3) { g.beginPath(); g.arc(xx, yy, r, 0, 7); g.fill(); } }
  g.restore();
}
