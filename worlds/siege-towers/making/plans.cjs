// Scripted players who each believe in something, each played by a good hand and by a clumsy one.
// Not proof that it is fun: a check that plans matter, that no single idea always wins, and that there is more than one way to win.
// usage: node plans.cjs [nights] ['{"hands":4}'] [part of a plan's name]
const G = require('../src/rules.js'), main = require.main === module; if (main && process.argv[3]) { const { from, ...tune } = JSON.parse(process.argv[3]); Object.assign(G.T, tune); Object.assign(G.FROM, from); }
const { N } = G, NIGHTS = main ? +process.argv[2] || 60 : 60;
const danger = (g, i) => g.groups.filter((q) => q.at === i).reduce((a, q) => a + q.n * [1, 1.9, 3.6][q.kind], 0), kindAt = (g, i) => (g.groups.find((q) => q.at === i) || { kind: -1 }).kind;
const worst = (g) => [...Array(N).keys()].filter((i) => danger(g, i)).sort((a, b) => danger(g, b) - danger(g, a));
const tower = (g, i) => (g.bows[i] ? i + 1 : i), spend = (g, list) => { for (const [job, i] of list) G.build(g, job, i); }, all = (job, order) => order.map((i) => [job, i]), mid = [3, 2, 4, 1, 5, 0, 6];

// ---- hands. Both know what to do; they differ in how fast and how exactly they do it.
// The good hand runs the company to the worst place twice a second and lights a pot at its best moment.
// The clumsy one looks up every two and a half seconds and lights up to a second and a half early or late.
const HANDS = { good: { look: .5, off: 0 }, clumsy: { look: 2.5, off: 1.5 } };
const burnable = (g, i) => g.foes.reduce((n, f) => n + (f.at === i && f.hp > 0 && f.x < .8 && f.up < .4 ? Math.min(f.hp, G.T.fireHarm) : 0), 0);
function run(g) { let b = -1, w = 0; for (let i = 0; i < N; i++) { const v = g.foes.reduce((a, f) => a + (f.at === i && f.hp > 0 && !f.in && f.up > .1 ? f.hp * (1 + f.up) : 0), 0) / (1 + g.guard[i] * .1 + g.gun[i] * .4); if (v > w * (i === g.men.to ? 1 : 1.35)) { w = v; b = i; } } if (b >= 0) G.send(g, b); }
function moments(g) { // the best second to light each pot, found by watching the hour once without lighting any
  const best = {}; if (!g.fire.some(Boolean)) return best; const c = structuredClone(g); c.dream = 1; G.go(c); for (let k = 0; k < 600 && c.phase === 'assault'; k++) { G.step(c, .1); for (let i = 0; i < N; i++) if (g.fire[i]) { const v = burnable(c, i); if (v > (best[i] ? best[i].v : 0)) best[i] = { v, t: c.t }; } } return best;
}
const fight = (g) => { run(g); for (let i = 0; i < N; i++) if (g.fire[i] && burnable(g, i) > 34) G.light(g, i); }; // a plain hand, for the page's own tests
function night(g, hand = HANDS.good, dt = .1, keep = () => false) {
  G.send(g, worst(g)[0]); const when = moments(g); let r = g.seed * 131 + g.hour * 17 + 3; const slip = () => ((r = r * 48271 % 2147483647) / 2147483647 * 2 - 1) * hand.off, plan = Object.entries(when).filter(([i]) => !keep(g, +i)).map(([i, q]) => [+i, q.t + slip()]);
  G.go(g); let next = 1; while (g.phase === 'assault' && g.t < 200) { if (g.t >= next) { run(g); if (hand.also) hand.also(g); next += hand.look; } for (const q of plan) if (q[0] >= 0 && g.t >= q[1]) { G.light(g, q[0]); q[0] = -1; } G.step(g, dt); g.events.length = 0; } return g;
}

