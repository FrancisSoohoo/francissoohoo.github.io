// The volleyball match on the laptop: two against two, seen from the side, first to seven. You are the one with the mark over
// their head; the other three play by themselves. Three touches a side, nobody twice in a row: a pass, a set, an attack. The
// rules, the ball and the players' heads are the class Match, which knows nothing of the screen; under it the drawing.
import { makePlayer, movePlayer, drawPlayer } from './players.js';

const NET = 500, TOP = 200, R = 12, G = 1250, GP = 1500, JUMP = 600, UP = .36, LEFT = 60, RIGHT = 940, WIN = 7; // 82 of these to the metre; heights are up from the floor
const LOW = 66, HANDS = 172, HIT = 290; // where a ball is played: on the forearms, over the head, at the top of a jump
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), rnd = (a, b) => a + Math.random() * (b - a), soft = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
export const LEVELS = [{ name: 'Friendly', zh: '街坊', speed: 262, q: .5, wide: .3, block: .1, react: .34, power: .6, sees: 1, help: .62 }, { name: 'Club', zh: '校隊', speed: 318, q: .68, wide: .22, block: .34, react: .2, power: .78, sees: 2, help: .45 }, { name: 'League', zh: '甲組', speed: 346, q: .77, wide: .17, block: .5, react: .11, power: .92, sees: 3, help: 0 }];
const act = (p, a) => { if (p.act !== a) { p.act = a; p.actT = 0; } };

export class Match {
  constructor({ level = 1, demo = false, on = () => {} } = {}) { this.on = on; this.demo = demo; this.L = LEVELS[level]; this.ps = [makePlayer(-1, 0, 'gold', 0, 7), makePlayer(-1, 1, 'gold', 1, 4), makePlayer(1, 2, 'blue', 2, 9), makePlayer(1, 3, 'blue', 3, 2)]; this.ps.forEach((p, i) => { p.z = i % 2 ? -.4 : .42; p.x = NET + p.side * (i % 2 ? 160 : 330); }); this.dir = 0; this.want = 0; this.aim = null; this.clock = 0; this.ball = { x: 0, h: 0, vx: 0, vh: 0, rot: 0, spin: 0 }; this.fresh(); }
  get you() { return this.demo ? null : this.ps[0]; }
  fresh(level) { if (level !== undefined) this.L = LEVELS[level]; this.score = [0, 0]; this.turn = [0, 0]; this.over = false; this.label = null; this.setup(-1); }
  setup(side) { this.phase = 'wait'; this.since = 0; this.serving = side; const t = side < 0 ? 0 : 1; this.server = this.ps[t * 2 + this.turn[t] % 2]; this.side = side; this.n = 0; this.last = null; this.next = null; this.rally = 0; for (const p of this.ps) { act(p, ''); p.busy = 0; } this.on('serve', 0, NET); }
  mates(p) { return this.ps.filter(q => q.side === p.side && q !== p); }

  /* ---------- the ball ---------- */
  timeTo(h) { const b = this.ball, d = b.vh * b.vh + 2 * G * (b.h - h); return d < 0 ? -1 : (b.vh + Math.sqrt(d)) / G; }
  /** Sends the ball over the net so that it lands at x, in about T seconds, no faster than fast. */
  send(x, T, fast = 900, gap = 10) { const b = this.ball; let best = null; for (let t = .2; t < 2.3; t += .02) { const vx = (x - b.x) / t, vh = (R - b.h) / t + G * t / 2; if (Math.hypot(vx, vh) > fast) continue; const n = (NET - b.x) / vx; if (n > 0 && b.h + vh * n - G * n * n / 2 < TOP + R + gap) continue; if (!best || Math.abs(t - T) < Math.abs(best.t - T)) best = { t, vx, vh }; } if (!best) { const t = 1.35; best = { t, vx: (x - b.x) / t, vh: (R - b.h) / t + G * t / 2 }; } b.vx = best.vx; b.vh = best.vh; return Math.hypot(b.vx, b.vh); }
  /** Sends it up to a height, to come down at x where somebody wants it at height h. */
  loft(x, top, h) { const b = this.ball; top = Math.max(top, b.h + 40, h + 20); b.vh = Math.sqrt(2 * G * (top - b.h)); b.vx = clamp((x - b.x) / (b.vh / G + Math.sqrt(2 * (top - h) / G)), -520, 520); }

  /* ---------- who plays it next, where and when ---------- */
  plan(noJump) {
    const b = this.ball, t0 = this.timeTo(R); if (t0 < 0) return; const lx = b.x + b.vx * t0, side = lx < NET ? -1 : 1, n = side === this.side ? this.n : 0; if (n >= 3 || lx < LEFT - 190 || lx > RIGHT + 190) { this.next = null; return; }
    const top = b.h + Math.max(0, b.vh) ** 2 / (2 * G); let h = n === 2 && top > HIT + 8 && !noJump ? HIT : top > HANDS + 14 && (n > 0 || Math.hypot(b.vx, b.vh) < 640) ? HANDS : LOW; const tc = this.timeTo(h), x = b.x + b.vx * tc, far = h === HIT ? 80 : h === LOW ? 50 : 14, who = this.ps.filter(p => p.side === side && !(n > 0 && p === this.last)).map(p => [p, Math.abs(x + side * far - p.x) / (p === this.you ? 440 : 360) + (p.busy > 0 ? p.busy : 0)]).sort((a, c) => a[1] - c[1])[0]?.[0];
    if (h === HIT && Math.abs(x - NET) > 250) { h = HANDS; } const t1 = this.timeTo(h); this.next = { side, n, h, at: this.clock + t1, x: b.x + b.vx * t1, who, land: lx, wide: rnd(-1, 1) };
  }
  quality(p) { if (p.side < 0) return clamp(.86 + rnd(-.12, .12), 0, 1); return clamp(this.L.q + rnd(-this.L.wide, this.L.wide), 0, 1); }

