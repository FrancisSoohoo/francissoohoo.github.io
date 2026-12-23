// A real CART decision tree, for the workshop and for the old Fig. 005 (js/tree.js).
// The data is a synthetic stand-in for the UCI Cleveland heart-disease set (303 patients,
// the same 13 features), drawn class by class to resemble its published distributions, so the
// figure can retrain live without shipping patient data. The algorithm is the real thing:
// Gini or entropy splits, max depth, min samples per leaf, balanced class weights,
// a stratified train / test split and 5-fold cross-validation for the depth curve.
import { rng, clamp } from './util.js';

/* ---------- features: numeric splits on value <= t, categorical splits on value == c ---------- */
export const FEATURES = [
  { key: 'age', label: 'Age', kind: 'num', fmt: (t) => `Age ≤ ${Math.round(t)}` },
  { key: 'sex', label: 'Sex', kind: 'cat', cats: ['Female', 'Male'], fmt: (c) => (c === 1 ? 'Male' : 'Female') },
  { key: 'cp', label: 'Chest pain', kind: 'cat', cats: ['typical', 'atypical', 'non-anginal', 'none (silent)'], fmt: (c) => `Chest pain: ${['typical', 'atypical', 'non-anginal', 'none'][c]}` },
  { key: 'trestbps', label: 'Resting BP', kind: 'num', fmt: (t) => `Rest BP ≤ ${Math.round(t)}` },
  { key: 'chol', label: 'Cholesterol', kind: 'num', fmt: (t) => `Cholesterol ≤ ${Math.round(t)}` },
  { key: 'fbs', label: 'Fasting sugar', kind: 'cat', cats: ['normal', 'high'], fmt: (c) => (c ? 'High fasting sugar' : 'Normal fasting sugar') },
  { key: 'restecg', label: 'Resting ECG', kind: 'cat', cats: ['normal', 'ST-T', 'LVH'], fmt: (c) => `Rest ECG: ${['normal', 'ST-T', 'LVH'][c]}` },
  { key: 'thalach', label: 'Max heart rate', kind: 'num', fmt: (t) => `Max HR ≤ ${Math.round(t)}` },
  { key: 'exang', label: 'Exercise angina', kind: 'cat', cats: ['no', 'yes'], fmt: (c) => (c ? 'Exercise angina' : 'No exercise angina') },
  { key: 'oldpeak', label: 'ST depression', kind: 'num', fmt: (t) => `ST depression ≤ ${t.toFixed(1)}` },
  { key: 'slope', label: 'ST slope', kind: 'cat', cats: ['up', 'flat', 'down'], fmt: (c) => `ST slope: ${['up', 'flat', 'down'][c]}` },
  { key: 'ca', label: 'Major vessels', kind: 'num', fmt: (t) => `Vessels ≤ ${Math.floor(t)}` },
  { key: 'thal', label: 'Thallium test', kind: 'cat', cats: ['normal', 'fixed', 'reversible'], fmt: (c) => `Thal: ${['normal', 'fixed defect', 'reversible'][c]}` },
];

