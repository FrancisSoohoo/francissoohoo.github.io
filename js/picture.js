/* A large picture for a 3D room. The browser unpacks it away from the page and already the right way up, so that the graphics
   card takes it in a third of the time and nothing on screen stops for it. Where that cannot be had, the ordinary way. */
import * as THREE from 'three';
import { unseen } from './next.js';
const quick = 'createImageBitmap' in window && /Chrome\/|Firefox\/(9[89]|\d{3})/.test(navigator.userAgent);
async function unpacked(url) {
  const im = await createImageBitmap(await (await fetch(url)).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = new THREE.Texture(im);
  t.flipY = false; t.needsUpdate = true; t.onUpdate = () => { im.close(); t.onUpdate = null; }; return t; // (the card has it now: the page need not keep it as well)
}
async function plain(url) { const t = await new THREE.TextureLoader().loadAsync(url); if (!unseen()) await t.image.decode?.().catch(() => { }); return t; }
/** The picture as a texture that still has to go to the card (renderer.initTexture). soft: with smaller copies, for a picture seen from afar. */
export async function picture(url, soft = false) {
  const t = await (quick ? unpacked(url).catch(() => plain(url)) : plain(url)); if (!soft) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } return t;
}