  /* ---------- playing it ---------- */
  contact(p, q, tip) {
    const b = this.ball, side = p.side, f = p.face, speed = Math.hypot(b.vx, b.vh), serve = this.phase === 'toss'; if (this.side !== side) { this.side = side; this.n = 0; } if (!serve) this.n++; this.last = p; this.rally++; this.want = 0; p.cool = .3; if (this.n > 3) { this.point(-side, 'four touches'); return; } const mine = p === this.you, to = p.side < 0 ? 1 : -1; b.spin = f * 7;
    if (!serve && p.ground && p.act !== 'dive') q = clamp(q - clamp((speed - 620) / 1500, 0, .4), .05, 1); // a hard ball comes off the arms less true
    if (serve) { this.phase = 'rally'; this.n = 0; this.side = side; this.last = p; const jump = !p.ground, x = this.spot(p, q, 210); this.send(x, jump ? .62 : 1.02, (jump ? 1040 : 820) * (.8 + .2 * q), 14); act(p, 'swing'); p.actT = Math.max(p.actT, .05); this.on('spike', jump ? .9 : .55, b.x); if (mine) this.tell(q > .82 ? 'Perfect' : jump ? 'Jump serve' : 'Serve', p); }
    else if (!p.ground && !tip && b.h > TOP + 6) { const pow = p.side < 0 ? 1 : this.L.power, v = 1330 * pow * (.7 + .3 * q), got = this.steep(this.spot(p, q, 120), v, to); act(p, 'swing'); p.actT = Math.max(p.actT, .05); b.spin = f * 22; this.on('spike', clamp(got / 1150, .6, 1.25), b.x); if (mine) this.tell(q > .82 ? 'Perfect' : q > .5 ? 'Spike' : 'Mistimed', p); this.hot = q; }
    else if (!p.ground) { const x = NET + to * (tip ? rnd(70, 130) : rnd(180, 330)); this.send(mine && this.aim !== null && tip ? clamp(this.aim, NET + 50, NET + 300) : x, tip ? .74 : 1, 760, 22); act(p, 'tip'); this.on('set', .7, b.x); if (mine) this.tell(tip ? 'Tip' : 'Over', p); }
    else {
      const high = b.h > 128 && p.act !== 'dive', off = (1 - q) * rnd(-1, 1); if (this.n === 3) { this.send(clamp(this.spot(p, q, 200), LEFT + 40, RIGHT - 40), 1.2, 800, 24); if (mine) this.tell('Over', p); }
      else if (this.n === 1) { this.loft(NET + side * (100 + 26 * Math.random()) + off * 210, 400 + 40 * q + off * 60, HANDS); if (mine) this.tell(q > .82 ? 'Perfect pass' : q > .45 ? 'Pass' : 'Shanked', p); } else { this.loft(NET + side * 84 + off * 130, 440 + 30 * q + off * 50, HIT); if (mine) this.tell(q > .82 ? 'Perfect set' : 'Set', p); }
      if (p.act !== 'dive') { act(p, high ? 'set' : 'bump'); p.busy = .16; } this.on(high ? 'set' : 'bump', clamp(.45 + speed / 1500, .5, 1.1), b.x);
    } this.plan();
  }
  steep(x, v, to) { let best = 0; for (let k = 0; k < 14; k++) { const deep = x + to * k * 26, xx = k ? clamp(deep, LEFT + 26, RIGHT - 26) : deep, b = this.ball, keep = [b.vx, b.vh], got = this.send(xx, .2, v, 5); if (got > v * .74) return got; if (got > best) best = got; if (k < 13) [b.vx, b.vh] = keep; } return best; } // as steep as the net allows and still hard; if not, deeper
  spot(p, q, deep) { // where on the other side it is meant to go
    const to = p.side < 0 ? 1 : -1, end = to > 0 ? RIGHT : LEFT, foes = this.ps.filter(o => o.side !== p.side); let x; if (p === this.you) x = this.aim !== null ? clamp(this.aim, NET + 46, RIGHT + 24) : this.dir > 0 ? RIGHT - 44 : this.dir < 0 ? NET + 110 : NET + 290; else { const c = []; for (let i = p.side < 0 ? 4 : this.L.sees; i > 0; i--) c.push(rnd(Math.min(NET + to * deep, end - to * 40), Math.max(NET + to * deep, end - to * 40))); x = c.reduce((a, d) => (Math.min(...foes.map(o => Math.abs(o.x - d))) > Math.min(...foes.map(o => Math.abs(o.x - a))) ? d : a)); }
    return x + (1 - q) * rnd(-1, 1) * 130;
  }
  jump(p, vx, k = 1) { if (!p.ground || p.busy > 0) return; p.ground = false; p.vy = -JUMP * k; if (vx !== undefined) p.vx = vx; act(p, 'up'); p.actT = 0; this.on('jump', p === this.you ? .8 : .4, p.x); }
  dive(p, d) { if (!p.ground || p.busy > 0 || p.act === 'dive') return; p.face = d; p.vx = d * 560; act(p, 'dive'); p.busy = .92; this.on('dive', .7, p.x); }
  block(p) { const b = this.ball, r = Math.random(), hard = this.hot > .82 ? .16 : 0; p.cool = .4; this.on('block', 1, b.x); if (r < .46 - hard) { b.vx = p.face * rnd(170, 330); b.vh = rnd(-140, 40); if (p === this.you) this.tell('Block', p); } else if (r < .82) { b.vx *= .3; b.vh = rnd(240, 380); } else { b.vx *= .8; b.vh += rnd(60, 220); } this.side = p.side; this.n = 0; this.last = null; this.plan(); } // straight back down, up in the air on this side, or off the hands and away
  tell(s, p) { this.label = { s, x: p.x, h: p.y + 226, t: 0 }; }
  point(side, why) { if (this.phase !== 'rally' && this.phase !== 'toss') return; const i = side < 0 ? 0 : 1; this.score[i]++; this.phase = 'dead'; this.since = 0; this.why = why; this.won = side; if (side !== this.serving) this.turn[i]++; this.next = null; for (const p of this.ps) { if (p.ground && p.act !== 'dive') act(p, p.side === side ? 'cheer' : 'sorry'); p.after = p.side === side ? 'cheer' : 'sorry'; } if (this.score[i] >= WIN) this.over = true; this.on(this.over ? 'over' : side < 0 ? 'won' : 'lost', 1, NET); }