/* ---------- synthetic patients ---------- */
export function makeData(seed = 303) {
  const R = rng(seed);
  const gauss = () => { let u = 0, v = 0; while (!u) u = R(); while (!v) v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const N = (m, s, lo, hi) => clamp(m + s * gauss(), lo, hi);
  const pick = (ps) => { let r = R(), i = 0; for (; i < ps.length - 1; i++) { if ((r -= ps[i]) < 0) break; } return i; };
  const rows = [];
  for (let i = 0; i < 303; i++) {
    const y = R() < 0.46 ? 1 : 0;
    rows.push({
      y,
      age: Math.round(y ? N(56.6, 7.9, 29, 77) : N(52.5, 9.5, 29, 77)),
      sex: R() < (y ? 0.82 : 0.56) ? 1 : 0,
      cp: pick(y ? [0.05, 0.07, 0.13, 0.75] : [0.1, 0.25, 0.41, 0.24]),
      trestbps: Math.round(y ? N(134, 19, 94, 200) : N(129, 16, 94, 180)),
      chol: Math.round(y ? N(251, 49, 130, 420) : N(242, 53, 126, 420)),
      fbs: R() < (y ? 0.16 : 0.14) ? 1 : 0,
      restecg: pick(y ? [0.4, 0.02, 0.58] : [0.58, 0.01, 0.41]),
      thalach: Math.round(y ? N(139, 23, 71, 195) : N(158, 19, 96, 202)),
      exang: R() < (y ? 0.55 : 0.14) ? 1 : 0,
      oldpeak: Math.round(Math.abs(y ? N(1.6, 1.3, -5, 6.2) : N(0.6, 0.8, -4, 4.2)) * 10) / 10,
      slope: pick(y ? [0.25, 0.65, 0.1] : [0.65, 0.29, 0.06]),
      ca: pick(y ? [0.33, 0.32, 0.22, 0.13] : [0.79, 0.13, 0.05, 0.03]),
      thal: pick(y ? [0.27, 0.09, 0.64] : [0.79, 0.04, 0.17]),
    });
  }
  return rows;
}

/* ---------- CART ---------- */
const impurity = (p, crit) => {
  if (p <= 0 || p >= 1) return 0;
  return crit === 'entropy' ? -(p * Math.log2(p) + (1 - p) * Math.log2(1 - p)) : 2 * p * (1 - p);
};
export function fit(rows, w, idx, o, depth = 0, imp = null) {
  let W = 0, Wp = 0;
  for (const i of idx) { W += w[i]; if (rows[i].y) Wp += w[i]; }
  const node = { n: idx.length, w: W, p: W ? Wp / W : 0, depth, idx };
  if (depth >= o.depth || idx.length < 2 * o.minLeaf || node.p === 0 || node.p === 1) return node;
  const parentImp = impurity(node.p, o.crit);
  let best = null;
  for (const f of FEATURES) {
    if (!o.features.has(f.key)) continue;
    if (f.kind === 'cat') {
      for (let c = 0; c < f.cats.length; c++) {
        let wl = 0, wlp = 0, nl = 0;
        for (const i of idx) if (rows[i][f.key] === c) { wl += w[i]; nl++; if (rows[i].y) wlp += w[i]; }
        const nr = idx.length - nl;
        if (nl < o.minLeaf || nr < o.minLeaf) continue;
        const wr = W - wl, wrp = Wp - wlp;
        const gain = W * parentImp - (wl * impurity(wlp / wl, o.crit) + wr * impurity(wrp / wr, o.crit));
        if (!best || gain > best.gain + 1e-12) best = { f, c, gain };
      }
    } else {
      const s = idx.slice().sort((a, b) => rows[a][f.key] - rows[b][f.key]);
      let wl = 0, wlp = 0;
      for (let k = 0; k < s.length - 1; k++) {
        const i = s[k];
        wl += w[i]; if (rows[i].y) wlp += w[i];
        const v = rows[i][f.key], vn = rows[s[k + 1]][f.key];
        if (v === vn || k + 1 < o.minLeaf || s.length - k - 1 < o.minLeaf) continue;
        const wr = W - wl, wrp = Wp - wlp;
        const gain = W * parentImp - (wl * impurity(wlp / wl, o.crit) + wr * impurity(wrp / wr, o.crit));
        if (!best || gain > best.gain + 1e-12) best = { f, t: (v + vn) / 2, gain };
      }
    }
  }
  if (!best || best.gain <= 1e-9) return node;
  const goesYes = (r) => (best.f.kind === 'cat' ? r[best.f.key] === best.c : r[best.f.key] <= best.t);
  const yes = [], no = [];
  for (const i of idx) (goesYes(rows[i]) ? yes : no).push(i);
  node.split = best; node.test = goesYes;
  node.rule = best.f.kind === 'cat' ? best.f.fmt(best.c) : best.f.fmt(best.t);
  node.yes = fit(rows, w, yes, o, depth + 1);
  node.no = fit(rows, w, no, o, depth + 1);
  return node;
}
export const predictP = (node, r) => { while (node.split) node = node.test(r) ? node.yes : node.no; return node.p; };
export function weights(rows, idx, balanced) {
  const w = new Float64Array(rows.length).fill(1);
  if (balanced) {
    let pos = 0; for (const i of idx) pos += rows[i].y;
    const neg = idx.length - pos;
    for (const i of idx) w[i] = rows[i].y ? idx.length / (2 * Math.max(1, pos)) : idx.length / (2 * Math.max(1, neg));
  }
  return w;
}
export function score(tree, rows, idx) {
  let tp = 0, fp = 0, tn = 0, fn = 0;
  for (const i of idx) { const yhat = predictP(tree, rows[i]) >= 0.5 ? 1 : 0, y = rows[i].y; if (yhat && y) tp++; else if (yhat) fp++; else if (y) fn++; else tn++; }
  const n = idx.length || 1;
  return { tp, fp, tn, fn, acc: (tp + tn) / n, prec: tp / Math.max(1, tp + fp), rec: tp / Math.max(1, tp + fn), spec: tn / Math.max(1, tn + fp) };
}
export function stratSplit(rows, testFrac, seed) {
  const R = rng(seed);
  const by = [[], []];
  rows.forEach((r, i) => by[r.y].push(i));
  const train = [], test = [];
  for (const g of by) {
    for (let k = g.length - 1; k > 0; k--) { const j = Math.floor(R() * (k + 1)); [g[k], g[j]] = [g[j], g[k]]; }
    const nt = Math.round(g.length * testFrac);
    test.push(...g.slice(0, nt)); train.push(...g.slice(nt));
  }
  return { train, test };
}
export function importance(tree) {
  const imp = Object.fromEntries(FEATURES.map((f) => [f.key, 0]));
  const walk = (n) => { if (!n.split) return; imp[n.split.f.key] += n.split.gain; walk(n.yes); walk(n.no); };
  walk(tree);
  const tot = Object.values(imp).reduce((a, b) => a + b, 0) || 1;
  return FEATURES.map((f) => ({ f, v: imp[f.key] / tot })).sort((a, b) => b.v - a.v);
}
export const leaves = (n, out = []) => { if (!n.split) out.push(n); else { leaves(n.yes, out); leaves(n.no, out); } return out; };
export const depthOf = (n) => (n.split ? 1 + Math.max(depthOf(n.yes), depthOf(n.no)) : 0);
