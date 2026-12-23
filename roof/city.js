// The harbour at dusk, seen from the roof: sky, a skyline and its reflection in the water, all worked out in one shader on
// a sphere round the camera (one draw call). Every tower belongs to one of the 88 keys of the piano, low notes on the left:
// note(k) lights it up floor by floor, hold(k) leaves its windows on for good.
import * as THREE from 'three';

const KEYS = 88, W = 4096, H = 640, ARC = 2.7, LOW = -0.045, HIGH = 0.27, SHORE = -0.026; // the picture covers ARC radians across, LOW..HIGH (tangent) in height
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

function paint() { // red: windows that are always lit, green: every window, blue: which key the tower belongs to, alpha: the tower itself
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: false }), r = seeded(2027), base = Math.round(H * (1 - (SHORE - LOW) / (HIGH - LOW))) + 2;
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
  const u = { tC: { value: map }, tE: { value: tE }, t: { value: 0 }, dim: { value: 1 }, sun: { value: 1 }, moon: { value: .55 } };
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: u, toneMapped: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform sampler2D tC, tE; uniform float t, dim, sun, moon; varying vec3 vD;
      const float ARC = ${ARC.toFixed(3)}, LOW = ${LOW.toFixed(3)}, HIGH = ${HIGH.toFixed(3)}, SHORE = ${SHORE.toFixed(3)};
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
      void main() {
        vec3 d = normalize(vD); float l = length(d.xz), a = atan(d.x, -d.z), h = d.y / l; vec3 c;
        if (h > SHORE) c = city(a, h, sky(a, max(h, 0.0)), 0.0);
        else { // the harbour: the same picture upside down, broken up by the waves, more so the nearer it is
          float z = SHORE / h, near = 1.0 - z; // 1 at the far shore, 0 at your feet
          vec2 w = vec2(d.x, -d.z) / l / (-h); // where on the water
          float n1 = noise(w * vec2(0.35, 1.5) + vec2(0.0, t * 0.5)), n2 = noise(w * vec2(1.1, 4.5) - vec2(t * 0.13, t * 0.8)), wave = (n1 * 0.62 + n2 * 0.38 - 0.5) * smoothstep(0.0, 0.35, near);
          float hh = (SHORE - h) * (1.25 + 0.7 * near); hh = max(0.0, hh + wave * (0.03 + 0.2 * near)); float aa = a + wave * 0.03;
          vec3 sk = sky(aa, 0.05 + hh * 1.2); c = city(aa, SHORE + hh, sk, 1.2 + near * 2.4); c = c * vec3(0.72, 0.76, 0.9) * (0.86 + 0.5 * wave) + vec3(0.006, 0.01, 0.026);
          c += vec3(1.0, 0.95, 0.85) * moon * 0.3 * exp(-pow((a + 0.355) / (0.035 + 0.07 * near), 2.0)) * smoothstep(0.56, 0.78, n1 * 0.5 + n2 * 0.5) * near; // the road of light under the moon
          c *= mix(1.0, 0.5, smoothstep(0.08, 0.5, -h)); }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }` });
  mat.fragmentShader = mat.fragmentShader.replace('gl_FragColor = vec4(c, 1.0);', 'gl_FragColor = vec4(pow(c, vec3(2.2)), 1.0);'); // (colours above are as you see them)
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), mat); mesh.frustumCulled = false; mesh.renderOrder = -10;
  const e = new Float32Array(KEYS), held = new Float32Array(KEYS), show = new Float32Array(KEYS);
  return {
    mesh, u, KEYS, held,
    note(k, v = 1) { k = Math.max(0, Math.min(KEYS - 1, k)); e[k] = Math.max(e[k], v); },
    level(k, v) { e[k] = v; }, // straight from a spectrum
    hold(k, v = 1) { held[k] = Math.max(held[k], v); }, clear() { held.fill(0); },
    share() { let s = 0; for (const v of held) s += Math.min(1, v); return s / KEYS; },
    tick(dt, now, decay = 1.3) {
      u.t.value = now % 10000; const f = Math.exp(-dt * decay), q = 1 - Math.exp(-dt * 16);
      for (let k = 0; k < KEYS; k++) { e[k] *= f; const near = Math.max(e[k], .55 * Math.max(e[k - 1] || 0, e[k + 1] || 0)); show[k] += (near - show[k]) * (near > show[k] ? q * 1.6 > 1 ? 1 : q * 1.6 : q); data[k * 4] = Math.min(255, show[k] * 255); const h = data[k * 4 + 1], to = Math.min(255, held[k] * 255); data[k * 4 + 1] = Math.abs(to - h) < 2 ? to : h + (to - h) * Math.min(1, dt * 2.6); data[k * 4 + 3] = 255; }
      tE.needsUpdate = true;
    },
  };
}
