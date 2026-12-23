/* Your own sound on the track. In the recording room a click on the microphone counts one bar in and records two bars in time
   with the music; from then on they play along as a fifth part beside the four drums.
   The microphone is opened only when you ask and closed as soon as the two bars are in. The sound stays in this page: it is not
   sent anywhere, not stored, and not part of the project file.
   window.PulsyncTake(R), R: { P, audio, duck(k, seconds), toast, touch, onState(state), onLevel(k) } */
window.PulsyncTake = R => {
  const { P, touch } = R, Q = P.seq, STEPS = 32, TAIL = .3, EDGE = .16, COL = '#f4ead2', $ = s => document.querySelector(s);
  let state = 'idle', take = null, rec = null, out = null, src = null, last = -9, muteMusic = false; // state: idle, ask, count, rec, take
  const heard = ac => ac.currentTime - (ac.outputLatency || ac.baseLatency || .01); // what reaches the ear now was sent out a moment ago
  const say = (st, msg) => { state = st; if (msg !== undefined) note = msg; R.onState(st); paint(); };
  let note = '';

  /* ---------- playing it: the sequencer calls step() for every step it lays down ---------- */
  function wire(ac) {
    if (out) return; const { band } = P.audio(); out = ac.createGain(); out.connect(band); // (with the music: a shut door muffles it too)
    const n = Math.floor(ac.sampleRate * .8), ir = ac.createBuffer(2, n, ac.sampleRate), wet = ac.createGain(), room = ac.createConvolver(); // a little of the room's own ring
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.4); } room.buffer = ir; wet.gain.value = .1; out.connect(room); room.connect(wet); wet.connect(band);
  }
  function step(n, t) {
    if (rec && rec.ph == null && Math.abs(t - rec.r0) < .05) rec.ph = n % STEPS;
    if (!take || !take.on || rec) { hush(t); last = -9; return; }
    const k = ((n - take.ph) % STEPS + STEPS) % STEPS; if (k === 0 || n !== last + 1 || !src) start(t, k); last = n;
  }
  function start(t, k) {
    const ac = P.audio()?.ac; if (!ac) return; wire(ac); hush(t);
    const s = ac.createBufferSource(), g = ac.createGain(), rate = Q.bpm() / take.bpm, off = k * 15 / take.bpm; s.buffer = take.buf; s.playbackRate.value = rate; s.connect(g); g.connect(out); s.start(t, off);
    src = { s, g, t, t0: t - off / rate, len: take.buf.duration / rate, was: src?.t0 ?? null };
  }
  function hush(t) { if (!src) return; const { s, g } = src, a = Math.max(t || 0, P.audio()?.ac.currentTime || 0); src = null; g.gain.setValueAtTime(1, a); g.gain.linearRampToValueAtTime(0, a + .006); try { s.stop(a + .01); } catch (e) { } }
  function stop() { hush(0); last = -9; if (state === 'count' || state === 'rec') cancel('Stopped: the music was paused.'); }
  const level = v => { if (take) take.vol = v; if (out) out.gain.setTargetAtTime(v * 1.9, out.context.currentTime, .02); };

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
    take = { x: y, sr, len: me.len, bpm: me.bpm, ph: me.ph ?? 0, on: true, vol: take?.vol ?? .8, shift: 0 }; cut(me.ac); wire(me.ac); level(take.vol);
    say('take', 'That is you, on the track.');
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
    take.buf = b; take.peaks = new Float32Array(256); for (let i = 0; i < N; i++) { const k = i * 256 / N | 0, v = Math.abs(d[i]); if (v > take.peaks[k]) take.peaks[k] = v; } hush(0); last = -9;
  }

  /* ---------- the strip under the microphone, and its row in the control panel ---------- */
  const css = document.createElement('style'); css.textContent = `
#takeBar{position:fixed;left:50%;bottom:58px;transform:translateX(-50%);z-index:4;box-sizing:border-box;width:min(680px,calc(100% - 20px));display:none;gap:10px 14px;grid-template-columns:auto 1fr;align-items:center;padding:12px 16px;border-radius:14px;background:rgba(12,13,17,.9);border:1px solid #33363f;color:#eceef2;font:500 14px Inter,sans-serif}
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
#takeRow{display:flex;align-items:center;gap:10px;flex-wrap:nowrap}#takeRow[hidden]{display:none}#takeRow b{color:${COL};white-space:nowrap}#takeRow canvas{height:30px;flex:1 1 120px;min-width:80px}#takeRow button{white-space:nowrap}
@media(max-width:760px){#takeBar{bottom:78px;padding:10px;gap:8px 10px}#takeGo{width:52px;height:52px}#takeBar canvas{height:52px}}`; document.head.append(css);
  const bar = document.createElement('div'); bar.id = 'takeBar'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Record your own sound');
  bar.innerHTML = `<button type="button" id="takeGo"></button><canvas id="takeCv" aria-hidden="true"></canvas><div id="takeCtl"><span id="takeSay" role="status"></span><span class="on"></span></div>`; document.body.append(bar);
  const go = $('#takeGo'), cv = $('#takeCv'), ctl = $('#takeCtl .on'), txt = $('#takeSay'), row = $('#takeRow');
  go.onclick = () => { record(); go.blur(); };
  if (row) row.innerHTML = `<b>You ●</b><canvas aria-hidden="true"></canvas><button type="button" class="ghost" data-t="on"></button><button type="button" class="ghost" data-t="del">Delete your sound</button>`;
  const act = { on() { take.on = !take.on; paint(); }, del() { take = null; hush(0); say('idle', 'Gone. The tape is empty again.'); }, early() { nudge(-.01); }, late() { nudge(.01); }, phones() { muteMusic = false; paint(); }, loud() { muteMusic = true; paint(); } };
  const nudge = d => { take.shift = Math.max(-.15, Math.min(.15, take.shift + d)); cut(P.audio().ac); note = Math.abs(take.shift) < .001 ? 'Back where it was recorded.' : `${Math.round(Math.abs(take.shift) * 1000)} ms ${take.shift < 0 ? 'earlier' : 'later'} than recorded.`; paint(); };
  const onAct = e => { const b = e.target.closest('[data-t]'); if (b && (take || b.dataset.t === 'phones' || b.dataset.t === 'loud')) { act[b.dataset.t](); [...document.querySelectorAll(`[data-t=${b.dataset.t}]`)].find(q => q.offsetParent)?.focus({ preventScroll: true }); } };
  bar.addEventListener('click', onAct); row?.addEventListener('click', onAct); bar.addEventListener('input', e => { if (e.target.type === 'range') level(+e.target.value); });
  const HOW = (touch ? 'Tap' : 'Click') + ' the microphone: four clicks count you in, then two bars are yours.';
  function paint() {
    const busy = state === 'count' || state === 'rec' || state === 'ask'; go.classList.toggle('on', busy); go.setAttribute('aria-label', busy ? 'Stop recording' : take ? 'Record again' : 'Record two bars'); go.title = busy ? 'Stop' : take ? 'Record again (R)' : 'Record (R)'; if (!busy) go.textContent = '';
    txt.textContent = note || (state === 'count' ? 'Get ready…' : state === 'rec' ? 'Recording: this is yours.' : HOW);
    ctl.innerHTML = busy ? '' : take ? `<button type="button" data-t="on" aria-pressed="${take.on}">${take.on ? 'On the track' : 'Muted'}</button><label>Level <input type="range" min="0" max="1.6" step=".02" value="${take.vol}" aria-label="Level of your sound"></label><span class="seg2" title="If your sound sits a little off the beat"><button type="button" data-t="early" aria-label="10 milliseconds earlier">◀ earlier</button><button type="button" data-t="late" aria-label="10 milliseconds later">later ▶</button></span><button type="button" data-t="del">Delete</button>`
      : `<span class="seg2"><button type="button" data-t="phones" aria-pressed="${!muteMusic}">I wear headphones</button><button type="button" data-t="loud" aria-pressed="${muteMusic}" title="The music is silent while you record, so it does not end up in your take">I use speakers</button></span>`;
    if (row) { row.hidden = !take; const b = row.querySelector('[data-t=on]'); if (take) { b.textContent = take.on ? 'Mute' : 'Muted'; b.setAttribute('aria-pressed', !take.on); } }
    dirty = 3;
  }
  let dirty = 1, was = false; addEventListener('resize', () => { dirty = 3; });
  function wave(c, peaks, head, live) {
    const r = c.getBoundingClientRect(), k = Math.min(3, devicePixelRatio || 1) * (c === cv ? 1 : Math.max(1, r.width / (c.clientWidth || 1))), w = Math.round(c.clientWidth * k), h = Math.round(c.clientHeight * k); if (!w) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext('2d'); g.clearRect(0, 0, w, h); for (let b = 0; b < 8; b++) { g.fillStyle = b % 2 ? '#1b1d23' : '#20222a'; g.fillRect(b * w / 8, 0, w / 8, h); } g.fillStyle = '#4a4e59'; g.fillRect(w / 2 - k, 0, 2 * k, h);
    if (peaks) { g.fillStyle = take && !take.on && !live ? '#7d7868' : live ? '#ff6b6b' : COL; const m = live ? .35 / Math.max(.02, live) : .5 / .62; for (let i = 0; i < 256; i++) if (peaks[i]) { const a = Math.max(k, Math.min(1, peaks[i] * m * 2) * h * .46); g.fillRect(i * w / 256, h / 2 - a, Math.max(1, w / 256 - .4 * k), a * 2); } }
    if (head != null) { g.fillStyle = '#fff'; g.fillRect(head * w - k, 0, 2 * k, h); }
  }
  // every frame: the count, the beat, the line that runs along, the microphone's own light
  function tick() {
    const ac = state === 'idle' ? null : P.audio()?.ac; let head = null, peaks = take?.peaks, lv = 0;
    if (rec?.r0 != null) {
      const t = heard(ac), beat = Math.floor((t - rec.t0) / rec.sd / 4), txtN = beat < 0 ? '…' : beat < 4 ? String(beat + 1) : String(8 - Math.min(7, beat - 4)); if (go.textContent !== txtN) go.textContent = txtN;
      if (state === 'count' && t >= rec.r0 - .02) say('rec', ''); if (Q.bpm() !== rec.bpm) cancel('The tempo changed, so I stopped.');
      peaks = rec?.peaks; head = t >= (rec?.r0 ?? 1e9) ? Math.min(1, (t - rec.r0) / rec.len) : null; lv = rec?.max || .02; R.onLevel(rec ? Math.min(1, rec.lvl * 6) : 0); dirty = 2;
    } else if (src && ac) {
      const t = heard(ac), t0 = t < src.t && src.was != null ? src.was : src.t0; head = (t - t0) / src.len; if (!(head >= 0 && head <= 1)) head = null; const i = head == null ? -1 : Math.min(255, head * 256 | 0); R.onLevel(i < 0 ? 0 : take.peaks[i] * .9); dirty = 2;
    } else if (state === 'take') R.onLevel(0);
    const open = document.body.classList.contains('atmic'); if (open !== was) { was = open; dirty = 3; } if (!dirty) return; dirty--; if (open) wave(cv, peaks, head, lv); if (row && take && document.body.classList.contains('dockon')) wave(row.querySelector('canvas'), take.peaks, rec ? null : head, 0);
  }
  paint();
  return { step, stop, record, cancel, tick, busy: () => state === 'count' || state === 'rec' || state === 'ask', state: () => state, get: () => take, act, /* for checks */ polish, rec: () => rec, line: () => src };
};
