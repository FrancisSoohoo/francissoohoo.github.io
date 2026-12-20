// PULSYNC page: the 3D studio up top, papers that open sections as documents, full screen, scroll reveals.
(() => {
  const $ = s => document.querySelector(s);
  const root = document.documentElement;
  const frame = $('#viz-frame'), boot = $('#viz-boot'), full = $('#viz-full'), studio = $('#studio'), start = $('#viz-start');

  // The studio fetches ~10 MB (model, music), so it loads when asked, or straight away
  // when the visitor walked in through the Year 2 corridor door.
  const embedded = root.classList.contains('embedded');
  const up = m => { try { parent.postMessage(m, location.origin); } catch (e) {} };
  let booted = false;
  function bootStudio(minWait = 0) {
    if (booted) return; booted = true;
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
        try { frame.contentWindow.focus(); } catch (e) {}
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
    try { sessionStorage.setItem('pulsync-exit', '1'); if (snap) sessionStorage.setItem(SNAP, snap); } catch (e) { try { sessionStorage.removeItem(SNAP); } catch (_) {} }
    if (embedded) { up({ pulsyncEmbed: 'exit' }); return; }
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
  const DOC = { intro: '#intro', howto: '#howto', system: '#system', wiring: '#wiring-sec', build: '#build', team: '#team' };
  const dlg = $('#doc'), body = $('#doc-body'), tag = $('#doc-title');
  let held = null, mark = null;
  function restore() { if (held) { mark.replaceWith(held); held = null; } }
  // A paper clicked in the studio sends its four corners on screen: the dialog starts there, warped onto
  // the paper (same perspective), and lifts to the front with the real section already on it.
  function rectToQuad(W, H, q) {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
    const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    let g = 0, h = 0; const den = dx1 * dy2 - dx2 * dy1;
    if (Math.abs(dx3) > 1e-6 || Math.abs(dy3) > 1e-6) { g = (dx3 * dy2 - dx2 * dy3) / den; h = (dx1 * dy3 - dx3 * dy1) / den; }
    const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3;
    return `matrix3d(${a / W},${d / W},0,${g / W},${b / H},${e / H},0,${h / H},0,0,1,0,${x0},${y0},0,1)`;
  }
  let fromQuad = null, flying = 0;
  function flyDoc(from, to, ms, done) {
    const r = dlg.getBoundingClientRect(), W = dlg.offsetWidth, H = dlg.offsetHeight, t0 = performance.now(), id = ++flying;
    const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    let fin = false; const finish = () => { if (fin || id !== flying) return; fin = true; done?.(); };
    setTimeout(() => { if (!fin && id === flying) { dlg.style.transform = rectToQuad(W, H, to.map(([x, y]) => [x - r.left, y - r.top])); finish(); } }, ms + 250); // if frames stall (hidden tab)
    const step = now => {
      if (id !== flying || fin) return;
      const k = Math.min(1, (now - t0) / ms), e = ease(k), lift = Math.sin(k * Math.PI) * 0.06;
      const q = from.map((p, i) => { const c = to[i]; return [p[0] + (c[0] - p[0]) * e - r.left, p[1] + (c[1] - p[1]) * e - r.top - lift * H * 0.3]; });
      dlg.style.transform = rectToQuad(W, H, q);
      if (k < 1) requestAnimationFrame(step); else finish();
    };
    step(t0);
  }
  const rectQuad = () => { const r = dlg.getBoundingClientRect(); return [[r.left, r.top], [r.right, r.top], [r.right, r.bottom], [r.left, r.bottom]]; };
  function openDoc(id, quad) {
    const sec = document.querySelector(DOC[id]); if (!sec) return;
    if (dlg.open) dlg.close();
    restore();
    mark = document.createComment('doc'); sec.before(mark); body.appendChild(sec); held = sec;
    sec.querySelectorAll('.reveal').forEach(e => e.classList.add('in'));
    tag.textContent = 'PULSYNC · ' + sec.querySelector('h2').textContent;
    dlg.style.setProperty('--doc-c', DOC_C[id] || '#e5484d');
    dlg.classList.remove('out');
    fromQuad = null;
    if (quad && !calm.matches) {
      const fr = frame.getBoundingClientRect();
      fromQuad = quad.map(([x, y]) => [x + fr.left, y + fr.top]);
      dlg.classList.add('fly'); dlg.style.transformOrigin = '0 0';
      dlg.showModal(); body.scrollTop = 0;
      const to = rectQuad();
      dlg.style.transform = 'none';
      flyDoc(fromQuad, to, 700, () => { dlg.style.transform = ''; dlg.style.transformOrigin = ''; });
    } else { dlg.showModal(); body.scrollTop = 0; }
  }
  const DOC_C = { intro: 'var(--kick)', howto: 'var(--snare)', system: 'var(--hihat)', wiring: 'var(--bass)', build: '#9aa3b2', team: '#8b867a' };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  function closeDoc() {
    if (!dlg.open || dlg.classList.contains('out')) return;
    if (calm.matches) return dlg.close();
    if (fromQuad) {
      dlg.classList.add('out', 'fly', 'back'); dlg.style.transformOrigin = '0 0';
      flyDoc(rectQuad(), fromQuad, 520, () => { dlg.close(); });
      return;
    }
    dlg.classList.add('out');
    setTimeout(() => { dlg.classList.remove('out'); dlg.close(); }, 320);
  }
  dlg.addEventListener('cancel', e => { e.preventDefault(); closeDoc(); });
  dlg.addEventListener('close', () => {
    if (dlg.open) return; flying++; restore();
    dlg.classList.remove('out', 'fly', 'back'); dlg.style.transform = ''; dlg.style.transformOrigin = ''; fromQuad = null;
    if (booted) try { frame.contentWindow.postMessage({ pulsyncRoom: 'docClosed' }, location.origin); frame.contentWindow.focus(); } catch (e) {}
  });
  $('#doc-x').addEventListener('click', closeDoc);
  dlg.addEventListener('click', e => { if (e.target === dlg) closeDoc(); });
  document.querySelectorAll('[data-doc]').forEach(b => b.addEventListener('click', () => openDoc(b.dataset.doc)));
  addEventListener('message', e => {
    if (e.origin !== location.origin || !e.data) return;
    if (DOC[e.data.pulsyncDoc]) openDoc(e.data.pulsyncDoc, e.data.quad);
    if (e.data.pulsyncRoom === 'ready') { arrived(); if (embedded) up({ pulsyncEmbed: 'ready' }); }
    if (e.data.pulsyncRoom === 'exit') exitTo(e.data.snap);
    if (embedded && e.source === parent) {
      const m = e.data.pulsyncEmbed;
      if (m === 'enter') { leaving = false; scrollTo(0, 0); try { frame.contentWindow.postMessage({ pulsyncRoom: 'enter' }, location.origin); frame.contentWindow.focus(); } catch (err) {} }
      if (m === 'reset') { leaving = false; if (dlg.open) dlg.close(); scrollTo(0, 0); try { frame.contentWindow.postMessage({ pulsyncRoom: 'reset' }, location.origin); } catch (err) {} }
    }
  });

  // Section reveals
  const els = document.querySelectorAll('main>section:not(.studio) .sec-head, .mode, .team-grid article, .status');
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    els.forEach((el, i) => { el.classList.add('reveal'); el.style.transitionDelay = (i % 4) * 60 + 'ms'; io.observe(el); });
  }
})();
