// The figures of the games on the roof are modelled here, once, and saved to roof/models: this file is not part of the site.
// A figure is made of parts. Each part is a solid described by distances (rounded cones, ellipsoids, boxes, melted together or cut
// out of each other), so a sleeve can be "the arm, 12 mm thicker, from here to there". The surface is found on a fine grid, then
// thinned to a few thousand points where it is flat; every point gets its colour, its shade and the bones it hangs on.
export const { min, max, abs, sqrt, sin, cos, PI, hypot, exp, atan2 } = Math;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, k) => a + (b - a) * k, soft = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
/* ---------- solids: each is a function (x, y, z) => distance ---------- */
export const cone = (a, b, r1, r2 = r1) => { const [ax, ay, az] = a, bx = b[0] - ax, by = b[1] - ay, bz = b[2] - az, l = bx * bx + by * by + bz * bz || 1e-9; return (x, y, z) => { const px = x - ax, py = y - ay, pz = z - az, h = clamp((px * bx + py * by + pz * bz) / l, 0, 1), dx = px - bx * h, dy = py - by * h, dz = pz - bz * h; return sqrt(dx * dx + dy * dy + dz * dz) - (r1 + (r2 - r1) * h); }; };
const turn = r => { const [cx, sx, cy, sy, cz, sz] = [cos(r[0]), sin(r[0]), cos(r[1]), sin(r[1]), cos(r[2] || 0), sin(r[2] || 0)]; // into the solid's own frame: undo z, then y, then x turned
  return (x, y, z) => { let a = x * cy - z * sy, c = x * sy + z * cy; let b = y * cx + c * sx; c = -y * sx + c * cx; return [a * cz + b * sz, -a * sz + b * cz, c]; }; };
export const ell = (c, r, rot) => { const [cx, cy, cz] = c, [a, b, d] = r, R = rot && turn(rot); return (x, y, z) => { x -= cx; y -= cy; z -= cz; if (R) [x, y, z] = R(x, y, z); const u = x / a, v = y / b, w = z / d, k0 = sqrt(u * u + v * v + w * w), p = u / a, q = v / b, s = w / d, k1 = sqrt(p * p + q * q + s * s); return k1 < 1e-9 ? -min(a, b, d) : k0 * (k0 - 1) / k1; }; };
export const box = (c, h, e = .01, rot) => { const [cx, cy, cz] = c, [a, b, d] = h, R = rot && turn(rot); return (x, y, z) => { x -= cx; y -= cy; z -= cz; if (R) [x, y, z] = R(x, y, z); const u = abs(x) - a + e, v = abs(y) - b + e, w = abs(z) - d + e; return sqrt(max(u, 0) ** 2 + max(v, 0) ** 2 + max(w, 0) ** 2) + min(max(u, v, w), 0) - e; }; };
export const ring = (c, R, r, rot, flat = 1) => { const [cx, cy, cz] = c, T = rot && turn(rot); return (x, y, z) => { x -= cx; y -= cy; z -= cz; if (T) [x, y, z] = T(x, y, z); return hypot(hypot(x, z) - R, y * flat) - r; }; }; // lies flat until turned
export const rod = (c, r, h, e = .004, rot) => { const [cx, cy, cz] = c, T = rot && turn(rot); return (x, y, z) => { x -= cx; y -= cy; z -= cz; if (T) [x, y, z] = T(x, y, z); const u = hypot(x, z) - r + e, v = abs(y) - h + e; return sqrt(max(u, 0) ** 2 + max(v, 0) ** 2) + min(max(u, v), 0) - e; }; };
/** through several points, thickness given at each */
export const path = (pts, k = .012) => blend(k, ...pts.slice(1).map((p, i) => cone(pts[i], p, pts[i][3], p[3])));
export const half = (p, n) => { const l = hypot(...n), [a, b, c] = n.map(v => v / l), d = p[0] * a + p[1] * b + p[2] * c; return (x, y, z) => x * a + y * b + z * c - d; }; // everything behind the plane
/* ---------- putting them together ---------- */
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
export const blend = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = smin(d, f[i](x, y, z), k); return d; };
export const join = (...f) => (x, y, z) => { let d = 1e9; for (const g of f) d = min(d, g(x, y, z)); return d; };
export const cut = (f, g, k = .006) => (x, y, z) => -smin(-f(x, y, z), g(x, y, z), k); // f without g
export const both = (f, g, k = .006) => (x, y, z) => -smin(-f(x, y, z), -g(x, y, z), k); // where they overlap
export const grow = (f, t) => (x, y, z) => f(x, y, z) - (typeof t === 'number' ? t : t(x, y, z));
export const shell = (f, t) => (x, y, z) => abs(f(x, y, z)) - t;
export const sym = f => (x, y, z) => f(abs(x), y, z);
export const flip = f => (x, y, z) => f(-x, y, z);
const hash = (x, y, z) => { let n = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
export const noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = x - i, v = y - j, w = z - k, s = t => t * t * (3 - 2 * t), a = s(u), b = s(v), c = s(w), m = (p, q, t) => p + (q - p) * t; return m(m(m(hash(i, j, k), hash(i + 1, j, k), a), m(hash(i, j + 1, k), hash(i + 1, j + 1, k), a), b), m(m(hash(i, j, k + 1), hash(i + 1, j, k + 1), a), m(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), a), b), c) * 2 - 1; };

