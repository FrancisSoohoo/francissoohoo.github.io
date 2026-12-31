// The phone version of the site: the same pages as a list, with the figures of the first edition put back to play with, and a word in
// the right places that the laptop has the full thing. (js/device.js loads this when the answer was "phone".)
const D = window.device, make = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content; };
const SEND = '<button class="lap-btn" type="button" data-send>Send it to my laptop</button>';

/* the link to yourself: the phone's own share sheet, or the clipboard */
async function send(b) {
  const said = t => { const was = b.dataset.was ||= b.textContent; b.textContent = t; clearTimeout(b.wait); b.wait = setTimeout(() => { b.textContent = was; }, 2600); };
  if (navigator.share) try { await navigator.share({ title: 'Francis Soo-Hoo, design engineer', text: 'Open this one on a laptop, with headphones:', url: D.base }); return; } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(D.base); said('Link copied'); } catch (e) { said(D.base.replace(/^https?:\/\/|\/$/g, '')); }
}
document.addEventListener('click', e => { const b = e.target.closest('[data-send], [data-is]'); if (!b) return; e.preventDefault(); if (b.dataset.is) D.set(b.dataset.is); else send(b); });

/* the figures: [the still drawing, what takes its place, its file, what starts it]. Each file comes when you get near it. */
const FIGS = [
  ['#engineer > .fig--engine', 'fig-engine', 'engine', 'initEngine'], ['#part-flywheel .fig', 'flywheel-fig', 'flywheel', 'initFlywheel'],
  ['#part-studs .part-fig', 'stud-torque'], ['#part-studs .fig.part-wide', 'stud-bench', 'studs', 'initStuds', 'part-studs'],
  ['#part-tree .fig.part-wide', 'tree-fig', 'tree', 'initTree'], ['#part-hcd > .fig.part-wide', 'hcd-fig', 'hcd', 'initHcd'], ['#track > .track-fig', 'track-fig', 'track', 'initTrack'],
  [null, 'piano-fig', 'offspec', 'initOffspec', 'offspec'],
];
async function figures() {
  const [text, { onceNear }] = await Promise.all([fetch(D.base + 'phone/figures.html').then(r => { if (!r.ok) throw r.status; return r.text(); }), import('../js/util.js')]), all = make(text), at = id => all.getElementById(id);
  document.querySelector('.off-piano').append(at('piano-fig')); document.querySelector('.off-ball .off-list').before(make('<p>Here, one against one. Pick who you play: Rookie, Pro or Advanced.</p>'), at('ball-fig'));
  for (const [where, id, file, start, near] of FIGS) {
    const still = where && document.querySelector(where), fig = still && at(id); if (still && fig) still.replaceWith(fig); if (!file) continue;
    onceNear(document.getElementById(near || id), () => import(`../js/${file}.js`).then(m => m[start]()).catch(e => { console.warn(id, e); if (still && fig) fig.replaceWith(still); }), '500px'); // (it will not start: the still drawing comes back)
  }
}

/* what only the laptop has, in pictures */
const ROOMS = [
  ['workshop', 'The workshop', 'The engine, the flywheel, the race table and the RC car. All of it runs.'],
  ['street', 'The street outside', 'Turn round at the front door: shops, a tram and the harbour.'],
  ['corridor', 'The corridor', 'Year 2, and a roof door somebody has been spraying on.'],
  ['roof', 'The roof', 'A grand piano facing the harbour. It plays.'],
  ['volley', 'Volleyball', 'Three a side: serve, receive, block and dive.'],
  ['games', 'The game room', 'Behind the curtain: a sofa and three small games.'],
  ['moto', 'The motorbike', 'Get on for a quarter of a mile at night.'],
];
const band = () => make(`<section class="lap" id="laptop" aria-labelledby="lap-h">
  <h2 id="lap-h">Only on a laptop</h2><p class="lap-lede">You are on the short version. On a laptop the same work is a building you walk through in 3D, and that is the best way to see it. Headphones help.</p>
  <ul class="lap-row">${ROOMS.map(([f, name, says]) => `<li><img src="${D.base}phone/img/${f}.webp" alt="" loading="lazy" decoding="async" width="800" height="500"><strong>${name}</strong><span>${says}</span></li>`).join('')}</ul>
  <p class="lap-acts">${SEND}<button class="lap-btn lap-btn--ghost" type="button" data-is="laptop">Open the 3D here anyway</button></p></section>`);

function start() {
  const foot = document.querySelector('.colophon, .foot'); foot?.append(make('<p class="lap-foot">Short version, for phones. <a href="?ask">Phone or laptop?</a></p>'));
  if (!D.front) { document.querySelector('.mast')?.after(make(`<aside class="lap-note"><p><b>This is the short version.</b> The full one is in 3D, on a laptop.</p>${SEND}</aside>`)); return; }
  document.querySelector('.cover-best')?.replaceWith(make(`<aside class="lap-note"><p><b>This is the short version.</b> The full one is a 3D building you walk through, <a href="#laptop">best on a laptop</a> with headphones.</p>${SEND}</aside>`));
  document.getElementById('contact').before(band()); document.querySelector('.off-roof span').textContent = 'Four recordings to listen to, and volleyball three against three. On a laptop it is a roof to stand on, with a grand piano, the harbour and three small games.';
  let to = null, moved = false; try { to = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch { } // a link to one part of the page: it stays there while the figures above it change size
  if (to) for (const t of ['wheel', 'touchmove', 'keydown']) addEventListener(t, () => { moved = true; }, { once: true, passive: true });
  const stay = () => { if (to && !moved) to.scrollIntoView({ behavior: 'instant' }); }; stay();
  figures().then(stay, e => console.warn('the figures to play with did not come', e)); // (the still drawings are there already)
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
