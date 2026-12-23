// Fig. 005: the decision tree on the page, retrained in the browser whenever a parameter changes. The tree itself is in tree-model.js.
import { roll, rng } from './util.js';
import { FEATURES, makeData, fit, weights, score, stratSplit, importance, leaves, depthOf } from './tree-model.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };

/* ---------- UI ---------- */
export function initTree() {
  const svg = document.getElementById('tree-svg');
  const crumbs = document.getElementById('ml-crumbs');
  const note = document.getElementById('tree-note');
  const curveSvg = document.getElementById('tree-curve');
  const cmSvg = document.getElementById('ml-cm');
  const impEl = document.getElementById('ml-imp');
  const chipsEl = document.getElementById('ml-features');
  const fig = document.getElementById('tree-fig');
  const $ = (id) => document.getElementById(id);

  const o = { depth: 4, minLeaf: 5, crit: 'gini', balanced: true, testFrac: 0.3, seed: 11, features: new Set(FEATURES.map((f) => f.key)) };
  const rows = makeData();
  let tree = null, split = null, viewRoot = null, trace = false, curveTimer = 0;
  const pathTo = new Map(); // node -> [ancestors...]

  // feature chips
  FEATURES.forEach((f) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ml-chip'; b.textContent = f.label; b.setAttribute('aria-pressed', 'true');
    b.addEventListener('click', () => {
      if (o.features.has(f.key)) { if (o.features.size <= 1) return; o.features.delete(f.key); } else o.features.add(f.key);
      b.setAttribute('aria-pressed', String(o.features.has(f.key)));
      retrain(true);
    });
    chipsEl.appendChild(b);
  });

  function retrain(curveToo = false) {
    split = stratSplit(rows, o.testFrac, o.seed);
    const w = weights(rows, split.train, o.balanced);
    tree = fit(rows, w, split.train, o);
    pathTo.clear();
    const walk = (n, anc) => { pathTo.set(n, anc); if (n.split) { walk(n.yes, [...anc, [n, 'yes']]); walk(n.no, [...anc, [n, 'no']]); } };
    walk(tree, []);
    viewRoot = tree;
    renderTree(); renderMetrics();
    if (curveToo) { clearTimeout(curveTimer); curveTimer = setTimeout(renderCurve, 60); }
  }

  /* ----- the tree: four readable levels from the node you're looking at; click to drill in ----- */
  function riskPath() {
    const ls = leaves(tree).filter((l) => l.n >= Math.max(5, o.minLeaf));
    ls.sort((a, b) => b.p - a.p || b.n - a.n);
    return ls[0] || null;
  }
  function renderTree() {
    const Wpx = Math.max(300, svg.clientWidth || 900);
    const levels = Wpx < 560 ? 3 : 4;
    const rowH = 92, H = levels * rowH + 8;
    svg.setAttribute('viewBox', `0 0 ${Wpx} ${H}`);
    svg.style.height = `${H}px`;
    svg.textContent = '';
    const defs = el('defs', {}, svg);
    const pat = el('pattern', { id: 'ml-dots', width: 4, height: 4, patternUnits: 'userSpaceOnUse' }, defs);
    el('circle', { cx: 2, cy: 2, r: 1.05, fill: 'var(--ink)' }, pat);
    const hot = trace ? riskPath() : null;
    const onPath = new Set();
    if (hot) { onPath.add(hot); for (const [a] of pathTo.get(hot)) onPath.add(a); }
    const gE = el('g', {}, svg), gN = el('g', {}, svg);
    const draw = (n, lvl, slot, px, py, edge) => {
      const slots = 2 ** lvl, sw = Wpx / slots, cx = sw * (slot + 0.5), y = 6 + lvl * rowH;
      const bw = Math.min(sw - 10, 176), bh = 66;
      if (px !== null) {
        el('path', { d: `M${px},${py} C${px},${py + 22} ${cx},${y - 22} ${cx},${y}`, class: `ml-edge${onPath.has(n) ? ' is-hot' : ''}` }, gE);
        const t = el('text', { x: (px + cx) / 2 + (edge === 'yes' ? -6 : 6), y: (py + y) / 2, class: 'ml-edge-t', 'text-anchor': edge === 'yes' ? 'end' : 'start' }, gE);
        t.textContent = edge;
      }
      const g = el('g', { class: `ml-node${n.split ? ' is-split' : ' is-leaf'}${onPath.has(n) ? ' is-hot' : ''}`, transform: `translate(${cx - bw / 2},${y})` }, gN);
      el('rect', { width: bw, height: bh, class: 'ml-box' }, g);
      if (!n.split) el('rect', { x: 3, y: 3, width: bw - 6, height: bh - 6, class: 'ml-leafline' }, g);
      const title = el('text', { x: 8, y: 19, class: 'ml-rule' }, g);
      const fits = (s) => s.length * 6.6 < bw - 14;
      const rule = n.split ? n.rule : `Leaf: ${n.p >= 0.5 ? 'at risk' : 'healthy'}`;
      title.textContent = fits(rule) ? rule : `${rule.slice(0, Math.max(4, Math.floor((bw - 14) / 6.6) - 1))}…`;
      const sub = el('text', { x: 8, y: 36, class: 'ml-sub' }, g);
      sub.textContent = `n ${n.n} · risk ${Math.round(n.p * 100)}%`;
      el('rect', { x: 8, y: 46, width: bw - 16, height: 10, class: 'ml-bar' }, g);
      el('rect', { x: 8, y: 46, width: Math.max(0.5, (bw - 16) * n.p), height: 10, fill: 'url(#ml-dots)', class: 'ml-barfill' }, g);
      const tip = el('title', {}, g); tip.textContent = `${n.split ? n.rule + '?' : 'Leaf'} ${n.n} patients in training, ${Math.round(n.p * 100)}% at risk`;
      if (n.split) {
        if (lvl === levels - 1) {
          const more = el('text', { x: bw / 2, y: bh + 14, class: 'ml-more', 'text-anchor': 'middle' }, g);
          more.textContent = `+${depthOf(n)} more · open`;
        }
        g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button');
        g.setAttribute('aria-label', `Open the branch under ${n.rule}`);
        const open = () => { if (n !== viewRoot) { viewRoot = n; renderTree(); } };
        g.addEventListener('click', open);
        g.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); open(); } });
        if (lvl < levels - 1) { draw(n.yes, lvl + 1, slot * 2, cx, y + bh, 'yes'); draw(n.no, lvl + 1, slot * 2 + 1, cx, y + bh, 'no'); }
      }
    };
    draw(viewRoot, 0, 0, null, null, null);
    // breadcrumbs back up the tree
    crumbs.textContent = '';
    const anc = pathTo.get(viewRoot) || [];
    const add = (label, node) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'ml-crumb'; b.textContent = label;
      if (node === viewRoot) b.setAttribute('aria-current', 'true');
      b.addEventListener('click', () => { viewRoot = node; renderTree(); });
      crumbs.appendChild(b);
    };
    add(`All ${tree.n} training patients`, tree);
    anc.forEach(([a, side], i) => add(`${a.rule}: ${side}`, i + 1 < anc.length ? anc[i + 1][0] : viewRoot));
    svg.setAttribute('aria-label', `Decision tree, depth ${depthOf(tree)}, ${leaves(tree).length} leaves. Showing ${levels} levels from ${viewRoot === tree ? 'the root' : viewRoot.rule}.`);
  }

  /* ----- metrics, confusion matrix, importance ----- */
  const pct = (v) => `${Math.round(v * 100)}`;
  function renderMetrics() {
    const te = score(tree, rows, split.test), tr = score(tree, rows, split.train);
    roll('ml-acc', pct(te.acc)); roll('ml-prec', pct(te.prec)); roll('ml-rec', pct(te.rec)); roll('ml-spec', pct(te.spec));
    $('ml-train').textContent = `${pct(tr.acc)}%`;
    $('ml-leaves').textContent = `${leaves(tree).length} leaves, depth ${depthOf(tree)}`;
    // confusion matrix
    cmSvg.textContent = '';
    const cells = [[te.tn, 'True healthy'], [te.fp, 'False alarm'], [te.fn, 'Missed'], [te.tp, 'Caught']];
    const max = Math.max(...cells.map((c) => c[0]), 1);
    const defs = el('defs', {}, cmSvg);
    cells.forEach(([v, lab], k) => {
      const x = 44 + (k % 2) * 88, y = 22 + Math.floor(k / 2) * 62;
      const pid = `cm${k}`, pat = el('pattern', { id: pid, width: 5, height: 5, patternUnits: 'userSpaceOnUse' }, defs);
      el('circle', { cx: 2.5, cy: 2.5, r: (0.3 + 2 * Math.sqrt(v / max)).toFixed(2), fill: 'var(--ink)' }, pat);
      el('rect', { x, y, width: 84, height: 58, fill: `url(#${pid})`, stroke: 'var(--ink)', 'stroke-width': 1.2 }, cmSvg);
      el('rect', { x: x + 6, y: y + 8, width: 72, height: 40, fill: 'var(--paper)', stroke: 'var(--ink)' }, cmSvg);
      const t = el('text', { x: x + 42, y: y + 27, 'text-anchor': 'middle', class: 'cm-n' }, cmSvg); t.textContent = v;
      const l = el('text', { x: x + 42, y: y + 42, 'text-anchor': 'middle', class: 'cm-l' }, cmSvg); l.textContent = lab;
    });
    [['Predicted healthy', 86], ['Predicted at risk', 174]].forEach(([s, x]) => { const t = el('text', { x, y: 14, 'text-anchor': 'middle', class: 'cm-ax' }, cmSvg); t.textContent = s; });
    [['Healthy', 51], ['At risk', 113]].forEach(([s, y]) => { const t = el('text', { x: 38, y, 'text-anchor': 'end', class: 'cm-ax' }, cmSvg); t.textContent = s; });
    // importance
    impEl.textContent = '';
    importance(tree).slice(0, 6).forEach(({ f, v }) => {
      const row = document.createElement('div'); row.className = 'imp-row';
      row.innerHTML = `<span class="imp-name"></span><span class="imp-bar"><i style="width:${(v * 100).toFixed(1)}%"></i></span><span class="imp-v">${Math.round(v * 100)}%</span>`;
      row.querySelector('.imp-name').textContent = f.label;
      impEl.appendChild(row);
    });
    const hot = riskPath();
    let txt = `Test accuracy ${pct(te.acc)}% against ${pct(tr.acc)}% on training.`;
    if (tr.acc - te.acc > 0.12) txt += ' The gap says it is memorising the training patients: overfitting.';
    else if (depthOf(tree) <= 2) txt += ' Shallow and general, but it misses structure.';
    else txt += ' Training and test agree reasonably: it generalises.';
    if (trace && hot) {
      const rules = (pathTo.get(hot) || []).map(([a, side]) => (side === 'yes' ? a.rule : `not (${a.rule})`));
      txt = `Highest-risk path: ${rules.join(' → ')} → ${Math.round(hot.p * 100)}% at risk (${hot.n} patients).`;
      if (rules.some((r) => r.includes('none'))) txt += ' Note the silent profile: no chest pain at all.';
    }
    note.textContent = txt;
  }

  /* ----- depth curve: 5-fold cross-validation on the training set at every depth ----- */
  function renderCurve() {
    const folds = 5, tr = split.train.slice();
    const R = rng(o.seed * 7 + 3);
    for (let k = tr.length - 1; k > 0; k--) { const j = Math.floor(R() * (k + 1)); [tr[k], tr[j]] = [tr[j], tr[k]]; }
    const pts = [];
    for (let d = 1; d <= 15; d++) {
      const oo = { ...o, depth: d };
      let cv = 0, trainAcc = 0;
      for (let f = 0; f < folds; f++) {
        const val = tr.filter((_, i) => i % folds === f), fitIdx = tr.filter((_, i) => i % folds !== f);
        const t = fit(rows, weights(rows, fitIdx, o.balanced), fitIdx, oo);
        cv += score(t, rows, val).acc / folds;
        trainAcc += score(t, rows, fitIdx).acc / folds;
      }
      pts.push({ d, cv, train: trainAcc });
    }
    const Wc = 300, Hc = 150, x0 = 34, y0 = 12, x1 = Wc - 10, y1 = Hc - 26;
    curveSvg.setAttribute('viewBox', `0 0 ${Wc} ${Hc}`);
    curveSvg.textContent = '';
    const X = (d) => x0 + ((d - 1) / 14) * (x1 - x0), Y = (a) => y1 - ((a - 0.5) / 0.5) * (y1 - y0);
    el('line', { x1: x0, y1, x2: x1, y2: y1, class: 'cv-axis' }, curveSvg);
    el('line', { x1: x0, y1: y0, x2: x0, y2: y1, class: 'cv-axis' }, curveSvg);
    [0.5, 0.75, 1].forEach((a) => { const t = el('text', { x: x0 - 4, y: Y(a) + 4, 'text-anchor': 'end', class: 'cv-tick' }, curveSvg); t.textContent = `${Math.round(a * 100)}`; });
    [1, 5, 10, 15].forEach((d) => { const t = el('text', { x: X(d), y: y1 + 14, 'text-anchor': 'middle', class: 'cv-tick' }, curveSvg); t.textContent = d; });
    const line = (key, cls) => el('path', { d: pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.d).toFixed(1)},${Y(p[key]).toFixed(1)}`).join(''), class: cls }, curveSvg);
    line('train', 'cv-train'); line('cv', 'cv-cv');
    const best = pts.reduce((a, b) => (b.cv > a.cv ? b : a));
    el('line', { x1: X(o.depth), y1: y0, x2: X(o.depth), y2: y1, class: 'cv-now' }, curveSvg);
    el('circle', { cx: X(best.d), cy: Y(best.cv), r: 4, class: 'cv-best' }, curveSvg);
    const lb = el('text', { x: X(best.d) + 6, y: Y(best.cv) - 6, class: 'cv-tick' }, curveSvg); lb.textContent = `best CV, depth ${best.d}`;
    const l1 = el('text', { x: x1, y: Y(pts[14].train) - 6, 'text-anchor': 'end', class: 'cv-tick' }, curveSvg); l1.textContent = 'training';
    const l2 = el('text', { x: x1, y: Y(pts[14].cv) + 14, 'text-anchor': 'end', class: 'cv-tick' }, curveSvg); l2.textContent = 'cross-validated';
  }

  /* ----- controls ----- */
  const depthIn = $('tree-depth'), leafIn = $('ml-minleaf');
  depthIn.addEventListener('input', () => { o.depth = +depthIn.value; roll('tree-depth-roll', o.depth); retrain(false); renderCurveNow(); });
  leafIn.addEventListener('input', () => { o.minLeaf = +leafIn.value; roll('ml-minleaf-roll', o.minLeaf); retrain(true); });
  const renderCurveNow = () => { clearTimeout(curveTimer); curveTimer = setTimeout(renderCurve, 30); };
  const seg = (attr, fn) => fig.querySelectorAll(`[data-${attr}]`).forEach((b) => b.addEventListener('click', () => {
    fig.querySelectorAll(`[data-${attr}]`).forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    fn(b.dataset[attr]); retrain(true);
  }));
  seg('crit', (v) => { o.crit = v; });
  seg('cw', (v) => { o.balanced = v === 'balanced'; });
  seg('split', (v) => { o.testFrac = +v; });
  $('ml-reshuffle').addEventListener('click', () => { o.seed = (o.seed * 31 + 7) % 9973; retrain(true); });
  const traceBtn = $('tree-trace');
  traceBtn.addEventListener('click', () => {
    trace = !trace;
    traceBtn.setAttribute('aria-pressed', String(trace));
    if (trace) { const hot = riskPath(); const anc = hot ? pathTo.get(hot) : []; viewRoot = anc.length > 3 ? anc[anc.length - 3][0] : tree; }
    renderTree(); renderMetrics();
  });
  let rw = 0;
  new ResizeObserver(() => { const w = svg.clientWidth; if (w && Math.abs(w - rw) > 4) { rw = w; renderTree(); } }).observe(svg);
  retrain(true);
}
