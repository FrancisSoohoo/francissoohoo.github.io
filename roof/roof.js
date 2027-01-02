// The room at the top: the last door of the corridor opens here. You stand in the middle, look round as far as you like, and
// a click takes you straight to a thing; the next click uses it, and right-click or Esc brings you back to the middle.
// In front the piano and the harbour, on the left the volleyball corner and a race bike in its pit, on the right the service
// record, and behind that wall a game room with three little stages you can dive into. Beside the door: the summary and how to get in touch.
import * as THREE from 'three';
import { makeCity } from './city.js';
import { buildSet, FRONT, SEAT } from './set.js';
import { buildBoards } from './boards.js';
import { makePiano, FEET as pianoFeet } from './piano.js';
import { makeCorner, FEET as cornerFeet } from './corner.js';
import { makeDen, FEET as denFeet } from './den.js';
import { makeGarage } from './garage.js';
import { PAINTS } from './bike.js';
import { NOOK } from './cave.js';
import { makeHud } from './hud.js';
import { foley } from '../js/foley.js';
import { ready, inSteps } from '../js/shaders.js';
import { picture } from '../js/picture.js';
import { prepare, seen, unseen, mayPlay } from '../js/next.js';
import { facts, piece } from './content.js';
import { left, makeArrival } from './arrival.js';
import { makeSea } from './sea.js';

const $ = id => document.getElementById(id), host = $('roof'), ui = $('ui'), D = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(hover: none)').matches, V3 = THREE.Vector3, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let renderer; try { const gl = window.__gl; renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', ...(gl && { canvas: gl.canvas, context: gl }) }); } catch (e) { D.classList.remove('has3d'); throw e; }
const fullRes = Math.min(devicePixelRatio, 1.75); renderer.setPixelRatio(fullRes); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; 
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; host.prepend(renderer.domElement); renderer.domElement.setAttribute('aria-hidden', 'true');
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .05, 400);

/* ---------- the evening ---------- */
const city = makeCity(renderer), photo = city.load(innerWidth * devicePixelRatio < 1000 || navigator.connection?.saveData); scene.add(city.mesh);
const pm = new THREE.PMREMGenerator(renderer), around = new THREE.Scene(); let mirrored = null, shone = false; { // what shiny things reflect: the evening, the lit wall behind you and the light under the canopy (seen from the piano)
  const glow = (w, h, r, g, b, x, y, z, rx = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide })); o.position.set(x, y, z); o.rotation.x = rx; around.add(o); };
  glow(11, 2.6, .3, .26, .22, -.6, .4, 5.4); glow(9.6, .08, 7, 4.8, 2.8, -.6, 1.75, 5.2); glow(11, 3.6, .1, .07, .05, -.6, 2.05, 3.6, Math.PI / 2); glow(30, 30, .05, .032, .022, 0, -.95, 0, Math.PI / 2);
}
function mirror() { around.add(city.mesh); const was = mirrored; mirrored = pm.fromScene(around, 0, .1, 100); scene.environment = mirrored.texture; was?.dispose(); scene.add(city.mesh); shone = true; }
// The shader of that evening takes the graphics card a second. So it is asked for first and made while the room is built; until then
// the reflection is an empty picture of the right size, which is all that the room's own shaders have to know about it.
pm._setSize(256); mirrored = pm._allocateTargets(); scene.environment = mirrored.texture; scene.environmentIntensity = 1;
const own = [pm._blurMaterial, new THREE.MeshBasicMaterial({ side: THREE.BackSide })].map(m => new THREE.Mesh(new THREE.PlaneGeometry(), m)); around.add(city.mesh, ...own); const polished = ready(renderer, around, camera, { target: mirrored }); around.remove(...own); scene.add(city.mesh);
const step = inSteps(renderer, scene, 'button'); // (built all at once, the page would stand still for it)
const lettered = Promise.race([Promise.all([['900 40px Archivo'], ["700 40px 'JetBrains Mono'"], ["900 40px 'Noto Sans TC'", '記分海港夜賽愛之夢月光奏鳴曲升小調前奶茶外賣'], ["700 40px 'Noto Sans TC'", '司徒']].map(([f, t]) => document.fonts.load(f, t))).catch(() => {}), new Promise(r => setTimeout(r, 800))]); // what is painted with words on it waits for the letters, but not long
const sky = new THREE.HemisphereLight(0x93a9e6, 0x5a4638, .75); scene.add(sky);
const dusk = new THREE.DirectionalLight(0xb9c6ff, .55); dusk.position.set(-7, 8, -15); scene.add(dusk);
const lamp = new THREE.SpotLight(0xffd0a0, 62, 13, 1.02, .75, 1.6); lamp.position.set(-.2, 4.1, -3.6); lamp.target.position.set(.35, 0, -5.5); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.bias = -.0004; lamp.shadow.normalBias = .02; lamp.shadow.camera.near = .5; lamp.shadow.radius = 5; lamp.shadow.autoUpdate = false; lamp.shadow.needsUpdate = true; scene.add(lamp, lamp.target);

