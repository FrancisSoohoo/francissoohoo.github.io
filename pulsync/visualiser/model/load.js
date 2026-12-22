/* Loads the PULSYNC product exported from Blender (render 17 Dec / PULSYNC render.blend) by
   tools in the PULSYNC repo: pulsync.bin holds positions (float32, mm, the visualiser's frame:
   x = X-201, y = Z, z = 105-Y), normals (int8) and indices per mesh; pulsync.json lists the meshes,
   their materials and each part's offset in the exploded layout (from PULSYNC product.blend).
   Works with any three.js from r128 on. Resolves to [{ name, mesh, ex: [x,y,z] }]. */
window.loadPulsyncModel = function (THREE, base, opt = {}) {
  // the packed copy is a third of the size (tools/pack-pulsync.py); anything that cannot unpack it gets the raw file
  const file = u => fetch(u).then(r => { if (!r.ok) throw Error(u + ' ' + r.status); return r; });
  const raw = () => file(base + 'pulsync.bin').then(r => r.arrayBuffer());
  const bin = typeof DecompressionStream === 'function' ? file(base + 'pulsync.bin.gz').then(r => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()).catch(raw) : raw();
  const linear = !!opt.linearColors; // r160 scenes work in linear colour; the r128 visualiser does not
  return Promise.all([file(base + 'pulsync.json').then(r => r.json()), bin]).then(([man, buf]) => {
    const mats = man.materials.map(m => {
      const c = linear ? m.linear : m.srgb;
      const o = { color: new THREE.Color(c[0], c[1], c[2]), roughness: Math.max(0.12, m.rough), metalness: m.metal };
      if (m.glass) Object.assign(o, { color: new THREE.Color(0xe8f4fa), transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide });
      if (/cloth/i.test(m.name)) o.roughness = 0.95;
      const mat = new THREE.MeshStandardMaterial(o); mat.name = m.name; return mat;
    });
    return man.objects.map(o => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, o.off, o.n * 3), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, o.off + o.n * 12, o.n * 3), 3, true));
      g.setIndex(new THREE.BufferAttribute(o.i32 ? new Uint32Array(buf, o.ioff, o.tri * 3) : new Uint16Array(buf, o.ioff, o.tri * 3), 1));
      g.computeBoundingSphere(); g.computeBoundingBox();
      const mesh = new THREE.Mesh(g, mats[o.mat]);
      mesh.castShadow = !mats[o.mat].transparent; mesh.receiveShadow = true; mesh.name = o.name;
      mesh.userData.blend = true;
      return { name: o.name, mesh, ex: o.ex, mat: mats[o.mat] };
    });
  });
};
