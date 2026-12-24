/* Your own sound as a part of the song. In the recording room a click on the microphone counts one bar in and records two bars in
   time with the music. They become part C (or D, E, F: you choose), next to the parts A and B: put it on the bar and it plays
   where it lies. Until then it goes round and round, so you hear it at once; that can be switched on again at any time.
   The microphone is opened only when you ask and closed as soon as the two bars are in. The sound stays in this page: it is not
   sent anywhere, not stored, and not part of the project file.
   window.PulsyncTake(R), R: { P, audio, duck(k, seconds), toast, touch, onState(state), onLevel(k), toBar() } */
window.PulsyncTake = R => {
  const { P, touch } = R, Q = P.seq, STEPS = 32, TAIL = .3, EDGE = .16, COL = '#f4ead2', $ = s => document.querySelector(s);
  const takes = [], PART = 'ABCDEFGH', mod = k => ((k % STEPS) + STEPS) % STEPS, cell = Q.parts; // takes: one for each part, if you have recorded it
  let state = 'idle', at = 2, take = null, rec = null, out = null, muteMusic = false; // state: idle, ask, count, rec, take; at: the part the microphone records; take: what is in it
  const heard = ac => ac.currentTime - (ac.outputLatency || ac.baseLatency || .01); // what reaches the ear now was sent out a moment ago
  const say = (st, msg) => { state = st; if (msg !== undefined) note = msg; R.onState(st); paint(); };
  let note = '';

  /* ---------- playing it: the sequencer calls step() for every step it lays down ---------- */
  function wire(ac) {
    if (out) return; const { band } = P.audio(); out = ac.createGain(); out.connect(band); // (with the music: a shut door muffles it too)
    const n = Math.floor(ac.sampleRate * .8), ir = ac.createBuffer(2, n, ac.sampleRate), wet = ac.createGain(), room = ac.createConvolver(); // a little of the room's own ring
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.4); } room.buffer = ir; wet.gain.value = .1; out.connect(room); room.connect(wet); wet.connect(band);
  }
  // parts: what lies on the bar at this step, as [track, part, how many steps into it]
  const playing = new Map();
  function step(n, t, parts) {
    if (rec && rec.ph == null && Math.abs(t - rec.r0) < .05) rec.ph = n % STEPS;
    const want = new Map(); if (!rec) {
      takes.forEach((T, p) => { if (!T || !T.on) return; if (T.loop) want.set('all' + p, [T, mod(n - T.ph)]); else if (T.once != null) { if (T.once < 0 && n % 16 === 0) T.once = 0; if (T.once >= 0) { want.set('all' + p, [T, T.once]); if (++T.once >= STEPS) T.once = null; } } });
      for (const [track, p, k] of parts || []) { const T = takes[p]; if (T?.on && !want.has('all' + p)) want.set(track, [T, mod(k)]); }
    }
    for (const [key, v] of playing) if (!want.has(key)) { hush(v, t); playing.delete(key); }
    for (const [key, [T, k]] of want) { let v = playing.get(key); if (!v || v.buf !== T.buf || k !== v.k + 1) { if (v) hush(v, t); playing.set(key, v = start(T, t, k, v)); } if (v) v.k = k; }
  }
  function start(T, t, k, was) {
    const ac = P.audio()?.ac; if (!ac) return null; wire(ac); if (!T.out) { T.out = ac.createGain(); T.out.gain.value = T.vol * 1.9; T.out.connect(out); }
    const s = ac.createBufferSource(), g = ac.createGain(), rate = Q.bpm() / T.bpm, off = k * 15 / T.bpm; s.buffer = T.buf; s.playbackRate.value = rate; s.connect(g); g.connect(T.out); s.start(t, off);
    return { s, g, t, T, buf: T.buf, t0: t - off / rate, len: T.buf.duration / rate, was: was?.T === T ? was.t0 : null };
  }
  function hush(v, t) { if (!v) return; const { s, g } = v, a = Math.max(t || 0, P.audio()?.ac.currentTime || 0); g.gain.setValueAtTime(1, a); g.gain.linearRampToValueAtTime(0, a + .006); try { s.stop(a + .01); } catch (e) { } }
  function silence(T) { for (const [key, v] of playing) if (!T || v?.T === T) { hush(v, 0); playing.delete(key); } }
  function stop() { silence(); if (state === 'count' || state === 'rec') cancel('Stopped: the music was paused.'); }
  const level = (T, v) => { T.vol = v; T.out?.gain.setTargetAtTime(v * 1.9, T.out.context.currentTime, .02); };
  // the letters you can record on: C, D, E, F, or the next ones if you have written notes into those
  const free = () => { const l = []; for (let p = 2; p < PART.length && l.length < 4; p++) if (takes[p] || cell.empty(p)) l.push(p); return l; };
  const choose = p => { at = p; take = takes[p] || null; };

  /* ---------- recording ---------- */
  async function listen(ac, stream, on) {
    const from = ac.createMediaStreamSource(stream), end = ac.createGain(); end.gain.value = 0; end.connect(ac.destination); let node;
    if (ac.audioWorklet) try { await ac.audioWorklet.addModule('take-worklet.js'); node = new AudioWorkletNode(ac, 'take', { numberOfOutputs: 1 }); node.port.onmessage = e => on(e.data[0], e.data[1]); } catch (e) { node = null; }
    if (!node) { node = ac.createScriptProcessor(1024, 1, 1); node.onaudioprocess = e => on(e.playbackTime - 1024 / ac.sampleRate, new Float32Array(e.inputBuffer.getChannelData(0))); }
    from.connect(node); node.connect(end);
    return () => { from.disconnect(); node.disconnect(); end.disconnect(); if (node.port) node.port.onmessage = null; else node.onaudioprocess = null; stream.getTracks().forEach(t => t.stop()); };
  }
  async function record() {
    if (state === 'count' || state === 'rec' || state === 'ask') return cancel('');
    const a = R.audio(); if (!a) return R.toast('Sound is not available in this browser', 1800); const ac = a.ac;
    if (!navigator.mediaDevices?.getUserMedia) return say(take ? 'take' : 'idle', 'This browser gives a page no microphone here.');
    say('ask', 'Your browser asks for the microphone. Say yes and the clicks begin.'); let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
    catch (e) { if (state === 'ask') say(take ? 'take' : 'idle', e.name === 'NotFoundError' ? 'I found no microphone on this machine.' : 'No microphone, no take. You can allow it with the small icon beside the address.'); return; }
    if (state !== 'ask') { stream.getTracks().forEach(t => t.stop()); return; } // you left meanwhile
    const lat = stream.getAudioTracks()[0]?.getSettings?.().latency || .01, me = rec = { peaks: new Float32Array(256), bits: [], lvl: 0 };
    me.close = await listen(ac, stream, (t, x) => rec === me && take_in(me, t, x)); if (rec !== me) return me.close();
    // the next bar is counted in with four clicks; the two after it are yours
    Q.create(); const sd = Q.stepDur(), { n, t } = Q.next(); let n0 = Math.ceil(n / 16) * 16, t0 = t + (n0 - n) * sd; while (t0 < ac.currentTime + .22) { n0 += 16; t0 += 16 * sd; }
    Object.assign(me, { ac, sd, bpm: Q.bpm(), t0, r0: t0 + 16 * sd, len: STEPS * sd, late: (ac.outputLatency || ac.baseLatency || .01) + lat + .015 }); // the way out to your ears, the way in, and what the browser itself adds
    for (let i = 0; i < 4; i++) click(ac, t0 + i * 4 * sd, i === 0);
    if (muteMusic) me.duck = setTimeout(() => R.duck(0, .02), Math.max(0, (me.r0 - .09 - ac.currentTime) * 1000));
    say('count', '');
  }
  function click(ac, t, first) { const o = ac.createOscillator(), g = ac.createGain(), { master } = P.audio(); o.type = 'triangle'; o.frequency.setValueAtTime(first ? 1760 : 1320, t); o.frequency.exponentialRampToValueAtTime(first ? 1500 : 1120, t + .03); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.55, t + .002); g.gain.exponentialRampToValueAtTime(.0001, t + .06); o.connect(g); g.connect(master); o.start(t); o.stop(t + .08); (rec.clicks ||= []).push(o); }
  function take_in(me, t, x) {
    let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); me.lvl = Math.max(p, me.lvl * .8); me.max = Math.max(me.max || 0, p); if (me.r0 == null) return;
    const from = me.r0 + me.late, u = (t - from) / me.len; if (t + .03 < from - EDGE) return;
    me.bits.push([t, x]); if (u >= 0 && u < 1) { const i = u * 256 | 0; me.peaks[i] = Math.max(me.peaks[i], p); }
    if (t > from + me.len + TAIL + EDGE) finish(me);
  }
  function release(me) { me.close?.(); clearTimeout(me.duck); R.duck(1, .1); for (const o of me.clicks || []) try { o.stop(); } catch (e) { } rec = null; R.onLevel(0); }
  function cancel(msg) { if (rec) release(rec); say(take ? 'take' : 'idle', msg); }
  function finish(me) {
    release(me); const sr = me.ac.sampleRate, from = me.r0 + me.late - EDGE, x = new Float32Array(Math.ceil((me.len + TAIL + EDGE * 2) * sr));
    for (const [t, b] of me.bits) { const o = Math.round((t - from) * sr); for (let i = Math.max(0, -o); i < b.length && o + i < x.length; i++) x[o + i] = b[i]; }
    const y = polish(x, sr); if (!y) return say(take ? 'take' : 'idle', 'I heard nothing at all. Is the right microphone chosen, and not muted?');
    const laid = cell.used(at); take?.out?.disconnect(); take = takes[at] = { x: y, sr, len: me.len, bpm: me.bpm, ph: me.ph ?? 0, on: true, vol: take?.vol ?? .8, shift: 0, loop: !laid, once: laid ? -1 : null }; cut(me.ac);
    say('take', laid ? `That is the new part ${PART[at]}. It plays where it lies on the bar.` : `That is you: part ${PART[at]}. It goes round until you put it on the bar.`); cell.changed(at);
  }
  // rumble out, the hiss between the sounds held down, and everything brought to a level that sits with the drums
  function polish(x, sr) {
    const w = 2 * Math.PI * 80 / sr, c = Math.cos(w), al = Math.sin(w) / 1.414, a0 = 1 + al, b0 = (1 + c) / 2 / a0, b1 = -(1 + c) / a0, a1 = -2 * c / a0, a2 = (1 - al) / a0, y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
    const F = Math.floor(sr * .01), n = Math.floor(y.length / F), rms = []; for (let k = 0; k < n; k++) { let s = 0; for (let i = k * F; i < (k + 1) * F; i++) s += y[i] * y[i]; rms.push(Math.sqrt(s / F)); }
    const by = [...rms].sort((a, b) => a - b), top = by[n * .97 | 0]; if (!(top > .0006)) return null; const floor = Math.min(by[n * .12 | 0] * 2, top * .05), G = Math.min(60, .3 / top); let g = 0;
    for (let k = 0; k < n; k++) { const to = rms[k] > floor * 2 || rms[k + 1] > floor * 2 || rms[k + 2] > floor * 2 ? 1 : .18; for (let i = k * F; i < (k + 1) * F; i++) { g += (to - g) * (to > g ? .004 : .0004); const v = y[i] * g * G; y[i] = Math.abs(v) < .6 ? v : Math.sign(v) * (.6 + .36 * Math.tanh((Math.abs(v) - .6) / .36)); } }
    return y;
  }
  // exactly two bars; what rings on after the end is laid over the beginning, so the loop has no seam. shift: seconds, to sit earlier or later
  function cut(ac) {
    const { x, sr, len } = take, N = Math.round(len * sr), o = Math.round((EDGE - take.shift) * sr), b = ac.createBuffer(1, N, sr), d = b.getChannelData(0), f = Math.round(.006 * sr), T = Math.round(TAIL * sr);
    for (let i = 0; i < N; i++) d[i] = (x[o + i] || 0) * Math.min(1, i / f); for (let i = 0; i < T; i++) d[i] += (x[o + N + i] || 0) * (1 - i / T) ** 2; for (let i = 0; i < f; i++) d[N - 1 - i] *= .5 + .5 * i / f;
    take.buf = b; take.top = 0; take.peaks = new Float32Array(256); for (let i = 0; i < N; i++) { const k = i * 256 / N | 0, v = Math.abs(d[i]); if (v > take.peaks[k]) take.peaks[k] = v; } silence(take);
  }

  /* ---------- the strip under the microphone, and its row in the control panel ---------- */
  const css = document.createElement('style'); css.textContent = `
#takeBar{position:fixed;left:50%;bottom:66px;transform:translateX(-50%);z-index:4;box-sizing:border-box;width:min(680px,calc(100% - 20px));display:none;gap:10px 14px;grid-template-columns:auto 1fr;align-items:center;padding:12px 16px;border-radius:14px;background:rgba(12,13,17,.9);border:1px solid #33363f;color:#eceef2;font:500 14px Inter,sans-serif}
body.atmic #takeBar{display:grid}
#takeBar button,#takeRow button{font:600 13px Inter,sans-serif}
#takeGo{width:64px;height:64px;border-radius:50%;border:3px solid #eceef2;background:#e5484d;color:#fff;font:800 26px 'Space Grotesk',Inter,sans-serif!important;padding:0;line-height:1;cursor:pointer}
#takeGo.on{background:#17181d;border-color:#e5484d}
#takeBar canvas,#takeRow canvas{display:block;width:100%;height:64px;border-radius:8px;background:#17181d}
#takeCtl{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:space-between;min-height:32px}
#takeCtl .on{display:flex;gap:8px 12px;align-items:center;flex-wrap:wrap}
#takeCtl button{height:30px;padding:0 11px;border-radius:7px;border:1px solid #3a3d46;background:#1b1d23;color:#eceef2;cursor:pointer}
#takeCtl button[aria-pressed=true]{background:#eceef2;color:#0b0c10;border-color:#eceef2}
#takeCtl .seg2{display:flex}#takeCtl .seg2 button:first-child{border-radius:7px 0 0 7px}#takeCtl .seg2 button:last-child{border-radius:0 7px 7px 0;border-left:0}
#takeCtl input{width:88px;accent-color:${COL}}#takeCtl label{display:flex;gap:7px;align-items:center;color:#c3c7d0}
#takeSay{color:#c3c7d0;flex:1 1 220px;text-wrap:pretty}
#takeCtl .seg3{display:flex;gap:4px;align-items:center;color:#c3c7d0}#takeCtl .seg3 button{width:32px;padding:0;position:relative}#takeCtl .seg3 button.has::after{content:'';position:absolute;right:3px;top:3px;width:6px;height:6px;border-radius:50%;background:#e5484d}
#takeCtl button.go{background:${COL};border-color:${COL};color:#17181d}
#takeRow{display:flex;flex-direction:column;align-items:stretch;gap:6px}#takeRow[hidden]{display:none}.tkr{display:flex;align-items:center;gap:8px}.tkr b{color:var(--ink);white-space:nowrap;font-size:13px}.tkr .grab{flex:1 1 150px;min-width:90px;padding:0;border:0;border-radius:8px;background:none;cursor:grab;touch-action:none;position:relative}.tkr .grab:active{cursor:grabbing}.tkr canvas{height:34px;pointer-events:none}.tkr button{white-space:nowrap}.tkr button[aria-pressed=true]{background:var(--ink);color:var(--panel)}
@media(max-width:760px){#takeBar{bottom:78px;padding:10px;gap:8px 10px}#takeGo{width:52px;height:52px}#takeBar canvas{height:52px}}`; document.head.append(css);
  const bar = document.createElement('div'); bar.id = 'takeBar'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Record your own sound');
  bar.innerHTML = `<button type="button" id="takeGo"></button><canvas id="takeCv" aria-hidden="true"></canvas><div id="takeCtl"><span id="takeSay" role="status"></span><span class="on"></span></div>`; document.body.append(bar);
  const go = $('#takeGo'), cv = $('#takeCv'), ctl = $('#takeCtl .on'), txt = $('#takeSay'), row = $('#takeRow');
  go.onclick = () => { record(); go.blur(); };
  const act = { on() { take.on = !take.on; paint(); }, loop() { take.loop = !take.loop; take.once = null; note = take.loop ? 'It goes round all the time now.' : cell.used(at) ? 'It plays only where it lies on the bar.' : `Quiet, until part ${PART[at]} lies on the bar.`; paint(); }, bar() { cell.open(at); R.toBar?.(); }, put() { cell.put(at); }, del() { const T = take; takes[at] = take = null; silence(T); T.out?.disconnect(); cell.changed(at, true); say('idle', 'Gone. The tape is empty again.'); }, early() { nudge(-.01); }, late() { nudge(.01); }, phones() { muteMusic = false; paint(); }, loud() { muteMusic = true; paint(); } };
  const nudge = d => { take.shift = Math.max(-.15, Math.min(.15, take.shift + d)); cut(P.audio().ac); note = Math.abs(take.shift) < .001 ? 'Back where it was recorded.' : `${Math.round(Math.abs(take.shift) * 1000)} ms ${take.shift < 0 ? 'earlier' : 'later'} than recorded.`; paint(); };
  const onAct = e => { const l = e.target.closest('[data-l]'); if (l) { choose(+l.dataset.l); say(take ? 'take' : 'idle', take ? '' : `Part ${PART[at]} is empty: record it.`); $(`#takeCtl [data-l="${at}"]`)?.focus({ preventScroll: true }); return; } const b = e.target.closest('[data-t]'), r = b?.closest('.tkr'), t = b?.dataset.t; if (!b || (state !== 'idle' && state !== 'take')) return; if (r) choose(+r.dataset.p); if (take || t === 'phones' || t === 'loud') { act[t](); if (!r) $(`#takeCtl [data-t=${t}]`)?.focus({ preventScroll: true }); else (row.querySelector(`[data-p="${at}"] [data-t=${t}]`) || $('#stPut'))?.focus({ preventScroll: true }); } };
  bar.addEventListener('click', onAct); row?.addEventListener('click', onAct); bar.addEventListener('input', e => { if (e.target.type === 'range' && take) level(take, +e.target.value); });
  row?.addEventListener('pointerdown', e => { const g = e.target.closest('.grab'); if (g) cell.carry(e, +g.closest('.tkr').dataset.p, g); }); // picked up here, dropped on a track
  const HOW = (touch ? 'Tap' : 'Click') + ' the microphone: four clicks count you in, then two bars are yours.';
  function paint() {
    const busy = state === 'count' || state === 'rec' || state === 'ask'; go.classList.toggle('on', busy); go.setAttribute('aria-label', busy ? 'Stop recording' : take ? 'Record again' : 'Record two bars'); go.title = busy ? 'Stop' : take ? 'Record again (R)' : 'Record (R)'; if (!busy) go.textContent = '';
    txt.textContent = note || (state === 'count' ? 'Get ready…' : state === 'rec' ? 'Recording: this is yours.' : HOW);
    const l = free(); if (!busy && !takes[at] && !l.includes(at) && l.length) choose(l[0]);
    const pick = `<span class="seg3" role="group" aria-label="Which part you record">Part ${l.map(p => `<button type="button" data-l="${p}" class="${takes[p] ? 'has' : ''}" aria-pressed="${p === at}">${PART[p]}</button>`).join('')}</span>`;
    ctl.innerHTML = busy ? '' : pick + (take ? `<button type="button" class="go" data-t="bar">Put it on the bar</button><button type="button" data-t="loop" aria-pressed="${take.loop}" title="On: it goes round all the time. Off: it plays only where it lies on the bar.">Goes round</button><button type="button" data-t="on" aria-pressed="${!take.on}">${take.on ? 'Mute' : 'Muted'}</button><label>Level <input type="range" min="0" max="1.6" step=".02" value="${take.vol}" aria-label="Level of your sound"></label><span class="seg2" title="If your sound sits a little off the beat"><button type="button" data-t="early" aria-label="10 milliseconds earlier">◀ earlier</button><button type="button" data-t="late" aria-label="10 milliseconds later">later ▶</button></span><button type="button" data-t="del">Delete</button>`
      : `<span class="seg2"><button type="button" data-t="phones" aria-pressed="${!muteMusic}">I wear headphones</button><button type="button" data-t="loud" aria-pressed="${muteMusic}" title="The music is silent while you record, so it does not end up in your take">I use speakers</button></span>`);
    if (row) { row.hidden = !takes.some(Boolean); row.innerHTML = takes.map((T, p) => (T ? `<div class="tkr" data-p="${p}"><b>${PART[p]} · you ●</b><button type="button" class="grab" data-t="put" title="Drag it onto a track, or click to put it at the playhead" aria-label="Put part ${PART[p]}, your sound, on the bar at the playhead"><canvas aria-hidden="true"></canvas></button><button type="button" class="ghost" data-t="loop" aria-pressed="${T.loop}" title="On: it goes round all the time. Off: it plays only where it lies on the bar.">Goes round</button><button type="button" class="ghost" data-t="on" aria-pressed="${!T.on}">${T.on ? 'Mute' : 'Muted'}</button><button type="button" class="ghost" data-t="del">Delete</button></div>` : '')).join(''); }
    dirty = 3;
  }
  let dirty = 1, was = false; addEventListener('resize', () => { dirty = 3; });
  function wave(c, peaks, head, live, off = take && !take.on) {
    const r = c.getBoundingClientRect(), k = Math.min(3, devicePixelRatio || 1) * (c === cv ? 1 : Math.max(1, r.width / (c.clientWidth || 1))), w = Math.round(c.clientWidth * k), h = Math.round(c.clientHeight * k); if (!w) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext('2d'); g.clearRect(0, 0, w, h); for (let b = 0; b < 8; b++) { g.fillStyle = b % 2 ? '#1b1d23' : '#20222a'; g.fillRect(b * w / 8, 0, w / 8, h); } g.fillStyle = '#4a4e59'; g.fillRect(w / 2 - k, 0, 2 * k, h);
    if (peaks) { g.fillStyle = off && !live ? '#7d7868' : live ? '#ff6b6b' : COL; const m = live ? .35 / Math.max(.02, live) : .5 / .62; for (let i = 0; i < 256; i++) if (peaks[i]) { const a = Math.max(k, Math.min(1, peaks[i] * m * 2) * h * .46); g.fillRect(i * w / 256, h / 2 - a, Math.max(1, w / 256 - .4 * k), a * 2); } }
    if (head != null) { g.fillStyle = '#fff'; g.fillRect(head * w - k, 0, 2 * k, h); }
  }
  // every frame: the count, the beat, the line that runs along, the microphone's own light
  const line = (T, ac) => { let v = null; for (const q of playing.values()) if (q?.T === T) { v = q; break; } if (!v) return null; const t = heard(ac), h = (t - (t < v.t && v.was != null ? v.was : v.t0)) / v.len; return h >= 0 && h <= 1 ? h : null; };
  function tick() {
    const ac = state === 'idle' && !playing.size ? null : P.audio()?.ac; let head = null, peaks = take?.peaks, lv = 0;
    if (rec?.r0 != null) {
      const t = heard(ac), beat = Math.floor((t - rec.t0) / rec.sd / 4), txtN = beat < 0 ? '…' : beat < 4 ? String(beat + 1) : String(8 - Math.min(7, beat - 4)); if (go.textContent !== txtN) go.textContent = txtN;
      if (state === 'count' && t >= rec.r0 - .02) say('rec', ''); if (Q.bpm() !== rec.bpm) cancel('The tempo changed, so I stopped.');
      peaks = rec?.peaks; head = t >= (rec?.r0 ?? 1e9) ? Math.min(1, (t - rec.r0) / rec.len) : null; lv = rec?.max || .02; R.onLevel(rec ? Math.min(1, rec.lvl * 6) : 0); dirty = 2;
    } else if (playing.size && ac) { head = take && line(take, ac); R.onLevel(head == null ? 0 : take.peaks[Math.min(255, head * 256 | 0)] * .9); dirty = 2;
    } else if (state === 'take') R.onLevel(0);
    const open = document.body.classList.contains('atmic'); if (open !== was) { was = open; dirty = 3; } if (!dirty) return; dirty--; if (open) wave(cv, peaks, head, lv); if (row && !row.hidden && document.body.classList.contains('dockon')) for (const r of row.children) { const T = takes[+r.dataset.p]; if (T) wave(r.querySelector('canvas'), T.peaks, rec || !ac ? null : line(T, ac), 0, !T.on); }
  }
  paint();
  return { step, stop, record, cancel, tick, busy: () => state === 'count' || state === 'rec' || state === 'ask', state: () => state, get: () => take, act, part: p => takes[p], /** it lies on the bar now: no need to go round any more */ laid(p) { const T = takes[p]; if (!T?.loop) return false; T.loop = false; T.once = null; if (p === at) note = 'It plays where it lies on the bar.'; paint(); return true; }, refresh: paint, /* for checks */ polish, rec: () => rec, playing, choose };
};
