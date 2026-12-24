// Hands that play the game. They ask one question of the design: does the decision matter?
//   node making/bot.js <idle|allin|quick|stay|judge|burn|guard|door|new...> [seeds] [bees]
// allin  always gathers the biggest crowd, and never leaves a hornet half-cooked
// quick  always goes with the fewest that can hold her, and never leaves
// stay   sizes the crowd to the danger, but never leaves
// judge  sizes the crowd to the danger, and leaves a big hot ball when someone else is worse
// burn   the same as judge, but never eases off before 50
// new    a first-timer: slow to notice, slow to move, rubs half as hard, goes too early
// guard  judge, and in the quiet gathers bees where the next one is about to land, and leaves them there
// door   judge, and in the quiet always leaves its guards beside the way in
// newguard, newdoor, newjudge, newburn  the first-timer's clumsy hand, following the same plans
// A hand has a top speed, needs a moment to notice things, and cannot be in two places.
function Hand(style, seed) {
  let u = 6, v = -6, on = false, mode = 'pick', id = 0, t = 0, mt = 0, lag = 0, spot = null, air = 0, posted = new Set(); const slow = style.startsWith('new'); if (slow) style = style.slice(3) || 'stay'; const door = style == 'door', guards = door || style == 'guard'; if (guards) style = slow ? 'stay' : 'judge'; // guards on top of what each hand does best
  const go = m => { mode = m; mt = 0; if (slow) lag = .7; if (m == 'gather') spot = null }; return (S, dt) => {
    t += dt; mt += dt; lag -= dt; let tu = u, tv = v, sp = 60; const f = S.fingers[0] || (S.fingers[0] = { u, v, on: false }), O = S.hole; if (style == 'idle') { f.on = false; return f }
    const live = S.hornets.filter(h => (h.st == 'walk' || h.st == 'mark') && h.t > .3), dn = h => Math.hypot(h.u - O.u, h.v - O.v); let h = live.find(h => h.id == id);
    const need = h => 105 * h.s * h.s, held = h => h.n > h.pinN; const urgency = h => held(h) ? 3 - h.T * .05 + (h.idle > 3 ? 2 : 0) : h.kind == 'scout' ? (h.st == 'mark' ? 9 : 6) : h.grub ? 11 : h.kind == 'raider' ? 10 - dn(h) * .45 : 5.5;
    const others = live.filter(o => o != h), free = others.filter(o => !held(o)).length + S.hornets.filter(h => h.st == 'in').length; const want = h => style == 'allin' ? 235 : style == 'quick' ? need(h) : slow ? 80 : Math.min(235, Math.max(need(h), free ? 185 : 135));
    if (!h) { h = live.sort((a, b) => urgency(b) - urgency(a))[0]; id = h ? h.id : 0; if (h) { go(held(h) ? 'work' : 'gather'); lag = .18 } }
    if (h && (style == 'judge' || style == 'burn') && mode == 'work' && lag < 0) { const o = others.filter(o => !held(o)).sort((a, b) => urgency(b) - urgency(a))[0]; const left = (h.need - h.dose) / 4 + Math.max(0, 46.5 - h.T) / 4.5, soon = o ? (o.kind == 'scout' ? 5 + (o.st == 'mark' ? -4 : dn(o) / 3) : o.kind == 'raider' ? 1 + dn(o) / 3 : 6) : 99; if (o && h.n > 172 && left > 1 && soon < left + 2) { id = o.id; h = o; go('gather'); lag = .2 } }
    const next = guards && (!h || held(h) && h.n > 172 && h.idle < 9 && mode != 'work') ? S.hornets.find(h => (h.st == 'hover' || h.st == 'in') && !posted.has(h.id)) : null;
    if (!h && next) { // in the quiet: gather where she will come down, and leave them there just before she does
      if (air != next.id) { air = next.id; mt = 0; if (slow) lag = .7 } const x = door ? O.u + (next.tu > O.u ? 4 : -4) : next.tu * .85 + O.u * .15, y = door ? O.v : next.tv * .85 + O.v * .15; tu = x; tv = y; sp = 85; if (Math.hypot(x - u, y - v) < 1) on = true; if (on && ((f.n || 0) >= 225 || next.st == 'in' && next.t > .5)) { on = false; posted.add(next.id) }
    } else if (!h) { on = false; tu = O.u + 5; tv = O.v - 3 }
    else if (mode == 'gather') { // stand off behind her, between the nest and trouble, and hold still until there are enough
      if (!spot || spot.id != h.id || (!on && mt > .5)) { let best = -1e9; for (let k = 0; k < 16; k++) for (const r of [6, 8]) { const a = k / 16 * Math.PI * 2, x = h.u + Math.cos(a) * r, y = h.v + Math.sin(a) * r; if (Math.abs(x) > S.W - 1 || Math.abs(y) > S.H - 1) continue; let q = -Math.max(0, Math.hypot(x - O.u, y - O.v) - 7) * .9 - Math.cos(a - h.a) * 1.6 - Math.hypot(x - u, y - v) * .12; for (const o of live) if (o != h) q -= Math.max(0, 7.5 - Math.hypot(x - o.u, y - o.v)) * 2; if (q > best) { best = q; spot = { x, y, id: h.id } } } mt = Math.max(mt, .01) }
      const there = Math.hypot(spot.x - u, spot.y - v) < 1.2, carry = (f.n || 0) > 60; if (!there) { tu = spot.x; tv = spot.y; sp = 85; if (!carry) on = false } else on = true; if (held(h)) go('work'); else if (on && (f.n || 0) >= want(h) || mt > 4.5) go('throw')
    } else if (mode == 'throw') { on = true; tu = h.u; tv = h.v; sp = 46; if (held(h) && mt > .25) go('work'); else if (mt > 1.6) go('gather') }
    else { on = true; const hot = h.T > (style == 'burn' ? 99 : 47.6); const w = slow ? 13 : 30; tu = h.u + (hot ? 0 : Math.sin(t * w) * 1.9); tv = h.v + (hot ? 0 : Math.cos(t * w) * .7); sp = Math.hypot(u - h.u, v - h.v) > 4 ? 70 : 130; if (!held(h) && mt > .4) go('gather') }
    const dx = tu - u, dy = tv - v, d = Math.hypot(dx, dy), m = lag > 0 ? 0 : Math.min(d, sp * dt * (slow ? .5 : 1)); if (d > 1e-6) { u += dx / d * m; v += dy / d * m } u = Math.max(-S.W, Math.min(S.W, u)); v = Math.max(-S.H, Math.min(S.H, v)); f.u = u; f.v = v; f.on = on; f.mode = mode; return f
  }
}
if (typeof module != 'undefined') module.exports = { Hand };
if (typeof require != 'undefined' && typeof process != 'undefined' && require.main === module) {
  const { Sim } = require('../src/sim.js'); const [style = 'judge', seeds = '1', N = '1391'] = process.argv.slice(2); const all = []; const w = Date.now(); let gt = 0;
  for (const seed of seeds.split(',')) {
    const S = Sim({ N: +N, W: 19, H: 12.2, seed: +seed, hole: { u: -3, v: 1, a: 1.9, b: 4.3 } }), hand = Hand(style, +seed); S.start(); let t = 0; const log = []; while (t < 420 && S.phase != 'lost' && S.phase != 'won') { hand(S, 1 / 60); S.step(1 / 60); t += 1 / 60; for (const e of S.ev) if (e.k == 'day') log.push(`${S.alive}b/${S.grubs}g`); else if (e.k == 'cooked' && S.cooked < 4) log.push(`(kill at ${t.toFixed(0)}s, ${e.T.toFixed(0)}°)`); S.ev.length = 0 } gt += t;
    all.push(`${style.padEnd(6)} s${seed} ${S.phase.padEnd(4)} day ${S.day} ${t.toFixed(0)}s cooked ${S.cooked} bees ${S.alive} grubs ${S.grubs} | jaws ${S.why.jaws} thrown ${S.why.thrown} heat ${S.why.heat} | ${log.join(' ')}`)
  } console.log(all.join('\n') + `\n  ${((Date.now() - w) / gt).toFixed(0)} ms per game second`)
}
