// Do hands matter? Run each sketch with idle, frantic and careful hands and compare.
// node hands.js [sketch] [idle|frantic|careful]
const S = require('./sketches.js');
const T = Math.PI * 2;
const idle = () => ({ down: false });
const frantic = (s, t) => ({ down: true, tap: Math.floor(t * 6) != Math.floor((t - 1 / 60) * 6), x: Math.sin(t * 9) * 1.1, y: Math.cos(t * 7.3) * .7 });
const careful = {
  starlings: (s, t) => ({ down: true, x: Math.cos(t * .7) * .7, y: Math.sin(t * .7) * .45 }),
  sardines: (s, t, m) => { const k = s.strikes.filter(q => q.t > 0 && q.t < .28 && !m[q.x])[0]; if (k) { m[k.x] = 1; return { down: true, tap: true, x: k.x, y: k.y } } return { down: false } },
  ants: (s, t, m) => { if (!s.done && !m.b) { m.b = t } if (m.b && t - m.b < 3) return { down: true, sx: -.5, sy: -.6, x: Math.min(.5, -.5 + (t - m.b) * .7), y: -.6 }; m.b = 0; return { down: false } },
  bees: (s, t, m) => {
    // gather near the most dangerous hornet that is not yet covered, sweep on to it, then rub
    const on = s.H.filter(q => q.st == 'walk'); if (!on.length) return { down: true, x: Math.sin(t) * .3, y: .25 };
    on.sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y)); const q = on.find(q => q.n < 80) || on.sort((a, b) => b.T - a.T)[0];
    if (q.n < 80) { m.g = (m.g || 0) + 1 / 60; const k = Math.min(1, (m.g % 1.2) / .8), a = Math.atan2(q.y, q.x); return { down: true, x: q.x - Math.cos(a) * .3 * (1 - k), y: q.y - Math.sin(a) * .3 * (1 - k) } }
    m.g = 0; return { down: true, x: q.x + Math.sin(t * 30) * .09, y: q.y }
  }
};
for (const n of process.argv[2] ? [process.argv[2]] : Object.keys(S)) for (const [who, f] of [['idle', idle], ['frantic', frantic], ['careful', careful[n]]].filter(q => !process.argv[3] || q[0] == process.argv[3])) {
  const out = []; for (const seed of process.argv[4] ? [+process.argv[4]] : [1, 2, 3]) { const g = S[n](); g.init(seed); const h = { x: 0, y: 0, down: false }, m = {}; let s = g.state(), t = 0; while (t < g.dur && !s.over) { const w = f(s, t, m); if (w.down && !h.down) { h.sx = w.sx ?? w.x; h.sy = w.sy ?? w.y; h.used = 0 } h.tap = false; Object.assign(h, w); g.step(1 / 60, h); t += 1 / 60; s = g.state() } out.push(`${s.over ? 'lost@' + t.toFixed(0) + 's' : 'lasted'} score ${s.score} lost ${s.lost}`) }
  console.log(n.padEnd(10), who.padEnd(8), out.join('  |  '))
}
