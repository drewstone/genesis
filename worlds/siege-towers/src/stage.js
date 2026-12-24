// Between the rules and the picture. The rules say "two guns at 3, eleven irregulars climbing"; this says who stands where, and lets them walk there.
// s runs along the wall in metres, o is the distance out from its face. Every attacker the rules count is a knot of five men here, and every hand is a gang of six.
const LINE = { L: 224, BIN: 4, NB: 56, W: 32 }, PER = 5, GUN_O = 84;
const midOf = (i) => (i + .5) * LINE.W, FIELD = 36;
const fan = (s, o) => LINE.L / 2 + (s - LINE.L / 2) * (1 - Math.max(0, o) / 250); // they close in as they stand further out, so that on the screen each crowd is right below the stretch it is coming for

function makeStage() {
  const { NB, W, L } = LINE, N = RULES.N, F = () => new Float32Array(NB), hash = (i) => { const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return x - Math.floor(x); };
  const S = { wall: F().fill(1), fill: F(), front: F(), hour: 1.5, actors: [], fallen: [], ladders: [], guns: [], pots: [], flags: [], aim: 0, load: 0, hot: Array(N).fill(0), out: Array(N).fill(0) }; // out: how far out each stretch's crowd is drawn, in metres
  let groups = { guard: [], men: [], gangs: [], bows: [], crew: [] }, foes = new Map(), was = '', t = 0;
  const at = (arr, s) => { const x = Math.min(NB - 1.001, Math.max(0, s / LINE.BIN - .5)), i = x | 0; return arr[i] + (arr[i + 1] - arr[i]) * (x - i); };
  const body = (kind, s, o, id, more) => ({ kind, s, o, ts: s, to: o, on: 0, ton: 0, add: 0, act: 0, face: 0, sd: hash(id), ph: hash(id + 9) * 40, v: 9, alive: true, torch: kind < 2, ...more });

  function reset(g) {
    S.actors.length = S.fallen.length = 0; foes.clear(); S.wall.fill(1); S.fill.fill(0); S.aim = midOf(g.aim); was = '';
    groups = { guard: Array.from({ length: N }, (_, i) => Array.from({ length: 10 }, (_, k) => body(0, midOf(i) + (k - 4.5) * 2.6 + hash(i * 10 + k) - .5, -2.4 + hash(i * 31 + k) * 1.4, i * 10 + k, { on: 1, ton: 1 }))),
      men: Array.from({ length: 60 }, (_, k) => body(1, midOf(g.men.at) + (k % 20 - 9.5) * 1.15, -3.3 + (k / 20 | 0) * 1.1, 200 + k, { on: 1, ton: 1, v: 40, k })),
      gangs: Array.from({ length: 9 }, (_, q) => Array.from({ length: 6 }, (_, k) => body(0, L / 2, -30, 300 + q * 6 + k, { alive: false, v: 26, k }))),
      bows: Array.from({ length: N + 1 }, (_, j) => Array.from({ length: 6 }, (_, k) => body(0, j * W + (k % 3 - 1) * 2.4, .5 + (k < 3 ? 2.6 : -.4), 400 + j * 6 + k, { alive: false, on: 1, ton: 1, add: 5.5, v: 30 }))),
      crew: Array.from({ length: 12 }, (_, k) => body(3, L / 2 + (k % 2 ? 1 : -1) * (4.6 + hash(k) * 2), GUN_O + (k / 2 | 0) * 2.6 - 5, 500 + k, { act: 0, face: Math.PI, torch: k === 3 || k === 8, red: 1 })) };
  }
  const fell = (a) => { S.fallen.push({ ...a, born: t }); if (S.fallen.length > 620) S.fallen.shift(); };

  function place(g) { // where everybody ought to be
    const work = g.phase === 'work', fight = g.phase === 'assault';
    groups.guard.forEach((q, i) => { const n = Math.round(g.guard[i] * 2), broken = g.wall[i] === 0 && !g.earth[i]; q.forEach((a, k) => { const on = k < n; if (a.alive && !on) fell(a); if (!a.alive && on) { a.s = midOf(i) + (k - 4.5) * 2; a.o = -34; a.on = 0; } a.alive = on; a.ton = broken ? 0 : 1; a.to = (broken ? -7 : -2.4) + hash(i * 31 + k) * 1.4; a.act = fight && S.hot[i] ? 2 : 0; }); });
    const m = g.men, n = Math.round(m.hp), i = Math.round(m.at), broken = g.wall[i] === 0 && !g.earth[i], far = Math.abs(m.at - m.to) > .02; groups.men.forEach((a, k) => { const on = k < n; if (a.alive && !on) fell(a); if (!a.alive && on) { a.s = midOf(m.at); a.o = -34; a.on = 0; } a.alive = on; a.ts = midOf(m.at) + (k % 20 - 9.5) * 1.15; a.to = (broken ? -5 : -3.3) + (k / 20 | 0) * (broken ? 2 : 1.1); a.ton = broken ? 0 : 1; a.act = fight && !far && S.hot[i] ? 2 : 0; });
    // The hands: gangs waiting in front of the wall, then at the work they were given.
    const jobs = []; for (const [job, i] of g.jobs) for (let k = 0; k < RULES.T[job]; k++) jobs.push([job, i, k]); const all = jobs.length + (work ? g.hands : 0);
    groups.gangs.forEach((q, x) => { const j = jobs[x], idle = x - jobs.length, here = work && x < all; q.forEach((a) => { const u = a.k % 3 - 1, w = a.k / 3 | 0; if (here && !a.alive) { a.alive = true; a.s = L / 2 + (x - all / 2) * 9; a.o = -26; a.on = 0; }
      if (!here) { a.to = -40; a.ton = 0; a.act = 0; if (a.o < -36) a.alive = false; return; }
      if (!j) { a.ts = L / 2 + (idle - (g.hands - 1) / 2) * 11 + u * 2.1; a.to = 13 + w * 2.2; a.ton = 0; a.act = 0; a.face = a.sd * 3; return; }
      const [job, i2, part] = j, c = job === 'bows' ? i2 * W : midOf(i2), side = part ? 1 : -1; a.face = Math.PI; a.act = 3;
      if (job === 'carts') { a.ts = L / 2 + side * 14; a.to = -60; a.ton = 0; if (a.o < -56) a.alive = false; } else if (job === 'earth') { a.ts = c + u * 5 + (g.jobs.length % 2 ? 2 : -2); a.to = 9 + w * 2.4; a.ton = 0; } else if (job === 'bows') { a.ts = c + side * 4 + u * 1.6; a.to = 7 + w * 2; a.ton = 0; } else { a.ts = c + side * 7 + u * 2; a.to = -1.5 + w * .8; a.ton = 1; a.face = 0; } }); });
    groups.bows.forEach((q, j) => q.forEach((a) => { const on = !!g.bows[j]; if (a.alive && !on && !work) fell(a); if (!a.alive && on) { a.o = .5; } a.alive = on; a.act = fight ? 0 : 0; }));
    groups.crew.forEach((a, k) => { a.act = work ? (k < 6 ? 3 : 0) : g.shot ? 0 : k < 8 ? 3 : 0; });
    // The attackers. While you plan they already stand where they will start from, so the crowd you see is the crowd that comes.
    let list = g.foes; if (work) { list = []; let id = g.id; for (const q of g.groups) for (let k = 0; k < q.n; k++) list.push({ id: id++, kind: q.kind, at: q.at, x: 1.05 + .5 * k / q.n, up: 0, hp: RULES.KINDS[q.kind].hp, wait: 1 }); }
    S.ladders.length = 0; S.hot.fill(0); S.out.fill(0); const seen = new Set();
    for (const f of list) { if (f.hp <= 0 && !foes.has(f.id)) continue; seen.add(f.id); let q = foes.get(f.id); const lane = f.at * W + 4.5 + (f.id * 37 % 100) / 100 * (W - 9);
      if (!q) { q = Array.from({ length: PER }, (_, k) => { const h = f.id * PER + k + 1000, a = body(f.kind + 2, lane + (hash(h) - .5) * 5, 0, h, { ds: (hash(h) - .5) * 5, dO: (hash(h + 3) - .5) * 7, v: 13, at: f.at }); a.o = work ? 122 + hash(h + 5) * 18 : 3.5 + f.x * FIELD; a.s = fan(a.s, a.o); a.torch = a.sd < .17; a.red = 1; return a; }); foes.set(f.id, q); }
      const live = f.in ? PER : Math.ceil(PER * Math.max(0, f.hp) / RULES.KINDS[f.kind].hp), earth = g.earth[f.at], stone = g.wall[f.at] > 0 && !earth; if (f.up > .55 && f.hp > 0 && !f.in) S.hot[f.at]++; if (q[0].alive && !f.in) S.out[f.at] = Math.max(S.out[f.at], q[0].o); if (q[0].alive && f.x > 0) S.ladders.push([q[0].s, q[0].o, work && !q[0].go ? -.28 - .3 * q[0].sd : -1.15]); // one ladder to a knot of men, so the ladders you see are the ladders you must stop
      q.forEach((a, k) => { if (a.alive && k >= live && !f.in) { a.alive = false; fell(a); return; } if (!a.alive) return; a.ts = Math.max(f.at * W + 3, Math.min(f.at * W + W - 3, lane + a.ds)); a.face = Math.PI;
        if (f.in) { a.to = -44; a.ton = 0; a.act = 1; if (a.o < -36) a.alive = false; }
        else if (f.x > 0) { a.to = 3.5 + f.x * FIELD + a.dO * Math.min(1, f.x * 2); a.ts = fan(a.ts, a.to); a.ton = 0; a.act = f.wait === 1 && work ? 0 : 1; }
        else if (f.up < 1) { const u = Math.max(0, Math.min(1, f.up + (k - 2) * .05)); if (stone) { a.to = 3.4 - u * 3.2; a.ton = u; a.act = 4; if (k === 0) S.ladders.push([a.ts, 1.9, 0]); } else { a.to = 9 - u * 10 + a.dO * .3; a.ton = g.wall[f.at] ? smooth(.5, 1, u) : 0; a.act = u > .75 ? 2 : 1; } }
        else { a.to = -.6 + (hash(a.sd * 99) - .5) * 1.8 - (stone || g.wall[f.at] ? 0 : 1.5); a.ton = g.wall[f.at] ? 1 : 0; a.act = 2; } }); }
    for (const [id, q] of foes) if (!seen.has(id) || q.every((a) => !a.alive)) { if (!seen.has(id)) foes.delete(id); }
  }

  function update(g, dt, now) {
    t = now; if (!groups.men.length) reset(g); place(g);
    for (let b = 0; b < NB; b++) { const i = b >> 3, j = b & 7, edge = j === 0 || j === 7, lev = [.06, .56, .8, 1][g.wall[i]], w = edge ? lev + (1 - lev) * .4 : lev, e = [0, .5, .66, .82][g.earth[i]] * (edge ? .8 : 1); S.wall[b] += Math.max(-dt * 5, Math.min(dt * 1.5, w - S.wall[b])); S.fill[b] += Math.max(-dt * 2.5, Math.min(dt * .7, e - S.fill[b])); }
    const list = S.actors; list.length = 0; const go = (a) => { if (!a.alive) return; const ds = a.ts - a.s, d = a.to - a.o, l = Math.hypot(ds, d), k = l < .001 ? 0 : Math.min(1, a.v * dt / l); a.s += ds * k; a.o += d * k; a.on += Math.max(-dt * 2.6, Math.min(dt * 2.6, a.ton - a.on)); a.go = l > 1.2 && a.act !== 4 ? 1 : 0; a.ph += dt * (a.go || a.act === 1 ? 12 : 6.5); list.push(a); };
    for (const k in groups) for (const q of groups[k]) Array.isArray(q) ? q.forEach(go) : go(q); for (const q of foes.values()) q.forEach(go);
    const aim = midOf(g.aim); S.aim += (aim - S.aim) * Math.min(1, dt * 2.2); S.load = g.phase === 'assault' ? (g.shot ? -1 : g.t / RULES.T.shotAt) : 0;
    S.guns.length = 0; S.guns.push({ big: 1, s: L / 2, o: GUN_O, aim: S.aim }); for (let i = 0; i < N; i++) for (let k = 0; k < g.gun[i]; k++) S.guns.push({ big: 0, i, s: midOf(i) + (g.gun[i] > 1 ? (k ? 6 : -6) : 0), o: .6, turn: (g.gun[i] > 1 ? k : i % 2) ? .75 : -.75 });
    S.pots.length = S.flags.length = 0; for (let i = 0; i < N; i++) if (g.fire[i]) S.pots.push(i); for (let j = 0; j <= N; j++) if (g.bows[j]) S.flags.push(j);
  }
  // Somebody to aim at, for a crossbow or a gun.
  const target = (i) => { const q = []; for (const v of foes.values()) for (const a of v) if (a.alive && a.at === i && a.o < 48) q.push(a); return q.length ? q[Math.random() * q.length | 0] : null; };
  return { S, reset, update, target, at };
}
