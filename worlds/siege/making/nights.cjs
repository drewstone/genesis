// Play many whole nights without drawing them, by hands of different habits, and print how long each holds.
// usage: node nights.cjs [seeds]
const SIM = require('../src/sim.js');
const N = +process.argv[2] || 12, DT = 1 / 30;
const crowd = (g) => { const v = new Float32Array(g.NB); for (let i = 0; i < g.FOES; i++) if (g.fst[i] < 3) v[SIM.bin(g.fs[i])] += g.fst[i] ? 1.6 : g.fd[i] < 80 ? 1 : 0; return v; };
const sum = (a, b, r) => { let q = 0; for (let k = -r; k <= r; k++) q += a[b + k] || 0; return q; };
const hands = {
  off() {},
  flail(g, m) { if (m.f % 20 === 0) SIM.touch(g, true, g.rnd() * g.L); if (m.f % 20 === 14) SIM.touch(g, false, g.hand.s); },
  clump(g) { SIM.touch(g, true, g.L * .46); },
  // Goes to the worst place it can see, about twice a second, and does nothing cleverer.
  chase(g, m) { if (m.f % 16) return; const v = crowd(g); let b = -1, w = 4; for (let k = 0; k < g.NB; k++) { const q = sum(v, k, 4) * (1.5 - SIM.tall(g, k)) - sum(g.here, k, 4) * .5; if (q > w) { w = q; b = k; } } if (b < 0) SIM.touch(g, false, g.hand.s); else SIM.touch(g, true, (b + .5) * g.BIN); },
  // The same, and it also pulls people out from under a gun whose match is lit.
  wary(g, m) { if (m.f % 16) return; const q = g.guns.find((x) => x.lit && x.wait < 1.6 && x.wait > .2); if (q && sum(g.here, SIM.bin(q.aim), 3) > 14) { SIM.touch(g, false, 0); return SIM.touch(g, true, q.aim + (q.aim > g.L / 2 ? -26 : 26)); } hands.chase(g, m); },
};
for (const [name, hand] of Object.entries(hands)) {
  const held = [], left = []; for (let s = 1; s <= N; s++) { const g = SIM.make(s), m = { f: 0 }; while (!g.over && g.t < 480) { hand(g, m); SIM.step(g, DT); g.events.length = 0; m.f++; } held.push(g.t); left.push(g.mhp.reduce((a, x) => a + (x > 0), 0)); }
  held.sort((a, b) => a - b); const q = (p) => held[Math.min(N - 1, p * N | 0)].toFixed(0).padStart(4);
  console.log(name.padEnd(6), 'held s: worst', q(0), 'median', q(.5), 'best', q(.999), '| past sunrise', held.filter((x) => x >= 300).length + '/' + N, '| people left', Math.round(left.reduce((a, b) => a + b) / N));
}
