// What is sprayed on the wall round the roof door, and on the door: the things Francis does when he is not at work.
// Letters and pictures are strokes of a spray can: a soft edge, a hard middle, specks beside the line, and now and then a run.
const ABC = { // one line through each letter, in a box 1 by 1; a point given twice is a corner
  A: '0,1 .5,0 .5,0 1,1|.18,.64 .85,.62', B: '.05,0 .05,1|.05,.02 .8,.02 .82,.44 .1,.48|.1,.48 .98,.5 .95,1 .05,.98', C: '.95,.16 .6,-.06 .02,.15 .02,.88 .6,1.06 .95,.86', D: '.05,0 .05,1|.05,0 .95,.02 1,.98 .05,1', E: '.95,.02 .05,0 .05,0 .05,1 .05,1 .95,.98|.05,.5 .75,.48', F: '.95,.02 .05,0 .05,0 .05,1|.05,.5 .75,.48', G: '.95,.16 .55,-.06 .02,.15 .02,.88 .55,1.06 .95,.86 .95,.55 .95,.55 .55,.56', H: '.05,0 .05,1|.95,0 .95,1|.05,.5 .95,.48', I: '.5,0 .5,1', K: '.05,0 .05,1|.9,0 .1,.56 .1,.56 .95,1', L: '.05,0 .05,1 .05,1 .9,.98', M: '0,1 .1,0 .1,0 .5,.62 .5,.62 .9,0 .9,0 1,1', N: '.05,1 .05,0 .05,0 .95,1 .95,1 .95,0', O: '.55,0 .02,-.04 0,.5 .02,1.04 .5,1 .98,1.04 1,.5 .98,-.04 .45,.02', P: '.05,1 .05,0|.05,.02 .95,-.03 .98,.56 .05,.55', R: '.05,1 .05,0|.05,.02 .95,-.03 .95,.52 .12,.52 .12,.52 .95,1', S: '.92,.14 .5,-.08 .03,.12 .12,.46 .88,.54 .98,.92 .5,1.08 .04,.88', T: '0,.02 1,0|.5,0 .5,1', U: '.05,0 .02,.85 .5,1.14 .98,.85 .95,0', V: '0,0 .5,1 .5,1 1,0', W: '0,0 .25,1 .25,1 .5,.35 .5,.35 .75,1 .75,1 1,0', Y: '0,0 .5,.52|1,0 .5,.52 .5,.52 .42,1', 1: '.2,.2 .55,0 .55,0 .55,1', ',': '.4,.95 .25,1.25',
};
const strokesOf = s => s.split('|').map(l => l.split(' ').map(p => p.split(',').map(Number)));

/** A can of paint. g: the canvas; S: how many pixels to a metre; at: turns [metres right, metres up] into pixels */
function can(g, S, at, seed) {
  const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, dots = (x, y, r, n, c) => { g.fillStyle = c; for (let i = 0; i < n; i++) { const a = R() * 6.283, d = r * (.35 + R() * R() * 1.5), q = S * (.0009 + R() * R() * .0036); g.globalAlpha = .35 + R() * .5; g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, q, 0, 7); g.fill(); } g.globalAlpha = 1; };
  const run = (x, y, w, c, l = .05 + R() * .16) => { g.strokeStyle = g.fillStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + l * S); g.stroke(); g.beginPath(); g.arc(x, y + l * S, w * .78, 0, 7); g.fill(); };
  /** one line of paint through points in metres, w metres wide */
  function line(pts, c, w, drips = .12) {
    const p = pts.map(q => at(...q)), W = w * S; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = c; const path = new Path2D(); path.moveTo(...p[0]); for (let i = 1; i < p.length - 1; i++) path.quadraticCurveTo(...p[i], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2); path.lineTo(...p[p.length - 1]);
    g.shadowColor = c; g.shadowBlur = W * .75; g.globalAlpha = .6; g.lineWidth = W * .9; g.stroke(path); g.shadowBlur = 0; g.shadowColor = 'transparent'; g.globalAlpha = .9; g.lineWidth = W * .92; g.stroke(path); g.globalAlpha = 1;
    for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = L / W * 1.6 | 0; for (let k = 0; k < n; k++) dots(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, W * .9, 2, c); } if (R() < drips) { const q = p[R() * p.length | 0]; run(q[0], q[1], W * .3, c); }
  }
  /** a word by hand: x its middle, y its foot, h how high the letters are */
  function word(t, x, y, h, c, { w = h * .15, lean = .12, up = 0, gap = .34, drips } = {}) {
    const wide = q => (q === ' ' ? .55 : q === 'I' || q === '1' || q === ',' ? .4 : q === 'M' || q === 'W' ? 1.05 : .76) * h, all = [...t], L = all.reduce((s, q) => s + wide(q) + gap * h, -gap * h); let at0 = x - L / 2;
    for (const q of all) { const b = wide(q), dy = (R() - .5) * h * .12, r = (R() - .5) * .1; for (const s of strokesOf(ABC[q] || '')) if (s[0].length > 1) line(s.map(([u, v]) => { const X = at0 + u * b + (1 - v) * h * (lean + r), Y = y + dy + (1 - v) * h; return [X, Y + (X - x) * up]; }), c, w, drips); at0 += b + gap * h; }
  }
  /** characters through a stencil: the paint creeps under its edge, and it was not held quite straight */
  function stencil(t, x, y, h, c, { turn = 0, drips = 3, font = "'Noto Sans TC', 'Microsoft JhengHei', sans-serif" } = {}) {
    const [X, Y] = at(x, y), n = [...t].length, W = h * S * (n * 1.04) + 60, H = h * S * 1.5, k = document.createElement('canvas'); k.width = Math.ceil(W); k.height = Math.ceil(H); const q = k.getContext('2d'); q.font = `900 ${h * S}px ${font}`; q.textAlign = 'center'; q.fillStyle = c; q.shadowColor = c; q.shadowBlur = h * S * .07; [...t].forEach((o, i) => q.fillText(o, W / 2 + (i - (n - 1) / 2) * h * S * 1.04, H * .76)); q.shadowBlur = 0; q.globalCompositeOperation = 'destination-out'; for (let i = 0; i < n * 260; i++) { q.globalAlpha = .25 + R() * .5; const s = R() * h * S * .02; q.fillRect(R() * W, R() * H, s, s); }
    g.save(); g.translate(X, Y); g.rotate(turn); g.drawImage(k, -W / 2, -H * .76); g.restore(); for (let i = 0; i < n * 5; i++) dots(X + (R() - .5) * W, Y - H * (.06 + R() * .55), h * S * .22, 3, c); for (let i = 0; i < drips; i++) run(X + (R() - .5) * W * .8, Y - h * S * .1, h * S * .035, c);
  }
  return { R, line, word, stencil, dots, run };
}
const ring = (x, y, r, a = 0, b = 6.4, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [x + Math.cos(t) * r, y + Math.sin(t) * r]; });
const RED = '#f2555a', AMBER = '#f7ae2b', TEAL = '#2ec4a5', VIOLET = '#a07bff', CHALK = '#f1ece0';

