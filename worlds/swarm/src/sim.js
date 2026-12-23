// The living part. No drawing here, so it also runs in node (see making/bot.mjs).
// Units are centimetres and seconds on the unrolled face of the trunk: u to the right, v up, z out of the bark.
const TAU = Math.PI * 2, clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
const wrap = a => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI };
function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }

// What is real and what is squeezed. Temperatures are the published ones; ten minutes is squeezed into a few seconds.
const RULE = {
  air: 24, kill: 45, bees: 50,   // hornet starts to die at 45 C in the ball's stale air, bees at 50
  dose: 6,                       // degree-seconds above 44 that finish her
  power: 5.8, cool: 15, full: 170, cap: 240, pin: 80
};
const IN = 0, WALK = 1, FLY = 2, CLING = 3, FALL = 4, GONE = 5;

// Places on a hornet for bees to hold, inner layer first.
const SLOTS = (() => {
  const s = []; for (const [n, a, b, c] of [[62, 1.75, .82, .78], [92, 2.05, 1.32, 1.2], [130, 2.3, 1.8, 1.65]]) {
    const l = []; for (let i = 0; i < n * 1.35; i++) { const y = 1 - 2 * (i + .5) / (n * 1.35), r = Math.sqrt(1 - y * y), t = i * 2.39996; const p = [y * a - .35, Math.cos(t) * r * b, Math.sin(t) * r * c]; if (p[2] > -.62) l.push([...p, y / a, Math.cos(t) * r / b, Math.sin(t) * r / c]) }
    const R = rng(n); l.sort(() => R() - .5); s.push(...l)
  } return s
})();