/* ---------- words and sound ---------- */
let toastT = 0; const say = s => { const t = $('toast'); t.textContent = s; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); };
const hint = s => { const h = $('hint'); if (s) h.innerHTML = s; h.classList.toggle('on', !!s); };
let vol = .55, muted = false; const heard = () => { try { const v = localStorage.getItem('soohoo-volume'); if (v !== null && !isNaN(+v)) vol = v * v / 5500; muted = localStorage.getItem('soohoo-volume-muted') === '1'; } catch (e) {} }; heard(); // one volume for the whole site: the slider of the Year 1 page (js/sound.js), on its curve, 55 being the mix as it is here
let ac = null, master = null, started = false, sea = null;
const A = { // everything that sounds goes through here
  get c() { return ac; }, get to() { return master; }, get on() { return !!ac && started && !muted && ac.state === 'running'; },
  open() { if (ac) return ac; try { ac = new AudioContext(); } catch (e) { return null; } if (ac.state === 'running') ac.suspend().catch(() => {}); master = ac.createGain(); master.gain.value = muted ? 0 : vol * 1.5; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -8; lim.ratio.value = 6; lim.release.value = .2; master.connect(lim).connect(ac.destination); return ac; },
  start() { if (!A.open() || started) return; started = true; ac.resume().catch(() => {}); feet.warm(); corner.wake(); piano.wake(); setTimeout(() => { sea = makeSea(ac, master); }, 350); },
  ding() { if (!A.on) return; const t = ac.currentTime; for (const [f, w, v] of [[1318.5, 0, .1], [1046.5, .16, .09]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, t + w); g.gain.linearRampToValueAtTime(v, t + w + .005); g.gain.exponentialRampToValueAtTime(.0005, t + w + .9); o.connect(g).connect(master); o.start(t + w); o.stop(t + w + 1); } },
  out(o) { if (!o.pan) return master; const p = ac.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1); p.connect(master); return p; }, // (pan: -1 left, 1 right)
  /** a piece of a recording. o: rate, pan, lp, at */
  clip(buf, from, len, v, o = {}) { if (!A.on || !buf || v < .003) return; const t = ac.currentTime + (o.at || 0), n = ac.createBufferSource(), g = ac.createGain(); n.buffer = buf; n.playbackRate.value = o.rate || 1; g.gain.setValueAtTime(v, t); let e = n; if (o.lp) { const l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = o.lp; e = n.connect(l); } e.connect(g).connect(A.out(o)); n.start(t, from, len); },
  /** one short tone. o: type, to (glides there), at (seconds from now), lp */
  tone(f, len, v, o = {}) { if (!A.on) return; const t = ac.currentTime + (o.at || 0), n = ac.createOscillator(), g = ac.createGain(); n.type = o.type || 'sine'; n.frequency.setValueAtTime(f, t); if (o.to) n.frequency.exponentialRampToValueAtTime(o.to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + (o.rise || .004)); g.gain.exponentialRampToValueAtTime(.0004, t + len); let e = n; if (o.lp) { const l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = o.lp; e = n.connect(l); } e.connect(g).connect(A.out(o)); n.start(t); n.stop(t + len + .05); },
  /** one short breath of noise through a filter. o: type, q, to, at, rise */
  puff(f, len, v, o = {}) { if (!A.on) return; if (!A.hiss) { A.hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = A.hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const t = ac.currentTime + (o.at || 0), n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = A.hiss; n.loop = true; b.type = o.type || 'bandpass'; b.Q.value = o.q ?? 1; b.frequency.setValueAtTime(f, t); if (o.to) b.frequency.exponentialRampToValueAtTime(o.to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + (o.rise || .003)); g.gain.exponentialRampToValueAtTime(.0004, t + len); n.connect(b).connect(g).connect(A.out(o)); n.start(t, Math.random() * .8); n.stop(t + len + .05); },
};
const feet = foley(() => (A.on ? { c: ac, to: master } : null)); try { feet.warm(new OfflineAudioContext(1, 1, 48000), 'open'); } catch (e) {} // (unpacked now, so that the door is heard the moment it opens)
const showMute = () => { const b = $('mute'), off = muted || !vol; b.textContent = off ? 'Sound off' : 'Sound on'; b.setAttribute('aria-pressed', off); }; showMute();
$('mute').onclick = () => { const off = muted || !vol, none = off && !vol; muted = !off; if (none) vol = .55; try { localStorage.setItem('soohoo-volume-muted', muted ? '1' : '0'); if (none) localStorage.setItem('soohoo-volume', '55'); } catch (e) {} A.start(); if (master) master.gain.setTargetAtTime(muted ? 0 : vol * 1.5, ac.currentTime, .06); showMute(); };
document.addEventListener('visibilitychange', () => { if (!started) return; if (document.hidden) { piano.rest(true); ac.suspend().catch(() => {}); } else ac.resume().then(() => piano.rest(false)).catch(() => {}); });

/* ---------- what is up here ---------- */
const stay = e => e.preventDefault(), hits = [], evening = { sun: 1, moon: .55 }, stage = { renderer, scene, city, camera, A, say, hint, reduce, touch, ui, hits, o3: new THREE.Object3D(), pm, hud: makeHud(ui), calm: () => document.prerendering || (!fly && mode === 'stand' && !inside), ptr: new THREE.Vector2(), view: v => view(v), mood(a, b) { evening.sun = a; evening.moon = b; }, shade() { lamp.shadow.needsUpdate = true; }, get feet() { return feet; },
  /** the whole screen, and the keys with it: Ctrl crouches, and Ctrl with W would otherwise close the page. Where that is not allowed, the browser asks before it closes */
  full(on) { const d = document; if (!on) { removeEventListener('beforeunload', stay); if (stage.wide && d.fullscreenElement) { navigator.keyboard?.unlock?.(); d.exitFullscreen().catch(() => {}); } stage.wide = false; return; } addEventListener('beforeunload', stay); if (d.fullscreenElement || !d.documentElement.requestFullscreen) return; d.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => { stage.wide = true; return navigator.keyboard?.lock?.(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'KeyF', 'ControlLeft', 'ControlRight', 'ShiftLeft', 'Space']); }).catch(() => {}); },
  /** the mouse turns your head and has no arrow: for the game that asks for it */ lock(on) { stage.locked = on; if (on) { const el = renderer.domElement, full = () => stage.full(true); if (document.pointerLockElement) return full(); const ask = o => { try { return Promise.resolve(el.requestPointerLock(o)); } catch (e) { return Promise.reject(e); } }; ask({ unadjustedMovement: true }).catch(() => ask()).then(full, () => {}); } else if (document.pointerLockElement) document.exitPointerLock(); } }; // every piece brings its own evening
