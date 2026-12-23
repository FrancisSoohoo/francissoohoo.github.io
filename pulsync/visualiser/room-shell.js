/* The studio's building: floor, walls, ceiling, the recording room behind the glass, and the light on all of it.
   Used by room-kit.js, so it runs in both pages that show the room (three r128 in the studio, r160 in the corridor).
   The light on the walls is worked out once, while the room is built: a small picture for each surface says how much of each
   group of lamps reaches each spot, and three colours that may change every frame are multiplied into it. So none of the forty
   lamps in here costs the graphics card anything. An instrument with a lamp of its own gets one real light, and only for itself. */
window.pulsyncShell = function* (THREE, K) { // (each `yield` is a place to pause, see pulsyncGently in room-kit.js)
  const { group, M, basic, canvasTex, canvasSteps, rnd, noise, FLOOR, CEIL, WX, WZ, FZ } = K, R160 = parseInt(THREE.REVISION) > 150;
  const BOOTH = { x0: WX + 40, x1: 6240, z0: WZ, z1: 2700, top: 2130 }, GLASS = { z0: -560, z1: 1400, y0: 110, y1: 1510 }, BDOOR = { z0: 1640, z1: 2520, top: FLOOR + 2120 };
  const WARM = [1, .74, .44];

  /* ---------- the picture of the light: one tile per surface ---------- */
  const TW = 96, TH = 64, COLS = 4, ROWS = 3, F = {};
  const face = (id, n, ax, a0, a1, bx, b0, b1, c) => { F[id] = { id, n, ax, a0, a1, bx, b0, b1, c, cx: 3 - ax - bx, i: Object.keys(F).length, room: /^b_/.test(id) ? 1 : 0 }; };
  face('floor', [0, 1, 0], 0, -WX, WX, 2, WZ, FZ, FLOOR); face('ceil', [0, -1, 0], 0, -WX, WX, 2, WZ, FZ, CEIL);
  face('back', [0, 0, 1], 0, -WX, WX, 1, FLOOR, CEIL, WZ); face('front', [0, 0, -1], 0, -WX, WX, 1, FLOOR, CEIL, FZ);
  face('left', [1, 0, 0], 2, WZ, FZ, 1, FLOOR, CEIL, -WX); face('right', [-1, 0, 0], 2, WZ, FZ, 1, FLOOR, CEIL, WX);
  { const { x0, x1, z0, z1, top } = BOOTH; face('b_floor', [0, 1, 0], 0, x0, x1, 2, z0, z1, FLOOR); face('b_ceil', [0, -1, 0], 0, x0, x1, 2, z0, z1, top); face('b_back', [0, 0, 1], 0, x0, x1, 1, FLOOR, top, z0); face('b_front', [0, 0, -1], 0, x0, x1, 1, FLOOR, top, z1); face('b_left', [1, 0, 0], 2, z0, z1, 1, FLOOR, top, x0); face('b_right', [-1, 0, 0], 2, z0, z1, 1, FLOOR, top, x1); }
  const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), sm = (a, b, x) => { const u = cl((x - a) / (b - a)); return u * u * (3 - 2 * u); };
  const spotOn = (f, p, out, k) => { const s = cl((p[f.ax] - f.a0) / (f.a1 - f.a0)), t = cl((p[f.bx] - f.b0) / (f.b1 - f.b0)); out[k] = (f.i % COLS + (.5 + s * (TW - 1)) / TW) / COLS; out[k + 1] = (Math.floor(f.i / COLS) + (.5 + t * (TH - 1)) / TH) / ROWS; };
  const lights = [], blocks = []; // blocks: what stands in the way of the light on the floor [x0, x1, y0, y1, z0, z1]
  const light = (ch, p, I, o = {}) => { lights.push({ ch, p, I, d: o.d || [0, -1, 0], c0: o.c0 ?? .6, c1: o.c1 ?? .95, omni: !!o.omni, room: p[0] > WX ? 1 : 0 }); };
  const data = new Uint8Array(TW * COLS * TH * ROWS * 4), tex = new THREE.DataTexture(data, TW * COLS, TH * ROWS, THREE.RGBAFormat); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  const hit = (p, q) => { for (const b of blocks) { let t0 = 0, t1 = 1; for (let i = 0; i < 3 && t0 < t1; i++) { const d = q[i] - p[i], lo = b[i * 2], hi = b[i * 2 + 1]; if (Math.abs(d) < 1e-6) { if (p[i] < lo || p[i] > hi) t0 = 2; continue; } let a = (lo - p[i]) / d, c = (hi - p[i]) / d; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); } if (t0 < t1 && t1 > .002) return true; } return false; };
  function* bake() { // face by face, with a pause after each
    const cove = CEIL - 330, W = TW * COLS, tile = new Float32Array(TW * TH * 3), p = [0, 0, 0];
    for (const f of Object.values(F)) {
      const L = lights.filter(l => l.room === f.room), flat = f.bx === 2, ground = f.id === 'floor' || f.id === 'b_floor'; tile.fill(0);
      for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) {
        p[f.ax] = f.a0 + (f.a1 - f.a0) * i / (TW - 1); p[f.bx] = f.b0 + (f.b1 - f.b0) * j / (TH - 1); p[f.cx] = f.c + f.n[f.cx] * 2; const k = (j * TW + i) * 3;
        for (const l of L) { const x = l.p[0] - p[0], y = l.p[1] - p[1], z = l.p[2] - p[2], dd = x * x + y * y + z * z, d = Math.sqrt(dd), nl = (x * f.n[0] + y * f.n[1] + z * f.n[2]) / d; if (nl <= 0) continue; let e = l.I * nl * 1e6 / (dd + 3e4); if (!l.omni) e *= sm(l.c0, l.c1, -(x * l.d[0] + y * l.d[1] + z * l.d[2]) / d); if (e < .003) continue; if (ground && hit(p, l.p)) e *= .1; tile[k + l.ch] += e; }
        const da = Math.min(p[f.ax] - f.a0, f.a1 - p[f.ax]), db = Math.min(p[f.bx] - f.b0, f.b1 - p[f.bx]), ao = (1 - .42 * Math.exp(-da / 240)) * (1 - .42 * Math.exp(-db / 240));
        tile[k] = (tile[k] + (f.room ? .13 : f.id === 'ceil' ? .06 : .055)) * ao; tile[k + 1] = (tile[k + 1] + .012) * ao; tile[k + 2] = f.room ? .03 : flat ? (ground ? .05 : .5 * Math.exp(-Math.min(da, db) / 620)) : .03 + 1.15 * Math.exp(-Math.abs(p[1] - cove) / 340) * (p[1] > cove ? 1 : .8);
      }
      const ox = f.i % COLS * TW, oy = Math.floor(f.i / COLS) * TH, at = (i, j, c) => tile[(cl(j, 0, TH - 1) * TW + cl(i, 0, TW - 1)) * 3 + c];
      for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) { const o = ((oy + j) * W + ox + i) * 4; for (let c = 0; c < 3; c++) { let v = at(i, j, c); if (ground && c < 2) v = (v * 4 + (at(i - 1, j, c) + at(i + 1, j, c) + at(i, j - 1, c) + at(i, j + 1, c)) * 2 + at(i - 1, j - 1, c) + at(i + 1, j - 1, c) + at(i - 1, j + 1, c) + at(i + 1, j + 1, c)) / 16; data[o + c] = 255 * Math.sqrt(Math.min(1, v / 2)); } data[o + 3] = 255; }
      yield;
    }
    tex.needsUpdate = true;
  }

  /* ---------- how a material reads it ---------- */
  const U = { tL: { value: tex }, uRoom: { value: new THREE.Color(0, 0, 0) }, uLamp: { value: new THREE.Color(0, 0, 0) }, uBeat: { value: new THREE.Color(0, 0, 0) }, uKit: { value: group.matrixWorld }, uMm: { value: .001 } };
  function onWall(s) {
    Object.assign(s.uniforms, { tL: U.tL, uRoom: U.uRoom, uLamp: U.uLamp, uBeat: U.uBeat });
    s.vertexShader = 'attribute vec3 uvL; varying vec3 vL;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvL = uvL;');
    s.fragmentShader = 'uniform sampler2D tL; uniform vec3 uRoom, uLamp, uBeat; varying vec3 vL;\n' + s.fragmentShader.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n{ vec3 l = texture2D(tL, vL.xy).rgb; l *= l * (2.0 * vL.z); irradiance += PI * (l.r * uRoom + l.g * uLamp + l.b * uBeat); }');
  }
  const wall = m => { m.onBeforeCompile = onWall; m.userData.wall = true; return m; };
  // a thing that hangs on a wall or lies on the floor is lit like the spot behind it
  function wear(mesh, id, k = 1) {
    mesh.updateWorldMatrix(true, false); const g = mesh.geometry, P = g.attributes.position, a = new Float32Array(P.count * 3), v = new THREE.Vector3(), f = F[id];
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(mesh.matrixWorld); spotOn(f, [v.x, v.y, v.z], a, i * 3); a[i * 3 + 2] = k; }
    g.setAttribute('uvL', new THREE.BufferAttribute(a, 3)); wall(mesh.material); return mesh;
  }
  // a lamp of its own: everything under this object gets one more light, which stands at p (in the room's mm)
  const OWN = R160 ? 'oi.color *= PI; RE_Direct(oi, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);' : 'RE_Direct(oi, geometry, material, reflectedLight);';
  function own(node, { p, I = .5, col = WARM }) {
    const uOwnP = { value: new THREE.Vector3(...p) }, uOwnC = { value: new THREE.Color(col[0] * I, col[1] * I, col[2] * I) }, full = uOwnC.value.clone(), made = new Map();
    node.traverse(o => {
      if (!o.isMesh || Array.isArray(o.material) || !o.material.isMeshStandardMaterial || o.material.userData.wall) return;
      let m = made.get(o.material); if (!m) {
        const u = o.material.userData; o.material.userData = {}; made.set(o.material, m = o.material.clone()); o.material.userData = u; m.userData = { ...u, own: 'L' + owned.length }; m.uOwn = [uOwnP, uOwnC];
        m.onBeforeCompile = function (s) {
          const [a, b] = this.uOwn; Object.assign(s.uniforms, { uOwnP: a, uOwnC: b, uKit: U.uKit, uMm: U.uMm });
          s.fragmentShader = 'uniform vec3 uOwnP, uOwnC; uniform mat4 uKit; uniform float uMm;\n' + s.fragmentShader.replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\n{ vec3 oL = (viewMatrix * uKit * vec4(uOwnP, 1.0)).xyz + vViewPosition; float od = length(oL) * uMm; IncidentLight oi; oi.direction = normalize(oL); oi.color = uOwnC / (od * od + 0.12); oi.visible = true; ' + OWN + ' }');
        }.bind(m); m.customProgramCacheKey = () => 'own';
      } o.material = m;
    });
    const L = { p, of: m => made.get(m), set(k) { uOwnC.value.copy(full).multiplyScalar(k); } }; owned.push(L); return L;
  }
  let ownK = 1; const owned = [], big = []; // big: standing lamps that go on with the room lights { shade, bulb }

  /* ---------- building in one go: boxes and sheets collected per material ---------- */
  function batch(mat, o = {}) {
    const P = [], N = [], T = [], L = [], I = []; const v = [0, 0, 0], l = [0, 0];
    const quad = (f, a, b, c, d, n, uv, k) => { const s = P.length / 3; [a, b, c, d].forEach((q, i) => { P.push(...q); N.push(...n); T.push(...uv[i]); spotOn(f, q, l, 0); L.push(l[0], l[1], k); }); I.push(s, s + 1, s + 2, s, s + 2, s + 3); };
    const B = {
      // grain: the axis the wood runs along; side: how light the edges are
      box(id, x0, x1, y0, y1, z0, z1, { grain = 1, u = 900, side = .55, open = 0 } = {}) {
        const f = F[id], lo = [x0, y0, z0], hi = [x1, y1, z1], off = rnd() * 7;
        for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
          const n = [0, 0, 0]; n[a] = s; if (f.n[a] === -s) continue; const b = (a + 1) % 3, c = (a + 2) % 3, q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([i, j]) => { const p = [0, 0, 0]; p[a] = s > 0 ? hi[a] : lo[a]; p[b] = i ? hi[b] : lo[b]; p[c] = j ? hi[c] : lo[c]; return p; }); if (s < 0) q.reverse();
          const g = grain === a ? b : grain, w = g === b ? c : b; quad(f, ...q, n, q.map(p => [p[g] / u + off, p[w] / u + off * .37]), f.n[a] === s ? 1 : side);
        } return B;
      },
      sheet(id, a0, a1, b0, b1, lift = 0, u = 900, k = 1) { const f = F[id], q = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]].map(([a, b]) => { const p = [0, 0, 0]; p[f.ax] = a; p[f.bx] = b; p[f.cx] = f.c + f.n[f.cx] * lift; return p; }); const e1 = q[1].map((x, i) => x - q[0][i]), e2 = q[2].map((x, i) => x - q[0][i]), cr = e1[1] * e2[2] - e1[2] * e2[1], cs = e1[2] * e2[0] - e1[0] * e2[2], ct = e1[0] * e2[1] - e1[1] * e2[0]; if (cr * f.n[0] + cs * f.n[1] + ct * f.n[2] < 0) q.reverse(); quad(f, ...q, f.n, q.map(p => [p[f.ax] / u, p[f.bx] / u]), k); return B; },
      done(cast = false) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('uvL', new THREE.Float32BufferAttribute(L, 3)); g.setIndex(I); const m = new THREE.Mesh(g, wall(mat)); m.castShadow = cast && K.SHADOW; m.receiveShadow = K.SHADOW && !o.noShadow; m.frustumCulled = false; group.add(m); return m; },
    }; return B;
  }
  const rep = t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const grain = (g, w, h, base, dark, light, n) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { const y = rnd() * h, a = rnd(); g.strokeStyle = a < .55 ? dark : light; g.globalAlpha = .06 + rnd() * .2; g.lineWidth = .6 + rnd() * 2.4; const s = rnd() * 6, t = 60 + rnd() * 120; for (const oy of [-h, 0, h]) { g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + oy + Math.sin(x / w * 6.2832 + s) * (3 + a * 5) + Math.sin(x / w * 6.2832 * 3 + t) * 1.4); g.stroke(); } } g.globalAlpha = 1; };
  const oakT = rep(yield* canvasSteps(1024, 512, function* (g, w, h) { grain(g, w, h, '#a26c3a', '#5c3517', '#c9955a', 240); yield; for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(70,38,14,${rnd() * .3})`; g.fillRect(rnd() * w, rnd() * h, 6 + rnd() * 26, .8); } }));
  yield; const feltT = rep(yield* canvasSteps(512, 512, function* (g, w, h) { g.fillStyle = '#625d56'; g.fillRect(0, 0, w, h); for (let i = 0; i < 26000; i++) { if (i % 4000 === 3999) yield; const l = rnd(); g.fillStyle = l < .5 ? `rgba(34,30,26,${rnd() * .3})` : `rgba(196,186,170,${rnd() * .22})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2.6, 1 + rnd() * 1.4); } }));
  yield; const floorT = rep(yield* canvasSteps(1024, 1024, function* (g, w, h) {
    const rows = 10, pw = h / rows; for (let r = 0; r < rows; r++) { if (r % 3 === 2) yield; let x = -rnd() * 500; while (x < w) { const len = 420 + rnd() * 520, t = rnd(), c = [116 + t * 34, 67 + t * 25, 29 + t * 16].map(Math.round); for (const o of [0, w]) { g.save(); g.beginPath(); g.rect(x - o, r * pw, len, pw); g.clip(); g.fillStyle = `rgb(${c})`; g.fillRect(x - o, r * pw, len, pw); g.restore(); }
      for (let k = 0; k < 26; k++) { const yy = r * pw + rnd() * pw; g.strokeStyle = rnd() < .7 ? `rgba(84,46,16,${.06 + rnd() * .2})` : `rgba(236,192,136,${.05 + rnd() * .16})`; g.lineWidth = .7 + rnd() * 2; g.beginPath(); g.moveTo(Math.max(0, x), yy); g.bezierCurveTo(x + len * .3, yy + (rnd() - .5) * 9, x + len * .6, yy + (rnd() - .5) * 9, Math.min(w, x + len), yy + (rnd() - .5) * 6); g.stroke(); }
      if (rnd() < .3) { const kx = x + 60 + rnd() * (len - 120), ky = r * pw + pw * (.3 + rnd() * .4); g.fillStyle = 'rgba(70,34,10,.5)'; g.beginPath(); g.ellipse(kx, ky, 9, 5, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(84,46,16,.35)'; for (let q = 1; q < 4; q++) { g.beginPath(); g.ellipse(kx, ky, 9 + q * 9, 5 + q * 5, 0, 0, 7); g.stroke(); } }
      g.fillStyle = 'rgba(40,20,6,.75)'; if (x > 0) g.fillRect(x, r * pw, 1.6, pw); x += len; } g.fillStyle = 'rgba(40,20,6,.7)'; g.fillRect(0, r * pw, w, 1.6); } noise(g, w, h, 5000, .03);
  }));
  yield; const oak = M(0xe9dfd4, { map: oakT, roughness: .46 }), felt = M(0xffffff, { map: feltT, roughness: 1 }), night = M(0x100f0e, { roughness: 1 }), dark = M(0x262220, { roughness: .95 }), floor = M(0xcdc3b8, { map: floorT, roughness: .34, metalness: .02 }), roofM = M(0x131211, { roughness: 1 }), black = M(0x141210, { roughness: .5 });
  const bOak = batch(oak), bFelt = batch(felt), bNight = batch(night), bDark = batch(dark), bFloor = batch(floor), bRoof = batch(roofM), bBlack = batch(black);

  /* ---------- panels: [kind, from, to] along a wall, between two heights ---------- */
  function panels(id, y0, y1, list, rows = 3) {
    const f = F[id], along = (a0, a1, b0, b1, d0, d1) => { const n = f.n[f.cx], p = f.c + n * d0, q = f.c + n * d1, r = f.ax === 0 ? [a0, a1, b0, b1, Math.min(p, q), Math.max(p, q)] : [Math.min(p, q), Math.max(p, q), b0, b1, a0, a1]; return r; };
    for (const [kind, a0, a1, r = rows] of list) {
      if (kind === 'slat' || kind === 'coal') { const bO = kind === 'coal' ? bBlack : bOak; bNight.sheet(id, a0, a1, y0, y1, 3); const n = Math.max(1, Math.round((a1 - a0) / 66)), w = (a1 - a0) / n; for (let i = 0; i < n; i++) bO.box(id, ...along(a0 + w * i + w * .22, a0 + w * i + w * .8, y0, y1, 4, 38), { side: .34 }); }
      else if (kind === 'felt') { bNight.sheet(id, a0, a1, y0, y1, 3); const n = Math.max(1, Math.round((a1 - a0) / 620)), w = (a1 - a0) / n, h = (y1 - y0) / r; for (let i = 0; i < n; i++) for (let j = 0; j < r; j++) bFelt.box(id, ...along(a0 + w * i + 5, a0 + w * (i + 1) - 5, y0 + h * j + 5, y0 + h * (j + 1) - 5, 4, 34), { u: 420, grain: f.ax, side: .5 }); }
      else if (kind === 'oak') { const n = Math.max(1, Math.round((a1 - a0) / 840)), w = (a1 - a0) / n; for (let i = 0; i < n; i++) bOak.box(id, ...along(a0 + w * i + 2, a0 + w * (i + 1) - 2, y0, y1, 2, 12), { u: 1300, side: .3 }); bNight.sheet(id, a0, a1, y0, y1, 1); }
    }
  }
  const skirting = (id, a0, a1) => { const f = F[id], n = f.n[f.cx], p = f.c, q = f.c + n * 40, r = f.ax === 0 ? [a0, a1, FLOOR, FLOOR + 110, Math.min(p, q), Math.max(p, q)] : [Math.min(p, q), Math.max(p, q), FLOOR, FLOOR + 110, a0, a1]; bBlack.box(id, ...r, { grain: f.ax }); };
  const S0 = FLOOR + 110, S1 = CEIL - 430;
  bFloor.sheet('floor', -WX, WX, WZ, FZ, 0, 1300); bRoof.sheet('ceil', -WX, WX, WZ, FZ);
  bDark.sheet('back', -WX, WX, FLOOR, CEIL); panels('back', S0, S1, [['felt', -WX, -2160], ['slat', -2160, -1740], ['felt', -1740, -1250], ['oak', -1250, 1250], ['felt', 1250, 1740], ['slat', 1740, 2160], ['felt', 2160, WX]]); skirting('back', -WX, WX);
  bDark.sheet('left', WZ, FZ, FLOOR, CEIL); panels('left', S0, S1, [['felt', WZ, 560], ['slat', 560, 740], ['slat', 2760, FZ]]); panels('left', S0, 170, [['felt', 740, 2760]], 1); panels('left', 2420, S1, [['felt', 740, 2760]], 1); skirting('left', WZ, FZ);
  // the right wall has the big window and the door to the recording room in it
  yield; { const { z0, z1, y0, y1 } = GLASS, D = BDOOR; for (const [id, top] of [['right', CEIL], ['b_left', BOOTH.top]]) { bDark.sheet(id, WZ, z0, FLOOR, top); bDark.sheet(id, z0, z1, FLOOR, y0); bDark.sheet(id, z0, z1, y1, top); bDark.sheet(id, z1, D.z0, FLOOR, top); bDark.sheet(id, D.z0, D.z1, D.top, top); bDark.sheet(id, D.z1, id === 'right' ? FZ : BOOTH.z1, FLOOR, top); }
    for (const [id, top, end] of [['right', S1, FZ], ['b_left', BOOTH.top, BOOTH.z1]]) { panels(id, S0, top, [['slat', WZ, z0 - 80], ['slat', z1 + 80, D.z0 - 80], [id === 'right' ? 'felt' : 'coal', D.z1 + 80, end]]); panels(id, S0, y0 - 80, [['felt', z0 - 80, z1 + 80]], 1); panels(id, y1 + 80, top, [['felt', z0 - 80, z1 + 80]], id === 'right' ? 2 : 1); panels(id, D.top + 80, top, [['felt', D.z0 - 80, D.z1 + 80]], id === 'right' ? 2 : 1); skirting(id, WZ, D.z0 - 80); skirting(id, D.z1 + 80, end); }
    // frames right through the wall
    const fr = (id, x0, x1) => { bOak.box(id, x0, x1, y0 - 80, y0, z0 - 80, z1 + 80, { grain: 2, side: .8 }).box(id, x0, x1, y1, y1 + 80, z0 - 80, z1 + 80, { grain: 2, side: .5 }).box(id, x0, x1, y0, y1, z0 - 80, z0, { side: .7 }).box(id, x0, x1, y0, y1, z1, z1 + 80, { side: .7 }); bOak.box(id, x0, x1, FLOOR, D.top, D.z0 - 80, D.z0, { side: .7 }).box(id, x0, x1, FLOOR, D.top, D.z1, D.z1 + 80, { side: .7 }).box(id, x0, x1, D.top, D.top + 80, D.z0 - 80, D.z1 + 80, { grain: 2, side: .5 }); };
    fr('right', WX - 44, WX + 22); fr('b_left', WX + 18, WX + 84); bBlack.box('floor', WX - 10, WX + 50, FLOOR - 6, FLOOR + 5, D.z0, D.z1, { grain: 2 }); }
  if (K.frontWall) { const d = 570; for (const [a, b] of [[-WX, -500], [500, WX]]) bDark.sheet('front', a, b, FLOOR, CEIL); bDark.sheet('front', -500, 500, FLOOR + 2200, CEIL); panels('front', S0, S1, [['coal', -WX, -2990], ['felt', -2990, -d - 10], ['coal', d + 10, 910], ['slat', 910, 1250], ['coal', 1250, 1580], ['felt', 1580, 3140], ['slat', 3140, WX]]); panels('front', FLOOR + 2280, S1, [['felt', -d - 10, d + 10]], 1); skirting('front', -WX, -d); skirting('front', d, WX); }
  // the recording room
  yield; { const { x0, x1, z0, z1, top } = BOOTH; bFloor.sheet('b_floor', x0, x1, z0, z1, 0, 1300); bRoof.sheet('b_ceil', x0, x1, z0, z1); for (const [id, a, b] of [['b_back', x0, x1], ['b_front', x0, x1], ['b_right', z0, z1]]) { bDark.sheet(id, a, b, FLOOR, top); skirting(id, a, b); }
    panels('b_back', S0, top, [['felt', x0, x0 + 560], ['coal', x0 + 560, x0 + 900], ['slat', x0 + 900, x0 + 1240], ['coal', x0 + 1240, x0 + 1580], ['felt', x0 + 1580, x1]]); panels('b_front', S0, top, [['coal', x0 + 160, x0 + 700], ['felt', x0 + 700, x1 - 600], ['slat', x1 - 600, x1]]); panels('b_right', S0, top, [['felt', z0, -100], ['slat', -100, 1000], ['felt', 1000, 1980], ['slat', 1980, z1]]); }

  /* ---------- ceiling: a raft of oak slats, and small warm downlights ---------- */
  { const x0 = -2350, x1 = 2350, z0 = 60, z1 = 2560, y = CEIL - 330, n = 40, w = (x1 - x0) / n; for (let i = 0; i <= n; i++) bOak.box('ceil', x0 + w * i - 17, x0 + w * i + 17, y, y + 70, z0, z1, { grain: 2, side: .5 }); for (const z of [z0 - 20, z1, (z0 + z1) / 2]) bBlack.box('ceil', x0 - 30, x1 + 30, y + 70, y + 110, z, z + 20, { grain: 0 }); for (const x of [x0 - 30, x1 + 17]) bBlack.box('ceil', x, x + 13, y - 6, y + 110, z0 - 20, z1 + 20, { grain: 2 }); }
  const spots = []; for (const x of [-2720, -1950, -1100, 0, 1100, 1950, 2720]) spots.push([x, CEIL - 4, -390]); for (const z of [560, 1500, 2440]) spots.push([-2880, CEIL - 4, z], [2880, CEIL - 4, z]); for (const x of [-2500, -1500, 1500, 2500]) spots.push([x, CEIL - 4, 2890]); for (const x of [-1180, 1180]) for (const z of [640, 1880]) spots.push([x, CEIL - 350, z]);
  spots.forEach(p => light(0, [p[0], p[1] - 10, p[2]], p[1] < CEIL - 100 ? 3.4 : 5, { c0: .68, c1: .985 })); const inside = []; for (const x of [3860, 4790, 5720]) for (const z of [-360, 950, 2260]) inside.push([x, BOOTH.top - 4, z]); inside.forEach(p => light(0, [p[0], p[1] - 10, p[2]], 2.1, { c0: .62, c1: .97 }));
  const ringG = new THREE.CylinderGeometry(62, 62, 12, 24), discG = new THREE.CircleGeometry(44, 20).rotateX(Math.PI / 2), glowG = new THREE.PlaneGeometry(420, 420).rotateX(Math.PI / 2);
  const many = (geo, mat, list, dy) => { const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(); list.forEach((p, i) => { o.position.set(p[0], p[1] + dy, p[2]); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.frustumCulled = false; group.add(m); return m; };
  const bulbM = basic({ color: 0x2a2622 }), glowM = new THREE.MeshBasicMaterial({ map: K.glowTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, color: 0x000000 }), all = [...spots, ...inside];
  many(ringG, M(0x0c0b0a, { roughness: .4, metalness: .4 }), all, 0); many(discG, bulbM, all, -7); many(glowG, glowM, all, -9); for (const p of spots.slice(-4)) { const c = new THREE.Mesh(new THREE.CylinderGeometry(58, 58, 200, 20), M(0x0c0b0a, { roughness: .5 })); c.position.set(p[0], p[1] + 100, p[2]); group.add(c); }

  /* ---------- the glass, and the door with its porthole ---------- */
  const glassM = M(0x9fb4c0, { roughness: .04, metalness: .1, transparent: true, opacity: .1, depthWrite: false }); glassM.userData.keep = true;
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(GLASS.z1 - GLASS.z0, GLASS.y1 - GLASS.y0), glassM); pane.position.set(WX + 20, (GLASS.y0 + GLASS.y1) / 2, (GLASS.z0 + GLASS.z1) / 2); pane.rotation.y = -Math.PI / 2; pane.renderOrder = 3; group.add(pane);
  const door = new THREE.Group(); door.position.set(WX + 62, FLOOR, BDOOR.z1 - 4); group.add(door);

  const done = function* () { yield* bake(); for (const b of [bOak, bFelt, bNight, bDark, bFloor, bRoof, bBlack]) { b.done(); yield; } };
  return { F, U, wear, own, owned, big, light, blocks, wall, batch, done, BOOTH, GLASS, BDOOR, WARM, oak, felt, black, oakT, feltT, pane, door, bulbM, glowM, bOak, bBlack, bFelt,
    // k: the room's own lights 0..1, small: the instruments' lamps, beat: a colour (linear r, g, b) and how strong; scale: for a page with another exposure
    set(k, small, beat, b, scale = 1) { const c = U.uRoom.value; if (ownK !== small * scale) { ownK = small * scale; for (const l of owned) l.set(ownK); } c.setRGB(1, .76, .5).multiplyScalar(k * .64 * scale); U.uLamp.value.setRGB(...WARM).multiplyScalar(small * scale); if (beat) U.uBeat.value.copy(beat).multiplyScalar(b * scale); bulbM.color.setRGB(.02 + k * 1.3, .018 + k * 1.05, .015 + k * .72); glowM.color.setRGB(k * .42, k * .3, k * .17); for (const l of big) { l.shade.emissiveIntensity = .02 + .74 * k; l.bulb.color.setRGB(.03 + 1.1 * k, .025 + .82 * k, .02 + .48 * k); l.halo.color.setRGB(.36 * k, .22 * k, .1 * k); } },
  };
};