/* ---------- the surface ---------- */
function skinOf(f, B, s) { // surface nets on a grid of step s; far from the surface whole blocks are skipped
  const [x0, y0, z0, x1, y1, z1] = B, nx = Math.ceil((x1 - x0) / s) + 1, ny = Math.ceil((y1 - y0) / s) + 1, nz = Math.ceil((z1 - z0) / s) + 1, V = new Float32Array(nx * ny * nz).fill(1), at = (i, j, k) => i + nx * (j + ny * k), Q = 6;
  for (let k = 0; k < nz; k += Q) for (let j = 0; j < ny; j += Q) for (let i = 0; i < nx; i += Q) { const h = Q / 2, d = f(x0 + (i + h) * s, y0 + (j + h) * s, z0 + (k + h) * s), far = abs(d) > s * Q * 1.8; for (let c = k; c < min(nz, k + Q); c++) for (let b = j; b < min(ny, j + Q); b++) for (let a = i; a < min(nx, i + Q); a++) V[at(a, b, c)] = far ? d : f(x0 + a * s, y0 + b * s, z0 + c * s); }
  const id = new Int32Array(nx * ny * nz).fill(-1), P = [], T = [], E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], g = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { let m = 0; for (let c = 0; c < 8; c++) { g[c] = V[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; if (g[c] < 0) m |= 1 << c; } if (m === 0 || m === 255) continue; let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of E) if ((g[a] < 0) !== (g[b] < 0)) { const t = g[a] / (g[a] - g[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; } id[at(i, j, k)] = P.length / 3; P.push(x0 + (i + x / n) * s, y0 + (j + y / n) * s, z0 + (k + z / n) * s); }
  const quad = (a, b, c, d, w) => { if (min(a, b, c, d) < 0) return; if (w) T.push(a, b, c, a, c, d); else T.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const v = V[at(i, j, k)] < 0; if (v !== V[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], v); if (v !== V[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], v); if (v !== V[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], v); }
  const e = s * .2; for (let r = 0; r < 2; r++) for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2], d = f(x, y, z), a = f(x + e, y, z) - d, b = f(x, y + e, z) - d, c = f(x, y, z + e) - d, l = hypot(a, b, c) || 1, q = clamp(d, -s * .5, s * .5) * .9 / l; P[i] -= a * q; P[i + 1] -= b * q; P[i + 2] -= c * q; } // onto the surface itself
  return { P: Float64Array.from(P), T: Uint32Array.from(T) };
}
/** Thins a mesh to about n points: the edge whose loss changes the shape least goes first. dear(x, y, z): how much a place matters. */
function thin({ P, T }, n, dear) {
  const nv = P.length / 3, nt = T.length / 3, Q = new Float64Array(nv * 10), dead = new Uint8Array(nt), gone = new Uint8Array(nv), stamp = new Uint32Array(nv), F = Array.from({ length: nv }, () => []); let alive = nv;
  const nrm = (a, b, c) => { const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
  for (let t = 0; t < nt; t++) { const v = [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]], N = nrm(...v), l = hypot(...N) || 1e-12, [a, b, c] = N.map(q => q / l), i = v[0] * 3, d = -(a * P[i] + b * P[i + 1] + c * P[i + 2]), w = l * (dear ? dear(P[i], P[i + 1], P[i + 2]) : 1), q = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d]; for (const k of v) { F[k].push(t); for (let j = 0; j < 10; j++) Q[k * 10 + j] += q[j] * w; } }
  const H = [], up = i => { while (i > 0) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } }, push = e => { H.push(e); up(H.length - 1); }, pop = () => { const r = H[0], l = H.pop(); if (H.length) { H[0] = l; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[i][0] <= H[c][0]) break; [H[c], H[i]] = [H[i], H[c]]; i = c; } } return r; };
  const cost = (a, b) => { const q = []; for (let j = 0; j < 10; j++) q.push(Q[a * 10 + j] + Q[b * 10 + j]); let best = null; const ev = (x, y, z) => q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9], A = [P[a * 3], P[a * 3 + 1], P[a * 3 + 2]], B = [P[b * 3], P[b * 3 + 1], P[b * 3 + 2]], M = A.map((v, i) => (v + B[i]) / 2), tries = [A, B, M], det = q[0] * (q[4] * q[7] - q[5] * q[5]) - q[1] * (q[1] * q[7] - q[5] * q[2]) + q[2] * (q[1] * q[5] - q[4] * q[2]), L = hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]);
    if (abs(det) > 1e-14) { const X = [-(q[3] * (q[4] * q[7] - q[5] * q[5]) - q[1] * (q[6] * q[7] - q[5] * q[8]) + q[2] * (q[6] * q[5] - q[4] * q[8])) / det, -(q[0] * (q[6] * q[7] - q[8] * q[5]) - q[3] * (q[1] * q[7] - q[5] * q[2]) + q[2] * (q[1] * q[8] - q[6] * q[2])) / det, -(q[0] * (q[4] * q[8] - q[5] * q[6]) - q[1] * (q[1] * q[8] - q[6] * q[2]) + q[3] * (q[1] * q[5] - q[4] * q[2])) / det]; if (hypot(X[0] - M[0], X[1] - M[1], X[2] - M[2]) < L) tries.unshift(X); }
    for (const p of tries) { const c = ev(...p); if (!best || c < best[0] - 1e-18) best = [c, p]; } return [best[0] + L * L * 1e-7, a, b, stamp[a], stamp[b], best[1]]; };
  const near = v => { const s = new Set(); for (const t of F[v]) if (!dead[t]) for (let j = 0; j < 3; j++) { const u = T[t * 3 + j]; if (u !== v) s.add(u); } return s; };
  for (let v = 0; v < nv; v++) for (const u of near(v)) if (u > v) push(cost(v, u));
  while (alive > n && H.length) {
    const [, a, b, sa, sb, X] = pop(); if (gone[a] || gone[b] || stamp[a] !== sa || stamp[b] !== sb) continue; const na = near(a), nb = near(b); let both = 0; for (const u of na) if (nb.has(u)) both++; if (both !== 2) continue; let ok = true; // (more than two in common: the surface would pinch)
    for (const v of [a, b]) for (const t of F[v]) { if (dead[t]) continue; const w = [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]]; if (w.includes(a) && w.includes(b)) continue; const o = nrm(...w), i = v * 3, k = [P[i], P[i + 1], P[i + 2]]; P[i] = X[0]; P[i + 1] = X[1]; P[i + 2] = X[2]; const m = nrm(...w); [P[i], P[i + 1], P[i + 2]] = k; if (o[0] * m[0] + o[1] * m[1] + o[2] * m[2] < .2 * hypot(...o) * hypot(...m)) { ok = false; break; } } if (!ok) continue;
    P[a * 3] = X[0]; P[a * 3 + 1] = X[1]; P[a * 3 + 2] = X[2]; for (let j = 0; j < 10; j++) Q[a * 10 + j] += Q[b * 10 + j]; gone[b] = 1; alive--; stamp[a]++; for (const t of F[b]) { if (dead[t]) continue; let has = false; for (let j = 0; j < 3; j++) if (T[t * 3 + j] === a) has = true; if (has) { dead[t] = 1; continue; } for (let j = 0; j < 3; j++) if (T[t * 3 + j] === b) T[t * 3 + j] = a; F[a].push(t); } F[a] = F[a].filter(t => !dead[t]); for (const u of near(a)) { push(cost(a, u)); }
  }
  const map = new Int32Array(nv).fill(-1), p = [], t2 = []; for (let t = 0; t < nt; t++) if (!dead[t]) for (let j = 0; j < 3; j++) { const v = T[t * 3 + j]; if (map[v] < 0) { map[v] = p.length / 3; p.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); } t2.push(map[v]); } return { P: p, T: t2 };
}

