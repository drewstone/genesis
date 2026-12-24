/* Does a hand that follows the dots pay what the dots cost? No screen.
     node making/trace.js <games>
   Traces the suggested road with a line that wanders, at the reach a mouse and a finger have on a
   laptop feed (597 by 620), and compares the stone. Then checks that open ground is built as drawn. */
const V = require('../src/sim.js'), land = V.decode(JSON.parse(require('fs').readFileSync(__dirname + '/../data/land.json')));
const games = +process.argv[2] || 6, px = 70 * .5236 / 620; let worst = 0, told = 0, tried = 0, plans = 0;
const sites = [[414300, 129900], [412300, 130550], [414350, 128700], [415850, 130350], [411600, 129700], [415000, 130300]];
const wander = (pts, off, R) => { let a = R() * 6.28; return pts.filter((_, i) => i % 2 === 0 || i === pts.length - 1).map((q, i) => { a += (R() - .5) * 1.4; return i ? [q[0] + Math.cos(a) * off, q[1] + Math.sin(a) * off] : q; }); };
for (let g = 0; g < games; g++) {
  const S = V.Sim(land, { seed: g + 1, rival: 6.8, stone: 30 }), R = V.rng(g * 31 + 5), p = S.toXY({ e: sites[g % 6][0], y: sites[g % 6][1] }); if (!S.settle(p.x, p.y)) continue; let next = 1, seen = null;
  while (!S.over && S.t < 150) {
    S.tick(1 / 30); for (const e of S.events) if (e.k === 'foiled' && e.yours) told++; S.events.length = 0;
    const foe = S.plan && S.plan.gain > 0 && S.plan !== seen ? S.plan : null; if (!foe && S.t < next) continue; next = S.t + 9; let b;
    if (foe) { seen = foe; const it = S.thinking(S.you, 0, foe.cells); let s; do s = it.next(); while (!s.done); b = s.value; if (!b || !b.beats) continue; plans++; } else b = S.think(S.you); if (!b) continue;
    const dots = S.smooth(b.cells), ask = S.reach(b.cells, 1e9).cost;
    for (const [who, off, reach] of [['mouse', 6 * px, 14 * px], ['finger', 14 * px, 20 * px]]) { const f = S.follow(wander(dots, off, R), b.cells, Math.min(1.6, reach)), c = S.reach(f.cells, 1e9).cost, k = c / ask; tried++; worst = Math.max(worst, k); if (k > 1.15 && c - ask > 1) console.log('game', g + 1, 'year', S.year | 0, who, 'asked', ask.toFixed(1), 'paid', c.toFixed(1), b.raise ? 'raise' : ''); }
    const f = S.follow(wander(dots, 6 * px, R), b.cells, 14 * px); S.lay(S.you, f.pts, f.cells);
  }
}
console.log('traced', tried, 'times; the dearest cost', worst.toFixed(2), 'times what the dots cost; stakes answered', plans, 'and pulled up', told);
const S = V.Sim(land, { seed: 1, rival: 1e9, stone: 60 }); S.settle(62, 42); const way = []; for (let i = 0; i <= 40; i++) way.push([62 + i * .3, 42 - 6 * Math.sin(i / 40 * 3.14)]); const f = S.follow(way, null, 16 * px);
let off = 0; f.pts.forEach((q, i) => { if (S.road[f.cells[i]] > 1) return; let d = 9; for (let k = 0; k < way.length - 1; k++) for (let u = 0; u <= 1; u += .1) d = Math.min(d, Math.hypot(way[k][0] + (way[k + 1][0] - way[k][0]) * u - q[0], way[k][1] + (way[k + 1][1] - way[k][1]) * u - q[1])); off = Math.max(off, d); }); console.log('open ground: the road is never more than', (off / px).toFixed(1), 'pixels from the line drawn');
const long = l => l.reduce((a, q, i) => a + (i ? Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) : 0), 0);
for (const gap of [24, 35, 50, 70]) { const turn = []; for (let i = 0; i <= 20; i++) turn.push([64 + i * 5 * px, 30]); for (let i = 1; i < 5; i++) turn.push([64 + 100 * px, 30 + gap * px * i / 5]); for (let i = 20; i >= 0; i--) turn.push([64 + i * 5 * px, 30 + gap * px]); console.log('a hairpin', gap, 'pixels wide: drawn', (long(turn) / px).toFixed(0), 'built', (long(S.follow(turn, null, 14 * px).pts) / px).toFixed(0)); }
