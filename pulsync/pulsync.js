// PULSYNC page: the 3D studio up top, papers that open sections as documents, full screen, scroll reveals.
(() => {
  const $ = s => document.querySelector(s);
  const root = document.documentElement;
  const frame = $('#viz-frame'), boot = $('#viz-boot'), full = $('#viz-full'), studio = $('#studio'), start = $('#viz-start');

  // The studio fetches ~10 MB (model, music), so it loads when asked, or straight away
  // when the visitor walked in through the Year 2 corridor door.
  let booted = false;
  function bootStudio(minWait = 0) {
    if (booted) return; booted = true;
    const t0 = performance.now();
    start.disabled = true; start.textContent = 'Opening the studio…';
    frame.src = 'visualiser/?theme=dark&room=1' + (root.classList.contains('walked') ? '&arrive=1' : '');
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
  if (root.classList.contains('arriving')) {
    if (gl) { bootStudio(); setTimeout(arrived, 9000); }
    else setTimeout(arrived, 200);
  }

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
  function openDoc(id) {
    const sec = document.querySelector(DOC[id]); if (!sec) return;
    if (dlg.open) dlg.close();
    restore();
    mark = document.createComment('doc'); sec.before(mark); body.appendChild(sec); held = sec;
    sec.querySelectorAll('.reveal').forEach(e => e.classList.add('in'));
    tag.textContent = 'PULSYNC · ' + sec.querySelector('h2').textContent;
    dlg.showModal(); body.scrollTop = 0;
  }
  dlg.addEventListener('close', () => { if (dlg.open) return; restore(); if (booted) try { frame.contentWindow.focus(); } catch (e) {} });
  $('#doc-x').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  document.querySelectorAll('[data-doc]').forEach(b => b.addEventListener('click', () => openDoc(b.dataset.doc)));
  addEventListener('message', e => {
    if (e.origin !== location.origin || !e.data) return;
    if (DOC[e.data.pulsyncDoc]) openDoc(e.data.pulsyncDoc);
    if (e.data.pulsyncRoom === 'ready') arrived();
  });

  // Section reveals
  const els = document.querySelectorAll('main>section:not(.studio) .sec-head, .mode, .team-grid article, .status');
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    els.forEach((el, i) => { el.classList.add('reveal'); el.style.transitionDelay = (i % 4) * 60 + 'ms'; io.observe(el); });
  }
})();
