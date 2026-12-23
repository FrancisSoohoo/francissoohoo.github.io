// The roof: the last door of the corridor opens here. A volleyball court, a grand piano that faces the harbour, and on the
// wall of the lift machine room the service record, the summary and how to get in touch. Scrolling walks you round it in
// one loop, back to the door; dragging turns your head as far as you like; a click goes to a thing, the next one uses it.
import * as THREE from 'three';
import { makeCity } from './city.js';
import { buildSet, FRONT } from './set.js';
import { buildBoards } from './boards.js';
import { makePiano } from './piano.js';
import { makeCourt } from './court.js';
import { foley } from '../js/foley.js';
import { ready } from '../js/shaders.js';
import { picture } from '../js/picture.js';
import { prepare, seen, unseen, mayPlay } from '../js/next.js';
import { facts, piece } from './content.js';

const $ = id => document.getElementById(id), host = $('roof'), ui = $('ui'), D = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, V3 = THREE.Vector3, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let renderer; try { const gl = window.__gl; renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', ...(gl && { canvas: gl.canvas, context: gl }) }); } catch (e) { D.classList.remove('has3d'); throw e; }
const fullRes = Math.min(devicePixelRatio, 1.75); renderer.setPixelRatio(fullRes); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08; host.prepend(renderer.domElement); renderer.domElement.setAttribute('aria-hidden', 'true');
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .05, 400); scene.fog = new THREE.FogExp2(0x2a2036, .0045);

/* ---------- the evening ---------- */
const city = makeCity(renderer); { // what shiny things reflect: the evening, the lit wall behind you and the lamps on their strings (seen from the piano)
  const s = new THREE.Scene(), glow = (g, r, gr, b, x, y, z) => { const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(r, gr, b), side: THREE.DoubleSide })); o.position.set(x, y, z); s.add(o); }; s.add(city.mesh);
  glow(new THREE.PlaneGeometry(9, 1.7), .5, .36, .22, .6, 1.7, 7.8); glow(new THREE.PlaneGeometry(9, 1.2), .03, .1, .07, .6, .2, 7.8); for (let i = 0; i < 3; i++) glow(new THREE.PlaneGeometry(.9, .5), 7, 4.4, 2.2, -1.6 + i * 2.2, 2.1, 7.7); const bulb = new THREE.SphereGeometry(.11, 8, 6); for (let i = 0; i < 26; i++) glow(bulb, 9, 5.2, 2.6, -9 + i * .72, 2.6 + .5 * Math.cos(i * .75), (i % 2 ? 3.4 : -2.6) - .1 * i); const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(s, 0, .1, 100).texture; pm.dispose(); } scene.add(city.mesh);
const sky = new THREE.HemisphereLight(0x8f9ae0, 0x54465a, 1.3); scene.add(sky);
const sun = new THREE.DirectionalLight(0xffab78, 2.3); sun.position.set(17, 7.2, -30); sun.target.position.set(-1, 0, -6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 12, bottom: -12, near: 1, far: 70 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; scene.add(sun, sun.target);

/* ---------- words and sound ---------- */
let toastT = 0; const say = s => { const t = $('toast'); t.textContent = s; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); };
const hint = s => { const h = $('hint'); if (s) h.innerHTML = s; h.classList.toggle('on', !!s); };
let vol = .55, muted = false; const heard = () => { try { const v = localStorage.getItem('soohoo-volume'); if (v !== null && !isNaN(+v)) vol = v * v / 5500; muted = localStorage.getItem('soohoo-volume-muted') === '1'; } catch (e) {} }; heard(); // one volume for the whole site: the slider of the Year 1 page (js/sound.js), on its curve, 55 being the mix as it is here
let ac = null, master = null, started = false;
const A = { // everything that sounds goes through here
  get c() { return ac; }, get to() { return master; }, get on() { return !!ac && started && !muted && ac.state === 'running'; },
  open() { if (ac) return ac; try { ac = new AudioContext(); } catch (e) { return null; } if (ac.state === 'running') ac.suspend().catch(() => {}); master = ac.createGain(); master.gain.value = muted ? 0 : vol * 1.5; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -8; lim.ratio.value = 6; lim.release.value = .2; master.connect(lim).connect(ac.destination); return ac; },
  start() { if (!A.open() || started) return; started = true; ac.resume().catch(() => {}); feet.warm(); court.sounds(); piano.wake(); },
  ding() { if (!A.on) return; const t = ac.currentTime; for (const [f, w, v] of [[1318.5, 0, .1], [1046.5, .16, .09]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, t + w); g.gain.linearRampToValueAtTime(v, t + w + .005); g.gain.exponentialRampToValueAtTime(.0005, t + w + .9); o.connect(g).connect(master); o.start(t + w); o.stop(t + w + 1); } },
};
const feet = foley(() => (A.on ? { c: ac, to: master } : null));
const showMute = () => { const b = $('mute'), off = muted || !vol; b.textContent = off ? 'Sound off' : 'Sound on'; b.setAttribute('aria-pressed', off); }; showMute();
$('mute').onclick = () => { const off = muted || !vol, none = off && !vol; muted = !off; if (none) vol = .55; try { localStorage.setItem('soohoo-volume-muted', muted ? '1' : '0'); if (none) localStorage.setItem('soohoo-volume', '55'); } catch (e) {} A.start(); if (master) master.gain.setTargetAtTime(muted ? 0 : vol * 1.5, ac.currentTime, .06); showMute(); };
document.addEventListener('visibilitychange', () => { if (!started) return; if (document.hidden) { piano.rest(true); ac.suspend().catch(() => {}); } else ac.resume().then(() => piano.rest(false)).catch(() => {}); });