function Sim(o) {
  const N = o.N, R = rng(o.seed || 1), hole = o.hole, hAt = o.hAt || (() => 0);
  const f32 = () => new Float32Array(N), S = {
    N, st: new Uint8Array(N), u: f32(), v: f32(), z: f32(), a: f32(), w: f32(), ex: f32(), ph: f32(), wing: f32(), sd: f32(), vet: f32(), lay: f32(),
    vu: f32(), vv: f32(), t: f32(), T: f32(), u0: f32(), v0: f32(), z0: f32(), u1: f32(), v1: f32(), arc: f32(), slot: new Int16Array(N), hid: new Int16Array(N).fill(-1), hot: f32(),
    hornets: [], fingers: [], marks: [], ev: [], W: o.W, H: o.H, hole,
    time: 0, day: 0, tDay: 0, light: 0, plan: [], grubs: 10, cooked: 0, lostBees: 0, alive: N, phase: 'wait', phaseT: 0, out: 0, rub: 0, dead: 0
  };
  for (let i = 0; i < N; i++) { S.sd[i] = R(); S.ph[i] = R() * 9; S.a[i] = R() * TAU; S.st[i] = IN; if (i < N * .3) { const r = 2 + Math.pow(R(), .7) * 13, t = R() * TAU; place(i, hole.u + Math.cos(t) * r * 1.15, hole.v + Math.sin(t) * r * .8) } }
  function place(i, u, v) { S.st[i] = WALK; S.u[i] = clamp(u, -S.W, S.W); S.v[i] = clamp(v, -S.H, S.H); S.z[i] = 0; S.ex[i] = 0 }
  const inHole = (u, v, k = 1) => { const x = (u - hole.u) / (hole.a * k), y = (v - hole.v) / (hole.b * k); return x * x + y * y < 1 };

  // ---- neighbours: counting sort into cells
  const C = 1.1; let gw, gh, head, item; function grid() {
    gw = Math.ceil(S.W * 2 / C) + 2; gh = Math.ceil(S.H * 2 / C) + 2; if (!head || head.length < gw * gh + 1) head = new Int32Array(gw * gh + 1); if (!item) item = new Int32Array(N); head.fill(0);
    const c = i => ((S.v[i] + S.H) / C + 1 | 0) * gw + ((S.u[i] + S.W) / C + 1 | 0);
    for (let i = 0; i < N; i++) if (S.st[i] == WALK) head[c(i)]++; let s = 0; for (let k = 0; k <= gw * gh; k++) { s += head[k]; head[k] = s } for (let i = 0; i < N; i++) if (S.st[i] == WALK) item[--head[c(i)]] = i
  }

  // ---- the day's attackers
  function plan(d) {
    const p = [], add = (t, scout, k = 1) => p.push({ t, scout, side: R() * TAU, k });
    if (d == 1) { add(.4, 1); add(17, 1); add(30, 0); add(33, 0) }
    else if (d == 2) { add(1.5, 1); add(9, 0); add(12, 0); add(26, 1); add(29, 0); add(30, 0) }
    else if (d == 3) { add(1.5, 0); add(3, 0); add(16, 1); add(18, 0); add(20, 0); add(33, 0); add(34, 0); add(35, 0) }
    else { const w = 3 + (d > 4); for (let g = 0; g < w; g++) { const n = d - 1 + (g == w - 1); for (let k = 0; k < n; k++) add(1.5 + g * 15 + k * 1.3, k == 0 && g == 0) } }
    return p
  }
  function nextDay() { S.day++; S.tDay = 0; S.phase = 'day'; S.phaseT = 0; S.plan = plan(S.day); S.marks.length = 0; S.ev.push({ k: 'day', d: S.day }) }
  S.start = () => { if (S.phase == 'wait') nextDay() };

  function spawn(p) {
    const s = Math.cos(p.side) >= 0 ? 1 : -1, first = S.day == 1 && !S.hornets.length && S.cooked == 0;
    const tu = first ? hole.u + Math.min(9, S.W * .55) : clamp(hole.u + s * (S.W * .5 + R() * S.W * .4), -S.W + 2, S.W - 2), tv = first ? hole.v - 3.5 : clamp(hole.v + (R() - .5) * S.H * 1.5, -S.H + 3, S.H - 3);
    S.hornets.push({ id: S.nid = (S.nid || 0) + 1, scout: p.scout, st: 'in', t: 0, u: tu + s * 26, v: tv + 9, z: 26, u0: tu + s * 30, v0: tv + 10 + R() * 6, z0: 30, tu, tv, a: Math.atan2(hole.v - tv, hole.u - tu), T: RULE.air, dose: 0, n: 0, sl: new Int32Array(SLOTS.length).fill(-1), bite: .6, shake: .8, walk: 0, wing: 1, ph: R() * 9, jaw: 0, rub: 0, sh: 0, idle: 9, grub: 0, look: 0, flex: 0, curl: 0, roll: 0, pitch: 0, hop: 0 });
    S.ev.push({ k: 'come', u: tu, v: tv })
  }

  function kill(i, u, v, how) { if (S.st[i] == CLING) drop(i); S.st[i] = FALL; S.t[i] = 0; S.vu[i] = (R() - .5) * 14; S.vv[i] = 4 + R() * 9; S.arc[i] = 8 + R() * 14; S.alive--; S.lostBees++; S.ev.push({ k: how || 'snap', u, v, z: S.z[i] }) }
  function drop(i) { const h = S.hornets.find(h => h.id == S.hid[i]); if (h && h.sl[S.slot[i]] == i) { h.sl[S.slot[i]] = -1; h.n-- } S.hid[i] = -1 }
  function fly(i, u, v, arc, sp) { S.u0[i] = S.u[i]; S.v0[i] = S.v[i]; S.z0[i] = S.z[i]; S.u1[i] = clamp(u, -S.W, S.W); S.v1[i] = clamp(v, -S.H, S.H); S.arc[i] = arc; S.t[i] = 0; S.T[i] = Math.max(.12, Math.hypot(u - S.u[i], v - S.v[i]) / sp); S.st[i] = FLY }
  function cling(i, h) { // take the innermost free place
    let k = 0; while (k < h.sl.length && h.sl[k] >= 0) k++; if (k >= Math.min(h.sl.length, RULE.cap)) return false;
    h.sl[k] = i; h.n++; S.slot[i] = k; S.hid[i] = h.id; S.u0[i] = S.u[i]; S.v0[i] = S.v[i]; S.z0[i] = S.z[i]; S.t[i] = 0; S.T[i] = .16 + R() * .16; S.st[i] = CLING; S.vet[i] = Math.min(1, S.vet[i] + .34); return true
  }
  function burst(h, sp, die) { for (let k = 0; k < h.sl.length; k++) { const i = h.sl[k]; if (i < 0) continue; drop(i); if (R() < die) { kill(i, S.u[i], S.v[i]); continue } const a = Math.atan2(S.v[i] - h.v, S.u[i] - h.u) + (R() - .5) * .7; fly(i, h.u + Math.cos(a) * (3 + R() * sp), h.v + Math.sin(a) * (3 + R() * sp), 1.5 + R() * 3.5, 16 + R() * 16); S.ex[i] = .25 } h.n = 0 }

  // ---- hands: position, how long it has been down, and how hard it is rubbing
  function hands(dt) {
    let best = 0; for (const f of S.fingers) {
      f.hold = f.on ? (f.hold || 0) + dt : 0; if (!f.tr) f.tr = []; f.tr.push(f.u, f.v, dt); while (f.tr.length > 48) f.tr.splice(0, 3);
      let path = 0, T = 0, k = f.tr.length - 3; for (; k >= 3 && T < .24; k -= 3) { path += Math.hypot(f.tr[k] - f.tr[k - 3], f.tr[k + 1] - f.tr[k - 2]); T += f.tr[k + 2] }
      const net = Math.hypot(f.tr[f.tr.length - 3] - f.tr[k < 0 ? 0 : k], f.tr[f.tr.length - 2] - f.tr[(k < 0 ? 0 : k) + 1]); const r = f.on && T > .05 ? clamp((path - net) / T / 34, 0, 1.15) : 0; f.rub = lerp(f.rub || 0, r, 1 - Math.exp(-dt * 9)); best = Math.max(best, f.rub)
    } S.rub = best
  }

  // ---- hornets
  function hornet(h, dt) {
    h.t += dt; h.ph += dt * (h.st == 'walk' ? 9 : 3) * (h.walk + .1); h.jaw = Math.max(0, h.jaw - dt * 5);
    if (h.st == 'dead') { h.vz = (h.vz || 0); h.v += h.vy * dt; h.vy -= 60 * dt; h.z += 7 * dt; h.u += h.vx * dt; h.roll += h.vr * dt; h.pitch += h.vr * .6 * dt; h.curl = Math.min(1, h.curl + dt * 3); h.T = lerp(h.T, 24, dt * .4); if (h.t > 2.2) h.gone = 1; return }
    if (h.st == 'in') {
      const k = Math.min(1, h.t / 1.5), e = 1 - Math.pow(1 - k, 2.2); h.u = lerp(h.u0, h.tu, e); h.v = lerp(h.v0, h.tv, e) + Math.sin(h.t * 9) * .5 * (1 - k); h.z = lerp(h.z0, .0, Math.pow(e, 1.15)) + (k > .8 ? 0 : 1); h.wing = 1; h.pitch = -.5 * (1 - k); h.walk = 0;
      if (k >= 1) { h.st = 'walk'; h.t = 0; h.z = 0; h.pitch = 0; S.ev.push({ k: 'land', u: h.u, v: h.v }); for (let i = 0; i < N; i++) if (S.st[i] == WALK && Math.hypot(S.u[i] - h.u, S.v[i] - h.v) < 3.4) { const a = Math.atan2(S.v[i] - h.v, S.u[i] - h.u); fly(i, h.u + Math.cos(a) * (4.5 + R() * 3), h.v + Math.sin(a) * (4.5 + R() * 3), 1.5, 26) } } return
    }
    if (h.st == 'leave') { h.wing = Math.min(1, h.wing + dt * 5); const s = h.u >= hole.u ? 1 : -1; h.a += wrap((s > 0 ? .5 : Math.PI - .5) - h.a) * dt * 4; const k = Math.max(0, h.t - .35); h.u += s * k * 26 * dt; h.v += k * 14 * dt; h.z += k * 34 * dt; h.pitch = -.35 * Math.min(1, k * 3); if (h.t > 2.2) { h.gone = 1; if (h.scout && h.marked) { S.ev.push({ k: 'told' }); for (let j = 0; j < 3; j++) S.plan.push({ t: S.tDay + 7 + j * 1.1, scout: 0, side: R() * TAU }) } else S.plan.push({ t: S.tDay + 6, scout: 0, side: R() * TAU }) } return }
    if (h.st == 'inside') { h.z = -3; if (h.t > 3.2) { if (S.grubs > 0) { S.grubs--; h.grub = 1; S.ev.push({ k: 'grub', u: hole.u, v: hole.v }) } h.st = 'leave'; h.t = 0; h.z = 0; h.a = Math.PI / 2; h.u = hole.u + (R() < .5 ? -1 : 1) * hole.a; h.scout = 0 } return }

    // on the bark
    const pin = clamp(h.n / RULE.pin, 0, 1), heat = clamp((h.T - 38) / 8, 0, 1); h.pin = pin; h.wing = Math.max(h.n && pin < 1 ? .5 : 0, h.wing - dt * 3);
    let rub = 0; for (const f of S.fingers) if (f.on && Math.hypot(f.u - h.u, f.v - h.v) < 4.6) rub = Math.max(rub, f.rub); h.rub = rub; h.sh += ((h.n > 20 ? rub : 0) - h.sh) * (1 - Math.exp(-dt * 5)); h.idle = rub > .25 || h.n < 5 ? 0 : h.idle + dt;
    const fill = Math.min(1.12, h.n / RULE.full); h.T += (RULE.power * h.sh * fill - (h.T - RULE.air) / (5 + (RULE.cool - 5) * Math.min(1, fill))) * dt; h.T = Math.max(RULE.air, h.T);
    if (h.T >= RULE.kill && h.n > 12) h.dose += dt * (h.T - 44); h.flex = pin * (1 - h.dose / RULE.dose) * Math.sin(h.t * 13) * (.3 + heat * .5);
    if (h.dose >= RULE.dose) { S.cooked++; S.ev.push({ k: 'cooked', u: h.u, v: h.v, T: h.T, n: h.n }); h.st = 'dead'; h.t = 0; h.vx = (R() - .5) * 8; h.vy = 7; h.vr = (R() < .5 ? -1 : 1) * (2 + R() * 3); burst(h, 6, 0); return }
    if (h.T > RULE.bees) { const p = dt * .5 * (h.T - RULE.bees + .5); for (let k = 0; k < h.sl.length; k++) if (h.sl[k] >= 0 && R() < p) { const i = h.sl[k]; kill(i, S.u[i], S.v[i], 'cook') } }
    // too few bees, and she throws them off
    h.shake -= dt; if (h.n && h.n < RULE.pin * .8 && h.shake < 0) { h.shake = .6; for (let k = 0; k < h.sl.length; k++) { const i = h.sl[k]; if (i < 0 || S.t[i] < S.T[i] || R() > .6) continue; drop(i); if (R() < .34) kill(i, S.u[i], S.v[i]); else { const a = R() * TAU; fly(i, h.u + Math.cos(a) * 6, h.v + Math.sin(a) * 6, 3, 30); S.ex[i] = .1 } } S.ev.push({ k: 'shake', u: h.u, v: h.v }) }
    // a ball nobody is working comes apart, hot balls more slowly
    if (h.idle > 2.2) for (let k = h.sl.length - 1; k >= 0; k--) { const i = h.sl[k]; if (i >= 0 && R() < dt * (.42 - heat * .2)) { drop(i); const a = Math.atan2(S.v[i] - h.v, S.u[i] - h.u); fly(i, h.u + Math.cos(a) * (3 + R() * 3), h.v + Math.sin(a) * (3 + R() * 3), 1.2, 14); S.ex[i] = 0 } }
    // look for the thickest crowd in front of her, and turn to it
    let bx = 0, by = 0, bn = 0; for (let i = (S.time * 60 | 0) % 3; i < N; i += 3) if (S.st[i] == WALK && S.ex[i] > .3) { const dx = S.u[i] - h.u, dy = S.v[i] - h.v, d = Math.hypot(dx, dy); if (d < 6.5) { bx += dx / d; by += dy / d; bn++ } }
    const dx = hole.u - h.u, dy = hole.v - h.v, dh = Math.hypot(dx / hole.a, dy / hole.b); let want = Math.atan2(dy, dx), turn = 2.2; if (bn > 4) { want = Math.atan2(by, bx); turn = 1.9; h.look = 1 } else h.look = Math.max(0, h.look - dt * 2);
    if (h.st == 'mark') { h.flex = .55 + Math.sin(h.t * 16) * .25; h.walk = 0; if (pin > .5) { h.st = 'walk'; h.t = 0 } else if (h.t > 3.4) { h.marked = 1; S.marks.push({ u: h.u - Math.cos(h.a) * 1.6, v: h.v - Math.sin(h.a) * 1.6, t: S.time }); S.ev.push({ k: 'mark', u: h.u, v: h.v }); h.st = 'leave'; h.t = 0; if (h.n) burst(h, 5, .1) } }
    else {
      h.a = wrap(h.a + clamp(wrap(want - h.a), -1, 1) * turn * dt * (1 - pin * .97)); const go = (bn > 4 ? .15 : 1) * (1 - pin) * (Math.sin(h.t * 1.7 + h.id) > -.55 ? 1 : 0); h.walk = lerp(h.walk, go, dt * 8);
      if (pin < 1) { h.u += Math.cos(h.a) * 3.1 * go * dt; h.v += Math.sin(h.a) * 3.1 * go * dt } else h.walk = .8 * (1 - h.dose / RULE.dose);
      if (h.scout && !h.marked && dh < 2.6 && pin < .5) { h.st = 'mark'; h.t = 0 } if (!h.scout && dh < 1.15 && pin < .6) { if (h.n) burst(h, 5, .1); h.st = 'inside'; h.t = 0; S.ev.push({ k: 'enter', u: h.u, v: h.v }) }
    }
    // jaws: whoever is in front of her face
    h.bite -= dt; if (h.bite < 0) { const mx = h.u + Math.cos(h.a) * 2.3, my = h.v + Math.sin(h.a) * 2.3; let b = -1, bd = 1.5; for (let i = 0; i < N; i++) if (S.st[i] == WALK) { const d = Math.hypot(S.u[i] - mx, S.v[i] - my); if (d < bd) { bd = d; b = i } } if (b < 0 && pin > .3 && R() < .35) for (let k = 0; k < 20; k++) if (h.sl[k] >= 0 && SLOTS[k][0] > .6) { b = h.sl[k]; break } if (b >= 0) { kill(b, mx, my); h.jaw = 1; h.bite = .14 + pin * 1.4 } else h.bite = .05 }
  }

  // ---- bees
  function bees(dt) {
    const F = S.fingers.filter(f => f.on || f.hover), H = S.hornets.filter(h => h.st == 'walk' || h.st == 'mark'); let out = 0; grid();
    for (let i = 0; i < N; i++) {
      const st = S.st[i]; if (st == IN || st == GONE) continue; if (st != FALL) out++;
      if (st == FALL) { S.t[i] += dt; S.u[i] += S.vu[i] * dt; S.v[i] += S.vv[i] * dt; S.vv[i] -= 62 * dt; S.z[i] += S.arc[i] * dt; S.a[i] += S.sd[i] * 14 * dt; S.wing[i] = 0; S.hot[i] *= 1 - dt * 2; if (S.t[i] > 1.6) S.st[i] = GONE; continue }
      if (st == CLING) { S.t[i] += dt; S.wing[i] = Math.max(.12, S.wing[i] - dt * 6); continue } // placed by the hornet below
      S.hot[i] *= 1 - Math.min(1, dt * .9);
      if (st == FLY) { S.t[i] += dt; const k = Math.min(1, S.t[i] / S.T[i]); S.a[i] += wrap(Math.atan2(S.v1[i] - S.v0[i], S.u1[i] - S.u0[i]) - S.a[i]) * Math.min(1, dt * 12); S.u[i] = lerp(S.u0[i], S.u1[i], k); S.v[i] = lerp(S.v0[i], S.v1[i], k); S.z[i] = S.z0[i] * (1 - k) + S.arc[i] * 4 * k * (1 - k); S.wing[i] = 1; if (k >= 1) { S.st[i] = WALK; S.z[i] = 0; S.vu[i] = S.vv[i] = 0; S.lay[i] = 0; if (S.z0[i] < -9) S.st[i] = IN } }
      let u = S.u[i], v = S.v[i], ex = S.ex[i], f = null, fd = 1e9; for (const q of F) { const d = Math.hypot(q.u - u, q.v - v); if (d < fd) { fd = d; f = q } }
      const on = f && f.on, reach = on ? 5 + 5 * Math.min(1, f.hold / .8) : 3.2;
      if (f && fd < reach) ex = Math.min(1, ex + dt * (on ? 7 : 1.2) * (1.15 - fd / reach) * (1 + S.vet[i])); ex = Math.max(0, ex - dt * (on ? .25 : .6)); if (!on && ex > .42 && fd < reach) ex = .42;
      if (st == WALK) {
        let fx = 0, fy = 0, n = 0, below = 0, mex = 0; const cx = (u + S.W) / C + 1 | 0, cy = (v + S.H) / C + 1 | 0;
        for (let gy = cy - 1; gy <= cy + 1; gy++) for (let gx = cx - 1; gx <= cx + 1; gx++) { const c = gy * gw + gx; if (c < 0 || c >= gw * gh) continue; for (let q = head[c]; q < head[c + 1] && n < 26; q++) { const j = item[q]; if (j == i) continue; const dx = u - S.u[j], dy = v - S.v[j], d2 = dx * dx + dy * dy; if (d2 > 1.21) continue; const d = Math.sqrt(d2) + 1e-3; n++; if (S.ex[j] > mex) mex = S.ex[j]; if (d < .55 && j < i) below++; const r = .66 - ex * .1; if (d < r) { const k = (r - d) * 95; fx += dx / d * k; fy += dy / d * k } } }
        // alarm passes from bee to bee, further than the hand itself reaches
        if (on && mex > ex + .15 && fd < reach * 1.5) ex += (mex - ex) * dt * 3; const lay = Math.min(5, below) * .36; S.lay[i] += (lay - S.lay[i]) * Math.min(1, dt * 7); S.z[i] = S.lay[i];
        let sp = 0, ta = S.a[i]; if (f && ex > .12) { const dx = f.u - u, dy = f.v - v; ta = Math.atan2(dy, dx); if (fd < 1.1) ta += 1.5; sp = (on ? 6 + 24 * ex : 3.2) * Math.min(1, .25 + fd / 3) * clamp(1.25 - n * .055, .12, 1); /* no room, no hurry: the crowd spreads out instead of vanishing into a point */ if (on && ex > .5 && fd > 4.2 && n < 12 && R() < dt * 4) { S.ex[i] = ex; const r = 1 + Math.sqrt(R()) * 3.2, t = R() * TAU; fly(i, f.u + Math.cos(t) * r, f.v + Math.sin(t) * r, .8 + fd * .14 + R(), 42 + R() * 18); continue } }
        else { const k = S.time * .35 + S.sd[i] * 50, p = Math.sin(k * 2.3 + S.sd[i] * 90); if (p > -.1) { sp = 1.6 + S.sd[i] * 1.6; const dx = hole.u - u, dy = hole.v - v, d = Math.hypot(dx, dy); S.a[i] += (Math.sin(k * 5.1) * 2.2) * dt; ta = S.a[i]; if (d > 7 + S.sd[i] * 9) ta = S.a[i] + wrap(Math.atan2(dy, dx) - S.a[i]) * .5; if (d > 24) sp = 6 } }
        if (on && fd < 9) S.a[i] += wrap(Math.atan2(f.v - v, f.u - u) - S.a[i]) * Math.min(1, dt * 9); else S.a[i] += wrap(ta - S.a[i]) * Math.min(1, dt * (4 + ex * 10));
        // round the lip of the nest, not through it, unless going home
        if (inHole(u, v, 1.05) && !(S.out > S.target && ex < .1)) { const dx = u - hole.u, dy = v - hole.v, d = Math.hypot(dx, dy) + .01; fx += dx / d * 40; fy += dy / d * 20 } else if (inHole(u, v, .8) && ex < .1 && S.out > S.target) { S.st[i] = IN; continue }
        for (const h of H) { const dx = u - h.u, dy = v - h.v, d = Math.hypot(dx, dy); if (ex < .3) { if (d < 4.6) { const k = (4.6 - d) * 22; fx += dx / d * k; fy += dy / d * k; sp = Math.max(sp, 7) } } else if (d < 3.4 && R() < dt * 16) { S.ex[i] = ex; const fr = Math.abs(wrap(Math.atan2(dy, dx) - h.a)) < .7; if (fr && h.n < RULE.pin && R() < .55) { kill(i, u, v); h.jaw = 1; h.bite = .14; break } if (cling(i, h)) break } }
        if (S.st[i] != WALK) continue;
        S.vu[i] += (Math.cos(ta) * sp + fx - S.vu[i]) * Math.min(1, dt * 11); S.vv[i] += (Math.sin(ta) * sp + fy - S.vv[i]) * Math.min(1, dt * 11); const m = Math.hypot(S.vu[i], S.vv[i]), mx = 5 + ex * 34; if (m > mx) { S.vu[i] *= mx / m; S.vv[i] *= mx / m }
        S.u[i] = clamp(u + S.vu[i] * dt, -S.W, S.W); S.v[i] = clamp(v + S.vv[i] * dt, -S.H, S.H); S.w[i] = Math.min(1, m / 5); S.ph[i] += dt * Math.min(26, 3 * m); S.wing[i] = Math.max(ex > .7 ? .25 : 0, S.wing[i] - dt * 5)
      } S.ex[i] = ex
    } S.out = out;
    // the nest pours out when it smells trouble
    S.target = N * (S.phase == 'wait' ? .3 : .42); const f = F.find(f => f.on && Math.hypot(f.u - hole.u, f.v - hole.v) < 24); let rate = f ? 620 : out < S.target ? 60 : 0; S.pour = (S.pour || 0) + rate * dt; let need = S.pour | 0; S.pour -= need; if (S.out > N * .93) need = 0;
    for (let k = 0; k < N && need > 0; k++) { S.scan = ((S.scan || 0) + 1) % N; const i = S.scan; if (S.st[i] != IN) continue; need--; const a = R() * TAU; S.u[i] = hole.u + Math.cos(a) * hole.a * .6; S.v[i] = hole.v + Math.sin(a) * hole.b * .7; S.z[i] = -1.5; S.ex[i] = f ? .8 : 0; S.st[i] = WALK; if (f) { const r = Math.sqrt(R()) * 2.2, t = R() * TAU; fly(i, f.u + Math.cos(t) * r, f.v + Math.sin(t) * r, 1.5 + R() * 3, 34 + R() * 20) } else fly(i, hole.u + Math.cos(a) * hole.a * 1.5, hole.v + Math.sin(a) * hole.b * 1.3, .2, 5) }
  }

  // bees holding a hornet: follow their place on her
  function ball(h, dt) {
    if (!h.n) return; const c = Math.cos(h.a), s = Math.sin(h.a), g = clamp((h.T - 30) / 17, 0, 1.25), round = clamp(h.n / 150, 0, 1), sh = h.sh * .16 + .02;
    for (let k = 0; k < h.sl.length; k++) { const i = h.sl[k]; if (i < 0) continue; const q = SLOTS[k], e = clamp(S.t[i] / S.T[i], 0, 1), j = S.time * 40 + S.sd[i] * 99; let x = q[0], y = q[1], z = q[2] + .15; x = x * (1 - round * .22) - .1 + Math.sin(j) * sh; y = y * (1 + round * .12) + Math.sin(j * 1.31) * sh; z = z + Math.sin(j * .77) * sh * .7; const u = h.u + x * c - y * s, v = h.v + x * s + y * c; S.u[i] = lerp(S.u0[i], u, e); S.v[i] = lerp(S.v0[i], v, e); S.z[i] = lerp(S.z0[i], z + .5, e) + 4 * e * (1 - e) * .7; if (e < 1) S.wing[i] = 1; S.hot[i] += (g * (.55 + .45 * S.sd[i]) - S.hot[i]) * Math.min(1, dt * 3); S.ph[i] += dt * 8 }
  }

  S.step = dt => {
    S.time += dt; hands(dt); if (S.phase == 'day') {
      S.tDay += dt; for (let k = S.plan.length - 1; k >= 0; k--) if (S.plan[k].t <= S.tDay && S.hornets.length < 9) { spawn(S.plan[k]); S.plan.splice(k, 1) }
      if (!S.plan.length && !S.hornets.length) { S.phase = 'dusk'; S.phaseT = 0; S.ev.push({ k: 'dusk', d: S.day }) }
      if (S.grubs <= 0 || S.alive < N * .1) { S.phase = 'lost'; S.phaseT = 0; S.ev.push({ k: 'lost' }) }
    } else { S.phaseT += dt; if (S.phase == 'dusk' && S.phaseT > 4) { if (S.day >= 5) { S.phase = 'won'; S.phaseT = 0; S.ev.push({ k: 'won' }) } else { let born = Math.round(N * .09); for (let i = 0; i < N && born; i++) if (S.st[i] == GONE) { S.st[i] = IN; S.vet[i] = 0; S.hot[i] = 0; S.alive++; born-- } nextDay() } } }
    for (const h of S.hornets) hornet(h, dt); bees(dt); for (const h of S.hornets) ball(h, dt); S.hornets = S.hornets.filter(h => { if (h.gone && h.n) burst(h, 3, 0); return !h.gone })
  };
  S.target = N * .3; return S
}
if (typeof module != 'undefined') module.exports = { Sim, RULE, SLOTS, clamp, lerp, wrap, rng };
