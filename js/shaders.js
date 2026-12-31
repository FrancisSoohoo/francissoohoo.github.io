/* The longest wait when a room opens for the first time is for its shaders. Drawn at once, the page stands still for each of
   them in turn; asked for together, the graphics driver builds them side by side while the page stays alive.
   ready(renderer, scene, camera, { composer or target, screen }) resolves when what is in the scene, its shadows and the passes need
   is there; target says what the frames are drawn into, if that is not the screen itself, and screen is a scene of its own that
   then puts them on it. The page has nothing to do in the meantime, so it hands the graphics card the pictures. */
import * as THREE from 'three';
// See-through things with two sides are drawn by three in two turns, each time with their shader looked up as if it were new. One will do.
export const once = root => { root.traverse(o => { for (const m of [].concat(o.material || [])) if (m.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = true; }); return root; };
/** Hands every picture in the scene to the graphics card now (those already there cost nothing), so that turning your head later has none to wait for. */
export function upload(renderer, scene) { for (const t of pictures(scene)) send(renderer, t); }
const send = (renderer, t) => { const i = t.image; if (t.version > 0 && i && i.complete !== false && (i.width || t.isCompressedTexture)) renderer.initTexture(t); };
// known: the materials looked at before, which are passed over
function pictures(scene, known) {
  const all = new Set(), put = t => { if (t?.isTexture && !t.isRenderTargetTexture) all.add(t); };
  scene.traverse(o => { for (const m of [].concat(o.material || [])) { if (known?.has(m)) continue; known?.add(m); for (const k in m) put(m[k]); if (m.uniforms) for (const k in m.uniforms) put(m.uniforms[k]?.value); } }); return all;
}
/** For building a room in steps: await step() between two of them. The page draws and answers in between, and the graphics card works on
    the pictures painted so far while the next part is built. A click on something that matches `late` waits for step.done(), when there
    is a room to answer it. (Not a timer in here: browsers hold those back in a tab behind another.) */
export function inSteps(renderer, scene, late) {
  const known = new Set(), c = new MessageChannel(); let click = null, go = null; c.port1.onmessage = () => go();
  const keep = e => { const t = e.target.closest?.(late); if (t && !t.closest('dialog')) { e.preventDefault(); e.stopImmediatePropagation(); click = t; } }, stop = () => { removeEventListener('click', keep, true); c.port1.close(); };
  addEventListener('click', keep, true); addEventListener('list-view', stop, { once: true }); // (it did not work out: js/door.js)
  const step = () => { for (const t of pictures(scene, known)) send(renderer, t); return new Promise(r => { go = r; c.port2.postMessage(0); }); };
  step.done = () => { stop(); click?.click(); }; return step;
}
export async function ready(renderer, scene, camera, { composer = null, target = null, screen = null, most = 5000 } = {}) {
  once(scene); if (target) renderer.setRenderTarget(target);
  renderer.debug.checkShaderErrors = false; // (asking for each one's messages is a wait of its own)
  const was = target ? null : renderer.getRenderTarget(), quad = new THREE.PlaneGeometry(2, 2), none = new THREE.Scene(), left = new Set(), ask = (o, s) => { for (const m of renderer.compile(o, camera, s)) left.add(m); };
  if (composer) { // the frames are drawn into the composer's picture first, and the shaders have to know that
    const mats = new Set(), passes = new THREE.Group(), last = composer.passes[composer.passes.length - 1];
    for (const p of composer.passes) if (p !== last) for (const v of Object.values(p)) for (const m of Array.isArray(v) ? v : [v]) if (m?.isMaterial) mats.add(m);
    for (const m of mats) passes.add(new THREE.Mesh(quad, m));
    if (last.material) { // the last pass finds out how to put colours on the screen when it is first drawn: here with nothing to draw on
      const { outputColorSpace, toneMapping, toneMappingExposure } = renderer, nil = () => { }; last.render({ outputColorSpace, toneMapping, toneMappingExposure, setRenderTarget: nil, clear: nil, render: nil }, null, composer.readBuffer);
      renderer.setRenderTarget(null); ask(new THREE.Mesh(quad, last.material), none);
    }
    renderer.setRenderTarget(composer.readBuffer); ask(passes, none);
  }
  if (screen) { const into = renderer.getRenderTarget(); renderer.setRenderTarget(null); ask(screen, none); renderer.setRenderTarget(into); }
  ask(scene);
  if (renderer.shadowMap.enabled) { // shadows are drawn by a plain material and without the fog, into a picture of their own and not on the screen: one for lamps, one for spots and the sun
    const own = new THREE.WebGLRenderTarget(1, 1); renderer.setRenderTarget(own); let lamp = false, spot = false; scene.traverseVisible(o => { if (o.isLight && o.castShadow) o.isPointLight ? lamp = true : spot = true; });
    const fog = scene.fog, kinds = new Set(); scene.fog = null;
    scene.traverse(o => {
      if (o.isMesh && o.castShadow) for (const { map, alphaMap, alphaTest, side: s, shadowSide } of [].concat(o.material)) {
        const side = shadowSide ?? [THREE.BackSide, THREE.FrontSide, THREE.DoubleSide][s], id = [side, !!map, !!alphaMap, alphaTest > 0, !!o.isInstancedMesh].join(); if (kinds.has(id)) continue; kinds.add(id);
        for (const material of [lamp && new THREE.MeshDistanceMaterial({ map, alphaMap, alphaTest, side }), spot && new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaMap, alphaTest, side })]) if (material) ask(Object.assign(Object.create(o), { material, children: [] }), scene);
      }
    }); scene.fog = fog; own.dispose();
  }
  renderer.setRenderTarget(was);
  // (three has compileAsync for this, but that stops with an error when a material is thrown away while it is still asking)
  const t0 = performance.now(), todo = pictures(scene).values();
  const look = done => {
    for (const m of left) { const p = renderer.properties.get(m).currentProgram; if (!p || p.isReady()) left.delete(m); } const t = performance.now(); if (!left.size || t - t0 > most) return done();
    let more; do { const { value } = more = todo.next(); if (value) send(renderer, value); } while (!more.done && performance.now() - t < 8); setTimeout(look, more.done ? 10 : 0, done); // (what is not handed over by then goes with the first frame it is seen in)
  };
  await new Promise(look);
}
/** For one thing that joins a scene later: its shaders are built before it is added, so that the frame it appears in has nothing to wait for.
    targets: where it will be drawn (null is the screen); a picture inside the scene, such as a television, needs shaders of its own. */
export async function joining(renderer, thing, camera, scene, targets = [null], most = 5000) {
  once(thing); upload(renderer, thing); renderer.debug.checkShaderErrors = false; const was = renderer.getRenderTarget(), left = new Set();
  for (const t of targets) { renderer.setRenderTarget(t); for (const m of renderer.compile(thing, camera, scene)) { const p = renderer.properties.get(m).currentProgram; if (p) left.add(p); } } renderer.setRenderTarget(was);
  const t0 = performance.now(); return new Promise(done => { const look = () => { for (const p of left) if (p.isReady()) left.delete(p); if (!left.size || performance.now() - t0 > most) done(); else setTimeout(look, 10); }; look(); });
}