  /* ---------- your keys ---------- */
  hit(soft) { const p = this.you; if (!p) return; if (this.over) return; if (this.phase === 'wait') { if (this.server === p && this.since > .35) this.toss(); return; } if (p.busy > 0 || p.cool > 0) return; if (this.want <= 0) { this.want = .2; this.soft = !!soft; this.near = 1e9; if (!p.ground || this.phase === 'toss') { act(p, soft ? 'tip' : 'swing'); p.actT = 0; } } }
  leap() { const p = this.you; if (!p || !p.ground || p.busy > 0 || this.phase === 'dead' || (this.phase === 'wait' && this.server === p)) return; const up = this.phase === 'rally' && NET - p.x < 80 && this.side > 0 && this.ball.x > NET - 10; this.jump(p, up ? 0 : this.dir * 230, up ? .8 : 1); if (up) act(p, 'block'); }
  throwSelf() { const p = this.you; if (p && this.phase === 'rally' && p.ground) this.dive(p, this.dir || Math.sign((this.next?.x ?? this.ball.x) - p.x) || 1); }
  toss() { if (this.phase !== 'wait') return; this.phase = 'toss'; this.since = 0; const p = this.server, b = this.ball; b.x = p.x + p.face * 36; b.h = 112; b.vx = p.face * -14; b.vh = 640; b.spin = 2; act(p, 'toss'); this.jumpServe = p !== this.you && Math.random() < (p.side < 0 ? .3 : this.L.power - .55); this.on('toss', .4, b.x); }

