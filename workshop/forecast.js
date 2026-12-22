// Lap times are a time series: one number after another, and the last few say something about the next. This is Holt's
// method, the one in the lap forecaster: keep a level (how fast you are now) and a trend (are you getting faster?), step one
// lap forward, and let every new lap put both right. The chart is drawn the same on the wall, on the screen and in the race.
import { write, MONO } from './look.js';
import { clamp } from '../js/util.js';

export const clock = t => `${t / 60 | 0}:${(t % 60).toFixed(2).padStart(5, '0')}`;
/* T: lap times. Gives the next one, how far off it has been so far, and what it had said before each lap */
export function holt(T, a = .5, b = .3) {
  if (!T.length) return null; let l = T[0], d = 0, off = null; const said = [null];
  for (let i = 1; i < T.length; i++) { const f = l + clamp(d, -3, 3); said.push(f); { const e = Math.abs(T[i] - f); off = off === null ? e : off * .5 + e * .5; } const n = a * T[i] + (1 - a) * (l + d); d = b * (n - l) + (1 - b) * d; l = n; }
  return { next: l + clamp(d, -3, 3), trend: d, said, off: off === null ? null : Math.max(.08, off) };
}
/* x, y, w, h: where on the canvas. k: size of the lettering. T: laps, n0: number of the first one shown */
export function chart(g, x, y, w, h, k, T, F, { last = 9 } = {}) {
  const from = Math.max(0, T.length - last), S = T.slice(from), P = F ? F.said.slice(from) : [], all = [...S, ...P.filter(Boolean)], n = Math.max(5, S.length); if (F) all.push(F.next + (F.off || .2), F.next - (F.off || .2)); if (!all.length) all.push(0, 1);
  let lo = Math.min(...all), hi = Math.max(...all); const mid = (lo + hi) / 2, half = Math.max(.6, (hi - lo) / 2 * 1.15); lo = mid - half; hi = mid + half; const L = 54 * k, B = 26 * k, X = i => x + L + (i + .5) * (w - L) / (n + 1), Y = v => y + 6 * k + (hi - v) / (hi - lo) * (h - B - 12 * k);
  g.save(); g.lineCap = g.lineJoin = 'round';
  { const st = [.2, .5, 1, 2, 5, 10].find(s => (hi - lo) / s < 5) || 20; g.lineWidth = k; for (let v = Math.ceil(lo / st) * st; v <= hi; v += st) { g.strokeStyle = '#C4C4BB'; g.beginPath(); g.moveTo(x + L, Y(v)); g.lineTo(x + w, Y(v)); g.stroke(); if (T.length) write(g, v.toFixed(1), x + L - 7 * k, Y(v) + 5 * k, 15 * k, { w: 600, font: MONO, align: 'right', color: '#47473F' }); } }
  const nx = X(S.length); if (F) { g.fillStyle = 'rgba(227,181,5,.24)'; g.fillRect(nx - (w - L) / (n + 1) / 2, y, (w - L) / (n + 1), h - B); } // where the next lap goes
  for (let i = 0; i < S.length; i++) write(g, String(from + i + 1), X(i), y + h - 5 * k, 15 * k, { w: 600, font: MONO, align: 'center', color: '#47473F' }); if (F) write(g, 'next', nx, y + h - 5 * k, 15 * k, { w: 800, align: 'center' });
  const ring = (a, b, r) => { g.beginPath(); g.arc(a, b, r, 0, 7); g.fillStyle = '#F2F2EE'; g.fill(); g.lineWidth = 3 * k; g.strokeStyle = '#C79C00'; g.stroke(); };
  g.setLineDash([5 * k, 5 * k]); g.lineWidth = 2.4 * k; g.strokeStyle = '#C79C00'; g.beginPath(); let on = false; P.forEach((v, i) => { if (!v) return; on ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v)); on = true; }); if (F) on ? g.lineTo(nx, Y(F.next)) : S.length && (g.moveTo(X(S.length - 1), Y(S[S.length - 1])), g.lineTo(nx, Y(F.next))); g.stroke(); g.setLineDash([]);
  g.lineWidth = 1.6 * k; g.strokeStyle = '#E11919'; P.forEach((v, i) => { if (!v || Math.abs(Y(v) - Y(S[i])) < 9 * k) return; g.beginPath(); g.moveTo(X(i), Y(v)); g.lineTo(X(i), Y(S[i])); g.stroke(); }); // how far out it was
  g.lineWidth = 3.4 * k; g.strokeStyle = '#111'; g.beginPath(); S.forEach((v, i) => i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))); g.stroke(); P.forEach((v, i) => v && ring(X(i), Y(v), 5 * k)); g.fillStyle = '#111'; S.forEach((v, i) => { g.beginPath(); g.arc(X(i), Y(v), 5.6 * k, 0, 7); g.fill(); });
  if (F) { if (F.off) { g.lineWidth = 3 * k; g.strokeStyle = '#C79C00'; for (const v of [F.next + F.off, F.next - F.off]) { g.beginPath(); g.moveTo(nx - 9 * k, Y(v)); g.lineTo(nx + 9 * k, Y(v)); g.stroke(); } g.beginPath(); g.moveTo(nx, Y(F.next + F.off)); g.lineTo(nx, Y(F.next - F.off)); g.stroke(); } ring(nx, Y(F.next), 9 * k); }
  g.restore();
}
/* the board on the wall: T laps, `yours` when somebody has just driven them */
export function board(g, w, h, T, yours) {
  const F = holt(T); g.fillStyle = '#F2F2EE'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.fillRect(0, 0, w, 176); const a = write(g, 'LAP TIME FORECAST', 44, 136, 140, { w: 900, wide: 'extra-condensed', color: '#F2F2EE' }); write(g, '圈速預測', a + 84, 132, 112, { w: 900, color: '#E3B505' }); write(g, yours ? 'Your laps  你跑嘅圈速' : 'The cars on the table, simulated  模擬', w - 44, 112, 48, { w: 700, align: 'right', color: '#F2F2EE' });
  g.fillStyle = '#111'; write(g, 'Next lap', 48, 276, 74, { w: 850, wide: 'condensed' }); write(g, '下一圈', 330, 272, 58, { w: 800 }); g.fillStyle = '#E3B505'; g.fillRect(40, 306, 760, 236); write(g, F ? clock(F.next) : '-:--', 420, 490, 214, { w: 900, wide: 'condensed', align: 'center', max: 730 });
  if (F?.off) write(g, `give or take ${F.off.toFixed(2)} s  上下 ${F.off.toFixed(2)} 秒`, 48, 606, 44, { w: 700, max: 750 });
  if (F && T.length > 1) { const i = T.length - 1, e = T[i] - F.said[i]; write(g, `Lap ${i + 1}: said ${clock(F.said[i])}, was ${clock(T[i])}`, 48, 690, 44, { w: 600, max: 750 }); write(g, `${Math.abs(e).toFixed(2)} s out`, 48, 748, 44, { w: 850, color: '#C21414' }); }
  write(g, 'The last laps give a level and a trend.', 48, 852, 42, { w: 600, max: 750 }); write(g, 'Every new lap puts them right.', 48, 904, 42, { w: 600, max: 750 }); write(g, '睇住之前幾圈，估下一圈幾快', 48, 962, 42, { w: 700, max: 750 });
  chart(g, 850, 214, w - 890, h - 300, 2.7, T, F); const y = h - 34; g.fillStyle = '#111'; g.beginPath(); g.arc(1010, y - 14, 15, 0, 7); g.fill(); write(g, 'lap driven 實際', 1040, y, 42, { w: 700 }); g.lineWidth = 8; g.strokeStyle = '#C79C00'; g.beginPath(); g.arc(1440, y - 14, 15, 0, 7); g.stroke(); write(g, 'forecast before it 預測', 1470, y, 42, { w: 700 }); g.strokeStyle = '#E11919'; g.lineWidth = 5; g.beginPath(); g.moveTo(1990, y - 34); g.lineTo(1990, y + 4); g.stroke(); write(g, 'how far out 差幾多', 2012, y, 42, { w: 700, max: w - 2050 });
}
