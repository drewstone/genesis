// Scripted players who each believe in something. Not proof that it is fun: a check that plans matter and none of them always wins.
// usage: node plans.cjs [nights] ['{"hands":4}'] [slow]     "slow" adds the player who tries every spending an hour ahead
const G = require('../src/rules.js'); if (require.main === module && process.argv[3]) Object.assign(G.T, JSON.parse(process.argv[3]));
const NIGHTS = +process.argv[2] || 60, { N } = G;
const danger = (g, i) => g.groups.filter((q) => q.at === i).reduce((a, q) => a + q.n * [1, 1.9, 3.6][q.kind], 0);
const worst = (g) => [...Array(N).keys()].filter((i) => danger(g, i)).sort((a, b) => danger(g, b) - danger(g, a));
const tower = (g, i) => (g.bows[i] ? i + 1 : i); // the free tower beside a stretch
const spend = (g, list) => { for (const [job, i] of list) G.build(g, job, i); };
const all = (job, order) => order.map((i) => [job, i]);
const mid = [3, 2, 4, 1, 5, 0, 6];
// During the assault everyone does the two obvious things: the company goes where men are on the wall, fire is lit when the ditch is full.
function fight(g) {
  let b = -1, w = 0;
  for (let i = 0; i < N; i++) { const v = g.foes.reduce((a, f) => a + (f.at === i && f.hp > 0 && !f.in && f.up > .1 ? f.hp * (1 + f.up) : 0), 0) / (1 + g.guard[i] * .1 + g.gun[i] * .4); if (v > w * (i === g.men.to ? 1 : 1.35)) { w = v; b = i; } }
  if (b >= 0) G.send(g, b);
  for (let i = 0; i < N; i++) if (g.fire[i] && g.foes.filter((f) => f.at === i && f.hp > 0 && f.x < .8 && f.up < .4).length > 9) G.light(g, i);
}
const night = (g, act = fight, dt = .1) => { const w = worst(g); G.send(g, w[0]); G.go(g); let k = 0, every = Math.round(.5 / dt); while (g.phase === 'assault' && k++ < 1500) { if (k % every === 0) act(g); G.step(g, dt); g.events.length = 0; } return g; };
const plans = {
  nothing: () => {},
  'guns where they come': (g) => spend(g, [...all('gun', worst(g)), ...all('gun', mid), ...all('earth', worst(g))]),
  'guns behind earth': (g) => { for (const i of worst(g)) if (!g.gun[i] && g.hands >= 3) spend(g, [['earth', i], ['gun', i]]); spend(g, [['earth', g.aim], ...all('earth', worst(g))]); },
  'one strong place': (g) => spend(g, [['earth', 3], ['gun', 3], ['gun', 3], ['bows', 3], ['bows', 4], ['fire', 3], ['earth', 3], ['earth', 3]]),
  crossbows: (g) => spend(g, [...worst(g).map((i) => ['bows', tower(g, i)]), ...all('bows', [3, 4, 2, 5, 1, 6, 0, 7]), ...all('earth', worst(g))]),
  'crossbows, earth for the gun': (g) => { for (let k = 0; k < 3 && g.earth[g.aim] < g.need; k++) G.build(g, 'earth', g.aim); plans.crossbows(g); },
  'earth everywhere': (g) => spend(g, [...all('earth', worst(g)), ...all('earth', mid)]),
  'Greek fire each time': (g) => spend(g, [...all('fire', worst(g)), ...all('earth', worst(g))]),
  'carts first, then crossbows': (g) => { if (g.hour < 2) G.build(g, 'carts'); plans['crossbows, earth for the gun'](g); },
  'carts first, then fire': (g) => { if (g.hour < 2) G.build(g, 'carts'); plans['Greek fire each time'](g); },
  'look first': (g) => { // answers the kind that is coming, saves what the gun is about to take if it is worth saving, mends holes
    const w = worst(g), kind = (i) => g.groups.find((q) => q.at === i).kind;
    if (g.hour < 2) G.build(g, 'carts');
    const at = g.aim, short = g.need - g.earth[at], stands = 2 * (g.gun[at] + g.bows[at] + g.bows[at + 1]) + (danger(g, at) ? 2 : 0); if (short > 0 && stands > short && g.hands >= short) for (let k = 0; k < short; k++) G.build(g, 'earth', at);
    for (const i of w) if (!g.wall[i] && !g.earth[i]) G.build(g, 'earth', i);
    for (const i of w.slice(1).concat(w[0])) { if (g.fire[i] || g.gun[i] + g.bows[i] + g.bows[i + 1] >= (kind(i) ? 2 : 1)) continue; if (kind(i) === 0 && g.hour < 3) G.build(g, 'gun', i); else if (g.hour > 3) G.build(g, 'fire', i); else G.build(g, 'bows', tower(g, i)); }
    spend(g, [...w.map((i) => ['bows', tower(g, i)]), ...all('fire', w), ...all('earth', w)]);
  },
  'push tonight\'s number down': (g) => { // follows the lookout's count and never thinks past this hour
    const sum = (h) => G.forecast(h, .25).reduce((a, x) => a + x, 0); G.send(g, worst(g)[0]);
    for (let left = 9; left--;) { const now = sum(g); let best = .5, pick = null; for (const job of ['earth', 'gun', 'bows', 'fire']) for (let i = 0; i < N + (job === 'bows'); i++) if (G.can(g, job, i)) { G.build(g, job, i); const v = (now - sum(g) + (job === 'fire' ? Math.min(8, now) : 0)) / G.T[job]; G.undo(g, job, i); if (v > best) { best = v; pick = [job, i]; } } if (!pick) break; G.build(g, ...pick); }
  },
  random: (g) => { let r = g.seed * 31 + g.hour * 7 + 1; const q = () => (r = r * 48271 % 2147483647) / 2147483647; for (let k = 0; k < 30; k++) G.build(g, ['earth', 'gun', 'bows', 'fire', 'carts'][q() * 5 | 0], q() * N | 0); },
};
// Tries every sensible way to spend this hour's hands, plays each one out, and keeps the one that lets fewest in and leaves most standing.
function ahead(g) {
  const w = worst(g), spots = [...new Set([...w, g.aim])], jobs = []; for (const i of spots) { jobs.push(['earth', i], ['gun', i], ['fire', i], ['bows', i], ['bows', i + 1]); } if (g.hour < 3) jobs.push(['carts', 0]);
  const seen = new Set(); let best = -1e9, keep = [];
  const value = (h) => -h.through * 1 + (h.over && !h.won ? -50 : 0) + (G.HOURS - h.hour) * (.35 * h.gun.reduce((a, x) => a + x, 0) + .5 * h.bows.reduce((a, x) => a + x, 0) + .7 * h.carts.length + .12 * h.wall.reduce((a, x) => a + x, 0) + .1 * h.earth.reduce((a, x) => a + Math.min(1, x), 0)) + .4 * h.fire.reduce((a, x) => a + x, 0) + h.men.hp * .02;
  (function walk(h, from, list) {
    const key = [...list].sort().join(); if (seen.has(key)) return; seen.add(key); let more = 0;
    for (let k = from; k < jobs.length; k++) if (G.can(h, ...jobs[k])) { more = 1; const c = structuredClone(h); G.build(c, ...jobs[k]); walk(c, k, [...list, jobs[k]]); }
    if (!more || h.hands < 1) { const v = value(night(structuredClone(h), fight, .25)); if (v > best) { best = v; keep = list; } }
  })(g, 0, []); spend(g, keep);
}
const play = (plan, seed, act) => { const g = G.make(seed); while (!g.over) { plan(g); night(g, act); } return g; };
if (require.main === module) {
  if (process.argv[4]) plans['tries everything an hour ahead'] = ahead;
  const best = {}, res = {}, end = {}, left = {};
  for (const name in plans) { res[name] = []; end[name] = Array(G.HOURS + 1).fill(0); left[name] = 0; for (let s = 1; s <= NIGHTS; s++) { const g = play(plans[name], s); end[name][g.won ? G.HOURS : g.hour]++; if (g.won) left[name] += g.through; res[name].push(g.won ? 99 - g.through : g.hour); } }
  for (let s = 0; s < NIGHTS; s++) { const top = Math.max(...Object.values(res).map((a) => a[s])); for (const n in res) if (res[n][s] === top) best[n] = (best[n] || 0) + 1; }
  for (const n in plans) { const e = end[n], won = e[G.HOURS]; console.log(`${n.padEnd(31)} sunrise ${String(Math.round(100 * won / NIGHTS)).padStart(3)}%  let in ${won ? String(Math.round(left[n] / won)).padStart(2) : ' -'}  best on ${String(best[n] || 0).padStart(3)}   fell in assault ${e.slice(0, G.HOURS).map((x) => String(x).padStart(3)).join('')}`); }
}
module.exports = { G, plans, ahead, play, night, fight, danger, worst };