// ---- things more than one plan does
const stop = (g, least = 0) => { const at = g.aim, short = g.need - g.earth[at], stands = 2 * (g.gun[at] + g.bows[at] + g.bows[at + 1]) + (g.fire[at] ? 3 : 0) + (danger(g, at) ? 2 : 0); if (short > 0 && stands > short + least && g.hands >= short) for (let k = 0; k < short; k++) G.build(g, 'earth', at); }; // earth under the great gun, if what stands there is worth it
const mend = (g) => { for (const i of worst(g)) if (!g.wall[i] && !g.earth[i]) G.build(g, 'earth', i); };
const jars = (g, only = 0) => { for (const i of worst(g)) if (kindAt(g, i) >= only && !g.fire[i]) G.build(g, 'fire', i); };

const single = { // one idea, held all night
  nothing: () => {},
  'guns where they come': (g) => spend(g, [...all('gun', worst(g)), ...all('gun', mid), ...all('earth', worst(g))]),
  'guns behind earth': (g) => { for (const i of worst(g)) if (!g.gun[i] && g.hands >= 3) spend(g, [['earth', i], ['gun', i]]); spend(g, [['earth', g.aim], ...all('earth', worst(g))]); },
  'one strong place': (g) => spend(g, [['earth', 3], ['gun', 3], ['gun', 3], ['bows', 3], ['bows', 4], ['fire', 3], ['earth', 3], ['earth', 3]]),
  crossbows: (g) => spend(g, [...worst(g).map((i) => ['bows', tower(g, i)]), ...all('bows', [3, 4, 2, 5, 1, 6, 0, 7]), ...all('earth', worst(g))]),
  'earth everywhere': (g) => spend(g, [...all('earth', worst(g)), ...all('earth', mid)]),
  'fire where they come, earth under the gun': (g) => { const w = worst(g); spend(g, [...all('fire', w.slice(1)), ...all('fire', w), ['earth', g.aim], ['earth', g.aim], ['earth', g.aim], ...all('earth', w)]); }, // the one that won nearly every night before the jars were counted
  'guns until the fire comes, then fire': (g) => { const w = worst(g); spend(g, [...all('fire', w.slice(1)), ...all('fire', w)]); stop(g); spend(g, [...all('gun', w.slice(1)), ...all('gun', w), ...all('earth', w)]); },
  'push tonight\'s number down': (g) => { const sum = (h) => G.forecast(h, .25).reduce((a, x) => a + x, 0); G.send(g, worst(g)[0]);
    for (let left = 9; left--;) { const now = sum(g); let best = .5, pick = null; for (const job of ['earth', 'gun', 'bows', 'fire']) for (let i = 0; i < N + (job === 'bows'); i++) if (G.can(g, job, i)) { G.build(g, job, i); const v = (now - sum(g) + (job === 'fire' && danger(g, i) ? Math.min(12, now) : 0)) / G.T[job]; G.undo(g, job, i); if (v > best) { best = v; pick = [job, i]; } } if (!pick) break; G.build(g, ...pick); } },
  random: (g) => { let r = g.seed * 31 + g.hour * 7 + 1; const q = () => (r = r * 48271 % 2147483647) / 2147483647; for (let k = 0; k < 30; k++) G.build(g, ['earth', 'gun', 'bows', 'fire', 'carts'][q() * 5 | 0], q() * N | 0); },
};
// Meet tonight's danger with the tools this player likes, one job at a time, reading the lookout's count, and stop once few enough get in.
function cover(g, tools, slack = 2) { const sum = () => G.forecast(g, .25).reduce((a, x) => a + x, 0); for (let left = 7; left--;) { const now = sum(); if (now <= slack) return; let best = .4, pick = null; for (const job of tools) for (const i of job === 'bows' ? [...new Set(worst(g).flatMap((x) => [x, x + 1]))] : [...new Set([...worst(g), g.aim])]) if (G.can(g, job, i)) { G.build(g, job, i); const v = (now - sum()) / G.T[job]; G.undo(g, job, i); if (v > best) { best = v; pick = [job, i]; } } if (!pick) return; G.build(g, ...pick); } }
const burn = (g, least) => { const f = G.forecast(g, .25), i = worst(g).filter((q) => q !== g.men.to && f[q] >= least && !g.fire[q]).sort((a, b) => f[b] - f[a])[0]; if (i !== undefined) G.build(g, 'fire', i); }; // a jar where the most would get in
const mixed = { // several ideas put together, in three different ways
  'guns that move with the attack': (g) => { G.send(g, worst(g)[0]); stop(g); if (g.hour > 4) { burn(g, 5); burn(g, 5); } cover(g, ['gun', 'earth']); cover(g, ['bows', 'fire'], 5); spend(g, [...all('gun', worst(g)), ...all('gun', mid)]); },
  'a net of crossbows, carts when it is quiet': (g) => { G.send(g, worst(g)[0]); stop(g); if (g.hour > 4) { burn(g, 5); burn(g, 5); } cover(g, g.hour < 1 ? ['gun', 'earth'] : ['bows', 'earth'], 3); cover(g, ['gun', 'fire'], 4); if (G.forecast(g, .25).reduce((a, x) => a + x, 0) < 5) G.build(g, 'carts'); spend(g, all('bows', [3, 5, 2, 4, 1, 6, 0, 7])); },
  'draw them to one strong place': (g) => { // keep one bank of earth the easiest way in, with guns, crossbows and the company there, and mend every other hole
    const w = worst(g), home = g.home ?? (g.home = w[0]), here = w.includes(home); G.send(g, here && (g.gun[home] < 2 || g.hour > 4) ? home : w[0]); stop(g); for (let i = 0; i < N; i++) if (i !== home && !g.wall[i] && !g.earth[i]) G.build(g, 'earth', i); if (!g.earth[home]) G.build(g, 'earth', home); G.build(g, 'gun', home); if (g.hour > 3) burn(g, 6); cover(g, ['bows', 'gun', 'earth'], 3); spend(g, [['gun', home], ['bows', home], ['bows', home + 1], ['earth', home], ['earth', home]]); },
};
const plans = { ...single, ...mixed, 'look first': mixed['guns that move with the attack'] };

