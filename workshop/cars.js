// The cars that race on the table: what they can do, and what they look like. Drawn far too big and shown at SIZE.
import * as THREE from 'three';
import { thing, ext, shape, ink, paint, write, print, raw, LINE, FINE, PAPER, INK, GREY, RULE, ZINC } from './look.js';

const PI = Math.PI, RED = 0xE11919;
export const SIZE = .07, U = 6; // U: how many millimetres on the model count as one metre
/* grip and pull in m/s², how much the air presses it down (smaller is more), gears by their top speed in m/s, how quickly the nose comes round */
export const CARS = [
  { id: 'gp', name: 'Grand Prix car', zh: '方程式賽車', note: 'open wheels, wings, all grip', grip: 33, down: 3600, pull: 17, power: 640, drag: .00098, turn: 14, tail: .7, red: 12000, idle: 3600, gears: [20, 30, 40, 50, 60, 70, 80, 91], gain: .42 },
  { id: 'six', name: 'Flat-six', zh: '水平對臥六缸', note: 'engine at the back, turns in fast', grip: 25, down: 9000, pull: 13, power: 300, drag: .00072, turn: 12, tail: .82, red: 7600, idle: 1050, gears: [16, 25, 35, 45, 55, 65, 76], gain: .4 },
  { id: 'v8', name: 'V8', zh: 'V8 引擎', note: 'more pull, wants to slide', grip: 23.5, down: 9000, pull: 14.5, power: 335, drag: .00076, turn: 9, tail: .66, red: 6500, idle: 800, gears: [17, 27, 37, 48, 59, 70, 80], gain: .46 },
];
/* three rivals, and each drives like somebody: how fast, how often they get a corner wrong, how hard they defend */
export const RIVALS = [
  { pace: .955, slips: .04, bold: .3, body: PAPER, wing: INK, no: '2' },
  { pace: .985, slips: .2, bold: 1, body: RED, wing: PAPER, no: '3' },
  { pace: .925, slips: .3, bold: 0, body: 0x2A2A27, wing: ZINC, no: '4' },
];
/* how good they are, and how much your own car helps. pace: share of the quickest lap there is. wait: how much they ease off when they
   are ahead, push: how much harder they try when you are, both in full at `span` metres times that share. hold: how firmly the car keeps
   to the road when you let go of the wheel, on a straight and in a tight bend. calm: how far the wheel is kept to what the road needs.
   brake: how fast it lets you into a bend (1 is the quickest there is, 0 is up to you) */
export const LEVELS = [
  { id: 'easy', name: 'Easy', zh: '易', pace: .6, wait: .3, push: .22, span: 700, slips: 1.8, bold: 0, hold: [.85, .5], calm: 1, brake: .8, note: 'They wait for you, and your car brakes for the bends by itself.', say: '佢哋會等你，架車識自己剎車' },
  { id: 'medium', name: 'Medium', zh: '中', pace: .785, wait: .2, push: .07, span: 1300, slips: 1, bold: .4, hold: [.75, .2], calm: .85, brake: 1.08, note: 'A fair race. The car keeps to the road on the straights, the bends are yours.', say: '公平一戰，直路易揸，彎位靠你' },
  { id: 'hard', name: 'Hard', zh: '難', pace: .955, wait: .05, push: .03, span: 1500, slips: .3, bold: 1, hold: [.35, 0], calm: .5, brake: 0, note: 'They are quick, they defend, and nobody helps you.', say: '佢哋又快又會守，冇人幫你' },
];
export const YOU = { body: ZINC, wing: INK, no: '1' };

const o = { cast: false }, lie = r => ({ ...o, r: [PI / 2, 0, 0], ...r }), shade = new THREE.MeshBasicMaterial({ color: raw(INK), transparent: true, opacity: .3, depthWrite: false });
const number = (no, dark) => paint(64, 64, g => { g.fillStyle = dark ? '#111' : '#F2F2EE'; g.fillRect(0, 0, 64, 64); write(g, no, 32, 55, 62, { w: 900, wide: 'condensed', align: 'center', color: dark ? '#F2F2EE' : '#111' }); });

