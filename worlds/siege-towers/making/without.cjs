// Does every piece earn its place? The three mixed plans play the same nights with one piece taken away.
// usage: node without.cjs <piece|none> [nights]
const { G, mixed, HANDS, play } = require('./plans.cjs'); const [, , piece = 'none', n = 20] = process.argv; if (piece !== 'none') G.T[piece] = 99;
const names = Object.keys(mixed), won = names.map(() => 0); let any = 0;
for (let s = 1; s <= +n; s++) { const r = names.map((k) => play(mixed[k], s, HANDS.good).won); r.forEach((x, i) => { won[i] += x; }); any += r.some(Boolean); }
console.log(`without ${piece.padEnd(6)} at least one plan reaches sunrise ${String(any).padStart(2)}/${n}   ${names.map((k, i) => `${k}: ${won[i]}`).join('; ')}`);
