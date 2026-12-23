/* The recording room behind the glass: a big microphone on a boom, a stool, a stand with the note for whoever comes in,
   the control screen on its wall, a lamp, and the door with its red light. Built by room-kit.js with the tools of
   room-band.js, in mm, so it is there in both pages that show the room; only the studio lets you walk into it. */
window.pulsyncBooth = function (THREE, K) {
  const { M, mesh, box, cyl, node, rbox, basic, canvasTex, rnd, sh, band, lit, glowDisc, stex, FLOOR, WX, WZ } = K, { V, tube, lathe, mBrass, mBlk, mChrome, mAlu } = band, { BOOTH: B, BDOOR: D } = sh, SG = "'Space Grotesk', Inter, sans-serif";
  const root = node(0, 0, 0), at = (x, z, ry = 0) => node(x, FLOOR, z, root, ry);

  /* ---------- the control screen, small sister of the one on the big wall ---------- */
  const SCREEN = { w: 1560, h: 780, x: 4760, y: 860, z: WZ + 62 };
  rbox(SCREEN.w + 54, SCREEN.h + 54, 46, 12, M(0x050506, { roughness: .4 }), SCREEN.x, SCREEN.y, SCREEN.z - 26, false, root);
  const screen = mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), basic({ map: stex }), SCREEN.x, SCREEN.y, SCREEN.z + 1, root); screen.receiveShadow = false;

  /* ---------- the microphone ---------- */
  const MIC = [4400, 742, 210], mic = node(...MIC, root), grey = M(0x9a9da3, { metalness: .85, roughness: .3 }), dark = M(0x1a1b1e, { metalness: .5, roughness: .4 });
  const wire = canvasTex(128, 128, (g, w) => { g.fillStyle = '#26272b'; g.fillRect(0, 0, w, w); g.strokeStyle = '#b9bcc4'; g.lineWidth = 3.4; for (let i = -w; i < w * 2; i += 12) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + w, w); g.stroke(); g.beginPath(); g.moveTo(i + w, 0); g.lineTo(i, w); g.stroke(); } }, [7, 3]);
  // it hangs head down in a cradle of rubber cord
  lathe([[0, -112], [16, -111], [27, -103], [31, -88], [31, -20], [30, -14]], M(0xffffff, { map: wire, metalness: .7, roughness: .4 }), 0, 0, 0, mic, 36); for (const k of [0, 1.5708]) { const b = mesh(new THREE.TorusGeometry(31.4, 1.7, 8, 40, Math.PI), grey, 0, -80, 0, mic); b.scale.y = 1; b.rotation.set(0, k, Math.PI); }
  lathe([[31, -16], [33, -14], [33, -2], [28, 4], [28, 104], [22, 120], [12, 126], [0, 126]], grey, 0, 0, 0, mic, 36); mesh(new THREE.TorusGeometry(33, 1.2, 8, 40), mBrass, 0, -8, 0, mic).rotation.x = Math.PI / 2;
  const led = lit('#12a58a'); mesh(new THREE.TorusGeometry(29.4, 1.9, 8, 44), led.mat, 0, 16, 0, mic).rotation.x = Math.PI / 2; glowDisc(led, 74, 0, 16, 32, mic);
  for (const y of [22, 88]) { mesh(new THREE.TorusGeometry(56, 3.4, 8, 44), dark, 0, y, 0, mic, true).rotation.x = Math.PI / 2; } for (let i = 0; i < 4; i++) { const a = i * 1.5708 + .785, c = Math.cos(a), s = Math.sin(a); cyl(3, 3, 66, dark, c * 56, 55, s * 56, false, mic, 8); for (const [y0, y1, d] of [[22, 40, 1], [88, 70, 1]]) tube([[c * 55, y0, s * 55], [Math.cos(a + .5 * d) * 41, (y0 + y1) / 2, Math.sin(a + .5 * d) * 41], [Math.cos(a + .8) * 29, y1, Math.sin(a + .8) * 29]], 1.5, M(0x7a1f22, { roughness: .8 }), mic, 8, 5, false); }
  tube([[56, 55, 0], [84, 60, 0], [96, 96, 0], [96, 150, 0]], 6, dark, mic, 20, 8);
  // boom, stand, counterweight
  const POST = [5080, 330], st = at(POST[0], POST[1]); cyl(150, 158, 26, dark, 0, 13, 0, true, st, 48); cyl(17, 17, 1300, mChrome, 0, 670, 0, true, st, 20); cyl(12, 12, 460, mChrome, 0, 1440, 0, true, st, 18); cyl(25, 25, 54, dark, 0, 1312, 0, true, st, 24); rbox(46, 46, 46, 10, dark, 0, 1672, 0, true, st);
  { const a = V(MIC[0] + 96, MIC[1] + 152, MIC[2]), b = V(POST[0], FLOOR + 1672, POST[1]), d = b.clone().sub(a), L = d.length(), o = cyl(9, 9, L + 420, mChrome, 0, 0, 0, true, root, 16); d.normalize(); o.position.copy(a).addScaledVector(d, (L + 420) / 2); o.quaternion.setFromUnitVectors(V(0, 1, 0), d); const w = cyl(36, 36, 100, dark, 0, 0, 0, true, root, 24); w.position.copy(a).addScaledVector(d, L + 380); w.quaternion.copy(o.quaternion); const e = mesh(new THREE.SphereGeometry(14, 14, 10), dark, a.x, a.y, a.z, root, true); e.scale.setScalar(1.1);
    tube([[MIC[0], MIC[1] + 126, MIC[2]], [MIC[0] + 10, MIC[1] + 200, MIC[2] - 6], [a.x + 60, a.y + 40, a.z + 6], [a.x + 260, a.y + 78, a.z + 34], [b.x - 90, b.y + 20, b.z - 20], [b.x - 40, b.y - 300, b.z + 26], [b.x - 24, FLOOR + 500, b.z + 24], [b.x - 60, FLOOR + 40, b.z + 40], [b.x + 200, FLOOR + 9, b.z - 300], [b.x + 420, FLOOR + 9, WZ + 120]], 5, mBlk, root, 90, 6); }
  // the pop shield in front of it
  { const g = node(0, -58, 128, mic); mesh(new THREE.TorusGeometry(78, 4, 10, 48), dark, 0, 0, 0, g, true); const f = mesh(new THREE.CircleGeometry(76, 40), M(0x0b0b0c, { roughness: 1, transparent: true, opacity: .55, side: THREE.DoubleSide }), 0, 0, 0, g); f.receiveShadow = false; tube([[78, 0, 0], [112, 20, -14], [122, 90, -60], [104, 170, -110], [96, 196, -128]], 5, dark, g, 26, 8); }
  // headphones on a hook under the boom
  { const h = node(POST[0] + 6, FLOOR + 1180, POST[1] + 40, root, .5); rbox(20, 14, 60, 4, dark, 0, 86, -14, false, h); const p = []; for (let i = 0; i <= 16; i++) { const a = Math.PI * i / 16; p.push([Math.cos(a) * 82, Math.sin(a) * 92, 0]); } tube(p, 7, dark, h, 30, 8); tube(p.slice(4, 13).map(([x, y]) => [x * .96, y * .95, 0]), 11, M(0x0f0f11, { roughness: .9 }), h, 20, 8); for (const s of [-1, 1]) { const c = node(s * 84, -14, 0, h); for (const [r, w, x, m] of [[44, 20, 6, dark], [42, 16, -10, M(0x0f0f11, { roughness: .9 })], [26, 3, 17, mBrass]]) { const q = cyl(r, r, w, m, s * x, 0, 0, true, c, 32); q.rotation.z = Math.PI / 2; } } }

  /* ---------- stool, music stand with a note, carpet, lamp ---------- */
  const wood = M(0xffffff, { map: sh.oakT, roughness: .42 }), stool = at(4400, 900); lathe([[0, 0], [150, 0], [172, 10], [174, 26], [160, 36], [60, 30], [0, 26]], wood, 0, 610, 0, stool, 40); for (let i = 0; i < 4; i++) { const a = i * 1.5708 + .785, c = Math.cos(a), s = Math.sin(a), l = cyl(14, 11, 622, wood, c * 128, 306, s * 128, true, stool, 12); l.quaternion.setFromUnitVectors(V(0, 1, 0), V(-c * 60, 610, -s * 60).normalize()); } mesh(new THREE.TorusGeometry(139, 7, 10, 44), mBrass, 0, 230, 0, stool, true).rotation.x = Math.PI / 2;
  const note = canvasTex(720, 960, (g, w, h) => {
    g.fillStyle = '#f3efe4'; g.fillRect(0, 0, w, h); g.fillStyle = '#15161a'; g.font = `800 92px ${SG}`; g.fillText('MAKE SOME', 56, 140); g.fillText('NOISE', 56, 232); g.fillStyle = '#e5484d'; g.beginPath(); g.arc(446, 200, 30, 0, 7); g.fill();
    g.fillStyle = '#15161a'; g.font = `600 36px ${SG}`; ['1  Click the microphone.', '2  Four clicks count you in.', '3  Sing, clap, talk, beatbox:', '     two bars, in time.', '4  Your sound joins the loop.'].forEach((s, i) => g.fillText(s, 56, 330 + i * 60)); g.fillStyle = '#c9c1ac'; g.fillRect(56, 652, w - 112, 3);
    g.fillStyle = '#4a463d'; g.font = `500 31px ${SG}`; ['It stays in this browser tab.', 'Nothing is sent, nothing is kept.'].forEach((s, i) => g.fillText(s, 56, 712 + i * 44)); g.font = "700 40px 'Noto Sans TC', 'Microsoft JhengHei', sans-serif"; g.fillStyle = '#e5484d'; g.fillText('大聲啲，唔使怕醜。', 56, 868); g.strokeStyle = '#d7cfba'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28);
  });
  const ms = at(4960, 720, .1); for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5, c = Math.cos(a), s = Math.sin(a), l = cyl(6, 6, 330, mBlk, c * 112, 78, s * 112, true, ms, 8); l.quaternion.setFromUnitVectors(V(0, 1, 0), V(-c * 224, 150, -s * 224).normalize()); } cyl(11, 11, 940, mBlk, 0, 570, 0, true, ms, 14); const ds = node(0, 1080, 0, ms); ds.rotation.x = -.42; rbox(470, 330, 5, 2, mBlk, 0, 60, 0, true, ds); box(470, 6, 46, mBlk, 0, -104, 22, true, ds); const sheet = mesh(new THREE.PlaneGeometry(264, 352), M(0xffffff, { map: note, roughness: .9, emissive: 0xffffff, emissiveMap: note, emissiveIntensity: .12 }), 0, 76, 4, ds);
  const round = canvasTex(512, 512, (g, w) => { g.clearRect(0, 0, w, w); for (const [r, c] of [[1, '#23302b'], [.93, '#c9b88f'], [.9, '#2c3e37'], [.62, '#c9b88f'], [.6, '#38504a'], [.26, '#c9b88f'], [.24, '#23302b']]) { g.fillStyle = c; g.beginPath(); g.arc(w / 2, w / 2, w / 2 * r, 0, 7); g.fill(); } for (let i = 0; i < 14000; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,250,230'},${rnd() * .13})`; g.fillRect(rnd() * w, rnd() * w, 3, 1.4); } });
  { const r = mesh(new THREE.CylinderGeometry(1080, 1080, 9, 72), M(0xffffff, { map: round, roughness: 1 }), 4620, FLOOR + 5, 560, root); sh.wear(r, 'b_floor'); }
  band.tripodLamp(5790, -330, 1560, 1.5); sh.light(1, [4400, B.top - 40, 300], .9, { c0: .5, c1: .97 });
  // a shelf of foam wedges on the wall behind the singer
  { const foam = M(0x2b2d31, { roughness: 1 }), g = new THREE.CylinderGeometry(0, 74, 90, 4, 1).rotateY(Math.PI / 4), n = [6, 3], im = new THREE.InstancedMesh(g, foam, 36), o = new THREE.Object3D(); let i = 0; for (const x0 of [3560, 5380]) for (let a = 0; a < n[0]; a++) for (let b = 0; b < n[1]; b++) { o.position.set(x0 + a * 106, 1040 + b * 106, B.z1 - 78); o.rotation.set(-Math.PI / 2, 0, 0); o.updateMatrix(); im.setMatrixAt(i++, o.matrix); } im.count = i; root.add(im); im.frustumCulled = false; }

  /* ---------- the door: oak, with a tall pane, and the red light over it ---------- */
  const door = sh.door, W = D.z1 - D.z0 - 14, H = D.top - FLOOR - 10, gz = [150, 330]; // it hangs at its far edge and opens into the recording room
  // the grain runs up the door, at its real size
  const grain = m => { const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv, o = rnd() * 5; for (let i = 0; i < p.count; i++) t.setXY(i, (Math.abs(n.getY(i)) > .5 ? p.getX(i) : p.getY(i) + m.position.y) / 900 + o, (Math.abs(n.getX(i)) > .5 ? p.getZ(i) + m.position.z : p.getX(i)) / 900 + o * .4); return m; };
  const part = (z0, z1, y0, y1) => grain(box(56, y1 - y0, z1 - z0, wood, 0, (y0 + y1) / 2, -(z0 + z1) / 2, true, door)); part(0, W - gz[1], 6, H); part(W - gz[0], W, 6, H); part(W - gz[1], W - gz[0], 6, 640); part(W - gz[1], W - gz[0], H - 300, H);
  const gl = mesh(new THREE.PlaneGeometry(gz[1] - gz[0], H - 940), M(0xa9bcc6, { roughness: .05, transparent: true, opacity: .13, side: THREE.DoubleSide, depthWrite: false }), 0, (640 + H - 300) / 2, -(W - (gz[0] + gz[1]) / 2), door); gl.rotation.y = Math.PI / 2; gl.receiveShadow = false;
  for (const s of [-1, 1]) { const x = s * 62, z = -(W - 82); cyl(9, 9, 420, mChrome, x, 960, z, true, door, 16); for (const y of [780, 1140]) { const q = cyl(6, 6, 34, mChrome, s * 44, y, z, false, door, 10); q.rotation.z = Math.PI / 2; } } for (const y of [230, 1050, 1880]) cyl(11, 11, 120, mAlu, -4, y, 4, false, door, 14);
  door.rotation.y = -1.18;
  const recL = lit('#ff3b30'), recT = canvasTex(512, 160, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#3a0705'; g.font = `800 92px ${SG}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('RECORDING', w / 2, h / 2 + 6, w - 50); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; }); recL.mat.map = recT;
  for (const [x, ry] of [[WX - 70, -Math.PI / 2], [WX + 110, Math.PI / 2]]) { const g = node(x, D.top + 190, (D.z0 + D.z1) / 2, root, ry); rbox(430, 150, 60, 12, mBlk, 0, 0, -8, true, g); const p = mesh(new THREE.PlaneGeometry(394, 123), recL.mat, 0, 0, 23, g); p.receiveShadow = false; glowDisc(recL, 330, 0, 0, 30, g); }
  recL.set(.04);
  sh.own(root, { p: [4550, 1500, 900], I: 1.25 });
  return { group: root, screen, SCREEN, mic: { obj: mic, led, at: MIC }, note: { mesh: sheet, group: ms }, door, rec: recL, stool, solids: [stool, st, ms], round: [4620, 560, 1080] };
};
