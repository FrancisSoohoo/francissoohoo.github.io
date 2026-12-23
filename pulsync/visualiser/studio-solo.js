// AI-assisted (Claude Code). Step up to an instrument and play it: the saxophone's keys, the recorder's holes, the triangle,
// the handpan, and the two sticks at the drum kit. studio-room.js hands over the room's own helpers in R.
window.PulsyncSolo = function (THREE, R) {
  const { kit, camera, audio, toast, touch, reduce, TYPE, LETTERS, noteName } = R;
  const V = (x, y, z) => new THREE.Vector3(x, y, z), by = k => kit.instruments.find(i => i.kind === k), UP = V(0, 1, 0);
  const inv = new THREE.Matrix4(), o = V(0, 0, 0), d = V(0, 0, 0), w = V(0, 0, 0);
  let on = null; // the instrument you are at
  // the pointer as a line in the instrument's own space
  function aim(e, node) { R.setRay(e); node.updateWorldMatrix(true, false); inv.copy(node.matrixWorld).invert(); o.copy(R.ray.ray.origin).applyMatrix4(inv); d.copy(R.ray.ray.origin).add(R.ray.ray.direction).applyMatrix4(inv).sub(o).normalize(); }
  const off = p => { w.copy(p).sub(o); const t = w.dot(d); return w.addScaledVector(d, -t).length(); }; // how far a point is from that line
  const glow = (geo, c) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.visible = false; m.renderOrder = 4; return m; };

  /* ---------- breath: the last note you press sounds, and letting it go falls back to the one before ---------- */
  const held = []; let voice = null;
  const sounding = () => (held.length ? held[held.length - 1].m : null);
  function breathe() { const m = sounding(); if (m == null) { voice?.off(); voice = null; } else { const a = audio(); if (!a) return; if (voice) voice.to(m); else voice = a.blow(on.ins.kind, m); } on?.shape(m); }
  function press(id, m) { const h = held.find(h => h.id === id); if (h && h.m === m) return; if (h) h.m = m; else held.push({ id, m }); audio()?.keyClick(); breathe(); }
  function lift(id) { const i = held.findIndex(h => h.id === id); if (i >= 0) { held.splice(i, 1); breathe(); } }
  function quiet() { stopTune(); held.length = 0; voice?.off(); voice = null; on?.shape?.(null); }

  /* ---------- a line it plays by itself, on the beat of the track ---------- */
  // [note, beats, 1 = tongued]. The saxophone's line is my own, in the track's key; the recorder has Beethoven's Ode to Joy.
  const TUNE = {
    sax: [[71, .5, 1], [74, .5], [76, 1, 1], [74, .25], [71, .25], [69, .5], [71, .5, 1], [67, .5], [69, .5, 1], [71, 1.5], [0, .5], [66, .5, 1], [67, .5], [69, .75, 1], [71, .25], [74, .5, 1], [71, .5], [69, .5], [67, .5], [64, 1, 1], [66, .5, 1], [69, .5], [71, 3]],
    recorder: [[83, 1, 1], [83, 1, 1], [84, 1, 1], [86, 1, 1], [86, 1, 1], [84, 1, 1], [83, 1, 1], [81, 1, 1], [79, 1, 1], [79, 1, 1], [81, 1, 1], [83, 1, 1], [83, 1.5, 1], [81, .5, 1], [81, 2, 1]],
  };
  let tuneT = 0;
  function stopTune() { if (tuneT) { clearTimeout(tuneT); tuneT = 0; lift('tune'); } }
  function tune() {
    if (tuneT) return stopTune(); const a = audio(), T = TUNE[on.ins.kind]; if (!a || !T) return; quiet();
    const beat = 60000 / (R.S.bpm || 90), now = () => performance.timeOrigin + performance.now(), bar = R.bar(); let at = now() + 80, i = 0; if (bar) { at = bar + Math.ceil((now() + 60 - bar) / beat) * beat; }
    const step = () => { if (i >= T.length) { tuneT = 0; lift('tune'); return; } const [m, b, t] = T[i++]; if (t || !m) lift('tune'); if (m) press('tune', m); at += b * beat; tuneT = setTimeout(step, Math.max(0, at - now())); };
    tuneT = setTimeout(step, Math.max(0, at - now()));
  }

  /* ---------- saxophone ---------- */
  function sax(ins) {
    const { node, rest, cups, FING } = ins, low = FING[0];
    // which note a key gives when it is the lowest one under your fingers
    const KEY = { C2: 72, B: 71, Bb: 70, A: 69, Gs: 68, G: 67, F: 65, E: 64, Eb: 63, D: 62, Cs: 61, C: 60, Bn: 59, Bf: 58, oct: 0 }, spots = [], marks = {};
    let oct = false;
    for (const id in cups) { const c = cups[id]; if (c.x != null) spots.push({ id, p: V(c.x, c.y, c.z), r: Math.max(9, c.r) }); if (c.touch) spots.push({ id, p: c.touch.position, r: 10 }); }
    spots.push({ id: 'oct', p: cups.oct.node.position.clone().add(V(12, 5, 0)), r: 14 });
    for (const id in KEY) { const c = cups[id], at = 'BAGFED'.includes(id) && id.length === 1 ? V(c.x, c.y, c.z + 6) : c.touch ? c.touch.position.clone().add(V(0, 0, 4)) : cups.oct.node.position.clone().add(V(14, 6, 6)); const m = marks[id] = glow(new THREE.RingGeometry(7.6, 10.4, 30), 0xffa948); m.position.copy(at); node.add(m); }
    const keysFor = m => { if (m == null) return []; let up = false; if (m > 73) { m -= 12; up = true; } const f = m === 58 ? [...low, 'Bn', 'Bf'] : m === 59 ? [...low, 'Bn'] : m === 73 ? [] : FING[m - 60] || []; return up ? [...f, 'oct'] : f; };
    const at = e => { aim(e, node); let b = null, bd = 1; for (const s of spots) { const q = off(s.p) / (s.r + 4); if (q < bd) { bd = q; b = s.id; } } return b; };
    const midi = id => KEY[id] + (oct && KEY[id] > 61 ? 12 : 0);
    let down = null;
    return {
      view: () => ({ c: node.localToWorld(V(10, 192, 10)), n: V(.06, .1, 1).normalize().applyQuaternion(ins.obj.quaternion), w: 215, h: 392, from: V(-420, 700, 500) }),
      open() { rest.visible = false; node.visible = true; for (const id in cups) { cups[id].k = 0; } this.shape(null); },
      close() { rest.visible = true; node.visible = false; },
      shape(m) { const f = keysFor(m); for (const id in cups) { const c = cups[id], opens = f.includes('+' + id), hit = f.includes(id); c.to = c.up ? (hit || oct ? 1 : 0) : c.shut ? (opens ? 0 : 1) : hit ? 1 : 0; marks[id].want = hit || opens || (id === 'oct' && oct) ? 1 : 0; } },
      down(e) { const id = at(e); if (!id) return; if (id === 'oct') { oct = !oct; audio()?.keyClick(); this.shape(sounding()); toast(oct ? 'Octave key held: everything an octave higher' : 'Octave key let go', 1300); return; } down = id; stopTune(); press('ptr', midi(id)); return true; },
      move(e) { const id = at(e); if (down && id && id !== 'oct' && id !== down) { down = id; press('ptr', midi(id)); } return id === 'oct' ? 'Octave key' : id ? noteName(midi(id)) + (down ? '' : ' · hold to blow') : null; },
      up() { if (down) { down = null; lift('ptr'); } },
      key(s, shift) { return 60 + s + (shift || oct ? 12 : 0); },
      tick(dt) { const q = 1 - Math.exp(-dt * 34); for (const id in cups) { const c = cups[id]; c.k += (c.to - c.k) * q; if (c.up) c.node.rotation.z = c.k * c.open; else c.node.rotation.y = c.side * c.open * (1 - c.k); const m = marks[id]; m.material.opacity += ((m.want ? .95 : 0) - m.material.opacity) * q; m.visible = m.material.opacity > .02; } },
      hint: b => 'Hold a key to blow, slide from key to key' + (touch ? '' : ' · or type ' + LETTERS + ', with <kbd>Shift</kbd> an octave up · <kbd>Enter</kbd> plays a line') + ' · ' + b + ' to step back',
    };
  }

  /* ---------- recorder ---------- */
  function recorder(ins) {
    const { node, holes } = ins, z0 = node.position.z, NAT = [83, 81, 79, 77, 76, 74, 72];
    // which holes are covered from C5 to D6 (.5: half covered)
    const F = { 72: [1, 1, 1, 1, 1, 1, 1], 73: [1, 1, 1, 1, 1, 1, .5], 74: [1, 1, 1, 1, 1, 1, 0], 75: [1, 1, 1, 1, 1, .5, 0], 76: [1, 1, 1, 1, 1, 0, 0], 77: [1, 1, 1, 1, 0, 1, 1], 78: [1, 1, 1, 0, 1, 1, 0], 79: [1, 1, 1, 0, 0, 0, 0], 80: [1, 1, 0, 1, 1, 0, 0], 81: [1, 1, 0, 0, 0, 0, 0], 82: [1, 0, 1, 1, 0, 0, 0], 83: [1, 0, 0, 0, 0, 0, 0], 84: [0, 1, 0, 0, 0, 0, 0], 85: [1, 1, 0, 0, 0, 0, 0], 86: [0, 1, 0, 0, 0, 0, 0] };
    const want = holes.map(() => 0), k = holes.map(() => 0); let down = -1, out = 0, to = 0;
    const at = e => { aim(e, node); const t = (13 - o.z) / d.z, x = o.x + d.x * t, y = o.y + d.y * t; if (!(t > 0) || Math.abs(x) > 26 || y > 66 || y < -140) return -1; let b = 0; holes.forEach((h, i) => { if (Math.abs(h.y - y) < Math.abs(holes[b].y - y)) b = i; }); return b; };
    return {
      view: () => ({ c: ins.obj.localToWorld(V(0, 0, 110)), n: V(0, .16, 1).normalize(), w: 250, h: 118, from: V(-160, 420, 320) }),
      open() { to = 1; }, close(now) { to = 0; want.fill(0); if (now) { out = 0; this.tick(1); } },
      shape(m) { const f = F[m]; holes.forEach((h, i) => { want[i] = f ? f[i] : 0; }); },
      down(e) { down = at(e); if (down < 0) return; stopTune(); press('ptr', NAT[down]); return true; },
      move(e) { const i = at(e); if (down >= 0 && i >= 0 && i !== down) { down = i; press('ptr', NAT[i]); } return i < 0 ? null : noteName(NAT[i]) + (down >= 0 ? '' : ' · hold to blow'); },
      up() { if (down >= 0) { down = -1; lift('ptr'); } },
      key: s => 72 + s,
      tick(dt) {
        out = reduce ? to : out + Math.max(-dt / .5, Math.min(dt / .8, to - out)); const s = out * out * (3 - 2 * out); node.position.z = z0 + 78 * s; node.position.y = 0; node.rotation.x = -.14 * s;
        const q = 1 - Math.exp(-dt * 30); holes.forEach((h, i) => { k[i] += ((want[i] ? 1 : 0) - k[i]) * q; h.tip.visible = k[i] > .04; h.tip.position.z = 13.4 + (1 - k[i]) * 26; h.tip.position.x = want[i] === .5 ? 3.4 : 0; h.tip.scale.set(1, 1, .42).multiplyScalar(.5 + .5 * k[i]); });
        return out > 0;
      },
      hint: b => 'Hold a hole to cover it and the ones above, and blow' + (touch ? '' : ' · or type ' + LETTERS + ' · <kbd>Enter</kbd> plays a tune') + ' · ' + b + ' to hang it up',
    };
  }

  /* ---------- triangle ---------- */
  function triangle(ins) {
    const { swing, beater } = ins, p0 = beater.position.clone(); let hit = 0, a = 0, v = 0, tone = null, t = 0;
    const strike = vel => { const s = audio(); if (!s) return; tone?.damp(.25); tone = s.tri(vel); hit = 1; v += 1.6 + Math.random() * .8; }, hush = () => { tone?.damp(.035); tone = null; };
    return {
      view: () => ({ c: ins.obj.localToWorld(V(38, 0, 26)), n: V(0, .06, 1).normalize(), w: 210, h: 190, from: V(240, 420, 300) }),
      open() { }, close(now) { if (now) { hit = a = v = 0; this.tick(0); } }, shape() { },
      down() { strike(.8); clearTimeout(t); t = setTimeout(hush, 150); return true; }, // held on, a hand closes round it and it stops
      move: () => (touch ? null : 'Click: let it ring · hold: stop it with your hand'), up() { clearTimeout(t); },
      type(k) { if (k === 'a' || k === 'enter') { strike(.8); return true; } if (k === 's') { strike(.7); clearTimeout(t); t = setTimeout(hush, 90); return true; } },
      tick(dt) {
        hit = Math.max(0, hit - dt * 4.2); const k = reduce ? 0 : hit > .8 ? (1 - hit) * 5 : hit / .8, s = k * k * (3 - 2 * k); beater.rotation.z = -1.02 * s; beater.position.set(p0.x - 17 * s, p0.y - 14 * s, p0.z + 12 * s);
        if (!reduce) { v += (-a * 34 - v * 1.1) * dt; a += v * dt; swing.rotation.z = a * .09; swing.rotation.y = a * .2; } return hit > 0 || Math.abs(a) + Math.abs(v) > .01;
      },
      hint: b => 'Click the triangle to let it ring, hold it to stop it' + (touch ? '' : ' · <kbd>A</kbd> open, <kbd>S</kbd> closed') + ' · ' + b + ' to step back',
    };
  }

  /* ---------- handpan ---------- */
  function handpan(ins) {
    const { top, fields, tilt } = ins, rx = tilt.rotation.x, waves = [0, 1, 2, 3].map(() => { const m = glow(new THREE.RingGeometry(.82, 1, 48), 0xffd9a0); tilt.add(m); return { m, k: 0 }; }); let wi = 0, last = -1, dip = [0, 0], held = false;
    const at = e => { R.setRay(e); const hits = []; THREE.Mesh.prototype.raycast.call(top, R.ray, hits); hits.sort((a, b) => a.distance - b.distance); const h = hits[0]; if (!h) return null; const p = tilt.worldToLocal(h.point.clone()); let b = null, bd = 1.16; for (const f of fields) { const q = f.near(p.x, p.z); if (q < bd) { bd = q; b = f; } } return { f: b, d: bd, p, n: h.face.normal }; };
    function hit(f, q, p, n, vel = .8) { const a = audio(); if (!a) return; if (!f) { a.tap(); return; } a.pan(f.n, Math.min(1, q), vel * (.9 + Math.random() * .2)); const x = waves[wi++ % 4]; x.k = 1; x.r = f.n ? 52 : 70; x.m.position.copy(p).addScaledVector(n, 5); x.m.quaternion.setFromUnitVectors(V(0, 0, 1), n); x.m.visible = true; dip = [f.z / 178, -f.x / 178]; ins.tap = 1; }
    const field = (n, vel) => { const f = fields[n], y = f.n ? 88 : 138; hit(f, .25, V(f.x, y, f.z), V(f.x / 420, 1, f.z / 420).normalize(), vel); };
    return {
      view: () => ({ c: tilt.localToWorld(V(0, 66, 0)), n: V(-.12, .86, .56).normalize(), w: 330, h: 262, from: V(-260, 900, 420) }),
      open() { }, close() { waves.forEach(x => { x.k = 0; x.m.visible = false; }); tilt.rotation.x = rx; tilt.rotation.z = 0; }, shape() { },
      down(e) { const h = at(e); if (!h) return; held = true; last = h.f ? h.f.n : -1; hit(h.f, h.d, h.p, h.n); return true; },
      move(e) { const h = at(e); if (held && h?.f && h.f.n !== last) { last = h.f.n; hit(h.f, h.d, h.p, h.n, .66); } return h?.f ? noteName(R.PAN[h.f.n]) : null; },
      up() { held = false; last = -1; },
      type(k) { const n = 'asdfghjkl'.indexOf(k); if (n < 0 || k.length !== 1) return; field(n, .8); return true; },
      tick(dt) { ins.tap = Math.max(0, (ins.tap || 0) - dt * 5); const s = reduce ? 0 : ins.tap * ins.tap * .022; tilt.rotation.x = rx + dip[0] * s; tilt.rotation.z = dip[1] * s; for (const x of waves) if (x.k > 0) { x.k = Math.max(0, x.k - dt * 2.6); x.m.scale.setScalar(x.r * (1.35 - .6 * x.k)); x.m.material.opacity = .75 * x.k * x.k; x.m.visible = x.k > 0; } },
      hint: b => 'Tap the round fields, or slide across them · each one is a note of the track' + (touch ? '' : ' · <kbd>A</kbd> the middle, <span class="k"><kbd>S</kbd>–<kbd>L</kbd></span> round the rim') + ' · ' + b + ' to step back',
    };
  }

  const MAKE = { sax, recorder, triangle, handpan }, made = {};
  function open(kind) {
    const ins = by(kind); if (!ins) return; const S = made[kind] ||= { ins, ...MAKE[kind](ins) }; audio()?.ready(kind);
    ins.obj.updateWorldMatrix(true, true); const { c, n, w: hw, h: hh, from } = S.view(), th = Math.tan(R.fov() * Math.PI / 360), dist = Math.max(hh / th, hw / (th * camera.aspect)) * 1.08;
    on = S; R.light(c.clone().add(from), c); S.open(); R.fly(c.clone().addScaledVector(n, dist), c, 1.1);
  }
  function close(now) { if (!on) return; quiet(); const S = on; S.close(now || reduce); on = null; if (!now) after.add(S); R.unlight(); }
  const after = new Set(); // still on their way back to the wall
  const keys = new Map();
  function key(e, down) { // the same letters as the pianos
    const k = e.key.toLowerCase(); if (!on) return false;
    if (!down) { if (!keys.has(k)) return false; keys.delete(k); lift('k' + k); return true; }
    if (on.type) { if (e.repeat) return 'asdfghjkl'.includes(k); return on.type(k); }
    if (k === 'enter' && !e.target.closest?.('button')) { if (!e.repeat) tune(); return true; }
    const s = TYPE[k]; if (s == null) return false; if (!e.repeat && !keys.has(k)) { stopTune(); keys.set(k, 1); press('k' + k, on.key(s, e.shiftKey)); } return true;
  }
  function up() { on?.up(); }
  function letGo() { on?.up(); keys.clear(); if (held.length && !tuneT) quiet(); }

  /* ---------- the sticks at the drum kit ---------- */
  // They lie on the snare until you sit down; then every hit is a stick coming down where you clicked, left and right in turn
  const kitD = kit.drum, sticks = (kitD.sticks || []).map((m, i) => ({ m, p0: m.position.clone(), q0: m.quaternion.clone(), side: i ? 1 : -1, tip: V(0, 0, 0), butt: V(0, 0, 0), k: 0, t: 9, at: V(0, 0, 0) })); let sit = 0, hand = 1, handAt = 0;
  const a1 = V(0, 0, 0), a2 = V(0, 0, 0), a3 = V(0, 0, 0), T = V(0, 0, 0), B = V(0, 0, 0), q1 = new THREE.Quaternion(), pw = V(0, 0, 0), pq = new THREE.Quaternion();
  const LEN = 206;
  function strikeAt(p) { const now = performance.now(), x = w.copy(p).applyMatrix4(camera.matrixWorldInverse).x; hand = now - handAt < 260 ? 1 - hand : x > 0 ? 1 : 0; handAt = now; const s = sticks[hand]; if (!s) return; s.at.copy(p); s.t = 0; }
  const spot = ins => { ins.obj.updateWorldMatrix(true, false); const h = ins.obj.children.find(c => c.userData.hit) || ins.obj; h.geometry.computeBoundingBox(); return h.localToWorld(V(0, h.geometry.boundingBox.max.y, 0)); };
  let aimed = null;
  function drum(ins, p) { // one hit on anything in the kit
    ins.kick = 1; if (ins.voice != null) { aimed = p; R.hit(ins.voice); aimed = null; } else { audio()?.drum(ins.sound); strikeAt(p || spot(ins)); }
  }
  function voiceHit(v) { if (v) strikeAt(aimed || spot(kitD.list.find(i => i.voice === v))); } // (the bass drum is a foot, not a stick)
  function sticksTick(dt, mode) {
    if (!sticks.length) return; const want = mode === 'drums' ? 1 : 0; if (!want && sit <= 0) return;
    sit = reduce ? want : Math.max(0, Math.min(1, sit + (want ? dt / .5 : -dt / .5))); const k = sit * sit * (3 - 2 * sit);
    camera.matrixWorld.extractBasis(a1, a2, a3); const par = sticks[0].m.parent; par.updateWorldMatrix(true, false); inv.copy(par.matrixWorld).invert(); par.getWorldQuaternion(pq).invert();
    for (const s of sticks) {
      // in your hands: low in the view, the tips over the drums
      T.copy(camera.position).addScaledVector(a3, -660).addScaledVector(a1, s.side * 150).addScaledVector(a2, -250); B.copy(camera.position).addScaledVector(a3, -330).addScaledVector(a1, s.side * 300).addScaledVector(a2, -330);
      s.t += dt; if (s.t < .5) { const u = s.t < .035 ? 1 : Math.max(0, 1 - (s.t - .035) / .34), e = u * u * (3 - 2 * u), up = s.t < .035 ? 0 : Math.sin(Math.min(1, (s.t - .035) / .3) * Math.PI) * 150; T.lerp(s.at, e); T.y += up * (1 - e * .4) * (u > 0 ? 1 : 0); pw.copy(B).sub(T).setLength(LEN * 2); B.copy(T).add(pw); }
      pw.copy(T).sub(B).normalize(); q1.setFromUnitVectors(UP, pw).premultiply(pq); T.addScaledVector(pw, -LEN).applyMatrix4(inv);
      s.m.position.copy(s.p0).lerp(T, k); s.m.quaternion.copy(s.q0).slerp(q1, k);
    }
  }
  const EXTRA = kitD.list.filter(i => i.sound); // 1 to 5: the drums and cymbals the sequencer does not play
  function drumKey(e) { const n = +e.key; if (!(n >= 1 && n <= EXTRA.length) || e.ctrlKey || e.metaKey || e.altKey) return false; if (!e.repeat) drum(EXTRA[n - 1]); return true; }

  return {
    kinds: MAKE, open, close, key, up, letGo, drum, drumKey, voiceHit,
    at: () => on?.ins || null, hint: b => (on ? on.hint(b) : ''),
    down(e) { if (!on) return; try { e.target.setPointerCapture(e.pointerId); } catch (x) { } on.down(e); R.label(e, on.move(e)); },
    move(e) { if (!on) return; const n = on.move(e); R.label(e, n); R.cursor(n ? 'pointer' : ''); },
    tick(dt, mode) { on?.tick(dt); for (const S of after) if (S === on || !S.tick(dt)) after.delete(S); sticksTick(dt, mode); },
  };
};
