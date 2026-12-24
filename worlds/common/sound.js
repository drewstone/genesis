/* One clean way out for every game's sound, and one bar to turn it up or down.
   A game asks for a context, plugs its own mix into desk.in, and calls desk.frame() each time it draws. */
const Sounds = (() => {
  let v = .8, back = .8, desk = null; const told = [];
  const gain = v => v * v;                                            // ears hear ratios: half way up the bar should sound about half as loud
  const set = x => { v = Math.max(0, Math.min(1, x)); if (v < .04) v = 0; if (desk) desk.level(); for (const f of told) f(v); };
  const keep = () => { if (v > .2) back = v; };                        // what M goes back to: the level before the hand went down, not one passed on the way
  // The browser's default asks for the shortest buffer it can get, and one late moment on a busy computer is heard as a crack.
  // These games can wait a fiftieth of a second longer for a sound, so they ask for a deeper one.
  const context = () => { const A = window.AudioContext || window.webkitAudioContext; try { return new A({ latencyHint: 'playback' }); } catch { return new A(); } };
  // Straight up to .6 and bending after it, so a loud moment is rounded instead of chopped flat. It never reaches 1.
  const ceiling = () => Float32Array.from({ length: 4097 }, (_, i) => { const x = (i / 2048 - 1) * 4, a = Math.abs(x), k = .6; return Math.sign(x) * (a < k ? a : k + (.96 - k) * Math.tanh((a - k) / (.96 - k))); });
  /* A buzz without edges. A raw sawtooth is one sharp step per beat; a laptop cannot play the low beat itself, so all that is left of a
     74-a-second wing is 74 ticks. The same overtones, each starting at its own moment, make the same colour with no step in it. */
  const buzz = (ctx, n = 14, fall = 1.15) => { const re = new Float32Array(n + 1), im = new Float32Array(n + 1); for (let i = 1; i <= n; i++) { const a = 1 / i ** fall, p = i * i * 2.399; re[i] = a * Math.cos(p); im[i] = a * Math.sin(p); } return ctx.createPeriodicWave(re, im); };
  /* What is below 120 is lost on a phone or a laptop. The ear rebuilds a low note from its overtones, so make a few of those and mix them in: `body`. */
  const overtones = () => Float32Array.from({ length: 2049 }, (_, i) => { const x = (i / 1024 - 1) * 4; return .6 * Math.tanh(1.6 * x) + .4 * (1 - 1 / (1 + x * x)); });
  /* Recordings. One mp3 holds every sound of a game; `cut` says where each begins and how long it is (see recordings.py).
     Decoded once, when the page is first drawn: a game nobody scrolls to takes no memory for it. Until then, and if it fails, the game is silent and goes on. */
  function recordings({ mp3, cut, notes = {} }) {
    let buf = null, lag = 0; const A = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const ready = new Promise(seen => requestAnimationFrame(seen)).then(() => new Promise((ok, no) => { const s = atob(mp3), a = new Uint8Array(s.length); for (let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i); const q = new A(1, 1, 48000).decodeAudioData(a.buffer, ok, no); if (q && q.catch) q.catch(no); }))
      .then(b => { const d = b.getChannelData(0), n = b.sampleRate * .2 | 0; let m = 0; for (let i = 0; i < n; i++) if (Math.abs(d[i]) > Math.abs(d[m])) m = i; lag = m / b.sampleRate - .05; buf = b; }).catch(e => console.warn('recordings', e));   // the tick near the start says how much silence this browser put in front
    const kit = (ctx, dry, wet) => {
      const G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; }, side = (x, to) => { if (!ctx.createStereoPanner) return { node: G(1, to), pan: { setTargetAtTime() { } } }; const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, x || 0)); p.connect(to); return { node: p, pan: p.pan }; };
      const chain = (pan, send) => { const s = side(pan, dry), g = G(0, s.node); if (send && wet) s.node.connect(G(send, wet)); return { g, pan: s.pan }; };
      return {
        get on() { return !!buf; },
        play(name, { t = ctx.currentTime, v = 1, pan = 0, rate = 1, send = 0, from = 0, len, in: a = .002, out = .05 } = {}) {
          if (!buf || !cut[name]) return; const [at, whole] = cut[name], secs = Math.min(len || 1e9, whole - from) / rate, { g } = chain(pan, send), s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate; s.connect(g); t = Math.max(t, ctx.currentTime);
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, Math.max(t + a, t + secs - out)); g.gain.linearRampToValueAtTime(0, t + secs); s.start(t, lag + at + from, (secs + .02) * rate); return g;
        },
        // the nearest note that was really played, moved the rest of the way
        note(kind, midi, o = {}) { const n = notes[kind]; if (!n) return; const b = n.reduce((a, q) => Math.abs(q[0] - midi) < Math.abs(a[0] - midi) ? q : a); const rate = 2 ** ((midi - b[0]) / 12); return this.play(b[1], { ...o, rate, len: o.secs ? o.secs * rate : o.len }); },
        loop(name, { rate = 1, send = 0, pan = 0, from = 0 } = {}) {
          if (!buf || !cut[name]) return null; const [at, whole] = cut[name], q = chain(pan, send), s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = lag + at; s.loopEnd = lag + at + whole; s.playbackRate.value = rate; s.connect(q.g); s.start(ctx.currentTime, lag + at + from % whole);
          return { gain: q.g.gain, pan: q.pan, rate: s.playbackRate, out: q.g, stop(d = .3) { const t = ctx.currentTime; q.g.gain.cancelScheduledValues(t); q.g.gain.setTargetAtTime(0, t, d / 4); s.stop(t + d * 2); } };
        }
      };
    };
    return { ready, kit, get on() { return !!buf; } };
  }
  // one echo for everything in the scene
  function room(ctx, to, secs = 1.5, wet = .2, dark = 3500) {
    const n = ctx.sampleRate * secs | 0, b = ctx.createBuffer(2, n, ctx.sampleRate), step = 1 - Math.exp(-6.283 * dark / ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0, e = 0; for (let i = 0; i < n; i++) { const t = i / ctx.sampleRate; l += ((Math.random() * 2 - 1) - l) * step; d[i] = l * Math.exp(-6.9 * t / secs) * Math.min(1, t / .012); e += d[i] * d[i]; } e = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) d[i] *= e; }
    const v = ctx.createConvolver(), g = ctx.createGain(); v.normalize = false; v.buffer = b; g.gain.value = wet; const send = ctx.createGain(); send.connect(v); v.connect(g); g.connect(to); return send;
  }
  function open(ctx, trim = 1, body = .4) {
    const live = !(window.OfflineAudioContext && ctx instanceof OfflineAudioContext), G = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
    const top = G(trim), rumble = ctx.createBiquadFilter(), quarter = G(.25), round = ctx.createWaveShaper(), level = G(live ? gain(v) : 1), door = G(live ? 0 : 1);
    rumble.type = 'highpass'; rumble.frequency.value = 28; rumble.Q.value = .7; round.curve = ceiling();       // what is below 28 moves the speaker and is not heard
    top.connect(rumble).connect(quarter).connect(round).connect(level).connect(door).connect(ctx.destination);
    { const F = (type, f, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = .7; b.connect(to); return b; }, mix = G(body), bend = ctx.createWaveShaper(), small = G(.25); mix.connect(quarter); bend.curve = overtones(); bend.oversample = '2x'; bend.connect(F('highpass', 130, F('lowpass', 650, mix))); small.connect(bend); rumble.connect(F('lowpass', 105, F('lowpass', 105, small))); }
    let seen = performance.now(), asked = 0, asleep = false, closing = 0;
    const d = { in: top, level() { level.gain.setTargetAtTime(gain(v), ctx.currentTime, .025); },
      // Drawing goes on, so somebody is watching. Some browsers still draw a page nobody sees, once every few seconds: one frame after a gap proves nothing, the next one does.
      // Asked again while it is not running, because a phone call, or a stop still under way, can swallow the first request.
      frame() { const t = performance.now(), gap = t - seen; seen = t; if (!live || (gap > 500 && !d.fresh)) return; if (ctx.state !== 'running' && ctx.state !== 'closed' && t - asked > 400) { asked = t; ctx.resume().catch(() => { }); } if (asleep || d.fresh) { asleep = d.fresh = false; clearTimeout(closing); door.gain.cancelScheduledValues(ctx.currentTime); door.gain.setTargetAtTime(1, ctx.currentTime, .04); } }, fresh: true };
    // A page that is scrolled away stops being drawn and goes on being heard. Close the door first, then stop: stopping a loud wave dead is a click.
    if (live) { desk = d; setInterval(() => { if (!asleep && ctx.state === 'running' && performance.now() - seen > 700) { asleep = true; door.gain.setTargetAtTime(0, ctx.currentTime, .03); closing = setTimeout(() => ctx.suspend().catch(() => { }), 200); } }, 150); }
    return d;
  }
  // Press the button and a bar opens; slide it up or down. Or press and slide in one go. All the way down is silence, and M switches between silence and where it was.
  function bar(button, { up = false, calm = false } = {}) {
    const css = document.createElement('style'); css.textContent = `.sndb{position:fixed;z-index:60;width:44px;height:164px;border-radius:22px;background:rgba(16,12,8,.82);box-shadow:0 4px 18px rgba(0,0,0,.45);touch-action:none;cursor:ns-resize;opacity:0;transform:scaleY(.86);transition:opacity .14s,transform .14s;pointer-events:none;outline:none}.sndb.on{opacity:1;transform:none;pointer-events:auto}.sndb:focus-visible{box-shadow:0 0 0 2px #fff}.sndb i{position:absolute;left:20px;width:4px;border-radius:2px;bottom:20px;height:124px;background:rgba(255,244,222,.28)}.sndb b{position:absolute;left:20px;width:4px;border-radius:2px;bottom:20px;background:#fff0d2}.sndb u{position:absolute;left:13px;width:18px;height:18px;border-radius:9px;background:#fff0d2;box-shadow:0 1px 5px rgba(0,0,0,.5)}@media (prefers-reduced-motion:reduce){.sndb{transition:none}}`; document.head.append(css);
    const box = document.createElement('div'), track = document.createElement('i'), fill = document.createElement('b'), knob = document.createElement('u'), tall = 124; box.className = 'sndb'; box.append(track, fill, knob); document.body.append(box);
    for (const [k, x] of [['role', 'slider'], ['aria-label', 'Volume'], ['aria-orientation', 'vertical'], ['aria-valuemin', 0], ['aria-valuemax', 100]]) box.setAttribute(k, x);
    button.setAttribute('aria-label', 'Volume'); button.setAttribute('aria-haspopup', 'true'); button.style.touchAction = 'none';
    button.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="display:block;pointer-events:none"><path d="M4 9.5v5h3.5l4.5 4V5.500l-4.500 4z" fill="currentColor"/><path d="M15 9.300a4 4 0 0 1 0 5.400"/><path d="M17.600 6.700a7.700 7.700 0 0 1 0 10.600"/><path d="M15.500 9.500l5 5m0-5l-5 5"/></svg>';
    const [near, far, cross] = [...button.querySelectorAll('path')].slice(1); let on = false, timer = 0, held = null;
    const show = () => { fill.style.height = v * tall + 'px'; knob.style.bottom = 11 + v * tall + 'px'; near.style.display = v ? '' : 'none'; far.style.display = v > .5 ? '' : 'none'; cross.style.display = v ? 'none' : ''; box.setAttribute('aria-valuenow', Math.round(v * 100)); box.setAttribute('aria-valuetext', v ? Math.round(v * 100) + ' percent' : 'silent'); }; told.push(show); show();
    const linger = () => { clearTimeout(timer); timer = setTimeout(() => { if (!held && !box.matches(':hover')) open_(false); else linger(); }, 7000); };
    const open_ = yes => { on = yes; button.setAttribute('aria-expanded', yes); box.classList.toggle('on', yes); box.tabIndex = yes ? 0 : -1; if (!yes) { if (document.activeElement === box) button.focus(); return clearTimeout(timer); } const r = button.getBoundingClientRect(); box.style.left = Math.max(6, Math.min(innerWidth - 50, r.left + r.width / 2 - 22)) + 'px'; box.style.top = Math.max(6, Math.min(innerHeight - 170, up ? r.top - 170 : r.bottom + 6)) + 'px'; linger(); }; open_(false);
    const from = e => { const r = track.getBoundingClientRect(); set((r.bottom - e.clientY) / r.height); linger(); }, stop = e => { e.stopPropagation(); if (e.cancelable) e.preventDefault(); };
    button.addEventListener('pointerdown', e => { stop(e); keep(); held = { y: e.clientY, was: on, moved: false, v }; button.setPointerCapture(e.pointerId); open_(true); });
    button.addEventListener('pointermove', e => { if (!held) return; const d = held.y - e.clientY; if (Math.abs(d) > 5) held.moved = true; if (held.moved) set(held.v + d / tall); });
    const drop = e => { if (!held) return; const h = held; held = null; if (h.was && !h.moved && e.type === 'pointerup') open_(false); else linger(); }; button.addEventListener('pointerup', drop); button.addEventListener('pointercancel', drop);
    button.addEventListener('click', e => { e.stopPropagation(); if (e.detail === 0) { open_(!on); if (on) box.focus(); } });                          // the keyboard's press
    box.addEventListener('pointerdown', e => { stop(e); keep(); held = {}; box.setPointerCapture(e.pointerId); from(e); }); box.addEventListener('pointermove', e => { if (held) from(e); }); for (const k of ['pointerup', 'pointercancel']) box.addEventListener(k, () => { held = null; linger(); });
    box.addEventListener('wheel', e => { stop(e); set(v - Math.max(-50, Math.min(50, e.deltaY)) / 1000); linger(); }, { passive: false });
    box.addEventListener('keydown', e => { const d = { ArrowUp: .05, ArrowRight: .05, ArrowDown: -.05, ArrowLeft: -.05, PageUp: .2, PageDown: -.2, Home: -1, End: 1 }[e.key]; if (d) { stop(e); set(d < 0 && v + d < .04 ? 0 : v + d); linger(); } else if (e.key === 'Enter' || e.key === ' ') { stop(e); open_(false); button.focus(); } });
    addEventListener('pointerdown', e => { if (on && !box.contains(e.target) && !button.contains(e.target)) { open_(false); if (calm) stop(e); } }, true);   // in a calm game the press that puts the bar away does nothing else; in a fight it must still count addEventListener('resize', () => open_(false));
    addEventListener('keydown', e => { if ((e.key === 'm' || e.key === 'M') && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) { keep(); set(v ? 0 : back); } });
    return { open: open_, get on() { return on; } };
  }
  return { context, open, buzz, recordings, room, bar, set, get level() { return v; } };
})();
