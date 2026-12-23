/* In from another room. Its last picture covers this page (class `returning`) until the room here is drawn from the same spot
   (`returned`). A room that was made ready beforehand (js/next.js) is drawn already and needs no cover. Either way the browser
   melts the last picture of the one page into the other. Loaded in the head, before anything is seen. door.from says which way you came. */
window.door = { from: '', open: function (ways, most, wide) { // ways: [what the other room left in sessionStorage, the name of its picture]; most: ms until the page is shown as a list instead; wide: the class for a picture as large as the window
  var d = document.documentElement, c = d.classList;
  function arrive() {
    var pic = null, cover = document.querySelector('.ret-cover');
    try { ways.forEach(function (w) { if (sessionStorage.getItem(w[0]) && !door.from) { door.from = w[0]; if (!c.contains('ready3d')) pic = sessionStorage.getItem(w[1]); } sessionStorage.removeItem(w[0]); sessionStorage.removeItem(w[1]); }); } catch (e) { }
    if (!door.from || !c.contains('has3d')) { c.remove('returning'); if (wide) c.remove(wide); }
    else { c.add('returning'); if (c.contains('ready3d') && cover) { cover.remove(); c.add('returned'); } else if (pic) { d.style.setProperty('--ret-img', 'url("' + pic + '")'); if (wide) c.add(wide); } }
    setTimeout(function () { if (!c.contains('ready3d') && c.contains('has3d')) { c.remove('has3d', 'returning'); if (wide) c.remove(wide); dispatchEvent(new Event('list-view')); } }, most);
  }
  addEventListener('pagereveal', function (e) { var v = e.viewTransition; if (!v) return; v.ready.catch(function () { }); if (!door.from) v.skipTransition(); }); // an ordinary link is an ordinary link
  if (document.prerendering) document.addEventListener('prerenderingchange', arrive, { once: true }); else arrive();
} };
