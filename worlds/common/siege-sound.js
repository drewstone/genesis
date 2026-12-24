// The night of the siege, from recordings of the real things. Both siege games use it. Silent until the first press.
const NIGHT = Sounds.recordings(REC.siege);
function makeSound(offline = null) {
  let c = offline, desk, k, on = false, crowd, drums, wave = -1, last = {}; const R = Math.random, some = n => R() * n | 0;
  // Many small things at once turn into crackle. Let one through, then leave a gap.
  const free = (what, gap) => { const t = c.currentTime; if (t < (last[what] || 0)) return false; last[what] = t + gap * (.8 + R() * .5); return true; };
  const start = () => {
    if (on) { c.resume && c.resume(); return; } try { c = c || Sounds.context(); } catch { return; } on = true;
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 3; lim.attack.value = .012; lim.release.value = .3; desk = Sounds.open(c, 1.9, .2); lim.connect(desk.in); k = NIGHT.kit(c, lim, Sounds.room(c, lim, 2.2, .22, 3000));
  };
  // twice the powder, the same gun: lower and longer. The stones land a moment after the blow
  const api = {
    start, get on() { return on; },
    gun(pan, big) { if (on) k.play(big ? 'great' : 'gun', { v: big ? .4 : .3, pan, rate: .97 + R() * .06, send: .1 }); },
    crash(pan, big) { if (on) k.play('wall' + some(2), { t: c.currentTime + (big ? .45 : .3), v: big ? .27 : .17, pan, rate: big ? .85 : 1.1, send: .25 }); },
    pop(pan) { if (on) k.play('gun', { v: .22, pan, rate: 1.45 + R() * .2, len: 2.2, out: 1, send: .2 }); },
    twang(pan) { if (on && free('twang', .1)) k.play('bow', { v: .3, pan, rate: .95 + R() * .15, send: .2 }); },
    burn(pan) { if (on) k.play('burn', { v: .45, pan, send: .15 }); },
    match(pan) { if (on) k.play('burn', { v: .12, pan, rate: 1.7, from: .5, len: 1.3, in: .3, out: .7, send: .2 }); },
    dig(pan) { if (on) for (let i = 0; i < 2; i++) k.play('dig' + some(3), { t: c.currentTime + i * .55, v: .34, pan, rate: .92 + R() * .16, send: .15 }); },
    steel(pan, v) { if (on && free('steel', .13)) k.play('steel' + some(6), { t: c.currentTime + R() * .04, v: v * .2, pan, rate: .82 + R() * .3, send: .45 }); },
    step(pan, v) { if (on && free('step', .7)) k.play('step' + some(3), { v: .3 * v, pan, rate: .93 + R() * .14, send: .15 }); },
    cry(pan, v = 1) { if (on && free('cry', .5)) k.play('cry' + some(3), { v: .16 * v, pan, rate: .86 + R() * .24, send: .8 }); },
    bell(p = 1) { if (on && (free('bell', .8) || p !== 1)) k.play('bell', { v: .42, pan: .25, rate: p * .8, send: .8 }); },
    // The crowd swells where the fighting is. The davul begins with the first wave, and plays harder and a little faster for the next two.
    tick(dt, s) {
      if (!on) return; desk.frame(); const t = c.currentTime; if (!k.on) return;
      crowd = crowd || k.loop('crowd', { rate: .92 }); crowd.gain.setTargetAtTime(.05 + .75 * s.fight, t, .35); crowd.pan.setTargetAtTime(s.pan * .7, t, .4);
      if (s.wave >= 0 && !drums) drums = k.loop('davul', { send: .12 }); else if (s.wave < 0 && drums) { drums.stop(.8); drums = null; }
      if (drums) { drums.gain.setTargetAtTime(s.drum * [.4, .48, .56][s.wave], t, .25); if (wave !== s.wave) drums.rate.setTargetAtTime([1, 1.06, 1.13][s.wave], t, .8); } wave = s.wave;
    },
  };
  return api;
}
