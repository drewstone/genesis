// The rules of the tower game, with no drawing in them.
// Seven stretches of wall between eight towers. Seven assaults before sunrise.
// Each time: you see who is coming where and what the great gun is trained on, you spend your hands, then they come.
const RULES = (() => {
  const N = 7, HOURS = 7;
  const KINDS = [ // cross: seconds to get over the ditch. blow: harm a second to whoever holds the top.
    { name: 'irregulars', hp: 3, armour: 0, cross: 7, blow: .5 },
    { name: 'Anatolians', hp: 6, armour: 1, cross: 8, blow: .8 },
    { name: 'Janissaries', hp: 10, armour: 3, cross: 9, blow: 1.5 }];
  const T = { // everything that can be tuned
    lose: 30, hands: 4, clean: 1, earth: 1, gun: 2, bows: 2, fire: 2, carts: 2, cartWait: 1, cartMost: 2,
    shotAt: 8, gunEvery: 2.6, gunHits: 3, gunHarm: 4, bowEvery: 1.7, bowHarm: 6, fireHarm: 12,
    jars: 3, bigHits: 5, bigHarm: 7, range: 2, size: [1, 1.2, .85], guard: 5, guardHarm: .3, men: 60, menHarm: 9, menHeal: 25, step: 1.3, many: 1.5, bank: 4.5 };
  const NIGHTS = [ // three shapes of night. For each assault, [kind, how many] at each place they come. You are shown the shape before you start.
    { name: 'wave after wave', of: [[[0, 11], [0, 8]], [[0, 20], [0, 16]], [[0, 24], [0, 20]], [[1, 16], [0, 18]], [[1, 17], [1, 13], [0, 14]], [[2, 11], [1, 14]], [[2, 14], [2, 10], [1, 14]]] },
    { name: 'everywhere at once', of: [[[0, 9], [0, 7]], [[0, 14], [0, 12], [0, 9]], [[0, 15], [0, 14], [0, 13]], [[1, 11], [0, 13], [0, 12]], [[1, 11], [1, 10], [0, 12], [0, 10]], [[2, 7], [1, 10], [0, 13], [0, 10]], [[2, 9], [2, 7], [1, 10], [1, 9]]] },
    { name: 'one great push', of: [[[0, 16], [0, 7]], [[0, 30], [0, 8]], [[0, 38], [0, 9]], [[1, 27], [0, 10]], [[1, 32], [0, 14]], [[2, 19], [1, 9]], [[2, 25], [1, 15]]] }];
  const FROM = { earth: 0, gun: 0, bows: 1, carts: 2, fire: 3 }; // the assault from which each kind of work can be ordered: one new thing at a time
  const fill = (n, v) => Array(n).fill(v), rnd = (g) => (g.r = g.r * 48271 % 2147483647) / 2147483647;

  function make(seed = 1) {
    const g = { seed, night: NIGHTS[seed % NIGHTS.length], r: seed * 7919 % 2147483647 || 1, hour: 0, phase: 'work', t: 0, hands: T.hands, carts: [], jars: T.jars, through: 0, over: 0, won: false,
      wall: fill(N, 3), earth: fill(N, 0), gun: fill(N, 0), fire: fill(N, 0), bows: fill(N + 1, 0), guard: fill(N, T.guard),
      men: { at: 3, to: 3, hp: T.men }, foes: [], groups: [], aim: 3, shot: false, got: fill(N, 0), jobs: [], events: [], lost: [], hours: [], id: 0 };
    for (let i = 0; i < 5; i++) rnd(g); muster(g); return g;
  }
  // Seconds to climb. A bank of earth is quicker than sound stone and much slower than a hole.
  const climb = (g, i) => { const stone = [1.5, 5, 7, 9][g.wall[i]]; return g.earth[i] ? (g.wall[i] ? Math.min(stone, T.bank) : T.bank) : stone; };
  // What the gunner sees worth shooting at.
  const worth = (g, i) => g.gun[i] * 2 + (g.bows[i] + g.bows[i + 1]) * 1.1 + g.fire[i] * .6 + g.earth[i] * .3;

  function muster(g) { // Once an hour, so what you are shown is what comes. The first body goes for the easiest climb, the rest anywhere.
    const before = g.ways, ways = Array.from({ length: N }, (_, i) => climb(g, i)), easy = Math.min(...ways); g.ways = ways;
    const free = [...Array(N).keys()];
    g.groups = g.night.of[g.hour].map(([kind, n], k) => {
      let at = free[rnd(g) * free.length | 0], best = 1e9;
      if (!k) for (const i of free) { const v = climb(g, i) + rnd(g) * 1.5; if (v < best) { best = v; at = i; } }
      free.splice(free.indexOf(at), 1); return { kind, n: Math.round(n * T.many * T.size[g.seed % 3] * (.9 + rnd(g) * .2)), at };
    });
    // Why there: so the page can tell you when they have followed something you did.
    const main = g.groups[0].at; g.drawn = { at: main, by: ways[main] >= 9 || ways[main] > easy + 1.5 ? null : g.wall[main] === 0 && !g.earth[main] ? 'hole' : g.earth[main] ? 'earth' : 'shaken', shut: before ? before.findIndex((v, i) => v <= 1.5 && ways[i] > 1.5 && i !== main) : -1 };
    const was = g.hour ? g.aim : -1; let best = -1; for (let i = 0; i < N; i++) { const v = worth(g, i) + rnd(g) * .35; if (v > best) { best = v; g.aim = i; } }
    g.bait = g.gun[g.aim] ? 'gun' : g.bows[g.aim] + g.bows[g.aim + 1] ? 'bows' : g.fire[g.aim] ? 'fire' : g.earth[g.aim] ? 'earth' : null; g.moved = g.aim !== was;
    g.need = g.aim === was ? Math.min(T.range, g.need + 1) : 1; // the gunner is finding the range: each hour in a row on one place takes one more load of earth to stop
  }

  const most = { earth: 3, gun: 2, bows: 1, fire: 1 };
  const can = (g, job, i) => g.phase === 'work' && g.hour >= FROM[job] && g.hands >= T[job] && (job !== 'fire' || g.jars > 0) && (job === 'carts' ? g.carts.length < T.cartMost && g.hour + T.cartWait < HOURS && !g.jobs.some((q) => q[0] === 'carts') : g[job][i] < most[job]);
  function build(g, job, i = 0) { if (!can(g, job, i)) return false; g.hands -= T[job]; if (job === 'carts') g.carts.push(g.hour + T.cartWait); else g[job][i]++; if (job === 'fire') g.jars--; g.jobs.push([job, i]); return true; }
  function undo(g, job, i = 0) { // Anything ordered this hour can be taken back until the drums start.
    const k = g.jobs.findLastIndex((q) => q[0] === job && (job === 'carts' || q[1] === i)); if (g.phase !== 'work' || k < 0) return false;
    g.jobs.splice(k, 1); g.hands += T[job]; if (job === 'carts') g.carts.pop(); else g[job][i]--; if (job === 'fire') g.jars++; return true;
  }
  const send = (g, i) => { g.men.to = Math.max(0, Math.min(N - 1, i)); if (g.phase === 'work') g.men.at = g.men.to; };
  function light(g, i) { // Greek fire: once, on everyone still in the ditch.
    if (g.phase !== 'assault' || !g.fire[i]) return false; g.fire[i] = 0; let hit = 0;
    for (const f of g.foes) if (f.at === i && f.hp > 0 && f.x < .8 && f.up < .4) { f.hp -= T.fireHarm; hit++; }
    g.events.push({ e: 'fire', at: i, hit }); return true;
  }

  // A double charge in the small guns: once an assault at each place. It goes straight through armour, and it costs a load of the earth they stand on, or a crack in the bare wall.
  const inRange = (g, i) => g.foes.filter((f) => f.at === i && f.hp > 0 && !f.in && f.x < .8), ready = (g, i) => g.phase === 'assault' && g.gun[i] > 0 && !g.charged[i] && inRange(g, i).length > 0;
  function charge(g, i) {
    if (!ready(g, i)) return false; const q = inRange(g, i).sort((a, b) => b.up - a.up || a.x - b.x).slice(0, T.bigHits * g.gun[i]);
    g.charged[i] = 1; for (const f of q) f.hp -= T.bigHarm; const on = g.earth[i] ? 'earth' : g.wall[i] ? 'wall' : 'gun'; g[on][i]--; if (on === 'wall' && !g.wall[i]) g.hours[g.hours.length - 1].broke = i; g.events.push({ e: 'blast', at: i, hit: q.length, on, left: g[on][i] }); return true;
  }

  function go(g) { // Drums. The work is over.
    if (g.phase !== 'work') return; g.phase = 'assault'; g.t = 0; g.shot = false; g.got = fill(N, 0); g.fired = fill(N, 0); g.charged = fill(N, 0); g.cool = { gun: fill(N, 1.5), bows: fill(N + 1, 1) }; g.foes = [];
    g.hours.push({ aim: g.aim, need: g.need, groups: g.groups, jobs: g.jobs, got: g.got, was: Array.from({ length: N }, (_, i) => ({ wall: g.wall[i], earth: g.earth[i], gun: g.gun[i], fire: g.fire[i], bows: g.bows[i] + g.bows[i + 1] })) }); g.jobs = [];
    for (const q of g.groups) for (let k = 0; k < q.n; k++) g.foes.push({ id: g.id++, kind: q.kind, at: q.at, x: 1 + .5 * k / q.n + rnd(g) * .05, up: 0, hp: KINDS[q.kind].hp, in: 0, wait: 0 });
  }
  function shoot(g) { // The great gun. Earth swallows the ball; without it, everything standing there is gone.
    const i = g.aim, m = g.men; g.shot = true;
    if (g.earth[i] >= g.need) { g.earth[i] -= g.need; g.events.push({ e: 'shot', at: i, soaked: true }); return; }
    const had = g.earth[i], gone = { gun: g.gun[i], bows: g.bows[i] + g.bows[i + 1], fire: g.fire[i], wall: g.wall[i] };
    g.wall[i] = g.earth[i] = g.gun[i] = g.fire[i] = g.bows[i] = g.bows[i + 1] = 0; g.guard[i] = Math.min(g.guard[i], 2); if (Math.abs(m.at - i) < .5) m.hp -= 25;
    g.lost.push({ hour: g.hour, at: i, need: g.need - had, ...gone }); g.events.push({ e: 'shot', at: i, soaked: false, ...gone });
  }
  function step(g, dt) {
    if (g.phase !== 'assault') return g; g.t += dt;
    const m = g.men; if (m.hp > 0 && m.at !== m.to) m.at += Math.sign(m.to - m.at) * Math.min(Math.abs(m.to - m.at), dt / T.step);
    if (!g.shot && g.t >= T.shotAt) shoot(g);
    const at = Array.from({ length: N }, () => []); for (const f of g.foes) if (f.hp > 0 && !f.in) at[f.at].push(f);
    const near = (a, b) => b.up - a.up || a.x - b.x; for (const q of at) q.sort(near);
    for (let i = 0; i < N; i++) {
      const q = at[i]; if (!q.length) continue;
      if (g.gun[i] && (g.cool.gun[i] -= dt) <= 0 && q[0].x < .7) { // lead shot: the first few, barely marking armour
        g.cool.gun[i] = T.gunEvery / g.gun[i]; g.fired[i] = 1; for (const f of q.slice(0, T.gunHits)) f.hp -= Math.max(.7, T.gunHarm - KINDS[f.kind].armour); g.events.push({ e: 'bang', at: i }); }
      const H = climb(g, i), hold = Math.abs(m.at - i) < .5 && m.hp > 0;
      for (const f of q) if (f.x > 0) f.x -= dt / KINDS[f.kind].cross; else if (f.up < 1) f.up += dt / H;
      let harm = (g.guard[i] * T.guardHarm + (hold ? T.menHarm : 0)) * dt, blow = 0;
      for (const f of q) { if (f.hp <= 0 || f.up < .6) continue; const k = Math.min(harm, f.hp); f.hp -= k; harm -= k; if (f.hp > 0 && f.up >= 1) blow += KINDS[f.kind].blow * dt; }
      if (hold) m.hp -= Math.min(blow, dt * 7); else g.guard[i] = Math.max(0, g.guard[i] - blow * .35);
      if (!hold && g.guard[i] < .5) for (const f of q) if (f.hp > 0 && f.up >= 1 && (g.dream || g.through < T.lose) && (f.wait += dt) > .8) { f.in = 1; g.through++; g.got[i]++; g.events.push({ e: 'in', at: i, kind: f.kind }); }
    }
    for (let j = 0; j <= N; j++) if (g.bows[j] && (g.cool.bows[j] -= dt) <= 0) { // crossbows: one man at a time, on either side, straight through armour
      const q = [...(at[j - 1] || []), ...(at[j] || [])].filter((f) => f.hp > 0 && !f.in && f.x < .8).sort(near)[0];
      if (q) { q.hp -= T.bowHarm; g.cool.bows[j] = T.bowEvery; g.events.push({ e: 'bolt', at: q.at, from: j }); } }
    if (g.through >= T.lose && !g.dream) { g.over = 1; g.phase = 'lost'; }
    else if (g.shot && !g.foes.some((f) => f.hp > 0 && !f.in)) rest(g);
    return g;
  }
  function rest(g) { // They fall back. Your own guns have shaken the bare stone they stood on.
    for (let i = 0; i < N; i++) { if (g.fired[i] && !g.earth[i] && g.wall[i]) { g.wall[i] = Math.max(0, g.wall[i] - g.gun[i]); if (g.gun[i]) g.events.push({ e: 'shaken', at: i }); } g.guard[i] = Math.min(T.guard, g.guard[i] + 3); }
    const m = g.men; m.hp = Math.min(T.men, Math.max(0, m.hp) + T.menHeal); m.at = m.to = Math.round(m.to);
    g.shot = false; g.clean = !g.got.some(Boolean); g.hour++; if (g.hour >= HOURS) { g.over = 1; g.won = true; g.phase = 'won'; return; }
    g.phase = 'work'; g.hands = T.hands + (g.clean ? T.clean : 0) + g.carts.filter((h) => h <= g.hour).length; muster(g); g.events.push({ e: 'rest' });
  }
  // The lookout's count: how many get in at each place if the company stays put and no fire is lit.
  function forecast(g, dt = .05) { if (g.phase !== 'work') return g.got; const c = structuredClone(g); c.dream = 1; go(c); for (let k = 0; k < 1800 && c.phase === 'assault'; k++) { step(c, dt); c.events.length = 0; } return c.got; }

  // Why it fell, from what was really standing there: the worst place of the night, and the dearest thing the great gun took.
  function verdict(g) {
    let worst = null, dear = null;
    g.hours.forEach((h, hour) => h.groups.forEach((q) => { const n = h.got[q.at]; if (n && (!worst || n > worst.n)) worst = { n, hour, at: q.at, kind: q.kind, was: h.was[q.at], shot: h.aim === q.at && h.was[q.at].earth < h.need, broke: h.broke === q.at, jobs: h.jobs }; }));
    for (const q of g.lost) { const v = q.gun * T.gun + q.bows * T.bows + q.fire * T.fire; if (v && (!dear || v > dear.v)) dear = { v, ...q }; }
    if (worst) { const w = worst.was, hole = g.lost.find((q) => q.at === worst.at && q.hour < worst.hour);
      worst.why = worst.broke ? 'broke' : !w.wall && !w.earth ? 'hole' : worst.shot ? 'shot' : worst.kind === 2 && w.gun && !w.bows ? 'armour' : !w.gun && !w.bows && !w.fire ? (w.earth ? 'ramp' : 'bare') : 'few'; worst.since = hole ? hole.hour : -1; }
    return { worst, dear };
  }
  return { N, HOURS, KINDS, NIGHTS, FROM, T, forecast, verdict, make, climb, worth, can, build, undo, send, light, ready, charge, go, step };
})();
if (typeof module !== 'undefined') module.exports = RULES;