  /* ---------- the ones that play by themselves ---------- */
  think(p, dt) {
    const b = this.ball, f = p.face = -p.side, N = this.next, v = p.side < 0 ? 372 : this.L.speed; let goal = NET + p.side * 250, fast = v;
    if (this.phase === 'wait' || this.phase === 'dead') { goal = this.phase === 'dead' && this.since < 1.1 ? p.x : p === this.server ? NET + p.side * 462 : p.side === this.serving ? NET + p.side * 170 : NET + p.side * (p.i % 2 ? 215 : 345); fast = 250; if (this.phase === 'wait' && p === this.server) { if (Math.abs(p.x - goal) < 6) { act(p, 'hold'); if (this.since > 1) this.toss(); } } }
    else if (this.phase === 'toss' && p === this.server) { goal = p.x; const t = this.timeTo(this.jumpServe ? 246 : 200); if (this.jumpServe && p.ground && t < .3 && t > 0) this.jump(p, f * 130); if (t < .06 && p.act !== 'swing') act(p, 'swing'); if (t <= 0 && b.vh < 0) this.contact(p, this.quality(p)); }
    else if (N && N.who === p) {
      const t = N.at - this.clock; if (N.h === HIT) {
        goal = N.x - f * (80 + clamp((t - .44) * 330, 0, 200)); fast = 400; if (p.ground && p.busy <= 0) { if (t < .5 && t > UP) act(p, 'plant'); if (t <= UP) { if (Math.abs(p.x - (N.x - f * 80)) < 74) this.jump(p, clamp((N.x - f * 24 - p.x) / UP, -330, 330)); else this.plan(true); } }
        else if (!p.ground) { if (t < .065 && p.act !== 'swing' && p.act !== 'tip') { p.tip = Math.random() < .14; act(p, p.tip ? 'tip' : 'swing'); } if (t <= 0 && !(p.cool > 0)) { if (Math.abs(b.x - p.x - f * 22) < 52 && Math.abs(b.h - p.y - HANDS) < 56) this.contact(p, this.quality(p), p.tip); else this.plan(true); } }
      } else {
        const low = N.h === LOW; if (this.clock - (this.sent || 0) > (p.side < 0 ? .12 : this.L.react) || N.n > 0) goal = N.x - f * (low ? 50 : 14); else goal = p.x; fast = v * 1.12; if (t < .42 && Math.abs(goal - p.x) < 40 && p.busy <= 0) act(p, low ? 'platform' : 'hands');
        if (low && t < .34 && t > .1 && p.busy <= 0 && p.ground && Math.abs(goal - p.x) > 46 + t * v && Math.abs(goal - p.x) < 210 && !N.tried) { N.tried = true; if (Math.random() < .3 + .6 * this.quality(p)) this.dive(p, Math.sign(goal - p.x)); }
        if (t <= 0 && !(p.cool > 0)) { if (Math.abs(b.x - p.x - f * (low ? 50 : 14)) < 42 && p.ground && p.act !== 'dive' && p.busy <= 0) this.contact(p, this.quality(p)); else if (!low) this.plan(); }
      }
    } else if (N && N.side === p.side) goal = N.n === 0 ? NET + p.side * 112 : N.n === 1 ? NET + p.side * 270 : NET + p.side * 230; // a mate has it: go where the next touch will be
    else { // the ball is over there: one waits at the net, one behind
      const m = this.mates(p)[0], front = m === this.you ? NET - m.x * 1 > 190 : p.i % 2 === 1, foe = N?.who, hot = N && N.n === 2 && N.h === HIT; goal = NET + p.side * (front ? hot ? 34 : 110 : 320); if (front && hot && foe && !foe.ground && p.ground && p.busy <= 0 && Math.abs(p.x - NET) < 74 && N.asked !== p) { N.asked = p; if (Math.random() < (p.side < 0 ? .5 : this.L.block)) { this.jump(p, 0, .8); act(p, 'block'); } }
    }
    if (p.ground && p.act !== 'dive' && p.busy <= 0) { p.goal = goal; const w = clamp((goal - p.x) * 7, -fast, fast); p.vx += (w - p.vx) * Math.min(1, dt * 11); if (Math.abs(p.vx) > 70 && ['platform', 'hands', 'hold', 'cheer', 'sorry', 'crouch'].includes(p.act)) act(p, ''); }
  }
  move(p, dt) { // what is the same for everybody, you too
    p.cool = Math.max(0, (p.cool || 0) - dt); p.busy = Math.max(0, p.busy - dt); if (p.act === 'dive') { p.vx *= Math.exp(-3.1 * dt); if (p.actT > .5) { act(p, 'rise'); p.vx = 0; } } else if (p.act === 'rise') { p.vx = 0; if (p.busy <= 0) act(p, ''); } else if (p.busy > 0) p.vx *= Math.exp(-9 * dt);
    if (!p.ground) { p.vy += GP * dt; p.y -= p.vy * dt; if (p.vy > 200 && p.act === 'up') act(p, 'land'); if (p.y <= 0) { p.y = 0; p.vy = 0; p.ground = true; act(p, 'crouch'); p.busy = .13; this.on('land', p === this.you ? .7 : .4, p.x); } } else if (p.act === 'crouch' && p.busy <= 0 && p.actT > .13) act(p, this.phase === 'dead' && p.after || '');
    if ((p.act === 'bump' || p.act === 'set') && p.actT > .42) act(p, ''); if (p.act === 'swing' && p.ground && p.actT > .4) act(p, ''); if (p.act === 'plant' && p.actT > .5) act(p, '');
    p.x += p.vx * dt; const a = p.side < 0 ? LEFT - 130 : NET + 26, b = p.side < 0 ? NET - 26 : RIGHT + 130; if (p.x < a || p.x > b) { p.x = clamp(p.x, a, b); p.vx = 0; }
    if (p.act === 'dive' && this.phase === 'rally' && !(p.cool > 0) && this.side !== null && !(this.last === p) && Math.abs(this.ball.x - p.x - p.face * 58) < 46 && this.ball.h < 64 && (this.ball.x - NET) * p.side > 0) { this.contact(p, .56); if (p === this.you) this.tell('Dig', p); }
  }
  steer(p, dt) { // you
    const b = this.ball, N = this.next, live = this.phase === 'rally' || this.phase === 'toss'; if (p.act !== 'dive') p.face = 1; if (this.phase === 'wait' || this.phase === 'dead') { if (p === this.server && this.phase === 'wait') { p.vx += (clamp((NET - 462 - p.x) * 7, -260, 260) - p.vx) * Math.min(1, dt * 11); if (Math.abs(p.x - NET + 462) < 6) act(p, 'hold'); else if (p.act === 'hold') act(p, ''); return; } }
    if (p.ground && p.busy <= 0 && p.act !== 'dive') { const v = this.phase === 'toss' && p === this.server ? 0 : this.dir * 385; p.vx += (v - p.vx) * Math.min(1, dt * 13); if (Math.abs(p.vx) > 60 && ['platform', 'hands', 'cheer', 'sorry', 'crouch'].includes(p.act)) act(p, ''); }
    if (!live || (this.last === p && this.phase === 'rally' && this.side < 0)) { this.want = Math.max(0, this.want - dt); return; }
    if (N && N.who === p && p.ground && p.busy <= 0 && Math.abs(p.vx) < 60 && N.at - this.clock < .5 && N.at > this.clock) act(p, N.h === LOW ? 'platform' : 'hands');
    const near = (b.x - NET) * p.side > -8, serve = this.phase === 'toss'; if (serve && p !== this.server) return; if (!near) { this.want = Math.max(0, this.want - dt); return; }
    const air = !p.ground || serve, spots = air ? [[p.x + 22, p.y + HANDS + (serve && p.ground ? 24 : 0), 52]] : [[p.x + 46, LOW, 48], [p.x + 14, HANDS, 42]], hit = spots.map(([x, h, r]) => [Math.hypot(b.x - x, b.h - h) / r, r]).sort((a, c) => a[0] - c[0])[0], d = hit[0];
    if (this.want > 0) { this.want -= dt; if (d < 1 && (d < .3 || d > this.near || this.want <= .01)) { const late = 1 - this.want / .2, peak = air && !serve ? Math.min(1, Math.abs(p.vy) / JUMP) * .3 : 0; this.contact(p, clamp(1.08 - d * .42 - late * .24 - peak, .08, 1), this.soft && !p.ground); return; } this.near = d; if (this.want <= 0) { p.cool = .12; if (this.label === null || this.label.t > .3) this.tell('Missed', p); } }
    else if (!air && this.L.help && N?.who === p && d < .9 && d > (this.nearly ?? 9)) { this.nearly = 9; this.contact(p, this.L.help); return; } this.nearly = d; // on the easier levels a ball you stand under is passed for you, only not so well
  }

