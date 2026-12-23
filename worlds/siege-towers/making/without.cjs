// Does every piece earn its place? The player who tries every spending an hour ahead plays with one piece taken away.
// usage: node without.cjs <piece|none> [nights] [tuning]
const { G, ahead, play } = require('./plans.cjs'); const [, , piece = 'none', n = 8, tune = '{}'] = process.argv; Object.assign(G.T, JSON.parse(tune)); if (piece !== 'none') G.T[piece] = 99;
let won = 0, through = 0, hours = 0; const used = { earth: 0, gun: 0, bows: 0, fire: 0, carts: 0 }, first = {};
for (let s = 1; s <= +n; s++) { const g = play(ahead, s); won += g.won; through += g.through; hours += g.hour; g.hours.forEach((h, k) => { for (const [j] of h.jobs) used[j]++; if (!k) { const a = h.jobs.map((q) => q[0]).sort().join('+'); first[a] = (first[a] || 0) + 1; } }); }
console.log(`without ${piece.padEnd(6)} sunrise ${won}/${n}  let in ${(through / n).toFixed(1).padStart(5)}  assaults met ${(hours / n).toFixed(1)}  a night's work: ${Object.entries(used).map(([k, v]) => `${k} ${(v / n).toFixed(1)}`).join(', ')}\n    first hour: ${Object.entries(first).map(([k, v]) => `${k} x${v}`).join(', ')}`);