/* ---------- what is up here ---------- */
const set = buildSet({ renderer, scene }), hits = [];
const boards = buildBoards({ renderer, group: scene, M: set.M, lampAt: set.lampAt, facts, say, sound: k => A[k]?.() }); hits.push(...boards.hits);
for (const [c, i, d, p] of [[0xffa45c, 5.2, 7, set.lampAt[0]], [0xffc58a, 7.5, 6.5, [5.1, 2.62, FRONT - .95]], [0xffb878, 3.6, 9, [2.7, 3.3, -6.6]], [0xffb070, 8, 10, [-4.8, 3, -4.4]]]) { const l = new THREE.PointLight(c, i, d, 1.5); l.position.set(...p); scene.add(l); }
const evening = { sun: 1, moon: .55 }, stage = { renderer, scene, city, camera, A, say, hint, reduce, M: set.M, ui, hits, mood(a, b) { evening.sun = a; evening.moon = b; } }; // every piece brings its own evening
const piano = makePiano(stage), court = makeCourt(stage);

/* the door down: the corridor is a picture taken on its doorstep, laid over a box */
const door = (() => {
  let asked = false; const E = new V3(0, 1.62, -.02), T = new V3(.05, 1.4, 7.9), Fw = T.clone().sub(E).normalize(), R = new V3().crossVectors(Fw, new V3(0, 1, 0)).normalize(), U = new V3().crossVectors(R, Fw), u = { map: { value: null }, on: { value: 0 }, dim: { value: 1 }, E: { value: E }, F: { value: Fw }, R: { value: R }, U: { value: U }, k: { value: new THREE.Vector2(1.2, .77) } };
  const box = new THREE.Mesh(new THREE.BoxGeometry(3.3, 3, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: u, toneMapped: false, vertexShader: 'varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'uniform sampler2D map; uniform float on, dim; uniform vec3 E, F, R, U; uniform vec2 k; varying vec3 vP; void main() { vec3 d = vP - E; float w = dot(d, F); vec2 q = vec2(dot(d, R), dot(d, U)) / (max(w, .001) * k); vec3 c = mix(vec3(.05, .05, .065), texture2D(map, clamp(q * .5 + .5, .002, .998)).rgb, on * smoothstep(-.1, .4, w)); gl_FragColor = vec4(c * dim, 1.);\n#include <colorspace_fragment>\n}' })); box.position.set(0, 1.5, 8); scene.add(box);
  const pivot = new THREE.Group(); pivot.position.set(.496, .004, -.16); scene.add(pivot); const lw = .992, lh = 2.094, part = (a, b, c, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), m); o.position.set(-x, y, z); o.userData.go = 'door'; pivot.add(o); hits.push(o); o.castShadow = true; return o; }, g0 = 1.2, g1 = 1.86, P = set.M.green;
  part(.2, lh, .05, P, .1, lh / 2, 0); part(lw - .72, lh, .05, P, lw / 2, lh / 2, 0); part(.2, lh, .05, P, lw - .1, lh / 2, 0); for (const c of [.28, lw - .28]) { part(.16, g0, .05, P, c, g0 / 2, 0); part(.16, lh - g1, .05, P, c, (lh + g1) / 2, 0); part(.16, g1 - g0, .006, new THREE.MeshStandardMaterial({ color: 0x9fb0b0, roughness: .1, metalness: .2, transparent: true, opacity: .32 }), c, (g0 + g1) / 2, 0); }
  part(lw - .08, .2, .004, set.M.steel, lw / 2, .14, -.028); part(.05, .16, .05, set.M.steel, lw - .1, 1.02, -.05); part(.13, .028, .03, set.M.steel, lw - .15, 1.05, -.075);
  return { pivot, u, open: 0, to: 0, load() { if (asked) return; asked = true; picture('img/corridor.webp').then(t => { t.colorSpace = THREE.SRGBColorSpace; renderer.initTexture(t); u.map.value = t; u.on.value = 1; }, () => { asked = false; }); for (const h of ['', 'year2.css', 'corridor.js']) document.head.append(Object.assign(document.createElement('link'), { rel: 'prefetch', href: '../year2/' + h })); }, E, T };
})();

/* ---------- walking: one way round, in the order you meet things ---------- */
// yaw 0 looks at the harbour, right is positive. Between the points every number runs on a curve that never overshoots.
const WAY = [['start', 0, 1.62, -1.35, .6, 1.42, -9], [0, -2.9, 1.7, -1.55, -4.7, 1.3, -9], ['court', -6, 2.3, -.95, -6, 1.2, -9], [0, -2.1, 1.68, -2.1, 1.7, 1.3, -10], [0, 2.3, 1.64, -3.7, 3.9, 1.1, -10], ['piano', 4.2, 1.76, -5.3, 4.2, 1.03, -10.4], [0, 5.9, 1.66, -5.2, 12.4, 1.5, -5.4], ['wall', 5.1, 1.62, -4.05, 5.1, 1.55, 0], ['door', 0, 1.62, -2.6, 0, 1.4, 0]]
  .map(([id, x, y, z, tx, ty, tz]) => ({ id, v: [x, y, z, Math.atan2(tx - x, -(tz - z)), Math.atan2(ty - y, Math.hypot(tx - x, tz - z))] }));
{ let s = 0; WAY.forEach((w, i) => { if (i) { const a = WAY[i - 1].v; s += Math.hypot(w.v[0] - a[0], w.v[2] - a[2], 1.5 * (w.v[3] - a[3])); } w.s = s; }); }
const LEN = WAY.at(-1).s, at = id => WAY.find(w => w.id === id).s;
const slopes = WAY[0].v.map((_, k) => { const n = WAY.length, d = []; for (let i = 0; i < n - 1; i++) d.push((WAY[i + 1].v[k] - WAY[i].v[k]) / (WAY[i + 1].s - WAY[i].s)); return WAY.map((_, i) => { if (!i || i === n - 1) return 0; const a = d[i - 1], b = d[i]; if (a * b <= 0) return 0; const h0 = WAY[i].s - WAY[i - 1].s, h1 = WAY[i + 1].s - WAY[i].s, w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; return (w1 + w2) / (w1 / a + w2 / b); }); });
function wayAt(s, out) { s = clamp(s, 0, LEN); let i = 0; while (i < WAY.length - 2 && WAY[i + 1].s < s) i++; const h = WAY[i + 1].s - WAY[i].s, t = (s - WAY[i].s) / h, t2 = t * t, t3 = t2 * t; for (let k = 0; k < 5; k++) out[k] = (2 * t3 - 3 * t2 + 1) * WAY[i].v[k] + (t3 - 2 * t2 + t) * h * slopes[k][i] + (-2 * t3 + 3 * t2) * WAY[i + 1].v[k] + (t3 - t2) * h * slopes[k][i + 1]; return out; }
let s = 0, S = 0, glide = null, mode = 'walk', fly = null, zoom = null, leaving = false, push = 0;
const head = { yaw: 0, pitch: 0, ty: 0, tp: 0 }, pose = [0, 0, 0, 0, 0], cam = [...wayAt(0, pose)];
const lens = () => { const a = camera.aspect, k = Math.tan(25 * Math.PI / 180); return clamp(2 * Math.atan(a >= 1.5 ? k : k * 1.5 / a) * 180 / Math.PI, 50, 74); };
const toPose = (p, t) => [p[0], p[1], p[2], Math.atan2(t[0] - p[0], -(t[2] - p[2])), Math.atan2(t[1] - p[1], Math.hypot(t[0] - p[0], t[2] - p[2]))];
const near = (a, b) => { while (a - b > Math.PI) a -= 2 * Math.PI; while (a - b < -Math.PI) a += 2 * Math.PI; return a; };
const view = v => { if (ui.dataset.view !== v) ui.dataset.view = v; };
const busy = () => fly || leaving || mode === 'arrive';
function walkBy(d) {
  A.start(); if (busy()) return; if (!$('sheet').hidden) return; if (zoom) { if (d < 0 || (push += d) > 300) { push = 0; back(); } return; } if (court.playing || piano.playing) { if (Math.abs(push += d) > 420) { push = 0; court.stop(); piano.endGame(); } return; }
  push = 0; glide = null; const was = s; s = clamp(s + d * .0058, 0, LEN); if (was >= LEN && d > 0 && (doorPush += d) > 520) { doorPush = 0; down(); } else if (d < 0) doorPush = 0;
}
let doorPush = 0;
function goTo(id, done) { // on foot, at an easy pace
  A.start(); if (busy()) return; const go = () => { const to = at(id); head.ty = head.tp = 0; if (reduce || Math.abs(to - S) < .02) { s = S = to; done?.(); return; } glide = { a: S, b: to, t: 0, dur: clamp(Math.abs(to - S) * .27 + .5, .9, 5.4), done }; };
  court.stop(); piano.endGame(); if (zoom) back(go); else go();
}
function zoomTo(id) { // from the wall, close up to one of its boards
  if (busy()) return; const go = () => { const v = boards.view(id, camera.aspect, camera.fov); zoom = id; view('moving'); flyTo(toPose(v.p, v.t), 1.15, () => { view(id === 'panel' ? 'panel' : 'read'); $(id === 'panel' ? 'row-panel' : 'read-text').focus?.({ preventScroll: true }); if (id !== 'panel' && camera.aspect < .9) openSheet(id); }); };
  if (zoom === id) return; if (Math.abs(S - at('wall')) > 1.2 && !zoom) goTo('wall', go); else go();
}
function flyTo(to, dur, done) { const from = [...cam]; to = [...to]; to[3] = near(to[3], from[3]); head.ty = head.tp = 0; if (reduce) { for (let k = 0; k < 5; k++) cam[k] = to[k]; head.yaw = head.pitch = 0; done?.(); return; } fly = { from, to, h0: head.yaw, h1: head.pitch, t: 0, dur, done }; }
function back(done) { boards.over(-1); if (!zoom) { done?.(); return; } zoom = null; view('moving'); flyTo(wayAt(s = S, pose), .95, () => { view('walk'); done?.(); }); }
function down() { // back to the corridor
  if (leaving || busy()) return; const go = () => { leaving = true; view('leaving'); door.load(); door.to = 1; feet.play('open', .5); feet.play('creak', .16, { wait: .2 }); piano.fade(1.6); if (reduce) return leave(); setTimeout(() => { fly = { from: [...cam], to: [0, 1.62, -.02, near(Math.atan2(.05, -7.92), cam[3]), Math.atan2(-.22, 7.92)], h0: head.yaw, h1: head.pitch, t: 0, dur: 2, fov0: camera.fov, fov1: camera.aspect < .8 ? 72 : 55, even: true, done: leave }; head.ty = head.tp = 0; }, 420); };
  if (Math.abs(S - at('door')) > .8) { prepare('../year2/'); goTo('door', go); } else go();
}
let frozen = false;
function leave() { let snap = null; if (!reduce) try { renderer.render(scene, camera); snap = renderer.domElement.toDataURL('image/jpeg', .82); } catch (e) {} frozen = true; try { sessionStorage.setItem('roof-back', '1'); if (snap) sessionStorage.setItem('roof-down-snap', snap); } catch (e) { try { sessionStorage.removeItem('roof-down-snap'); } catch (_) {} } location.href = '../year2/'; }

/* ---------- the record as text ---------- */
let sheetFrom = null;
async function openSheet(id) { const box = $('sheet-in'), h = document.createElement('h2'); h.id = 'sheet-title'; h.textContent = id === 'plate' ? 'Summary' : 'Service record'; const c = await piece(id === 'plate' ? '.spec--hero .spec-table' : '#record .bom').catch(() => null); if (!c) { say('Could not load it. It is also in the list view.'); return; } box.replaceChildren(h, c); sheetFrom = document.activeElement; $('sheet').hidden = false; box.scrollTop = 0; box.focus({ preventScroll: true }); }
function closeSheet() { if ($('sheet').hidden) return false; $('sheet').hidden = true; sheetFrom?.focus?.({ preventScroll: true }); if (camera.aspect < .9 && zoom) back(); return true; }
$('read-text').onclick = () => openSheet(zoom || 'record'); $('sheet-x').onclick = closeSheet; $('sheet').addEventListener('click', e => { if (e.target === $('sheet')) closeSheet(); });
$('sheet').addEventListener('keydown', e => { if (e.key === 'Tab') { const f = [$('sheet-x'), ...$('sheet-in').querySelectorAll('a')], i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus(); } });
for (const [i, [k, , v]] of boards.ways.entries()) { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'cor-btn cor-btn--ghost', textContent: k, title: v }); b.style.textTransform = 'none'; b.onclick = () => boards.press(i); $('row-panel').prepend(b); if (i) $('row-panel').insertBefore(b, $('row-panel').children[i + 1] || null); }

