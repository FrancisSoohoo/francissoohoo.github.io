// Year 2 gate: Enter plays a four-hit cut-scene at PULSYNC's 90 BPM, one hit per voice,
// with the instrument's own samples, then a CRT switch-off into the PULSYNC page.
(() => {
  const BEAT = 60 / 90; // seconds
  const HITS = [
    { word: 'Kick', color: '#e5484d', file: 'Kick.wav', shake: true },
    { word: 'Snare', color: '#f0a20b', file: 'Snare.wav' },
    { word: 'Hi-hat', color: '#12a58a', file: 'HiHat.wav' },
    { word: 'Bass', color: '#8a5cf6', file: 'Bass.wav', shake: true },
  ];
  const AUDIO = '../pulsync/visualiser/audio/';
  const enter = document.getElementById('gate-enter');
  const cut = document.getElementById('cut'), flash = document.getElementById('cut-flash'), word = document.getElementById('cut-word');
  const soundNote = document.getElementById('gate-sound');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  // Share the Year 1 page's volume and mute.
  let vol = 0.55, muted = false;
  try {
    const v = localStorage.getItem('soohoo-volume'); if (v !== null && !isNaN(+v)) vol = Math.max(0, Math.min(100, +v)) / 100;
    muted = localStorage.getItem('soohoo-volume-muted') === '1';
  } catch (e) { /* storage blocked */ }
  if (muted || vol === 0) soundNote.textContent = 'Sound muted · unmute on the Year 1 page';

  let ac = null; const bufs = {};
  const loadSamples = () => {
    if (ac || muted || vol === 0) return;
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    HITS.forEach(h => fetch(AUDIO + h.file).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(d => { bufs[h.file] = d; }).catch(() => {}));
  };
  // Warm up on intent so the first hit lands on time.
  ['pointerenter', 'focus', 'touchstart'].forEach(ev => enter.addEventListener(ev, loadSamples, { once: true, passive: true }));

  const play = (file, t) => {
    const b = bufs[file]; if (!ac || !b) return;
    const s = ac.createBufferSource(), g = ac.createGain();
    g.gain.value = vol; s.buffer = b; s.connect(g).connect(ac.destination); s.start(t);
  };

  let running = false;
  const go = () => { try { sessionStorage.setItem('pulsync-gate', '1'); } catch (e) {} location.href = enter.href; };

  enter.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return; // new tab: no show
    e.preventDefault();
    if (running) return; running = true;
    if (reduce.matches) { location.href = enter.href; return; }
    loadSamples();
    if (ac && ac.state === 'suspended') ac.resume();
    cut.hidden = false;

    const start = () => {
      const t0 = ac ? ac.currentTime + 0.05 : 0;
      HITS.forEach((h, i) => {
        if (ac) play(h.file, t0 + i * BEAT);
        setTimeout(() => {
          cut.classList.remove('hit'); void cut.offsetWidth;
          flash.style.background = h.color; cut.style.setProperty('--c', h.color);
          word.textContent = h.word;
          cut.classList.add('hit');
          if (h.shake) { word.classList.remove('shake'); void word.offsetWidth; word.classList.add('shake'); } else word.classList.remove('shake');
        }, 50 + i * BEAT * 1000);
      });
      setTimeout(() => { cut.classList.remove('hit'); cut.classList.add('off'); }, 50 + 4 * BEAT * 1000);
      setTimeout(go, 50 + 4 * BEAT * 1000 + 720);
    };
    // Give the samples a moment to decode, but never hold the show for long.
    const t = performance.now();
    (function wait() { if (!ac || HITS.every(h => bufs[h.file]) || performance.now() - t > 450) start(); else setTimeout(wait, 30); })();
  });

  // Any key or click during the show skips straight in.
  const skip = () => { if (running && !cut.hidden) go(); };
  cut.addEventListener('click', skip);
  addEventListener('keydown', e => { if (e.key === 'Escape' || e.key === 'Enter') skip(); });

  // Coming back with the browser's Back button: reset the stage.
  addEventListener('pageshow', e => { if (e.persisted) { running = false; cut.hidden = true; cut.className = 'cut'; } });
})();