  /* ---------- one moment ---------- */
  step(dt) {
    this.clock += dt; this.since += dt; const b = this.ball; for (const p of this.ps) { if (p === this.you) this.steer(p, dt); else this.think(p, dt); this.move(p, dt); } if (this.label && (this.label.t += dt) > 1) this.label = null;
    if (this.phase === 'wait') { const p = this.server, s = p.s; b.x = p.x + p.face * (s.hn[0] + 8); b.h = s.hn[1] + 9; b.vx = b.vh = 0; if (p === this.you && this.since > 9 && !this.demo) this.toss(); return; }
    if (this.phase === 'dead' && this.since > (this.over ? 5 : 1.9)) { if (this.over) { if (this.demo) this.fresh(); return; } this.setup(this.won); return; }
    const x0 = b.x; b.vh -= G * dt; b.x += b.vx * dt; b.h += b.vh * dt; b.rot += b.spin * dt; if (b.x < LEFT - 420 || b.x > RIGHT + 420) b.vx *= -.4;
    if (this.phase === 'rally') for (const p of this.ps) if (!p.ground && p.act === 'block' && !(p.cool > 0) && this.side !== p.side && b.vx * p.side > 60 && Math.abs(b.x - p.x - p.face * 22) < 17 && b.h > p.y + 138 && b.h < p.y + 214) { this.block(p); break; }
    if ((x0 - NET) * (b.x - NET) <= 0 && x0 !== b.x) { if (b.h < TOP - 4) { b.x = NET + Math.sign(x0 - NET || -b.vx) * (R + 2); b.vx *= -.14; b.vh *= .5; b.spin *= -.3; this.on('net', .6, NET); if (this.phase === 'rally') this.plan(); } else if (b.h < TOP + R) { b.vx *= .72; b.vh = Math.abs(b.vh) * .35 + 70; this.on('net', .5, NET); if (this.phase === 'rally') this.plan(); } else if (this.phase === 'rally') this.sent = this.clock; }
    if (b.h < R) { b.h = R; const v = Math.abs(b.vh); if (v > 60) this.on('floor', clamp(v / 900, .25, 1.2), b.x); b.vh = v > 60 ? v * .55 : 0; b.vx *= .72; b.spin = b.vx / 20; if (this.phase === 'toss') this.point(-this.serving, 'the serve dropped'); else if (this.phase === 'rally') { const inn = b.x > LEFT - R && b.x < RIGHT + R; if (inn) this.point(b.x < NET ? 1 : -1, this.side === (b.x < NET ? 1 : -1) || this.n === 0 ? 'in' : 'dropped'); else this.point(-this.side, 'out'); } }
    if (this.phase === 'rally' && !this.next && b.vh < 0 && this.n < 3) this.plan();
  }
  tick(dt) { for (let left = Math.min(dt, .06); left > 1e-5;) { const d = Math.min(1 / 120, left); this.step(d); left -= d; } for (const p of this.ps) movePlayer(p, Math.min(dt, .05), this.clock); }
}
export const COURT = { NET, TOP, R, LEFT, RIGHT, WIN };