/* ---------- pointer, keys ---------- */
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), el = renderer.domElement; let drag = null;
const aim = e => { const r = el.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(ptr, camera); return ray; };
const pick = e => { const h = aim(e).intersectObjects(hits, false).find(q => q.object.visible !== false); return h || null; };
el.addEventListener('pointermove', e => {
  if (drag && !drag.used) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.on && Math.hypot(dx, dy) > 6) { drag.on = true; glide = null; } if (drag.on) { const k = camera.fov / 57.3 / el.clientHeight; if (drag.touch) { if (!drag.way) drag.way = Math.abs(dx) > Math.abs(dy) ? 'turn' : 'walk'; if (drag.way === 'walk') { walkBy((drag.ly - e.clientY) * 3.2); drag.ly = e.clientY; } else head.ty = drag.yaw - dx * k * 1.6; } else { head.ty = drag.yaw - dx * k * 1.15; head.tp = clamp(drag.pitch + dy * k * 1.15, -1.25, 1.25); } } if (drag.on) return; }
  if (court.playing) { court.point(aim(e)); return; } if (busy()) return;
  const h = pick(e), d = h?.object.userData || null; el.style.cursor = d ? 'pointer' : 'grab'; if (zoom === 'panel') boards.over(d?.way ?? -1); piano.over(h);
});
el.addEventListener('pointerdown', e => { A.start(); if (e.button === 2 || drag) return; if (court.playing) { court.point(aim(e)); court.hit(); return; } const h = busy() ? null : pick(e); drag = { x: e.clientX, y: e.clientY, ly: e.clientY, yaw: head.ty, pitch: head.tp, touch: e.pointerType === 'touch', on: false, used: false, hit: h, id: e.pointerId }; if (h && piano.near && piano.down(h)) drag.used = true; try { el.setPointerCapture(e.pointerId); } catch (_) {} });
const up = e => { const d = drag; drag = null; piano.up(); if (!d || d.used || d.on || busy() || court.playing || e.type === 'pointercancel') return; const u = d.hit?.object.userData; if (!u) { if (zoom) back(); return; } click(u, d.hit); };
el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
function click(u, h) {
  if (zoom) { if (zoom === 'panel' && u.way !== undefined) boards.press(u.way); else if (u.go === zoom) { if (zoom !== 'panel') openSheet(zoom); } else if (['record', 'plate', 'panel'].includes(u.go)) zoomTo(u.go); else back(); return; }
  if (u.go === 'court') { if (Math.abs(S - at('court')) < 1.4) court.start(); else goTo('court'); } else if (u.go === 'piano') { if (piano.near) piano.click(u, h); else goTo('piano'); } else if (u.go === 'door') down(); else if (u.go === 'wall') goTo('wall'); else if (u.go) zoomTo(u.go);
}
el.addEventListener('contextmenu', e => { e.preventDefault(); stepBack(); });
function stepBack() { if (closeSheet()) return true; if (busy()) return true; if (court.playing) { court.stop(); return true; } if (piano.playing) { piano.endGame(); return true; } if (zoom) { back(); return true; } return false; }
host.addEventListener('wheel', e => { if (!$('sheet').hidden) return; e.preventDefault(); walkBy(clamp(e.deltaY * (e.deltaMode ? 32 : 1), -240, 240)); }, { passive: false });
addEventListener('keydown', e => {
  if (e.key === 'Escape') { stepBack(); return; } if (!$('sheet').hidden || e.ctrlKey || e.metaKey || e.altKey) return; if (piano.key(e, true) || court.key(e, true)) { e.preventDefault(); return; } if (/^(BUTTON|A)$/.test(document.activeElement?.tagName || '') && (e.key === ' ' || e.key === 'Enter')) return;
  const d = { ArrowDown: 130, ArrowUp: -130, PageDown: 600, PageUp: -600, w: 130, s: -130 }[e.key]; if (d) { e.preventDefault(); walkBy(d); } else if (e.key === 'ArrowLeft') head.ty -= .22; else if (e.key === 'ArrowRight') head.ty += .22;
});
addEventListener('keyup', e => { piano.key(e, false); court.key(e, false); });
for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => { const k = b.dataset.go; if (['record', 'plate', 'panel'].includes(k)) zoomTo(k); else goTo(k); };
for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => stepBack();
$('court-go').onclick = () => { A.start(); court.start(); }; $('to-record').onclick = () => zoomTo('record'); $('to-contact').onclick = () => zoomTo('panel'); $('door-go').onclick = down;
$('to-year2').onclick = e => { if (e.ctrlKey || e.metaKey || e.shiftKey || e.button || leaving) return; e.preventDefault(); if (busy()) return; down(); };

