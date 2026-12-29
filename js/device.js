/* Phone or laptop? Asked once, on the way in, and kept in this browser; ?ask asks again. The laptop has the rooms in 3D. The phone has
   the same work as pages to scroll, with figures to play with. Loaded in the head of every page, before anything is seen. */
window.device = (function () {
  var me = document.currentScript, base = me.src.replace(/js\/device\.js.*/, ''), front = me.hasAttribute('data-front'), root = document.documentElement, KEY = 'soohoo-device', was = null, keeps = true;
  try { was = localStorage.getItem(KEY); } catch (e) { keeps = false; } // (a browser that keeps nothing would be asked on every page: it goes by what it looks like)
  var like = matchMedia('(hover: none) and (pointer: coarse)').matches ? 'phone' : 'laptop', is = was || like, again = /[?&]ask\b/.test(location.search);
  var sent = /[?&]plain\b/.test(location.search) || front && /^#(record|offspec|contact|main)/.test(location.hash); // a link to one part of the page: no question in the way
  function add(tag, o) { return document.head.appendChild(Object.assign(document.createElement(tag), o)); }
  function style(f) { add('link', { rel: 'stylesheet', href: base + f }); }
  if (is === 'phone') { root.classList.add('phone'); style('phone/phone.css'); if (front) { style('phone/figures.css'); add('link', { rel: 'preload', as: 'fetch', crossOrigin: 'anonymous', href: base + 'phone/figures.html' }); } add('script', { type: 'module', src: base + 'phone/phone.js' }); }
  if (keeps && (again || !was && !sent)) { // what you most likely choose gets ready behind the question
    root.classList.add('asking'); style('css/ask.css'); add('style', { textContent: '.asking body { visibility: hidden }' });
    add('script', { src: base + 'js/ask.js', onerror: function () { root.classList.remove('asking'); } });
  }
  return { is: is, like: like, base: base, front: front,
    /** Keep the answer. True if this page is already the right one; otherwise it is loaded again. */
    set: function (k) { try { localStorage.setItem(KEY, k); } catch (e) { } var q = location.search.replace(/([?&])(ask|plain)\b=?[^&]*/g, '$1').replace(/[?&]+$/, ''); history.replaceState(null, '', location.pathname + q + (k === is ? location.hash : '')); if (k !== is) location.reload(); return k === is; } };
})();
