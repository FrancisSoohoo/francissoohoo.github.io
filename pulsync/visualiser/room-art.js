/* The drawing of the machine that hangs beside the desk: six sheets of acrylic, one behind the other in a deep
   frame, each engraved with some of the parts and lit from its edge. The four launchers have the colours of their
   drums. Because the sheets really are apart, the drawing turns as you walk past; pull them out and it comes apart. */
window.pulsyncArt = (THREE, { group, node, box, rbox, mesh, M, canvasTex, sh, COLS, WZ, base }) => {
  const W = 820, H = 1057, X = 2730, Y = 1690, Z = WZ + 38, GAP = 17, OUT = 112;
  const g = node(X, Y, Z), dark = M(0x15120f, { roughness: .5 }), pic = n => { const t = new THREE.TextureLoader().load(base + 'sheets' + n + '.webp'); if ('colorSpace' in t) t.colorSpace = ''; t.anisotropy = 8; return t; }, T = [pic(1), pic(2)];
  box(W + 50, H + 50, 8, M(0x07080b, { roughness: .9 }), 0, 0, 4, false, g);
  for (const s of [-1, 1]) { rbox(26, H + 76, 132, 4, dark, s * (W / 2 + 25), 0, 66, true, g); rbox(W + 76, 26, 132, 4, dark, 0, s * (H / 2 + 25), 66, true, g); }
  const plate = canvasTex(600, 72, (c, w, h) => { c.fillStyle = '#a98a4e'; c.fillRect(0, 0, w, h); c.fillStyle = '#241c0e'; c.font = "700 30px 'JetBrains Mono', monospace"; c.textAlign = 'center'; c.fillText('PULSYNC, TAKEN APART · 拆開睇吓', w / 2, 47); });
  sh.wear(mesh(new THREE.PlaneGeometry(330, 40), M(0xffffff, { map: plate, roughness: .4, metalness: .5 }), 0, -H / 2 - 66, 6, g), 'back');
  // front to back: the case, kick, snare, lid with the palm pad, bass, hi-hat (as they stand when you look from the left)
  const inv = c => { const o = new THREE.Color(c); if (THREE.ColorManagement?.enabled) o.convertLinearToSRGB(); return [o.r, o.g, o.b]; };
  const sheets = [[0, 0, null], [0, 1, 0], [0, 2, 1], [1, 2, null], [1, 0, 2], [1, 1, 3]].map(([t, ch, voice], i) => {
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { tA: { value: T[t] }, ch: { value: new THREE.Vector3(+(ch === 0), +(ch === 1), +(ch === 2)) }, col: { value: new THREE.Vector3(...(voice == null ? i ? [.5, .66, 1] : [.95, .95, 1] : inv(COLS[voice]))) }, k: { value: .8 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D tA; uniform vec3 ch, col; uniform float k; varying vec2 vUv; void main(){ float a = dot(texture2D(tA, vUv).rgb, ch); vec3 c = (col + a * a * 0.3) * a * k; gl_FragColor = vec4(pow(c, vec3(2.2)) * 1.25, 1.0);
        #include <${parseInt(THREE.REVISION) > 151 ? 'colorspace_fragment' : 'encodings_fragment'}>
      }` });
    const o = mesh(new THREE.PlaneGeometry(W, H), m, 0, 0, 0, g); o.receiveShadow = false; o.renderOrder = 4 + (5 - i); return { o, m, voice, rest: 20 + (5 - i) * GAP, out: 60 + (5 - i) * OUT, k: 0 };
  });
  const set = (i, k) => { const s = sheets[i]; s.k = k; s.o.position.z = s.rest + (s.out - s.rest) * k; }; sheets.forEach((s, i) => set(i, 0));
  return { group: g, sheets, set, at: [X, Y, Z], flash(f, still) { for (const s of sheets) s.m.uniforms.k.value = s.voice == null ? .62 : still ? .85 : .5 + .85 * f[s.voice]; } };
};