/* ---------- every frame ---------- */
function resize() { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; if (!leaving) camera.fov = lens(); camera.updateProjectionMatrix(); if (zoom && !fly) { const v = boards.view(zoom, camera.aspect, camera.fov), q = toPose(v.p, v.t); q[3] = near(q[3], cam[3]); for (let k = 0; k < 5; k++) cam[k] = q[k]; } }
new ResizeObserver(resize).observe(host); resize();
const ease = k => (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2), soft = k => k * k * (3 - 2 * k), clock = new THREE.Clock(), dir = new V3();
let dip = 0, playK = 0, told = false; const untell = () => { if (told) { told = false; hint(''); } };
function frame() {
  requestAnimationFrame(frame); if (frozen) return; const took = clock.getDelta(), dt = Math.min(.05, took), now = clock.elapsedTime;
  if (glide) { glide.t = Math.min(1, glide.t + dt / glide.dur); s = S = glide.a + (glide.b - glide.a) * soft(glide.t); if (glide.t >= 1) { const g = glide; glide = null; g.done?.(); } } else if (S !== s) { S += (s - S) * (1 - Math.exp(-dt * 4.6)); if (Math.abs(s - S) < .001) S = s; const w = Math.exp(-dt * 1.6); if (!drag?.on) { head.ty *= w; head.tp *= w; } } // (walking on brings your head round to the way again)
  if (fly) { fly.t = Math.min(1, fly.t + dt / fly.dur); const k = fly.even ? soft(fly.t) : ease(fly.t); for (let i = 0; i < 5; i++) cam[i] = fly.from[i] + (fly.to[i] - fly.from[i]) * k; head.yaw = fly.h0 * (1 - k); head.pitch = fly.h1 * (1 - k); if (fly.fov1) { camera.fov = fly.fov0 + (fly.fov1 - fly.fov0) * k; camera.updateProjectionMatrix(); } if (fly.t >= 1) { const f = fly; fly = null; f.done?.(); if (frozen) return; } }
  else if (!zoom && mode === 'walk' && !leaving) wayAt(S, cam);
  if ((playK += ((court.playing ? 1 : 0) - playK) * (1 - Math.exp(-dt * 2.6))) > .001 && !zoom && !leaving && !fly) { const p = camera.aspect < .8 ? 1.7 : 1; cam[1] += .5 * p * playK; cam[2] += 1.75 * p * playK; cam[4] -= .035 * p * playK; } // playing: a step back and up, to see the whole court
  if (!fly) { const k = 1 - Math.exp(-dt * 9); head.yaw += (head.ty - head.yaw) * k; head.pitch += (head.tp - head.pitch) * k; }
  dip = feet.walk(dt, cam[0] * 1000, cam[2] * 1000, 'hard', zoom || fly?.even ? .12 : .22);
  const yaw = cam[3] + head.yaw, pitch = clamp(cam[4] + head.pitch, -1.45, 1.45); camera.position.set(cam[0], cam[1] - (reduce ? 0 : dip * .016), cam[2]); dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)).add(camera.position); camera.lookAt(dir);
  if (told && S > 1.2) untell(); if (zoom) piano.near = false; if (!busy() && !zoom) { const dc = Math.abs(S - at('court')), dp = Math.abs(S - at('piano')); piano.near = dp < 1.1; const v = court.playing || piano.playing ? 'play' : dc < 1.1 ? 'court' : dp < 1.1 ? 'piano' : Math.abs(S - LEN) < .6 ? 'door' : 'walk'; view(v); }
  if (door.open !== door.to) { door.open += (door.to - door.open) * (1 - Math.exp(-dt * 3.4)); if (Math.abs(door.to - door.open) < .001) door.open = door.to; door.pivot.rotation.y = door.open * 1.7; set.doorOpen(door.open > 0); } if (S > at('wall') - 3) { door.load(); if (S > at('door') - .8 && s === S && !busy()) prepare('../year2/'); }
  { const k = 1 - Math.exp(-dt * .7), u = city.u; u.sun.value += (evening.sun - u.sun.value) * k; u.moon.value += (evening.moon - u.moon.value) * k; sun.intensity = 2.3 * (.18 + .82 * Math.min(1, u.sun.value)); sky.intensity = 1.05 + .25 * u.sun.value + .12 * u.moon.value; }
  piano.tick(dt, now, cam); court.tick(dt, now, cam); boards.tick(dt); city.tick(dt, now); const flick = .92 + .08 * Math.sin(now * 1.7); set.glow.material.opacity = .8 * flick;
  renderer.render(scene, camera);
}

