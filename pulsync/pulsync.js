// PULSYNC page: the 3D studio up top, papers that open sections as documents, full screen, scroll reveals.
(() => {
  const $ = s => document.querySelector(s);
  const root = document.documentElement;
  const frame = $('#viz-frame'), boot = $('#viz-boot'), full = $('#viz-full'), studio = $('#studio'), start = $('#viz-start');

  // The studio fetches ~6 MB (model, music), so it loads when asked, or straight away
  // when the visitor walked in through the Year 2 corridor door.
  const embedded = root.classList.contains('embedded');
  const up = m => { try { parent.postMessage(m, location.origin); } catch (e) {} };
  let booted = false;
  function bootStudio(minWait = 0) {
    if (booted) return; booted = true;
    if (!embedded) try { history.replaceState({ ...history.state, pulsync: 1 }, ''); } catch (e) {} // a reload comes back to the studio, not to the cover
    const t0 = performance.now();
    start.disabled = true; start.textContent = 'Opening the studio…';
    frame.src = 'visualiser/?theme=dark&room=1' + (embedded ? '&hold=1' : root.classList.contains('walked') ? '&arrive=1' : '');
    frame.hidden = false;
    full.disabled = false;
    frame.addEventListener('load', () => {
      setTimeout(() => {
        studio.classList.add('live');
        boot.classList.add('gone');
        setTimeout(() => boot.remove(), 800);
        if (!embedded) try { frame.contentWindow.focus(); } catch (e) {} // (loading behind the corridor's door it must not take the keyboard)
      }, Math.max(0, minWait - (performance.now() - t0)));
    }, { once: true });
  }
  start.addEventListener('click', () => bootStudio());
  let gl = null; try { const c = document.createElement('canvas'); gl = c.getContext('webgl2') || c.getContext('webgl'); } catch (e) {}
  // Arriving from the corridor: the black frame lifts once the studio says it is ready (or after 9 s regardless).
  const arrived = () => root.classList.add('arrived');
  if (embedded) {
    // inside the corridor: load now and wait at the door; links to other pages leave the corridor's frame
    bootStudio();
    document.querySelectorAll('a[href]').forEach(a => { if (!a.getAttribute('href').startsWith('#')) a.target = '_top'; });
  } else if (root.classList.contains('arriving')) {
    scrollTo(0, 0);
    if (gl) { bootStudio(); setTimeout(arrived, 9000); }
    else setTimeout(arrived, 200);
  }

  // the header lies clear over the studio and turns solid once you scroll into the write-up
  const top = $('.top');
  const overTop = () => top.classList.toggle('over', scrollY < studio.offsetHeight - 60);
  addEventListener('scroll', overTop, { passive: true }); overTop();

  // Back to Year 2: from the studio you walk back out through the door; the corridor picks up from there
  const SNAP = 'pulsync-exit-snap';
  let leaving = false;
  function exitTo(snap) {
    if (leaving === 'gone') return; leaving = 'gone';
    if (embedded) { up({ pulsyncEmbed: 'exit' }); return; } // the corridor asks the studio where you stand
    let at = null; try { at = frame.contentWindow.__pvOut?.(); } catch (e) {}
    try { sessionStorage.setItem('pulsync-exit', '1'); if (at) sessionStorage.setItem('pulsync-exit-at', JSON.stringify(at)); if (snap) sessionStorage.setItem(SNAP, snap); } catch (e) { try { sessionStorage.removeItem(SNAP); } catch (_) {} }
    if (snap) { root.style.setProperty('--leave-img', 'url("' + snap + '")'); root.classList.add('leaving'); }
    location.href = '../year2/';
  }
  document.querySelectorAll('a[href="../year2/"]').forEach(a => a.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (embedded && (!studio.classList.contains('live') || scrollY > studio.offsetHeight / 2)) { e.preventDefault(); up({ pulsyncEmbed: 'exit' }); return; }
    if (!booted || !studio.classList.contains('live') || scrollY > studio.offsetHeight / 2) return;
    e.preventDefault(); if (leaving) return; leaving = true;
    try { frame.contentWindow.postMessage({ pulsyncRoom: 'leave' }, location.origin); } catch (err) {}
    setTimeout(() => exitTo(null), 3500); // if the studio does not answer, just go
  }));

  addEventListener('pageshow', e => { if (e.persisted) { root.classList.remove('leaving'); leaving = false; } });

  full.addEventListener('click', () => {
    (studio.requestFullscreen || studio.webkitRequestFullscreen || (() => {})).call(studio);
    try { frame.contentWindow.focus(); } catch (e) {}
  });

  // Documents: a paper in the studio (or a button in the bar) lifts that section into a dialog.
  // The section itself moves in and back out, so its scripts (the wiring viewer) keep working.
  const DOC = { intro: '#intro', howto: '#howto', system: '#system', wiring: '#wiring-sec', bela: '#bela', build: '#build', team: '#team' };
  const DOC_C = { intro: 'var(--kick)', howto: 'var(--snare)', system: 'var(--hihat)', wiring: 'var(--bass)', bela: '#0f8a73', build: '#9aa3b2', team: '#8b867a' };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const dlg = $('#doc'), body = $('#doc-body'), tag = $('#doc-title');
  const rdr = $('#reader'), rbody = $('#reader-body');
  // sections move into a dialog while it is open and back to their place after, so their scripts keep working
  let moved = [];
  function take(secs, into) { restore(); const end = into.querySelector('.reader-end'); moved = secs.map(sec => { const m = document.createComment('sec'); sec.before(m); into.insertBefore(sec, end); sec.querySelectorAll('.reveal').forEach(e => e.classList.add('in')); return [m, sec]; }); }
  function restore() { moved.forEach(([m, sec]) => m.replaceWith(sec)); moved = []; }
  // A paper (or the laptop screen) in the studio sends its four corners on screen: the dialog starts there,
  // warped onto it in the same perspective, and lifts to the front with the real text already on it.
  function rectToQuad(W, H, q) {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
    const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    let g = 0, h = 0; const den = dx1 * dy2 - dx2 * dy1;
    if (Math.abs(dx3) > 1e-6 || Math.abs(dy3) > 1e-6) { g = (dx3 * dy2 - dx2 * dy3) / den; h = (dx1 * dy3 - dx3 * dy1) / den; }
    const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3;
    return `matrix3d(${a / W},${d / W},0,${g / W},${b / H},${e / H},0,${h / H},0,0,1,0,${x0},${y0},0,1)`;
  }
  let flying = 0;
  function fly(el, from, to, ms, done) {
    const r = el.getBoundingClientRect(), W = el.offsetWidth, H = el.offsetHeight, t0 = performance.now(), id = ++flying;
    const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    let fin = false; const finish = () => { if (fin || id !== flying) return; fin = true; done?.(); };
    setTimeout(() => { if (!fin && id === flying) { el.style.transform = rectToQuad(W, H, to.map(([x, y]) => [x - r.left, y - r.top])); finish(); } }, ms + 250); // if frames stall (hidden tab)
    const step = now => {
      if (id !== flying || fin) return;
      const k = Math.min(1, (now - t0) / ms), e = ease(k), lift = Math.sin(k * Math.PI) * 0.06;
      el.style.transform = rectToQuad(W, H, from.map((p, i) => { const c = to[i]; return [p[0] + (c[0] - p[0]) * e - r.left, p[1] + (c[1] - p[1]) * e - r.top - lift * H * 0.3]; }));
      if (k < 1) requestAnimationFrame(step); else finish();
    };
    step(t0);
  }
  const rectQuad = el => { const r = el.getBoundingClientRect(); return [[r.left, r.top], [r.right, r.top], [r.right, r.bottom], [r.left, r.bottom]]; };
  const quadIn = q => { if (!q) return null; const fr = frame.getBoundingClientRect(); return q.map(([x, y]) => [x + fr.left, y + fr.top]); };
  function show(el, from, ms = 700) {
    el.classList.remove('out'); el.fromQuad = null;
    if (from && !calm.matches) {
      el.fromQuad = from; el.classList.add('fly'); el.style.transformOrigin = '0 0';
      el.showModal(); const to = rectQuad(el); el.style.transform = 'none';
      fly(el, from, to, ms, () => { el.style.transform = ''; el.style.transformOrigin = ''; });
    } else el.showModal();
  }
  function hide(el) { // also the way back out of the laptop
    if (!el.open || el.classList.contains('out')) return;
    if (el === rdr && lapOn) { lapApi()?.back(); return; }
    if (calm.matches) return el.close();
    if (el.fromQuad) { el.classList.add('out', 'fly', 'back'); el.style.transformOrigin = '0 0'; fly(el, rectQuad(el), el.fromQuad, 520, () => el.close()); return; }
    el.classList.add('out'); setTimeout(() => { el.classList.remove('out'); el.close(); }, 320);
  }
  function openDoc(id, quad) {
    const sec = document.querySelector(DOC[id]); if (!sec) return;
    [dlg, rdr].forEach(d => { if (d.open) d.close(); });
    take([sec], body); body.scrollTop = 0;
    tag.textContent = 'PULSYNC · ' + sec.querySelector('h2').textContent;
    dlg.style.setProperty('--doc-c', DOC_C[id] || '#e5484d'); dlg.classList.toggle('a3', id === 'wiring'); // the wiring is a large sheet, or nobody could follow a wire
    show(dlg, quadIn(quad));
  }
  // the full write-up, as it would read on the laptop
  let exitTo2 = null;
  function openReader(quad, at) {
    [dlg, rdr].forEach(d => { if (d.open) d.close(); });
    take([...document.querySelectorAll('main>section:not(.studio)')], rbody);
    exitTo2 = null; show(rdr, quadIn(quad), 700);
    const t = at && rbody.querySelector(at); rbody.style.scrollBehavior = 'auto'; rbody.scrollTop = t ? t.offsetTop - 8 : 0; rbody.style.scrollBehavior = '';
  }
  // The laptop in the studio: this same reader, laid on the laptop's screen by the studio (it calls place() every
  // frame with the screen's corners). Scrolling moves you towards it until it is the whole window, and carries on
  // into the text; scrolling back up at the top shrinks it into the laptop again.
  let lapOn = false, lapOff = [0, 0];
  const lapApi = () => { try { return frame.contentWindow.__pvLap; } catch (e) { return null; } };
  const lapMeasure = () => { const r = frame.getBoundingClientRect(); lapOff = [r.left, r.top]; };
  addEventListener('resize', () => { if (lapOn) lapMeasure(); });
  window.pulsyncLap = {
    open() {
      [dlg, rdr].forEach(d => { if (d.open) d.close(); });
      take([...document.querySelectorAll('main>section:not(.studio)')], rbody);
      lapOn = true; exitTo2 = null; lapMeasure();
      rdr.classList.add('full', 'lap'); rdr.style.opacity = 0; rdr.style.transformOrigin = '0 0';
      rdr.showModal(); rbody.scrollTop = 0;
    },
    place(q, a) {
      if (!lapOn) return;
      rdr.style.opacity = a;
      rdr.style.transform = q ? rectToQuad(rdr.offsetWidth, rdr.offsetHeight, q.map(([x, y]) => [x + lapOff[0], y + lapOff[1]])) : 'none';
    },
    close() { if (lapOn && rdr.open) rdr.close(); },
  };
  const lapSpan = () => innerHeight * 0.9; // about one screen of scrolling from the desk to the full page
  function lapScroll(dy) {
    const L = lapApi(); if (!L) return;
    if (L.k() < 1 || (dy < 0 && rbody.scrollTop <= 0)) { const rest = L.nudge(dy / lapSpan()); if (rest > 0) rbody.scrollTop += rest * lapSpan(); }
    else rbody.scrollTop += dy;
  }
  const lapOwns = dy => { const L = lapApi(); return !!L && (L.k() < 1 || (dy < 0 && rbody.scrollTop <= 0)); };
  rdr.addEventListener('wheel', e => {
    if (!lapOn || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1);
    if (lapOwns(dy)) { if (e.cancelable) e.preventDefault(); lapScroll(dy); }
  }, { passive: false, capture: true });
  let tch = null, glide = 0;
  rdr.addEventListener('touchstart', e => { cancelAnimationFrame(glide); const p = e.touches[0]; tch = lapOn && e.touches.length === 1 ? { x: p.clientX, y: p.clientY, t: e.timeStamp, v: 0, own: null } : null; }, { passive: true });
  rdr.addEventListener('touchmove', e => {
    if (!lapOn || !tch || e.touches.length !== 1) return;
    const p = e.touches[0], dy = tch.y - p.clientY, dx = tch.x - p.clientX;
    if (tch.own === null) { if (Math.abs(dx) + Math.abs(dy) < 3) return; tch.own = Math.abs(dy) >= Math.abs(dx) && lapOwns(dy); }
    if (tch.own) { if (e.cancelable) e.preventDefault(); lapScroll(dy); tch.v = 0.7 * dy / Math.max(1, e.timeStamp - tch.t) + 0.3 * tch.v; }
    tch.x = p.clientX; tch.y = p.clientY; tch.t = e.timeStamp;
  }, { passive: false });
  rdr.addEventListener('touchend', () => {
    if (!tch?.own) { tch = null; return; } let v = tch.v, t0 = performance.now(); tch = null;
    const run = t => { const dt = Math.min(40, t - t0); t0 = t; lapScroll(v * dt); v *= Math.pow(0.996, dt); if (lapOn && Math.abs(v) > 0.03) glide = requestAnimationFrame(run); };
    glide = requestAnimationFrame(run);
  });
  rdr.addEventListener('keydown', e => {
    if (!lapOn || e.ctrlKey || e.metaKey || e.altKey || (e.key === ' ' && e.target.closest('button,summary'))) return;
    const f = { ArrowDown: 0.14, PageDown: 0.5, ' ': e.shiftKey ? -0.5 : 0.5, End: 1, ArrowUp: -0.14, PageUp: -0.5, Home: -1 }[e.key];
    if (f && lapOwns(f)) { e.preventDefault(); lapScroll(f * lapSpan()); }
  });
  // while it is still on the laptop, a click on it brings it all the way up (links and buttons work once it is)
  rdr.addEventListener('click', e => { if (lapOn && e.target !== rdr && (lapApi()?.k() ?? 1) < 0.97) { e.preventDefault(); e.stopPropagation(); lapApi().nudge(1); } }, true);
  for (const d of [dlg, rdr]) {
    d.addEventListener('cancel', e => { e.preventDefault(); hide(d); });
    d.addEventListener('click', e => { if (e.target === d) hide(d); });
    d.addEventListener('close', () => {
      if (d.open) return; flying++; restore();
      d.classList.remove('out', 'fly', 'back', 'full', 'lap'); d.style.transform = d.style.opacity = ''; d.style.transformOrigin = ''; d.fromQuad = null;
      if (d === rdr) lapOn = false;
      const to = d === rdr ? exitTo2 : null; exitTo2 = null;
      if (to === 'corridor' && !booted) { if (embedded) up({ pulsyncEmbed: 'exit' }); else location.href = '../year2/'; return; }
      if (booted) try { frame.contentWindow.postMessage(d === rdr ? { pulsyncRoom: 'readerClosed', to } : { pulsyncRoom: 'docClosed' }, location.origin); frame.contentWindow.focus(); } catch (e) {}
    });
    // left click opens things; right click puts them back
    d.addEventListener('contextmenu', e => { e.preventDefault(); hide(d); });
  }
  rdr.querySelectorAll('[data-exit]').forEach(b => b.addEventListener('click', () => {
    if (lapOn) { const L = lapApi(); if (b.dataset.exit === 'corridor') L?.exit(); else L?.back(); return; }
    exitTo2 = b.dataset.exit;
    if (exitTo2 === 'corridor') rdr.close(); else hide(rdr);
  }));
  // build photos: click one to see it full page
  const lb = $('#lightbox'), lbImg = $('#lb-img'), lbCap = $('#lb-cap');
  let lbList = [], lbI = 0;
  function lbShow(i) { lbI = (i + lbList.length) % lbList.length; const f = lbList[lbI], im = f.querySelector('img'); lbImg.src = im.currentSrc || im.src; lbImg.alt = im.alt; lbCap.textContent = f.querySelector('figcaption')?.textContent || ''; }
  document.querySelectorAll('.gallery figure').forEach((f, i, all) => {
    const open = () => { lbList = [...all]; lbShow(i); if (!lb.open) lb.showModal(); };
    f.addEventListener('click', open);
    f.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  });
  lb.addEventListener('click', () => lb.close());
  lb.addEventListener('contextmenu', e => { e.preventDefault(); lb.close(); });
  lb.addEventListener('keydown', e => { if (e.key === 'ArrowRight') lbShow(lbI + 1); if (e.key === 'ArrowLeft') lbShow(lbI - 1); });
  $('#doc-x').addEventListener('click', () => hide(dlg));
  $('#reader-x').addEventListener('click', () => hide(rdr));
  rdr.querySelectorAll('.reader-nav a').forEach(a => a.addEventListener('click', e => { e.preventDefault(); const t = rbody.querySelector(a.getAttribute('href')); if (t) rbody.scrollTo({ top: t.offsetTop - 8, behavior: calm.matches ? 'auto' : 'smooth' }); }));
  $('#read-btn')?.addEventListener('click', () => openReader());
  document.querySelectorAll('[data-doc]').forEach(b => b.addEventListener('click', () => openDoc(b.dataset.doc)));
  // in the studio the page does not scroll: the header's section links open the write-up at that section
  document.querySelectorAll('.top-nav a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    if (!root.classList.contains('room')) return;
    e.preventDefault();
    const h = a.getAttribute('href');
    if (h === '#studio') { [dlg, rdr].forEach(hide); return; }
    openReader(null, h);
  }));
  addEventListener('message', e => {
    if (e.origin !== location.origin || !e.data) return;
    if (DOC[e.data.pulsyncDoc]) openDoc(e.data.pulsyncDoc, e.data.quad);
    if (e.data.pulsyncRoom === 'ready') { arrived(); if (embedded) up({ pulsyncEmbed: 'ready' }); }
    if (e.data.pulsyncRoom === 'exit') exitTo(e.data.snap);
    if (embedded && e.source === parent) {
      const m = e.data.pulsyncEmbed;
      if (m === 'enter') { leaving = false; scrollTo(0, 0); try { frame.contentWindow.postMessage({ pulsyncRoom: 'enter', bar: e.data.bar }, location.origin); frame.contentWindow.focus(); } catch (err) {} }
      if (m === 'reset') { leaving = false; [dlg, rdr].forEach(d => { if (d.open) d.close(); }); scrollTo(0, 0); try { frame.contentWindow.postMessage({ pulsyncRoom: 'reset' }, location.origin); } catch (err) {} }
    }
  });

  // Section reveals
  const els = document.querySelectorAll('main>section:not(.studio) .sec-head, .mode, .team-grid article, .status');
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    els.forEach((el, i) => { el.classList.add('reveal'); el.style.transitionDelay = (i % 4) * 60 + 'ms'; io.observe(el); });
  }
})();
