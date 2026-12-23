// "How it works": live wires in the overview, and the wiring drawings with a per-circuit zoom.
// Drawings are Francis's own (project/wiring diagram 17 Dec), used unchanged.
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = (n, a = {}) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };

  /* ---------- overview wires, with pulses at 90 BPM ---------- */
  const wrap = document.querySelector('.flow-wrap'), wires = document.getElementById('flow-wires');
  const core = wrap.querySelector('.node--core');
  function drawWires() {
    wires.innerHTML = '';
    if (getComputedStyle(wires).display === 'none') return;
    const W = wrap.getBoundingClientRect(), C = core.getBoundingClientRect();
    const ins = [...wrap.querySelectorAll('.node--in')], outs = [...wrap.querySelectorAll('.node--out')];
    const make = (nodes, side) => nodes.forEach((n, i) => {
      const r = n.getBoundingClientRect();
      const spread = (i - (nodes.length - 1) / 2) * Math.min(26, C.height / (nodes.length + 1));
      const cy = C.top + C.height / 2 + spread - W.top;
      let x1, y1, x2, y2;
      if (side === 'in') { x1 = r.right - W.left; y1 = r.top + r.height / 2 - W.top; x2 = C.left - W.left; y2 = cy; }
      else { x1 = C.right - W.left; y1 = cy; x2 = r.left - W.left; y2 = r.top + r.height / 2 - W.top; }
      const mx = (x1 + x2) / 2, d = `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`;
      const c = n.dataset.c || '#9aa3b2';
      wires.append(el('path', { d, fill: 'none', stroke: c, 'stroke-opacity': .45, 'stroke-width': 2 }));
      if (!reduce) {
        const dot = el('circle', { r: 4, fill: c });
        dot.append(el('animateMotion', { dur: '1.333s', repeatCount: 'indefinite', path: d, begin: `${(side === 'in' ? 0 : 0.667) + i * 0.1667}s` }));
        dot.style.filter = `drop-shadow(0 0 6px ${c})`;
        wires.append(dot);
      }
    });
    make(ins, 'in'); make(outs, 'out');
  }
  new ResizeObserver(drawWires).observe(wrap);
  document.fonts?.ready.then(drawWires);

  /* ---------- wiring viewer ---------- */
  const DRAW = {
    sch: { src: 'media/wiring/schematic.svg', vb: [100, 95, 2480, 1485] },
    bb: { src: 'media/wiring/wiring.svg', vb: [0, 0, 2000, 1150] },
  };
  // Regions in each drawing's own coordinates. Schematic: the circuit's panel through to the Bela pins.
  const BB = {
    L0: [30, 20, 1000, 420], pad: [1100, 80, 380, 400], joy: [1630, 80, 350, 180], amp: [1630, 300, 350, 130],
    A: [170, 530, 490, 520], B: [810, 530, 590, 520], pA: [5, 590, 200, 390], pB: [645, 590, 200, 390], bela: [1440, 490, 330, 570],
  };
  const C = {
    '': {
      name: 'The whole board', sub: 'One Bela, two breadboards, two power boards', c: '#ecebe6', sch: [[100, 95, 2480, 1485]], bb: [[0, 0, 2000, 1150]],
      what: 'Inputs on the left of the schematic, actuators on the right, the Bela in the middle. Pick a circuit to zoom into it.',
      pins: [['A0–A2', 'Joystick X, Y and palm pressure'], ['D0–D3', 'Launcher motors'], ['D4–D6', 'Solenoid tappers'], ['D7–D10', 'Launcher limit switches'], ['D11', 'Joystick button'], ['OUT L', 'Bass haptic amp']],
      notes: ['Breadboard A: motor drivers and joystick. Breadboard B: solenoids, switches and the pressure sensor.', 'Level L0 holds the four launchers; level L1 is the haptic module under your palm.'],
    },
    joy: {
      name: 'Joystick', sub: 'KY-023 analogue joystick', c: '#9aa3b2', sch: [[120, 120, 1130, 400]], bb: [BB.joy, BB.A, BB.bela],
      what: 'The only control. Push a direction to play a voice: left Kick, up Snare, right Hi-hat, down Bass. Press to pause or resume; hold about 2 s to clear.',
      pins: [['A0', 'VRx, left / right'], ['A1', 'VRy, up / down'], ['D11', 'SW button, 10 kΩ pull-up to +3.3 V']],
      notes: ['Powered from +3.3 V, so its outputs can never exceed the Bela’s input range.'],
    },
    fsr: {
      name: 'Palm pressure', sub: 'FSR402 force-sensing resistor', c: '#f0a20b', sch: [[120, 560, 1130, 170]], bb: [BB.pad, BB.B, BB.bela],
      what: 'Sits in the middle of the palm pad and tells the Bela when a hand is resting on it.',
      pins: [['A2', 'Divider midpoint']],
      notes: ['Voltage divider: FSR from +3.3 V, 10 kΩ to ground, so pressing harder raises the reading.'],
    },
    sw: {
      name: 'Launcher limit switches', sub: '2 big V-type + 2 small roller micro-switches', c: '#4b8df8', sch: [[120, 770, 1130, 450]], bb: [BB.L0, BB.B, BB.bela],
      what: 'One per launcher. Each tells the Bela when its rack is pulled down and cocked, so the motor stops and the launcher waits for its beat.',
      pins: [['D7', 'Launcher 1'], ['D8', 'Launcher 2'], ['D9', 'Launcher 3'], ['D10', 'Launcher 4']],
      notes: ['NO to the pin, COM to ground, 10 kΩ pull-up: the pin reads LOW when cocked.', 'We found the small roller switch could stick (see the build photos).'],
    },
    mot: {
      name: 'Launcher motors', sub: '2 × DRV8833 driving 4 × TT gear motors', c: '#e5484d', sch: [[1000, 120, 1560, 510]], bb: [BB.L0, BB.A, BB.bela],
      what: 'Each motor turns a pinion that pulls its rack down against a spring; when the teeth run out the rack springs up and fires the ball up its tube.',
      pins: [['D2', 'Launcher 1, board 2 IN3'], ['D3', 'Launcher 2, board 2 IN1'], ['D0', 'Launcher 3, board 1 IN3'], ['D1', 'Launcher 4, board 1 IN1']],
      notes: ['220 Ω in series with every input.', 'One direction only: IN2 and IN4 tied to ground (coast).', '1 kHz software PWM sets the speed. Launchers numbered 1–4 left to right, front view.'],
    },
    tap: {
      name: 'Solenoid tappers', sub: '3 × IRLZ44N MOSFET + push solenoid', c: '#c084fc', sch: [[1000, 650, 1560, 480]], bb: [BB.pad, BB.B, BB.pB, BB.bela],
      what: 'Short taps on Kick, Snare and Hi-hat that you feel through the palm pad.',
      pins: [['D4', 'Kick'], ['D5', 'Snare'], ['D6', 'Hi-hat']],
      notes: ['Logic-level MOSFET switches each coil from +5 V on the low side, through a 220 Ω gate resistor.', '1N4007 flyback diode across each coil; 10 kΩ gate pull-down keeps it off at boot.', 'Pulses of 50 ms or less, with a 1000 µF bulk capacitor on the +5 V rail.'],
    },
    bass: {
      name: 'Bass haptic', sub: 'PAM8302 amp + 50 mm 4 Ω speaker', c: '#8a5cf6', sch: [[1000, 1170, 1560, 390]], bb: [BB.amp, BB.pad, BB.bela],
      what: 'The bass is felt rather than heard: 180 Hz pulses from the Bela’s audio output drive a speaker under the palm pad.',
      pins: [['OUT L', 'A+ via the 3.5 mm jack tip'], ['AGND', 'A− via the jack sleeve']],
      notes: ['Class-D, 2.5 W, VIN +5 V, shutdown pin left open.', 'Bridged output: neither speaker lead ever goes to ground.', 'Jack ring (R) not connected; the 180 Hz pulses are on audio channel 0.'],
    },
    pwr: {
      name: 'Power', sub: '2 × DSDE power board + laptop USB', c: '#f87171', sch: [[120, 1260, 1130, 300]], bb: [BB.pA, BB.pB, BB.bela],
      what: 'Actuators and logic are powered separately: motors, solenoids and the amp draw from power banks; the Bela runs from the laptop.',
      pins: [['+5 V', 'Motors, solenoids, amp'], ['+3.3 V', 'Joystick, FSR, pull-ups'], ['GND', 'One net, tied to Bela GND']],
      notes: ['DSDE rev A2 boards (switch and current monitor), each fed by a USB-C power bank.', 'Bela I/O is 3.3 V: never 5 V on a pin.'],
    },
  };

  const wv = document.getElementById('wv'), host = document.getElementById('wv-svg'), card = document.getElementById('wcard'), box = document.getElementById('wiring');
  const tabs = { sch: document.getElementById('tab-sch'), bb: document.getElementById('tab-bb') };
  const btns = [...document.querySelectorAll('.circuits button')];
  const cache = {};
  let mode = 'sch', svg = null, vb = null, cur = '', anim = 0, shade = null, holes = null;

  const setVB = v => { vb = v; svg?.setAttribute('viewBox', v.map(n => n.toFixed(1)).join(' ')); };
  const union = rs => { const x = Math.min(...rs.map(r => r[0])), y = Math.min(...rs.map(r => r[1])), X = Math.max(...rs.map(r => r[0] + r[2])), Y = Math.max(...rs.map(r => r[1] + r[3])); return [x, y, X - x, Y - y]; };
  // Fit a box into the viewer's aspect ratio, with padding.
  function fit(r, pad = 0.06) {
    const full = DRAW[mode].vb, ar = wv.clientWidth && wv.clientHeight ? wv.clientWidth / wv.clientHeight : full[2] / full[3];
    let [x, y, w, h] = r; x -= w * pad; y -= h * pad; w *= 1 + 2 * pad; h *= 1 + 2 * pad;
    if (w / h > ar) { const nh = w / ar; y -= (nh - h) / 2; h = nh; } else { const nw = h * ar; x -= (nw - w) / 2; w = nw; }
    return [x, y, w, h];
  }
  function tween(to) {
    cancelAnimationFrame(anim);
    if (reduce || !vb) { setVB(to); return; }
    const from = vb.slice(), t0 = performance.now(), D = 650;
    const step = t => { const k = Math.min(1, (t - t0) / D), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      setVB(from.map((f, i) => f + (to[i] - f) * e)); if (k < 1) anim = requestAnimationFrame(step); };
    anim = requestAnimationFrame(step);
  }
  function highlight(rs) {
    holes.innerHTML = '';
    const full = DRAW[mode].vb;
    holes.append(el('rect', { x: full[0] - 5000, y: full[1] - 5000, width: full[2] + 10000, height: full[3] + 10000, fill: '#fff' }));
    if (rs) rs.forEach(r => holes.append(el('rect', { x: r[0], y: r[1], width: r[2], height: r[3], rx: 16, fill: '#000' })));
    shade.style.opacity = rs ? 1 : 0;
  }
  function renderCard(id) {
    const d = C[id];
    card.style.setProperty('--c', d.c);
    card.innerHTML = `<h4></h4><p class="wc-sub"></p><p class="wc-what"></p><h5>Bela pins</h5><table><tbody></tbody></table><h5>Design notes</h5><ul></ul>`;
    card.querySelector('h4').textContent = d.name;
    card.querySelector('.wc-sub').textContent = d.sub;
    card.querySelector('.wc-what').textContent = d.what;
    const tb = card.querySelector('tbody');
    d.pins.forEach(([a, b]) => { const tr = document.createElement('tr'); tr.innerHTML = '<td></td><td></td>'; tr.children[0].textContent = a; tr.children[1].textContent = b; tb.append(tr); });
    const ul = card.querySelector('ul');
    d.notes.forEach(n => { const li = document.createElement('li'); li.textContent = n; ul.append(li); });
  }
  function show(id, instant) {
    cur = id;
    btns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === id))); box.classList.toggle('is-whole', !id);
    renderCard(id);
    if (!svg) return;
    const rs = id ? C[id][mode] : null;
    highlight(rs);
    const target = id ? fit(union(rs)) : fit(DRAW[mode].vb, 0);
    instant ? setVB(target) : tween(target);
  }
  const get = m => cache[m] ||= fetch(DRAW[m].src).then(r => r.ok ? r.text() : Promise.reject()).catch(() => { cache[m] = null; return ''; });
  async function load(m) {
    mode = m;
    Object.entries(tabs).forEach(([k, t]) => { t.setAttribute('aria-selected', String(k === m)); t.tabIndex = k === m ? 0 : -1; });
    wv.classList.toggle('bb', m === 'bb');
    const text = await get(m); if (mode !== m || !text) return; // (the other drawing was asked for in the meantime, or there is none)
    host.innerHTML = text;
    svg = host.querySelector('svg');
    svg.removeAttribute('width'); svg.removeAttribute('height');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', m === 'sch' ? 'PULSYNC circuit schematic: joystick, palm pressure sensor, limit switches and power on the left; launcher motors, solenoid tappers and bass haptic on the right; the Bela in the middle.' : 'PULSYNC breadboard layout: launchers on level L0, the haptic module on L1, breadboards A and B, two power boards and the Bela.');
    const defs = el('defs'), mask = el('mask', { id: 'wv-mask-' + m, maskUnits: 'userSpaceOnUse', x: -9000, y: -9000, width: 20000, height: 20000 });
    holes = mask; defs.append(mask); svg.append(defs);
    shade = el('rect', { x: -9000, y: -9000, width: 20000, height: 20000, fill: '#0b0f16', 'fill-opacity': .74, mask: `url(#wv-mask-${m})`, class: 'wv-shade', 'pointer-events': 'none' });
    shade.style.opacity = 0;
    svg.append(shade);
    vb = null;
    show(cur, true);
  }

  // pan and zoom
  const zoomAt = (k, cx = .5, cy = .5) => {
    cancelAnimationFrame(anim);
    const [x, y, w, h] = vb, full = DRAW[mode].vb;
    const nw = Math.min(full[2] * 1.2, Math.max(full[2] / 8, w * k)), nh = nw * h / w;
    setVB([x + (w - nw) * cx, y + (h - nh) * cy, nw, nh]);
  };
  wv.addEventListener('wheel', e => { if (!svg || !(e.ctrlKey || e.metaKey || wv.closest('.a3'))) return; // on the large sheet there is nothing else to scroll
    e.preventDefault(); const r = wv.getBoundingClientRect(); zoomAt(e.deltaY > 0 ? 1.15 : 1 / 1.15, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); }, { passive: false });
  let drag = null;
  wv.addEventListener('pointerdown', e => { if (!svg || e.pointerType === 'touch' || e.target.closest('button')) return; drag = { x: e.clientX, y: e.clientY, vb: vb.slice() }; wv.setPointerCapture(e.pointerId); cancelAnimationFrame(anim); });
  wv.addEventListener('pointermove', e => { if (!drag) return; const r = wv.getBoundingClientRect(), s = drag.vb[2] / r.width; setVB([drag.vb[0] - (e.clientX - drag.x) * s, drag.vb[1] - (e.clientY - drag.y) * s, drag.vb[2], drag.vb[3]]); });
  const end = () => { drag = null; };
  wv.addEventListener('pointerup', end); wv.addEventListener('pointercancel', end);
  document.getElementById('wv-in').onclick = () => zoomAt(1 / 1.4);
  document.getElementById('wv-out').onclick = () => zoomAt(1.4);
  document.getElementById('wv-fit').onclick = () => show(cur);

  btns.forEach(b => b.addEventListener('click', () => show(b.dataset.id)));
  tabs.sch.onclick = () => load('sch');
  tabs.bb.onclick = () => load('bb');
  document.querySelector('.tabs').addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const n = mode === 'sch' ? 'bb' : 'sch'; load(n).then(() => tabs[n].focus()); }
  });

  // the same drawing in a larger frame (the page's own, the laptop's, the sheet on the desk): fit it again
  new ResizeObserver(() => { if (svg) show(cur, true); }).observe(wv);

  // The schematic is put in when the section comes near, or in the first quiet moment: the sheet on the studio's desk must not open empty.
  const first = () => { if (io) { io.disconnect(); io = null; if (mode === 'sch') load('sch'); } };
  let io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) first(); }, { rootMargin: '400px' });
  io.observe(wv);
  addEventListener('load', () => (window.requestIdleCallback || (f => setTimeout(f, 900)))(() => { first(); get('bb'); }, { timeout: 4000 }));
  renderCard(''); box.classList.add('is-whole');
})();