const set = buildSet({ renderer, scene, stands: [...pianoFeet, ...cornerFeet, ...denFeet, [SEAT[0], SEAT[1], .1, .1, .22, .45], [SEAT[0] + .5, SEAT[1] - .55, .1, .1, .16, .5], [SEAT[0] - .62, SEAT[1] + .28, .1, .1, .16, .5], [-4.15, -7.9, .8, .18, .14, .6], [2.8, -7.9, .6, .18, .14, .6]] }); stage.M = set.M; await step(); await lettered;
const boards = buildBoards({ renderer, group: scene, M: set.M, lampAt: set.lampAt, facts, say, sound: k => A[k]?.() }); hits.push(...boards.hits); await step();
const piano = makePiano(stage); await step(); const corner = makeCorner(stage); await step(); const den = makeDen(stage); await step(); const garage = makeGarage(stage); await step();
for (const [c, i, d, p] of [[0xffd2a2, 6.4, 6, [-.1, 2.62, -3.05]], [0xffd9b0, 4.4, 6, [-2.2, 2.6, FRONT - 1]], [0xffe0bd, 7, 6.5, [-3.5, 2.7, -2.6]]]) { const l = new THREE.PointLight(c, i, d, 1.5); l.position.set(...p); scene.add(l); }

/* the three games: each comes with its own file, scene and rules, and is made ready while you look at the harbour */
const GAMES = { // (what each one is you find out by going in: the card only hints at it, and the game explains itself)
  wukong: { file: './wukong.js', veil: '#1a1712', name: 'Game 1', how: 'Somebody very large guards a mountain gate. You have a staff.' },
  range: { file: './range.js', veil: '#d9e4ea', name: 'Game 2', how: 'A yard in the sun, a clock that is already running, and people who would rather you stayed out.' },
  lane: { file: './arena.js', veil: '#16242a', name: 'Game 3', how: 'A walled garden and two magicians. The first to three wins.' },
}, RIDE = { moto: { file: './strip.js', veil: '#0a0b14', name: 'Milk tea run' } }, games = {}, stageOf = id => GAMES[id] || RIDE[id]; let inside = null; stage.garage = garage; // (the ride belongs to the bike, not to the table)
const bring = (id, hurry) => { const G = stageOf(id); G.coming ||= import(G.file).then(m => (games[id] = m.default(stage))).catch(e => { G.coming = null; throw e; }); return G.coming.then(g => { if (hurry) g.place.hurry = true; return g.place.open(g.build, camera).then(() => g); }); };

