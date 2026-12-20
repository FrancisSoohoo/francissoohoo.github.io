// PULSYNC page: boots the visualiser on demand, full screen, scroll reveals.
(() => {
  const $ = s => document.querySelector(s);
  const frame = $('#viz-frame'), boot = $('#viz-boot'), full = $('#viz-full'), viz = $('#viz');

  // The visualiser fetches ~10 MB (model, music), so it loads only when asked.
  $('#viz-start').addEventListener('click', () => {
    frame.src = 'visualiser/?theme=dark&room=1';
    frame.hidden = false;
    boot.remove();
    full.disabled = false;
    frame.addEventListener('load', () => { try { frame.contentWindow.focus(); } catch (e) {} }, { once: true });
  });

  full.addEventListener('click', () => {
    const el = viz;
    (el.requestFullscreen || el.webkitRequestFullscreen || (() => {})).call(el);
    try { frame.contentWindow.focus(); } catch (e) {}
  });

  // Papers in the 3D studio ask for a section: scroll to it (interim, until the document overlays are built).
  const DOC = { intro: '#modes', howto: '#play', system: '#system', wiring: '#system', build: '#build', team: '#team' };
  addEventListener('message', e => {
    if (e.origin !== location.origin || !e.data || !DOC[e.data.pulsyncDoc]) return;
    document.querySelector(DOC[e.data.pulsyncDoc])?.scrollIntoView({ behavior: 'smooth' });
  });

  // Section reveals
  const els = document.querySelectorAll('main>section:not(.hero) .sec-head, .mode, .team-grid article, .status');
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    els.forEach((el, i) => { el.classList.add('reveal'); el.style.transitionDelay = (i % 4) * 60 + 'ms'; io.observe(el); });
  }
})();
