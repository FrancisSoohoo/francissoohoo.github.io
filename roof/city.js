// The harbour at dusk, all on a sphere round the camera (one draw call). The view is a photograph of the real place: Hong
// Kong Island from Tsim Sha Tsui, by Diliff (CC BY-SA 3.0, Wikimedia Commons). The sky above it, the water below it and the
// evening's mood are worked out here. Until the photograph is there, or if it does not come, a drawn skyline stands in.
// Every tower belongs to one of the 88 keys of the piano, low notes on the left: note(k) lights its windows floor by floor,
// hold(k) leaves them on for good.
import * as THREE from 'three';
import { pen } from '../js/next.js';
import { picture } from '../js/picture.js';

const PHOTO = w => new URL(`../assets/harbour/harbour-${w}.jpg`, import.meta.url).href;
const SPAN = 2.72, TURN = -.26, TALL = SPAN / (3840 / 635), QUAY = .822; // the photograph: how far round it goes, where its middle is, how high it is (tangent), and how far down the far shore lies
/** Where sky ends and buildings or hills begin, for every column of the photograph (0 at the far shore, 1 at its top). */
function skyline(img, upright) {
  const w = 1024, h = 170, c = document.createElement('canvas'); c.width = w; c.height = h; const g = pen(c, true); if (!upright) { g.translate(0, h); g.scale(1, -1); } g.drawImage(img, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, q = Math.round(h * QUAY), top = new Float32Array(w), at = (x, y) => { const i = (y * w + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
  for (let x = 0; x < w; x++) { let m = at(x, 2), y = 4; for (; y < q - 3; y++) { const p = at(x, y), far = Math.abs(p[0] - m[0]) + Math.abs(p[1] - m[1]) + Math.abs(p[2] - m[2]); if (far > 34) break; m = m.map((v, i) => v + (p[i] - v) * .4); } top[x] = Math.min(1 - y / q, x < w * .925 ? 1 : .11); } // (past the last towers the evening clouds are no buildings)
  const out = new Uint8Array(w * 4); for (let x = 0; x < w; x++) { const s = [-2, -1, 0, 1, 2].map(k => top[Math.min(w - 1, Math.max(0, x + k))]).sort((a, b) => a - b); out[x * 4] = s[2] * 255; out[x * 4 + 3] = 255; } return out;
}

const KEYS = 88, W = 4096, H = 640, ARC = 2.7, LOW = -0.045, HIGH = 0.27, SHORE = -0.026; // the picture covers ARC radians across, LOW..HIGH (tangent) in height
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

function paint() { // red: windows that are always lit, green: every window, blue: which key the tower belongs to, alpha: the tower itself
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = pen(c, true), r = seeded(2027), base = Math.round(H * (1 - (SHORE - LOW) / (HIGH - LOW))) + 2;
  const id = x => Math.round(Math.min(KEYS - 1, Math.max(0, x / W * KEYS)) * 2.9);
  const tower = (x, w, h, sg, lit, far, top) => {
    const b = id(x + w / 2), y = base - h; g.fillStyle = `rgb(0,0,${b})`; g.fillRect(x, y, w, h + 4);
    if (top === 1) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + w / 2, y - w * .55); g.lineTo(x + w, y); g.fill(); } else if (top === 2) { g.fillRect(x + w * .2, y - w * .3, w * .6, w * .3); g.fillRect(x + w / 2 - 1, y - w * .95, 2, w * .7); } else if (top === 3) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y - w * .8); g.lineTo(x + w, y); g.fill(); } else if (top === 4) { g.beginPath(); g.ellipse(x + w / 2, y, w / 2, w * .5, 0, Math.PI, 0); g.fill(); }
    const gx = sg * 1.7, gy = sg * 1.85, n = Math.max(1, Math.floor((w - sg * .8) / gx)), m = (w - n * gx + gx - sg) / 2;
    for (let yy = y + sg * .9; yy < base - sg; yy += gy) for (let i = 0; i < n; i++) { const on = r() < lit, k = .35 + r() * .65; g.fillStyle = `rgb(${on ? Math.round((far ? 120 : 175) * k) : 0},${Math.round(255 * (.45 + .55 * r()))},${b})`; g.fillRect(x + m + i * gx, yy, sg, sg * 1.1); }
    if (r() < .42) { g.fillStyle = `rgb(${far ? 120 : 190},120,${b})`; g.fillRect(x, y - 1, w, 2.4); }
  };
  for (let x = -10; x < W;) { const w = 24 + r() * 34, mid = Math.exp(-(((x / W - .52) / .2) ** 2)) + .75 * Math.exp(-(((x / W - .2) / .12) ** 2)) + .5 * Math.exp(-(((x / W - .84) / .1) ** 2)); tower(x, w, 60 + r() * 90 + mid * (80 + r() * 190), 3, .2, true, r() < .3 ? 1 + Math.floor(r() * 4) : 0); x += w * (.72 + r() * .5); }
  for (let x = -20; x < W;) { const w = 40 + r() * 62, mid = Math.exp(-(((x / W - .5) / .24) ** 2)); tower(x, w, 34 + r() * 70 + mid * r() * 150, 4.4, .3, false, r() < .22 ? 1 + Math.floor(r() * 4) : 0); x += w + (r() < .35 ? 6 + r() * 30 : 2); }
  // two that everybody knows the shape of: one very tall with a crown, one with a big cross-braced front
  tower(W * .545, 74, 470, 4, .34, false, 0); g.fillStyle = `rgb(150,200,${id(W * .553)})`; for (let i = 0; i < 9; i++) g.fillRect(W * .545 + 4 + i * 8, base - 470 - 26 + Math.abs(i - 4) * 5, 4, 28);
  tower(W * .425, 66, 372, 4, .28, false, 3); g.strokeStyle = `rgb(190,235,${id(W * .433)})`; g.lineWidth = 2.4; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(W * .425, base - i * 92); g.lineTo(W * .425 + 66, base - 92 - i * 92); g.moveTo(W * .425 + 66, base - i * 92); g.lineTo(W * .425, base - 92 - i * 92); g.stroke(); }
  g.fillStyle = `rgb(150,120,0)`; for (let i = 0; i < 420; i++) { const x = r() * W; g.fillStyle = `rgb(${120 + r() * 120},150,${id(x)})`; g.fillRect(x, base - 3 + r() * 3, 3, 3); } // lamps along the water
  return c;
}