/* ====================================================== the picture ====================================================== */
const DEEP = 52; // how much floor lies on either side of the middle of the court (points up and down the picture)
const make = (w, h, f, plain) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); f(c.getContext('2d', plain ? { willReadFrequently: true } : undefined), c.width, c.height); return c; }; // plain: drawn by the processor, not the graphics card
let ballPic = null, ballLight = null; const paintBall = () => { // yellow and blue panels that turn, and the light on it, which does not
  const n = 128, m = n / 2; ballPic = make(n, n, g => { g.beginPath(); g.arc(m, m, m - 1, 0, 7); g.clip(); g.fillStyle = '#f2c230'; g.fillRect(0, 0, n, n); g.lineCap = 'butt'; for (let i = 0; i < 3; i++) { g.save(); g.translate(m, m); g.rotate(i * 2.094); g.fillStyle = '#1f4fa3'; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(m * .5, -m * .2, m * .9, -m * .6, m * .8, -m * 1.1); g.lineTo(m * .1, -m * 1.1); g.bezierCurveTo(m * .3, -m * .6, m * .2, -m * .3, 0, 0); g.fill(); g.strokeStyle = 'rgba(20,24,40,.5)'; g.lineWidth = 1.6; for (const k of [.32, .62]) { g.beginPath(); g.moveTo(m * .06, -m * .02); g.bezierCurveTo(m * (.4 + k * .3), -m * (.16 + k * .1), m * (.62 + k * .3), -m * (.4 - k * .1), m * 1.1, -m * (.7 - k * .9)); g.stroke(); } g.restore(); } }, true);
  ballLight = make(n, n, g => { const l = g.createRadialGradient(m * .7, m * .55, 2, m, m, m); l.addColorStop(0, 'rgba(255,255,255,.6)'); l.addColorStop(.35, 'rgba(255,255,255,.08)'); l.addColorStop(.7, 'rgba(10,12,30,.12)'); l.addColorStop(1, 'rgba(8,10,28,.62)'); g.fillStyle = l; g.beginPath(); g.arc(m, m, m - .5, 0, 7); g.fill(); }, true);
};

