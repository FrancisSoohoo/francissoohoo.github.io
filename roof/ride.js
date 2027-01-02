// The milk tea run, without any picture: the bike, the road, and a full cup on the tank. What counts is not how fast you are but what
// is still in the cup, and how hot it is. Tea in a cup swings like a pendulum: it runs to the back when you pull away, to the front when
// you brake, and it goes on swinging for a while. Whatever stands higher than the rim is gone.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), G = 9.81;
export const ROAD = { far: 600, box: 9, wall: 4.45, lanes: [-2.35, 2.35] }; // how far to go, how long the green box is, how far you can steer to the side
export const CUP = { R: .056, H: .088, full: .0095 }; // the cup inside, and how far under the rim the tea stands when you set off
export const MOST = 30; // the most anybody tips
export const FREE = .175; // how far the bike leans (10 degrees) before the tea comes near the rim: short taps stay under it, a key held down does not
/** what is in your way. s: metres from the start, x: to the side, v: how fast it goes */
export const ORDERS = [
  { name: 'One milk tea', zh: '熱奶茶', say: 'An empty road and two bumps.', list: [['hump', 210], ['hole', 330, -2.3], ['hump', 430]] },
  { name: 'Friday night', zh: '星期五', say: 'Taxis, minibuses and holes in the road.', list: [['hole', 95, 1.9], ['taxi', 90, -2.35, 6.2], ['hump', 185], ['hole', 232, -2.2], ['bus', 205, 2.35, 5.4], ['hole', 300, 2.2], ['hole', 318, -2.9], ['taxi', 300, -2.35, 6], ['hump', 395], ['taxi', 385, 2.35, 5.6], ['hole', 470, -1.9], ['hole', 505, 2.4]] },
  { name: 'Typhoon signal 3', zh: '三號風球', say: 'All of that, and wind from the side.', wind: 1, list: [['taxi', 75, 2.35, 6], ['hole', 120, -2.4], ['hole', 150, 2.1], ['hump', 200], ['bus', 165, -2.35, 5.4], ['hole', 268, 2.5], ['hole', 300, -2.5], ['taxi', 275, 2.35, 6.2], ['hole', 352, .2], ['hump', 410], ['taxi', 375, -2.35, 5.8], ['hole', 462, -2.6], ['hole', 490, 2.0], ['hump', 540]] },
];
const SIZE = { taxi: [4.5, 1.8], bus: [6.4, 2.1] }, soft = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

