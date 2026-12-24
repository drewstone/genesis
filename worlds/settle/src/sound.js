/* Everything you hear is a recording: recorders, a bowed psaltery, a harp and a frame drum, a real river, rain, a flood, a skylark.
   See common/recordings/valley.json for who made them.

   The tune is "Sumer is icumen in", an English round written down in the middle of the 1200s,
   while this story was happening. A small town plays it on one recorder. As the town grows, a second, third
   and fourth voice join two bars apart, as the manuscript asks. The bass and the drum are my own plain ones. */
const VALE = Sounds.recordings(REC.valley);
function Sound() {
  let ctx = null, desk, mus, k, tune, amb = null, off = false, T = 0, cap = 0, on = false, bar = 0, nextBar = 0, voices = 0, lastCoin = 0, lastLark = -9, lastCrash = -9;
  const now = () => off ? T : ctx.currentTime, R = Math.random, some = n => R() * n | 0;
  // scale degrees over the tonic, with lengths in eighths; 0 is a rest
  const TUNE = [[8, 2, 7, 1, 6, 2, 7, 1], [8, 2, 8, 1, 7, 1, 6, 1, 5, 1], [3, 2, 3, 1, 4, 2, 2, 1], [3, 3, 0, 3], [1, 2, 3, 1, 2, 2, 4, 1], [3, 2, 3, 1, 2, 2, 1, 1], [3, 2, 5, 1, 6, 2, 6, 1], [5, 3, 0, 3], [8, 3, 6, 3], [8, 3, 0, 3], [5, 2, 3, 1, 4, 2, 2, 1], [3, 2, 5, 1, 4, 2, 3, 1], [1, 2, 3, 1, 2, 2, -1, 1], [1, 3, 0, 3], [3, 2, 3, 1, 2, 2, 4, 1], [5, 2, 5, 1, 6, 2, 7, 1], [8, 2, 7, 1, 6, 2, 7, 1], [8, 3, 0, 3], [5, 3, 6, 3], [5, 3, 4, 2, 3, 1], [1, 2, 3, 1, 4, 2, 2, 1], [3, 2, 5, 1, 4, 2, 5, 1], [3, 2, 5, 1, 2, 2, -1, 1], [1, 3, 0, 3]];
  const DEG = { '-1': -1, 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11, 8: 12, 9: 14 }, ROOT = 53, E8 = .215;
  const harp = (t, m, v, pan = 0, kit = k) => kit.note('harp', m, { t, v, pan, send: .35, out: .2 }), wind = (kind, t, m, v, secs, pan) => tune.note(kind, m, { t, v, secs, pan, in: .012, out: .09 });
  function build() {
    const c = ctx.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 3; c.attack.value = .012; c.release.value = .3; desk = Sounds.open(ctx, 1.1, .3); c.connect(desk.in);
    const room = Sounds.room(ctx, c, 1.6, .22, 5000); mus = ctx.createGain(); mus.gain.value = 0; mus.connect(c); mus.connect(room); k = VALE.kit(ctx, c, room); tune = VALE.kit(ctx, mus, null); amb = null;
  }
  const A = {
    ready: () => VALE.ready,
    // with `seconds`, time is stepped by the page and the whole sound can be rendered to a file. Wait for ready() first
    offline(seconds) { off = true; cap = seconds; T = lastCoin = 0; lastLark = lastCrash = -9; nextBar = .1; ctx = new OfflineAudioContext(2, seconds * 44100, 44100); build(); },
    async render() { return ctx.startRendering(); },
    wake() { if (off || ctx) { if (!off && ctx.state === 'suspended') ctx.resume(); return; } try { ctx = Sounds.context(); build(); } catch (e) { ctx = null; } },
    about: () => ctx && { state: ctx.state, rate: ctx.sampleRate },
    start() { on = true; bar = 0; if (ctx) nextBar = now() + .6; },
    state(s) {
      if (off) T += s.dt; if (!ctx || (off && T > cap - 3)) return; desk.frame(); if (!k.on) return; const t = now(), set = (p, v, d) => p.setTargetAtTime(v, t, d || .4);
      if (!amb) { amb = {}; for (const n of ['wind', 'river', 'rain', 'flood', 'people']) amb[n] = k.loop(n); }
      set(amb.wind.gain, .16 + .5 * s.storm + .05 * Math.sin(t * .4)); set(amb.river.gain, .03 + .1 * s.close + .3 * Math.min(1, s.level)); set(amb.rain.gain, 1.1 * Math.max(0, s.storm - .3)); set(amb.flood.gain, Math.min(1, s.level * .6)); set(amb.people.gain, .3 * Math.min(1, s.people / 2000) * (.6 + s.close));
      set(mus.gain, on && s.mode !== 'title' ? 1 - .44 * s.storm - .6 * s.sick : 0, .8);
      if (s.storm < .35 && s.day < .85 && t - lastLark > 15 && R() < s.dt * .12) { lastLark = t; k.play('lark', { t, v: .09 + .09 * s.close, pan: R() * 1.2 - .6, rate: .97 + R() * .06, send: .4 }); }
      if (!on) return; const want = s.mode === 'title' ? 0 : s.people < 25 ? 0 : s.people < 420 ? 1 : s.people < 1050 ? 2 : s.people < 2000 ? 3 : 4; if (nextBar < t) nextBar = t + .05; // after a pause the tune goes on from here, and never plays what it missed all at once
     
      while (nextBar < t + .3) {
        if (bar % 2 === 0) voices = Math.max(want ? 1 : 0, voices + Math.sign(want - voices));
        for (let v = 0; v < voices; v++) {
          const b = bar - v * 2; if (b < 0) continue; const row = TUNE[b % 24]; let q = nextBar;
          for (let i = 0; i < row.length; i += 2) {
            const len = row[i + 1] * E8, at = q + .012 + (R() - .5) * .014, m = ROOT + 12 + DEG[row[i]], u = (.9 + R() * .2) * (i ? 1 : 1.12);
            if (row[i]) { if (v === 0) wind('alto', at, m, .25 * u, len * .93, -.35); else if (v === 1) wind('tenor', at, m, .22 * u, len * .95, .35); else if (v === 2) wind('psaltery', at, m + 12, .11 * u, len * .98 + .15, 0); else harp(at, m, .26 * u, .15, tune); } q += len;
          }
        }
        if (voices > 1) { harp(nextBar + .01, ROOT, .36, 0, tune); harp(nextBar + 3 * E8 + .01, ROOT + 2, .3, 0, tune); }
        if (voices > 2) for (const [i, n, v] of [[0, 'drum', .4], [3, 'soft', .25], [5, 'tap', .16]]) if (i < 5 || bar % 2) tune.play(n, { t: nextBar + i * E8 + .01, v: v * (.88 + R() * .2), pan: -.1 });
        if (!voices && want === 0 && bar % 4 === 0 && s.mode !== 'end') harp(nextBar, ROOT + [0, 7, 12, 14][some(4)], .24, 0, tune); nextBar += 6 * E8; bar++;
      }
    },
    pluck(n) { if (ctx) harp(now(), ROOT + 12 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][clamp(n | 0, 0, 10)], .34); },
    turn(w) { if (!ctx) return; const t = now(), S = [0, 4, 7, 12, 16, 19, 24], n = clamp(2 + (w / 4 | 0), 3, 7); for (let i = 0; i < n; i++) harp(t + i * .075, ROOT + 12 + S[i], .34, i * .1 - .3); },
    lose() { if (ctx) [7, 3, 0].forEach((s, i) => harp(now() + i * .16, ROOT + s, .36)); },
    hammer(v) { if (ctx) for (let i = 0; i < 4; i++) k.play('hammer' + some(4), { t: now() + i * .19 + R() * .03, v: .42 * v * (.8 + R() * .3), rate: .92 + R() * .16, send: .3 }); },
    dig() { if (ctx) for (let i = 0; i < 2; i++) k.play('dig' + some(3), { t: now() + i * .6, v: .4, rate: .92 + R() * .16, send: .2 }); },
    coin() { if (!ctx) return; const t = now(); if (t - lastCoin < .22) return; lastCoin = t; k.play('coin', { t, v: .07 + R() * .04, rate: .92 + R() * .2, pan: R() * .8 - .4, len: .5, out: .2, send: .2 }); },
    // the bigger the town, the lower its bell and the more it rings
    bell(n) { if (ctx) for (let i = 0; i <= n; i++) k.play('bell', { t: now() + i * .9, v: .34, rate: [1.35, 1.15, 1, .85][n] || 1, send: .8 }); },
    toll() { if (ctx) for (let i = 0; i < 4; i++) k.play('bell', { t: now() + i * 1.9, v: .5, rate: .58, send: .9 }); },
    drum() { if (ctx) [0, .26, .39].forEach((d, i) => k.play(i ? 'soft' : 'drum', { t: now() + d, v: .6 - i * .12, send: .3 })); },
    flood(p) { if (ctx) k.play('flood', { t: now(), v: Math.min(1, .7 + p * .2), len: 7.5, in: 2.4, out: 2.6, rate: .8, send: .2 }); },
    // two bridges can go in the same moment: the second a little later, lower and softer
    crash() { if (!ctx) return; const t = now(), again = t - lastCrash < 1.5, q = t + (again ? .3 + R() * .3 : 0), rate = (again ? .82 : .98) + R() * .08, v = again ? .6 : 1; lastCrash = t; k.play('crack', { t: q, v: .5 * v, rate, send: .3 }); k.play('stones', { t: q + .2, v: .45 * v, rate, send: .3 }); },
    end(e) { if (!ctx) return; const t = now(); on = false; if (e === 'won') { [0, 4, 7, 12, 16].forEach((s, i) => harp(t + i * .14, ROOT + s + 12, .36, i * .2 - .4)); A.bell(3); } else [12, 8, 7, 3, 0].forEach((s, i) => harp(t + i * .28, ROOT + s, .36)); }
  };
  return A;
}
