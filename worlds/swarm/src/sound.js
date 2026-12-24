// Everything you hear, from recordings: a hornet, a swarm, a davul, a harp, a bell. See common/recordings/bees.json for who made them.
// frame() takes a small summary of the moment, so a film can be scored afterwards from a log with the same code.
Sound.sample = S => ({
  p: S.phase, day: S.day, raid: S.hornets.some(h => h.st == 'inside') ? 1 : S.hornets.some(h => h.grub && h.st == 'walk') ? .5 : 0, held: S.fingers.reduce((a, f) => a + (f.on ? f.n || 0 : 0), 0), grow: S.fingers.some(f => f.on && !f.work && f.sp < 16 && f.scent > .1) ? 1 : 0, balls: S.hornets.reduce((a, h) => a + h.n, 0),
  h: S.hornets.filter(h => h.st != 'dead' && h.st != 'inside').map(h => ({ i: h.id, x: +clamp(h.u / S.W, -1, 1).toFixed(2), z: +h.z.toFixed(1), w: +h.wing.toFixed(2), s: h.s, n: h.n, g: h.n >= h.pinN ? +(1 - h.idle / RULE.hold(h.n)).toFixed(2) : -1, st: h.st })),
  k: (h => h ? { x: +clamp(h.u / S.W, -1, 1).toFixed(2), T: +h.T.toFixed(1), sh: +h.sh.toFixed(2), n: h.n } : null)(S.fingers.map(f => f.on && f.work).find(Boolean) || null)
});
const NEST = Sounds.recordings(REC.bees);
Sound.SC = [50, 51, 55, 57, 58, 62, 63, 67];
function Sound(given) {
  const ctx = given || Sounds.context(), live = !given, R = rng(3), some = n => R() * n | 0; let clock = 0; const now = () => live ? ctx.currentTime : clock, set = (p, v, k = .06) => p.setTargetAtTime(v, now(), k);
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 3; lim.attack.value = .012; lim.release.value = .3; const desk = Sounds.open(ctx, 1.25, .25); lim.connect(desk.in);
  const room = Sounds.room(ctx, lim, 1.3, .2, 3200), F = (type, f, to = lim) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = .6; b.connect(to); return b }, k = NEST.kit(ctx, lim, room);
  const say = (name, v, x = 0, o = {}) => k.play(name, { t: now(), v, pan: x, send: .3, ...o }), harp = (m, v, x = 0, t = now()) => k.note('harp', m, { t, v, pan: x, send: .5 }), drum = (v, rate = 1, x = 0, t = now()) => say('davul', v * .7, x, { t, rate, send: .35 });

  // ---- what goes on all the time, begun once the recordings are ready
  let nest = null; const V = []; const begin = () => {
    const f = F('lowpass', 1800), h = NEST.kit(ctx, f, null), hp = F('highpass', 170), b = NEST.kit(ctx, hp, room); nest = { f, hive: h.loop('hive'), held: h.loop('hive', { rate: 1.3, from: 4 }), hp, ball: [b.loop('hive', { from: 2, send: .15 }), b.loop('hive', { from: 7.5, send: .15 })], under: NEST.kit(ctx, F('lowpass', 1100), null).loop('hornet') };
    for (let i = 0; i < 5; i++) { const f = F('lowpass', 700); V.push({ f, w: NEST.kit(ctx, f, room).loop('hornet', { from: i * 1.1, send: .12 }), id: 0 }) }
  };

  // ---- a davul that follows the danger, and a few harp notes over it
  const SC = Sound.SC; let beat = 0, nb = .6, tick = 0, ring = 0, raid = 0, thump = 0, tear = 0, line = 3; function music(m) {
    const T = now(), loose = m.h.filter(h => h.st != 'leave' && h.g < 0).length, threat = m.h.length, spb = 60 / (threat > 2 ? 112 : threat ? 100 : 84) / 2; while (nb < T + .12) {
      const t = Math.max(T, nb), b = beat % 16; if (m.p == 'day' && threat) { if (b == 0) drum(.6, .95, -.1, t); if (b == 10 || (threat > 1 && b == 6)) drum(.38, 1.1, .12, t); if (threat > 2 && b % 2 == 1 && R() < .5) drum(.14, 1.5, .3, t); if (loose > 1 && b % 4 == 2) drum(.2, 1.3, -.3, t); if ((b == 4 || b == 13) && R() < .55) { line = clamp(line + (R() * 5 | 0) - 2, 0, 7); harp(SC[line], .24, R() - .5, t); if (R() < .3) harp(SC[clamp(line + 2, 0, 7)], .15, R() - .5, t + spb * .5) } }
      else if (m.p == 'day' || m.p == 'wait' || m.p == 'dusk') { if ((b == 0 || b == 9) && R() < .5) { line = clamp(line + (R() * 3 | 0) - 1, 0, 7); harp(SC[line] - (R() < .3 ? 12 : 0), .2, R() - .5, t) } } beat++; nb = t + spb
    }
  }
  return {
    ctx, ready: NEST.ready, awake: desk.frame, at(t) { clock = t },
    event(e, x) {
      const t = now(), u = clamp((e.u || 0) / 19, -1, 1); switch (e.k) {
        case 'land': say('land', .5, u); say('kick', .35, u); break;
        // her struggle inside the ball
        case 'heave': say('kick', .3 + e.w * .3, u, { rate: .92 + R() * .16 }); break;
        // jaws at work on a caught bee
        case 'catch': for (let i = 0; i < 3; i++) say('bite' + some(4), .26 - i * .05, u, { t: t + .08 + i * .22 + R() * .06, rate: 1.1 + R() * .3 }); break;
        case 'shake': say('hive', .6, u, { from: 3, len: .5, rate: 1.35, in: .06, out: .2 }); break;
        case 'cooked': say('kill', .8, u); [48, 56, 60, 64, 68].forEach((m, i) => harp(m, .34, -.3 + .15 * i, t + .23 + [0, .06, .12, .19, .27][i])); break;
        // one is on her way, still far off; and a scout has begun to scratch her mark into the bark
        case 'come': say('hornet', .22, u, { rate: .88, len: 1.8, in: .9, out: .7, send: .8 }); break; case 'marking': for (let i = 0; i < 3; i++) say('bite' + some(4), .16 + i * .05, u, { t: t + i * .24, rate: .7 + R() * .15 }); break;
        // a scout marks the nest: two strings a half step apart. She has told the others: three of them, far off
        case 'mark': harp(50, .3, u); harp(51, .26, u, t + .05); break; case 'told': [0, .3, .6].forEach((d, i) => say('hornet', .3, i - 1, { t: t + d, rate: .8 + i * .09, len: 1.1, in: .4, out: .6, send: .8 })); break;
        // she is in
        case 'enter': drum(1.1, .7); say('kill', .5, 0, { rate: .8 }); harp(38, .4, -.2, t + .04); harp(39, .36, .2, t + .06); break;
        case 'grab': for (let i = 0; i < 4; i++) say('bite' + some(4), .4, u, { t: t + i * .07 }); harp(70, .28, u, t + .1); harp(71, .24, u, t + .1); break;
        case 'grub': drum(.8, .7); harp(63, .36); harp(58, .36, 0, t + .32); harp(55, .38, 0, t + .68); harp(43, .4, 0, t + .7); break;
        case 'saved': [62, 66, 69, 74].forEach((m, i) => harp(m, .36, u * .5, t + i * .08)); break; case 'home': harp(74, .26); harp(69, .24, 0, t + .1); break;
        // your scent stays; and the guards go: a rush of wings
        case 'post': harp(55, .18, u); harp(62, .16, u, t + .07); break; case 'guard': say('hive', .7, u, { from: 6, len: .9, rate: 1.6, in: .08, out: .4 }); drum(.35, 1.2, u); break;
        case 'dive': say('hornet', .45, u, { from: 1, len: .9, rate: .95, in: .35, out: .35 }); break;
        case 'day': say('bell', .3, 0, { send: .8 }); break; case 'dusk': say('bell', .26, 0, { rate: .75, send: .8 }); harp(57, .26, -.3, t + .7); harp(58, .22, .1, t + 1.3); harp(50, .3, 0, t + 2); break;
        case 'lost': say('bell', .4, 0, { rate: .5, send: .8 }); harp(38, .36, 0, t + .4); break; case 'won': [50, 57, 62, 66, 69].forEach((m, i) => harp(m, .4, i * .2 - .4, t + i * .16)); say('bell', .3, 0, { t: t + .9, send: .8 }); break
      }
    },
    frame(m, t) {
      if (live) t = ctx.currentTime; else clock = t; if (!k.on) return; if (!nest) begin(); const calm = m.p == 'dusk' || m.p == 'won', busy = clamp((m.held + m.balls * .7) / 320, 0, 1); raid += ((m.raid || 0) - raid) * .12;
      // while she is inside, the whole nest screams, a heart beats, and you can hear her tearing at the comb
      set(nest.hive.gain, (calm ? .22 : .32) + raid * .6, raid > .1 ? .08 : .4); set(nest.held.gain, busy * .5 + raid * .5, .12); set(nest.f.frequency, 1800 + busy * 3600 + raid * 2600, .15); set(nest.hive.rate, 1 + raid * .2, .15); set(nest.held.rate, 1.3 + raid * .25, .15);
      if (m.raid && t > thump) { thump = t + .52; drum(.7, .8, 0, t); drum(.42, .75, 0, t + .17) } if (m.raid == 1 && t > tear) { tear = t + .2 + R() * .3; say('bite' + some(4), .4, R() * .4 - .2, { t, rate: .8 + R() * .3 }) }
      // far away she is dull as well as quiet; down on the bark she idles; under the bees she is muffled
      for (const v of V) if (v.id && !m.h.some(h => h.i == v.id)) { v.id = 0; set(v.w.gain, 0, .12) } for (const h of m.h) { let v = V.find(v => v.id == h.i); if (!v) { v = V.find(v => !v.id); if (!v) continue; v.id = h.i } const near = 1 / (1 + Math.max(0, h.z) * .07), fly = h.st == 'in' || h.st == 'leave'; set(v.w.pan, h.x * .85, .05); set(v.w.rate, (fly ? 1 + (1 - near) * .08 : h.n > 40 ? 1.25 : .82 + h.w * .1) / Math.sqrt(h.s), .08); set(v.f.frequency, fly ? 500 + 6000 * near * near : h.n > 40 ? 900 : 2600, .08); set(v.w.gain, (fly ? .8 * near : h.n > 40 ? .22 : .24 + h.w * .2) * Math.sqrt(h.s), .06) }
      // the ball under your hand: hotter is higher. In the narrow band where she dies a harp keeps ringing; past it the harp stops and the bees shriek
      const q = m.k, ball = nest.ball; if (q && q.n > 20) { const heat = clamp((q.T - 24) / 21, 0, 1), over = clamp((q.T - 49.3) / 1.6, 0, 1), good = q.T > 44.4 && over < .5, r = 1 + heat * .55 + over * .35, g = .26 + clamp(q.sh, 0, 1) * .4 + over * .2; ball.forEach((b, i) => { set(b.rate, r * (i ? 1.02 + over * .05 : 1), .08); set(b.gain, g * (i ? .8 : 1), .06); set(b.pan, q.x * .7, .05) }); set(nest.hp.frequency, 170 + heat * 330, .1); set(nest.under.gain, .5 * (1 - heat * .7), .1); set(nest.under.pan, q.x * .7, .05); if (good && t > ring) { ring = t + .42; harp([64, 68, 72, 68][beat % 4], .2, q.x * .6, t) } } else { for (const b of ball) set(b.gain, 0, .12); set(nest.under.gain, 0, .1) }
      // a ball you left behind knocks as it loosens, faster and faster
      const g = m.h.filter(h => h.g >= 0 && h.g < .5 && !(q && Math.abs(q.x - h.x) < .02)).sort((a, b) => a.g - b.g)[0]; if (g && t > tick) { say('land', .5 * (1 - g.g), g.x * .9, { t, rate: 1.3 + (1 - g.g) * .4, len: .3 }); tick = t + .14 + Math.max(0, g.g) * .9 } music(m)
    }
  }
}