function grandPrix(b, { body, wing, no }) {
  const m = { ...o, m: { amb: .5, glow: 1 }, thr: 32 }, bev = { bevelEnabled: true, bevelSize: 2.5, bevelThickness: 3, bevelSegments: 1 }, w = wing === INK ? { ...o, line: FINE } : { ...m, line: FINE };
  b.box(268, 5, 104, -14, 9, 0, INK, { ...o, line: FINE }); b.box(60, 5, 60, -150, 11, 0, INK, { ...o, line: 0 });
  b.geo(ext(shape([[-12, 12], [122, 13], [122, 38], [72, 48], [40, 53], [-12, 53]]), 32, bev), [0, 0, 0], body, m); // the tub
  b.geo(ext(shape([[116, 15], [196, 19], [196, 26], [116, 38]]), 17, bev), [0, 0, 0], body, m); // the nose
  b.geo(ext(shape([[-6, 14], [-6, 84], [-16, 90], [-34, 86], [-150, 42], [-172, 32], [-160, 16]]), 17, bev), [0, 0, 0], body, m); // engine cover
  for (const s of [-1, 1]) {
    b.geo(ext(shape([[32, 19], [34, 47], [8, 54], [-52, 47], [-124, 21], [-124, 12]].map(([x, z]) => [x, -s * z])), 29, bev), [0, 28, 0], body, { ...m, r: [-PI / 2, 0, 0] }); b.box(4, 15, 24, 36, 34, s * 34, INK, { ...o, line: 0 }); // side pods and their mouths
    for (const [x, z, y] of [[118, 14, 32], [-134, 12, 30]]) { b.stroke([x + 24, y, s * z, x, 27, s * 50, x - 24, y, s * z], LINE); b.stroke([x + 16, y - 12, s * z, x, 17, s * 50, x - 16, y - 12, s * z], LINE); } // suspension
    b.cyl(27, 27, 30, -134, 27, s * 58, INK, lie({ n: 24, line: FINE })); b.cyl(16, 16, 31, -134, 27, s * 58, RULE, lie({ n: 14, line: 0 })); b.cyl(5, 5, 32.5, -134, 27, s * 58, ZINC, lie({ n: 8, line: 0 }));
    b.box(40, 21, 3, 184, 15, s * 71, wing, w); b.box(48, 58, 3, -186, 69, s * 54, wing, w); b.box(8, 6, 9, 46, 60, s * 27, body, { ...m, line: FINE }); b.stroke([46, 58, s * 22, 44, 48, s * 16], LINE);
    b.card(30, 26, -42, 54, s * 12.2, 0, { ...o, mat: print(0xffffff, { map: number(no, body === PAPER), amb: .9, glow: 1 }), r: s < 0 ? [0, PI, 0] : 0, line: 0 });
  }
  b.box(26, 3, 142, 188, 9, 0, wing, w); b.box(16, 3, 138, 172, 16, 0, body, { ...m, line: FINE, r: [0, 0, .3] }); // front wing
  b.box(28, 4, 106, -182, 82, 0, wing, w); b.box(17, 4, 106, -199, 92, 0, body, { ...m, line: FINE, r: [0, 0, -.45] }); b.box(18, 3, 88, -184, 44, 0, INK, { ...o, line: FINE }); b.box(9, 46, 5, -178, 60, 0, INK, { ...o, line: 0 }); // rear wing
  b.box(4, 12, 9, -202, 32, 0, ZINC, { ...o, line: 0, m: { amb: 1, glow: 1 } }); // rain light
  b.box(50, 3, 24, 22, 55.6, 0, INK, { ...o, line: 0 }); b.ball(12.5, 8, 64, 0, wing === INK ? PAPER : ZINC, { ...o, m: { amb: .5, glow: 1 } }); b.box(5, 6, 20, 18, 65, 0, INK, { ...o, line: 0 }); b.box(3, 13, 15, -2, 80, 0, INK, { ...o, line: 0 }); // driver and air box
  b.geo(new THREE.TorusGeometry(22, 2.8, 6, 18, PI), [6, 73, 0], INK, { ...o, r: [-PI / 2, 0, -PI / 2], line: 0 }); b.rod(2.6, 20, 30, 64, 0, INK, { ...o, r: [0, 0, .22], line: 0 }); // halo
}
function roadCar(b, kind, { body, no }) {
  const six = kind === 'six', m = { ...o, m: { amb: .45, glow: 1 } }, bev = { bevelEnabled: true, bevelSize: 6, bevelThickness: 8, bevelSegments: 2 };
  b.geo(ext(shape(six ? [[-160, 18], [-168, 44], [-156, 62], [-96, 70], [60, 68], [128, 58], [162, 40], [166, 20]] : [[-162, 18], [-168, 52], [-158, 72], [-100, 77], [40, 75], [150, 67], [170, 48], [170, 18]]), 122, bev), [0, 0, 0], body, { ...m, thr: 40 });
  b.geo(ext(shape(six ? [[-142, 64], [-66, 92], [-12, 101], [34, 94], [86, 66]] : [[-128, 74], [-84, 102], [-6, 107], [34, 74]]), 92, bev), [0, 0, 0], INK, { ...o, thr: 40 });
  b.geo(ext(shape(six ? [[-62, 93], [-12, 103], [26, 97], [20, 101], [-12, 107], [-60, 98]] : [[-82, 103], [-8, 109], [2, 104], [0, 110], [-8, 113], [-80, 108]]), 88), [0, 0, 0], body, { ...m, line: FINE });
  for (const [x, z] of [[-104, 58], [-104, -58], [104, 58], [104, -58]]) { b.cyl(37, 37, 34, x, 39, z * 1.02, INK, lie({ n: 22, line: 0 })); if (x < 0) { b.cyl(32, 32, 27, x, 32, z * 1.13, INK, lie({ n: 20, line: FINE })); b.cyl(18, 18, 29, x, 32, z * 1.13, RULE, lie({ n: 12, line: 0 })); } }
  b.box(6, 13, 124, -170, 54, 0, INK, { ...o, line: 0 }); if (six) b.box(4, 6, 116, -172, 55, 0, ZINC, { ...o, line: 0, m: { amb: 1, glow: 1 } }); else for (const z of [-46, -28, 28, 46]) b.cyl(6, 6, 6, -172, 55, z, ZINC, { ...o, r: [0, 0, PI / 2], n: 12, line: 0, m: { amb: 1, glow: 1 } }); // tail lamps
  b.box(12, 20, 118, -166, 25, 0, GREY, { ...o, line: FINE }); for (const z of six ? [-12, 12] : [-52, -38, 38, 52]) b.cyl(6, 6, 14, -174, 24, z, RULE, { ...o, r: [0, 0, PI / 2], n: 10, line: FINE });
  for (const z of [-44, 44]) b.box(7, six ? 34 : 26, 5, -140, 90, z, INK, { ...o, line: 0 }); b.box(38, 5, 148, -146, six ? 108 : 104, 0, INK, o); for (const z of [-75, 75]) b.box(46, 24, 4, -146, six ? 102 : 98, z, body, { ...m, line: FINE }); // wing
  if (six) for (const z of [-46, 46]) b.cyl(13, 13, 14, 146, 54, z, PAPER, { ...o, r: [0, 0, PI / 2 - .5], n: 16, line: FINE }); else { b.box(8, 26, 86, 170, 42, 0, INK, { ...o, line: FINE }); for (const z of [-54, 54]) b.box(12, 12, 24, 166, 58, z, ZINC, { ...o, line: FINE, m: { amb: 1, glow: 1 } }); for (const z of [-14, 14]) { b.box(178, 2, 14, 92, 72, z, INK, { ...o, line: 0, r: [0, 0, -.06] }); b.box(70, 2, 14, -44, 112, z, INK, { ...o, line: 0 }); } }
  b.box(20, 4, 150, 160, 16, 0, INK, { ...o, line: 0 }); for (const z of [-1, 1]) { b.box(12, 9, 14, 44, 84, z * 70, body, { ...m, line: FINE }); b.box(150, 12, 4, 0, 20, z * 68.6, INK, { ...o, line: 0 }); b.card(36, 36, -6, 48, z * 69.6, 0, { ...o, mat: print(0xffffff, { map: number(no, body === PAPER), amb: .9, glow: 1 }), r: z < 0 ? [0, PI, 0] : 0, line: 0 }); }
}
/* kind: which car. look: body, wing and number. Returns the group and the front wheels, which steer. */
export function carShape(kind, parent, look) {
  const g = new THREE.Group(), front = [], gp = kind === 'gp'; g.rotation.order = 'YXZ'; g.scale.setScalar(SIZE); parent.add(g);
  thing(b => { b.cast = false; gp ? grandPrix(b, look) : roadCar(b, kind, look); }, g);
  for (const z of gp ? [-61, 61] : [-66, 66]) { const w = new THREE.Group(), [r, wide, x] = gp ? [26, 24, 118] : [32, 27, 104]; w.position.set(x, r, z); g.add(w); thing(b => { b.cyl(r, r, wide, 0, 0, 0, INK, lie({ n: 22, line: FINE })); b.cyl(r * .58, r * .58, wide + 1.5, 0, 0, 0, RULE, lie({ n: 14, line: 0 })); }, w); front.push(w); }
  const s = new THREE.Mesh(new THREE.PlaneGeometry(gp ? 400 : 350, gp ? 150 : 160).rotateX(-PI / 2), shade); s.position.y = 2; s.renderOrder = 1; g.add(s); // it stands on the road
  return { g, front };
}
// the same car as an outline only: the lap the forecast expects, driving
export function ghostShape(kind, parent) {
  const c = carShape(kind, parent, { ...YOU, no: '?' }), fill = new THREE.MeshBasicMaterial({ color: raw(ZINC), transparent: true, opacity: .2, depthWrite: false }), line = ink(1.5, 0xB98F00);
  c.g.traverse(m => { if (m.isLineSegments2 || m.isLineSegments || m.isLine2) m.material = line; else if (m.isMesh) m.material === shade ? m.visible = false : m.material = fill; }); return c;
}
// a name that floats over a car and always faces you
export function tag(text, zh, parent, bg = '#111', fg = '#F2F2EE') {
  const map = paint(320, 64, g => { g.font = '900 44px "Archivo"'; g.fillStyle = bg; g.fillRect(0, 0, 320, 64); const w = write(g, text, 14, 48, 46, { w: 900, wide: 'condensed', color: fg, max: 200 }); write(g, zh, 28 + w, 46, 36, { w: 900, color: fg, max: 280 - w }); }), s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })); s.scale.set(26, 5.2, 1); s.center.set(.5, 0); parent.add(s); return s;
}
