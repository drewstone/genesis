/* Does the choice matter? Play the valley many times without a screen.

     node bots.js <land.json> <games> [site,site] [player,player]

   Players: `nothing` never builds; `random` drags straight lines at places it likes the look of;
   `eager` builds the best road it can afford every few seconds; `patient` waits for stone and
   raises its crossings before the river comes; `good` is eager at a person's speed; `clumsy` has
   the right idea most of the time, a shaky line, and is slow about it. The rival is set as the page sets it. */
const V = require('../src/sim.js'), land = V.decode(JSON.parse(require('fs').readFileSync(process.argv[2])));
const games = +process.argv[3] || 3;
const SITES = { salisbury: [414300, 129900], hilltop: [413800, 132500], bemerton: [412300, 130550], harnham: [414350, 128700], laverstock: [415850, 130350], netherhampton: [411600, 129700], corner: [416000, 127900], milfordhill: [415000, 130300] };
const pick = (s, all) => s && s !== 'all' ? s.split(',') : all;
function play(site, how, seed) {
  const S = V.Sim(land, { seed, rival: 6.8, stone: 30 }), R = V.rng(seed * 31 + 5), p = S.toXY({ e: site[0], y: site[1] }); if (!S.settle(p.x, p.y)) return null; let next = 1, laid = 0, raised = 0;
  while (!S.over && S.t < 200) {
    S.tick(.1);
    if (S.t < next || S.level || S.busy.some(l => l.who === 1)) continue;
    if (how === 'eager' || how === 'patient') {
      next = S.t + (how === 'eager' ? 5 : 7); if (how === 'patient') { if (laid && S.you.stone < 22) continue; if (S.t > 12) S.you.hurt = Math.max(S.you.hurt || 0, 1); }
      const b = S.think(S.you); if (b && S.lay(S.you, S.smooth(b.cells))) { laid++; if (b.raise) raised++; }
    }
    if (how === 'good') { next = S.t + 6 + R() * 4; const b = S.think(S.you); if (b && S.lay(S.you, S.smooth(b.cells))) { laid++; if (b.raise) raised++; } }
    if (how === 'clumsy') {                                         // the right idea most of the time, a shaky line, and slow about it
      next = S.t + 9 + R() * 7; const b = R() < .7 && S.think(S.you), g = S.gates.concat(S.villages)[(R() * 19) | 0], far = 6 + R() * 14, l = Math.hypot(g.x - p.x, g.y - p.y), k = Math.min(1, far / l), way = b ? S.smooth(b.cells) : Array.from({ length: 12 }, (_, i) => [p.x + (g.x - p.x) * k * i / 11, p.y + (g.y - p.y) * k * i / 11]);
      let wx = 0, wy = 0; const pts = way.filter((_, i) => i % 3 === 0 || i === way.length - 1).map((q, i) => { if (!i) return q; wx = wx * .6 + (R() - .5) * .9; wy = wy * .6 + (R() - .5) * .9; return [q[0] + wx, q[1] + wy]; }), f = S.follow(pts, b && b.cells, .95); if (S.lay(S.you, f.pts, f.cells)) { laid++; if (b && b.raise) raised++; }
    }
    if (how === 'random') { next = S.t + 7; const g = S.gates.concat(S.villages)[(R() * 19) | 0], pts = []; for (let i = 0; i <= 20; i++) pts.push([p.x + (g.x - p.x) * i / 20, p.y + (g.y - p.y) * i / 20]); if (S.lay(S.you, pts)) laid++; }
  }
  const n = k => S.events.filter(e => e.k === k).length;
  return { pop: S.you.pop | 0, them: S.them.pop | 0, over: S.over, laid, raised, lost: S.you.lost, swept: n('swept'), rival: n('rival'), turns: n('turn') };
}
const t0 = Date.now();
for (const name of pick(process.argv[4], Object.keys(SITES))) for (const how of pick(process.argv[5], ['nothing', 'random', 'eager', 'patient'])) {
  const r = []; for (let s = 1; s <= games; s++) { const g = play(SITES[name], how, s); if (g) r.push(g); } const m = k => Math.round(r.reduce((a, b) => a + b[k], 0) / r.length);
  console.log(`${name.padEnd(14)} ${how.padEnd(8)} you ${String(m('pop')).padStart(5)} them ${String(m('them')).padStart(5)} won ${r.filter(x => x.over === 'won').length}/${r.length} gone ${r.filter(x => x.over === 'gone').length} roads ${m('laid')} raised ${m('raised')} drowned ${m('lost')} swept ${m('swept')} rival ${m('rival')} turns ${m('turns')}`);
}
console.error('seconds', (Date.now() - t0) / 1000);