/* the door down: the corridor is a picture taken on its doorstep, laid over a box */
const bag = left(window.door.pic);
const door = (() => {
  let asked = false; const E = new V3(0, 1.62, -.02), T = new V3(.05, 1.4, 7.9), Fw = T.clone().sub(E).normalize(), R = new V3().crossVectors(Fw, new V3(0, 1, 0)).normalize(), U = new V3().crossVectors(R, Fw), u = { map: { value: null }, on: { value: 0 }, dim: { value: 1 }, E: { value: E }, F: { value: Fw }, R: { value: R }, U: { value: U }, k: { value: new THREE.Vector2(1.2, .77) } };
  const box = new THREE.Mesh(new THREE.BoxGeometry(3.3, 3, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: u, toneMapped: false, vertexShader: 'varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'uniform sampler2D map; uniform float on, dim; uniform vec3 E, F, R, U; uniform vec2 k; varying vec3 vP; void main() { vec3 d = vP - E; float w = dot(d, F); vec2 q = vec2(dot(d, R), dot(d, U)) / (max(w, .001) * k); vec3 c = mix(vec3(.05, .05, .065), texture2D(map, clamp(q * .5 + .5, .002, .998)).rgb, on * smoothstep(-.1, .4, w)); gl_FragColor = vec4(c * dim, 1.);\n#include <colorspace_fragment>\n}' })); box.position.set(0, 1.5, 8.01); scene.add(box);
  const pivot = new THREE.Group(); pivot.position.set(.496, .004, -.16); scene.add(pivot); const lw = .992, lh = 2.094, part = (a, b, c, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), m); o.position.set(-x, y, z); o.userData.go = 'door'; pivot.add(o); hits.push(o); return o; }, g0 = 1.2, g1 = 1.86, P = set.M.green;
  part(.2, lh, .05, P, .1, lh / 2, 0); part(lw - .72, lh, .05, P, lw / 2, lh / 2, 0); part(.2, lh, .05, P, lw - .1, lh / 2, 0); for (const c of [.28, lw - .28]) { part(.16, g0, .05, P, c, g0 / 2, 0); part(.16, lh - g1, .05, P, c, (lh + g1) / 2, 0); part(.16, g1 - g0, .006, new THREE.MeshStandardMaterial({ color: 0x9fb0b0, roughness: .1, metalness: .2, transparent: true, opacity: .32 }), c, (g0 + g1) / 2, 0); }
  part(lw - .08, .2, .004, set.M.steel, lw / 2, .14, -.028); part(.05, .16, .05, set.M.steel, lw - .1, 1.02, -.05); part(.13, .028, .03, set.M.steel, lw - .15, 1.05, -.075);
  return { pivot, u, box, open: 0, to: 0, goal: 0, a: 0, k: 1, set(v) { this.open = this.to = this.goal = v; this.k = 1; pivot.rotation.y = -v * 1.7; }, tick(dt) { if (this.to !== this.goal) { this.goal = this.to; this.a = this.open; this.k = 0; } if (this.k >= 1) return; this.k = Math.min(1, this.k + dt / (this.to ? 1.35 : 1.5)); this.open = this.a + (this.to - this.a) * this.k * this.k * (3 - 2 * this.k); pivot.rotation.y = -this.open * 1.7; }, load() { if (asked) return; asked = true; picture('img/corridor.webp').then(t => { t.colorSpace = THREE.SRGBColorSpace; renderer.initTexture(t); u.map.value = t; u.on.value = 1; }, () => { asked = false; }); for (const h of ['', 'year2.css', 'graffiti.js', 'corridor.js']) document.head.append(Object.assign(document.createElement('link'), { rel: 'prefetch', href: '../year2/' + h })); }, E, T };
})();

/* ---------- where you can stand ---------- */
// p: where the eye is, t: what it looks at, for this shape of window. yaw 0 looks at the harbour, right is positive.
const VIEWS = {
  home: () => ({ p: [-.3, 1.7, -2.05], t: [-.24, 1.3, -9] }), door: () => ({ p: [0, 1.62, -2.15], t: [0, 1.4, 0] }), piano: () => piano.view(camera.aspect, camera.fov),
  ball: () => corner.view(camera.aspect, camera.fov), moto: () => garage.view(camera.aspect), ...Object.fromEntries([...Object.keys(GAMES), 'sofa'].map(k => [k, () => den.view(k, camera.aspect)])), ...Object.fromEntries(['record', 'plate', 'panel'].map(k => [k, () => boards.view(k, camera.aspect, camera.fov)])),
}, READ = ['record', 'plate', 'panel'];
const toPose = ({ p, t }) => [p[0], p[1], p[2], Math.atan2(t[0] - p[0], -(t[2] - p[2])), Math.atan2(t[1] - p[1], Math.hypot(t[0] - p[0], t[2] - p[2]))];
let diving = false, place = 'home', mode = 'stand', fly = null, leaving = false, push = 0, still = 0;
const head = { yaw: 0, pitch: 0, ty: 0, tp: 0, at: [0, 0, 0], to: [0, 0, 0] }, // how far you have turned your head, and slid to the side
  OPEN = [[-4.6, 4.6], [.45, 2.7], [-7.4, -.75]], cam = toPose(VIEWS.home()), eye = [...cam];
const lens = () => { const a = camera.aspect, k = Math.tan(25 * Math.PI / 180); return clamp(2 * Math.atan(a >= 1.5 ? k : k * 1.5 / a) * 180 / Math.PI, 50, 74); };
const near = (a, b) => { while (a - b > Math.PI) a -= 2 * Math.PI; while (a - b < -Math.PI) a += 2 * Math.PI; return a; };
const view = v => { if (ui.dataset.view !== v) ui.dataset.view = v; }, busy = () => fly || leaving || mode === 'arrive' || corner.open || diving;
const now = () => ({ piano, ball: corner, moto: garage })[place] || null, playing = () => !!inside;
// the game room has walls: you go in and out through its curtain
const within = (x, z) => x > NOOK.w && z > NOOK.z0 - .05, atDoor = z => z > NOOK.door[0] && z < NOOK.door[1];
function way(a, b) {
  const A = within(a[0], a[2]), B = within(b[0], b[2]), y = (a[1] + b[1]) / 2, IN = [2.66, y, -.98], OUT = [1.46, y, -.84]; if (A === B) return null; const l = A ? [IN, OUT] : [OUT, IN];
  const c = new THREE.CatmullRomCurve3([a, ...l, b].map(q => new V3(q[0], q[1], q[2]))); c.len = c.getLength(); return c;
}
function flyTo(to, dur, done) { // (your head goes with it: wherever you had turned it to, it ends up looking at the thing)
  const from = [...cam]; for (let k = 0; k < 3; k++) { from[k] += head.at[k]; head.at[k] = head.to[k] = 0; } from[3] += head.yaw; from[4] += head.pitch; to = [...to]; to[3] = near(to[3], from[3]); head.yaw = head.pitch = head.ty = head.tp = 0; if (reduce) { for (let k = 0; k < 5; k++) cam[k] = to[k]; done?.(); return; } const path = way(from, to); if (path) dur = clamp(.6 + path.len * .24, dur, 2.6); fly = { from, to, t: 0, dur, done, path, even: !!path };
}
stage.seat = () => { if (place === 'piano') flyTo(toPose(VIEWS.piano()), 1); }; // (to play along you sit closer)
function go(id, done) { // straight there, from wherever you are
  A.start(); if (busy() || id === place) { if (!busy()) done?.(); return; } now()?.stop?.(); push = still = 0; const to = toPose(VIEWS[id]()), d = Math.hypot(to[0] - cam[0], to[2] - cam[2]), turn = Math.abs(near(to[3], cam[3] + head.yaw) - cam[3] - head.yaw); told && untell(); boards.over(-1); if (id === 'door') { door.load(); prepare('../year2/'); } if (id === 'sofa' || GAMES[id]) den.film();
  place = id; view('moving'); piano.near = false; flyTo(to, clamp(.55 + d * .17 + turn * .22, .8, 1.9), () => { arrive(); done?.(); });
}
function arrive() {
  piano.near = place === 'piano'; view(place === 'panel' ? 'panel' : READ.includes(place) ? 'read' : GAMES[place] ? 'game' : place); if (GAMES[place]) card(GAMES[place]); if (stageOf(place)) bring(place, true).catch(e => console.error(e)); now()?.here?.();
  if (READ.includes(place)) { $(place === 'panel' ? 'row-panel' : 'read-text').focus?.({ preventScroll: true }); if (place !== 'panel' && camera.aspect < .9) openSheet(place); }
}
function card(i) { $('game-name').textContent = i.name; $('game-how').textContent = i.how; $('game-go').textContent = 'Jump in'; }
/** Into the little stage: you fly down behind the figure you will be, a short veil, and it is as large as life. */
const veil = $('veil'), wait = ms => new Promise(r => setTimeout(r, ms));
const into = id => (RIDE[id] ? garage.seat() : den.dive(id));
async function dive() {
  const id = place, G = stageOf(id); if (!G || busy() || inside) return; A.start(); const b = $(RIDE[id] ? 'moto-ride' : 'game-go'), label = b.textContent; diving = true; b.disabled = true; b.textContent = 'Setting the stage'; let g = null; try { g = await bring(id, true); } catch (e) { say('That one did not load. Try again in a moment.'); } b.disabled = false; b.textContent = label; diving = false; if (!g || place !== id || busy() || inside) return;
  view('moving'); if (GAMES[id]) den.dived = id; veil.style.background = G.veil; camera.near = .01; camera.updateProjectionMatrix(); flyTo(toPose(into(id)), 1.15, async () => { if (reduce) { veil.classList.add('on'); diving = true; await wait(180); diving = false; } inside = id; stage.hud.size(host.clientWidth, host.clientHeight); view('play'); g.start(camera); renderer.domElement.focus?.({ preventScroll: true }); stage.hud.warm(); let n = 3; const lift = () => { if (n--) requestAnimationFrame(lift); else veil.classList.remove('on'); }; lift(); }); if (fly) fly.veil = true;
}
const home = done => go('home', done);
function down() { // back to the corridor
  if (leaving || busy()) return; go('door', () => { leaving = true; view('leaving'); door.load(); door.to = 1; feet.play('open', .5); feet.play('creak', .16, { wait: .2 }); piano.fade(1.6); if (reduce) return leave(); setTimeout(() => { fly = { from: [...cam], to: [0, 1.62, -.02, near(Math.atan2(.05, -7.92), cam[3]), Math.atan2(-.22, 7.92)], t: 0, dur: 1.9, fov0: camera.fov, fov1: camera.aspect < .8 ? 72 : 55, even: true, done: leave }; fly.from[3] += head.yaw; fly.from[4] += head.pitch; head.yaw = head.pitch = head.ty = head.tp = 0; }, 420); });
}
let frozen = false, wantDown = false; // (you asked to go back down: as soon as whatever is moving has come to rest)
function downSoon() { if (leaving) { wantDown = false; return; } if (corner.open) { corner.back(); return; } if (inside) { if (!diving) outside(); return; } if (busy()) return; wantDown = false; down(); }
function leave() { let snap = null; if (!reduce) try { renderer.render(scene, camera); snap = renderer.domElement.toDataURL('image/jpeg', .82); } catch (e) {} frozen = true; try { sessionStorage.setItem('roof-back', '1'); if (snap) sessionStorage.setItem('roof-down-snap', snap); } catch (e) { try { sessionStorage.removeItem('roof-down-snap'); } catch (_) {} } location.href = '../year2/'; }

/* ---------- the record as text ---------- */
let sheetFrom = null;
async function openSheet(id) { const box = $('sheet-in'), h = document.createElement('h2'); h.id = 'sheet-title'; h.textContent = id === 'plate' ? 'Summary' : 'Service record'; const c = await piece(id === 'plate' ? '.spec--hero .spec-table' : '#record .bom').catch(() => null); if (!c) { say('Could not load it. It is also in the list view.'); return; } box.replaceChildren(h, c); sheetFrom = document.activeElement; $('sheet').hidden = false; box.scrollTop = 0; box.focus({ preventScroll: true }); }
function closeSheet() { if ($('sheet').hidden) return false; $('sheet').hidden = true; sheetFrom?.focus?.({ preventScroll: true }); if (camera.aspect < .9 && READ.includes(place)) home(); return true; }
$('read-text').onclick = () => openSheet(place === 'plate' ? 'plate' : 'record'); $('sheet-x').onclick = closeSheet; $('sheet').addEventListener('click', e => { if (e.target === $('sheet')) closeSheet(); });
$('sheet').addEventListener('keydown', e => { if (e.key === 'Tab') { const f = [$('sheet-x'), ...$('sheet-in').querySelectorAll('a')], i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus(); } });
for (const [i, [k, , v]] of boards.ways.entries()) { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'cor-btn cor-btn--ghost', textContent: k, title: v }); b.style.textTransform = 'none'; b.onclick = () => boards.press(i); $('row-panel').prepend(b); if (i) $('row-panel').insertBefore(b, $('row-panel').children[i + 1] || null); }

