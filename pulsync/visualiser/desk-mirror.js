/* A picture of the control screen as it is at this moment. There are two screens in the studio, one on the big wall and one in the
   recording room, but only one real panel: the screen of the room you are in shows the panel itself, the other one, seen through the
   glass, shows this copy of it. The corridor asks for it too, so that the screen behind the door is the one you find inside.
   Reading how everything looks is the slow part, so that is done only when something has changed its place; a step of the beat
   only looks again at the squares that changed.
   window.PulsyncMirror(dock, canvas) -> { tick(now, seen), draw(), cols() } */
window.PulsyncMirror = (dock, cv) => {
  const g = cv.getContext('2d'), seeThrough = c => !c || c === 'transparent' || /, 0\)$/.test(c);
  let list = null, items = new Map(), W = 960, H = 480, all = true, dirty = new Set(), at = -9, readAt = -9;
  new MutationObserver(ms => { for (const m of ms) {
    const t = m.target.nodeType === 1 ? m.target : m.target.parentElement; if (!t) continue; if (m.type === 'attributes' && m.attributeName === 'style' && (t === dock || t.id === 'arrPh')) { if (t !== dock) dirty.add(t); continue; }
    if (m.type === 'attributes' && t !== dock && items.has(t)) dirty.add(t); else if (m.type !== 'attributes' && t.closest('.dPos,#dRec') && items.has(t)) dirty.add(t); else all = true;
  } }).observe(dock, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'aria-pressed', 'hidden'] });
  dock.addEventListener('input', () => { all = true; });
  function look(it) { // how it is painted
    const s = getComputedStyle(it.el); it.bg = s.backgroundColor; it.r = Math.min(parseFloat(s.borderTopLeftRadius) || 0, it.h / 2); it.bw = ['Top', 'Right', 'Bottom', 'Left'].map(k => s[`border${k}Style`] === 'none' ? 0 : parseFloat(s[`border${k}Width`])); it.bc = s.borderTopColor; it.bb = s.borderBottomColor; it.ink = s.color; it.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; it.o = it.up * +s.opacity;
    it.ring = /inset/.test(s.boxShadow) ? s.boxShadow.match(/^(rgba?\([^)]*\)|\S+)/)[0] : null; it.kind = it.el.tagName === 'INPUT' ? it.el.type : ''; if (it.kind) it.acc = s.accentColor === 'auto' ? '#7d97ff' : s.accentColor;
  }
  const words = it => { it.txt = []; for (const n of it.el.childNodes) if (n.nodeType === 3 && n.data.trim()) it.txt.push({ n, s: n.data.replace(/\s+/g, ' ').trim() }); };
  function read() {
    list = []; items = new Map(); dirty.clear(); all = false; const was = dock.style.transform; dock.style.transform = 'none'; const D = dock.getBoundingClientRect(); W = D.width || 960; H = D.height || 480; const range = document.createRange();
    const go = (el, up, clip) => {
      const b = el.getBoundingClientRect(); if (!b.width && !b.height && !el.children.length) return; const it = { el, x: b.left - D.left, y: b.top - D.top, w: b.width, h: b.height, up, clip }; const s = getComputedStyle(el); if (s.display === 'none') return; look(it); words(it);
      if (it.txt.length > 0) { const box = []; for (const t of it.txt) { range.selectNodeContents(t.n); const rs = [...range.getClientRects()].filter(r => r.width > .5); if (rs.length > 1) { let line = null; const w = t.n.data.split(/(?<=\s)/); let i = 0; for (const word of w) { range.setStart(t.n, i); range.setEnd(t.n, i += word.length); const r = range.getClientRects()[0]; if (!r || !word.trim()) continue; if (line && Math.abs(line.y - (r.top - D.top + r.height / 2)) < 3) line.s += word; else box.push(line = { s: word, x: r.left - D.left, y: r.top - D.top + r.height / 2 }); } } else if (rs[0]) box.push({ s: t.s, n: t.n, x: rs[0].left - D.left, y: rs[0].top - D.top + rs[0].height / 2 }); } it.txt = box; }
      list.push(it); items.set(el, it); if (s.overflowX !== 'visible' && el !== dock) clip = [it.x, it.y, it.w, it.h]; if (el.tagName !== 'CANVAS' && el.tagName !== 'SELECT') for (const c of el.children) go(c, it.o, clip);
    };
    go(dock, 1, null); dock.style.transform = was;
  }
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, Math.max(0, w), Math.max(0, h), Math.max(0, r)); };
  function paint(bare) { // bare: without the light on the step that sounds
    g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); g.globalAlpha = 1; g.fillStyle = '#101116'; g.fillRect(0, 0, W, H); g.textAlign = 'left'; g.textBaseline = 'middle';
    for (const it of list) {
      const { el, w, h } = it; let { x, y } = it; if (!it.o || el === dock) continue; g.globalAlpha = it.o; if (it.clip) { g.save(); g.beginPath(); g.rect(...it.clip); g.clip(); }
      if (el.id === 'arrPh') { x = it.x0 ??= it.x - (+(/translateX\(([-\d.]+)/.exec(it.st0 ??= el.style.transform)?.[1] || 0)); x += +(/translateX\(([-\d.]+)/.exec(el.style.transform)?.[1] || 0); }
      if (it.kind === 'range') { const k = (el.value - el.min) / ((el.max || 100) - el.min || 1), r = 8; g.fillStyle = '#3b3b40'; rr(x, y + h / 2 - 3, w, 6, 3); g.fill(); g.fillStyle = it.acc; rr(x, y + h / 2 - 3, r + (w - 2 * r) * k, 6, 3); g.fill(); g.beginPath(); g.arc(x + r + (w - 2 * r) * k, y + h / 2, r, 0, 7); g.fill(); }
      else if (it.kind === 'checkbox') { g.fillStyle = el.checked ? it.acc : '#3b3b40'; rr(x, y, w, h, 3); g.fill(); if (el.checked) { g.strokeStyle = '#101116'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + w * .22, y + h * .52); g.lineTo(x + w * .43, y + h * .72); g.lineTo(x + w * .78, y + h * .3); g.stroke(); } }
      else {
        if (!seeThrough(it.bg) && w && h) { g.fillStyle = it.bg; rr(x, y, w, h, it.r); g.fill(); }
        const [a, b, c, d] = it.bw; if (a && b && c && d) { if (!seeThrough(it.bc)) { g.strokeStyle = it.bc; g.lineWidth = a; rr(x + a / 2, y + a / 2, w - a, h - a, it.r - a / 2); g.stroke(); } } else { g.fillStyle = a ? it.bc : it.bb; if (a) g.fillRect(x, y, w, a); if (c) g.fillRect(x, y + h - c, w, c); }
        if (it.ring && !(bare && el.dataset.i != null)) { g.strokeStyle = it.ring; g.lineWidth = 2; rr(x + 1, y + 1, w - 2, h - 2, it.r - 1); g.stroke(); }
        if (el.tagName === 'CANVAS' && el.width && w) try { g.drawImage(el, x, y, w, h); } catch (e) { }
      }
      if (it.txt.length) { g.font = it.font; g.fillStyle = it.ink; for (const t of it.txt) g.fillText(t.n ? t.n.data.replace(/\s+/g, ' ').trim() : t.s, t.x, t.y + 1); }
      if (el.id === 'play' && it.txt[0]) { const tx = it.txt[0].x - 22, my = y + h / 2; g.fillStyle = it.ink; if (dock.classList.contains('running')) { g.fillRect(tx, my - 7, 4, 14); g.fillRect(tx + 7, my - 7, 4, 14); } else { g.beginPath(); g.moveTo(tx, my - 7); g.lineTo(tx + 12, my); g.lineTo(tx, my + 7); g.fill(); } }
      if (el.id === 'dRec' && it.txt[0]) { const on = el.classList.contains('on'); g.fillStyle = on ? '#fff' : '#e5484d'; rr(it.txt[0].x - 23, y + h / 2 - 6.5, 13, 13, on ? 2 : 6.5); g.fill(); }
      if (it.clip) g.restore();
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  }
  const api = {
    draw(bare) { read(); paint(bare); }, // all of it, now
    tick(now, calm) { // true: there is a new picture
      if (now - at < .1 || !(all || dirty.size)) return false; if (all && list && (now - readAt < .5 || !calm)) { if (!dirty.size) return false; } else if (all || !list) { read(); readAt = now; }
      for (const el of dirty) { const it = items.get(el); if (it && el.id !== 'arrPh') look(it); } dirty.clear(); at = now; paint(); return true;
    },
    // where the columns of the beat are, as parts of the picture: the corridor runs its own light along them
    cols() { const c = {}; for (const { el, x, y, w, h } of list || []) if (el.dataset.i != null && w) { const q = c[el.dataset.i] ||= [x / W, 1, w / W, 0]; q[1] = Math.min(q[1], y / H); q[3] = Math.max(q[3], (y + h) / H); } return Object.values(c).slice(0, 16).map(q => q.map(v => +v.toFixed(4))); },
  };
  return api;
};
