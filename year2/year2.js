// Year 2 list view: Enter fades to black and opens PULSYNC, which fades up on arrival.
// (With WebGL the corridor's door does this instead, by walking you in.)
(() => {
  const enter = document.getElementById('gate-enter'), cut = document.getElementById('cut');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  if (!enter || !cut) return;
  let going = false;
  const go = () => { try { sessionStorage.setItem('pulsync-gate', '1'); } catch (e) {} location.href = enter.href; };
  enter.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return; // new tab: no fade
    e.preventDefault();
    if (going) return; going = true;
    if (reduce.matches) { go(); return; }
    cut.classList.add('on');
    setTimeout(go, 460);
  });
  // Back button: lift the fade again.
  addEventListener('pageshow', e => { if (e.persisted) { going = false; cut.classList.remove('on'); } });
})();