/* ---------- pointer, wheel, keys ---------- */
const ray = new THREE.Raycaster(), ptr = stage.ptr.set(9, 9), el = renderer.domElement; let drag = null;
const aim = e => { const r = el.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(ptr, camera); return ray; };
function keepOut(x, z) { // sliding along, you stay on your side of its walls; the door is open. x, z: where you were a moment ago
  const A = within(x, z), X = cam[0] + head.to[0], Z = cam[2] + head.to[2]; if (A === within(X, Z) || (atDoor(z) && atDoor(Z) && Math.abs(X - x) < 1.5)) return;
  if (A) { head.to[0] = Math.max(X, NOOK.w + .22) - cam[0]; head.to[2] = Math.max(Z, NOOK.z0 + .22) - cam[2]; } else if (x <= NOOK.w) head.to[0] = NOOK.w - .3 - cam[0]; else head.to[2] = NOOK.z0 - .3 - cam[2];
}
const pick = () => ray.intersectObjects(hits, false).find(q => q.object.visible !== false) || null;
el.addEventListener('pointermove', e => {
  aim(e); if (drag && !drag.used) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.on && Math.hypot(dx, dy) > 6) drag.on = true; if (drag.on) { const k = camera.fov / 57.3 / el.clientHeight * (drag.touch ? 1.5 : 1.15); if (drag.turn) { head.ty = drag.yaw - dx * k; head.tp = clamp(drag.pitch + dy * k, -1.25, 1.25); } else { const m = k * drag.far, y = eye[3], v = [drag.at[0] - Math.cos(y) * dx * m, drag.at[1] + dy * m, drag.at[2] - Math.sin(y) * dx * m]; const was = [cam[0] + head.to[0], cam[2] + head.to[2]]; for (let i = 0; i < 3; i++) head.to[i] = clamp(cam[i] + v[i], Math.min(cam[i], OPEN[i][0]), Math.max(cam[i], OPEN[i][1])) - cam[i]; keepOut(...was); } return; } }
  if (inside) { const G = games[inside]; if (e.button >= 0 && e.pointerType !== 'touch') { if (e.buttons & [1, 4, 2][e.button]) G.down?.(ray, ptr, e); else G.up?.(e, ray, ptr); } /* (a second button, pressed or let go while the first is held, comes as a movement: without this you could not shoot while you aim) */ G.move?.(ray, ptr, e); return; } if (busy()) return;
  const h = pick(), d = h?.object.userData || null; el.style.cursor = d ? 'pointer' : 'grab'; if (place === 'panel') boards.over(d?.way ?? -1); piano.over(h);
});
el.addEventListener('pointerdown', e => {
  A.start(); aim(e); if (drag) return; if (corner.open) { if (!e.button) corner.enter(); return; } if (inside) { e.preventDefault(); games[inside].down?.(ray, ptr, e); if (!stage.locked) try { el.setPointerCapture(e.pointerId); } catch (_) {} return; } if (e.button > 1) return; if (e.button === 1) e.preventDefault();
  const h = busy() ? null : pick(), touching = e.pointerType === 'touch'; drag = { x: e.clientX, y: e.clientY, yaw: head.ty, pitch: head.tp, at: [...head.to], far: clamp(h ? h.distance : 3, .8, 4), turn: touching || e.button === 1, mid: e.button === 1, touch: touching, on: false, used: false, hit: e.button ? null : h }; if (!e.button && h && piano.near && piano.down(h)) drag.used = true; try { el.setPointerCapture(e.pointerId); } catch (_) {}
});
const up = e => { if (inside) { drag = null; aim(e); games[inside].up?.(e, ray, ptr); return; } const d = drag; drag = null; piano.up(); if (!d || d.used || d.on || d.mid || busy() || e.type === 'pointercancel') return; const u = d.hit?.object.userData; if (!u) { if (READ.includes(place)) home(); return; } click(u, d.hit); };
el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
function click(u, h) {
  if (u.go === 'door') { down(); return; } if (u.go !== place) { go(u.go); return; }
  if (place === 'panel') { if (u.way !== undefined) boards.press(u.way); } else if (READ.includes(place)) openSheet(place); else if (place === 'piano') piano.click(u, h); else if (GAMES[place]) dive(); else now()?.click?.(u, h);
}
el.addEventListener('contextmenu', e => { e.preventDefault(); if (inside) return; stepBack(); });
function stepBack() { if (closeSheet()) return true; if (corner.back()) return true; if (busy()) return true; if (piano.back()) return true; if (inside) { if (!games[inside].back?.()) outside(); return true; } if (place !== 'home') { go(out()); return true; } return false; }
// scrolling on goes to what is under the pointer (or in front of you), scrolling back one step out: from a game to the sofa, where you sit back and see all three, and from anywhere else to the middle. One long scroll is one step: the wheel has to rest before the next
const out = () => (GAMES[place] ? 'sofa' : 'home'); let wheeled = 0, spent = 0;
function scroll(d) {
  const t = performance.now(); if (t - wheeled > 170) spent = 0; wheeled = t; A.start(); if (!$('sheet').hidden || busy()) { push = 0; return; } if (place === 'ball' && d > 0) { push = 0; corner.scroll(d); return; } if (inside || d * spent > 0) return; if (push * d < 0) push = 0; push += d;
  if (Math.abs(push) < 150) return; spent = push; push = 0; if (spent < 0) { if (place !== 'home') go(out()); } else if (place === 'home' || place === 'sofa') { const h = Math.abs(ptr.x) <= 1 && pick(), u = h?.object.userData.go, id = place === 'home' ? u || ahead() : GAMES[u] ? u : ahead(Object.keys(GAMES)); if (id === 'door') down(); else if (id) go(id); }
}
function ahead(of = Object.keys(VIEWS)) { const y = cam[3] + head.yaw; let best = null, off = .7; for (const id of of) { if (id === 'home') continue; const { t } = VIEWS[id](), a = Math.abs(near(Math.atan2(t[0] - cam[0], -(t[2] - cam[2])), y) - y); if (a < off) { off = a; best = id; } } return best; }
host.addEventListener('wheel', e => { if (!$('sheet').hidden || e.ctrlKey) return; e.preventDefault(); const d = clamp(e.deltaY * (e.deltaMode ? 32 : 1), -240, 240); if (corner.open) corner.scroll(d); else scroll(d); }, { passive: false });
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (stepBack()) e.preventDefault(); return; } if (inside) { if (e.metaKey || (e.ctrlKey && e.key !== 'Control' && !stage.locked)) return; if (/^(BUTTON|A)$/.test(document.activeElement?.tagName || '') && (e.key === ' ' || e.key === 'Enter') && !stage.locked) return; if (games[inside].key?.(e, true)) e.preventDefault(); return; } if (!$('sheet').hidden || e.ctrlKey || e.metaKey || e.altKey) return; const g = now(); if (g?.key?.(e, true)) { e.preventDefault(); return; } if (corner.full || (/^(BUTTON|A)$/.test(document.activeElement?.tagName || '') && (e.key === ' ' || e.key === 'Enter'))) return;
  const d = { ArrowDown: -160, PageUp: -160, ArrowUp: 160, PageDown: 160, w: 160, s: -160 }[e.key]; if (d) { e.preventDefault(); if (corner.open) corner.scroll(d); else scroll(d); } else if (e.key === 'ArrowLeft') head.ty -= .3; else if (e.key === 'ArrowRight') head.ty += .3;
});
addEventListener('keyup', e => { (inside ? games[inside] : now())?.key?.(e, false); }); addEventListener('blur', () => { if (inside) games[inside].blur?.(); });
document.addEventListener('pointerlockchange', () => { if (inside && stage.locked && !document.pointerLockElement) games[inside].unlocked?.(); });
for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => { const k = b.dataset.go; if (k === 'door') down(); else go(k); };
for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => stepBack();
$('ball-go').onclick = () => { A.start(); corner.enter(); }; $('game-go').onclick = dive; $('moto-ride').onclick = dive; motoRow();
$('to-record').onclick = () => go('record'); $('to-contact').onclick = () => go('panel'); $('door-go').onclick = down;
const outside = async () => { if (diving || !inside) return; diving = true; const id = inside; games[id].quiet?.(); stage.lock(false); stage.full(false); veil.style.background = stageOf(id).veil; veil.classList.add('on'); await wait(210); games[id].stop(); stage.hud.clear(); hint(''); inside = null; den.dived = ''; diving = false; renderer.domElement.style.cursor = ''; camera.far = 400; camera.near = .01; camera.fov = lens(); camera.up.set(0, 1, 0); camera.updateProjectionMatrix(); place = id; const q = toPose(into(id)); for (let k = 0; k < 5; k++) cam[k] = q[k]; head.yaw = head.pitch = head.ty = head.tp = 0; head.at.fill(0); head.to.fill(0); view('moving'); flyTo(toPose(VIEWS[id]()), 1.05, () => { camera.near = .05; camera.updateProjectionMatrix(); arrive(); }); requestAnimationFrame(() => veil.classList.remove('on')); }; stage.over = outside; // a game is over, or you have had enough: back up from the table, where its card is
$('to-year2').onclick = e => { if (e.ctrlKey || e.metaKey || e.shiftKey || e.button || leaving) return; e.preventDefault(); wantDown = true; };

