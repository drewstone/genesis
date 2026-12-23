// Hands that play the game, so a long run can be checked in seconds and filmed the same way every time.
// node making/bot.js <idle|frantic|trickle|masher|careful> [seed] [seconds]
// A hand moves like a hand: it has a top speed and it needs a moment to notice things.
function Hand(style, seed) {
  let u = 6, v = -6, on = false, mode = 'rest', t = 0, id = 0, see = 0, tired = 0;
  return (S, dt) => {
    t += dt; let tu = u, tv = v, sp = 55; const f = S.fingers[0] || (S.fingers[0] = { u, v });
    const live = S.hornets.filter(h => (h.st == 'walk' || h.st == 'mark') && h.t > .35);
    if (style == 'idle') { on = false } else if (style == 'frantic') { on = true; tu = Math.sin(t * 5.1) * S.W * .8; tv = Math.cos(t * 4.3) * S.H * .8; sp = 140 }
    else {
      on = true; let h = live.find(h => h.id == id);
      const cost = h => Math.hypot(h.u - S.hole.u, h.v - S.hole.v) + (h.n > 60 ? -6 : 0) + (h.scout && h.st == 'mark' ? -20 : 0);
      const boil = style == 'masher' ? 99 : 48.2;
      if (h && h.n > 60 && live.length > 1 && (h.T > 47 || mode == 'rest')) { const o = live.filter(o => o != h && o.dose < 2.4).sort((a, b) => cost(a) - cost(b))[0]; if (o && h.T > 46.2) { h = o; id = o.id; mode = 'gather'; see = 0 } }
      if (!h) { h = live.sort((a, b) => cost(a) - cost(b))[0]; id = h ? h.id : 0; mode = 'gather'; see = 0 }
      if (!h) { const o = S.hole; tu = o.u + Math.cos(t * 1.1) * 5; tv = o.v - 2 + Math.sin(t * 1.1) * 4; sp = 25 }
      else if (h.n > (style == 'trickle' ? 12 : 85) || (mode == 'rub' && h.n > 45)) { mode = 'rub'; const go = h.T < boil && !(h.T > 47.4 && style == 'careful'); tu = h.u + (go ? Math.sin(t * 30) * 1.9 : 0); tv = h.v + (go ? Math.cos(t * 30) * .7 : 0); sp = 130 }
      else if (style == 'trickle') { tu = h.u; tv = h.v }
      else { see += dt; const back = h.a + Math.PI + .5, near = see < .75; const d = near ? 6.2 : 0; tu = h.u + Math.cos(back) * d; tv = h.v + Math.sin(back) * d; sp = near ? 60 : 45; if (see > 2.1) see = 0; mode = 'gather' }
    }
    const dx = tu - u, dy = tv - v, d = Math.hypot(dx, dy), m = Math.min(d, sp * dt); if (d > 1e-6) { u += dx / d * m; v += dy / d * m }
    u = Math.max(-S.W, Math.min(S.W, u)); v = Math.max(-S.H, Math.min(S.H, v)); f.u = u; f.v = v; f.on = on; return f
  }
}
if (typeof module != 'undefined') module.exports = { Hand };
if (typeof require != 'undefined' && require.main === module) {
  const { Sim } = require('../src/sim.js'); const [style = 'careful', seed = '1', secs = '400'] = process.argv.slice(2);
  const S = Sim({ N: 1400, W: 19, H: 12.5, seed: +seed, hole: { u: -3, v: 1, a: 1.9, b: 4.3 } }), hand = Hand(style, +seed); S.start(); const log = []; let t = 0, first = 0;
  const w = Date.now(); while (t < +secs && S.phase != 'lost' && S.phase != 'won') { hand(S, 1 / 60); S.step(1 / 60); t += 1 / 60; for (const e of S.ev) { if (e.k == 'cooked' && !first) first = t; if (e.k == 'day') log.push(`d${e.d}@${t.toFixed(0)}s bees ${S.alive} grubs ${S.grubs}`) } S.ev.length = 0 }
  console.log(style.padEnd(8), `seed ${seed}`, S.phase.padEnd(5), `day ${S.day}`, `${t.toFixed(0)}s`, `cooked ${S.cooked}`, `bees ${S.alive}/1400`, `grubs ${S.grubs}/10`, `first kill ${first.toFixed(1)}s`, '|', log.join(', '), '|', ((Date.now() - w) / t).toFixed(1), 'ms per game second')
}
