/* The longest wait when a room opens for the first time is for its shaders. Drawn at once, the page stands still for each of
   them in turn; asked for together, the graphics driver builds them side by side while the page stays alive.
   ready(renderer, scene, camera, { composer or target }) resolves when what is in the scene, its shadows and the passes need is
   there; the last one says what the frames are drawn into, if that is not the screen itself. */
import * as THREE from 'three';
// See-through things with two sides are drawn by three in two turns, each time with their shader looked up as if it were new. One will do.
export const once = root => { root.traverse(o => { for (const m of [].concat(o.material || [])) if (m.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = true; }); return root; };
/** Hands every picture in the scene to the graphics card now (those already there cost nothing), so that turning your head later has none to wait for. */
export function upload(renderer, scene) {
  const seen = new Set(), put = t => { if (!t?.isTexture || t.isRenderTargetTexture || seen.has(t)) return; seen.add(t); const i = t.image; if (t.version > 0 && i && i.complete !== false && (i.width || t.isCompressedTexture)) renderer.initTexture(t); };
  scene.traverse(o => { for (const m of [].concat(o.material || [])) { for (const k in m) put(m[k]); if (m.uniforms) for (const k in m.uniforms) put(m.uniforms[k]?.value); } });
}
export async function ready(renderer, scene, camera, { composer = null, target = null, most = 5000 } = {}) {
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
  ask(scene);
  if (renderer.shadowMap.enabled) { // shadows are drawn by a plain material and without the fog: one for lamps, one for spots and the sun
    let lamp = false, spot = false; scene.traverseVisible(o => { if (o.isLight && o.castShadow) o.isPointLight ? lamp = true : spot = true; });
    const fog = scene.fog, kinds = new Set(); scene.fog = null;
    scene.traverse(o => {
      if (o.isMesh && o.castShadow) for (const { map, alphaMap, alphaTest, side: s, shadowSide } of [].concat(o.material)) {
        const side = shadowSide ?? [THREE.BackSide, THREE.FrontSide, THREE.DoubleSide][s], id = [side, !!map, !!alphaMap, alphaTest > 0, !!o.isInstancedMesh].join(); if (kinds.has(id)) continue; kinds.add(id);
        for (const material of [lamp && new THREE.MeshDistanceMaterial({ map, alphaMap, alphaTest, side }), spot && new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaMap, alphaTest, side })]) if (material) ask(Object.assign(Object.create(o), { material, children: [] }), scene);
      }
    }); scene.fog = fog;
  }
  renderer.setRenderTarget(was);
  // (three has compileAsync for this, but that stops with an error when a material is thrown away while it is still asking)
  const t0 = performance.now(), look = done => { for (const m of left) { const p = renderer.properties.get(m).currentProgram; if (!p || p.isReady()) left.delete(m); } if (!left.size || performance.now() - t0 > most) done(); else setTimeout(look, 10, done); };
  await new Promise(look);
}
/** For one thing that joins a scene later: its shaders are built before it is added, so that the frame it appears in has nothing to wait for.
    targets: where it will be drawn (null is the screen); a picture inside the scene, such as a television, needs shaders of its own. */
export async function joining(renderer, thing, camera, scene, targets = [null], most = 5000) {
  once(thing); upload(renderer, thing); renderer.debug.checkShaderErrors = false; const was = renderer.getRenderTarget(), left = new Set();
  for (const t of targets) { renderer.setRenderTarget(t); for (const m of renderer.compile(thing, camera, scene)) { const p = renderer.properties.get(m).currentProgram; if (p) left.add(p); } } renderer.setRenderTarget(was);
  const t0 = performance.now(); return new Promise(done => { const look = () => { for (const p of left) if (p.isReady()) left.delete(p); if (!left.size || performance.now() - t0 > most) done(); else setTimeout(look, 10); }; look(); });
}