/** Draws a match into any 2D canvas. view: the photograph of the harbour, once it is there (a promise of an image); plain: for a canvas the processor draws. */
export function makePainter(view, plain = false) {
  let photo = null, back = null, key = ''; view?.then?.(i => { photo = i || null; key = ''; }); let cx = NET, zoom = 1;
  const scenery = (W, H, S, FY) => { // the evening behind the court, a little out of focus; wider than the picture, because it follows the ball half as fast
    const w = W * 1.3, hz = FY - DEEP * 1.32 * S; back = make(w, hz + 2, (g, cw) => {
      const sky = g.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, '#0c1833'); sky.addColorStop(.55, '#28406c'); sky.addColorStop(1, '#7a6a80'); g.fillStyle = sky; g.fillRect(0, 0, cw, hz);
      if (photo) { const iw = photo.naturalWidth || photo.width, ih = photo.naturalHeight || photo.height, sw = iw * .5, z = cw / sw, h = ih * z, y = hz - h * .94; g.filter = `blur(${Math.max(1, S * 1.5).toFixed(1)}px)`; g.drawImage(photo, iw * .27, 0, sw, ih, 0, y, cw, h); if (y > 0) { g.filter = 'none'; const p = make(1, 1, k => k.drawImage(photo, iw * .5, ih * .03, 4, 4, 0, 0, 1, 1), true).getContext('2d').getImageData(0, 0, 1, 1).data, c = `${p[0]},${p[1]},${p[2]}`, s = g.createLinearGradient(0, 0, 0, y + h * .3); s.addColorStop(0, `rgb(${p[0] * .4 | 0},${p[1] * .46 | 0},${p[2] * .6 | 0})`); s.addColorStop(y / (y + h * .3), `rgb(${c})`); s.addColorStop(1, `rgba(${c},0)`); g.fillStyle = s; g.fillRect(0, 0, cw, y + h * .3); } g.filter = 'none'; }
      const d = g.createLinearGradient(0, hz * .5, 0, hz); d.addColorStop(0, 'rgba(10,14,30,0)'); d.addColorStop(1, 'rgba(10,14,30,.5)'); g.fillStyle = d; g.fillRect(0, 0, cw, hz);
      // the fence round the court, and a lamp on either side
      const f = 92 * S, y0 = hz - f; g.strokeStyle = 'rgba(16,20,32,.42)'; g.lineWidth = Math.max(.6, S * .55); g.beginPath(); const q = 11 * S; for (let x = -f; x < cw + f; x += q) { g.moveTo(x, hz); g.lineTo(x + f, y0); g.moveTo(x, y0); g.lineTo(x + f, hz); } g.stroke(); g.fillStyle = '#141a28'; g.fillRect(0, y0 - 2 * S, cw, 3.4 * S); for (let x = 0; x < cw; x += 170 * S) g.fillRect(x, y0, 4.4 * S, f); g.fillRect(0, hz - 9 * S, cw, 10 * S);
      for (const x of [cw * .13, cw * .87]) { const y = Math.max(16 * S, hz - 452 * S); g.fillStyle = '#10141f'; g.fillRect(x - 3 * S, y, 6 * S, hz - y); g.fillRect(x - 34 * S, y - 4 * S, 68 * S, 9 * S); const l = g.createRadialGradient(x, y + 6 * S, 0, x, y + 6 * S, 210 * S); l.addColorStop(0, 'rgba(255,244,222,.95)'); l.addColorStop(.08, 'rgba(255,240,214,.42)'); l.addColorStop(.4, 'rgba(255,232,196,.1)'); l.addColorStop(1, 'rgba(255,230,190,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = l; g.fillRect(x - 210 * S, y - 210 * S, 420 * S, 420 * S); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#fffaf0'; for (const k of [-24, -8, 8, 24]) g.fillRect(x + (k - 6) * S, y + 3 * S, 12 * S, 4.4 * S); }
    }, plain);
  };
  /** o: dt, hud (show the score and the words), still (no camera), tip: a line of help */
  function draw(g, W, H, m, o = {}) {
    if (!ballPic) paintBall(); const wide = clamp(W / H * 590, 540, 1120), S0 = W / wide, FY = H * (H > W ? .74 : .815), b = m.ball, dt = o.dt || .016; { const y = m.you, to = clamp(y ? b.x * .5 + y.x * .28 + NET * .22 : b.x * .3 + NET * .7, wide / 2 - 70, 1070 - wide / 2), k = wide > 1090 ? NET : to; cx += (k - cx) * (1 - Math.exp(-dt * 3.2)); const high = clamp((b.h - 420) / 300, 0, 1) * .1; zoom += (1 - high - zoom) * (1 - Math.exp(-dt * 3)); } const S = S0 * zoom; draw.court = px => (px - W / 2) / S + cx;
    const kk = `${W}x${H}${photo ? 'p' : ''}`; if (kk !== key) { key = kk; scenery(W, H, S0, FY); } const X = (x, z = 0) => (x + (x - cx) * z * .075 - cx) * S + W / 2, Y = z => FY + z * DEEP * S, hz = FY - DEEP * 1.32 * S0; g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(back, (W - back.width) / 2 - (cx - NET) * S * .3, 0);
    { const f = g.createLinearGradient(0, hz, 0, H); f.addColorStop(0, '#7a3d2c'); f.addColorStop(.3, '#a8512f'); f.addColorStop(1, '#6d3322'); g.fillStyle = f; g.fillRect(0, hz, W, H - hz); } // the court, painted on the ground
    const quad = (x0, x1, z0, z1, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(X(x0, z0), Y(z0)); g.lineTo(X(x1, z0), Y(z0)); g.lineTo(X(x1, z1), Y(z1)); g.lineTo(X(x0, z1), Y(z1)); g.fill(); };
    { const f = g.createLinearGradient(0, Y(-1), 0, Y(1)); f.addColorStop(0, '#1d6f70'); f.addColorStop(.6, '#23898a'); f.addColorStop(1, '#1a6a6b'); quad(LEFT, RIGHT, -1, 1, f); quad(NET - 146, NET + 146, -1, 1, 'rgba(255,255,255,.055)'); const l = 'rgba(244,243,236,.93)'; quad(LEFT - 2, RIGHT + 2, -1.03, -.985, l); quad(LEFT - 3, RIGHT + 3, .97, 1.05, l); for (const x of [LEFT, RIGHT]) quad(x - 2.4, x + 2.4, -1, 1, l); for (const x of [NET - 146, NET + 146]) quad(x - 1.9, x + 1.9, -1, 1, l); quad(NET - 2, NET + 2, -1, 1, 'rgba(244,243,236,.7)'); }
    const pool = (x, z, r, a) => { g.fillStyle = `rgba(6,10,20,${a})`; g.beginPath(); g.ellipse(X(x, z), Y(z), r * S, r * .3 * S, 0, 0, 7); g.fill(); };
    for (const p of m.ps) { const k = 1 / (1 + p.y / 130); pool(p.x + p.face * p.s.hx * .5, p.z, 34 * (.72 + .28 * k) + (p.act === 'dive' ? 24 : 0), .34 * k); pool(p.x, p.z, 20 * k, .2 * k); }
    if (m.phase !== 'wait') pool(b.x, 0, 11 + b.h * .018, .42 / (1 + b.h / 210));
    { const N = m.next, y = m.you; if (y && N && N.side < 0 && m.phase === 'rally' && b.vh < 330) { const mine = N.who === y, t = clamp((N.at - m.clock) / .9, 0, 1), x = N.x - (N.h === LOW ? 46 : N.h === HANDS ? 14 : 22); if (mine) { g.strokeStyle = '#ffd34d'; g.lineWidth = 2.6 * S; g.beginPath(); g.ellipse(X(x, y.z), Y(y.z), (21 + 26 * t) * S, (6.4 + 8 * t) * S, 0, 0, 7); g.stroke(); g.globalAlpha = .28; g.fillStyle = '#ffd34d'; g.beginPath(); g.ellipse(X(x, y.z), Y(y.z), 21 * S, 6.4 * S, 0, 0, 7); g.fill(); g.globalAlpha = 1; } } } // where to stand for your ball: the ring closes as it comes down
    if (m.you && m.aim !== null && !m.over) { const x = clamp(m.aim, NET + 46, RIGHT + 24); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2 * S; for (const [r, a] of [[17, 0], [17, Math.PI]]) { g.beginPath(); g.ellipse(X(x, .1), Y(.1), r * S, r * .3 * S, 0, a + .35, a + Math.PI - .35); g.stroke(); } g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.ellipse(X(x, .1), Y(.1), 3 * S, 1.2 * S, 0, 0, 7); g.fill(); } // where your attack should come down
    const post = z => { g.fillStyle = z < 0 ? '#b9a13a' : '#e8c22f'; const x = X(NET, z), w = 5.4 * S; g.fillRect(x - w / 2, Y(z) - 212 * S, w, 212 * S); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + w * .1, Y(z) - 212 * S, w * .4, 212 * S); g.fillStyle = '#1b2233'; g.fillRect(x - w * .8, Y(z) - 64 * S, w * 1.6, 64 * S); };
    const net = (z0, z1) => { const a = X(NET, z0), c = X(NET, z1), y0 = Y(z0), y1 = Y(z1), n = 9; g.strokeStyle = 'rgba(235,238,242,.5)'; g.lineWidth = Math.max(.5, .8 * S); g.beginPath(); for (let i = 0; i <= n; i++) { const h = 118 + (TOP - 118) * i / n; g.moveTo(a, y0 - h * S); g.lineTo(c, y1 - h * S); } for (let i = 0; i <= 6; i++) { const k = i / 6, x = a + (c - a) * k, y = y0 + (y1 - y0) * k; g.moveTo(x, y - 118 * S); g.lineTo(x, y - TOP * S); } g.stroke(); g.lineCap = 'butt'; g.strokeStyle = '#f5f5f0'; g.lineWidth = 6 * S; g.beginPath(); g.moveTo(a, y0 - (TOP - 3) * S); g.lineTo(c, y1 - (TOP - 3) * S); g.stroke(); g.lineWidth = 3 * S; g.beginPath(); g.moveTo(a, y0 - 118 * S); g.lineTo(c, y1 - 118 * S); g.stroke(); for (let i = 0; i < 6; i++) { const z = z0 < -.5 ? -1 : 1; if ((z < 0 && z0 > -.5) || (z > 0 && z1 < .5)) break; g.fillStyle = i % 2 ? '#fff' : '#c8322b'; g.fillRect(X(NET, z) - 1.4 * S, Y(z) - (TOP + 10 * (i + 1)) * S, 2.8 * S, 10 * S); } };
    const ball = () => { const x = X(b.x, 0), y = Y(0) - b.h * S, r = R * S * 1.06; g.save(); g.translate(x, y); g.save(); g.rotate(b.rot); g.drawImage(ballPic, -r, -r, 2 * r, 2 * r); g.restore(); g.drawImage(ballLight, -r, -r, 2 * r, 2 * r); g.restore(); };
    post(-1.12); net(-1.12, 0); const back2 = m.ps.filter(p => p.z < 0), front = m.ps.filter(p => p.z >= 0), man = p => drawPlayer(g, p, X(p.x, p.z), Y(p.z), S * (1 + p.z * .06), p === m.you); back2.forEach(man); const inHand = m.phase === 'wait' && m.server.z >= 0; if (!inHand) ball(); net(0, 1.12); front.forEach(man); if (inHand) ball(); post(1.12);
    if (b.h * S > FY - 14) { g.fillStyle = '#fff'; const x = X(b.x, 0); g.beginPath(); g.moveTo(x, 8 * S0); g.lineTo(x - 8 * S0, 20 * S0); g.lineTo(x + 8 * S0, 20 * S0); g.fill(); } // the ball is above the picture
    if (m.label && m.you) { const L = m.label, k = soft(L.t / .12) * (1 - soft((L.t - .65) / .35)); g.globalAlpha = k; g.fillStyle = '#fff'; g.font = `850 ${17 * S0}px Archivo, sans-serif`; g.textAlign = 'center'; g.shadowColor = 'rgba(6,10,20,.8)'; g.shadowBlur = 6 * S0; g.fillText(L.s, X(L.x, 0), FY - (L.h + 12 * L.t) * S); g.shadowBlur = 0; g.globalAlpha = 1; }
    if (o.hud !== false) { // the board: score, who serves
      const u = Math.min(W / 1000, H / 560) * (W < 700 ? 1.5 : 1), w = 236 * u, h = 58 * u, x = W / 2 - w / 2, y = (W < 700 ? 58 : 12) * (W < 700 ? 1 : u); g.fillStyle = 'rgba(9,11,18,.86)'; g.fillRect(x, y, w, h); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const names = m.you ? ['YOU 你', m.L.name.toUpperCase()] : ['GOLD 金', 'BLUE 藍']; for (const i of [0, 1]) { const mx = x + w * (i ? .75 : .25); g.fillStyle = i ? '#7fb0ee' : '#f2b93a'; g.font = `800 ${11.5 * u}px Archivo, 'Noto Sans TC', sans-serif`; g.fillText(names[i], mx, y + 16 * u); g.fillStyle = '#fff'; g.font = `900 ${34 * u}px Archivo, sans-serif`; g.fillText(m.score[i], mx, y + 48 * u); if ((m.serving > 0) === !!i) { g.fillStyle = '#ffd34d'; g.beginPath(); g.arc(mx + (i ? 38 : -38) * u, y + 36 * u, 4 * u, 0, 7); g.fill(); } } g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(W / 2 - .5, y + 10 * u, 1, h - 20 * u);
      const big = m.over ? (m.score[0] > m.score[1] ? 'You win 贏咗' : m.you ? 'Blue wins 輸咗' : 'Blue wins') : m.phase === 'dead' && m.since < 1.5 ? (m.won < 0 ? 'Point 得分' : 'Their point 失分') : ''; if (big && m.you) { const k = soft(m.since / .16); g.globalAlpha = k; g.fillStyle = '#fff'; g.shadowColor = 'rgba(6,10,20,.85)'; g.shadowBlur = 16 * u; g.font = `900 ${46 * u}px Archivo, 'Noto Sans TC', sans-serif`; g.fillText(big, W / 2, y + 122 * u); g.font = `700 ${17 * u}px Archivo, sans-serif`; g.fillText({ in: 'in', out: 'out', dropped: 'it touched the floor' }[m.why] || m.why || '', W / 2, y + 148 * u); g.shadowBlur = 0; g.globalAlpha = 1; }
    }
  }
  return draw;
}