/* ---------- a figure ---------- */
export class Figure {
  /** bones: { name: [ax, ay, az, bx, by, bz, how thick] } */
  constructor(name, bones) { this.name = name; this.bones = Object.keys(bones); this.seg = Object.values(bones); this.parts = []; }
  /** full: nothing of it is taken away, whatever covers it (the skin of a body that moves under its clothes); fur: how long the hair is there, 0..1, a function of the place;
   *  f: the solid. o: box, step, n (points left), c (colour, or a function of the place), m metal, r rough, e glow, k pattern (see roof/figures.js), on: the bones it may hang on, dear, s: how softly it bends */
  part(f, o) { this.parts.push({ f, step: .01, m: 0, r: .7, e: 0, k: 0, s: .035, ...o }); return this; }
  bake(log, few = 1) { // few: a share of the points, for the little one on the table
    const out = { p: [], n: [], c: [], m: [], j: [], w: [], i: [] }, all = this.parts.filter(p => !p.free).map(p => p.f), whole = (x, y, z) => { let d = 1e9; for (const f of all) d = min(d, f(x, y, z)); return d; };
    for (const q of this.parts) {
      const t0 = performance.now(); let M = skinOf(q.f, q.box, q.step); const raw = M.P.length / 3; if (!raw) { log?.(`${this.name}/${q.name}: empty`); continue; } const others = this.parts.filter(p => p !== q && !p.free && !q.keep).map(p => p.f), under = (x, y, z) => others.some(f => f(x, y, z) < (q.deep || -.006)); M = thin(M, few < 1 ? max(few < .3 ? 40 : 60, (q.n || 800) * few) : q.n || 800, (x, y, z) => (q.dear ? q.dear(x, y, z) : 1) * (under(x, y, z) ? q.full ? .3 : .02 : 1)); // what lies under another part gets few points, and then goes
      { const T = [], deep = []; for (let i = 0; i < M.P.length; i += 3) deep.push(under(M.P[i], M.P[i + 1], M.P[i + 2])); for (let i = 0; i < M.T.length; i += 3) { const t = M.T.slice(i, i + 3), c = [0, 1, 2].map(k => (M.P[t[0] * 3 + k] + M.P[t[1] * 3 + k] + M.P[t[2] * 3 + k]) / 3); if (q.full || !(deep[t[0]] && deep[t[1]] && deep[t[2]] && under(...c))) T.push(...t); } const map = new Map(), P = []; for (const v of T) if (!map.has(v)) { map.set(v, P.length / 3); P.push(M.P[v * 3], M.P[v * 3 + 1], M.P[v * 3 + 2]); } M = { P, T: T.map(v => map.get(v)) }; }
      const base = out.p.length / 3, e = q.eps || .0022, on = (q.on || this.bones).map(b => this.bones.indexOf(b)); if (on.includes(-1)) throw new Error('no such bone: ' + q.on);
      for (let i = 0; i < M.P.length; i += 3) {
        const x = M.P[i], y = M.P[i + 1], z = M.P[i + 2], a = q.f(x + e, y, z) - q.f(x - e, y, z), b = q.f(x, y + e, z) - q.f(x, y - e, z), c = q.f(x, y, z + e) - q.f(x, y, z - e), l = hypot(a, b, c) || 1, nx = a / l, ny = b / l, nz = c / l; out.p.push(x, y, z); out.n.push(nx, ny, nz);
        let ao = 0, k = 1; const far = q.ao || .05; for (let h = 1; h <= 5; h++) { const d = far * h * .5; ao += max(0, d - max(0, whole(x + nx * d, y + ny * d, z + nz * d))) * k / d; k *= .62; } const col = typeof q.c === 'function' ? q.c(x, y, z, nx, ny, nz) : q.c; out.c.push(...col.slice(0, 3), clamp(1 - ao * .42, .12, 1)); out.m.push(q.fur ? clamp(q.fur(x, y, z), 0, 1) * soft(-.01, .06, others.reduce((d, f) => min(d, f(x, y, z)), 1)) : q.m, col[4] ?? q.r, col[3] ?? q.e, q.k / 16);
        const D = on.map(b => { const s = this.seg[b]; return [b, cone(s.slice(0, 3), s.slice(3, 6), 0)(x, y, z) - (s[6] || 0)]; }).sort((u, v) => u[1] - v[1]).slice(0, 4), W = D.map(d => exp(-(d[1] - D[0][1]) / q.s)), S = W.reduce((u, v) => u + v, 0); for (let h = 0; h < 4; h++) { out.j.push(D[h] ? D[h][0] : 0); out.w.push(D[h] ? W[h] / S : 0); }
      }
      for (const t of M.T) out.i.push(t + base); log?.(`${this.name}/${q.name}: ${raw} -> ${M.P.length / 3} points, ${Math.round(performance.now() - t0)} ms`);
    }
    return pack(this, out);
  }
}
/** [length of the head as 4 bytes][head as JSON][points][triangles]. Every point is 25 bytes: place 3 x int16 (12 bits used), normal 3 x int8, colour and
 * shade 4, matter 4, bones 4, weights 4. Written byte by byte as differences to the point before, first all first bytes, then all second bytes: that
 * packs to half the size. Triangles: smallest corner first, in order, as differences too. */