/** the row under the bike: ride it, rev it for as long as you hold, take the fairing off, give it another colour */
function motoRow() {
  const go = $('moto-go'), off = $('moto-off'), box = $('moto-paint'), B = garage.bike, rest = () => B.hold(false); let held = false;
  go.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); held = true; A.start(); try { go.setPointerCapture(e.pointerId); } catch (_) {} B.hold(true); }); for (const k of ['pointerup', 'pointercancel', 'blur']) go.addEventListener(k, rest); go.addEventListener('contextmenu', e => e.preventDefault());
  go.addEventListener('keydown', e => { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) { A.start(); B.hold(true); } }); go.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); rest(); } }); go.onclick = () => { if (!held) { A.start(); B.rev(); } held = false; };
  const say2 = () => { off.textContent = garage.fairing.on ? 'Fairing off' : 'Fairing on'; off.setAttribute('aria-pressed', String(!garage.fairing.on)); }; garage.on = say2; off.onclick = () => { garage.fairing.set(garage.fairing.on); feet.play('open', .12); say2(); if (!garage.fairing.on) say('Four cylinders leaning forward, the radiator in front of them, and a frame that goes round it all.'); };
  let was = 0; try { was = clamp(+localStorage.getItem('soohoo-paint') || 0, 0, PAINTS.length - 1); } catch (e) {} const chips = PAINTS.map((p, i) => { const b = Object.assign(document.createElement('button'), { type: 'button', title: p.name }); b.setAttribute('aria-label', 'Colour: ' + p.name); b.style.setProperty('--c', p.chip); b.onclick = () => put(i); box.append(b); return b; }), put = i => { chips.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); try { localStorage.setItem('soohoo-paint', i); } catch (e) {} garage.loaded.then(m => { if (m.paint !== i) m.colour(i); }); }; put(was);
}

