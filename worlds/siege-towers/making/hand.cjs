// Play a night by hand from the command line, one hour at a time, seeing only what the page shows.
// usage: node hand.cjs <seed> "<hour one>" "<hour two>" ...     an hour: "men 2, bows 3, earth 5, carts, stay"
// Stretches count from 1. Tower k is the one to the left of stretch k. "stay" keeps the company still; otherwise it runs to whoever is on the wall.
// node hand.cjs check 40   compares the lookout's count with what then happens when nobody moves
const { G, plans, fight, worst } = require('./plans.cjs'); const [, , seed, ...hours] = process.argv, names = G.KINDS.map((k) => k.name);
const run = (g, act, dt = .05) => { G.go(g); let k = 0; while (g.phase === 'assault' && k++ < 3000) { if (k % 8 === 0) act(g); G.step(g, dt); } return g; };
if (seed === 'check') {
  let n = 0, off = 0, far = 0; for (let s = 1; s <= +hours[0]; s++) for (const name of ['crossbows', 'guns where they come', 'look first']) { const g = G.make(s); g.dream = 1; while (g.phase === 'work') { plans[name](g); G.send(g, worst(g)[0]); const f = G.forecast(g), h = g.hours.length; run(g, () => {}); g.hours[h].got.forEach((x, i) => { if (x || f[i]) { n++; const d = Math.abs(x - f[i]); off += d; far = Math.max(far, d); } }); } }
  console.log(`${n} counts, off by ${(off / n).toFixed(2)} men on average, ${far} at worst`);
} else {
  const g = G.make(+seed), show = () => { const f = G.forecast(g); console.log(`  coming: ${g.groups.map((q) => `${q.n} ${names[q.kind]} at ${q.at + 1} (${f[q.at] || 'holds'}${f[q.at] ? ' get in' : ''})`).join(', ')} | gun on ${g.aim + 1} | hands ${g.hands} | company ${Math.round(g.men.hp)} at ${g.men.at + 1}`); };
  const wall = () => console.log('  ' + Array.from({ length: G.N }, (_, i) => `${g.bows[i] ? 'X' : '|'} ${i + 1}: wall ${g.wall[i]}${g.earth[i] ? ' earth ' + g.earth[i] : ''}${g.gun[i] ? ' gun ' + g.gun[i] : ''}${g.fire[i] ? ' fire' : ''} `).join('') + (g.bows[G.N] ? 'X' : '|'));
  for (const h of [...hours, null]) {
    if (g.over) break; console.log(`\nassault ${g.hour + 1}, ${g.through} of ${G.T.lose} inside, carts ${g.carts.length}`); wall(); show(); if (h === null) break; let stay = false;
    for (const a of h.split(',').map((q) => q.trim()).filter(Boolean)) { const [job, at] = a.split(' '); if (job === 'stay') stay = true; else if (job === 'men') G.send(g, at - 1); else if (!G.build(g, job, (at || 1) - 1)) console.log(`  cannot: ${a}`); }
    console.log(`  I do: ${h}`); show(); const was = g.hours.length; run(g, stay ? (q) => { for (let i = 0; i < G.N; i++) if (q.fire[i] && q.foes.filter((f) => f.at === i && f.hp > 0 && f.x < .8 && f.up < .4).length > 9) G.light(q, i); } : fight);
    console.log(`  then: ${g.events.filter((e) => e.e === 'shot').map((e) => (e.soaked ? `earth at ${e.at + 1} swallows the ball` : `gun opens ${e.at + 1}, took ${e.gun} guns ${e.bows} crossbows ${e.fire} fire`))}; got in: ${g.hours[was].got.map((n, i) => (n ? `${n} at ${i + 1}` : '')).filter(Boolean).join(', ') || 'none'}`); g.events.length = 0;
  }
  if (g.over) console.log(g.won ? `\nSUNRISE, ${g.through} inside` : `\nFELL in assault ${g.hour + 1}`, JSON.stringify(G.verdict(g)));
}
