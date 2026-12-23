// The flywheel's numbers, for the workshop and for the old Fig. 002 (js/flywheel.js). An assumed steel flywheel (Ø160) with a
// base plate, a rim wall carrying the ring gear and a hub that bolts to the crank. Stress = rotating annular disc (plane stress)
// + the rim's centrifugal pull carried by the plate (Lamé edge load) + Kirsch-style concentration at each pocket.
// Illustrative, not the team's FEA.

// assumed burst limit for the model's steel: past this peak von Mises the part lets go (illustrative)
const LIMIT = 350e6;
const RHO = 7850, NU = 0.3;
const R = 0.080, A = 0.015, HUB_R = 0.026, HUB_T = 0.020;
const W0 = 0.008, H_RIM = 0.022, PITCH = 0.049, KAPPA = 0.6;
const SCALE = 240e6;
const K1 = (3 + NU) / 8, K2 = (1 + 3 * NU) / (3 + NU);

export const w2Of = (rpm) => RHO * (rpm * Math.PI / 30) ** 2;

export function geometry(s) {
  const t = s.tMM / 1000, skim = s.skimMM / 1000, w = W0 - skim, Ri = R - w;
  let rp = 0;
  if (s.n) {
    const rpMin = 0.003;
    const rpMax = Math.min(PITCH - HUB_R - 0.003, Ri - PITCH - 0.003, PITCH * Math.sin(Math.PI / s.n) - 0.002);
    rp = rpMin + (s.pocket / 100) * Math.max(0, rpMax - rpMin);
  }
  return { n: s.n, rp, t, w, Ri, skim };
}
export function massProps(g) {
  const web = Math.PI * (g.Ri ** 2 - HUB_R ** 2) * g.t - g.n * Math.PI * g.rp ** 2 * g.t;
  const hub = Math.PI * (HUB_R ** 2 - A ** 2) * HUB_T;
  const rim = Math.PI * (R ** 2 - g.Ri ** 2) * H_RIM;
  const I = 0.5 * Math.PI * g.t * (g.Ri ** 4 - HUB_R ** 4) - g.n * Math.PI * g.rp ** 2 * g.t * (g.rp ** 2 / 2 + PITCH ** 2)
    + 0.5 * Math.PI * HUB_T * (HUB_R ** 4 - A ** 4) + 0.5 * Math.PI * H_RIM * (R ** 4 - g.Ri ** 4);
  return { m: RHO * (web + hub + rim), I: RHO * I };
}
export const FLY = { R, A, HUB_R, HUB_T, H_RIM, PITCH, LIMIT, SCALE, RHO }; // for the workshop's flywheel
export const STOCK = massProps({ n: 0, rp: 0, t: 0.008, w: W0, Ri: R - W0 });

export function axi(r, g, w2) {
  if (r >= g.Ri) return { st: w2 * r * r * (1 - 0.5 * KAPPA), sr: 0 };
  const b = g.Ri, a = A;
  let st = K1 * w2 * (b * b + a * a + (a * a * b * b) / (r * r) - K2 * r * r);
  let sr = K1 * w2 * (b * b + a * a - (a * a * b * b) / (r * r) - r * r);
  const q = (KAPPA * w2 * ((g.Ri + R) / 2) * g.w * H_RIM) / g.t;
  const kq = (q * b * b) / (b * b - a * a), thin = r < HUB_R ? g.t / HUB_T : 1;
  st += kq * (1 + (a * a) / (r * r)) * thin; sr += kq * (1 - (a * a) / (r * r)) * thin;
  return { st, sr };
}
export function vmAt(x, y, g, w2) {
  const r = Math.hypot(x, y);
  if (r < A || r > R) return -1;
  const { st: st0, sr } = axi(r, g, w2);
  let st = st0;
  if (g.n && r < g.Ri) {
    let conc = 0;
    for (let k = 0; k < g.n; k++) {
      const ang = (k / g.n) * Math.PI * 2, c = Math.cos(ang), s = Math.sin(ang);
      const dx = x - c * PITCH, dy = y - s * PITCH, d = Math.hypot(dx, dy);
      if (d < g.rp) return -1;
      const cs = (dx * -s + dy * c) / d;
      conc += (g.rp / d) ** 2 * (2 - 2 * cs * cs);
    }
    const f = (g.n * g.rp) / (Math.PI * PITCH), wgt = Math.exp(-(((r - PITCH) / (g.rp * 1.4 + 0.004)) ** 2));
    st *= (1 + conc) / (1 - f * wgt);
  }
  return Math.sqrt(st * st - st * sr + sr * sr);
}
export function peak(g, w2) {
  let best = 0;
  const sector = g.n ? (Math.PI * 2) / g.n : Math.PI / 3;
  for (let i = 0; i <= 50; i++) {
    const r = A + (i / 50) * (R - A) * 0.999 + 1e-5;
    for (let j = 0; j < 24; j++) { const th = (j / 24) * sector; best = Math.max(best, vmAt(Math.cos(th) * r, Math.sin(th) * r, g, w2)); }
  }
  if (g.n) for (let j = 0; j < 36; j++) { const ps = (j / 36) * Math.PI * 2; best = Math.max(best, vmAt(PITCH + Math.cos(ps) * g.rp * 1.002, Math.sin(ps) * g.rp * 1.002, g, w2)); }
  return best;
}
const STOPS = [[0, 30, 60, 200], [0.25, 0, 170, 255], [0.5, 40, 200, 80], [0.75, 255, 215, 0], [1, 225, 25, 25]];
export function band(v) {
  const t = Math.min(11, Math.max(0, Math.floor(v * 12))) / 11;
  for (let i = 1; i < STOPS.length; i++) if (t <= STOPS[i][0]) {
    const [t0, r0, g0, b0] = STOPS[i - 1], [t1, r1, g1, b1] = STOPS[i], u = (t - t0) / (t1 - t0);
    return [r0 + (r1 - r0) * u, g0 + (g1 - g0) * u, b0 + (b1 - b0) * u];
  }
  return [225, 25, 25];
}
export { LIMIT, RHO, NU, R, A, HUB_R, HUB_T, W0, H_RIM, PITCH, SCALE }; // for the old drawing
