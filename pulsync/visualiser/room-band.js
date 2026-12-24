/* What stands and hangs in the studio, besides the desk: the lamps (every instrument has its own), the carpets, the plant,
   the chair, the drum kit and the wind instruments. room-kit.js calls these while it builds the room, in mm, so both pages
   that show the room get the same things. A lamp is a shape, a pool of light in the room's light picture (room-shell.js),
   and one light that only its instrument sees. */
window.pulsyncBand = function (THREE, K) {
  const { group, M, mesh, box, cyl, node, rbox, basic, canvasTex, canvasSteps, rnd, sh, FLOOR, SHADOW } = K;
  const V = (x, y, z) => new THREE.Vector3(x, y, z), curve = pts => new THREE.CatmullRomCurve3(pts.map(p => V(...p)));
  const numbers = t => { if ('colorSpace' in t) t.colorSpace = ''; return t; }; // a picture that is not a colour
  const tube = (pts, r, m, parent, seg = 24, rs = 8, cast = true) => mesh(new THREE.TubeGeometry(curve(pts), seg, r, rs), m, 0, 0, 0, parent, cast);
  const lathe = (pts, m, x, y, z, parent, seg = 32, cast = true) => mesh(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg), m, x, y, z, parent, cast);
  const mBrass = M(0xb58a3e, { metalness: .88, roughness: .3 }), mBlk = M(0x131315, { roughness: .45, metalness: .3 }), mChrome = M(0xd0d3d8, { metalness: .95, roughness: .18 }), mAlu = M(0xb9bcc2, { metalness: .85, roughness: .28 });
  const bulb = basic({ color: 0xffdca6 }), haze = new THREE.MeshBasicMaterial({ map: K.glowTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, color: 0x7a5228 });
  const glowAt = (r, x, y, z, parent) => { const m = mesh(new THREE.PlaneGeometry(r * 2, r * 2), haze, x, y, z, parent); m.receiveShadow = false; return m; };
  haze.userData.join = true; const fit = node(0, 0, 0); // every fixed lamp hangs in here, so that they can be joined
  // what the pointer feels for: a plain shape, never drawn. The detailed parts themselves are not asked (quicker, and a click cannot slip through between two rods)
  const ghost = new THREE.MeshBasicMaterial(), deaf = () => {}, feel = (parent, geo, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, ghost); m.position.set(x, y, z); m.visible = false; m.userData.hit = true; parent.add(m); return m; }, mute = root => root.traverse(o => { if (o.isMesh && !o.userData.hit) o.raycast = deaf; });
  const inKit = (o, p) => { o.updateWorldMatrix(true, false); return V(...p).applyMatrix4(o.matrixWorld).toArray(); };

  /* ---------- lamps: each returns where its light is ---------- */
  // a brass picture light on the wall, w wide, over something that hangs there. ry: which way the wall faces
  function picture(x, y, z, ry, w = 240, I = .55, reach = 150) {
    const g = node(x, y, z, fit, ry), n = [Math.sin(ry), 0, Math.cos(ry)];
    cyl(26, 26, 10, mBrass, 0, 0, 5, false, g, 24).rotation.x = Math.PI / 2; tube([[0, 0, 8], [0, 34, 46], [0, 52, reach * .7], [0, 24, reach]], 5, mBrass, g, 18, 8, false);
    const s = mesh(new THREE.CylinderGeometry(24, 24, w, 20, 1, true, -Math.PI * .1, Math.PI * 1.2), M(0xb58a3e, { metalness: .88, roughness: .3, side: THREE.DoubleSide }), 0, 14, reach, g); s.rotation.set(0, 0, Math.PI / 2);
    for (const k of [-1, 1]) cyl(24, 24, 3, mBrass, k * w / 2, 14, reach, false, g, 20).rotation.z = Math.PI / 2;
    const b = cyl(8, 8, w - 24, bulb, 0, 8, reach, false, g, 10); b.rotation.z = Math.PI / 2; b.receiveShadow = false; glowAt(w * .5, 0, 2, reach + 2, g);
    const p = [x + n[0] * reach, y + 4, z + n[2] * reach]; sh.light(1, p, I, { d: [-n[0] * .34, -.94, -n[2] * .34], c0: .34, c1: .97 }); return p;
  }
  // a clip-on lamp with a bending neck, on a stand or a case; from: where it is clipped, tip: where the head is, to: what it lights
  function goose(parent, from, tip, to, I = .4, size = 1) {
    const [a, b, c] = [from, tip, to].map(p => V(...p)), d = c.clone().sub(b).normalize(), g = node(...tip, parent);
    rbox(34 * size, 26 * size, 40 * size, 5, mBlk, ...from, true, parent); const up = Math.max(80, b.y - a.y) * .75;
    mesh(new THREE.TubeGeometry(new THREE.CubicBezierCurve3(a, a.clone().add(V(0, up, 0)), b.clone().addScaledVector(d, -120 * size), b.clone().addScaledVector(d, -40 * size)), 28, 5 * size, 8), mBlk, 0, 0, 0, parent, true);
    g.quaternion.setFromUnitVectors(V(0, -1, 0), d); const m = mesh(new THREE.LatheGeometry([[0, 46], [15, 46], [19, 38], [22, 10], [36, -16], [34, -16], [20, 8], [0, 14]].map(([x, y]) => new THREE.Vector2(x * size, y * size)), 24), M(0x17181b, { roughness: .4, metalness: .4, side: THREE.DoubleSide }), 0, 0, 0, g, true); m.castShadow = false;
    const e = mesh(new THREE.SphereGeometry(15 * size, 16, 10), bulb, 0, -4 * size, 0, g); e.receiveShadow = false; const h = glowAt(80 * size, 0, -18 * size, 0, g); h.rotation.x = Math.PI / 2;
    const p = inKit(parent, tip), q = inKit(parent, to), v = V(...q).sub(V(...p)).normalize(); sh.light(1, p, I, { d: v.toArray(), c0: .5, c1: .96 }); return p;
  }
  // a small can on the floor that shines up at something
  function floorSpot(x, z, to, I = .5, y = FLOOR) {
    const g = node(x, y, z, fit), d = V(...to).sub(V(x, y + 70, z)).normalize(); cyl(58, 62, 12, mBlk, 0, 6, 0, true, g, 24); for (const s of [-1, 1]) box(5, 74, 18, mBlk, s * 44, 46, 0, true, g);
    const h = node(0, 72, 0, g); h.quaternion.setFromUnitVectors(V(0, 1, 0), d); g.rotation.y = 0; cyl(38, 34, 84, mBlk, 0, 0, 0, true, h, 24); const e = mesh(new THREE.CircleGeometry(31, 24), bulb, 0, 43, 0, h); e.rotation.x = -Math.PI / 2; e.receiveShadow = false; const q = glowAt(110, 0, 46, 0, h); q.rotation.x = -Math.PI / 2;
    const p = [x + d.x * 50, y + 72 + d.y * 50, z + d.z * 50]; sh.light(1, p, I, { d: d.toArray(), c0: .55, c1: .95 }); return p;
  }
  // a little table lamp with a cream shade: on an amp, on a shelf
  const cream = M(0xe9dcc0, { roughness: 1, side: THREE.DoubleSide, emissive: 0xffb866, emissiveIntensity: .62 });
  function table(parent, x, y, z, s = 1, I = .35) {
    const g = node(x, y, z, parent); lathe([[0, 0], [46, 0], [48, 8], [16, 16], [9, 60], [16, 92], [8, 118], [0, 118]].map(([a, b]) => [a * s, b * s]), mBrass, 0, 0, 0, g, 28); lathe([[62, 108], [88, 108], [58, 206], [56, 206], [86, 110]].map(([a, b]) => [Math.max(a, 56) * s, b * s]), cream, 0, 0, 0, g, 32);
    const e = mesh(new THREE.SphereGeometry(20 * s, 14, 10), bulb, 0, 146 * s, 0, g); e.receiveShadow = false; glowAt(210 * s, 0, 150 * s, 6, g);
    const p = inKit(g, [0, 150 * s, 0]); sh.light(1, p, I, { omni: true }); return p;
  }
  // a tripod lamp with a big cream shade, like the ones in recording rooms (ch 0: with the room lights, 1: always on)
  function tripodLamp(x, z, h = 1520, I = 1.1, ch = 1, F = 330, turn = 0) { // (F: how far out the feet stand, turn: which way they point, left to chance otherwise)
    const by = rnd() * 2, g = node(x, FLOOR, z, fit, turn || by), mW = M(0xffffff, { map: sh.oakT, roughness: .5 }), top = h - 330;
    for (let i = 0; i < 3; i++) { const a = i * 2.094, l = cyl(13, 9, Math.hypot(top, F) + 20, mW, Math.cos(a) * (F / 2 + 7), top / 2, Math.sin(a) * (F / 2 + 7), true, g, 10); l.quaternion.setFromUnitVectors(V(0, 1, 0), V(-Math.cos(a) * F, top, -Math.sin(a) * F).normalize()); }
    cyl(40, 40, 46, mBrass, 0, top - 4, 0, true, g, 24); cyl(8, 8, 150, mBrass, 0, top + 90, 0, false, g, 10); const sm = ch ? cream : cream.clone(); lathe([[190, 0], [230, 0], [196, 300], [194, 300], [228, 2]], sm, 0, top + 40, 0, g, 40);
    const e = mesh(new THREE.SphereGeometry(42, 18, 12), ch ? bulb : bulb.clone(), 0, top + 170, 0, g); e.receiveShadow = false; const p = [x, FLOOR + top + 180, z]; sh.light(ch, p, I, { omni: true }); const hm = ch ? haze : haze.clone(), hz = mesh(new THREE.PlaneGeometry(900, 900), hm, 0, top + 190, 0, g); hz.receiveShadow = false; hz.rotation.y = -g.rotation.y + Math.atan2(-x, 1500 - z); if (!ch) sh.big.push({ shade: sm, bulb: e.material, halo: hm }); return { p, shade: sm, bulb: e.material };
  }

  /* ---------- carpets ---------- */
  function* carpets() {
    const pile = yield* canvasSteps(512, 512, function* (g, w, h) { g.fillStyle = '#5b5650'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) { if (y === 256) yield; for (let x = (y / 8 % 2) * 4; x < w; x += 8) { const l = rnd(); g.fillStyle = l < .5 ? `rgba(44,38,32,${.12 + rnd() * .22})` : `rgba(226,216,198,${.08 + rnd() * .2})`; g.beginPath(); g.ellipse(x + 4, y + 4, 3.6, 2.8, 0, 0, 7); g.fill(); } } }, [9, 6.5]);
    sh.wear(mesh(new THREE.BoxGeometry(3600, 10, 2600), M(0xffffff, { map: pile, roughness: 1 }), -200, FLOOR + 5, 1800), 'floor');
    yield; // the drummer's rug: a border inside a border, a medallion, small flowers
    const pattern = yield* canvasSteps(1024, 832, function* (g, w, h) {
      const red = '#6f1d1e', navy = '#1b2440', crm = '#d8c39a', gold = '#b8863a'; g.fillStyle = navy; g.fillRect(0, 0, w, h);
      const band = (o, t, c) => { g.fillStyle = c; g.fillRect(o, o, w - o * 2, h - o * 2); g.fillStyle = t; }; band(14, 0, crm); band(22, 0, red); band(92, 0, crm); band(98, 0, navy); band(120, 0, gold); band(124, 0, red);
      const flower = (x, y, r, a, b) => { for (let i = 0; i < 8; i++) { g.save(); g.translate(x, y); g.rotate(i * Math.PI / 4); g.fillStyle = i % 2 ? a : b; g.beginPath(); g.ellipse(0, -r * .62, r * .24, r * .42, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = gold; g.beginPath(); g.arc(x, y, r * .24, 0, 7); g.fill(); };
      const N = 16; for (let i = 0; i <= N; i++) { const x = 57 + (w - 114) * i / N; flower(x, 57, 23, crm, gold); flower(x, h - 57, 23, crm, gold); } for (let i = 1; i < 13; i++) { const y = 57 + (h - 114) * i / 13; flower(57, y, 23, crm, gold); flower(w - 57, y, 23, crm, gold); }
      yield; g.save(); g.translate(w / 2, h / 2); for (const [r, c] of [[1, navy], [.93, crm], [.9, red], [.72, gold], [.69, navy]]) { g.fillStyle = c; g.beginPath(); for (let i = 0; i <= 64; i++) { const a = i / 64 * 6.2832, k = r * (1 + .1 * Math.cos(a * 8)); g.lineTo(Math.cos(a) * 300 * k, Math.sin(a) * 220 * k); } g.fill(); } for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832; flower(Math.cos(a) * 236, Math.sin(a) * 172, 24, crm, '#8c2f2a'); } g.restore(); flower(w / 2, h / 2, 104, crm, gold); flower(w / 2, h / 2, 60, red, navy);
      for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const cx = w / 2 + x * (w / 2 - 124), cy = h / 2 + y * (h / 2 - 124); g.fillStyle = navy; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, 150, Math.atan2(-y, -x) - .7854, Math.atan2(-y, -x) + .7854); g.fill(); g.strokeStyle = crm; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, 146, Math.atan2(-y, -x) - .7854, Math.atan2(-y, -x) + .7854); g.stroke(); flower(cx - x * 74, cy - y * 74, 38, crm, gold); }
      yield; for (let i = 0; i < 120; i++) { const x = 140 + rnd() * (w - 280), y = 140 + rnd() * (h - 280); if (Math.hypot((x - w / 2) / 330, (y - h / 2) / 245) < 1 || Math.min(Math.abs(x - 124), Math.abs(x - w + 124)) < 150 && Math.min(Math.abs(y - 124), Math.abs(y - h + 124)) < 150) continue; flower(x, y, 9 + rnd() * 6, crm, navy); }
      for (let i = 0; i < 26000; i++) { if (i % 5000 === 0) yield; g.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,240,210'},${rnd() * .12})`; g.fillRect(rnd() * w, rnd() * h, 3, 1); } // the weave
    });
    const r = mesh(new THREE.BoxGeometry(2160, 6, 1760), M(0xffffff, { map: pattern, roughness: 1 }), 1950, FLOOR + 3, 830); r.rotation.y = -2.12; sh.wear(r, 'floor');
  }

  /* ---------- a cheese plant: long bending stalks, leaves with a midrib, cuts and a droop ---------- */
  function* plant(x, z, room) { // room: how far a leaf may reach [x0, x1, z0, z1]
    const g = node(x, FLOOR, z), leafT = canvasTex(512, 512, (c, w, h) => {
      // the outline: a heart with deep cuts between the veins (u along the leaf, v across it)
      const half = u => .47 * Math.pow(Math.sin(Math.PI * Math.min(1, .1 + u * .9)), .62) * (1 - .42 * u), N = 7, side = s => { const P = []; for (let i = 0; i <= 140; i++) { const u = i / 140, cut = Math.abs(((u * N + .35) % 1) - .5) * 2, k = u > .14 && u < .9 && cut > .86 ? .36 + .3 * (1 - u) : 1; P.push([w / 2 + s * half(u) * k * w, h * (.985 - u * .965) + (1 - k) * 16]); } return P; };
      const L = side(-1), R = side(1); c.beginPath(); c.moveTo(w / 2, h * .94); L.forEach(p => c.lineTo(...p)); c.lineTo(w / 2, h * .012); R.reverse().forEach(p => c.lineTo(...p)); c.closePath();
      const gr = c.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, '#1d4a28'); gr.addColorStop(.6, '#2c6a35'); gr.addColorStop(1, '#3f7f3c'); c.fillStyle = gr; c.fill(); c.save(); c.clip();
      for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(${rnd() < .5 ? '10,40,18' : '120,170,90'},${rnd() * .1})`; c.beginPath(); c.ellipse(rnd() * w, rnd() * h, 6 + rnd() * 34, 3 + rnd() * 9, rnd() * 3, 0, 7); c.fill(); }
      c.lineCap = 'round'; for (const s of [-1, 1]) for (let i = 0; i < N + 1; i++) { const u = (i + .22) / N * .92, y = h * (.97 - u * .95); c.strokeStyle = 'rgba(8,30,14,.45)'; c.lineWidth = 9; c.beginPath(); c.moveTo(w / 2, y + 3); c.quadraticCurveTo(w / 2 + s * w * .2, y - 26, w / 2 + s * w * .5, y - 92); c.stroke(); c.strokeStyle = 'rgba(176,206,132,.75)'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(w / 2, y); c.quadraticCurveTo(w / 2 + s * w * .2, y - 28, w / 2 + s * w * .5, y - 94); c.stroke(); }
      c.strokeStyle = 'rgba(192,216,146,.95)'; c.lineWidth = 7; c.beginPath(); c.moveTo(w / 2, h); c.lineTo(w / 2, h * .04); c.stroke(); c.restore();
      c.globalCompositeOperation = 'destination-out'; for (const s of [-1, 1]) for (let i = 1; i < 5; i++) { const u = .18 + i * .13; c.beginPath(); c.ellipse(w / 2 + s * w * (.085 + .01 * i), h * (.985 - u * .965) + 6, 15 - i * 1.6, 7, -s * .55, 0, 7); c.fill(); } c.globalCompositeOperation = 'source-over'; // the holes beside the midrib
    }); leafT.generateMipmaps = true;
    yield; // one leaf, 1 long and lying along +z from its stalk: folded a little along the middle, bending down towards the tip
    const nu = 14, nv = 8, P = [], T = [], I = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv * 2 - 1, bend = u * u * .95; P.push(v * .5, Math.abs(v) * .1 * (1 - u * .5) - .34 * bend + .06 * Math.sin(u * 3.1) + .012 * Math.sin(u * 19 + v * 5) * Math.abs(v), Math.sin(u * 1.35) / 1.35 * 1.12); T.push(j / nv, u); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); lg.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); lg.setIndex(I); lg.computeVertexNormals();
    const mLeaf = M(0xffffff, { map: leafT, alphaTest: .5, side: THREE.DoubleSide, roughness: .42 }), mStalk = M(0x4d7a3a, { roughness: .55 }), n = 19, leaves = new THREE.InstancedMesh(lg, mLeaf, n), o = new THREE.Object3D(), col = new THREE.Color();
    leaves.castShadow = SHADOW; leaves.receiveShadow = SHADOW; leaves.frustumCulled = false; g.add(leaves);
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1), a = i * 2.399 + .5, H = 1650 - k * 860 + rnd() * 90, size = 250 + 170 * Math.sin(Math.PI * Math.min(1, .28 + k * .8)) + rnd() * 40; let out = 150 + k * 300 + rnd() * 60, tip = out + size * .92;
      const c = Math.sin(a), s = Math.cos(a), lim = Math.min(c > 0 ? (room[1] - x) / c : (x - room[0]) / -c, s > 0 ? (room[3] - z) / s : (z - room[2]) / -s); if (tip > lim) { out *= Math.max(.12, (lim - size * .92) / out); tip = out + size * .92; } const up = tip > lim ? .9 : 0; // no room for it: it stands up instead
      const y = H + (up ? 120 : 0), foot = 26 + rnd() * 40; tube([[c * foot, 505, s * foot], [c * out * .3, 505 + (y - 505) * .5, s * out * .3], [c * out * .72, 505 + (y - 505) * .9, s * out * .72], [c * out, y, s * out]], 7 - k * 1.5, mStalk, g, 12, 6);
      o.position.set(c * out, y, s * out); o.rotation.set(0, 0, 0); o.rotation.order = 'YXZ'; o.rotation.y = a; o.rotation.x = .12 + k * .22 - up + (rnd() - .5) * .2; o.rotation.z = (rnd() - .5) * .5; o.scale.set(size * .98, size, size); o.updateMatrix(); leaves.setMatrixAt(i, o.matrix); leaves.setColorAt(i, col.setHSL(.29 + rnd() * .04, .1 + rnd() * .12, .78 + rnd() * .2));
    }
    yield; // a ribbed pot on a wooden stand, and what grows out of the earth in it
    const mPot = M(0xd9d1c2, { roughness: .7 }), rib = 44, pg = new THREE.CylinderGeometry(232, 196, 400, rib * 4, 6, true), pp = pg.attributes.position; for (let i = 0; i < pp.count; i++) { const a = Math.atan2(pp.getZ(i), pp.getX(i)), r = Math.hypot(pp.getX(i), pp.getZ(i)) + 4.5 * Math.cos(a * rib); pp.setX(i, Math.cos(a) * r); pp.setZ(i, Math.sin(a) * r); } pg.computeVertexNormals();
    mesh(pg, mPot, 0, 320, 0, g, true); lathe([[224, 0], [238, 0], [241, 14], [236, 26], [222, 26], [216, 6]], mPot, 0, 508, 0, g, 48); cyl(196, 196, 8, mPot, 0, 122, 0, false, g, 40); const earth = cyl(220, 220, 8, M(0x2a1d14, { roughness: 1 }), 0, 500, 0, false, g, 36); earth.castShadow = false;
    for (let i = 0; i < 22; i++) { const a = rnd() * 6.28, r = rnd() * 200, b = mesh(new THREE.SphereGeometry(9 + rnd() * 9, 8, 6), M(i % 3 ? 0x7b6a55 : 0xb9a98e, { roughness: 1 }), Math.cos(a) * r, 505, Math.sin(a) * r, g); b.scale.y = .6; }
    const mW = M(0xffffff, { map: sh.oakT, roughness: .5 }); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .785, l = cyl(15, 11, 380, mW, Math.cos(a) * 246, 190, Math.sin(a) * 246, true, g, 12); l.rotation.set(Math.sin(a) * .05, 0, -Math.cos(a) * .05); } for (const r of [0, Math.PI / 2]) box(490, 26, 30, mW, 0, 104, 0, true, g).rotation.y = r + .785;
    return { group: g, leaves, pot: [0, 320, 0] };
  }

  /* ---------- the chair: soft black leather pads on a bent aluminium frame ---------- */
  function chair(x, z, ry) {
    const c = node(x, FLOOR, z, group, ry), solid = [], mL = M(0x17171a, { roughness: .36, metalness: .05 }), mSeam = M(0x0a0a0b, { roughness: .8 });
    for (let i = 0; i < 5; i++) { const a = node(0, 0, 0, c, i * 1.2566); const l = mesh(new THREE.CylinderGeometry(13, 21, 300, 12), mAlu, 170, 88, 0, a, true); l.rotation.z = Math.PI / 2 + .1; for (const s of [-1, 1]) cyl(27, 27, 16, mBlk, 318, 28, s * 13, true, a, 18).rotation.x = Math.PI / 2; rbox(30, 26, 20, 5, mAlu, 316, 54, 0, true, a); }
    cyl(38, 44, 60, mAlu, 0, 104, 0, true, c, 24); cyl(24, 24, 250, mBlk, 0, 250, 0, true, c, 18); cyl(15, 15, 90, mChrome, 0, 400, 0, false, c, 14); rbox(210, 40, 230, 10, mAlu, 0, 440, 10, true, c);
    // the frame's side view: front edge, seat, the bend, up the back (y, z)
    const side = curve([[0, 486, -262], [0, 500, -210], [0, 486, -40], [0, 478, 130], [0, 520, 214], [0, 660, 250], [0, 900, 288], [0, 1130, 340], [0, 1172, 356]]);
    for (const s of [-1, 1]) { const f = mesh(new THREE.TubeGeometry(side, 60, 13, 10), mAlu, s * 262, 0, 0, c, true); f.scale.x = .62; f.position.x = s * 262; tube([[s * 270, 512, -120], [s * 302, 560, -128], [s * 306, 700, -100], [s * 306, 716, 20], [s * 304, 712, 150], [s * 276, 660, 246]], 11, mAlu, c, 34, 8); rbox(52, 26, 250, 11, mL, s * 306, 728, 10, true, c); }
    for (const y of [.3, .62, .98]) { const p = side.getPointAt(y); cyl(11, 11, 520, mAlu, 0, p.y - (y < .5 ? 12 : 0), p.z + (y < .5 ? 0 : 12), true, c, 10).rotation.z = Math.PI / 2; }
    const pads = [[.04, .2], [.2, .36], [.5, .645], [.645, .79], [.79, .935], [.935, 1]].map(([a, b], i) => { const p = side.getPointAt(a), q = side.getPointAt(b), d = q.clone().sub(p), L = d.length() + 22, m = p.clone().add(q).multiplyScalar(.5), n = V(0, d.z, -d.y).normalize(); if (n.y < 0 && i < 2) n.negate(); if (i > 1 && n.z > 0) n.negate(); m.addScaledVector(n, 26); const r = rbox(500, L, 62, 26, mL, 0, m.y, m.z, true, c); r.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(1, 0, 0), d.clone().normalize(), V(1, 0, 0).cross(d).normalize())); solid.push(r); return r; });
    pads.forEach((r, i) => { const s = box(470, 5, 66, mSeam, r.position.x, r.position.y, r.position.z, false, c); s.quaternion.copy(r.quaternion); s.scale.z = .985; if (i === 5) s.visible = false; });
    return { group: c, solid };
  }

  /* ---------- a real drum kit. The four that play the sequencer's voices wear their colours; the rest is walnut and bronze.
     Seen from the stool (looking along +z): hi-hat and snare on the left, two toms over the bass drum, ride and floor tom right. ---------- */
  function* drums(x, z, ry, kickHead) { // (each `yield` is a place to pause, see pulsyncGently in room-kit.js)
    const kit = node(x, FLOOR, z, group, ry), list = [], [cK, cS, cB, cH] = K.COLS;
    const wrap = c => { const col = new THREE.Color(c), hs = {}; col.getHSL(hs); return M(0xffffff, { map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = `hsl(${hs.h * 360},${hs.s * 88}%,${hs.l * 74}%)`; g.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { const l = rnd(); g.fillStyle = l < .5 ? `hsla(${hs.h * 360},90%,${10 + rnd() * 20}%,${.2 + rnd() * .4})` : l < .93 ? `hsla(${hs.h * 360 + (rnd() - .5) * 24},95%,${58 + rnd() * 26}%,${.2 + rnd() * .5})` : `rgba(255,250,240,${.4 + rnd() * .6})`; const s = .7 + rnd() * 1.7; g.fillRect(rnd() * w, rnd() * h, s, s); } }, [7, 2]), roughness: .2, metalness: .35, emissive: c, emissiveIntensity: 0 }); };
    const walnut = M(0x7a4a2c, { map: sh.oakT, roughness: .24, metalness: .05 }), inside = M(0x5b3d24, { roughness: .8, side: THREE.BackSide }), mHead = M(0xffffff, { map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#eceae3'; g.fillRect(0, 0, w, h); const r = g.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, 84); r.addColorStop(0, 'rgba(96,92,86,.42)'); r.addColorStop(.55, 'rgba(120,116,108,.16)'); r.addColorStop(1, 'rgba(120,116,108,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); for (let i = 0; i < 130; i++) { const a = rnd() * 6.28, d = rnd() * 74; g.strokeStyle = `rgba(70,66,60,${rnd() * .28})`; g.lineWidth = 1 + rnd() * 2.4; g.beginPath(); g.arc(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d, 3 + rnd() * 7, rnd() * 6, rnd() * 6 + 1.4); g.stroke(); } g.font = "700 15px 'Space Grotesk', sans-serif"; g.textAlign = 'center'; g.fillStyle = 'rgba(30,30,32,.7)'; g.fillText('PULSYNC', w / 2, h - 24); }), roughness: .6 });
    const felt = M(0x8f8b84, { roughness: 1 }), rub = M(0x0e0e10, { roughness: .9 });
    // bronze turned on a lathe and hammered: rings, and dents that catch the light
    const lathed = (rough) => canvasTex(1024, 256, (g, w, h) => {
      if (rough) { g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, w, h); }
      else { const im = g.createImageData(w, 1), fan = [[.04, .05, 1], [.17, .025, .5], [.29, .06, .75], [.4, .022, .45]]; for (let x = 0; x < w; x++) { const u = x / w * 2 % 1; let b = .16 + .05 * Math.sin(u * 44) * Math.sin(u * 17 + 1); for (const [c, s, k] of fan) { const d = Math.min(Math.abs(u - c * 2), Math.abs(u - c * 2 - 1), Math.abs(u - c * 2 + 1)); b += k * Math.exp(-((d / s / 1.6) ** 2)); } b = Math.min(1, b); im.data.set([112 + b * 143, 76 + b * 158, 26 + b * 150, 255], x * 4); } for (let y = 0; y < h; y++) g.putImageData(im, 0, y); }
      for (let y = 0; y < h; y++) { const l = rnd(); g.fillStyle = l < .5 ? `rgba(${rough ? '30,30,30' : '74,46,12'},${rnd() * .2})` : `rgba(${rough ? '230,230,230' : '255,232,170'},${rnd() * .2})`; g.fillRect(0, y, w, 1); }
      for (let i = 0; i < 620; i++) { const v = .2 + rnd() * .78, rx = 5.5 / v, x = rnd() * w, y = v * h; for (const o of [-w, 0, w]) { g.fillStyle = `rgba(${rough ? '40,40,40' : '84,52,14'},${.1 + rnd() * .16})`; g.beginPath(); g.ellipse(x + o, y, rx, 4, 0, 0, 7); g.fill(); g.fillStyle = `rgba(255,${rough ? 255 : 240},${rough ? 255 : 190},${.12 + rnd() * .2})`; g.beginPath(); g.ellipse(x + o + rx * .3, y + 1.4, rx * .6, 2, 0, 0, 7); g.fill(); } }
    });
    const bronze = M(0xffffff, { map: lathed(false), roughnessMap: numbers(lathed(true)), roughness: .6, metalness: .56, side: THREE.DoubleSide });
    yield; const plateG = r => { const P = [[4, r * .115], [r * .06, r * .11], [r * .12, r * .085], [r * .16, r * .055], [r * .2, r * .045]]; for (let i = 1; i <= 12; i++) { const k = .2 + .8 * i / 12; P.push([r * k, r * .045 * (1 - ((k - .2) / .8) ** 1.7) - r * .012 * k]); } return new THREE.LatheGeometry(P.map(([a, b]) => new THREE.Vector2(a, b)), 72); };
    const rodTo = (a, b, r, m, parent, cast = true) => { const d = b.clone().sub(a), o = cyl(r, r, d.length(), m, 0, 0, 0, cast, parent, 10); o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return o; };
    // a stand: a double-braced tripod, a tube that slides in a tube, wing nuts
    function stand(p, px, pz, h, R = 270, turn = 0) {
      for (let i = 0; i < 3; i++) { const a = turn + i * 2.094, c = Math.cos(a), s = Math.sin(a); for (const k of [-7, 7]) { rodTo(V(px + c * 14 - s * k, 270, pz + s * 14 + c * k), V(px + c * R - s * k, 16, pz + s * R + c * k), 4, mChrome, p); rodTo(V(px + c * 14 - s * k, 96, pz + s * 14 + c * k), V(px + c * R * .56 - s * k, 136, pz + s * R * .56 + c * k), 3.4, mChrome, p, false); } const f = cyl(12, 14, 26, rub, px + c * R, 13, pz + s * R, true, p, 12); f.rotation.set(s * .4, 0, -c * .4); }
      cyl(21, 21, 34, mChrome, px, 268, pz, true, p, 20); cyl(19, 19, 24, mChrome, px, 98, pz, false, p, 20); cyl(13, 13, h * .58 - 60, mChrome, px, 60 + (h * .58 - 60) / 2, pz, true, p, 18); cyl(8.5, 8.5, h * .44, mChrome, px, h - h * .22, pz, true, p, 14); cyl(20, 20, 40, mChrome, px, h * .58, pz, true, p, 20); rbox(8, 26, 40, 3, mChrome, px + 24, h * .58, pz, false, p); cyl(5, 5, 26, mChrome, px + 18, h * .58, pz, false, p, 8).rotation.z = Math.PI / 2;
    }
    const hoop = (r, y, m, parent, up) => { const o = mesh(new THREE.LatheGeometry([[r + 1, -7], [r + 9, -8], [r + 10, -2], [r + 6, 0], [r + 6, 9], [r + 9, 12], [r + 8, 14], [r + 3, 13], [r + 1, 0], [r + 1, -7]].map(([a, b]) => new THREE.Vector2(a, b * up)), 64), m, 0, y, 0, parent, true); o.castShadow = false; return o; };
    // one drum standing on its axis, batter head up
    function drum(parent, r, d, mat, n) {
      const g = node(0, 0, 0, parent), hd = mesh(new THREE.CylinderGeometry(r - 1, r - 1, 2.5, 48), mHead, 0, d / 2 + 5, 0, g); mesh(new THREE.CylinderGeometry(r, r, d, 56, 1, true), mat, 0, 0, 0, g, true); const ins = mesh(new THREE.CylinderGeometry(r - 4, r - 4, d - 4, 40, 1, true), inside, 0, 0, 0, g); ins.receiveShadow = false; mesh(new THREE.CircleGeometry(r - 1, 48).rotateX(Math.PI / 2), M(0xd9d8d2, { roughness: .4, transparent: true, opacity: .72 }), 0, -d / 2 - 4, 0, g);
      hoop(r, d / 2 + 2, mChrome, g, 1); hoop(r, -d / 2 - 2, mChrome, g, -1); const lug = Math.min(d * .42, 74);
      for (let i = 0; i < n; i++) { const a = (i + .5) / n * 6.2832, c = Math.cos(a), s = Math.sin(a); cyl(6.5, 6.5, lug, mChrome, c * (r + 9), 0, s * (r + 9), false, g, 10); for (const k of [-1, 1]) { const q = mesh(new THREE.SphereGeometry(8, 10, 8), mChrome, c * (r + 7), k * lug * .42, s * (r + 7), g); q.castShadow = false; } cyl(2.7, 2.7, d + 22, mChrome, c * (r + 9), 0, s * (r + 9), false, g, 6); for (const k of [-1, 1]) cyl(5, 5, 9, mChrome, c * (r + 9), k * (d / 2 + 15), s * (r + 9), false, g, 6); }
      const v = cyl(7, 7, 6, mChrome, r + 2, d * .1, 0, false, g, 12); v.rotation.z = Math.PI / 2; const bd = box(1, 26, 38, mBrass, 0, d * .1, r + 1.2, false, g); bd.visible = d > 100; return { g, head: hd };
    }
    const lean = (g, yaw, a) => { g.rotation.order = 'YXZ'; g.rotation.y = yaw; g.rotation.x = a; }; // tips the top towards the way yaw points
    const SEAT = [-10, -690], yawTo = (px, pz) => Math.atan2(SEAT[0] - px, SEAT[1] - pz);

    yield; // bass drum: lies on its side, wooden hoops with a stripe of its colour, claws and rods, spurs, a hole in the front head
    const kick = node(0, 292, 40, kit), R = 279, D = 420, body = node(0, 0, 0, kick); body.rotation.x = Math.PI / 2; const red = wrap(cK);
    mesh(new THREE.CylinderGeometry(R, R, D, 64, 1, true), red, 0, 0, 0, body, true); mesh(new THREE.CylinderGeometry(R - 5, R - 5, D, 48, 1, true), inside, 0, 0, 0, body);
    for (const k of [-1, 1]) { const y = k * (D / 2 + 14); mesh(new THREE.LatheGeometry([[R - 2, -20], [R + 15, -20], [R + 16, 0], [R + 15, 20], [R - 2, 20], [R - 2, -20]].map(([a, b]) => new THREE.Vector2(a, b)), 72), walnut, 0, y, 0, body, true); mesh(new THREE.CylinderGeometry(R + 16.6, R + 16.6, 9, 72, 1, true), red, 0, y, 0, body);
      for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * 6.2832, c = Math.cos(a), s = Math.sin(a), q = node(c * (R + 14), y, s * (R + 14), body, -a); rbox(26, 40, 22, 4, mChrome, 6, 0, 0, false, q); box(30, 6, 18, mChrome, -8, k * 21, 0, false, q); cyl(3.2, 3.2, 118, mChrome, 10, -k * 70, 0, false, q, 8); cyl(8, 8, 58, mChrome, 4, -k * 142, 0, false, q, 12); const t = box(5, 20, 34, mChrome, 10, k * 30, 0, false, q); t.rotation.y = i; } }
    mesh(new THREE.CircleGeometry(R - 1, 64), M(0xffffff, { map: kickHead, roughness: .42 }), 0, 0, D / 2 + 10, kick); const hole = mesh(new THREE.CircleGeometry(58, 40), M(0x050506, { roughness: 1 }), 118, -112, D / 2 + 10.8, kick); hole.receiveShadow = false; mesh(new THREE.TorusGeometry(60, 4.5, 10, 44), mChrome, 118, -112, D / 2 + 11, kick); mesh(new THREE.CircleGeometry(R - 1, 56), mHead, 0, 0, -D / 2 - 10, kick).rotation.y = Math.PI; mesh(new THREE.CircleGeometry(30, 24), M(0x1a1a1c, { roughness: .8 }), 0, 6, -D / 2 - 10.6, kick).rotation.y = Math.PI;
    for (const k of [-1, 1]) { rbox(34, 70, 40, 6, mChrome, k * (R + 8), -60, 90, true, kick).rotation.z = -k * .22; rodTo(V(k * (R + 16), -40, 100), V(k * (R + 104), -286, 196), 7.5, mChrome, kick); mesh(new THREE.SphereGeometry(13, 12, 8), rub, k * (R + 104), -282, 196, kick, true); }
    // its pedal: footboard, two posts, a chain, and the beater that swings at the head
    const ped = node(0, 0, -D / 2 - 40 + 40, kit); box(86, 6, 250, mBlk, 0, 4, -132, true, ped); const fb = rbox(78, 9, 236, 4, mAlu, 0, 44, -142, true, ped); fb.rotation.x = -.26; for (let i = 0; i < 6; i++) box(54, 3, 7, rub, 0, 28 + i * 9, -204 + i * 32, false, ped).rotation.x = -.26; for (const k of [-1, 1]) cyl(7, 8, 196, mChrome, k * 46, 100, -10, true, ped, 14); const ax = cyl(6, 6, 104, mChrome, 0, 196, -10, false, ped, 14); ax.rotation.z = Math.PI / 2; box(12, 118, 5, mBlk, 0, 134, -26, false, ped); box(52, 34, 64, mBlk, 0, 12, 4, true, ped);
    const beater = node(0, 196, -10, ped); cyl(3.6, 3.6, 214, mChrome, 0, 96, 0, true, beater, 10); const bh = cyl(25, 25, 44, felt, 0, 204, 6, true, beater, 24); bh.rotation.x = Math.PI / 2; mesh(new THREE.TorusGeometry(24, 8, 10, 24, Math.PI), mBlk, 0, 0, 0, beater).rotation.y = Math.PI / 2; beater.rotation.x = -.5;
    const at = (px, py, pz, geo, yaw = 0, a = 0) => { const n = node(px, py, pz, kit); lean(n, yaw, a); feel(n, geo); return n; }, disc = (r, h) => new THREE.CylinderGeometry(r, r, h, 28), four = [];
    list.push({ obj: at(0, 292, 40, disc(R + 18, D + 60).rotateX(Math.PI / 2)), name: 'Bass drum', voice: 0, kind: 'drum', parts: [beater], move: f => { beater.rotation.x = -.5 + .47 * Math.min(1, f * 1.3); four[0].emissiveIntensity = .55 * f; } });

    yield; // snare on its basket: metal hoops, the wires under it, a lever to throw them off
    const snare = node(196, 0, -372, kit), S0 = node(0, 612, 0, snare); lean(S0, yawTo(196, -372), .1); stand(snare, 0, 0, 500, 215, .5); for (let i = 0; i < 3; i++) { const a = i * 2.094 + .3, c = Math.cos(a), s = Math.sin(a); rodTo(V(c * 12, 492, s * 12), V(c * 176, 522, s * 176), 5.5, mChrome, snare); rodTo(V(c * 176, 522, s * 176), V(c * 190, 566, s * 190), 5.5, mChrome, snare); cyl(9, 9, 20, rub, c * 189, 560, s * 189, false, snare, 10); }
    const amber = wrap(cS); drum(S0, 178, 142, amber, 8); for (let i = 0; i < 12; i++) box(300, 1.6, 1.6, mChrome, 0, -77, -14 + i * 2.6, false, S0); rbox(30, 70, 16, 4, mChrome, 0, -10, -188, false, S0); box(8, 48, 8, mChrome, 0, 16, -200, false, S0).rotation.x = -.3;
    list.push({ obj: at(196, 612, -372, disc(192, 176), yawTo(196, -372), .1), name: 'Snare', voice: 1, kind: 'drum', move: f => { four[1].emissiveIntensity = .7 * f; } });

    yield; // two rack toms on arms from the bass drum
    const toms = [[148, 805, 118, 127, 186, 'High tom', 'tomhi'], [-168, 798, 118, 152, 206, 'Middle tom', 'tommid']].map(([tx, ty, tz, r, d, name, sound]) => { const g = node(tx, ty, tz, kit); lean(g, yawTo(tx, tz) * .55, .36); drum(g, r, d, walnut, 6); feel(g, disc(r + 14, d + 26)); return { obj: g, name, kind: 'drum', sound }; });
    { const p = node(0, 0, 0, kit); rbox(70, 26, 70, 8, mChrome, -8, 574, 60, true, p); cyl(17, 17, 150, mChrome, -8, 650, 60, true, p, 18); cyl(24, 24, 34, mChrome, -8, 712, 60, true, p, 20); for (const [k, tx] of [[1, 34], [-1, -46]]) { rodTo(V(-8, 712, 60), V(tx, 764, 74), 7, mChrome, p); mesh(new THREE.SphereGeometry(15, 14, 10), mChrome, tx, 764, 74, p, true); } }
    list.push(...toms);

    yield; // floor tom on three legs: the bass voice
    const ft = node(-486, 0, -330, kit), fd = node(0, 452, 0, ft); lean(fd, yawTo(-486, -330), .05); const violet = wrap(cB); drum(fd, 203, 372, violet, 8); for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5, c = Math.cos(a) * 228, s = Math.sin(a) * 228; cyl(6.5, 6.5, 560, mChrome, c, 296, s, true, ft, 12); cyl(15, 17, 30, rub, c, 15, s, true, ft, 14); rbox(30, 54, 40, 6, mChrome, c * .94, 450, s * .94, false, ft).rotation.y = -a; }
    list.push({ obj: at(-486, 452, -330, disc(222, 410), yawTo(-486, -330), .05), name: 'Floor tom', voice: 2, kind: 'drum', move: f => { four[2].emissiveIntensity = .9 * f; } });

    yield; // hi-hat: two cymbals on a rod, a pedal, the clutch and felts in its colour
    const hat = node(560, 0, -318, kit), teal = M(cH, { roughness: .5, emissive: cH, emissiveIntensity: 0 }); stand(hat, 0, 0, 800, 235, 1.2); cyl(3.2, 3.2, 330, mChrome, 0, 900, 0, false, hat, 8); const hg = plateG(178), h0 = mesh(hg, bronze, 0, 872, 0, hat, true); h0.rotation.x = Math.PI; const top = node(0, 0, 0, hat); mesh(hg, bronze, 0, 893, 0, top, true); cyl(20, 20, 11, teal, 0, 920, 0, false, top, 24); cyl(15, 15, 11, mChrome, 0, 931, 0, false, top, 20); cyl(20, 20, 9, teal, 0, 941, 0, false, top, 24); cyl(9, 9, 34, mChrome, 0, 962, 0, false, top, 14); rbox(6, 14, 34, 2, mChrome, 13, 962, 0, false, top); mesh(new THREE.TorusGeometry(178, 1.7, 8, 72), teal, 0, 891.4, 0, top).rotation.x = Math.PI / 2;
    { const p = node(0, 0, 0, hat, yawTo(560, -318)); box(80, 6, 230, mBlk, 0, 4, 140, true, p); const b = rbox(74, 9, 216, 4, mAlu, 0, 40, 146, true, p); b.rotation.x = .24; box(10, 90, 4, mBlk, 0, 100, 34, false, p); cyl(16, 16, 60, teal, 0, 560, 0, false, p, 20); }
    list.push({ obj: at(560, 893, -318, disc(182, 96)), name: 'Hi-hat', voice: 3, kind: 'drum', parts: [top], move: f => { top.position.y = 7 * Math.min(1, f * 1.4); four[3].emissiveIntensity = 1.1 * f; } });

    yield; // cymbals that only sound like themselves: two crashes and a ride. They swing when they are hit
    for (const [px, pz, h, r, a, name, sound, b] of [[520, 178, 1240, 203, .3, 'Crash', 'crash', 0], [-560, 96, 1010, 266, .2, 'Ride', 'ride', 0], [-800, -190, 1270, 229, .3, 'Second crash', 'crash2', 0]]) {
      const g = node(px, 0, pz, kit); stand(g, 0, 0, h - 18, 285, px * .01); const t = node(0, h, 0, g); lean(t, yawTo(px, pz), a); mesh(new THREE.SphereGeometry(15, 14, 10), mChrome, 0, -20, 0, t); const sw = node(0, 0, 0, t); mesh(plateG(r), bronze, 0, 0, 0, sw, true); cyl(18, 18, 12, felt, 0, r * .115 + 6, 0, false, t, 20); cyl(17, 17, 10, felt, 0, -4, 0, false, t, 20); cyl(4, 4, 60, mChrome, 0, r * .115 + 10, 0, false, t, 8); rbox(44, 13, 6, 3, mChrome, 0, r * .115 + 24, 0, false, t);
      feel(t, disc(r + 4, 64), 0, r * .05, 0); list.push({ obj: t, name, kind: 'drum', sound, parts: [sw], move: (f, now) => { sw.rotation.x = .13 * f * Math.sin(now * 17); sw.rotation.z = .06 * f * Math.sin(now * 14.3 + 1); } });
    }
    // the stool, and two sticks left on the snare
    const seat = node(SEAT[0], 0, SEAT[1], kit); stand(seat, 0, 0, 440, 235, .9); mesh(new THREE.LatheGeometry([[0, 0], [150, 0], [178, 14], [182, 48], [172, 74], [140, 88], [0, 92]].map(([a, b]) => new THREE.Vector2(a, b)), 48), M(0x151517, { roughness: .62 }), 0, 436, 0, seat, true); mesh(new THREE.TorusGeometry(181, 3, 8, 56), mChrome, 0, 470, 0, seat).rotation.x = Math.PI / 2; const vel = mesh(new THREE.CylinderGeometry(138, 138, 3, 40), M(0x26262a, { roughness: 1 }), 0, 527, 0, seat);
    const hick = M(0xdcc190, { roughness: .5 }), stk = new THREE.LatheGeometry([[0, -200], [7.2, -199], [7.4, 90], [5, 166], [3.4, 184], [5.4, 193], [4.6, 203], [0, 206]].map(([a, b]) => new THREE.Vector2(a, b)), 14); const sticks = [0, 1].map(i => { const s = mesh(stk, hick, 196 - 30 + i * 46, 700, -372 + 20 - i * 16, kit, true); s.rotation.set(Math.PI / 2 - .1, 0, 0); s.rotation.order = 'YXZ'; s.rotation.y = .5 + i * .34; return s; });
    // its lamp: a small can on the floor in front that shines up over the shells
    kit.updateWorldMatrix(true, false); const from = inKit(kit, [330, 0, 560]), to = inKit(kit, [20, 420, 60]); const lampP = floorSpot(from[0], from[2], to, .8), own = sh.own(kit, { p: lampP, I: .62 }); four.push(...[red, amber, violet, teal].map(m => own.of(m) || m)); list.forEach((l, i) => { if (l.voice != null) l.skin = four[l.voice]; }); mute(kit);
    const w = p => V(...p).applyMatrix4(kit.matrixWorld);
    return { group: kit, list, sticks, throne: seat, thronePad: vel, seat: w([0, 1430, -1300]), look: w([-120, 1150, 0]), };
  }

  /* ---------- a tube whose bore changes along a bent line ---------- */
  function horn(pts, rad, m, parent, seg = 120, rs = 24) { // rad(t 0..1)
    const c = curve(pts), fr = c.computeFrenetFrames(seg, false), P = [], N = [], T = [], I = [], q = V(0, 0, 0), d = V(0, 0, 0);
    for (let i = 0; i <= seg; i++) { const t = i / seg, r = rad(t), dr = (rad(Math.min(1, t + .004)) - rad(Math.max(0, t - .004))) / (.008 * c.getLength()); c.getPointAt(t, q); for (let j = 0; j <= rs; j++) { const a = j / rs * 6.2832; d.copy(fr.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a)); P.push(q.x + d.x * r, q.y + d.y * r, q.z + d.z * r); d.addScaledVector(fr.tangents[i], -dr).normalize(); N.push(d.x, d.y, d.z); T.push(j / rs, t * 6); } }
    for (let i = 0; i < seg; i++) for (let j = 0; j < rs; j++) { const a = i * (rs + 1) + j, b = a + rs + 1; I.push(a, a + 1, b, b, a + 1, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); return { mesh: mesh(g, m, 0, 0, 0, parent, true), at: t => c.getPointAt(t), dir: t => c.getTangentAt(t) };
  }

  /* ---------- a curved soprano saxophone in old copper. Every key works: press one and its cup, and those above it, close. ---------- */
  function* sax(x, z, ry) {
    const root = node(x, FLOOR, z, group, ry), S = 1.62, s = node(0, 640, 0, root); s.scale.setScalar(S);
    const old = yield* canvasSteps(512, 512, function* (g, w, h) { g.fillStyle = '#a5623a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { if (i % 140 === 139) yield; const x = rnd() * w, y = rnd() * h, r = 8 + rnd() * 60, l = rnd(), c = l < .4 ? '70,32,18' : l < .75 ? '206,134,84' : '122,84,58'; for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); q.addColorStop(0, `rgba(${c},${.05 + rnd() * .16})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } } for (let i = 0; i < 900; i++) { g.strokeStyle = `rgba(${rnd() < .5 ? '255,214,170' : '50,22,12'},${rnd() * .2})`; g.lineWidth = .7; const x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 26, y + (rnd() - .5) * 26); g.stroke(); } }); old.wrapS = old.wrapT = THREE.RepeatWrapping; yield;
    const cop = M(0xffffff, { map: old, metalness: .86, roughness: .34, side: THREE.DoubleSide }), brs = M(0xb8843c, { metalness: .9, roughness: .28 }), pearl = M(0xf4efe6, { roughness: .16, metalness: .1 }), ebon = M(0x101012, { roughness: .28 }), pad = M(0x2b1a12, { roughness: .9 }), cork = M(0xb58a58, { roughness: 1 });
    // mouthpiece, crook, body, bow and bell are one line; the bore opens all the way
    const L = [[-124, 402, 0], [-96, 412, 0], [-58, 419, 0], [-22, 412, 0], [-3, 386, 0], [0, 340, 0], [0, 250, 0], [0, 150, 0], [0, 62, 0], [6, 16, 0], [38, -18, 0], [78, -14, 0], [98, 24, 0], [104, 84, 0], [112, 150, 0], [128, 214, 0]];
    const bore = t => { const b = 6.2 + 20 * Math.min(1, t / .78) + (t > .78 ? (t - .78) * 34 : 0); return t > .9 ? b + 30 * ((t - .9) / .1) ** 2.4 : b; }, tube0 = horn(L, bore, cop, s, 150, 28), end = tube0.at(1), ed = tube0.dir(1);
    const rim = mesh(new THREE.TorusGeometry(bore(1), 2.3, 8, 48), brs, end.x, end.y, end.z, s, true); rim.quaternion.setFromUnitVectors(V(0, 0, 1), ed); const dark = mesh(new THREE.CircleGeometry(bore(.93), 28), M(0x1a0d08, { roughness: 1 }), 0, 0, 0, s); dark.position.copy(tube0.at(.945)); dark.quaternion.setFromUnitVectors(V(0, 0, 1), ed);
    const mp = tube0.at(0), md = tube0.dir(0).negate(), mg = node(mp.x, mp.y, mp.z, s); mg.quaternion.setFromUnitVectors(V(0, 1, 0), md); cyl(6.6, 7.4, 20, cork, 0, -4, 0, false, mg, 20); lathe([[9, -6], [12.5, -5], [12.8, 26], [11.4, 48], [0, 50]], ebon, 0, 0, 0, mg, 28); const bk = mesh(new THREE.CylinderGeometry(3.4, 11.4, 34, 24), ebon, 0, 64, 0, mg, true); bk.scale.z = .62; for (const y of [10, 22]) mesh(new THREE.TorusGeometry(13, 1.7, 8, 28), brs, 0, y, 0, mg).rotation.x = Math.PI / 2; box(11, 44, 1.4, M(0xd9b77a, { roughness: .8 }), 0, 56, 10.4, false, mg).rotation.x = -.12;
    for (const [t, r] of [[.2, 3.4], [.275, 2.4], [.6, 2.6], [.755, 3]]) { const p = tube0.at(t), o = mesh(new THREE.TorusGeometry(bore(t) + .6, r, 10, 36), brs, p.x, p.y, p.z, s, true); o.quaternion.setFromUnitVectors(V(0, 0, 1), tube0.dir(t)); } // rings where the parts join
    // key: a chimney on the tube, a cup over it on an arm, and the long axle that the arm turns on
    const keys = {}, R = y => 11 + (372 - y) * .0405;
    function cup(id, px, y, r, o = {}) {
      const br = o.r ?? R(y), z0 = br - 1.5, ch = cyl(r + .8, r + 1.4, 7, cop, px, y, z0 + 2.4, false, s, 26); ch.rotation.x = Math.PI / 2; mesh(new THREE.CircleGeometry(r - .6, 24), M(0x120806, { roughness: 1 }), px, y, z0 + 6.1, s);
      const side = o.side || 1, ax = px + side * (o.arm || 21), k = node(ax, y, z0 + 5.4, s), lx = px - ax; // it hinges beside the hole
      const c = mesh(new THREE.LatheGeometry([[0, 3.6], [r * .45, 3.5], [r * .8, 2.8], [r + 1.5, 1.8], [r + 2.2, .4], [r + 1.6, -.4]].map(([a, b]) => new THREE.Vector2(a, b)), 30).rotateX(Math.PI / 2), brs, lx, 0, 2.6, k, true); const pd = mesh(new THREE.CircleGeometry(r + 1.2, 26), pad, lx, 0, 2, k); pd.rotation.y = Math.PI; mesh(new THREE.TorusGeometry(r * .62, .7, 6, 26), brs, lx, 0, 6.1, k); const ar = rbox(Math.abs(lx), 3.4, 3.2, 1.2, brs, lx / 2, 0, 5.4, false, k); ar.castShadow = false; cyl(2.9, 2.9, o.len || 16, brs, 0, 0, 0, false, k, 12);
      let pt = null; if (o.pearl) { const [tx, ty] = o.pearl === true ? [lx, 0] : o.pearl; pt = lathe([[0, 2.6], [4.6, 2.2], [6.4, .8], [6.6, 0]], pearl, tx, ty, 9.8, k, 22, false); pt.rotation.x = Math.PI / 2; const bz = mesh(new THREE.TorusGeometry(6.9, 1.2, 8, 26), brs, tx, ty, 9.4, k); bz.castShadow = false; cyl(4, 4, 4, brs, tx, ty, 7.6, false, k, 12).rotation.x = Math.PI / 2; }
      keys[id] = { node: k, k: o.shut ? 1 : 0, to: o.shut ? 1 : 0, side, shut: !!o.shut, open: o.open || .19, id, x: px, y, z: z0 + 8, r }; k.rotation.y = 0; return keys[id];
    }
    for (const [id, y, r, pl] of [['B', 338, 7.6, true], ['A', 311, 8.4, true], ['G', 283, 9.2, true], ['F', 236, 10.4, true], ['E', 207, 11.2, true], ['D', 176, 12, true]]) cup(id, 0, y, r, { pearl: pl });
    cup('C2', 0, 360, 6.2, {}); cup('Gs', -17, 259, 7, { side: -1, arm: 15, r: 11, shut: 1 }); cup('Bb', 17, 324, 5.4, { side: 1, arm: 13, r: 7.5, shut: 1 }); cup('Eb', 18, 146, 8.6, { side: 1, arm: 16, r: 14, shut: 1 }); cup('C', 0, 112, 13.6, { arm: 25 }); cup('Cs', 0, 76, 13.8, { arm: 25, shut: 1 });
    { const bell = (id, t, r) => { const p = tube0.at(t); return cup(id, p.x, p.y, r, { r: bore(t), arm: 34, side: 1 }); }; bell('Bn', .87, 15); bell('Bf', .925, 16.4); }
    // two axles with their posts, on the right of the body, and the touches for the little fingers and the palm
    for (const [ax, y0, y1, z] of [[21, 166, 372, 15], [25.5, 60, 132, 22]]) { cyl(1.7, 1.7, y1 - y0, brs, ax, (y0 + y1) / 2, z + 3.6, true, s, 10); for (let i = 0; i <= 4; i++) { const y = y0 + (y1 - y0) * i / 4, p = mesh(new THREE.SphereGeometry(3.5, 12, 8), brs, ax, y, z + 3.6, s); p.castShadow = false; const w = cyl(1.8, 3, 16, brs, ax * .74, y, z - 3, false, s, 8); w.rotation.set(0, 0, 0); w.quaternion.setFromUnitVectors(V(0, 1, 0), V(ax * .5, 0, z * .7).normalize()); } }
    const touch = (id, x, y, z, w, h, rz, m = brs) => { const t = node(x, y, z, s); rbox(w, h, 3, 1.3, m, 0, 0, 0, false, t).castShadow = false; t.rotation.z = rz; rodOf(V(x, y, z), V(x > 0 ? 21 : -13, y + (x > 0 ? 6 : -4), 15)); return keys[id] ? (keys[id].touch = t) : t; };
    const rodOf = (a, b) => { const d = b.clone().sub(a), o = cyl(1.5, 1.5, d.length(), brs, 0, 0, 0, false, s, 8); o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return o; };
    touch('Gs', -24, 246, 15, 16, 8, .3); touch('Cs', -26, 235, 13, 13, 7, .3); touch('Bn', -26, 226, 11, 13, 7, .3); touch('Bf', -23, 216, 10, 16, 7, .3); touch('Eb', 24, 160, 22, 15, 7, -.3); touch('C', 25, 151, 21, 15, 7, -.3); touch('Bb', 23, 262, 12, 6, 24, 0); touch('C2', 24, 288, 12, 6, 20, 0); for (const [y, r] of [[366, .5], [352, .3], [330, .2]]) { const p = node(-17, y, 9, s); rbox(13, 6, 3, 1.3, brs, 0, 0, 0, false, p); p.rotation.z = r; } // the palm keys
    { const p = tube0.at(.13), o = node(p.x, p.y + bore(.13), 0, s); cyl(3, 3.4, 4, cop, 0, 0, 0, false, o, 14); rbox(30, 2.4, 6, 1, brs, 12, 4.6, 0, false, o).rotation.z = -.16; mesh(new THREE.TorusGeometry(bore(.17) + 3, 1.5, 8, 24, Math.PI), brs, tube0.at(.17).x, tube0.at(.17).y, 0, s).rotation.set(0, Math.PI / 2, 0); keys.oct = { node: o, k: 0, to: 0, side: 1, open: .16, id: 'oct', up: true }; }
    { const g = mesh(new THREE.TorusGeometry(20, 1.4, 8, 28, Math.PI), brs, 0, 0, 0, s); const p = tube0.at(.885); g.position.set(p.x + 4, p.y + 8, bore(.885) + 10); g.rotation.z = .3; } // the guard over the low keys
    // its stand: a yoke that holds the bell, on three legs
    const bl = M(0x141416, { roughness: .5, metalness: .4 }); for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5, c = Math.cos(a), t = Math.sin(a), l = cyl(7, 7, 330, bl, c * 118, 66, t * 118, true, root, 10); l.quaternion.setFromUnitVectors(V(0, 1, 0), V(-c * 236, 118, -t * 236).normalize()); cyl(10, 11, 18, M(0x0e0e10, { roughness: .9 }), c * 236, 9, t * 236, false, root, 12); }
    cyl(11, 11, 480, bl, 0, 360, -52, true, root, 14); cyl(16, 16, 40, bl, 0, 126, -30, true, root, 16); rodOfIn(root, V(0, 120, 0), V(0, 160, -52), 11, bl); rodOfIn(root, V(0, 590, -52), V(16, 604, -8), 9, bl); { const y = mesh(new THREE.TorusGeometry(58, 7, 10, 32, Math.PI * 1.1), bl, 60, 640, 0, root, true); y.rotation.set(Math.PI / 2, 0, -.2); } rodOfIn(root, V(0, 590, -52), V(-2, 850, -34), 7, bl); { const h = mesh(new THREE.TorusGeometry(22, 5, 8, 20, Math.PI), bl, 0, 868, -18, root, true); h.rotation.set(Math.PI / 2, 0, 0); }
    root.updateWorldMatrix(true, true); const p = floorSpot(x + 260, z + 320, [x + 20, FLOOR + 900, z], .62); sh.own(root, { p, I: .85 }); const rest = s.clone(); root.add(rest); s.visible = false; feel(root, new THREE.BoxGeometry(560, 1360, 260), 30, 690, 0); mute(root);
    // which keys a note closes (all the ones above it, as on the real thing); 'open': keys that normally stay shut
    const main = ['B', 'A', 'G', 'F', 'E', 'D'], down = n => main.slice(0, n), FING = [down(6).concat('C'), down(6).concat('C', '+Cs'), down(6), down(6).concat('+Eb'), down(5), down(4), down(3).concat('E'), down(3), down(3).concat('+Gs'), down(2), down(2).concat('+Bb'), down(1), ['A', 'C2']];
    return { obj: root, node: s, rest, S, cups: keys, FING, name: 'Saxophone', kind: 'sax' };
  }
  function rodOfIn(parent, a, b, r, m) { const d = b.clone().sub(a), o = cyl(r, r, d.length(), m, 0, 0, 0, true, parent, 12); o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return o; }

  /* ---------- a cream recorder on two pegs. Its holes are where your fingers go. ---------- */
  function recorder(x, y, z) {
    const root = node(x, y, z), g = node(0, 0, 34, root), S = 1.25, crm = M(0xe9dcb6, { roughness: .3 }), dk = M(0x17120c, { roughness: 1 }); g.scale.setScalar(S); g.rotation.z = Math.PI / 2; // it lies along the wall, mouthpiece to the left
    lathe([[9, -166], [13.4, -165], [14.6, -158], [12.6, -148], [11.4, -120], [12.4, -108], [15.6, -104], [15.6, -92], [12.6, -88], [12.2, -40], [12.6, 30], [13.4, 52], [17, 58], [17, 74], [13.8, 80], [12.8, 104], [12.8, 122], [11.4, 136], [8, 144]], crm, 0, 0, 0, g, 40); const bk = mesh(new THREE.CylinderGeometry(7.4, 11.6, 30, 28), crm, 0, 154, 0, g, true); bk.scale.z = .62; box(9, .8, 3, dk, 0, 169, 0, false, g);
    box(12, 9, 1.6, dk, 0, 98, 12.6, false, g); const lab = box(12, 16, 1.4, crm, 0, 85, 12.4, false, g); lab.rotation.x = .3; for (const yy of [-98, 66]) for (const d of [-7, 7]) mesh(new THREE.TorusGeometry(yy > 0 ? 17 : 15.7, .7, 6, 40), M(0xcdbd90, { roughness: .4 }), 0, yy + d, 0, g).rotation.x = Math.PI / 2;
    const holes = [[34, 3.3], [16, 3.5], [-2, 3.5], [-28, 3.7], [-46, 3.6], [-66, 2.6], [-112, 2.4]].map(([yy, r]) => { const h = mesh(new THREE.CircleGeometry(r, 20), dk, 0, yy, 12.9, g); const f = mesh(new THREE.SphereGeometry(6.4, 18, 10), M(0xe7b28d, { roughness: .6 }), 0, yy, 13.4, g); f.scale.z = .42; f.visible = false; return { hole: h, tip: f, y: yy }; });
    for (const k of [-1, 1]) { cyl(5, 5, 40, mBrass, k * 104, -20, 16, false, root, 12).rotation.x = Math.PI / 2; mesh(new THREE.SphereGeometry(7.5, 12, 8), mBrass, k * 104, -20, 37, root); }
    const p = picture(x, y + 132, z - 2, 0, 190, .3, 112); sh.own(root, { p, I: .3 });
    return { obj: root, node: g, S, holes, name: 'Recorder', kind: 'recorder', len: 340 };
  }

  /* ---------- a steel triangle on a yellow loop, its beater beside it ---------- */
  function triangle(x, y, z) {
    const root = node(x, y, z), st = M(0xc4c8ce, { metalness: .95, roughness: .16 }), yel = M(0xf2b90f, { roughness: .45 }), sw = node(0, 96, 26, root), t = node(0, -96, 0, sw), a = 92, h = a * 1.732 / 2, r = 13, pts = [];
    // one bent rod: rounded corners, open at the bottom right
    const C = [[0, h * 1.05], [-a, -h * .72], [a, -h * .72]], cor = (p, q, s) => { const u = V(q[0] - p[0], q[1] - p[1], 0).normalize(), w = V(s[0] - p[0], s[1] - p[1], 0).normalize(); for (let i = 0; i <= 5; i++) { const k = i / 5, A = V(p[0], p[1], 0).addScaledVector(u, r * 1.7), B = V(p[0], p[1], 0).addScaledVector(w, r * 1.7), P = V(p[0], p[1], 0); pts.push(A.multiplyScalar((1 - k) ** 2).addScaledVector(P, 2 * k * (1 - k)).addScaledVector(B, k * k).toArray()); } };
    pts.push([a - 9, -h * .72 + 15, 0]); pts.push([a * .55, h * .1, 0]); cor(C[0], C[2], C[1]); pts.push([-a * .5, h * .16, 0]); cor(C[1], C[0], C[2]); pts.push([0, -h * .72, 0]); pts.push([a - 22, -h * .72, 0]); tube(pts, 5.4, st, t, 120, 12); for (const p of [pts[0], pts[pts.length - 1]]) mesh(new THREE.SphereGeometry(5.4, 12, 8), st, ...p, t);
    tube([[0, h * 1.05 - 6, 7], [5, h * 1.05 + 14, 6], [2, 95, 0], [-2, 95, 0], [-5, h * 1.05 + 14, -6], [0, h * 1.05 - 6, -7]], 2.2, yel, t, 40, 8); cyl(4.6, 4.6, 40, mBrass, 0, 96, 16, false, root, 12).rotation.x = Math.PI / 2; mesh(new THREE.SphereGeometry(8, 14, 10), mBrass, 0, 96, 38, root);
    const b = node(150, 10, 18, root); cyl(3.4, 3.4, 128, st, 0, -40, 0, true, b, 12); lathe([[0, 0], [7, 2], [8.6, 14], [8.6, 74], [6, 84], [0, 86]], yel, 0, 18, 0, b, 20); mesh(new THREE.TorusGeometry(6, 1.4, 8, 20), yel, 0, 110, 0, b); cyl(4, 4, 30, mBrass, 0, 112, -2, false, b, 10).rotation.x = Math.PI / 2;
    const p = picture(x + 40, y + 178, z - 2, 0, 190, .34, 120); sh.own(root, { p, I: .36 });
    return { obj: root, swing: sw, beater: b, name: 'Triangle', kind: 'triangle' };
  }

  /* ---------- a handpan resting in a ring of rope: a dome in the middle, eight notes round it, each with its dimple ---------- */
  function* handpan(x, z, ry, y = FLOOR + 10, lamp = [x - 420, z - 170]) {
    const root = node(x, y, z, group, ry), R = 268, H = 118, Y = 150, ring = 8, F = [{ x: 0, z: 0, a: 74, b: 74, n: 0 }]; for (let i = 0; i < ring; i++) { const k = i + 1, side = k % 2 ? -1 : 1, st = Math.floor((k - 1) / 2), a = side * (.42 + st * .78), s = 60 - k * 2.6; F.push({ x: Math.sin(a) * 178, z: Math.cos(a) * 178, a: s, b: s * .8, n: k, t: a }); }
    const local = (f, px, pz) => { const dx = px - f.x, dz = pz - f.z, c = Math.cos(f.t || 0), s = Math.sin(f.t || 0); return Math.hypot((dx * c - dz * s) / f.a, (dx * s + dz * c) / f.b); }, sm = (a, b, v) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
    const lens = r => H * Math.pow(Math.max(0, 1 - (r / R) ** 2.35), .92), topY = (px, pz) => { const r = Math.hypot(px, pz); let h = lens(r); for (const f of F) { const d = local(f, px, pz); if (d > 1.3) continue; if (f.n) { h -= 7 * (1 - sm(.7, 1.15, d)); h -= 7.5 * (1 - sm(0, .42, d)); } else { h -= 5 * (1 - sm(.86, 1.12, d)) * sm(.5, .86, d); h += 24 * (1 - sm(0, .62, d)); } } return h; };
    const shell = (up) => { const n = 96, m = 44, P = [], T = [], I = []; for (let i = 0; i <= m; i++) { const r = R * Math.sin(i / m * Math.PI / 2); for (let j = 0; j <= n; j++) { const a = j / n * 6.2832, px = Math.sin(a) * r, pz = Math.cos(a) * r; P.push(px, up ? topY(px, pz) : -lens(r) * .94, pz); T.push(.5 + px / R / 2, .5 - pz / R / 2); } } for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; up ? I.push(a, b, a + 1, a + 1, b, b + 1) : I.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals(); return g; };
    const steel = yield* canvasSteps(1024, 1024, function* (g, w) { const h = w; g.fillStyle = '#7b7568'; g.fillRect(0, 0, w, h); const cx = p => (.5 + p / R / 2) * w; for (let i = 0; i < 900; i++) { const a = rnd() * 6.28, r = rnd() * w * .5, q = 10 + rnd() * 46; g.fillStyle = `rgba(${['120,92,58', '70,78,92', '160,140,104', '52,48,46'][Math.floor(rnd() * 4)]},${rnd() * .09})`; g.beginPath(); g.ellipse(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, q, q * .6, a, 0, 7); g.fill(); }
      for (const f of F) { g.save(); g.translate(cx(f.x), cx(f.z)); g.rotate(-(f.t || 0)); const A = f.a / R / 2 * w, B = f.b / R / 2 * w, gr = g.createRadialGradient(0, 0, A * .1, 0, 0, A * 1.15); gr.addColorStop(0, 'rgba(206,186,140,.5)'); gr.addColorStop(.7, 'rgba(178,152,104,.38)'); gr.addColorStop(.92, 'rgba(58,66,84,.5)'); gr.addColorStop(1, 'rgba(58,66,84,0)'); g.scale(1, B / A); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, A * 1.15, 0, 7); g.fill(); g.restore(); }
      yield; for (let i = 0; i < 2600; i++) { const x = rnd() * w, y = rnd() * h; g.fillStyle = `rgba(${rnd() < .5 ? '30,28,26' : '226,214,190'},${rnd() * .12})`; g.beginPath(); g.arc(x, y, 1.2 + rnd() * 3, 0, 7); g.fill(); } });
    yield; const mS = M(0xffffff, { map: steel, metalness: .82, roughness: .36 }), tilt = node(0, Y - 40, 0, root), top = mesh(shell(true), mS, 0, 0, 0, tilt, true); mesh(shell(false), M(0x6d675c, { metalness: .8, roughness: .42 }), 0, -1, 0, tilt, true); mesh(new THREE.TorusGeometry(R + 1, 5.5, 10, 96), M(0xb9a77e, { metalness: .8, roughness: .3 }), 0, 0, 0, tilt, true).rotation.x = Math.PI / 2; tilt.rotation.x = .07;
    const rope = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#b59a6a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { g.strokeStyle = `rgba(${rnd() < .5 ? '84,64,34' : '232,212,164'},${rnd() * .35})`; g.beginPath(); const x = rnd() * w, y = rnd() * h; g.moveTo(x, y); g.lineTo(x + 26, y + 5); g.stroke(); } }, [22, 1]), mR = M(0xffffff, { map: rope, roughness: 1 });
    for (let k = 0; k < 3; k++) { const pts = []; for (let i = 0; i < 180; i++) { const a = i / 180 * 6.2832, tw = a * 22 + k * 2.0944, rr = 172 + Math.cos(tw) * 12; pts.push(V(Math.sin(a) * rr, 24 + Math.sin(tw) * 12, Math.cos(a) * rr)); } mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 260, 12.6, 7, true), mR, 0, 0, 0, root, true); }
    // two soft mallets beside it, and its lamp
    for (const k of [0, 1]) { const m = node(330 + k * 44, 12, 60 - k * 30, root, .3 + k * .22); cyl(5, 5, 250, M(0xd9b98a, { roughness: .6 }), 0, 0, 0, true, m, 10).rotation.x = Math.PI / 2; const b = mesh(new THREE.SphereGeometry(18, 18, 12), M(0x8a2f2c, { roughness: 1 }), 0, 6, 130, m, true); b.scale.z = .8; }
    const p = floorSpot(...lamp, [x, y + 190, z], .42); sh.own(root, { p, I: .4 });
    return { obj: root, top, fields: F.map(f => ({ n: f.n, x: f.x, z: f.z, near: (px, pz) => local(f, px, pz) })), R, name: 'Handpan', kind: 'handpan', tilt };
  }

  return { drums, sax, recorder, triangle, handpan, picture, goose, floorSpot, table, tripodLamp, carpets, plant, chair, tube, lathe, inKit, bulb, haze, cream, mBrass, mBlk, mChrome, mAlu, V };
};