export function makeCity(renderer) {
  const map = new THREE.CanvasTexture(paint()); map.colorSpace = THREE.NoColorSpace; map.wrapS = THREE.MirroredRepeatWrapping; map.anisotropy = renderer.capabilities.getMaxAnisotropy(); map.premultiplyAlpha = false;
  const data = new Uint8Array(KEYS * 4), tE = new THREE.DataTexture(data, KEYS, 1); tE.magFilter = THREE.LinearFilter; tE.minFilter = THREE.LinearFilter; tE.needsUpdate = true;
  const u = { tC: { value: map }, tE: { value: tE }, t: { value: 0 }, dim: { value: 1 }, sun: { value: 1 }, moon: { value: .55 }, tP: { value: null }, tS: { value: null }, real: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: u, toneMapped: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform sampler2D tC, tE, tP, tS; uniform float t, dim, sun, moon, real; varying vec3 vD;
      const float ARC = ${ARC.toFixed(3)}, LOW = ${LOW.toFixed(3)}, HIGH = ${HIGH.toFixed(3)}, SHORE = ${SHORE.toFixed(3)}, SEA = -0.017;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      vec3 hue(float k) { return k < 0.33 ? mix(vec3(1.0, 0.28, 0.24), vec3(1.0, 0.62, 0.2), k * 3.0) : k < 0.66 ? mix(vec3(1.0, 0.62, 0.2), vec3(0.25, 0.95, 0.75), (k - 0.33) * 3.0) : mix(vec3(0.25, 0.95, 0.75), vec3(0.62, 0.5, 1.0), (k - 0.66) * 3.0); }
      vec3 sky(float a, float h) {
        float w = exp(-pow((a - 0.55) / 0.9, 2.0)) * sun; // the last of the sun, a little to the right
        vec3 c = mix(mix(vec3(0.42, 0.2, 0.3), vec3(1.0, 0.5, 0.26), w), vec3(0.2, 0.13, 0.32), smoothstep(0.0, 0.2, h)); c = mix(c, vec3(0.045, 0.06, 0.17), smoothstep(0.12, 0.62, h)); c = mix(c, vec3(0.015, 0.022, 0.07), smoothstep(0.55, 1.4, h));
        vec2 q = vec2(a * 2.2 + t * 0.002, h * 9.0); float n = noise(q * 1.7) * 0.55 + noise(q * 4.1 + 7.0) * 0.3 + noise(q * 9.0) * 0.15; float cl = smoothstep(0.5, 0.8, n) * smoothstep(0.03, 0.2, h) * smoothstep(1.1, 0.3, h);
        c = mix(c, mix(vec3(0.2, 0.12, 0.25), vec3(0.95, 0.42, 0.3), w * exp(-h * 4.0)), cl * 0.55);
        vec2 s = vec2(a * 90.0, h * 90.0), si = floor(s); float st = hash(si); c += step(0.985, st) * smoothstep(0.12, 0.0, length(fract(s) - 0.5)) * smoothstep(0.35, 0.9, h) * (0.5 + 0.5 * sin(t * (1.0 + st * 3.0) + st * 90.0)) * 0.9;
        vec2 m = vec2(a + 0.355, h - 0.222) / vec2(1.0, 1.0); float md = length(m), disc = smoothstep(0.0335, 0.0315, md), sea = noise(m * 95.0 + 4.0) * 0.6 + noise(m * 210.0) * 0.4; // (and its seas)
        c = mix(c, vec3(0.98, 0.95, 0.86) * (0.78 + 0.3 * smoothstep(0.35, 0.65, sea)) * (0.55 + 0.45 * moon), disc * (1.0 - 0.45 * cl)); c += vec3(0.62, 0.66, 0.86) * (exp(-md * 26.0) * 0.5 + exp(-md * 6.0) * 0.16) * moon * (1.0 - disc);
        return c; }
      vec3 city(float a, float h, vec3 back, float soft) {
        float x = a / ARC + 0.5, y = (h - LOW) / (HIGH - LOW); if (x < 0.0 || x > 1.0) x = abs(fract(x * 0.5) * 2.0 - 1.0);
        if (y > 1.0) return back;
        vec4 c = texture2D(tC, vec2(x, clamp(y, 0.0, 1.0)), soft); float k = clamp(c.b * 255.0 / 2.9 / 87.0, 0.0, 1.0); if (c.a < 0.5) k = clamp(x, 0.0, 1.0);
        vec4 e = texture2D(tE, vec2((k * 87.0 + 0.5) / 88.0, 0.5)); float up = clamp((h - 0.0) / 0.2, 0.0, 1.0), on = smoothstep(up - 0.04, up + 0.02, e.r * 1.12), keep = smoothstep(up - 0.02, up + 0.02, e.g * 1.2);
        vec3 body = mix(vec3(0.035, 0.035, 0.075), back * 0.42, 0.35 + 0.3 * up); vec3 lamp = vec3(1.0, 0.72, 0.42);
        vec3 o = body + lamp * c.r * mix(0.95, 1.5, step(0.5, soft)) * dim + hue(k) * c.g * on * (0.35 + 0.9 * e.r) + mix(lamp, hue(k), 0.35) * c.g * keep * 0.75;
        vec3 air = back + hue(clamp(x, 0.0, 1.0)) * e.r * exp(-max(0.0, h) * 9.0) * 0.16; // the glow over a tower that is singing
        return mix(air, o, c.a); }
      // ---- the photograph ----
      vec3 night(vec3 c, float lamp) { float n = clamp(1.0 - sun, 0.0, 1.0); vec3 dark = c * vec3(0.34, 0.4, 0.6) + c * lamp * vec3(0.6, 0.52, 0.34); return mix(c, dark, n) * mix(vec3(1.0), vec3(1.1, 1.0, 0.94), clamp(sun - 1.0, 0.0, 0.2) * 5.0); }
      vec3 moonOn(vec3 c, float a, float h, float open) {
        vec2 m = vec2(a + 0.13, h - 0.36); float md = length(m), disc = smoothstep(0.0136, 0.0128, md), sea = noise(m * 240.0 + 4.0) * 0.6 + noise(m * 520.0) * 0.4;
        c = mix(c, vec3(0.98, 0.95, 0.87) * (0.74 + 0.32 * smoothstep(0.35, 0.65, sea)), disc * open * smoothstep(0.1, 0.7, moon)); return c + vec3(0.5, 0.55, 0.75) * (exp(-md * 34.0) * 0.42 + exp(-md * 7.0) * 0.12) * moon * (1.0 - disc) * open; }
      float px(float a) { float x = (a - (${TURN.toFixed(3)})) / ${SPAN.toFixed(3)} + 0.5; return x < 0.0 ? -x : x > 1.0 ? 2.0 - x : x; }
      vec3 shot(float a, float h, float soft) { // the photograph at this angle and height above the far shore
        float x = px(a), y = h / ${TALL.toFixed(4)} + ${(1 - QUAY).toFixed(3)}, over = max(0.0, y - 0.985);
        vec3 c = texture2D(tP, vec2(x, min(y, 0.985)), soft + min(5.0, over * 60.0)).rgb; float roof = texture2D(tS, vec2(x, 0.5)).r * ${(TALL * QUAY).toFixed(4)}, low = smoothstep(-0.004, 0.0, h);
        float built = smoothstep(roof + 0.004, roof - 0.003, h) * low, lamp = smoothstep(0.3, 0.75, max(c.r, max(c.g, c.b))) * smoothstep(roof - 0.002, roof - 0.009, h) * low;
        c = mix(c, c * mix(vec3(0.55, 0.6, 0.72), vec3(0.3, 0.33, 0.45), smoothstep(0.2, 0.9, over)), smoothstep(0.0, 0.45, over)); // higher than it goes: the same evening, deeper
        c = night(c, lamp);
        if (built < 0.99 && h > 0.02) { vec2 s = vec2(a * 110.0, h * 110.0), si = floor(s); float st = hash(si); c += step(0.986, st) * smoothstep(0.1, 0.0, length(fract(s) - 0.5)) * smoothstep(0.24, 0.6, h) * (0.55 + 0.45 * sin(t * (1.0 + st * 3.0) + st * 90.0)) * 0.6 * (1.0 - built); c = moonOn(c, a, h, 1.0 - built); }
        float k = x, up = clamp(h / max(0.03, roof), 0.0, 1.0); vec4 e = texture2D(tE, vec2((k * 87.0 + 0.5) / 88.0, 0.5)); float on = smoothstep(up - 0.05, up + 0.03, e.r * 1.15), keep = smoothstep(up - 0.03, up + 0.03, e.g * 1.2);
        c = mix(c, c * (0.4 + 0.6 * dim), built); c += hue(k) * built * (lamp * 1.25 + 0.16) * on * (0.3 + 0.9 * e.r) + mix(vec3(1.0, 0.74, 0.44), hue(k), 0.4) * built * (lamp * 0.95 + 0.1) * keep; // a tower that is singing
        return c + hue(k) * e.r * exp(-max(0.0, h - roof) * 22.0) * 0.13 * (1.0 - built) * low; }
      vec3 bay(float a, float h) {
        if (h > SEA) return shot(a, h - SEA, 0.0);
        float near = 1.0 - SEA / h, dn = SEA - h; vec2 w = vec2(sin(a), cos(a)) / (-h); // where on the water, in heights of the eye above it
        float n1 = noise(w * vec2(1.7, 3.4) + vec2(t * 0.06, t * 0.3)), n2 = noise(w * vec2(6.0, 13.0) - vec2(t * 0.3, t * 0.7)), n3 = noise(w * vec2(17.0, 31.0) + vec2(t * 0.7, -t * 1.3)), n4 = noise(w * vec2(41.0, 67.0) - vec2(t, t * 1.7)), fw = length(fwidth(w)), k2 = 1.0 - smoothstep(0.02, 0.07, fw), k3 = 1.0 - smoothstep(0.008, 0.03, fw), k4 = 1.0 - smoothstep(0.003, 0.012, fw), wv = ((n1 - 0.5) * 0.3 + (n2 - 0.5) * 0.32 * k2 + (n3 - 0.5) * 0.26 * k3 + (n4 - 0.5) * 0.18 * k4) * 2.0, far = smoothstep(0.02, 0.3, near);
        vec3 c = vec3(0.0); float aa = a + wv * 0.012 * far; for (int i = 0; i < 5; i++) { float f = (float(i) + 0.5 + wv * 1.4) / 5.0; c += shot(aa, max(0.003, dn * (0.35 + 1.25 * f) + wv * 0.03 * far), 2.2 + 1.6 * near) * (1.2 - 0.4 * f); } c /= 5.0; // lights on water: long streaks, broken up by the waves
        float slope = 0.5 + 0.5 * wv; c = c * vec3(0.52, 0.58, 0.68) * (0.3 + 1.6 * slope * slope) + vec3(0.006, 0.014, 0.03);
        c += vec3(1.0, 0.95, 0.85) * moon * 0.26 * exp(-pow((a + 0.13) / (0.02 + 0.06 * near), 2.0)) * smoothstep(0.6, 0.85, slope) * near; c *= mix(1.0, 0.36, smoothstep(0.05, 0.55, dn));
        vec3 p = night(texture2D(tP, vec2(px(a), ${(1 - QUAY).toFixed(3)} - dn / ${TALL.toFixed(4)})).rgb, 0.4); return mix(p, c, smoothstep(0.012, 0.055, dn)); }
      void main() {
        vec3 d = normalize(vD); float l = length(d.xz), a = atan(d.x, -d.z), h = d.y / l; vec3 c = vec3(0.0);
        if (real > 0.999) c = bay(a, h);
        else { if (h > SHORE) c = city(a, h, sky(a, max(h, 0.0)), 0.0);
        else { // the harbour: the same picture upside down, broken up by the waves, more so the nearer it is
          float z = SHORE / h, near = 1.0 - z; // 1 at the far shore, 0 at your feet
          vec2 w = vec2(d.x, -d.z) / l / (-h); // where on the water
          float n1 = noise(w * vec2(0.35, 1.5) + vec2(0.0, t * 0.5)), n2 = noise(w * vec2(1.1, 4.5) - vec2(t * 0.13, t * 0.8)), wave = (n1 * 0.62 + n2 * 0.38 - 0.5) * smoothstep(0.0, 0.35, near);
          float hh = (SHORE - h) * (1.25 + 0.7 * near); hh = max(0.0, hh + wave * (0.03 + 0.2 * near)); float aa = a + wave * 0.03;
          vec3 sk = sky(aa, 0.05 + hh * 1.2); c = city(aa, SHORE + hh, sk, 1.2 + near * 2.4); c = c * vec3(0.72, 0.76, 0.9) * (0.86 + 0.5 * wave) + vec3(0.006, 0.01, 0.026);
          c += vec3(1.0, 0.95, 0.85) * moon * 0.3 * exp(-pow((a + 0.355) / (0.035 + 0.07 * near), 2.0)) * smoothstep(0.56, 0.78, n1 * 0.5 + n2 * 0.5) * near; // the road of light under the moon
          c *= mix(1.0, 0.5, smoothstep(0.08, 0.5, -h)); }
          if (real > 0.0) c = mix(c, bay(a, h), real); }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }` });
  mat.fragmentShader = mat.fragmentShader.replace('gl_FragColor = vec4(c, 1.0);', 'gl_FragColor = vec4(pow(c, vec3(2.2)), 1.0);'); // (colours above are as you see them)
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), mat); mesh.frustumCulled = false; mesh.renderOrder = 90; // (after everything solid: most of it is hidden, and what is hidden then costs nothing)
  /** Fetches the photograph; true when it is there. at once: no fading over from the drawing. */
  let asked = null; const load = small => asked ||= picture(PHOTO(small ? 1920 : 3840), true).then(p => { p.colorSpace = THREE.NoColorSpace; p.anisotropy = renderer.capabilities.getMaxAnisotropy(); p.wrapS = THREE.ClampToEdgeWrapping; const s = new THREE.DataTexture(skyline(p.image, p.flipY), 1024, 1); s.magFilter = s.minFilter = THREE.LinearFilter; s.needsUpdate = true; renderer.initTexture(p); u.tP.value = p; u.tS.value = s; return true; }).catch(() => false);
  let to = 0; const e = new Float32Array(KEYS), held = new Float32Array(KEYS), show = new Float32Array(KEYS);
  const api = {
    mesh, u, KEYS, held, load, show(now) { if (!u.tP.value) return; to = 1; if (now) u.real.value = 1; },
    note(k, v = 1) { k = Math.max(0, Math.min(KEYS - 1, k)); e[k] = Math.max(e[k], v); },
    level(k, v) { e[k] = v; }, // straight from a spectrum
    hold(k, v = 1) { held[k] = Math.max(held[k], v); }, clear() { held.fill(0); },
    share() { let s = 0; for (const v of held) s += Math.min(1, v); return s / KEYS; },
    tick(dt, now, decay = 1.3) {
      u.t.value = now % 10000; if (u.real.value < to) u.real.value = Math.min(1, u.real.value + dt * .8); const f = Math.exp(-dt * decay), q = 1 - Math.exp(-dt * 16);
      for (let k = 0; k < KEYS; k++) { e[k] *= f; const near = Math.max(e[k], .55 * Math.max(e[k - 1] || 0, e[k + 1] || 0)); show[k] += (near - show[k]) * (near > show[k] ? q * 1.6 > 1 ? 1 : q * 1.6 : q); data[k * 4] = Math.min(255, show[k] * 255); const h = data[k * 4 + 1], to = Math.min(255, held[k] * 255); data[k * 4 + 1] = Math.abs(to - h) < 2 ? to : h + (to - h) * Math.min(1, dt * 2.6); data[k * 4 + 3] = 255; }
      tE.needsUpdate = true;
    },
  };
  return api;
}