/** the wall: 3.2 m wide and 3 m high, the door in the middle of it (nothing between -.6 and .6 below 2.2) */
export function wallArt(g, w, h) {
  const S = w / 3.2, at = (x, y) => [w / 2 + x * S, h - y * S], C = can(g, S, at, 41), { line, word, stencil } = C;
  // over the door, where it says who was here, as on every old wall
stencil('司徒到此一遊', 0, 2.36, .31, AMBER, { turn: -.014, drips: 5 }); line([[-1.12, 2.3], [-.4, 2.265], [.5, 2.275], [1.14, 2.32]], AMBER, .018, 1);
  // on the left: a keyboard that has come loose, and what is played on it at night
  { const n = 17, P = t => [-1.2 + .3 * Math.sin(t * 3.7 + .3) - .02, 2.16 - t * 1.02], N = t => { const a = P(t - .01), b = P(t + .01), l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }, K = .135, edge = (t, k) => { const p = P(t), q = N(t); return [p[0] + q[0] * k, p[1] + q[1] * k]; }, quad = (t0, t1, a, b, c) => { g.fillStyle = c; g.beginPath(); [[t0, a], [t1, a], [t1, b], [t0, b]].forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...at(...edge(...q)))); g.fill(); };
    for (let i = 0; i < n; i++) { quad(i / n, (i + .93) / n, -K, K, CHALK); C.dots(...at(...edge(i / n, -K)), .02 * S, 4, CHALK); C.dots(...at(...edge(i / n, K)), .02 * S, 4, CHALK); } for (let i = 0; i < n - 1; i++) if (![2, 6, 9, 13].includes(i)) quad((i + .66) / n, (i + 1.28) / n, K, -.02, '#15161b'); for (const t of [.2, .55, .83]) C.run(...at(...edge(t, -K)), .009 * S, CHALK);
    for (const [x, y, c, s] of [[-.76, 2.02, VIOLET, 1], [-1.45, 1.63, TEAL, .85], [-.74, 1.55, RED, .8]]) { line(ring(x, y, .026 * s, 0, 6.4, 8), c, .03 * s, 0); line([[x + .035 * s, y], [x + .045 * s, y + .17 * s], [x + .045 * s, y + .17 * s], [x + .12 * s, y + .12 * s]], c, .014 * s, 0); } }
  word('LIEBESTRAUM', -1.1, .93, .078, TEAL, { up: .04, gap: .3 }); word('AT 1 AM', -1.1, .77, .095, TEAL, { up: .04 }); word('SORRY, NEIGHBOURS', -1.1, .6, .047, CHALK, { up: .03, drips: 0 });
  // on the right: a ball on its way, tonight's plan, and the way home
  { const x = 1.12, y = 1.9, r = .23; g.fillStyle = CHALK; g.beginPath(); g.arc(...at(x, y), r * S, 0, 7); g.fill(); line(ring(x, y, r), CHALK, .02, 1); const M = (k, t) => [x + Math.cos(k + .8 * t) * r * t, y + Math.sin(k + .8 * t) * r * t]; for (const k of [.3, 2.394, 4.489]) for (const o of [0, .36, .7]) { const a = M(k, o), e = k + .8 + 2.094 * (1 - o), b = [x + Math.cos(e) * r * .97, y + Math.sin(e) * r * .97], q = M(k + 2.094 * (1 - o * .82), .56 + o * .3); line([a, q, b], '#15161b', .0095, 0); } for (const [d, l] of [[-.14, .2], [-.02, .24], [.1, .17]]) line([[x - r * 1.02 + d * .4 - .02, y - .2 + d * -.9], [x - r * 1.02 + d * .4 - .02 - l * .42, y - .2 + d * -.9 - l]], RED, .016, 0); }
  stencil('今晚打波', 1.12, 1.3, .2, RED, { turn: .035, drips: 2 }); word('BRING KNEE PADS', 1.1, 1.17, .05, CHALK, { drips: 0, up: -.03 });
  { const X = .79, Y = .72, k = .62, p = (...a) => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([X + a[i] * k, Y + a[i + 1] * k]); return o; }, c = AMBER, L = .017; // two wheels
    line(ring(X + .17 * k, Y + .17 * k, .155 * k), c, .024, .4); line(ring(X + .92 * k, Y + .17 * k, .155 * k), c, .024, .4); line(p(.17, .17, .46, .22, .46, .22, .62, .2), c, L, 0); line(p(.92, .17, .76, .56, .76, .56, .7, .66, .7, .66, .62, .66), c, L, 0); line(p(-.02, .56, .16, .47, .34, .45, .44, .47, .56, .6, .72, .56, .78, .5), c, .024, 0); line(p(.34, .45, .4, .22, .4, .22, .66, .2, .72, .42), c, L, 0); line(p(.7, .6, .88, .56, .9, .4, .74, .3), c, L, .6); line(p(.06, .33, .22, .27, .44, .13), c, .013, 0); for (const y of [.12, .3, .46]) line(p(-.05 - y * .1, y, -.2 - y * .05, y + .01), CHALK, .008, 0); }
  word('TWO WHEELS HOME', 1.1, .6, .05, AMBER, { drips: 0, up: .02, gap: .3 });
}
/** the door leaf: 1 m wide and 2.1 m high, its window panes at 1.2 to 1.86 and the bar at 1.02 */
export function doorArt(g, w, h) {
  const S = w, at = (x, y) => [w / 2 + x * S, h - y * S], C = can(g, S, at, 97), { line, word, stencil } = C;
  stencil('天台', -.02, .52, .37, AMBER, { turn: -.03, drips: 4 }); word('ROOF', 0, .32, .115, CHALK, { up: .03, gap: .5 }); line([[0, 1.14], [.012, 1.4], [0, 1.72]], CHALK, .024, 0); line([[-.085, 1.58], [0, 1.74], [0, 1.74], [.085, 1.57]], CHALK, .024, 1);
  const slap = (x, y, a, bw, bh, c, draw) => { g.save(); g.translate(...at(x, y)); g.rotate(a); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-bw * S / 2 + 3, -bh * S / 2 + 4, bw * S, bh * S); g.fillStyle = c; g.beginPath(); g.roundRect(-bw * S / 2, -bh * S / 2, bw * S, bh * S, 7); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; draw(bw * S, bh * S); g.restore(); }, say = (t, y, s, c, W, m) => { g.fillStyle = c; g.font = `900 ${s}px Archivo, 'Noto Sans TC', sans-serif`; g.fillText(t, 0, y, m); }; // stickers
  slap(-.31, 1.97, -.07, .24, .1, '#1c4fb8', (a, b) => say('廣東話 OK', 2, b * .5, CHALK, 900, a * .9)); slap(-.41, 1.0 - .1, .09, .13, .13, CHALK, (a, b) => { g.fillStyle = '#15161b'; g.fillRect(-a * .4, -b * .34, a * .8, b * .5); for (let i = 0; i < 5; i++) { g.fillStyle = '#fff'; g.fillRect(-a * .38 + i * a * .154, -b * .32, a * .14, b * .46); } g.fillStyle = '#15161b'; for (const i of [0, 1, 3]) g.fillRect(-a * .27 + i * a * .154, -b * .32, a * .09, b * .28); say('ENCORE', b * .32, b * .19, '#15161b', 900, a * .84); });
  slap(.4, .9, -.1, .15, .1, RED, (a, b) => { say('ONE MORE', -b * .19, b * .34, '#15161b', 900, a * .88); say('GAME', b * .22, b * .4, CHALK, 900, a * .88); });
}