/* ---------- coming up through the door ---------- */
function stand(from) { const p = toPose([0, 1.62, -.1], [.6, 1.5, -9]); door.open = door.to = from ? 1 : 0; door.pivot.rotation.y = door.open * 1.7; set.doorOpen(from); if (!reduce) { mode = 'arrive'; for (let k = 0; k < 5; k++) cam[k] = p[k]; } }
stand(true); // (made ready behind the door: this is what the first picture shows)
const made = unseen();
seen(() => {
  const from = window.door.from === 'roof-walk'; heard(); showMute(); clock.getDelta(); resize(); stand(from); const up = from && mayPlay(); if (up || made) setTimeout(up ? A.start : A.open, 60); if (reduce) return; // (in from the corridor, the sound comes with you)
  setTimeout(() => { flyTo(wayAt(0, pose), 1.9, () => { mode = 'walk'; hint(matchMedia('(hover: none)').matches ? 'Swipe up to walk · sideways to turn your head' : 'Scroll to look round · drag to turn your head'); told = true; setTimeout(untell, 5200); }); door.to = 0; if (from) { setTimeout(() => feet.play('creak', .1), 800); setTimeout(() => feet.play('open', .3, { len: .5 }), 1500); } }, from ? 260 : 350);
});
// the browser's own back button brings this very page back: you stand inside the door again
addEventListener('pageshow', e => { if (!e.persisted) return; clock.getDelta(); frozen = leaving = false; fly = zoom = glide = null; mode = 'walk'; s = S = LEN; wayAt(S, cam); head.yaw = head.pitch = head.ty = head.tp = 0; door.to = 0; resize(); if (started) ac.resume().catch(() => {}); });
renderer.shadowMap.needsUpdate = true;
const there = ready(renderer, scene, camera); if (!made) A.open(); // (opening the sound device stops everything for a moment: now, while the graphics card builds its shaders, there is nothing to stop)
there.then(() => { frame(); D.classList.add('ready3d'); requestAnimationFrame(() => requestAnimationFrame(() => D.classList.add('returned'))); });
if (/^localhost$|^127\./.test(location.hostname)) window.__roof = { THREE, scene, camera, renderer, city, set, boards, piano, court, door, WAY, at, get s() { return S; }, set s(v) { s = S = v; glide = null; }, cam, head, goTo, zoomTo, down, A, look(p, t) { mode = 'held'; const q = toPose(p, t); for (let k = 0; k < 5; k++) cam[k] = q[k]; head.yaw = head.ty = head.pitch = head.tp = 0; }, free() { mode = 'walk'; } };