export function makeTea(order, rnd = Math.random) {
  const O = ORDERS[order], m = {
    s: 0, x: ROAD.lanes[0], v: 0, vx: 0, a: 0, ax: 0, th: 0, br: 0, st: 0, gas: false, brake: false, turn: 0, lean: 0, hold: 0, as: 0, t: 0, hot: 88, rpm: 1500, gear: 1, over: false, past: false, moved: false,
    sx: 0, sz: 0, wx: 0, wz: 0, air: 0, gap: CUP.full, lost: 0, wind: 0, blow: 0, next: 4, hits: 0, heave: 0, hv: 0, held: 0,
    list: O.list.map(([kind, s, x = 0, v = 0]) => ({ kind, s, x, v, done: false, go: v })), on() {},
    get tea() { return clamp((CUP.H - m.gap) / (CUP.H - CUP.full), 0, 1); }, // 1: all of it
    get warm() { return clamp((m.hot - 46) / 26, 0, 1); }, get tip() { return Math.round(MOST * m.tea ** 1.5 * m.warm * (m.past ? .7 : 1)); },
    /** a knock: the cup jumps, the tea swings. k: how hard (1 is a hole at 50 km/h) */
    knock(k, side = 0) { m.wx += (rnd() < .5 ? -1 : 1) * 1.9 * k; m.wz += side * 2.2 * k + (rnd() - .5) * 1.2 * k; m.hv += 1.1 * k; m.spill(.0075 * k * soft(.045, .006, m.gap)); },
    spill(d) { if (d <= 0) return; const was = m.gap; m.gap = Math.min(CUP.H, m.gap + d); m.lost += m.gap - was; m.air = Math.min(1, m.air + (m.gap - was) * 240); },
    step(h) {
      if (m.over) return; if (m.gas) m.moved = true; if (m.moved) { m.t += h; m.hot = 24 + 64 * Math.exp(-m.t / 185); }
      if (m.gas && !m.brake) m.th = clamp(Math.max(m.th, .2) + h / 1.9, 0, 1); else m.th = Math.max(0, m.th - h * (m.brake ? 4 : 1.1)); /* (a tap counts, and taps add up: the throttle closes slower than it opens) */ m.br = clamp(m.br + (m.brake ? h / 1.35 : -h * 4), 0, 1); m.st += clamp(m.turn - m.st, -h * 3.4, h * 3.4);
      // ahead: the longer you hold, the more it pulls
      const pull = m.th ** 1.7 * 6.4 * clamp(1.25 - m.v / 52, 0, 1), stop = m.v > .02 ? m.br ** 1.4 * 7.8 + .12 + m.v * m.v * .0011 + (m.th < .05 ? .5 * Math.min(1, m.v / 6) : 0) : 0, a = pull - stop; m.v += a * h; if (m.v < .02) m.v = m.th > .02 && !m.brake ? Math.max(0, m.v) : 0; m.a += ((m.v > 0 ? a : 0) - m.a) * Math.min(1, h * 22); m.s += m.v * h;
      // to the side: a tap leans the bike a little; the longer you hold, the further it goes down and the quicker it turns
      if (O.wind) { m.next -= h; if (m.next < 0) { if (m.blow) { m.blow = 0; m.next = 3.5 + rnd() * 4; } else { m.blow = m.moved ? rnd() < .5 ? -1 : 1 : 0; m.next = 1.5 + rnd() * .8; if (m.blow) m.on('wind', m.blow); } } m.wind += (m.blow - m.wind) * Math.min(1, h * 2.4); }
      m.hold = m.turn && m.turn * m.held >= 0 ? Math.min(1, m.hold + h / .95) : m.turn ? 0 : Math.max(0, m.hold - h * 3); m.held = m.turn || m.held; const go = m.st * (1.5 + m.v * .12) * clamp(m.v / 4, 0, 1), most = 2.3 + 2.9 * m.hold * m.hold, as = clamp((go - m.vx) * (m.turn ? 3.6 : 2.6), -most, most), ax = as + m.wind * 1.5 * clamp(m.v / 8, 0, 1); m.vx += ax * h; m.ax += (ax - m.ax) * Math.min(1, h * 16); m.as += (as - m.as) * Math.min(1, h * 16); m.x += m.vx * h; m.lean += (Math.atan(m.as / G) * .78 - m.lean) * Math.min(1, h * 7);
      if (Math.abs(m.x) > ROAD.wall) { const e = Math.sign(m.x); if (Math.abs(m.vx) > .5) { m.knock(.25 + Math.abs(m.vx) * .16, -e); m.on('wall', e); m.hits++; } m.x = e * ROAD.wall; m.vx = 0; m.v *= 1 - h * .7; }
      // in the way
      for (const o of m.list) {
        if (o.v) { const l = SIZE[o.kind], d = o.s - m.s, near = Math.abs(o.x - m.x) < l[1] / 2 + .36; o.s += o.v * h; o.v += (o.go - o.v) * Math.min(1, h * .8); if (near && d > 0 && d < l[0] / 2 + .95) { const hard = Math.max(0, m.v - o.v); m.s = o.s - l[0] / 2 - .96; m.v = Math.max(0, Math.min(m.v, o.v) - .6); if (hard > .8) { m.knock(.7 + hard * .22); m.hits++; m.on(o.kind, hard); } } else if (near && Math.abs(d) < l[0] / 2 + .95) { const e = Math.sign(m.x - o.x) || 1; if (Math.abs(m.vx) > .4 && !(o.cool > m.t)) { m.knock(.6, e); m.hits++; m.on(o.kind, 1); o.cool = m.t + 1; } m.x = o.x + e * (l[1] / 2 + .37); m.vx = e * .6; } }
        else if (!o.done && m.s > o.s) { o.done = true; if (o.kind === 'hump') { const k = clamp((m.v - 5.2) / 9, 0, 1.8); m.knock(.03 + k); m.on('hump', k); if (k > .25) m.hits++; } else if (Math.abs(m.x - o.x) < .72) { m.knock(.35 + m.v / 20); m.hits++; m.on('hole', m.v / 14); } }
      }
      // the tea: two pendulums, one along the road and one across. While the bike leans only a little, most of the sideways pull is gone; further down the cup hangs crooked, and the tea goes for the rim
      const w = 8.6, z = .085, tilt = Math.sign(m.lean) * Math.max(0, Math.abs(m.lean) - FREE) * 1.5; for (const [k, v, to] of [['sx', 'wx', -m.a / G], ['sz', 'wz', -m.ax * .2 / G - tilt]]) { m[v] += (w * w * (to - m[k]) - 2 * z * w * m[v]) * h; m[k] += m[v] * h; } m.hv -= m.heave * 900 * h + m.hv * 16 * h; m.heave += m.hv * h;
      const high = CUP.R * Math.hypot(m.sx, m.sz) - m.gap; if (high > 0) m.spill(high * 6 * h); m.air = Math.max(0, m.air - h * 2.2);
      const G2 = [0, 9, 16, 24, 33]; while (m.gear < 5 && m.v > G2[m.gear] * 1.05) m.gear++; while (m.gear > 1 && m.v < G2[m.gear - 1] * .82) m.gear--; const top = [0, 13, 20, 28, 37, 48][m.gear], r = Math.max(1450 + m.th * 900, m.v / top * 9800); m.rpm += (r - m.rpm) * Math.min(1, h * 9);
      if (m.s > ROAD.far + ROAD.box && !m.past) { m.past = true; m.on('past'); } if (m.s > ROAD.far && m.v < .05 && !m.gas || m.s > ROAD.far + 130) { m.over = true; m.v = 0; m.on('there'); } if (m.t > 150) { m.over = true; m.on('there'); }
    },
  };
  return m;
}
/** What you should be doing now, in a few words. Only the next thing. */
export function advice(m, K) { // K: the names of the keys
  const d = ROAD.far - m.s, near = m.list.filter(o => !o.done && o.s > m.s && o.s - m.s < (o.v ? 34 : 75)).sort((a, b) => a.s - b.s), stop = m.v * m.v / 5; if (m.air > .12 && Math.abs(m.lean) > FREE * .8) return `Spilling: leaning too far. Steer in short taps`; if (m.air > .12 && m.th > .25 && m.a > 1) return `Spilling: let go of ${K.gas} for a moment`; if (m.air > .12 && m.brake && m.a < -1) return `Spilling: brake in short taps`; if (!m.moved || (m.v < .6 && d > 30)) return `Hold ${K.gas}, gently: the tea runs to the back`;
  if (d > 0 && d <= 30 && m.v < .6) return `A little further: ${K.gas}`; if (d < 0) return m.past ? `Too far. ${K.brake} to stop, they will come to you` : 'Stop here'; if (d < Math.max(60, stop + 45)) return d < stop + 12 ? `Hold ${K.brake}: stop in the green box` : `The green box in ${Math.round(d / 10) * 10} m: get slower`;
  const o = near.find(o => o.kind === 'hump' ? m.v > 5.7 && o.s - m.s < 14 + Math.max(0, m.v * m.v - 31) / 2.6 : o.v ? Math.abs(o.x - m.x) < 1.6 && m.v > o.v + .5 : Math.abs(o.x - m.x) < 1.1); if (o) return o.kind === 'hump' ? `Bump ahead: slower than 20 km/h` : o.v ? `Overtake: short taps of ${K.side}` : `Hole ahead: tap ${K.side}`;
  if (m.wind && Math.abs(m.wind) > .4) return `Wind from the ${m.wind > 0 ? 'left' : 'right'}: steer against it`; return m.v >= 9 ? '' : near.some(o => o.kind === 'hump' && o.s - m.s < 26) ? 'Slow enough: roll over it' : `Hold ${K.gas}`;
}