export const WIDE = 25;
function pack(F, o) {
  const n = o.p.length / 3, nt = o.i.length / 3; if (n > 65535) throw new Error('too many points'); let lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < n * 3; i++) { lo[i % 3] = min(lo[i % 3], o.p[i]); hi[i % 3] = max(hi[i % 3], o.p[i]); } const size = max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]), mid = lo.map((v, i) => (v + hi[i]) / 2);
  const R = new Uint8Array(n * WIDE), D = new DataView(R.buffer); let q = 0;
  for (let i = 0; i < n; i++) { for (let a = 0; a < 3; a++) D.setInt16(q + a * 2, Math.round((o.p[i * 3 + a] - mid[a]) / size * 2 * 2047), true); for (let a = 0; a < 3; a++) D.setInt8(q + 6 + a, Math.round(o.n[i * 3 + a] * 127)); let left = 255; const w = []; for (let a = 0; a < 4; a++) { w[a] = Math.round(o.w[i * 4 + a] * 51) * 5; left -= w[a]; } w[0] += left; for (let a = 0; a < 4; a++) { R[q + 9 + a] = Math.round(clamp(o.c[i * 4 + a], 0, 1) * 255); R[q + 13 + a] = Math.round(clamp(o.m[i * 4 + a], 0, 1) * 255); R[q + 17 + a] = o.j[i * 4 + a]; R[q + 21 + a] = w[a]; } q += WIDE; }
  const T = []; for (let i = 0; i < o.i.length; i += 3) { let [a, b, c] = o.i.slice(i, i + 3); while (a > b || a > c) [a, b, c] = [b, c, a]; T.push([a, b, c]); } T.sort((u, v) => u[0] - v[0] || u[1] - v[1]); const I = new Uint16Array(nt * 3); let was = 0; T.forEach(([a, b, c], i) => { I[i] = a - was; was = a; I[nt + i] = b - a; I[nt * 2 + i] = (c - b) << 1 ^ (c - b) >> 31; });
  const head = new TextEncoder().encode(JSON.stringify({ name: F.name, n, t: nt * 3, size, mid, bones: F.bones, seg: F.seg.map(s => s.map(v => +v.toFixed(4))) })), B = new Uint8Array(4 + head.length + n * WIDE + nt * 6); new DataView(B.buffer).setUint32(0, head.length, true); B.set(head, 4); let at = 4 + head.length;
  for (let k = 0; k < WIDE; k++) { let p = 0; for (let i = 0; i < n; i++) { const v = R[i * WIDE + k]; B[at++] = v - p; p = v; } } for (let k = 0; k < 2; k++) for (let i = 0; i < I.length; i++) B[at++] = I[i] >> 8 * k & 255; return { bytes: B, points: n, tris: nt };
}
