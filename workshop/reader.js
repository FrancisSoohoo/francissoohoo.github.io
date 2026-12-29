// The computer at the end of the hall: the whole catalogue as one long page. It is the real page (the <main> of index.html), laid
// on the monitor by its four corners. Scrolling brings you closer until the page fills the window, then it scrolls the text; at the
// top, scrolling back up puts it on the monitor again, and once more gets you up. The same way in and out as the laptop in Year 2.
import * as THREE from 'three';
import { quad } from '../js/quad.js';
import { paint, write } from './look.js';
import { reduced, clamp, coarse } from '../js/util.js';

const SW = 980, SH = 570, smooth = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };

// what the monitor shows from across the room: the cover of the page
export function screen() {
  const t = paint(1176, 684, draw), im = new Image(), full = (g, W, H) => { draw(g, W, H); if (im.width) g.drawImage(im, W - 576, 591 - 540 * im.height / im.width, 540, 540 * im.height / im.width); };
  im.onload = () => t.userData.redraw(full); im.src = 'workshop/img/parts-small.webp'; t.userData.blank = on => t.userData.redraw(on ? (g, W, H) => { g.fillStyle = '#161616'; g.fillRect(0, 0, W, H); } : full); return t;
  function draw(g, W, H) {
    g.fillStyle = '#E3B505'; g.fillRect(0, 0, W, H); g.fillStyle = '#111'; g.fillRect(36, 58, W - 72, 3); write(g, 'CATALOGUE', 36, 42, 20, { w: 800, track: 2 }); write(g, 'HONG KONG · CARDIFF · LONDON', W - 36, 42, 20, { w: 800, track: 2, align: 'right' });
    write(g, 'SOO-', 32, 250, 210, { w: 900, wide: 'extra-condensed' }); write(g, 'HOO', 32, 430, 210, { w: 900, wide: 'extra-condensed' }); write(g, 'SIU TSUN SOO-HOO   司徒兆浚', 36, 486, 30, { w: 800 }); g.fillRect(36, 590, W - 72, 3);
    write(g, 'The whole page: scroll to read', 36, 640, 30, { w: 700 }); 
  }
}

