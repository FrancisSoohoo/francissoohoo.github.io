// What holds a cylinder head down, and when it stops doing so. One bolted joint: a fastener stretched over a stiff stack.
// The stack is the one Francis measured (head 51, body 60.1, gaskets; M9 x 1.25, 40 N·m). Everything marked "assumed" is
// for the demonstration only: it is not the team's data, and the pressure is turned up far past what the engine makes.
export const JOINT = {
  AREA: 48.1,        // mm², stress area of M9 x 1.25
  GRIP: 111.9,       // mm, what the fastener is stretched over
  E: 205,            // kN/mm²
  BORE: 70, N: 4,    // assumed: four fasteners share one 70 mm bore
  STIFF: 4,          // assumed: the castings are four times as stiff as the fastener
  TORQUE: 40, D: 9,  // N·m, mm
  ALPHA: 10.5e-6,    // per °C: aluminium grows that much more than steel
  PMAX: 190,         // bar, assumed and far too high on purpose
  HOT: 60,           // °C above a cold engine once it is working
  WEAR: 0.051,       // assumed: strength a bolt loses to necking each time it is taken past yield
};
export const FAST = {
  bolt: { K: 0.16, yield: 640, breaks: 800 },   // assumed class 8.8, turned in its thread while it is tightened
  stud: { K: 0.12, yield: 1240, breaks: 1240 }, // assumed high-strength alloy steel; only its nut turns, so more of the torque becomes clamp
};
const kb = JOINT.E * JOINT.AREA / JOINT.GRIP, km = kb * JOINT.STIFF; // kN/mm
export const SHARE = kb / (kb + km), SERIES = kb * km / (kb + km);   // SHARE: how much of the gas load the fastener feels while the joint is shut
export const gasLoad = bar => bar * 0.1 * Math.PI * JOINT.BORE ** 2 / 4 / JOINT.N / 1000; // kN on each fastener

export function joint(kind) {
  const f = FAST[kind], F0 = JOINT.TORQUE / (f.K * JOINT.D), yieldF = f.yield * JOINT.AREA / 1000;
  const J = {
    f, F0, stretch: 0, worn: 0, broken: false, // stretch: mm it will never give back. worn: how many times it was taken past yield
    /** bar: cylinder pressure at its peak. warm: °C above cold. Returns kN and MPa per fastener. */
    at(bar, warm) {
      const Fg = gasLoad(bar), heat = SERIES * JOINT.ALPHA * JOINT.GRIP * warm, cap = yieldF * (1 - JOINT.WEAR) ** J.worn, area = J.worn ? cap * 1000 / (f.yield + (f.breaks - f.yield) * Math.min(1, J.worn / 10)) : JOINT.AREA;
      let rest = F0 + heat - SERIES * J.stretch, load = rest + SHARE * Fg; const past = load > cap + 1e-9;
      if (past) { J.stretch += (load - cap) / SERIES; rest -= load - cap; load = cap; } // it gives, and stays that much longer
      let spare = rest - (1 - SHARE) * Fg; const open = spare < 0; if (open) { load = Math.min(cap, Fg); spare = 0; } // the head lifts: the fasteners carry the lot
      return { load, spare, open, past, stress: load * 1000 / area, limit: f.breaks };
    },
    reset() { J.stretch = J.worn = 0; J.broken = false; },
  };
  return J;
}
