// Ties the living part to the picture, the sound and the hand.
const $ = id => document.getElementById(id), opt = Object.fromEntries(location.hash.slice(1).split('&').filter(Boolean).map(s => { const [a, b] = s.split('='); return [a, b === undefined ? 1 : +b] }));
const loadImg = s => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = s });

async function main() {
  const A = {}; await Promise.all(Object.keys(ASSET).map(async k => { A[k] = await loadImg(ASSET[k]) }));
  const cv = $('gl'), ui = $('ui'), x2 = ui.getContext('2d'); const R = Renderer(cv, A); if (!R) { $('no').style.display = 'flex'; return }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
  let S, W, H, dpr, view, sound = null, best = 0, tm = 0, shake = 0, push = [0, 0, 0], slow = 0, grey = 0, dayT = 9, hint = { sweep: 0, rub: 0, hot: 0 }, msg = null, seed = opt.seed || (Math.random() * 1e6 | 0), rnd = rng(77), overT = 0, sunK = 0, floaters = [], ever = false;
  const Q = opt.step ? { ss: opt.ss || 1, ms: opt.ms || 1, sh: opt.sh || 1024 } : { ss: 1, ms: 4, sh: touch ? 1024 : 2048 }, par = [];

  function layout() {
    W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2); const as = W / H, vh = as > 1.15 ? 26 : Math.max(26, 23.5 / as), fov = vh > 34 ? .8 : .61; view = { as, vh, fov, D: vh / 2 / Math.tan(fov / 2), vw: vh * as };
    R.size(W * dpr, H * dpr, Q); ui.width = W * dpr; ui.height = H * dpr
  }
  function fresh() {
    const wide = view.as > 1.15, sw = Math.min(19, view.vw / 2 - .8), shh = view.vh / 2 - .8, hole = wide ? { u: -3, v: 1, a: 1.9, b: 4.3 } : { u: 0, v: Math.min(5, shh * .25), a: 1.9, b: 4.3 }; R.shape({ hole, H: shh });
    const n = Math.round(clamp(sw * shh * 4 * 1.5, 700, 1400)); S = Sim({ N: opt.n || n, W: sw, H: shh, hole, seed: seed++, hAt: R.h }); S.fingers = [{ u: 30, v: -30, on: false }]; par.length = 0; floaters = []; overT = 0; grey = 0; dayT = 9; for (let i = 0; i < 60; i++) mote(true); hint = { sweep: 0, rub: 0, hot: 0 }
  }
  layout(); fresh(); addEventListener('resize', () => { const a = view.as > 1.15; layout(); if ((view.as > 1.15) != a) { fresh(); if (ever) S.start() } });

  // ---------------------------------------------------------------- hands
  const ptr = new Map(); const at = e => R.pick(e.clientX / W, e.clientY / H);
  const put = (f, e) => { const [u, v] = at(e); f.u = clamp(u, -S.W - 2, S.W + 2); f.v = clamp(v, -S.H - 1, S.H + 1) };
  ui.addEventListener('pointerdown', e => { e.preventDefault(); if (ui.setPointerCapture) try { ui.setPointerCapture(e.pointerId) } catch (_) { } if (!sound && !opt.mute) { sound = Sound(); } if (sound && sound.ctx.state == 'suspended') sound.ctx.resume(); if ((S.phase == 'lost' || S.phase == 'won') && overT > 2.2) { fresh(); S.start(); ever = true } else if (S.phase == 'wait') { S.start(); ever = true } let f = S.fingers.find(f => !f.on); if (!f) { if (S.fingers.length > 1) return; f = { on: false }; S.fingers.push(f) } put(f, e); f.on = true; f.hover = false; f.tr = []; ptr.set(e.pointerId, f) });
  ui.addEventListener('pointermove', e => { const l = e.getCoalescedEvents ? e.getCoalescedEvents() : []; const f = ptr.get(e.pointerId); if (f) put(f, l.length ? l[l.length - 1] : e); else if (e.pointerType == 'mouse') { const f = S.fingers[0]; put(f, e); f.hover = true } });
  const up = e => { const f = ptr.get(e.pointerId); if (f) { f.on = false; f.hover = e.pointerType == 'mouse'; ptr.delete(e.pointerId) } }; for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) ui.addEventListener(k, up); ui.addEventListener('pointerleave', () => { if (!ptr.size) S.fingers.forEach(f => f.hover = false) }); ui.addEventListener('contextmenu', e => e.preventDefault());

  // ---------------------------------------------------------------- specks, leaves and scraps
  function mote(any) { par.push({ k: 0, p: [(rnd() - .5) * 60, (rnd() - .5) * 36, 1 + rnd() * 18], v: [(rnd() - .5) * 1.2, .5 + rnd() * .5, (rnd() - .5)], s: .05 + rnd() * .11, c: [1, .78, .45, .5], t: any ? rnd() * 9 : 0, T: 7 + rnd() * 6, fade: 1, mote: 1 }) }
  function leaf() { const s = rnd() < .5 ? -1 : 1; par.push({ k: 2, p: [s * (8 + rnd() * 16), 22, 6 + rnd() * 9], v: [-s * (1 + rnd() * 2), -5 - rnd() * 3, 0], s: 1.1 + rnd() * .7, c: [[.75, .34, .03, 1], [.62, .16, .03, 1], [.7, .48, .05, 1]][rnd() * 3 | 0], t: 0, T: 9, r: rnd() * 6, w: .6 + rnd() * 1.4, f: rnd() * 6 }) }
  const puff = (u, v, z, n, c, sp, s, k = 1, T = .7) => { for (let i = 0; i < n && par.length < 560; i++) { const p = toWorld(u, v, R.h(u, v) + z), a = rnd() * TAU, q = sp * (.3 + rnd()); par.push({ k, p, v: [Math.cos(a) * q, Math.sin(a) * q, rnd() * q], s: s * (.5 + rnd()), c, t: 0, T: T * (.6 + rnd() * .8), g: k == 1 ? -2 : 0, grow: k == 1 ? 1.6 : 0, r: rnd() * 6 }) } };

  // ---------------------------------------------------------------- things that happened this instant
  function events() {
    for (const e of S.ev) {
      if (sound) sound.event(e, S); if (GAME.log) GAME.log.push([+tm.toFixed(3), e]);
      if (e.k == 'cooked') { slow = .5; shake = .5; puff(e.u, e.v, 1.4, 26, [1, .42, .08, .7], 9, .5, 0, .9); puff(e.u, e.v, 1.2, 12, [.55, .5, .45, .22], 4, 1.6, 1, 1.4); par.push({ k: 3, p: toWorld(e.u, e.v, 1.5), v: [0, 0, 0], s: 1, c: [1, .6, .2, .5], t: 0, T: .6, grow: 14 }); hint.rub = 9; const w = toWorld(e.u, e.v, 2), p = [w[0], w[1], w[2]]; push = p; pushK = 1; floaters.push({ p, t: 0, s: `${Math.round(e.T)}°` }) }
      if (e.k == 'snap') { puff(e.u, e.v, .9, 3, [.35, .2, .07, .8], 7, .13, 1, .5); if (S.rub < .2) shake = Math.max(shake, .08) } if (e.k == 'cook') puff(e.u, e.v, 1.8, 2, [1, .75, .5, .5], 5, .25, 0, .4); if (e.k == 'land') { shake = Math.max(shake, .22); puff(e.u, e.v, .2, 9, [.42, .33, .24, .3], 6, .8, 1, .8) } if (e.k == 'shake') shake = Math.max(shake, .1); if (e.k == 'mark') puff(e.u, e.v, .3, 6, [.7, .42, .06, .25], 2, 1.2, 1, 1.6); if (e.k == 'grub') shake = .3;
      if (e.k == 'day') { dayT = 0; sunK = 0 } if (e.k == 'day' && e.d > 1) for (let i = 0; i < 4; i++) leaf(); if (e.k == 'told') msg = { s: 'She has told the others.', t: 0 }; if (e.k == 'enter') msg = { s: 'She is in the nest.', t: 0 }
    } S.ev.length = 0
  } let pushK = 0;

  // ---------------------------------------------------------------- one picture from the state of the world
  const hot = new Float32Array(24), heat = new Float32Array(24), fing = new Float32Array(8), marks = new Float32Array(24);
  function basis(u, v, e) { const h0 = R.h(u - e, v), h1 = R.h(u + e, v), v0 = R.h(u, v - e), v1 = R.h(u, v + e), a = clamp((h1 - h0) / (2 * e), -1.1, 1.1), b = clamp((v1 - v0) / (2 * e), -1.1, 1.1), t = u / RT, c = Math.cos(t), s = Math.sin(t); const n = V3.n([s - a * c, -b, c + a * s]); return { U: [c, 0, -s], n } }
  const dirOn = (B, a) => { const c = Math.cos(a), s = Math.sin(a), f = [B.U[0] * c, s, B.U[2] * c], d = V3.d(f, B.n); return V3.n([f[0] - B.n[0] * d, f[1] - B.n[1] * d, f[2] - B.n[2] * d]) };
  function setI(D, k, p, sc, f, ph, n, wk, wing, glow, seed, curl, a, b, c) { k *= 20; D[k] = p[0]; D[k + 1] = p[1]; D[k + 2] = p[2]; D[k + 3] = sc; D[k + 4] = f[0]; D[k + 5] = f[1]; D[k + 6] = f[2]; D[k + 7] = ph; D[k + 8] = n[0]; D[k + 9] = n[1]; D[k + 10] = n[2]; D[k + 11] = wk; D[k + 12] = wing; D[k + 13] = glow; D[k + 14] = seed; D[k + 15] = curl; D[k + 16] = a || 0; D[k + 17] = b || 0; D[k + 18] = c || 0; D[k + 19] = 0 }
  function rot(v, k, a) { const c = Math.cos(a), s = Math.sin(a), x = V3.x(k, v), d = V3.d(k, v) * (1 - c); return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d] }

  function picture() {
    const T = S.time, dark = S.phase == 'dusk' ? sm(0, 1.6, S.phaseT) * sm(4, 2.8, S.phaseT) : S.phase == 'won' ? sm(0, 3, S.phaseT) * .25 : 0;
    // sun: low from the left, over the top, low from the right
    sunK = S.phase == 'wait' ? .12 : S.phase == 'day' ? clamp(S.tDay / 58, 0, 1) * .88 + .06 : S.phase == 'dusk' ? .94 : sunK; const az = lerp(-1.18, 1.12, sunK), el = .38 + .62 * Math.sin(Math.PI * clamp(sunK * .9 + .05, 0, 1)), low = Math.abs(sunK - .5) * 2; const sun = V3.n([Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el) * .8 + .12]);
    const sc = mix3([1, .86, .68], sunK > .5 ? [1, .46, .17] : [1, .70, .40], low * low), si = 4.3 * (1 - dark * .93), frost = S.phase == 'won' ? sm(1, 5, S.phaseT) : 0; const cool = mix3(sc, [.72, .84, 1], Math.max(dark, frost * .8));
    // camera breathes, leans towards the hand, and leans in when a hornet dies
    const f0 = S.fingers[0], lean = f0 && Math.abs(f0.u) < 26 ? f0 : { u: 0, v: 0 }; cx += ((lean.u * .05) - cx) * .04; cy += ((lean.v * .05) - cy) * .04; const sway = reduce ? 0 : 1, sk = shake * shake * (reduce ? .2 : 1); const eye = [2.6 + cx * 2.2 + Math.sin(tm * .23) * .5 * sway + push[0] * .12 * pushK + (rnd() - .5) * sk * 1.6, -3.4 + cy * 1.6 + Math.sin(tm * .31) * .35 * sway + (rnd() - .5) * sk * 1.6, view.D - pushK * 2.2], look = [push[0] * .1 * pushK + (rnd() - .5) * sk * .5, -.15 + push[1] * .1 * pushK + (rnd() - .5) * sk * .5, -.6]; const c_ = GAME.cam; R.camera(c_ ? c_.eye : eye, c_ ? c_.look : look, view.fov, view.as);

    let n = 0; const D = R.beeD; for (let i = 0; i < S.N; i++) {
      const st = S.st[i]; if (st == IN || st == GONE) continue; const u = S.u[i], v = S.v[i]; let z = S.z[i], p, f, N, curl = 0, wk = 0, fl = 0; if (n >= 2047) break;
      if (st == WALK) { const B = basis(u, v, .3); N = B.n; f = dirOn(B, S.a[i]); p = toWorld(u, v, R.h(u, v) + z); wk = S.w[i]; if (S.lay[i] > .2) fl = Math.sin(S.sd[i] * 80) * .5 }
      else if (st == FLY) { const B = basis(u, v, 2.5); const q = Math.min(1, z * .5); p = toWorld(u, v, R.h(u, v) + z + .25); f = dirOn(B, S.a[i] + Math.sin(T * 9 + S.sd[i] * 60) * .3); const k = Math.min(1, S.t[i] / S.T[i]), pt = (.5 - k) * 1.1 * q; N = V3.n([B.n[0] - f[0] * pt, B.n[1] - f[1] * pt + .15, B.n[2] - f[2] * pt]); f = V3.n(V3.x(V3.x(N, f), N)) }
      else if (st == CLING) { const h = S.hornets.find(h => h.id == S.hid[i]); if (!h) continue; const q = SLOTS[S.slot[i]], c = Math.cos(h.a), s = Math.sin(h.a), nu = q[3] * c - q[4] * s, nv = q[3] * s + q[4] * c, t = u / RT, ct = Math.cos(t), ss = Math.sin(t); N = V3.n([ct * nu + ss * q[5], nv, -ss * nu + ct * q[5]]); const a = S.sd[i] * TAU; let X = V3.n(V3.x(N, Math.abs(N[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), Y = V3.x(N, X); f = [0, 1, 2].map(k => X[k] * Math.cos(a) + Y[k] * Math.sin(a)); p = toWorld(u, v, h.base + z); p = [p[0] - N[0] * .1, p[1] - N[1] * .1, p[2] - N[2] * .1]; wk = .25 + h.sh * .5; fl = Math.sin(T * 30 + S.sd[i] * 50) * h.sh * .3 }
      else { p = toWorld(u, v, 1 + z); const a = S.a[i], b = S.sd[i] * 30; f = V3.n([Math.cos(a), Math.sin(a), Math.sin(b + a)]); N = V3.n(V3.x(f, [Math.sin(b), .3, Math.cos(b)])); curl = 1 }
      setI(D, n++, p, 1.16, f, S.ph[i], N, wk, S.wing[i], S.hot[i], S.sd[i], curl, 0, fl, 0)
    }
    let nh = 0, ng = 0; hot.fill(0); heat.fill(0); S.hornets.forEach(h => {
      if (h.st == 'inside') return; let b = 0; for (const [a, c] of [[0, 0], [1.2, .5], [1.2, -.5], [-1.4, .5], [-1.4, -.5]]) b += R.h(h.u + a * Math.cos(h.a) - c * Math.sin(h.a), h.v + a * Math.sin(h.a) + c * Math.cos(h.a)); b = b / 5 + .12; h.base = h.base === undefined || h.st == 'in' ? b : lerp(h.base, b, .2); const B = basis(clamp(h.u, -40, 40), h.v, 1.6); let N = B.n, f = dirOn(B, h.a); const w = Math.min(1, h.z / 6), L = V3.x(N, f); if (h.st == 'in' || h.st == 'leave') { N = V3.n([N[0] * (1 - w), N[1] * (1 - w) + w * .9, N[2] * (1 - w) + w * .55]); f = V3.n(V3.x(V3.x(N, f), N)); N = rot(N, V3.x(N, f), h.pitch * .5); f = V3.n(V3.x(V3.x(N, f), N)) } if (h.st == 'dead') { f = rot(rot(f, L, h.pitch), N, h.roll); N = rot(rot(N, L, h.pitch), f, h.roll * .7); f = V3.n(V3.x(V3.x(N, f), N)) }
      const p = toWorld(clamp(h.u, -60, 60), h.v, h.base + h.z), g = clamp((h.T - 30) / 17, 0, 1.2); const jit = h.sh * .05 + (h.n > 20 ? .04 * (1 - h.dose / RULE.dose) : 0); p[0] += Math.sin(tm * 47) * jit; p[1] += Math.sin(tm * 53) * jit; setI(R.horD, nh, p, 1, f, h.ph, N, h.walk, h.wing, g * .22, h.id * .37 % 1, h.curl, h.jaw + (h.n > 20 && h.st != 'dead' ? .3 + .3 * Math.sin(h.t * 17) : 0), h.flex, h.look);
      if (h.grub) { const q = [p[0] + f[0] * 2 + N[0] * .5, p[1] + f[1] * 2 + N[1] * .5, p[2] + f[2] * 2 + N[2] * .5]; setI(R.grubD, ng++, q, 1, V3.x(N, f), 0, N, 0, 0, 0, .8, 0) } if (nh < 6 && h.n > 8) { const c = [p[0] + N[0] * 1.3, p[1] + N[1] * 1.3, p[2] + N[2] * 1.3], sp = R.project(c), st = R.project([c[0], c[1] + 3, c[2]]), k = nh * 4, a = Math.min(1, h.n / 90); hot.set([p[0] + N[0] * 3.4, p[1] + N[1] * 3.4, p[2] + N[2] * 3.4, g * g * 5.5 * a], k); heat.set([sp[0], sp[1], Math.abs(st[1] - sp[1]), g * a * (.5 + h.sh)], k) } nh++
    });
    fing.fill(0); S.fingers.slice(0, 2).forEach((f, i) => { f.vis = lerp(f.vis || 0, f.on ? Math.min(1, .4 + f.hold) : f.hover ? .22 : 0, .15); fing.set([f.u, f.v, f.vis, f.rub || 0], i * 4) }); marks.fill(0); S.marks.slice(-6).forEach((m, i) => marks.set([m.u, m.v, 0, Math.min(1, (T - m.t) * .8)], i * 4));
    let np = 0; const PD = R.parD; for (const q of par) { if (np >= 690) break; const k = np++ * 20, e = q.t / q.T, a = q.fade ? Math.sin(Math.PI * clamp(e, 0, 1)) : q.k == 2 ? 1 : 1 - e; let br = 1; if (q.k == 2) br = .35 + si * .22; if (q.k == 1) br = .5 + si * .12; PD.set([...q.p, q.s + (q.grow || 0) * q.t, q.c[0] * br, q.c[1] * br, q.c[2] * br, q.c[3] * a * (q.mote ? .5 + si * .22 : 1), q.k, (q.r || 0) + (q.w || 0) * q.t, q.k == 2 ? q.t * 3 + q.f : 0, 0], k) }
    const ss = R.project([sun[0] * 60, sun[1] * 60 + 6, sun[2] * 20 - 40]); const am = .62 * (1 - dark * .72);
    R.draw({ t: tm, nBee: n, nHor: nh, nGrub: ng, nPar: np, sun, sunC: cool.map(c => c * si), amb: am, hot, heat, fing, marks, span: Math.min(30, Math.max(view.vh / 2 + 4, Math.min(24, view.vw / 2 + 4))), par: [.5 * (cx * -.012) + .0, cy * .012, view.as > 1.78 ? 1 : view.as / 1.78, view.as > 1.78 ? 1.78 / view.as : 1], tint: mix3(mix3([1.25, 1, .66], [1.35, .72, .4], sunK > .5 ? low * low : 0), [.12, .17, .3], Math.max(dark * .92, frost * .3)), exp: .92, grey, shaft: cool.map(c => c * .11 * (.3 + low) * (1 - dark)), sunS: [clamp(ss[0], -.3, 1.3), 1.12], far: view.vh > 40 && dpr < 1.5 })
  } let cx = 0, cy = 0;

  // ---------------------------------------------------------------- words and gauges
  const SER = '"Iowan Old Style","Palatino Linotype",Palatino,"Book Antiqua",Georgia,serif', say = (s, x, y, px, a, al = 'center', w = 400, col = '255,246,228') => { if (a <= .01) return; x2.globalAlpha = Math.min(1, a); x2.font = `${w} ${px}px ${SER}`; x2.textAlign = al; x2.fillStyle = `rgb(${col})`; x2.shadowColor = 'rgba(12,6,0,.75)'; x2.shadowBlur = px * .45; x2.fillText(s, x, y); x2.shadowBlur = 0; x2.globalAlpha = 1 };
  const spot = (u, v, z) => { const p = R.project(toWorld(u, v, z)); return [p[0] * W, (1 - p[1]) * H, H / view.vh] };
  function words(dt) {
    x2.setTransform(dpr, 0, 0, dpr, 0, 0); x2.clearRect(0, 0, W, H); const m = Math.min(W, H), u = clamp(m / 720, .62, 1.5), playing = S.phase == 'day' || S.phase == 'dusk';
    for (const h of S.hornets) if ((h.st == 'walk' || h.st == 'mark') && h.n > 14) {
      const [x, y, k] = spot(h.u, h.v, 2.4), r = 4.1 * k, a0 = Math.PI * .75, sp = Math.PI * 1.5, an = T => a0 + sp * clamp((T - 24) / 30, 0, 1), al = clamp((h.n - 14) / 40, 0, 1); x2.lineCap = 'round'; x2.globalAlpha = al; const arc = (a, b, w, c) => { x2.beginPath(); x2.arc(x, y, r, a, b); x2.lineWidth = w * u; x2.strokeStyle = c; x2.stroke() };
      arc(a0, a0 + sp, 7, 'rgba(15,8,2,.5)'); arc(an(45), an(50), 7, 'rgba(255,205,120,.38)'); arc(an(50.4), a0 + sp, 7, 'rgba(255,70,40,.42)'); if (h.dose > 0) arc(an(45), an(45 + 5 * Math.min(1, h.dose / RULE.dose)), 7, 'rgba(255,240,205,.98)'); const over = h.T > 50; arc(a0, an(h.T), 2.6, over ? '#ff6a4a' : h.T >= 45 ? '#ffe9b8' : '#ffb04a'); const t = an(h.T); x2.beginPath(); x2.arc(x + Math.cos(t) * r, y + Math.sin(t) * r, 5.2 * u, 0, TAU); x2.fillStyle = over ? '#ff5a3a' : '#fff4dc'; x2.fill(); x2.globalAlpha = 1; say(`${Math.floor(h.T)}°`, x, y + r + 17 * u, (over ? 30 : 25) * u, al, 'center', 600, over ? '255,150,120' : h.T >= 45 ? '255,236,190' : '255,214,160')
    }
    for (const f of floaters) { f.t += dt; const p = R.project(f.p); say(f.s, p[0] * W, (1 - p[1]) * H - f.t * 34 * u, 54 * u * (1 + .3 * Math.exp(-f.t * 7)), clamp(1.7 - f.t, 0, 1), 'center', 600) } floaters = floaters.filter(f => f.t < 1.8);
    if (playing || S.phase == 'lost') { // ten cells of comb: the young they are here to protect
      const r = 11.5 * u, x0 = 26 * u, y0 = H - 40 * u; for (let i = 0; i < 10; i++) { const cx = x0 + (i % 5) * r * 1.86 + (i > 4 ? r * .93 : 0), cy = y0 + (i > 4 ? r * 1.6 : 0); x2.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; x2.lineTo(cx + Math.cos(a) * r * .98, cy + Math.sin(a) * r * .98) } x2.closePath(); x2.fillStyle = i < S.grubs ? 'rgba(74,38,8,.78)' : 'rgba(10,5,2,.6)'; x2.fill(); x2.lineWidth = 1.6 * u; x2.strokeStyle = 'rgba(233,170,76,.8)'; x2.stroke(); if (i < S.grubs) { x2.beginPath(); x2.arc(cx, cy, r * .42, -.6, 3.9); x2.lineWidth = r * .42; x2.strokeStyle = '#fbeed2'; x2.stroke() } }
      say(S.alive.toLocaleString('en'), W - 24 * u, H - 24 * u, 30 * u, 1, 'right', 600); say('bees', W - 24 * u, H - 58 * u, 15 * u, .8, 'right')
    }
    if (S.phase == 'wait') { const a = clamp(tm * 1.4, 0, 1); say('46°', W * .5, H * .5 + 40 * u, Math.min(210 * u, W * .42), a, 'center', 600); say('Press the bark. They will come to your hand.', W * .5, H * .5 + 96 * u, Math.min(25 * u, W * .047), a * (.75 + .25 * Math.sin(tm * 2.2))) }
    dayT += dt; if (S.phase == 'day' && S.day > 1) say(`Day ${S.day}`, W / 2, H * .2, 56 * u, clamp(dayT * 2, 0, 1) * clamp(2.8 - dayT, 0, 1), 'center', 500); if (S.phase == 'dusk') say(S.day < 5 ? 'Dark. They will be back.' : 'Dark. And cold.', W / 2, H * .22, 34 * u, sm(.3, 1.2, S.phaseT) * sm(4, 3, S.phaseT));
    // three short lessons, each shown only until it has been done once
    if (S.phase == 'day' && S.day == 1) { const h = S.hornets.find(h => h.st == 'walk' || h.st == 'mark'); if (h) { const [x, y, k] = spot(h.u, h.v, 2), yy = y - 5.4 * k < 40 ? y + 6.6 * k : y - 5.2 * k; if (h.n < 60 && hint.rub < 9) { hint.sweep = Math.min(1, hint.sweep + dt * 2); say('Gather them, then sweep them onto her', clamp(x, 150 * u, W - 150 * u), yy, 23 * u, hint.sweep) } else if (h.n >= 60 && hint.rub < 1.2) { if (S.rub > .4) hint.rub += dt; say('Now rub, fast', x, yy, 34 * u, 1, 'center', 600) } else if (h.T > 44.5 && hint.hot < 2.4) { hint.hot += dt; say('Hold it there. At 50° your bees die too.', clamp(x, 170 * u, W - 170 * u), yy, 23 * u, 1) } } }
    if (msg) { msg.t += dt; say(msg.s, W / 2, H * .14, 26 * u, clamp(msg.t * 3, 0, 1) * clamp(3 - msg.t, 0, 1)); if (msg.t > 3) msg = null }
    if (S.phase == 'lost' || S.phase == 'won') { overT += dt; const a = sm(.5, 1.6, overT), w = S.phase == 'won'; x2.fillStyle = `rgba(8,4,1,${.42 * a})`; x2.fillRect(0, 0, W, H); say(w ? 'First frost' : 'The nest is lost', W / 2, H * .36, Math.min(78 * u, W * .12), a, 'center', 600); say(w ? 'The hornets die with the cold. Your bees do not.' : S.grubs <= 0 ? 'They carried off the last of the young.' : 'There were too few of you left to hold her.', W / 2, H * .36 + 44 * u, Math.min(24 * u, W * .043), a); say(`${S.cooked} hornets cooked   ·   day ${S.day}   ·   ${S.alive.toLocaleString('en')} bees left`, W / 2, H * .36 + 100 * u, Math.min(26 * u, W * .043), sm(1.2, 2, overT), 'center', 600); best = Math.max(best, S.cooked); say(touch ? 'Touch to try again' : 'Press to try again', W / 2, H * .36 + 160 * u, Math.min(26 * u, W * .05), sm(2, 2.6, overT) * (.7 + .3 * Math.sin(tm * 3))) }
  }

  // ---------------------------------------------------------------- time
  function advance(dt) {
    tm += dt; slow = Math.max(0, slow - dt); const k = slow > 0 ? .28 : 1; let left = dt * k; while (left > 1e-5) { const s = Math.min(1 / 60, left); S.step(s); left -= s } shake = Math.max(0, shake - dt * 1.4); pushK = Math.max(0, pushK - dt * .9); grey = lerp(grey, S.phase == 'lost' ? .7 : 0, dt * 1.2);
    events(); for (const p of par) { p.t += dt; for (let i = 0; i < 3; i++) p.p[i] += p.v[i] * dt; if (p.g) p.v[1] += p.g * dt; if (p.k == 1 && !p.mote) { p.v[0] *= .96; p.v[1] *= .96; p.v[2] *= .96 } if (p.k == 2) p.p[0] += Math.sin(p.t * 2.2 + p.f) * dt * 3 } for (let i = par.length - 1; i >= 0; i--) if (par[i].t > par[i].T) { const m = par[i].mote; par.splice(i, 1); if (m) mote() } if (rnd() < dt * .22) leaf(); for (const h of S.hornets) if (h.T > 40 && h.n > 40 && rnd() < dt * 9) { const w = toWorld(h.u + (rnd() - .5) * 3, h.v + (rnd() - .5) * 2, 3); par.push({ k: 1, p: w, v: [(rnd() - .5) * 1.5, 3 + rnd() * 2, 1], s: .6, c: [.6, .55, .5, .1], t: 0, T: 1.5, grow: 1.6 }) }
    if (sound) sound.frame(S, tm, view); if (GAME.track) GAME.track.push(Sound.sample(S))
  }
  window.GAME = { get S() { return S }, R, view, step(n = 1) { for (let i = 0; i < n; i++) advance(1 / (opt.step || 30)); picture(); words(1 / (opt.step || 30)); return this.state() }, blind(n = 1) { for (let i = 0; i < n; i++) { advance(1 / (opt.step || 30)); words(1 / (opt.step || 30)) } return this.state() }, state() { return { t: tm, phase: S.phase, day: S.day, tDay: S.tDay, alive: S.alive, grubs: S.grubs, cooked: S.cooked, out: S.out, rub: S.rub, hornets: S.hornets.map(h => ({ id: h.id, st: h.st, u: +h.u.toFixed(1), v: +h.v.toFixed(1), n: h.n, T: +h.T.toFixed(1), dose: +h.dose.toFixed(1) })) } }, screen(u, v) { return spot(u, v, .4) }, start() { S.start(); ever = true }, restart: fresh, jump(d) { S.day = d - 1; S.phase = 'dusk'; S.phaseT = 3.99; S.hornets.length = 0; S.plan.length = 0 } };
  $('wait').remove(); if (opt.step) { GAME.step(1); GAME.ready = true; return }

  // keep the frame rate: lower the finest things first, and only when it is really needed
  let last = performance.now(), acc = 0, cnt = 0, level = 0; const levels = [{}, { ms: 2 }, { sh: 1024 }, { ss: .8 }, { ms: 1, ss: .7 }, { ss: .55 }];
  requestAnimationFrame(function loop(now) {
    const dt = Math.min(.05, (now - last) / 1000); if (document.hidden) { last = now; requestAnimationFrame(loop); return } acc += now - last; cnt++; last = now; if (acc > 1600) { const ms = acc / cnt; if (ms > 21 && level < levels.length - 1 && tm > 1) { Object.assign(Q, levels[++level]); R.size(W * dpr, H * dpr, Q) } acc = cnt = 0; GAME.ms = ms; GAME.level = level }
    advance(dt); picture(); words(dt); requestAnimationFrame(loop)
  }); GAME.ready = true
}
main().catch(e => { console.error(e); const n = $('no'); n.style.display = 'flex' });
