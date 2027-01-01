/* The outline of a shape: the same lines, in the same order, as three's own EdgesGeometry gives, in a fraction of the time.
   That one writes out the place of every corner in words again for every triangle that touches it; here each corner is looked up
   once and has a number from then on. Rooms with thousands of drawn edges are built this way. */
/** @returns {number[]} x, y, z of both ends of every line. deg: from how sharp a fold on there is a line */
export function edgesOf(geo, deg = 1) {
  const P = geo.getAttribute('position'), I = geo.getIndex(), n = I ? I.count : P.count, sharp = Math.cos(Math.PI / 180 * deg), out = [];
  const X = new Float64Array(P.count), Y = X.slice(), Z = X.slice(), id = new Int32Array(P.count), at = new Map(); // corners closer than a ten-thousandth are one
  for (let i = 0; i < P.count; i++) {
    const x = X[i] = P.getX(i), y = Y[i] = P.getY(i), z = Z[i] = P.getZ(i), k = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`; let v = at.get(k); if (v === undefined) at.set(k, v = at.size); id[i] = v;
  }
  const N = at.size, open = new Map(), v = [0, 0, 0]; // open: edges seen from one side so far, as [from, to, the way that side faces]; null once both are known
  for (let t = 0; t < n; t += 3) {
    for (let j = 0; j < 3; j++) v[j] = I ? I.getX(t + j) : t + j;
    const [a, b, c] = v; if (id[a] === id[b] || id[b] === id[c] || id[c] === id[a]) continue;
    const ux = X[c] - X[b], uy = Y[c] - Y[b], uz = Z[c] - Z[b], wx = X[a] - X[b], wy = Y[a] - Y[b], wz = Z[a] - Z[b];
    let x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; const l = x * x + y * y + z * z, k = l > 0 ? 1 / Math.sqrt(l) : 0; x *= k; y *= k; z *= k;
    for (let j = 0; j < 3; j++) {
      const p = v[j], q = v[(j + 1) % 3], back = id[q] * N + id[p], o = open.get(back);
      if (o) { if (x * o[2] + y * o[3] + z * o[4] <= sharp) out.push(X[p], Y[p], Z[p], X[q], Y[q], Z[q]); open.set(back, null); }
      else { const key = id[p] * N + id[q]; if (!open.has(key)) open.set(key, [p, q, x, y, z]); }
    }
  }
  for (const o of open.values()) if (o) out.push(X[o[0]], Y[o[0]], Z[o[0]], X[o[1]], Y[o[1]], Z[o[1]]);
  return out;
}
