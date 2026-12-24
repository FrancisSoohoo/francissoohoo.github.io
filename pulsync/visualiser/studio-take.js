/* Your own sound as a part of the song. In the recording room a click on the microphone counts one bar in and then records, in time
   with the music, until you click again: there is no limit. What you sang becomes part C (or D, E, F: you choose), next to the
   parts A and B and as many bars long as you went on. Put it in the song and it plays where it lies. Until then it goes round and
   round, so you hear it at once; that can be switched on again at any time.
   The microphone is opened only when you ask and closed as soon as you stop. The sound stays in this page: it is not sent anywhere,
   not stored, and not part of the project file.
   window.PulsyncTake(R), R: { P, audio, duck(k, seconds), toast, touch, onState(state), onLevel(k), toBar() } */
window.PulsyncTake = R => {
  const { P, touch } = R, Q = P.seq, TAIL = .3, EDGE = .16, PB = 64, COL = '#f4ead2', $ = s => document.querySelector(s); // PB: how many lines of the picture there are to a bar
  const takes = [], PART = 'ABCDEFGH', mod = (k, n) => ((k % n) + n) % n, cell = Q.parts; // takes: one for each part, if you have recorded it
  let state = 'idle', at = 2, take = null, rec = null, out = null, muteMusic = false, adjust = false; // state: idle, ask, count, rec, save, take; at: the part the microphone records; take: what is in it
  const heard = ac => ac.currentTime - (ac.outputLatency || ac.baseLatency || .01); // what reaches the ear now was sent out a moment ago
  const say = (st, msg) => { state = st; if (msg !== undefined) note = msg; R.onState(st); paint(); }, busy = () => state === 'count' || state === 'rec' || state === 'ask' || state === 'save';
  const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, bars = n => `${n} bar${n === 1 ? '' : 's'}`;
  let note = '';

  /* ---------- playing it: the sequencer calls step() for every step it lays down ---------- */
  function wire(ac) {
    if (out) return; const { band } = P.audio(); out = ac.createGain(); out.connect(band); // (with the music: a shut door muffles it too)
    const n = Math.floor(ac.sampleRate * .8), ir = ac.createBuffer(2, n, ac.sampleRate), wet = ac.createGain(), room = ac.createConvolver(); // a little of the room's own ring
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.4); } room.buffer = ir; wet.gain.value = .1; out.connect(room); room.connect(wet); wet.connect(band);
  }
  // parts: what lies on the bar at this step, as [track, part, how many steps into it (null: it goes round by itself)]
  const playing = new Map();
  function step(n, t, parts) {
    const want = new Map(); if (!rec) {
      // one that goes round keeps its own count, so that a loop in the song does not cut it short; it always begins on a bar
      const round = (key, T) => { const v = playing.get(key), n16 = mod(n, 16); if (!v && n16 && T.fresh) return; T.fresh = false; let k = v && v.T === T ? mod(v.k + 1, T.steps) : n16; if (k % 16 !== n16) k = mod(k - k % 16 + n16, T.steps); want.set(key, [T, k]); };
      takes.forEach((T, p) => { if (!T || !T.on) return; if (T.loop) round('all' + p, T); else if (T.once != null) { if (T.once < 0 && n % 16 === 0) T.once = 0; if (T.once >= 0) { want.set('all' + p, [T, T.once]); if (++T.once >= T.steps) T.once = null; } } });
      for (const [track, p, k] of parts || []) { const T = takes[p]; if (T?.on && !want.has('all' + p)) k == null ? round(track, T) : want.set(track, [T, mod(k, T.steps)]); }
    }
    for (const [key, v] of playing) if (!want.has(key)) { hush(v, t); playing.delete(key); }
    for (const [key, [T, k]] of want) { let v = playing.get(key); if (!v || v.T !== T || k !== v.k + 1 || v.bpm !== Q.bpm() || v.shift !== T.shift) { if (v) hush(v, t); playing.set(key, v = start(T, t, k, v)); } if (v) v.k = k; }
  }
  function start(T, t, k, was) {
    const ac = P.audio()?.ac; if (!ac) return null; wire(ac); if (!T.out) { T.out = ac.createGain(); T.out.gain.value = T.vol * 1.9; T.out.connect(out); }
    const s = ac.createBufferSource(), g = ac.createGain(), bpm = Q.bpm(), rate = bpm / T.bpm, off = EDGE - T.shift + k * 15 / T.bpm; s.buffer = T.buf; s.playbackRate.value = rate; s.connect(g); g.connect(T.out); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .005); s.start(t, off);
    return { s, g, t, T, bpm, shift: T.shift, t0: t - k * 15 / bpm, len: T.steps * 15 / bpm, was: was?.T === T ? was.t0 : null };
  }
  // at its very end it rings out over the beginning, so there is no seam; anywhere else it stops at once
  function hush(v, t) { if (!v) return; const { s, g } = v, a = Math.max(t || 0, P.audio()?.ac.currentTime || 0), d = t && v.k === v.T.steps - 1 ? TAIL : .008; g.gain.cancelScheduledValues(a); g.gain.setValueAtTime(1, a); g.gain.linearRampToValueAtTime(0, a + d); try { s.stop(a + d + .01); } catch (e) { } }
  function silence(T) { for (const [key, v] of playing) if (!T || v?.T === T) { hush(v, 0); playing.delete(key); } }
  function stop() { silence(); if (state === 'rec') finish('The music stopped, so I stopped too.'); else if (state === 'count') cancel('Stopped: the music was paused.'); }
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
    if (state === 'rec') return finish(''); if (state === 'save') return; if (busy()) return cancel('');
    const a = R.audio(); if (!a) return R.toast('Sound is not available in this browser', 1800); const ac = a.ac;
    if (!navigator.mediaDevices?.getUserMedia) return say(take ? 'take' : 'idle', 'This browser gives a page no microphone here.');
    say('ask', 'Your browser asks for the microphone. Say yes and the clicks begin.'); let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
    catch (e) { if (state === 'ask') say(take ? 'take' : 'idle', e.name === 'NotFoundError' ? 'I found no microphone on this machine.' : 'No microphone, no recording. You can allow it with the small icon beside the address.'); return; }
    if (state !== 'ask') { stream.getTracks().forEach(t => t.stop()); return; } // you left meanwhile
    const lat = stream.getAudioTracks()[0]?.getSettings?.().latency || .01, me = rec = { peaks: [], bits: [], rms: [], lvl: 0, f: [0, 0, 0, 0], e: 0, ne: 0 };
    me.close = await listen(ac, stream, (t, x) => rec === me && take_in(me, t, x)); if (rec !== me) return me.close();
    // the next bar is counted in with four clicks; what comes after it is yours
    Q.create(); const sd = Q.stepDur(), { n, t } = Q.next(); let n0 = Math.ceil(n / 16) * 16, t0 = t + (n0 - n) * sd; while (t0 < ac.currentTime + .22) { n0 += 16; t0 += 16 * sd; }
    const w = 2 * Math.PI * 80 / ac.sampleRate, c = Math.cos(w), al = Math.sin(w) / 1.414, a0 = 1 + al; me.hp = [(1 + c) / 2 / a0, -(1 + c) / a0, -2 * c / a0, (1 - al) / a0];
    Object.assign(me, { ac, sd, bar: 16 * sd, bpm: Q.bpm(), t0, r0: t0 + 16 * sd, song: Q.barAt(n0 + 16), F: Math.floor(ac.sampleRate * .01), late: (ac.outputLatency || ac.baseLatency || .01) + lat + .015 }); // the way out to your ears, the way in, and what the browser itself adds
    for (let i = 0; i < 4; i++) click(ac, t0 + i * 4 * sd, i === 0);
    if (muteMusic) me.duck = setTimeout(() => R.duck(0, .02), Math.max(0, (me.r0 - .09 - ac.currentTime) * 1000));
    say('count', '');
  }
  function click(ac, t, first) { const o = ac.createOscillator(), g = ac.createGain(), { master } = P.audio(); o.type = 'triangle'; o.frequency.setValueAtTime(first ? 1760 : 1320, t); o.frequency.exponentialRampToValueAtTime(first ? 1500 : 1120, t + .03); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.55, t + .002); g.gain.exponentialRampToValueAtTime(.0001, t + .06); o.connect(g); g.connect(master); o.start(t); o.stop(t + .08); (rec.clicks ||= []).push(o); }
  // one small piece from the microphone: the rumble is taken out, its loudness noted every hundredth of a second, and it is put with the others
  function take_in(me, t, x) {
    let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); me.lvl = Math.max(p, me.lvl * .8); me.max = Math.max(me.max || 0, p); if (me.r0 == null) return;
    const from = me.r0 + me.late; if (t + .03 < from - EDGE) return;
    const [b0, b1, a1, a2] = me.hp; let [x1, x2, y1, y2] = me.f, { e, ne } = me; me.i0 ??= Math.round((t - from + EDGE) * me.ac.sampleRate);
    for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; x[i] = v; e += v * v; if (++ne === me.F) { me.rms.push(Math.sqrt(e / ne)); e = ne = 0; } }
    me.f = [x1, x2, y1, y2]; me.e = e; me.ne = ne; me.bits.push(x);
    const u = (t - from) / me.bar; if (u >= 0) { const i = u * PB | 0; while (me.peaks.length <= i) me.peaks.push(0); me.peaks[i] = Math.max(me.peaks[i], p); me.u = u; }
  }
  function release(me) { me.close?.(); clearTimeout(me.duck); R.duck(1, .1); for (const o of me.clicks || []) try { o.stop(); } catch (e) { } rec = null; R.onLevel(0); }
  function cancel(msg) { if (state === 'rec') return finish(msg); if (state === 'save') return; if (rec) release(rec); say(take ? 'take' : 'idle', msg); }
  // done. It is made up to whole bars; a little way into a new bar still belongs to the one before
  async function finish(msg) {
    const me = rec, p = at, sr = me.ac.sampleRate; release(me); const u = me.u || 0; if (u < .06) return say(take ? 'take' : 'idle', 'That was too short. Click again when you have sung something.');
    const n = Math.max(1, Math.ceil(u - .25)), by = Float32Array.from(me.rms).sort(), top = by[by.length * .97 | 0]; if (!(top > .0006)) return say(take ? 'take' : 'idle', 'I heard nothing at all. Is the right microphone chosen, and not muted?');
    const floor = Math.min(by[by.length * .12 | 0] * 2, top * .05), G = Math.min(60, .3 / top), N = Math.ceil((EDGE * 2 + n * me.bar + TAIL) * sr), peaks = new Float32Array(n * PB); let buf;
    try { buf = me.ac.createBuffer(1, N, sr); } catch (e) { return say(take ? 'take' : 'idle', 'That was longer than this browser has room for.'); }
    say('save', 'One moment…'); const d = buf.getChannelData(0), F = me.F, rms = me.rms, big = floor * 2; let g = 0, o = me.i0, j = 0, t = performance.now(), end = 0;
    // the hiss between the sounds held down, and everything brought to a level that sits with the drums; in slices, so that nothing stands still
    for (let b = 0; b < me.bits.length; b++) {
      const x = me.bits[b]; me.bits[b] = null; for (let i = 0; i < x.length; i++, j++, o++) { const k = j / F | 0, to = rms[k] > big || rms[k + 1] > big || rms[k + 2] > big ? 1 : .18; g += (to - g) * (to > g ? .004 : .0004); if (o < 0 || o >= N) continue; let v = x[i] * g * G; const a = Math.abs(v); if (a >= .6) v = Math.sign(v) * (.6 + .36 * Math.tanh((a - .6) / .36)); d[o] = v; const q = ((o / sr - EDGE) / me.bar * PB) | 0; if (q >= 0 && q < peaks.length && a > peaks[q]) peaks[q] = Math.min(1, a); end = o; }
      if ((b & 31) === 0 && performance.now() - t > 7) { await new Promise(r => setTimeout(r, 0)); t = performance.now(); }
    }
    for (let i = 0, m = Math.min(end, sr * .012 | 0); i < m; i++) d[end - i] *= i / m; // (where you clicked: no crack)
    const laid = cell.used(p), old = takes[p]; if (old) { silence(old); old.out?.disconnect(); } let mx = .05; for (const v of peaks) if (v > mx) mx = v;
    const T = takes[p] = { buf, peaks, top: mx, bars: n, steps: n * 16, sec: n * me.bar, bpm: me.bpm, song: me.song, on: true, vol: old?.vol ?? .8, shift: 0, fresh: true, loop: !laid, once: laid ? -1 : null }; at = p; take = T;
    say('take', (msg ? msg + ' ' : '') + (laid ? `That is the new part ${PART[p]}, ${bars(n)}. It plays where it lies in the song.` : `That is you: part ${PART[p]}, ${bars(n)}. It goes round until you put it in the song.`)); cell.changed(p); R.onTake?.(p);
  }

  /* ---------- the strip under the microphone, and its row in the control panel ---------- */
  const css = document.createElement('style'); css.textContent = `
#takeBar{position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:4;box-sizing:border-box;width:min(900px,calc(100% - 20px));display:none;gap:8px 16px;grid-template-columns:auto minmax(0,1fr);align-items:center;padding:12px 16px;border-radius:14px;background:rgba(12,13,17,.92);border:1px solid #33363f;color:#eceef2;font:500 15px Inter,sans-serif}
body.atmic #takeBar{display:grid}body.atmic #roomHint{display:none}
@media(min-width:761px){body.atmic #takeBar{left:calc(50% - 118px);width:min(900px,calc(100% - 262px))}body.atmic.inbooth #boothBar{top:auto!important;bottom:12px}}
#takeBar button,#takeRow button{font:600 14px Inter,sans-serif}
#takeGo{width:72px;height:72px;border-radius:50%;border:3px solid #eceef2;background:#e5484d;color:#fff;font:800 26px 'Space Grotesk',Inter,sans-serif!important;padding:0;line-height:1;cursor:pointer;position:relative}
#takeGo.on{background:#17181d;border-color:#e5484d}#takeGo.stop::before{content:'';position:absolute;left:50%;top:50%;width:24px;height:24px;margin:-12px;border-radius:4px;background:#e5484d}
#takeBar canvas,#takeRow canvas{display:block;width:100%;height:52px;border-radius:8px;background:#17181d}
#takeMid{display:grid;gap:7px}#takeSay{color:#dfe2e9;text-wrap:pretty;min-height:1.4em}#takeSay b{font-variant-numeric:tabular-nums}
#takeCtl{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center}#takeCtl:empty{display:none}
#takeCtl button{height:34px;padding:0 13px;border-radius:8px;border:1px solid #3a3d46;background:#1b1d23;color:#eceef2;cursor:pointer}
#takeCtl button[aria-pressed=true],#takeCtl button[aria-expanded=true]{background:#eceef2;color:#0b0c10;border-color:#eceef2}
#takeCtl .seg2{display:flex}#takeCtl .seg2 button:first-child{border-radius:8px 0 0 8px}#takeCtl .seg2 button:last-child{border-radius:0 8px 8px 0;border-left:0}
#takeCtl input{width:120px;accent-color:${COL}}#takeCtl label{display:flex;gap:7px;align-items:center;color:#c3c7d0}#takeCtl .gap{flex:1 1 0}
#takeCtl .seg3{display:flex;gap:4px;align-items:center;color:#c3c7d0;margin-right:6px}#takeCtl .seg3 button{width:36px;padding:0;position:relative}#takeCtl .seg3 button.has::after{content:'';position:absolute;right:4px;top:4px;width:6px;height:6px;border-radius:50%;background:#e5484d}
#takeCtl button.go,#takeRow button.go{background:${COL};border-color:${COL};color:#17181d}
#takeRow{display:flex;flex-direction:column;align-items:stretch;gap:6px}#takeRow[hidden]{display:none}.tkr{display:flex;align-items:center;gap:8px}.tkr b{color:var(--ink);white-space:nowrap;font-size:14px}.tkr small{white-space:nowrap;font-size:13px;font-variant-numeric:tabular-nums}.tkr .grab{flex:1 1 150px;min-width:90px;padding:0;border:0;border-radius:8px;background:none;cursor:grab;touch-action:none;position:relative}.tkr .grab:active{cursor:grabbing}.tkr canvas{height:36px;pointer-events:none}.tkr button{white-space:nowrap}.tkr button[aria-pressed=true]{background:var(--ink);color:var(--panel)}
@media(max-height:480px){#takeBar{padding:8px 10px;gap:6px 10px;font-size:13px}#takeGo{width:50px;height:50px;font-size:20px!important}#takeBar canvas{height:28px}#takeMid{gap:3px}#takeBar button:not(#takeGo){height:30px;padding:0 9px;font-size:13px}#takeCtl .seg3 button{width:30px!important;padding:0!important}#takeCtl{gap:6px 8px}}
@media(max-width:760px){#takeBar{padding:10px;gap:8px 10px}#takeGo{width:58px;height:58px}#takeBar canvas{height:42px}.tkr{flex-wrap:wrap}.tkr .grab{flex-basis:100%;order:9}}`; document.head.append(css);
  const bar = document.createElement('div'); bar.id = 'takeBar'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Record your own sound');
  bar.innerHTML = `<button type="button" id="takeGo"></button><div id="takeMid"><canvas id="takeCv" aria-hidden="true"></canvas><span id="takeSay" role="status"></span></div><div id="takeCtl"></div>`; document.body.append(bar);
  const go = $('#takeGo'), cv = $('#takeCv'), ctl = $('#takeCtl'), txt = $('#takeSay'), row = $('#takeRow');
  go.onclick = () => { record(); go.blur(); };
  const act = { on() { take.on = !take.on; if (!take.on) silence(take); paint(); cell.changed(at); }, loop() { take.loop = !take.loop; take.once = null; take.fresh = true; note = take.loop ? 'It goes round all the time now.' : cell.used(at) ? 'It plays only where it lies in the song.' : `Quiet, until part ${PART[at]} lies in the song.`; paint(); }, bar() { put(at); R.toBar?.(); }, put() { put(at); }, del() { const T = take; takes[at] = take = null; silence(T); T.out?.disconnect(); cell.changed(at, true); say('idle', 'Gone. The tape is empty again.'); }, early() { nudge(-.01); }, late() { nudge(.01); }, phones() { muteMusic = false; paint(); }, loud() { muteMusic = true; paint(); }, more() { adjust = !adjust; paint(); } };
  const put = p => cell.put(p, takes[p]?.song ?? undefined); // (where you sang it, if the song was playing)
  const nudge = d => { take.shift = Math.round(Math.max(-.15, Math.min(.15, take.shift + d)) * 100) / 100; note = !take.shift ? 'Back where it was recorded.' : `${Math.round(Math.abs(take.shift) * 1000)} ms ${take.shift < 0 ? 'earlier' : 'later'} than recorded.`; paint(); };
  const onAct = e => { const l = e.target.closest('[data-l]'); if (l) { choose(+l.dataset.l); say(take ? 'take' : 'idle', take ? '' : `Part ${PART[at]} is empty: record it.`); $(`#takeCtl [data-l="${at}"]`)?.focus({ preventScroll: true }); return; } const b = e.target.closest('[data-t]'), r = b?.closest('.tkr'), t = b?.dataset.t; if (!b || busy()) return; if (r) choose(+r.dataset.p); if (take || t === 'phones' || t === 'loud') { act[t](); if (!r) $(`#takeCtl [data-t=${t}]`)?.focus({ preventScroll: true }); else row.querySelector(`[data-p="${at}"] [data-t=${t}]`)?.focus({ preventScroll: true }); } };
  bar.addEventListener('click', onAct); row?.addEventListener('click', onAct); bar.addEventListener('input', e => { if (e.target.type === 'range' && take) level(take, +e.target.value); }); row?.addEventListener('input', e => { const T = takes[+e.target.closest('.tkr')?.dataset.p]; if (T && e.target.type === 'range') level(T, +e.target.value); });
  row?.addEventListener('pointerdown', e => { const g = e.target.closest('.grab'); if (g) cell.carry(e, +g.closest('.tkr').dataset.p, g); }); // picked up here, dropped on a track
  const HOW = (touch ? 'Tap' : 'Click') + ` the red button or the microphone. Four clicks count you in, then it records until you ${touch ? 'tap' : 'click'} again, as long as you like.`;
  const slider = T => `<input type="range" min="0" max="1.6" step=".02" value="${T.vol}" aria-label="Level of your sound">`, rounds = T => `<button type="button" class="ghost" data-t="loop" aria-pressed="${T.loop}" title="On: it goes round all the time. Off: it plays only where it lies in the song.">Goes round</button>`, mute = T => `<button type="button" class="ghost" data-t="on" aria-pressed="${!T.on}">${T.on ? 'Mute' : 'Muted'}</button>`;
  function paint() {
    const b = busy(); go.classList.toggle('on', b); go.classList.toggle('stop', state === 'rec'); go.setAttribute('aria-label', state === 'rec' ? 'Stop: that is it' : b ? 'Cancel' : take ? 'Record again' : 'Record'); go.title = (state === 'rec' ? 'Stop' : b ? 'Cancel' : take ? 'Record again' : 'Record') + ' (R)'; if (!b || state === 'rec') go.textContent = '';
    txt.textContent = note || (state === 'count' ? 'Get ready…' : HOW);
    const l = free(); if (!b && !takes[at] && !l.includes(at) && l.length) choose(l[0]);
    const pick = `<span class="seg3" role="group" aria-label="Which part you record">Part ${l.map(p => `<button type="button" data-l="${p}" class="${takes[p] ? 'has' : ''}" aria-pressed="${p === at}">${PART[p]}</button>`).join('')}</span>`;
    ctl.innerHTML = b ? '' : pick + (take ? `<button type="button" class="go" data-t="bar">Put it in the song</button>${rounds(take)}<button type="button" data-t="more" aria-expanded="${adjust}">Adjust</button><span class="gap"></span><button type="button" data-t="del">Delete</button>` + (adjust ? `<span style="flex-basis:100%;height:0"></span><label>Level ${slider(take)}</label><span class="seg2" title="If your sound sits a little off the beat"><button type="button" data-t="early" aria-label="10 milliseconds earlier">◀ earlier</button><button type="button" data-t="late" aria-label="10 milliseconds later">later ▶</button></span>${mute(take)}` : '')
      : `<span class="seg2"><button type="button" data-t="phones" aria-pressed="${!muteMusic}">I wear headphones</button><button type="button" data-t="loud" aria-pressed="${muteMusic}" title="The music is silent while you record, so it does not end up in your recording">I use speakers</button></span>`);
    if (row) { row.hidden = !takes.some(Boolean); row.innerHTML = takes.map((T, p) => (T ? `<div class="tkr" data-p="${p}"><b>${PART[p]} · you</b><small>${clock(T.sec)} · ${bars(T.bars)}</small><button type="button" class="grab" data-t="put" title="Drag it onto a track, or click to put it in" aria-label="Put part ${PART[p]}, your sound, in the song"><canvas aria-hidden="true"></canvas></button><button type="button" class="ghost go" data-t="put">Put it in the song</button>${rounds(T)}${mute(T)}${slider(T)}<button type="button" class="ghost" data-t="del">Delete</button></div>` : '')).join(''); }
    dirty = 3;
  }
  let dirty = 1, was = false; addEventListener('resize', () => { dirty = 3; });
  // n: how many bars the picture shows; from: which one it begins with
  function wave(c, peaks, head, live, off, n, from = 0) {
    const r = c.getBoundingClientRect(), k = Math.min(3, devicePixelRatio || 1) * (c === cv ? 1 : Math.max(1, r.width / (c.clientWidth || 1))), w = Math.round(c.clientWidth * k), h = Math.round(c.clientHeight * k); if (!w) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext('2d'), by = n > 64 ? 8 : n > 16 ? 4 : 1; g.clearRect(0, 0, w, h); for (let b = 0; b < n; b += by) { g.fillStyle = (from + b) / by % 2 ? '#1b1d23' : '#22242c'; g.fillRect(b * w / n, 0, by * w / n + 1, h); }
    if (peaks) { const N = n * PB, at0 = from * PB, one = Math.max(1, Math.round(1.5 * k * N / w)); g.fillStyle = off && !live ? '#7d7868' : live ? '#ff6b6b' : COL; const m = live ? .46 / Math.max(.02, live) : .8; for (let i = 0; i < N; i += one) { let p = 0; for (let j = 0; j < one; j++) p = Math.max(p, peaks[at0 + i + j] || 0); if (p) { const a = Math.max(k, Math.min(1, p * m * (live ? 2 : 1)) * h * .46); g.fillRect(i * w / N, h / 2 - a, Math.max(1, one * w / N - .4 * k), a * 2); } } }
    if (head != null) { g.fillStyle = '#fff'; g.fillRect(head * w - k, 0, 2 * k, h); }
  }
  // every frame: the count, the beat, the line that runs along, the microphone's own light
  const line = (T, ac) => { let v = null; for (const q of playing.values()) if (q?.T === T) { v = q; break; } if (!v) return null; const t = heard(ac), h = (t - (t < v.t && v.was != null ? v.was : v.t0)) / v.len; return h >= 0 && h <= 1 ? h : null; };
  let short = ''; // what the button on the screen says
  function tick() {
    const ac = state === 'idle' && !playing.size ? null : P.audio()?.ac; let head = null, peaks = take?.peaks, lv = 0, n = take?.bars || 8, from = 0; short = state === 'ask' ? 'Allow the microphone…' : state === 'save' ? 'One moment…' : '';
    if (rec?.r0 != null) {
      const t = heard(ac), beat = Math.floor((t - rec.t0) / rec.sd / 4); if (state === 'count') { const c = beat < 0 ? '…' : String(Math.min(4, beat + 1)); short = beat < 0 ? 'Get ready…' : c; if (go.textContent !== c) go.textContent = c; }
      if (state === 'count' && t >= rec.r0 - .02) say('rec', ''); if (Q.bpm() !== rec.bpm) cancel('The tempo changed, so I stopped.');
      if (rec) { const s = Math.max(0, t - rec.r0), b = Math.floor(s / rec.bar); peaks = rec.peaks; n = 8; from = Math.max(0, b - 6); if (state === 'rec') { short = `Stop · ${clock(s)}`; const x = `Recording · ${clock(s)} · bar ${b + 1} · ${touch ? 'tap' : 'click'} again to stop`; if (txt.textContent !== x) txt.textContent = x; } head = t >= rec.r0 ? (s / rec.bar - from) / n : null; lv = rec.max || .02; R.onLevel(Math.min(1, rec.lvl * 6)); } dirty = 2;
    } else if (playing.size && ac) { head = take && line(take, ac); R.onLevel(head == null ? 0 : take.peaks[Math.min(take.peaks.length - 1, head * take.peaks.length | 0)] * .9); dirty = 2;
    } else if (state === 'take') R.onLevel(0);
    const open = document.body.classList.contains('atmic'); if (open !== was) { was = open; dirty = 3; } if (!dirty) return; dirty--; if (open) wave(cv, peaks, head, lv, take && !take.on, n, from); if (row?.clientWidth && !row.hidden && document.body.classList.contains('dockon')) for (const r of row.children) { const T = takes[+r.dataset.p]; if (T) wave(r.querySelector('canvas'), T.peaks, rec || !ac ? null : line(T, ac), 0, !T.on, T.bars); }
  }
  paint();
  return { step, stop, record, cancel, tick, busy, state: () => state, short: () => short, get: () => take, act, part: p => takes[p], /** it lies in the song now: no need to go round any more */ laid(p) { const T = takes[p]; if (!T?.loop) return false; T.loop = false; T.once = null; if (p === at) note = 'It plays where it lies in the song.'; paint(); return true; }, refresh: paint, /* for checks */ rec: () => rec, playing, choose };
};