// c: the middle of the glass, n: straight out of it, r: to the right along it, glass: what it shows when nobody reads
export function buildReader(ws, { c, n, r, glass }) {
  const el = document.getElementById('ws-screen'), body = el.querySelector('.ws-screen-body'), main = document.getElementById('main'), host = el.parentNode, root = document.documentElement, mark = document.createComment('main');
  const P = new THREE.Vector3(), at = new THREE.Vector3(), q = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => ({ x, y }));
  let phase = '', k = 0, s = 0, up = 0, W = 1, H = 1, hw = 1, hh = 1, d0 = 1, d1 = 1, full = false, focus = null, held = false; // k: where the scroll wants to be, s: where it is. 0 at the desk .. 1 the page is the window
  function fit() { // the page keeps the shape of the window, as large as the glass allows
    W = el.offsetWidth; H = el.offsetHeight; const z = Math.min(SW / W, SH / H); hw = W * z / 2; hh = H * z / 2;
    const t = Math.tan(ws.camera.fov * Math.PI / 360); d1 = hh / t; d0 = Math.max(d1 * 1.6, SW / 2 / (t * W / H) * 1.12); full = false; if (focus) stand();
  }
  /* The labels 06 to 08 are pages, not places: they are held up in front of you where you stand, and put down again, and you have not moved. */
  const swing = (up, then) => { if (reduced) return then(); const a = el.animate([{ transform: 'translateY(102%)' }, { transform: 'none' }], { duration: up ? 460 : 340, easing: up ? 'cubic-bezier(.2,.85,.25,1)' : 'cubic-bezier(.3,.05,.7,.4)', direction: up ? 'normal' : 'reverse', fill: 'both' }); a.onfinish = () => { a.cancel(); then(); }; };
  function hold(sec) {
    if (phase) return; ws.paper.close(); ws.track.drive(false); ws.race.drive(false); held = true; main.classList.remove('faint'); if (!main.parentNode.isSameNode(body)) { main.before(mark); body.append(main); } root.classList.add('reading', 'held'); el.hidden = false; el.style.opacity = 1; el.classList.add('is-full'); el.style.transform = 'none'; phase = 'in'; k = s = 1; up = 0; W = el.offsetWidth; H = el.offsetHeight;
    main.querySelectorAll('img[loading]').forEach(i => { i.loading = 'eager'; }); sec.style.transform = ''; sec.scrollIntoView({ behavior: 'instant' }); dispatchEvent(new Event('reading')); swing(true, () => { if (phase !== 'in') return; phase = 'on'; full = true; }); body.focus({ preventScroll: true });
    const tip = coarse ? 'Step back puts it away' : 'Right click or Esc puts it away'; ws.say(tip); setTimeout(() => { if (ws.said === tip) ws.say(''); }, 2600);
  }
  const stand = () => focus.p.copy(c).addScaledVector(n, 1 / (1 / d0 + (1 / d1 - 1 / d0) * s)); // the page grows by the same amount for the same scroll
  function open(id) {
    const sec = id && document.getElementById(id); if (phase && phase !== 'out') { if (sec) { sec.style.transform = ''; sec.scrollIntoView(); } return; }
    ws.paper.close(); main.classList.remove('faint'); if (!main.parentNode.isSameNode(body)) { main.before(mark); body.append(main); } el.hidden = false; el.style.opacity = 0; root.classList.add('reading'); phase = 'in'; up = 0; k = s = sec || reduced ? 1 : 0; focus = ws.sit(P, c, !!sec); fit(); stand(); if (W < H * 1.3) glass.userData.blank(true); // an upright page does not fill the monitor: nothing beside it
    main.querySelectorAll('img[loading]').forEach(i => { i.loading = 'eager'; }); body.scrollTop = 0; if (sec) { sec.style.transform = ''; sec.scrollIntoView({ behavior: 'instant' }); if (!reduced) el.animate([{ opacity: 0 }, { opacity: 1 }], 320); } dispatchEvent(new Event('reading')); body.focus({ preventScroll: true }); const tip = coarse ? 'Swipe up to read' : 'Scroll to read · right click to step back'; ws.say(tip); setTimeout(() => { if (ws.said === tip) ws.say(''); }, 2600);
  }
  function close() { if (!phase) return false; if (phase === 'out') return true; phase = 'out'; full = false; ws.say(''); body.querySelectorAll('video').forEach(v => v.pause()); if (held) { ws.wake(); swing(false, done); } else if (ws.focus === focus) ws.rise(); ws.canvas.focus({ preventScroll: true }); return true; }
  function done() { phase = ''; focus = null; held = false; mark.replaceWith(main); el.hidden = true; el.style.transform = ''; el.classList.remove('is-full'); root.classList.remove('reading', 'held'); if (W < H * 1.3) glass.userData.blank(false); dispatchEvent(new Event('reading')); ws.marks(); }
  function nudge(d) { // moves you by d of the way; returns what is left over for the text
    if (d < 0 && k === 0 && s < .05) { if ((up -= d) > .3) close(); return 0; } up = 0; const to = clamp(k + d, 0, 1), rest = k + d - to; k = to; if (k < 1) full = false; ws.wake(); return Math.max(0, rest);
  }
  ws.ticks.push(dt => { // moving in and out
    if (!phase || full || held) return false; if (phase === 'in' && ws.eased >= 1) phase = 'on'; if (phase === 'out') { if (ws.eased >= 1) done(); return true; }
    if (phase === 'on' && s !== k) { s += (k - s) * (reduced ? 1 : Math.min(1, dt * 10)); if (Math.abs(k - s) < .0008) s = k; stand(); } return true;
  });
  addEventListener('resize', () => { if (held) { W = el.offsetWidth; H = el.offsetHeight; } else if (phase) { fit(); ws.wake(); } });

  /* ---------- the wheel, a finger and the keys: first the way in, then the text. Beside the monitor counts too (the picture of the
     room lets go of the pointer while you read) ---------- */
  const span = () => H * .9, owns = d => !held && (k < 1 || (d < 0 && body.scrollTop <= 0)), scroll = d => { if (phase === 'out') return; if (owns(d)) { const rest = nudge(d / span()); if (rest > 0) body.scrollTop += rest * span(); } else body.scrollTop += d; };
  host.addEventListener('wheel', e => { if (!phase || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; const d = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? H : 1); if (phase === 'out' || owns(d)) { if (e.cancelable) e.preventDefault(); scroll(d); } }, { passive: false, capture: true });
  let t = null, glide = 0;
  host.addEventListener('touchstart', e => { if (!phase) return; cancelAnimationFrame(glide); const p = e.touches[0]; t = e.touches.length === 1 ? { x: p.clientX, y: p.clientY, at: e.timeStamp, v: 0, own: null } : null; }, { passive: true });
  host.addEventListener('touchmove', e => {
    if (!t || e.touches.length !== 1) return; const p = e.touches[0], dy = t.y - p.clientY, dx = t.x - p.clientX; if (t.own === null) { if (Math.abs(dx) + Math.abs(dy) < 3) return; t.own = Math.abs(dy) >= Math.abs(dx) && owns(dy); }
    if (t.own) { if (e.cancelable) e.preventDefault(); scroll(dy); t.v = .7 * dy / Math.max(1, e.timeStamp - t.at) + .3 * t.v; } t.x = p.clientX; t.y = p.clientY; t.at = e.timeStamp;
  }, { passive: false });
  host.addEventListener('touchend', () => { if (!t?.own) { t = null; return; } let v = t.v, t0 = performance.now(); t = null; const run = now => { const dt = Math.min(40, now - t0); t0 = now; scroll(v * dt); v *= Math.pow(.996, dt); if (phase === 'on' && Math.abs(v) > .03) glide = requestAnimationFrame(run); }; glide = requestAnimationFrame(run); });
  el.addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,select,textarea,video,.dw-scroll') || (e.key === ' ' && e.target.closest('button,summary,a'))) return; const f = { ArrowDown: .14, PageDown: .5, ' ': e.shiftKey ? -.5 : .5, End: 1, ArrowUp: -.14, PageUp: -.5, Home: -1 }[e.key]; if (f && owns(f)) { e.preventDefault(); scroll(f * span()); } });
  host.addEventListener('click', e => { if (phase && k < .97 && (e.target === host || el.contains(e.target))) { e.preventDefault(); e.stopPropagation(); nudge(1); } }, true); // while it is still on the monitor, a click brings it all the way up
  host.addEventListener('contextmenu', e => { if (!phase || e.target.closest('canvas:not(.cover-bin),input,video,a')) return; e.preventDefault(); close(); });

  return ws.reader = {
    // the page is long: it is drawn once, part by part and too faint to see, while you stand still somewhere, so that nothing waits for its letters when it opens
    parts: [...main.children].map(p => () => { if (phase) return; main.classList.add('faint'); p.classList.add('now'); setTimeout(() => { p.classList.remove('now'); if (!main.querySelector(':scope > .now')) main.classList.remove('faint'); }, 90); }),
    open, close, hold, get held() { return held; }, get on() { return !!phase && phase !== 'out'; }, get full() { return full; },
    place() { // once a frame, after the camera has its place
      if (!phase || full || held) return; const cam = ws.camera, e = ws.eased; el.style.opacity = phase === 'in' ? smooth(.45, .95, e) : phase === 'out' ? 1 - smooth(.2, .7, e) : 1;
      if (phase === 'on' && s === 1 && k === 1) { full = true; el.style.transform = 'none'; el.classList.add('is-full'); return; } el.classList.remove('is-full'); cam.updateMatrixWorld();
      const pts = []; for (const o of q) { at.copy(c).addScaledVector(r, o.x * hw); at.y += o.y * hh; at.project(cam); if (at.z > 1) { el.style.opacity = 0; return; } pts.push([(at.x + 1) / 2 * W, (1 - at.y) / 2 * H]); } el.style.transform = quad(W, H, pts);
    },
  };
}
