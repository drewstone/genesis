// The rules of the night, with no drawing in them. One finger moves people along a wall that is too long for them.
// s runs along the wall in metres. d is distance out from the wall's face: positive is the plain, negative is inside.
const SIM = (() => {
  const L = 560, BIN = 4, NB = L / BIN, MEN = 440, FOES = 2800, MANY = 2.4; // MANY: attackers drawn for each one the sums count
  const NIGHT = 300, START = 1.5, DAWN = 4.5;            // seconds of play for the hours from 1:30 to sunrise at 4:30, sun time
  const RUN = 26, REACH0 = 22, REACHV = 60;
  const MARCH = 0, CLIMB = 1, TOP = 2, IN = 3, DEAD = 4, BACK = 5;
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

  function make(seed = 1) {
    let r = seed * 7919 % 2147483647 || 1;
    const rnd = () => (r = r * 48271 % 2147483647) / 2147483647;
    const nrm = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.2;
    const g = {
      L, BIN, NB, MEN, FOES, t: 0, over: 0, through: 0, killed: 0, hour: START, dawn: false, rnd,
      wall: new Float32Array(NB).fill(1),                 // the stone: 1 stands, 0 is rubble
      fill: new Float32Array(NB),                         // earth, barrels and timber heaped in its place
      here: new Float32Array(NB), press: new Float32Array(NB), front: new Float32Array(NB), // defenders, attackers at the foot, how far the line bends in
      ms: new Float32Array(MEN), mt: new Float32Array(MEN), mo: new Float32Array(MEN), md: new Float32Array(MEN), mv: new Float32Array(MEN), mhp: new Float32Array(MEN), mk: new Uint8Array(MEN), mact: new Uint8Array(MEN),
      fs: new Float32Array(FOES), fd: new Float32Array(FOES), ft: new Float32Array(FOES), fh: new Float32Array(FOES), fv: new Float32Array(FOES), fhp: new Float32Array(FOES), fk: new Uint8Array(FOES), fst: new Uint8Array(FOES).fill(DEAD), fage: new Float32Array(FOES),
      guns: [], events: [], hand: { on: false, s: L / 2, out: 0, held: 0 }, next: 2.2, shots: 0, aim: -1, left: false,
    };
    for (let i = 0; i < MEN; i++) { g.ms[i] = g.mt[i] = (i + .5) / MEN * L; g.mo[i] = nrm(); g.mhp[i] = 1; g.mk[i] = i % 7 === 3 ? 1 : 0; }
    g.guns = [{ s: L * .46, big: 1, wait: 5 }, { s: L * .24, big: 0, wait: 17 }, { s: L * .74, big: 0, wait: 26 }].map((q) => ({ ...q, aim: q.s, lit: 0 }));
    return g;
  }
  const tall = (g, b) => Math.max(g.wall[b], g.fill[b] * .62);
  const bin = (s) => clamp(s / BIN | 0, 0, NB - 1);

  // Which stretch looks weakest from out there: few people, low wall. A little luck, so it is never a certainty.
  function weakest(g, luck) {
    let best = 0, bv = 1e9;
    for (let b = 3; b < NB - 3; b++) {
      let p = 0, w = 0; for (let k = -3; k <= 3; k++) { p += g.here[b + k]; w += tall(g, b + k); }
      const v = p * .55 + w * 5 + g.rnd() * luck; if (v < bv) { bv = v; best = b; }
    }
    return (best + .5) * BIN;
  }
  function wave(g) {
    const n = g.t / NIGHT, kind = n < .3 ? 0 : n < .62 ? 1 : 2, count = Math.round((60 + 150 * Math.min(n, 1.6)) * (kind === 2 ? .9 : 1) * MANY);
    const s = weakest(g, 16 - 5 * kind), wide = kind === 2 ? 9 : 17; let made = 0;
    for (let i = 0; i < FOES && made < count; i++) if (g.fst[i] === DEAD && g.fage[i] <= 0) {
      g.fst[i] = MARCH; g.fk[i] = kind; g.fs[i] = clamp(s + nrmOf(g) * wide * 2.4, 2, L - 2); g.ft[i] = clamp(s + nrmOf(g) * wide, 2, L - 2);
      g.fd[i] = 88 + g.rnd() * 48; g.fv[i] = (9 + g.rnd() * 3) * (kind === 0 ? 1.12 : 1); g.fhp[i] = [.75, 1.1, 1.7][kind]; g.fh[i] = 0; g.fage[i] = 0; made++;
    }
    g.events.push({ e: 'wave', s, kind, n: made });
    g.next = clamp(13 - 7 * n, 4.2, 13);
  }
  const nrmOf = (g) => (g.rnd() + g.rnd() + g.rnd() - 1.5) * 1.15;

  function shoot(g, q) {
    const c = q.aim, R = q.big ? 15 : 8; g.shots++;
    for (let b = 0; b < NB; b++) { const x = ((b + .5) * BIN - c) / R, k = Math.exp(-x * x * 1.4); g.wall[b] = Math.max(0, g.wall[b] - k * (q.big ? 1.15 : .6)); g.fill[b] = Math.max(0, g.fill[b] - k * .75); }
    let hit = 0; for (let i = 0; i < MEN; i++) if (g.mhp[i] > 0 && Math.abs(g.ms[i] - c) < R * .62 && g.rnd() < .5) { g.mhp[i] = 0; hit++; }
    for (let i = 0; i < FOES; i++) if (g.fst[i] < IN && g.fd[i] < 5 && Math.abs(g.fs[i] - c) < R * .6 && g.rnd() < .5) { g.fst[i] = DEAD; g.fage[i] = 6; }
    g.events.push({ e: 'shot', s: c, big: q.big, hit });
  }

  function step(g, dt) {
    if (g.over) { g.t += dt; return g; }
    g.t += dt; g.hour = START + (DAWN - START) * g.t / NIGHT; const n = g.t / NIGHT;
    const { here, press, front, wall, fill } = g;
    if (!g.dawn && n >= 1) { g.dawn = true; g.events.push({ e: 'dawn' }); }
    // Near dawn the captain is hit and his men follow him out through the gate behind.
    if (!g.left && n > .84) { g.left = true; let k = 0; for (let i = 0; i < MEN; i++) if (g.mk[i] && g.mhp[i] > 0 && k++ % 3) { g.mk[i] = 2; } g.events.push({ e: 'captain' }); }

    // The hand. The longer it rests in one place, the farther the call carries.
    const h = g.hand;
    if (h.on) { h.held += dt; const R = REACH0 + REACHV * h.held; for (let i = 0; i < MEN; i++) if (g.mk[i] < 2 && Math.abs(g.ms[i] - h.s) < R) g.mt[i] = clamp(h.s + g.mo[i] * 7, 1, L - 1); }

    here.fill(0); press.fill(0);
    for (let i = 0; i < MEN; i++) if (g.mhp[i] > 0 && g.mk[i] < 2) here[bin(g.ms[i])] += g.mk[i] ? 2 : 1;
    for (let i = 0; i < FOES; i++) if (g.fst[i] === CLIMB || g.fst[i] === TOP) press[bin(g.fs[i])] += (g.fk[i] === 2 ? 1.5 : 1) / MANY;
    const near = (a, b) => (a[b - 2] || 0) * .5 + (a[b - 1] || 0) + a[b] + (a[b + 1] || 0) + (a[b + 2] || 0) * .5;

    for (let b = 0; b < NB; b++) {
      const us = near(here, b), them = near(press, b), low = 1 - tall(g, b);
      // Where the wall is down two crowds lean on each other, and the line bends toward whoever has less weight.
      const lean = low > .35 ? (them * .5 - us * 1.0) : -8; front[b] = clamp(front[b] + clamp(lean, -14, 14) * dt * .55, 0, 14);
      if (fill[b] < 1 && wall[b] < .7 && us > 0) fill[b] = Math.min(1, fill[b] + dt * us * .0042 / (1 + them * .25));
    }

    for (let i = 0; i < MEN; i++) {
      if (g.mhp[i] <= 0) continue;
      if (g.mk[i] === 2) { g.md[i] -= dt * 11; if (g.md[i] < -70) g.mhp[i] = 0; continue; }
      const d = g.mt[i] - g.ms[i], m = Math.min(Math.abs(d), RUN * dt); g.ms[i] += Math.sign(d) * m; g.mv[i] = m > .05 ? Math.sign(d) : 0;
      const b = bin(g.ms[i]), fightHere = near(press, b) > .5; g.md[i] += (-front[b] - g.md[i]) * Math.min(1, dt * 5);
      g.mact[i] = g.mv[i] ? 1 : fightHere ? 2 : wall[b] < .7 && fill[b] < 1 ? 3 : 0;
    }

    for (let i = 0; i < FOES; i++) {
      const st = g.fst[i]; if (st === DEAD) { if (g.fage[i] > 0) g.fage[i] -= dt; continue; }
      const b = bin(g.fs[i]); g.fage[i] += dt;
      if (st === MARCH) {
        g.fd[i] -= g.fv[i] * dt; g.fs[i] += clamp(g.ft[i] - g.fs[i], -6 * dt, 6 * dt);
        if (g.fd[i] < 1.5) { g.fst[i] = CLIMB; g.fd[i] = 1.5 * g.rnd(); g.fh[i] = 0; }
        continue;
      }
      if (st === IN) { g.fd[i] -= 13 * dt; if (g.fd[i] < -46) { g.fst[i] = DEAD; g.fage[i] = 0; g.through++; g.events.push({ e: 'in', s: g.fs[i] }); }
        const us = near(here, b); if (g.fd[i] > -24 && g.rnd() < us * .02 * dt) { g.fst[i] = DEAD; g.fage[i] = 6; g.killed++; } continue; }
      const us = near(here, b), H = tall(g, b), them = near(press, b);
      // Men at the foot drift toward the lower wall beside them. Water finds the hole.
      const a = tall(g, Math.max(0, b - 2)), z = tall(g, Math.min(NB - 1, b + 2)); g.fs[i] = clamp(g.fs[i] + clamp((a - z) * 16, -5, 5) * dt + (g.rnd() - .5) * dt * 3, 1, L - 1);
      if (st === CLIMB) { g.fh[i] += dt * (H > .75 ? .13 : .2 + (1 - H) * .55) / (1 + us * .035); g.fhp[i] -= dt * us * (.016 + .03 * H) / (1 + them * .05); if (g.fh[i] >= H) g.fst[i] = TOP; }
      else {
        g.fd[i] += (-front[b] + 1.2 - g.fd[i]) * Math.min(1, dt * 4); g.fhp[i] -= dt * us * .042 / (1 + them * .06);
        if (us > 0 && g.rnd() < dt * [.05, .075, .13][g.fk[i]] / MANY / (1 + us * .06)) { // he cuts somebody down
          let v = -1, vd = 9; for (let k = (i * 31) % MEN, q = 0; q < MEN; q++, k = (k + 1) % MEN) if (g.mhp[k] > 0 && g.mk[k] < 2) { const e = Math.abs(g.ms[k] - g.fs[i]); if (e < vd) { vd = e; v = k; if (e < 3) break; } }
          if (v >= 0) { g.mhp[v] -= g.mk[v] ? .45 : 1; if (g.mhp[v] <= 0) g.events.push({ e: 'fall', s: g.ms[v] }); } }
        if (us < 1.2 || front[b] > 12) { g.fst[i] = IN; g.events.push({ e: 'break', s: g.fs[i] }); }
      }
      if (g.fhp[i] <= 0) { g.fst[i] = DEAD; g.fage[i] = 6; g.killed++; }
    }

    for (const q of g.guns) {
      q.wait -= dt;
      if (q.wait < 3 && !q.lit) { // The match is lit. They aim near their old hole, or at the thickest crowd they can see beside it.
        q.lit = 1; let best = q.s, bv = -1; for (let k = -9; k <= 9; k++) { const s = q.s + k * 7, v = near(here, bin(s)) + g.rnd() * 14; if (v > bv) { bv = v; best = s; } } q.aim = clamp(best, 14, L - 14); g.events.push({ e: 'match', s: q.aim, big: q.big });
      }
      if (q.wait <= 0) { shoot(g, q); q.lit = 0; q.wait = (q.big ? 23 : 16) * (1 - .3 * Math.min(1, n)) + g.rnd() * 5; }
    }
    if ((g.next -= dt) <= 0) wave(g);
    if (g.through >= 60 * MANY) { g.over = 1; g.events.push({ e: 'lost' }); }
    return g;
  }
  const touch = (g, on, s, out = 0) => { const h = g.hand; if (!on || !h.on || Math.abs(s - h.s) > 18) h.held = 0; h.on = on; h.s = clamp(s, 0, L); h.out = out; };
  return { make, step, touch, tall, bin, NIGHT, START, DAWN, L, BIN, NB, MARCH, CLIMB, TOP, IN, DEAD };
})();
if (typeof module !== 'undefined') module.exports = SIM;
