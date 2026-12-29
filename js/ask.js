/* The question on the way in: phone or laptop? It says plainly which of the two is the full thing. (js/device.js decides when to ask.) */
(function () {
  var D = window.device, root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function card(is, tag, name, says, go, pic) {
    return '<button class="ask-card ask-card--' + is + '" type="button" data-is="' + is + '"' + (is === D.like ? ' autofocus' : '') + '><span class="ask-pic" aria-hidden="true"><img src="' + D.base + 'phone/img/' + pic + '" alt=""></span>' +
      '<span class="ask-tag">' + tag + '</span><strong class="ask-name">' + name + '</strong><span class="ask-says">' + says + '</span><span class="ask-go">' + go + '</span></button>';
  }
  function open() {
    var box = document.createElement('dialog'); box.className = 'ask'; box.setAttribute('aria-labelledby', 'ask-h');
    box.innerHTML = '<div class="ask-in"><p class="ask-top"><span>Soo-Hoo <span lang="zh-Hant">司徒</span></span><span>Catalogue 2027</span></p>' +
      '<h2 class="ask-h" id="ask-h">Phone or laptop?</h2><p class="ask-lede">The same work, two ways in. <b>The laptop is the best one, and the only full one.</b></p>' +
      '<div class="ask-pair">' +
      card('laptop', 'The full experience', 'Laptop', 'A workshop, a corridor and a roof to walk through in 3D. Rev the engine, race the cars, play piano, volleyball and three games.', 'I&rsquo;m on a laptop', 'workshop.webp') +
      card('phone', 'The short version', 'Phone', 'The same work on one page, with a few things to try with your thumb. No rooms and no games.', 'I&rsquo;m on a phone', 'phone.webp') + '</div>' +
      '<p class="ask-foot">' + (D.like === 'phone' ? 'On your phone now? Have a look, then open it again on a laptop, with headphones.' : 'Headphones on, if you have them. A desktop computer counts as a laptop.') + '</p></div>';
    document.body.append(box); box.showModal(); box.scrollTop = 0;
    ['wheel', 'keydown', 'keyup', 'touchstart', 'touchmove', 'pointerdown'].forEach(function (t) { box.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); }); // the room behind it does not hear any of this
    box.addEventListener('cancel', function (e) { e.preventDefault(); });
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-is]'); if (!b || box.classList.contains('is-told')) return; box.classList.add('is-told'); b.classList.add('is-it');
      function off() { box.close(); box.remove(); }
      setTimeout(function () { if (!D.set(b.dataset.is)) return; root.classList.remove('asking'); if (still) return off(); box.classList.add('is-off'); setTimeout(off, 520); }, still ? 0 : 260);
    });
  }
  if (document.body) open(); else document.addEventListener('DOMContentLoaded', open);
})();