/* ---------- every frame ---------- */
function resize() { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; stage.hud.size(w, h); if (!leaving && !inside && mode !== 'arrive') camera.fov = lens(); camera.updateProjectionMatrix(); if (!fly && mode === 'stand' && !inside) { const q = toPose(VIEWS[place]()); q[3] = near(q[3], cam[3]); for (let k = 0; k < 5; k++) cam[k] = q[k]; } corner.resize?.(); }
new ResizeObserver(resize).observe(host); resize();
const ease = k => (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2), soft = k => k * k * (3 - 2 * k), near01 = k => 1 - Math.exp(-k), clock = new THREE.Clock(), dir = new V3();
let dip = 0, told = false; const untell = () => { if (told) { told = false; hint(''); } };
function frame() {
  requestAnimationFrame(frame); if (frozen) return; const took = clock.getDelta(), dt = Math.min(.05, took), t = clock.elapsedTime;
  if (sea && A.on) { sea.level(inside || diving ? 0 : mode === 'arrive' ? .15 : place === 'sofa' || GAMES[place] ? .45 : place === 'piano' || corner.open ? .7 : 1); sea.tick(); } // the harbour, far below: everywhere up here, but not in a game that has a place of its own
  if (inside && wantDown) downSoon(); if (inside) { piano.duck += (0 - piano.duck) * near01(dt * 3); piano.tick(dt, t, cam); stage.hud.tick(dt, camera); games[inside].tick(dt, t, camera); if (inside) { const g = games[inside]; if (g.draw) g.draw(renderer, camera); else renderer.render(g.place.scene, camera); } return; }
  if (fly) { fly.t = Math.min(1, fly.t + dt / fly.dur); const k = fly.even ? soft(fly.t) : ease(fly.t); for (let i = 0; i < 5; i++) cam[i] = fly.from[i] + (fly.to[i] - fly.from[i]) * k; if (fly.path) { fly.path.getPointAt(k, dir); cam[0] = dir.x; cam[1] = dir.y; cam[2] = dir.z; } if (fly.veil && fly.t > .8) veil.classList.add('on'); if (fly.fov1) { camera.fov = fly.fov0 + (fly.fov1 - fly.fov0) * k; camera.updateProjectionMatrix(); } if (fly.t >= 1) { const f = fly; fly = null; f.done?.(); if (frozen) return; } }
  else { const k = 1 - Math.exp(-dt * 9); head.yaw += (head.ty - head.yaw) * k; head.pitch += (head.tp - head.pitch) * k; for (let i = 0; i < 3; i++) head.at[i] += (head.to[i] - head.at[i]) * k; }
  for (let k = 0; k < 5; k++) eye[k] = cam[k]; for (let k = 0; k < 3; k++) eye[k] += head.at[k]; eye[3] += head.yaw; eye[4] += head.pitch; if (!fly) now()?.sway?.(eye, dt);
  if (mode !== 'held') dip = feet.walk(dt, cam[0] * 1000, cam[2] * 1000, 'wood', .16);
  const yaw = eye[3], pitch = clamp(eye[4], -1.45, 1.45); camera.position.set(eye[0], eye[1] - (reduce ? 0 : dip * .016), eye[2]); dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)).add(camera.position); camera.lookAt(dir);
  door.tick(dt); if (coming) come(dt); if (wantDown) downSoon();
  if (!busy() && place === 'home' && !drag) { if ((still += dt) > 1.2 && Math.cos(yaw) < -.35 && !door.asked) { door.asked = true; door.load(); prepare('../year2/'); } } // you have turned round to the door: the corridor gets ready behind it
  { const k = 1 - Math.exp(-dt * .7), u = city.u; u.sun.value += (evening.sun - u.sun.value) * k; u.moon.value += (evening.moon - u.moon.value) * k; const s = Math.min(1, u.sun.value); dusk.intensity = .22 + .33 * s; sky.intensity = .48 + .27 * s; scene.environmentIntensity = .7 + .3 * s; }
  piano.duck += ((place !== 'piano' && now() && corner.open ? 0 : 1) - piano.duck) * (1 - Math.exp(-dt * 3)); // (a game has the room to itself)
  piano.tick(dt, t, cam); corner.tick(dt, t, cam, place); den.tick(dt, place, t, eye); garage.tick(dt, place === 'moto', t); boards.tick(dt); city.tick(dt, t);
  if (!corner.full) draw();
}

