// Everything you hear. One recording (a real swarm) and the rest is made here.
// frame() takes a small summary of the moment, so a film can be scored afterwards from a log with the same code.
Sound.sample = S => ({
  p: S.phase, day: S.day, raid: S.hornets.some(h => h.st == 'inside') ? 1 : S.hornets.some(h => h.grub && h.st == 'walk') ? .5 : 0, held: S.fingers.reduce((a, f) => a + (f.on ? f.n || 0 : 0), 0), grow: S.fingers.some(f => f.on && !f.work && f.sp < 16 && f.scent > .1) ? 1 : 0, balls: S.hornets.reduce((a, h) => a + h.n, 0),
  h: S.hornets.filter(h => h.st != 'dead' && h.st != 'inside').map(h => ({ i: h.id, x: +clamp(h.u / S.W, -1, 1).toFixed(2), z: +h.z.toFixed(1), w: +h.wing.toFixed(2), s: h.s, n: h.n, g: h.n >= h.pinN ? +(1 - h.idle / RULE.hold(h.n)).toFixed(2) : -1, st: h.st })),
  k: (h => h ? { x: +clamp(h.u / S.W, -1, 1).toFixed(2), T: +h.T.toFixed(1), sh: +h.sh.toFixed(2), n: h.n } : null)(S.fingers.map(f => f.on && f.work).find(Boolean) || null)
});
// the slow parts, made once while the page loads: noise, the echo of the wood, plucked strings and the decoded hive
Sound.SC = [146.83, 155.56, 196, 220, 233.08, 293.66, 311.13, 392];
Sound.make = () => {
  if (Sound.bank) return Sound.bank; const sr = 44100, R = rng(3), O = window.OfflineAudioContext || window.webkitOfflineAudioContext, c0 = new O(1, 1, sr), buf = (s, f) => { const b = c0.createBuffer(1, Math.ceil(s * sr), sr), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = f(i / sr, i); return b }; const noise = buf(2, () => R() * 2 - 1);
  // a wood in still air: short, dark, wide
  // it has to be made at the speakers' own rate: every other buffer is converted for us, an echo is refused
  const ir = (c, rate = c.sampleRate) => { const b = c.createBuffer(2, Math.ceil(rate * 1.7), rate), R = rng(5), step = 44100 / rate; for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0; for (let i = 0; i < d.length; i++) { const t = i / rate, a = Math.exp(-t * 4.2) * (t < .012 ? t / .012 : 1), k = (.55 * Math.exp(-t * 3) + .05) * step; l += ((R() * 2 - 1) - l) * k; d[i] = l * a * 1.6 } } return b };
  const strings = {}, string = f => { const key = Math.round(f); if (!strings[key]) { const n = Math.round(sr / f), l = new Float32Array(n); let p = 0; for (let i = 0; i < n; i++) { p += ((R() * 2 - 1) - p) * .62; l[i] = p } let k = 0, q = 0; strings[key] = buf(1.9, () => { const a = l[k], b = l[(k + 1) % n]; l[k] = (a * .52 + b * .48) * .9965; k = (k + 1) % n; q += (a - q) * .8; return q }) } return strings[key] }; for (const f of Sound.SC) { string(f); string(f / 2) } string(440); string(370);
  const hive = (async () => { if (!HIVE) return null; const s = atob(HIVE), a = new Uint8Array(s.length); for (let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i); return new Promise((ok, no) => { const q = c0.decodeAudioData(a.buffer, ok, no); if (q && q.catch) q.catch(no) }) })().catch(() => null);
  return Sound.bank = { noise, ir, string, hive }
};
function Sound(given) {
  const ctx = given || new (window.AudioContext || window.webkitAudioContext)(), live = !given, R = rng(3), bank = Sound.make(), noise = bank.noise; let clock = 0; const now = () => live ? ctx.currentTime : clock;
  const G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g }, F = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q || .7; if (to) b.connect(to); return b }, P = (x, to) => { const p = ctx.createStereoPanner ? ctx.createStereoPanner() : G(1); if (p.pan) p.pan.value = x || 0; p.connect(to); return p }, O = (type, f, to) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(); return o };
  const set = (p, v, k = .06) => p.setTargetAtTime(v, now(), k);
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -13; lim.ratio.value = 6; lim.attack.value = .004; lim.release.value = .18; const soft = ctx.createWaveShaper(); soft.curve = Float32Array.from({ length: 2049 }, (_, i) => { const x = i / 1024 - 1; return .94 * Math.tanh(x * 1.25) }); soft.connect(ctx.destination); const out = G(.62, soft); lim.connect(out); const bus = G(1, lim); // nothing leaves here louder than full scale
  const wet = ctx.createConvolver(); wet.buffer = bank.ir(ctx); wet.connect(G(.55, bus)); const send = G(1, wet);

  // ---- the hive
  const hiveF = F('lowpass', 900, .5, bus), hiveA = G(0, hiveF), hiveB = G(0, F('highpass', 260, .5, hiveF)); const hs = G(0, bus), hiss = F('bandpass', 5200, .9, hs); { const n = ctx.createBufferSource(); n.buffer = noise; n.loop = true; n.connect(hiss); n.start() } const trem = O('sine', 7.5, G(0, hs.gain));
  const srcs = []; let raid = 0, thump = 0, tear = 0; const ready = (async () => { const b = await bank.hive; if (!b) return; for (const [g, r, o] of [[hiveA, 1, 0], [hiveB, 1.34, 3.1], [hiveB, 1.27, 6.4]]) { const n = ctx.createBufferSource(); n.buffer = b; n.loop = true; n.loopStart = .3; n.loopEnd = Math.min(b.duration - .05, 10.3); n.playbackRate.value = r; n.connect(g); n.start(0, .3 + o); srcs.push([n, r]) } })().catch(() => { });

  // ---- hornets: a slow heavy wingbeat, five of them at most
  const V = []; for (let i = 0; i < 5; i++) { const p = P(0, bus), g = G(0, p), f = F('lowpass', 700, 2.5, g), d = G(1, f); g.connect(G(.25, send)); const a = O('sawtooth', 100, d), b = O('sawtooth', 101.3, d), c = O('square', 50, G(.35, d)), am = O('sine', 23, G(.35, d.gain)); V.push({ p, g, f, a, b, c, am, id: 0 }) }
  // ---- the ball under your hand: pitch is temperature
  const kp = P(0, bus), kg = G(0, kp), kf = F('lowpass', 1200, 1.2, kg); kg.connect(G(.3, send)); const k1 = O('sawtooth', 110, G(.5, kf)), k2 = O('sawtooth', 110.7, G(.5, kf)), k3g = G(0, kf), k3 = O('triangle', 165, k3g), kt = O('sine', 19, G(.45, kg.gain)); const sz = G(0, kp), szf = F('highpass', 3800, .7, sz); { const n = ctx.createBufferSource(); n.buffer = noise; n.loop = true; n.connect(szf); n.start() }

  // ---- one-off sounds
  const env = (g, t, a, v, d) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d) };
  const tone = (type, f0, f1, d, v, x = 0, w = .3, t = now(), a = .004) => { const p = P(x, bus), g = G(0, p), o = ctx.createOscillator(); g.connect(G(w, send)); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); o.connect(g); env(g, t, a, v, d); o.start(t); o.stop(t + d + a + .05) };
  const burst = (type, f, q, d, v, x = 0, w = .2, t = now(), a = .002, f1) => { const p = P(x, bus), g = G(0, p), b = F(type, f, q, g), n = ctx.createBufferSource(); g.connect(G(w, send)); if (f1) b.frequency.exponentialRampToValueAtTime(f1, t + d); n.buffer = noise; n.connect(b); env(g, t, a, v, d); n.start(t, R() * 1.5); n.stop(t + d + a + .05) };
  const drum = (v, f = 58, x = 0, t = now()) => { tone('sine', f * 2.3, f, .5 + v * .35, v, x, .5, t, .002); tone('triangle', f * 4.1, f * 1.6, .09, v * .35, x, .3, t, .001); burst('lowpass', 900, .7, .06, v * .5, x, .4, t, .001) };
  const wood = (v, f, x, t = now()) => { tone('sine', f, f * .97, .07, v, x, .3, t, .001); tone('sine', f * 2.7, f * 2.6, .03, v * .4, x, .2, t, .001) };
  const bell = (f, v, d, t = now()) => { for (const [k, a, q] of [[.5, .5, 1.3], [1, 1, 1], [1.19, .55, .7], [1.71, .4, .55], [2, .5, .6], [2.74, .3, .4], [3.76, .2, .25]]) tone('sine', f * k, f * k * .998, d * q, v * a, (k % .3) - .15, .7, t, .004) };
  const pluck = (f, v, x = 0, t = now()) => { const s = ctx.createBufferSource(), g = G(v, P(x, bus)); g.connect(G(.7, send)); s.buffer = bank.string(f); s.connect(g); s.start(t) };

  // ---- the drum that follows the danger, and a few plucked notes over it
  const SC = Sound.SC; let beat = 0, nb = .6, last = 0, tick = 0, snaps = 0, line = 3; function music(m) {
    const T = now(), loose = m.h.filter(h => h.st != 'leave' && h.g < 0).length, threat = m.h.length, spb = 60 / (threat > 2 ? 112 : threat ? 100 : 84) / 2; while (nb < T + .12) {
      const t = Math.max(T, nb), b = beat % 16; if (m.p == 'day' && threat) { if (b == 0) drum(.62, 52, -.1, t); if (b == 10 || (threat > 1 && b == 6)) drum(.4, 60, .12, t); if (threat > 2 && b % 2 == 1 && R() < .6) drum(.16, 92, .3, t); if (loose > 1 && b % 4 == 2) drum(.24, 78, -.3, t); if ((b == 4 || b == 13) && R() < .55) { line = clamp(line + (R() * 5 | 0) - 2, 0, 7); pluck(SC[line], .3, R() - .5, t); if (R() < .3) pluck(SC[clamp(line + 2, 0, 7)], .18, R() - .5, t + spb * .5) } }
      else if (m.p == 'day' || m.p == 'wait' || m.p == 'dusk') { if ((b == 0 || b == 9) && R() < .5) { line = clamp(line + (R() * 3 | 0) - 1, 0, 7); pluck(SC[line] * (R() < .3 ? .5 : 1), .24, R() - .5, t) } } beat++; nb = t + spb
    }
  }
  const S = {
    ctx, ready, at(t) { clock = t }, mute(q) { set(out.gain, q ? 0 : .62, .03) },
    event(e, x) {
      const t = now(), u = clamp((e.u || 0) / 19, -1, 1); switch (e.k) {
        case 'snap': if (t - last > .055) { last = t; burst('bandpass', 1900 + R() * 1400, 2.2, .045, .5, u, .15); burst('highpass', 5000, 1, .02, .2, u, .1) } break;
        case 'cook': if (t - last > .05) { last = t; burst('bandpass', 5600, 1.4, .07, .22, u, .1) } break;
        case 'come': tone('sawtooth', 62, 96, 1.3, .1, u, .6, t, .7); break;
        case 'land': drum(.5, 44, u); burst('bandpass', 700, 1, .16, .35, u, .3); wood(.2, 340, u, t + .05); break;
        // her struggle inside the ball: a low muffled kick and a rattle of legs
        case 'heave': tone('sine', 96, 47, .22, .3 + e.w * .3, u, .3, t, .003); burst('lowpass', 420, 1, .16, .3 + e.w * .25, u, .2, t, .004, 130); for (let i = 0; i < 4; i++) burst('bandpass', 2600 + R() * 1800, 4, .02, .09 * e.w, u, .1, t + .03 + i * .028 + R() * .01); break;
        // jaws at work on a caught bee
        case 'catch': for (let i = 0; i < 6; i++) burst('bandpass', 1500 + R() * 1700, 3.2, .035, .3 - i * .025, u, .12, t + .08 + i * .13 + R() * .04); break;
        case 'shake': burst('bandpass', 900, 1.2, .2, .3, u, .2, t, .02, 2600); break;
        case 'cooked': drum(1, 41, u); drum(.6, 62, -u, t + .13); burst('bandpass', 500, .8, .9, .4, u, .6, t, .02, 5200);[0, .07, .14, .24].forEach((d, i) => pluck([146.83, 220, 293.66, 440][i], .5, u * .5, t + d)); bell(587.3, .1, 2.2, t + .05); break;
        case 'marking': burst('bandpass', 1500, 5, .8, .18, u, .4, t, .2, 2300); break; case 'mark': tone('sawtooth', 233, 220, .7, .1, u, .7); tone('sawtooth', 247, 233, .7, .1, u, .7); break; case 'told': [0, .28, .56].forEach((d, i) => tone('sawtooth', 73 + i * 5, 98 + i * 6, 1.2, .11, i - 1, .9, t + d, .4)); break;
        // she is in: a door goes in the wood, and two horns a half step apart
        case 'enter': drum(1, 34, 0); burst('lowpass', 500, .8, .5, .7, 0, .6, t, .004, 90); tone('sawtooth', 116.5, 110, 1.5, .13, -.3, .8, t + .04, .05); tone('sawtooth', 123.5, 116.5, 1.5, .13, .3, .8, t + .04, .05); break;
        case 'grab': for (let i = 0; i < 5; i++) burst('bandpass', 700 + R() * 900, 3, .06, .4, u, .3, t + i * .045); tone('triangle', 466, 440, .5, .22, u, .7, t + .1); tone('triangle', 494, 466, .5, .18, u, .7, t + .1); break;
        case 'grub': drum(.8, 32, 0); tone('triangle', 311, 293.7, .4, .34, 0, .8); tone('triangle', 233, 207.6, .5, .32, 0, .8, t + .32); tone('triangle', 196, 98, 2, .36, 0, .9, t + .68); tone('sine', 98, 49, 2.2, .3, 0, .6, t + .68); break;
        case 'saved': [293.66, 369.99, 440, 587.33].forEach((f, i) => pluck(f, .5, u * .5, t + i * .07)); bell(880, .08, 1.6, t + .2); break; case 'home': pluck(587.33, .34, 0, t); pluck(440, .3, 0, t + .09); break;
        // your scent stays: a soft low bloom; and the guards go: a rush of wings
        case 'post': tone('sine', 196, 196, .5, .14, u, .6, t, .03); tone('sine', 293.66, 293.66, .6, .1, u, .6, t + .06, .03); break; case 'guard': burst('bandpass', 1400, 1, .35, .5, u, .3, t, .03, 4200); drum(.4, 70, u); break;
        case 'dive': burst('bandpass', 420, 1.4, .7, .34, u, .4, t, .25, 1500); break;
        case 'day': bell(196, .26, 4); break; case 'dusk': bell(146.8, .22, 5); pluck(220, .3, -.3, t + .7); pluck(233.1, .26, .1, t + 1.3); pluck(146.8, .34, 0, t + 2); break;
        case 'lost': bell(98, .4, 6); tone('sine', 73, 55, 3, .3, 0, .8, t, .3); break; case 'won': [146.8, 220, 293.7, 370, 440].forEach((f, i) => { pluck(f, .5, i * .2 - .4, t + i * .16); bell(f * 2, .07, 4, t + i * .16) }); break
      }
    },
    frame(m, t) {
      if (live) t = ctx.currentTime; else clock = t; const calm = m.p == 'dusk' || m.p == 'won', busy = clamp((m.held + m.balls * .7) / 320, 0, 1); raid += ((m.raid || 0) - raid) * .12;
      // while she is inside, the whole nest screams, a heart beats, and you can hear her tearing at the comb
      set(hiveA.gain, (calm ? .3 : .42) + raid * .5, raid > .1 ? .08 : .4); set(hiveB.gain, busy * .62 + raid * .75, .12); set(hiveF.frequency, 850 + busy * 3600 + raid * 2600, .15); for (const [n, r] of srcs) n.playbackRate.setTargetAtTime(r * (1 + raid * .22), now(), .15);
      if (m.raid && t > thump) { thump = t + .52; drum(.75, 38, 0, t); drum(.45, 36, 0, t + .17); } if (m.raid == 1 && t > tear) { tear = t + .09 + R() * .16; burst('bandpass', 500 + R() * 1300, 2.6, .05 + R() * .05, .34, R() * .4 - .2, .5, t); if (R() < .3) burst('lowpass', 300, 1, .12, .5, 0, .5, t) } const hv = m.grow * clamp(m.held / 160, .1, 1) * .05, loose = m.h.some(h => h.g < 0 && h.st != 'leave'); set(hs.gain, hv + (loose ? .014 * Math.pow(Math.max(0, Math.sin(t * 7.5)), 3) : 0), loose ? .03 : .1); // the nest hisses in waves while one of them is loose
      for (const v of V) if (v.id && !m.h.some(h => h.i == v.id)) { v.id = 0; set(v.g.gain, 0, .12) } for (const h of m.h) { let v = V.find(v => v.id == h.i); if (!v) { v = V.find(v => !v.id); if (!v) continue; v.id = h.i } const near = 1 / (1 + Math.max(0, h.z) * .07), fl = h.w; if (v.p.pan) set(v.p.pan, h.x * .85, .05); const f = (h.st == 'in' || h.st == 'leave' ? 104 + (1 - near) * 16 : 74) / Math.sqrt(h.s) * (h.n > 40 ? 1.5 : 1); set(v.a.frequency, f, .08); set(v.b.frequency, f * 1.013, .08); set(v.c.frequency, f / 2, .08); set(v.f.frequency, 380 + fl * near * 1500, .05); set(v.g.gain, (h.st == 'in' || h.st == 'leave' ? .34 * near : h.n > 40 ? .05 : .055 + fl * .1) * Math.sqrt(h.s), .06) }
      // hotter is higher; from 45 a fifth joins in and it rings true; past 50 it sours and spits
      const k = m.k; if (k && k.n > 20) { const q = clamp((k.T - 24) / 21, 0, 1), f = 98 * Math.pow(2, q * 1.585) * (k.T > 45 ? 1 + (k.T - 45) * .004 : 1), over = clamp((k.T - 49.3) / 1.6, 0, 1), good = sm(44.4, 45.4, k.T) * (1 - over); set(k1.frequency, f, .05); set(k2.frequency, f * (1.006 + over * .05), .05); set(k3.frequency, f * (over > .3 ? 1.414 : 1.5), .03); set(k3g.gain, good * .7 + over * .5, .08); set(kf.frequency, 500 + q * 2400, .08); set(kg.gain, .035 + clamp(k.sh, 0, 1) * .13 + good * .05, .05); set(kt.frequency, 14 + k.sh * 12, .1); if (kp.pan) set(kp.pan, k.x * .7, .05); set(sz.gain, over * .16 + good * .012, .06) } else { set(kg.gain, 0, .12); set(sz.gain, 0, .08) }
      // a ball you left behind knocks as it loosens, faster and faster
      const g = m.h.filter(h => h.g >= 0 && h.g < .5 && !(k && Math.abs(k.x - h.x) < .02)).sort((a, b) => a.g - b.g)[0]; if (g && t > tick) { wood(.34 * (1 - g.g), 520 + (1 - g.g) * 260, g.x * .9); tick = t + .1 + Math.max(0, g.g) * .9 } music(m)
    }
  }; return S
}