const play = (plan, seed, hand) => { const g = G.make(seed); while (!g.over) { plan(g); night(g, hand); } return g; };
if (main) {
  const want = process.argv[4] || '', names = [...Object.keys(single), ...Object.keys(mixed)].filter((n) => n.includes(want)), won = {}; console.log(`${'nights that reach sunrise, of ' + NIGHTS}`.padEnd(46), 'good hand   clumsy hand   fell in assault (good hand)');
  for (const n of names) { const row = []; let end; for (const h of ['good', 'clumsy']) { let k = 0; const e = Array(G.HOURS).fill(0); for (let s = 1; s <= NIGHTS; s++) { const g = play(plans[n], s, HANDS[h]); if (g.won) { k++; if (h === 'good') (won[s] = won[s] || {})[n] = g.through; } else e[g.hour]++; } row.push(k); end = end || e; } console.log(`${n.padEnd(46)} ${String(row[0]).padStart(6)} ${String(row[1]).padStart(12)}        ${end.map((x) => String(x).padStart(3)).join('')}`); }
  const mix = Object.keys(mixed).filter((n) => names.includes(n)); if (mix.length > 1) { console.log(`\n${'wins by shape of night, good hand'.padEnd(46)} ${G.NIGHTS.map((q) => q.name.padStart(20)).join('')}`); const of = Array(3).fill(0), all3 = Array(3).fill(0), none = Array(3).fill(0); for (let s = 1; s <= NIGHTS; s++) { of[s % 3]++; const q = mix.filter((n) => won[s] && n in won[s]); if (!q.length) none[s % 3]++; if (q.length === mix.length) all3[s % 3]++; }
    for (const n of mix) { const k = Array(3).fill(0); for (let s = 1; s <= NIGHTS; s++) if (won[s] && n in won[s]) k[s % 3]++; console.log(`${n.padEnd(46)} ${k.map((x, i) => `${x} of ${of[i]}`.padStart(20)).join('')}`); } console.log(`${'nights none of the three wins'.padEnd(46)} ${none.map((x) => String(x).padStart(20)).join('')}\n${'nights all three win'.padEnd(46)} ${all3.map((x) => String(x).padStart(20)).join('')}`); }
}
module.exports = { G, plans, single, mixed, HANDS, play, night, fight, danger, worst };