/** The terrace; before it, now and then, what the television shows. */
function draw() { den.broadcast(1 / 60, camera, place); renderer.render(scene, camera); }

/* ---------- coming up through the door ---------- */
const arrival = bag && makeArrival({ scene, renderer, pivot: door.pivot, bag }); let coming = null;
function stand(from) { // in the corridor, in front of the door that is still shut; without its picture, on the doorstep
  const real = from && arrival && !reduce, p = toPose({ p: [0, 1.62, -.1], t: [.6, 1.5, -9] }); door.set(from && !real ? 1 : 0); arrival?.show(!!real); door.box.visible = !real; if (reduce) return; mode = 'arrive'; for (let k = 0; k < 5; k++) cam[k] = p[k];
  if (real) { let at = arrival.at; try { at = JSON.parse(sessionStorage.getItem('roof-from')) || at; } catch (e) {} const { p: e, d } = at; cam[0] = e[0]; cam[1] = e[1]; cam[2] = e[2]; cam[3] = Math.atan2(d[0], -d[2]); cam[4] = Math.asin(d[1]); camera.fov = at.fov; camera.updateProjectionMatrix(); arrival.tick(0, 0); }
}
stand(true); // (made ready behind the door: this is what the first picture shows)
const made = unseen(), welcome = () => { mode = 'stand'; hint(touch ? 'Drag to look round · tap a thing to go there · the door behind you: Year 2' : 'Hold the middle button to look round, the left one to slide · click a thing to go there · the door behind you leads back to Year 2'); told = true; setTimeout(untell, 6500); };
/** the bar goes in, the door swings out, you walk through, and it falls shut behind you */
function come(dt) {
  const c = coming; if (c.up && !A.on && c.t > .05 && (c.held += dt) < .7) return; c.t += dt; if (c.was < .1 && c.t >= .1) { feet.play('open', .55); feet.play('creak', .16, { wait: .3 }); }
  if (c.was < .3 && c.t >= .3) door.to = 1;
  if (c.was < .75 && c.t >= .75) { const to = toPose(VIEWS.home()); to[3] = near(to[3], cam[3]); fly = { from: [...cam], to, t: 0, dur: 3.1, fov0: camera.fov, fov1: lens(), even: true, path: new THREE.CatmullRomCurve3([[cam[0], cam[1], cam[2]], [.03, 1.62, .9], [-.04, 1.64, -.7], to].map(p => new V3(...p))), done: welcome }; }
  if (!c.shut && c.t > 1 && cam[2] < -1.55) { c.shut = c.t; door.to = 0; feet.play('creak', .1, { wait: .2 }); feet.play('open', .3, { wait: 1.25, len: .5 }); }
  arrival.tick(door.open, Math.min(1, c.t / .28)); if (c.shut && door.open === 0 && c.t > c.shut + .5) { coming = null; arrival.show(false); door.box.visible = true; } c.was = c.t;
}
seen(() => {
  const from = window.door.from === 'roof-walk'; heard(); showMute(); clock.getDelta(); resize(); stand(from); const up = from && mayPlay(); if (up || made) setTimeout(up ? A.start : A.open, 60); if (reduce) { city.show(true); return; } // (in from the corridor, the sound comes with you)
  if (from && arrival) { coming = { t: made ? -.05 : -.4, was: -1, shut: 0, up, held: 0 }; return; }
  setTimeout(() => { flyTo(toPose(VIEWS.home()), 1.7, welcome); door.to = 0; if (from) { setTimeout(() => feet.play('creak', .1), 800); setTimeout(() => feet.play('open', .3, { len: .5 }), 1500); } }, from ? 260 : 350);
});
// the browser's own back button brings this very page back: you stand in the middle again
addEventListener('pageshow', e => { if (!e.persisted) return; clock.getDelta(); frozen = leaving = false; fly = null; mode = 'stand'; place = 'home'; const q = toPose(VIEWS.home()); for (let k = 0; k < 5; k++) cam[k] = q[k]; head.yaw = head.pitch = head.ty = head.tp = 0; head.at.fill(0); head.to.fill(0); door.to = 0; coming = null; arrival?.show(false); door.box.visible = true; view('home'); resize(); if (started) ac.resume().catch(() => {}); });
async function openStages() { await garage.load().catch(e => console.warn(e)); await den.load(); if (touch || navigator.connection?.saveData) return; for (const k of [...Object.keys(GAMES), 'moto']) { await wait(120); await bring(k).catch(e => console.error(e)); } } // the figures on the table, then the three places, one after the other, while you look at the harbour (on a phone each only when you stand in front of it)
let on = false; const seenIt = Promise.all([photo, polished]).then(([ok]) => { if (ok) { city.show(!on || reduce); const v = city.u.real.value; city.u.real.value = 1; mirror(); city.u.real.value = v; } }); // the photograph: there before the first picture if it can be, faded in if it comes later
const there = Promise.all([arrival?.ready, ready(renderer, scene, camera), polished, Promise.race([seenIt, new Promise(r => setTimeout(r, 2200))])]); if (!made) A.open(); // (opening the sound device stops everything for a moment: now, while the graphics card builds its shaders, there is nothing to stop)
there.then(() => { if (!shone) mirror(); on = true; frame(); openStages(); D.classList.add('ready3d'); requestAnimationFrame(() => requestAnimationFrame(() => D.classList.add('returned'))); });
if (/^localhost$|^127\./.test(location.hostname)) window.__roof = { THREE, scene, camera, renderer, city, set, boards, piano, corner, den, garage, dive, bring, stage, get inside() { return inside; }, outside: () => outside(), games, door, VIEWS, get place() { return place; }, eye, get busy() { return !!busy(); }, cam, head, go, home, down, A, hits, look(p, t) { mode = 'held'; fly = null; const q = toPose({ p, t }); for (let k = 0; k < 5; k++) cam[k] = q[k]; head.yaw = head.ty = head.pitch = head.tp = 0; }, free() { mode = 'stand'; } };
step.done();
