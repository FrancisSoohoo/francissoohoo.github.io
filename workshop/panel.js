// A control desk on a post: a sloping top with printed instructions, and whatever stands on it. Every exhibit has one, so
// they all read the same way: name of the control, the control, and what happens when you use it.
import * as THREE from 'three';
import { paint, write, thing, FINE, PAPER, INK, GREY, ZINC } from './look.js';

export const PH = 350, UP = 35; // printed area: height in mm; the controls stand this far above the middle of the top
const TILT = .5;
/* o: x, z, ry (which way it faces), w (printed width in mm), h (height), id, name (what the hint says), print(q) draws on it.
   q.t(text, x, y, mm, opts) and q.line(x) work in millimetres from the middle of the sheet */
export function panel(ws, o) {
  const { x, z, ry, w = 720, h = 900 } = o, top = new THREE.Group(), n = [Math.sin(ry), Math.cos(ry)], S = ws.still;
  const tex = paint(w * 2, PH * 2, g => { g.lineWidth = 6; g.strokeRect(10, 10, w * 2 - 20, PH * 2 - 20); const q = { g, t: (s, a, b, mm, k = {}) => write(g, s, (a + w / 2) * 2, (b + PH / 2) * 2, mm * 2, { w: 700, ...k, max: (k.max || 0) * 2 }), line: a => g.fillRect((a + w / 2) * 2 - 2, 34, 4, PH * 2 - 68), px: a => (a + w / 2) * 2, py: b => (b + PH / 2) * 2 }; o.print(q); });
  S.at([x, 0, z], [0, ry, 0], b => {
    b.box(420, 40, 420, 0, 20, 0, GREY); b.box(150, h - 100, 150, 0, (h - 20) / 2, 0, PAPER);
    b.at([0, h, 0], [TILT, 0, 0], c => { c.box(w + 48, 60, PH + 48, 0, 0, 0, INK); c.box(w + 12, 10, PH + 12, 0, 34, 0, PAPER, { line: FINE }); c.sign(tex, w, PH, 0, 39.6, 0, { r: [-Math.PI / 2, 0, 0], m: { amb: .55, glow: 1 } }); top.applyMatrix4(c.M); });
  });
  ws.scene.add(top); ws.solid([x, (h - 60) / 2, z], [90, (h - 60) / 2, 90], { r: [0, ry, 0] }); ws.solid([x, h, z], [w / 2 + 24, 30, PH / 2 + 24], { r: [TILT, ry, 0, 'YXZ'] });
  const st = ws.station({ at: [x, h, z], half: o.half || [w / 2 + 70, 330, 330], ry, name: o.name || 'Controls: go closer', p: o.p || [x + n[0] * 1080, h + 610, z + n[1] * 1080], t: o.t || [x - n[0] * 560, h - 20, z - n[1] * 560], id: o.id,
    tall: half => { const d = (w / 2 + 34) / half; return [[x + n[0] * d * .74, h + d * .67, z + n[1] * d * .74], [x, h - d * .1, z]]; } });
  const hit = (a, b, y, bw, bh, bd, hot) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd)); m.visible = false; m.position.set(a, y, b); top.add(m); ws.hot(m, hot); return m; };
  return {
    top, st, put(g, a, b) { g.position.set(a, UP, b); top.add(g); return g; },
    // what a control answers to: its whole printed field, lying flat, and a snug box round the part that stands up
    control(field, stem, hot) { hot.st = st; const [x0, x1, y0 = -PH / 2 + 12, y1 = PH / 2 - 12] = field; hit((x0 + x1) / 2, (y0 + y1) / 2, 40, x1 - x0 - 2, 1.4, y1 - y0, hot); if (stem) { const [a, b, sw, sh, sd] = stem; hit(a, b, UP + sh / 2, sw, sh, sd, hot); } return hot; },
    local: p => top.worldToLocal(p.clone()),
  };
}
// a round push-button with a collar; returns the part that moves
export function button(P, a, b, color, r = 44) { const g = P.put(new THREE.Group(), a, b); thing(q => q.cyl(r * 1.22, r * 1.3, 14, 0, 7, 0, INK, { n: 32 }), g); return thing(q => q.cyl(r * .96, r, 34, 0, 20, 0, color, { n: 32, m: { amb: .5, glow: color === ZINC ? 1 : 0 } }), g); }
