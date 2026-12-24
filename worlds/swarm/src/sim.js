// The living part. No drawing here, so it also runs in node (see making/bot.js).
// Units are centimetres and seconds on the unrolled face of the trunk: u to the right, v up, z out of the bark.
const TAU = Math.PI * 2, clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
const wrap = a => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI }, sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) };
function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }

// What is real and what is squeezed. The temperatures are the published ones; ten minutes is squeezed into seconds.
const RULE = {
  air: 24, kill: 45, bees: 50,   // a hornet starts to die at 45 C in the ball's stale air, bees at 50
  dose: 13,                      // how much heat above 44 finishes her: three seconds at 47, one at 51
  power: 8, full: 170, cap: 240, pin: 80, keep: 150, // past this many, a ball holds her with nobody working it
  tau: n => lerp(7, 22, sm(70, 220, n)),   // a bigger ball keeps its heat longer: less skin for its size
  hold: n => n > 150 ? 17 : lerp(2.5, 10, sm(70, 150, n)),  // and holds together longer when nobody works it
  hover: 3,                      // seconds she hangs in the air, looking for a place to land
  guard: 13,                     // seconds your scent stays where you lifted, and bees with it
  inside: 2.6, carry: 3          // seconds she needs to pull a young one out, and to get away with it
};
const IN = 0, WALK = 1, FLY = 2, CLING = 3, FALL = 4, GONE = 5;
// the three things hornets come to do
const KIND = { scout: { s: .86, speed: 3.6 }, raider: { s: 1, speed: 3.1 }, butcher: { s: 1.2, speed: 4.6 } };

// Places on a hornet for bees to hold, inner layer first.
const SLOTS = (() => {
  const s = []; for (const [n, a, b, c] of [[62, 1.75, .82, .78], [92, 2.05, 1.32, 1.2], [130, 2.3, 1.8, 1.65]]) {
    const l = []; for (let i = 0; i < n * 1.35; i++) { const y = 1 - 2 * (i + .5) / (n * 1.35), r = Math.sqrt(1 - y * y), t = i * 2.39996; const p = [y * a - .35, Math.cos(t) * r * b, Math.sin(t) * r * c]; if (p[2] > -.62 && !(p[0] > .95 && Math.abs(p[1]) < .8 && p[2] > -.3)) l.push([...p, y / a, Math.cos(t) * r / b, Math.sin(t) * r / c]) }
    const R = rng(n); l.sort(() => R() - .5); s.push(...l)
  } return s
})();

function Sim(o) {
  const N = o.N, R = rng(o.seed || 1), hole = o.hole, f32 = () => new Float32Array(N), S = {
    N, st: new Uint8Array(N), own: new Uint8Array(N), u: f32(), v: f32(), z: f32(), a: f32(), w: f32(), ex: f32(), ph: f32(), wing: f32(), sd: f32(), vet: f32(), tire: f32(), lay: f32(), hot: f32(),
    vu: f32(), vv: f32(), t: f32(), T: f32(), u0: f32(), v0: f32(), z0: f32(), u1: f32(), v1: f32(), arc: f32(), slot: new Int16Array(N), hid: new Int16Array(N).fill(-1),
    hornets: [], fingers: [], posts: [], home: [], marks: [], ev: [], W: o.W, H: o.H, hole, time: 0, day: 0, tDay: 0, plan: [], grubs: 10, cooked: 0, alive: N, phase: 'wait', phaseT: 0, out: 0, rub: 0,
    why: { jaws: 0, face: 0, thrown: 0, heat: 0, robbed: 0, robbedBusy: 0 }, target: N * .3
  };
  for (let i = 0; i < N; i++) { S.sd[i] = R(); S.ph[i] = R() * 9; S.a[i] = R() * TAU; S.st[i] = IN; if (i < N * .3) { const r = 2 + Math.pow(R(), .7) * 13, t = R() * TAU; S.st[i] = WALK; S.u[i] = clamp(hole.u + Math.cos(t) * r * 1.15, -S.W, S.W); S.v[i] = clamp(hole.v + Math.sin(t) * r * .8, -S.H, S.H) } }
  const inHole = (u, v, k = 1) => { const x = (u - hole.u) / (hole.a * k), y = (v - hole.v) / (hole.b * k); return x * x + y * y < 1 };

  // ---- neighbours: counting sort into cells
  const C = 1.1; let gw, gh, head, item; function grid() {
    gw = Math.ceil(S.W * 2 / C) + 2; gh = Math.ceil(S.H * 2 / C) + 2; if (!head || head.length < gw * gh + 1) head = new Int32Array(gw * gh + 1); if (!item) item = new Int32Array(N); head.fill(0);
    const c = i => ((S.v[i] + S.H) / C + 1 | 0) * gw + ((S.u[i] + S.W) / C + 1 | 0);
    for (let i = 0; i < N; i++) if (S.st[i] == WALK) head[c(i)]++; let s = 0; for (let k = 0; k <= gw * gh; k++) { s += head[k]; head[k] = s } for (let i = 0; i < N; i++) if (S.st[i] == WALK) item[--head[c(i)]] = i
  }

  // ---- the day's attackers: [seconds, who]
  const DAYS = [null,
    [[.2, 'raider'], [4.8, 'raider', -1], [6, 'scout', 1], [21, 'butcher']], // one to learn on; then, once she is dealt with, two at once from opposite sides, slowly; then a big one
    [[1.5, 'raider'], [3.2, 'raider'], [18, 'butcher'], [21, 'raider'], [36, 'scout'], [38, 'raider']],
    [[1.5, 'raider'], [3, 'butcher'], [20, 'scout'], [21.6, 'raider'], [40, 'raider'], [41.2, 'raider'], [43.5, 'butcher']],
    [[1.5, 'raider'], [2.8, 'raider'], [5.5, 'butcher'], [24, 'scout'], [25.4, 'butcher'], [27.6, 'raider'], [47, 'raider'], [48.4, 'raider'], [51.5, 'butcher']],
    [[1.5, 'raider'], [2.6, 'raider'], [4.2, 'butcher'], [23, 'scout'], [24.2, 'butcher'], [26, 'raider'], [27.4, 'raider'], [48, 'raider'], [49.2, 'raider'], [50.4, 'raider'], [53, 'butcher']]];
  function nextDay() {
    S.day++; S.tDay = 0; S.phase = 'day'; S.phaseT = 0; S.plan = DAYS[Math.min(5, S.day)].map(([t, k, s]) => ({ t, k, side: s ? s > 0 ? 0 : Math.PI : R() * TAU, slow: s ? .68 : 1 })); S.marks.length = 0; const p = S.hornets.find(h => h.st == 'pose'); if (p) { p.st = 'walk'; p.t = 0; S.plan.shift(); S.ev.push({ k: 'land', u: p.u, v: p.v, kind: p.kind }) } S.ev.push({ k: 'day', d: S.day }) }
  S.start = () => { if (S.phase == 'wait') nextDay() };
  // face a lost day again, with what you had that morning
  S.resume = o => { S.day = o.day - 1; S.grubs = Math.max(5, o.grubs); S.cooked = o.cooked; let gone = N - Math.max(N * .75, o.alive); for (let i = N - 1; i >= 0 && gone >= 1; i--) if (S.st[i] == IN) { S.st[i] = GONE; S.alive--; gone-- } nextDay() };
  // the window changed shape: the same day goes on. The nest stays where it is, and only what would now be off the edge moves in
  S.fit = (W, H) => {
    const a = S.W, b = S.H, m = (x, o, from, to) => { const s = x > o ? 1 : -1, k = (to - s * o) / (from - s * o); return k < 1 ? o + (x - o) * k : x }, X = x => m(x, hole.u, a, W), Y = y => m(y, hole.v, b, H); S.W = W; S.H = H; for (const f of S.fingers) f.tr = []; if (W >= a && H >= b) return;
    for (const [q, f] of [[S.u, X], [S.u0, X], [S.u1, X], [S.v, Y], [S.v0, Y], [S.v1, Y]]) for (let i = 0; i < N; i++) q[i] = f(q[i]);
    for (const o of [...S.hornets, ...S.posts, ...S.home, ...S.marks]) for (const [k, f] of [['u', X], ['tu', X], ['u0', X], ['airU', X], ['v', Y], ['tv', Y], ['v0', Y], ['airV', Y]]) if (o[k] !== undefined) o[k] = f(o[k]); for (const h of S.hornets) h.base = undefined
  };
  // the first one is already here when you arrive, waiting for you to press
  S.pose = () => { spawn({ k: 'raider', side: 0 }); const h = S.hornets[0]; h.st = 'pose'; h.u = h.tu; h.v = h.tv; h.z = 0; h.wing = 0; S.ev.length = 0 };

  function spawn(p) {
    const s = Math.cos(p.side) >= 0 ? 1 : -1, first = S.day < 2 && S.cooked == 0 && !S.nid, K = KIND[p.k];
    const tu = first ? clamp(hole.u - 11, -S.W + 2.2, S.W - 2.5) /* on the sunlit side, where you can see her */ : clamp(hole.u + s * (S.W * .5 + R() * S.W * .4), -S.W + 2, S.W - 2), tv = first ? hole.v - Math.max(3.5, Math.sqrt(Math.max(0, 150 - (tu - hole.u) ** 2))) /* on a narrow screen she lands lower, so the walk is as long */ : clamp(hole.v + (R() - .5) * S.H * 1.5, -S.H + 3, S.H - 3);
    const lim = S.W * .5 /* near to us, so not too far to the side */, wait = Math.max(0, (p.t || 0) - S.tDay);
    S.hornets.push({ id: S.nid = (S.nid || 0) + 1, kind: p.k, s: K.s, speed: K.speed * (first ? .55 : p.slow || 1), pinN: RULE.pin * K.s * K.s, need: RULE.dose * K.s ** 3, st: wait > .4 ? 'hover' : 'in', t: 0, wait, airU: clamp(tu * .8 + s * 1.5, -lim, lim), airV: clamp(tv + 3, -S.H * .6, S.H * .5), u: tu + (first ? -1 : s) * 26, v: tv + 9, z: 26, u0: tu + (first ? -1 : s) * 30, v0: tv + 10 + R() * 6, z0: 30, tu, tv, a: Math.atan2(hole.v - tv, hole.u - tu), T: RULE.air, dose: 0, n: 0, sl: new Int32Array(SLOTS.length).fill(-1), bite: .6, shake: .8, walk: 0, wing: 1, ph: R() * 9, jaw: 0, sh: 0, idle: 9, grub: 0, look: 0, flex: 0, curl: 0, roll: 0, pitch: 0 });
    S.ev.push({ k: 'come', u: tu, v: tv, kind: p.k })
  }

  function kill(i, u, v, how) { if (S.st[i] == CLING) drop(i); S.st[i] = FALL; S.own[i] = 0; S.t[i] = 0; S.vu[i] = (R() - .5) * 14; S.vv[i] = 4 + R() * 9; S.arc[i] = 8 + R() * 14; S.alive--; S.why[how]++; S.ev.push({ k: how == 'heat' ? 'cook' : 'snap', u, v, z: S.z[i] }) }
  function drop(i) { const h = S.hornets.find(h => h.id == S.hid[i]); if (h && h.sl[S.slot[i]] == i) { h.sl[S.slot[i]] = -1; h.n-- } S.hid[i] = -1 }
  function fly(i, u, v, arc, sp) { S.u0[i] = S.u[i]; S.v0[i] = S.v[i]; S.z0[i] = S.z[i]; S.u1[i] = clamp(u, -S.W, S.W); S.v1[i] = clamp(v, -S.H, S.H); S.arc[i] = arc; S.t[i] = 0; S.T[i] = Math.max(.12, Math.hypot(u - S.u[i], v - S.v[i]) / sp); S.st[i] = FLY }
  function cling(i, h) { // take the innermost free place
    let k = 0; while (k < h.sl.length && h.sl[k] >= 0) k++; if (k >= Math.min(h.sl.length, RULE.cap)) return false;
    h.sl[k] = i; h.n++; S.slot[i] = k; S.hid[i] = h.id; S.own[i] = 0; S.u0[i] = S.u[i]; S.v0[i] = S.v[i]; S.z0[i] = S.z[i]; S.t[i] = 0; S.T[i] = .16 + R() * .16; S.st[i] = CLING; return true
  }
  // let go of her; bees that worked in the heat are spent for a while
  function free(i, h, a, r, sp, die, how) { drop(i); if (R() < die) { kill(i, S.u[i], S.v[i], how); return } fly(i, h.u + Math.cos(a) * r, h.v + Math.sin(a) * r, 1.2 + R() * 3, sp); S.ex[i] = 0; if (h.T > 34) { S.tire[i] = 5 + R() * 4; S.vet[i] = Math.min(1, S.vet[i] + .34) } }
  function burst(h, sp, die) { for (let k = 0; k < h.sl.length; k++) { const i = h.sl[k]; if (i >= 0) free(i, h, Math.atan2(S.v[i] - h.v, S.u[i] - h.u) + (R() - .5) * .7, 3 + R() * sp, 16 + R() * 16, die, 'thrown') } h.n = 0 }
  const landed = h => h.st == 'walk' || h.st == 'mark' || h.st == 'pose';

  // ---- hands: where, how fast, how long held still, and how hard it is rubbing
  function hands(dt) {
    let best = 0; S.fingers.forEach((f, id) => {
      f.id = id + 1; if (!f.tr) f.tr = []; const L = f.tr.length, sp = L ? Math.hypot(f.u - f.tr[L - 3], f.v - f.tr[L - 2]) / dt : 0; f.sp = lerp(f.sp || 0, sp, 1 - Math.exp(-dt * 14)); f.tr.push(f.u, f.v, dt); while (f.tr.length > 48) f.tr.splice(0, 3);
      let path = 0, T = 0, k = f.tr.length - 3; for (; k >= 3 && T < .24; k -= 3) { path += Math.hypot(f.tr[k] - f.tr[k - 3], f.tr[k + 1] - f.tr[k - 2]); T += f.tr[k + 2] } k = Math.max(0, k);
      const net = Math.hypot(f.u - f.tr[k], f.v - f.tr[k + 1]), r = f.on && T > .05 ? clamp((path - net) / T / 34, 0, 1.15) : 0; f.rub = lerp(f.rub || 0, r, 1 - Math.exp(-dt * 9)); best = Math.max(best, f.rub);
      // a ball stays in your hand while you are near it, so a thumb can rub beside it and still see it
      const d = h => Math.hypot(f.u - h.u, f.v - h.v), was = f.work; f.work = S.hornets.filter(h => landed(h) && h.n > h.pinN * .5 && d(h) < (h == was ? 5 : 3.7 * h.s) /* a new press has to touch the ball, or you could never gather beside one */).sort((a, b) => d(a) - d(b))[0] || (was && f.on && landed(was) && was.n > was.pinN * .35 && d(was) < 9 ? was : null);
      if (!f.work && f.on && f.grab) f.work = S.hornets.find(h => h.id == f.grab && landed(h) && h.n > h.pinN * .35 && d(h) < 10) || null; // pressed on its number, or on the side of the ball that stands out from the bark
      // lift your hand and the scent stays there for a while, and the bees with it
      if (f.had && !f.on) { f.grab = 0; if (f.drop) { for (let i = 0; i < N; i++) if (S.own[i] == f.id) S.own[i] = 0 } else if (!f.work && !was && f.n >= 40) leave(f) } f.had = f.on;
      if (f.on && !f.work) for (const p of S.posts) if (!p.go && (p.id == f.recall || Math.hypot(p.u - f.u, p.v - f.v) < 4.4)) { f.recall = 0; for (let i = 0; i < N; i++) if (S.own[i] == p.id) S.own[i] = f.id; f.scent = Math.max(f.scent || 0, Math.min(2.4, (p.n - 40) / 85)); p.n = 0; p.t = 99 } // press there again and they are yours again
      if (f.on) { f.hold = (f.hold || 0) + dt; f.off = 0; if (!f.work) f.scent = f.sp < 16 ? Math.min(4, (f.scent || 0) + dt) : Math.max(.15, f.scent - dt * 1.2) } else { f.hold = 0; f.off = (f.off || 0) + dt; f.scent = 0; if (f.off > .7) for (let i = 0; i < N; i++) if (S.own[i] == f.id) S.own[i] = 0 }
      f.reach = f.on ? (f.work ? f.rub > .12 && f.work.n < 100 * f.work.s ? 4.4 /* while there are too few, rubbing calls more of them onto her */ : 2.2 : 2.6 + 3.1 * Math.pow(f.scent, .8)) : 3.2; f.n = 0
    }); for (const p of S.posts) p.n = 0; for (let i = 0; i < N; i++) if (S.own[i]) { const q = who(S.own[i]); if (q) q.n++; else S.own[i] = 0 } S.rub = best;
    // guards wait facing out, and go for the first hornet that comes near and is not held yet
    for (const p of S.posts) { p.t += dt; const far = h => Math.hypot(h.u - p.u, h.v - p.v), up = h => h.st == 'walk' || h.st == 'mark'; const h = p.go ? S.hornets.find(h => h.id == p.go && up(h) && h.n < RULE.cap - 4 && far(h) < 14) : S.hornets.filter(h => up(h) && h.n < h.pinN && far(h) < 7.5).sort((a, b) => far(a) - far(b))[0]; if (h && (p.went = (p.went || 0) + dt) < 3.5) { if (!p.go) S.ev.push({ k: 'guard', u: p.u, v: p.v, n: p.n }); p.go = h.id; /* all of them, until she is buried */ const d = Math.hypot(h.u - p.u, h.v - p.v) + 1e-6, m = Math.min(d, 20 * dt); p.u += (h.u - p.u) / d * m; p.v += (h.v - p.v) / d * m } else if (p.go) p.t = 99; /* they have done what they were left for */ if (p.t > RULE.guard && (!p.go || p.t > 90) || p.n < 10) { p.gone = 1; for (let i = 0; i < N; i++) if (S.own[i] == p.id) S.own[i] = 0 } } S.posts = S.posts.filter(p => !p.gone)
  }
  const who = k => k > 2 ? S.posts.find(p => p.id == k) : S.fingers[k - 1];
  function leave(f) { // two places at most; a third takes over the oldest
    let id = [3, 4].find(k => !S.posts.some(p => p.id == k)); if (!id) { const o = S.posts.reduce((a, b) => a.t > b.t ? a : b); id = o.id; for (let i = 0; i < N; i++) if (S.own[i] == id) S.own[i] = 0; S.posts = S.posts.filter(p => p != o) }
    let n = 0; for (let i = 0; i < N; i++) if (S.own[i] == f.id) { S.own[i] = id; n++ } S.posts.push({ id, u: clamp(f.u, -S.W + 1, S.W - 1), v: clamp(f.v, -S.H + 1, S.H - 1), n, t: 0, on: true, post: 1, sp: 0, reach: 0, go: 0 }); S.ev.push({ k: 'post', u: f.u, v: f.v, n })
  }

  // ---- hornets
  function hornet(h, dt) {
    h.t += dt; h.ph += dt * (h.st == 'walk' ? 9 : 3) * (h.walk + .1); h.jaw = Math.max(0, h.jaw - dt * 5);
    if (h.st == 'pose') { h.jaw = Math.pow(Math.max(0, Math.sin(h.t * 1.1)), 6) * (.6 + .4 * Math.sin(h.t * 19)); h.look = 1; h.walk = .12; h.flex = .1 * Math.sin(h.t * 2.1); return }
    if (h.st == 'dead') { h.v += h.vy * dt; h.vy -= 60 * dt; h.z += 7 * dt; h.u += h.vx * dt; h.roll += h.vr * dt; h.pitch += h.vr * .6 * dt; h.curl = Math.min(1, h.curl + dt * 3); h.T = lerp(h.T, 24, dt * .4); if (h.t > 2.2) h.gone = 1; return }
    if (h.st == 'hover') { // they hang in front of the nest and look before they come down
      const k = Math.min(1, h.t / .9), e = 1 - Math.pow(1 - k, 3); h.u = lerp(h.u0, h.airU, e) + Math.sin(h.t * 2.3 + h.id) * .7 * e; h.v = lerp(h.v0, h.airV, e) + Math.sin(h.t * 3.3) * .45 * e; h.z = lerp(h.z0, 12, e) + Math.sin(h.t * 1.7) * .6 * e; h.wing = 1; h.walk = 0; h.look = 1; h.pitch = -.35 * (1 - e) - .1; h.a = wrap(h.a + clamp(wrap(Math.atan2(h.tv - h.v, h.tu - h.u) - h.a), -1, 1) * 4 * dt);
      if (h.t >= h.wait) { h.st = 'in'; h.t = 0; h.u0 = h.u; h.v0 = h.v; h.z0 = h.z; h.dive = .75; S.ev.push({ k: 'dive', u: h.tu, v: h.tv }) } return
    }
    if (h.st == 'in') {
      const k = Math.min(1, h.t / (h.dive || 1.5)), e = 1 - Math.pow(1 - k, h.dive ? 1.5 : 2.2); h.u = lerp(h.u0, h.tu, e); h.v = lerp(h.v0, h.tv, e) + Math.sin(h.t * 9) * .5 * (1 - k) * Math.min(1, h.t * 4); h.z = lerp(h.z0, 0, Math.pow(e, 1.15)) + (h.dive ? 0 : k > .8 ? 0 : 1); h.wing = 1; h.pitch = -.5 * (1 - k); h.walk = 0;
      if (k >= 1) { h.st = 'walk'; h.t = 0; h.z = 0; h.pitch = 0; S.ev.push({ k: 'land', u: h.u, v: h.v, kind: h.kind }); for (let i = 0; i < N; i++) if (S.st[i] == WALK && Math.hypot(S.u[i] - h.u, S.v[i] - h.v) < 3.4) { const a = Math.atan2(S.v[i] - h.v, S.u[i] - h.u); fly(i, h.u + Math.cos(a) * (4.5 + R() * 3), h.v + Math.sin(a) * (4.5 + R() * 3), 1.5, 26) } } return
    }
    if (h.st == 'leave') {
      h.wing = Math.min(1, h.wing + dt * 5); const s = h.u >= hole.u ? 1 : -1; h.a += wrap((s > 0 ? .5 : Math.PI - .5) - h.a) * dt * 4; const k = Math.max(0, h.t - .35); h.u += s * k * 26 * dt; h.v += k * 14 * dt; h.z += k * 34 * dt; h.pitch = -.35 * Math.min(1, k * 3);
      if (h.t > 2.2) { h.gone = 1; if (h.marked) { S.ev.push({ k: 'told' }); for (let j = 0; j < (S.day > 1 ? 3 : 1); j++) S.plan.push({ t: S.tDay + 6 + j * 1.1, k: j < 2 ? 'raider' : 'butcher', side: R() * TAU }) } else if (S.plan.length + S.hornets.length < [0, 4, 5, 7, 99, 99][Math.min(5, S.day)]) /* one that got away with it comes back, but early on not while there are plenty here */ S.plan.push({ t: S.tDay + [0, 16, 14, 11, 9, 9][Math.min(5, S.day)], k: 'raider', side: R() * TAU }) } return
    }
    if (h.st == 'inside') { // tearing at the comb, where you can see her
      const e = Math.min(1, h.t * 3); h.u = lerp(h.u, hole.u + Math.sin(h.t * 3.1) * .5, e * dt * 6); h.v = lerp(h.v, hole.v + Math.sin(h.t * 1.9) * hole.b * .32, e * dt * 6); h.a = wrap(h.a + clamp(wrap(Math.PI / 2 * (Math.cos(h.t * 1.9) > 0 ? 1 : -1) + Math.sin(h.t * 7) * .3 - h.a), -1, 1) * 6 * dt); h.z = 0; h.walk = 1; h.wing = .5; h.jaw = .5 + .5 * Math.sin(h.t * 22); h.flex = .4 * Math.sin(h.t * 11);
      if (h.t > RULE.inside) { const taken = S.hornets.filter(o => o.grub && o.st == 'walk').length; h.st = 'walk'; h.t = 0; h.jaw = 0; h.flex = 0; h.carry = 0; h.out = hole.u + 1 > 0 && S.W < 14 ? (R() < .5 ? .5 : Math.PI - .5) : R() < .5 ? .25 : Math.PI - .25; if (S.W < 14) h.out = -Math.PI / 2 + (R() - .5) * 1.6; h.a = h.out; h.u = hole.u + Math.cos(h.out) * hole.a * 1.25; h.v = hole.v + Math.sin(h.out) * hole.b * 1.1; if (S.grubs > taken) { h.grub = 1; S.ev.push({ k: 'grab', u: h.u, v: h.v }) } } return }
    if (h.grub && h.st == 'walk') { // out with one of the young: held in time, she drops it
      if (h.n >= h.pinN) { h.grub = 0; S.home.push({ u: h.u, v: h.v, t: 0 }); S.ev.push({ k: 'saved', u: h.u, v: h.v }) }
      else if ((h.carry += dt * (1 - clamp(h.n / h.pinN, 0, 1) * .8)) > RULE.carry) { S.grubs--; S.why.robbed++; if (h.busy) S.why.robbedBusy++; S.ev.push({ k: 'grub', u: h.u, v: h.v }); if (h.n) burst(h, 5, .1); h.st = 'leave'; h.t = 0; return }
    }

    // on the bark, with whoever is holding her
    const pin = clamp(h.n / h.pinN, 0, 1), heat = clamp((h.T - 38) / 8, 0, 1); h.pin = pin; h.wing = Math.max(h.n && pin < 1 ? .5 : 0, h.wing - dt * 3);
    let rub = 0; for (const f of S.fingers) if (f.on && f.work == h) rub = Math.max(rub, f.rub); h.sh += ((h.n > 20 ? rub : 0) - h.sh) * (1 - Math.exp(-dt * 5)); h.idle = rub > .25 || h.n < 5 ? 0 : h.idle + dt;
    h.T += (RULE.power * Math.pow(h.sh, .65) /* a gentle hand still counts */ * Math.pow(h.n / RULE.full, 1.05) /* waiting for more bees pays in heat */ / h.s - (h.T - RULE.air) / RULE.tau(h.n)) * dt; h.T = Math.max(RULE.air, h.T);
    // is this ever going to be hot enough? too few bees, or too gentle a hand, and the ball stalls: it shows in the bees
    { const top = sh => RULE.air + RULE.power * Math.pow(sh, .65) * Math.pow(h.n / RULE.full, 1.05) / h.s * RULE.tau(h.n), stuck = h.sh > .06 && h.n > 20 && top(h.sh) < 46.5 && h.pin >= 1 ? 1 : 0; h.weak = (h.weak || 0) + (stuck - (h.weak || 0)) * Math.min(1, dt * (stuck ? .8 : 2)); h.few = top(.75) < 48.5; if (stuck) h.wing = Math.max(h.wing, .62 * h.weak) }
    if (h.T >= RULE.kill && h.n > 12) h.dose += dt * Math.pow(h.T - 44, 1.3); /* hotter kills her faster, and past 50 it kills them too: that is the gamble */ h.flex = pin * (1 - h.dose / h.need) * Math.sin(h.t * 13) * (.3 + heat * .5);
    if (h.dose >= h.need) { S.cooked++; S.ev.push({ k: 'cooked', u: h.u, v: h.v, T: h.T, n: h.n, kind: h.kind }); h.st = 'dead'; h.t = 0; h.vx = (R() - .5) * 8; h.vy = 7; h.vr = (R() < .5 ? -1 : 1) * (2 + R() * 3); burst(h, 6, 0); return }
    if (h.T > RULE.bees) { const p = dt * .13 * (h.T - RULE.bees + .3); for (let k = 0; k < h.sl.length; k++) if (h.sl[k] >= 0 && R() < p) { const i = h.sl[k]; kill(i, S.u[i], S.v[i], 'heat') } }
    // held, she still fights: the whole ball lurches, less and less as she weakens
    h.hv = Math.max(0, (h.hv || 0) - dt * 3.2); if (pin >= 1) { h.next = (h.next === undefined ? .5 : h.next) - dt; if (h.next < 0) { const w = 1 - h.dose / h.need; h.next = .7 + R() * 1.1 + (1 - w); h.hv = w; h.ha = R() * TAU; S.ev.push({ k: 'heave', u: h.u, v: h.v, w }); for (let k = h.sl.length - 1, m = h.n > RULE.keep && h.idle > .4 ? 0 : 1 + w * 3 | 0; k >= 0 && m > 0; k--) if (h.sl[k] >= 0 && h.n > h.pinN + 6) { m--; free(h.sl[k], h, h.ha + (R() - .5), 4 + R() * 3, 22, .1, 'thrown') } } if (h.hv > 0) { h.u = clamp(h.u + Math.cos(h.ha) * h.hv * 3 * dt, -S.W + 1, S.W - 1); h.v = clamp(h.v + Math.sin(h.ha) * h.hv * 3 * dt, -S.H + 1, S.H - 1) } }
    // too few bees, and she throws them off
    h.shake -= dt; if (h.n && h.n < h.pinN * .8 && h.shake < 0) { h.shake = .6; for (let k = 0; k < h.sl.length; k++) { const i = h.sl[k]; if (i >= 0 && S.t[i] >= S.T[i] && R() < .6) free(i, h, R() * TAU, 6, 30, .25, 'thrown') } S.ev.push({ k: 'shake', u: h.u, v: h.v }) }
    // nobody working it: a small ball comes apart soon, a big one hangs on
    if (h.idle > RULE.hold(h.n)) for (let k = h.sl.length - 1; k >= 0; k--) { const i = h.sl[k]; if (i >= 0 && R() < dt * .4) free(i, h, Math.atan2(S.v[i] - h.v, S.u[i] - h.u), 3 + R() * 3, 14, 0, 'thrown') }
    // a hunting hornet stops to butcher what she catches; in the slaughter they do not bother
    if (h.id == 1 && !h.bait && h.t > .3) { h.bait = 1; let b = -1, bd = 12; const mx = h.u + Math.cos(h.a) * 2.3, my = h.v + Math.sin(h.a) * 2.3; for (let i = 0; i < N; i++) if (S.st[i] == WALK && !S.own[i]) { const d = Math.hypot(S.u[i] - mx, S.v[i] - my); if (d < bd) { bd = d; b = i } } if (b >= 0) { fly(b, mx, my, .8, 20); h.bite = S.T[b] - .02 } } // the first bee that dares
    if (h.prey > 0) { h.prey -= dt; h.jaw = .5 + .5 * Math.sin(h.t * 26); h.walk = 0; if (pin > .3) h.prey = 0; else if (h.st == 'walk') return }
    // where she wants to go
    let bx = 0, by = 0, bn = 0; const see = h.kind == 'butcher' ? 13 : 6; for (let i = (S.time * 60 | 0) % 3; i < N; i += 3) if (S.st[i] == WALK && (S.own[i] || h.kind == 'butcher')) { const dx = S.u[i] - h.u, dy = S.v[i] - h.v, d = Math.hypot(dx, dy); if (d < see) { const w = (S.own[i] ? 2 : 1) / (1 + d * .25); bx += dx / (d + .01) * w; by += dy / (d + .01) * w; bn += w } }
    const dx = hole.u - h.u, dy = hole.v - h.v, dh = Math.hypot(dx / hole.a, dy / hole.b), face = bn > 3 && !h.grub; let want = h.grub ? h.out : Math.atan2(dy, dx); if (face) want = Math.atan2(by, bx); h.look = face ? 1 : Math.max(0, h.look - dt * 2);
    if (h.st == 'mark') { h.flex = .55 + Math.sin(h.t * 16) * .25; h.walk = 0; if (pin > .5) { h.st = 'walk'; h.t = 0 } else if (h.t > 3.6) { h.marked = 1; S.marks.push({ u: h.u - Math.cos(h.a) * 1.6, v: h.v - Math.sin(h.a) * 1.6, t: S.time }); S.ev.push({ k: 'mark', u: h.u, v: h.v }); h.st = 'leave'; h.t = 0; if (h.n) burst(h, 5, .1) } }
    else {
      h.a = wrap(h.a + clamp(wrap(want - h.a), -1, 1) * 2 * dt * (1 - pin * .97)); const go = (h.kind == 'butcher' ? 1 : face ? .35 : 1) * (1 - pin) * (Math.sin(h.t * 1.7 + h.id) > -.7 ? 1 : 0); h.walk = lerp(h.walk, go, dt * 8);
      if (pin < 1) { h.u = clamp(h.u + Math.cos(h.a) * h.speed * go * dt, -S.W + 1, S.W - 1); h.v = clamp(h.v + Math.sin(h.a) * h.speed * go * dt, -S.H + 1, S.H - 1) } else h.walk = .8 * (1 - h.dose / h.need);
      if (h.kind == 'scout' && dh < 2.6 && pin < .5) { h.st = 'mark'; h.t = 0; S.ev.push({ k: 'marking', u: h.u, v: h.v }) } if (h.kind == 'raider' && !h.grub && dh < 1.15 && pin < .6) { if (h.n) burst(h, 5, .1); h.st = 'inside'; h.t = 0; h.busy = S.fingers.some(f => f.on && f.work); S.ev.push({ k: 'enter', u: h.u, v: h.v }) }
    }
    // jaws: whoever is in front of her face
    h.bite -= dt; if (h.bite < 0) { const mx = h.u + Math.cos(h.a) * 2.3 * h.s, my = h.v + Math.sin(h.a) * 2.3 * h.s; let b = -1, bd = 1.5 * h.s; for (let i = 0; i < N; i++) if (S.st[i] == WALK) { const d = Math.hypot(S.u[i] - mx, S.v[i] - my); if (d < bd) { bd = d; b = i } } if (b < 0 && pin > .3 && R() < .35) for (let k = 0; k < 20; k++) if (h.sl[k] >= 0 && SLOTS[k][0] > .6) { b = h.sl[k]; break } if (b >= 0) { kill(b, mx, my, 'jaws'); h.jaw = 1; h.bite = (h.kind == 'butcher' ? .3 : .5) + pin * 1.6; if (h.kind == 'raider' && pin < .1 && !(h.fed > S.time)) { h.prey = h.id == 1 ? 1.5 : 1; h.fed = S.time + 5; S.st[b] = GONE; S.ev.push({ k: 'catch', u: mx, v: my }) } } else h.bite = .05 }
  }

  // ---- bees
  function bees(dt) {
    const F = S.fingers, H = S.hornets.filter(landed), L = [null, F[0], F[1], who(3), who(4)], raid = S.hornets.some(h => h.st == 'inside'), calling = F.some(f => f.on && !f.work); let out = 0; grid();
    for (let i = 0; i < N; i++) {
      const st = S.st[i]; if (S.tire[i] > 0) S.tire[i] -= dt; if (st == IN || st == GONE) continue; if (st != FALL) out++;
      if (st == FALL) { S.t[i] += dt; S.u[i] += S.vu[i] * dt; S.v[i] += S.vv[i] * dt; S.vv[i] -= 62 * dt; S.z[i] += S.arc[i] * dt; S.a[i] += S.sd[i] * 14 * dt; S.wing[i] = 0; S.hot[i] *= 1 - dt * 2; if (S.t[i] > 1.6) S.st[i] = GONE; continue }
      if (st == CLING) { S.t[i] += dt; S.wing[i] = Math.max(.12, S.wing[i] - dt * 6); continue } // placed by the hornet below
      S.hot[i] *= 1 - Math.min(1, dt * .9);
      if (st == FLY) { S.t[i] += dt; const k = Math.min(1, S.t[i] / S.T[i]); S.a[i] += wrap(Math.atan2(S.v1[i] - S.v0[i], S.u1[i] - S.u0[i]) - S.a[i]) * Math.min(1, dt * 12); S.u[i] = lerp(S.u0[i], S.u1[i], k); S.v[i] = lerp(S.v0[i], S.v1[i], k); S.z[i] = S.z0[i] * (1 - k) + S.arc[i] * 4 * k * (1 - k); S.wing[i] = 1; if (k >= 1) { S.st[i] = WALK; S.z[i] = 0; S.vu[i] = S.vv[i] = 0; S.lay[i] = 0 } continue }

      const u = S.u[i], v = S.v[i], tired = S.tire[i] > 0; let ex = S.ex[i], own = S.own[i];
      let fx = 0, fy = 0, n = 0, below = 0, kin = 0; const cx = (u + S.W) / C + 1 | 0, cy = (v + S.H) / C + 1 | 0;
      for (let gy = cy - 1; gy <= cy + 1; gy++) for (let gx = cx - 1; gx <= cx + 1; gx++) { const c = gy * gw + gx; if (c < 0 || c >= gw * gh) continue; for (let q = head[c]; q < head[c + 1] && n < 26; q++) { const j = item[q]; if (j == i) continue; const dx = u - S.u[j], dy = v - S.v[j], d2 = dx * dx + dy * dy; if (d2 > 1.21) continue; const d = Math.sqrt(d2) + 1e-3; n++; if (S.own[j]) kin = S.own[j]; if (d < .55 && j < i) below++; if (d < .62) { const k = (.62 - d) * 95; fx += dx / d * k; fy += dy / d * k } } }
      // joining: the hand's scent, or a neighbour that already smells of it
      let near = null, nd = 1e9; for (const q of F) if (q.on || q.hover) { const d = Math.hypot(q.u - u, q.v - v); if (d < nd) { nd = d; near = q } }
      if (!own && !tired && near && near.on && near.n < 40 + 85 * (near.scent || 0)) { /* the longer you hold still, the more will come */ if (nd < near.reach && R() < dt * 9 * (1 + S.vet[i])) own = near.id; else if (kin && nd < near.reach * 1.35 && R() < dt * 2.5) own = kin; S.own[i] = own; if (own) near.n++ }
      if (!own && !tired) for (const p of S.posts) if (!p.go && p.n < 170 && Math.hypot(p.u - u, p.v - v) < 5.5 && R() < dt * (calling ? .5 : 1.6)) /* but a hand calls louder */ { own = S.own[i] = p.id; p.n++; break } // the scent goes on calling after you have left it
      const f = own ? L[own] : null, fd = f ? Math.hypot(f.u - u, f.v - v) : 1e9; ex += ((f ? 1 : near && !near.on && nd < near.reach && !tired ? .3 : 0) - ex) * Math.min(1, dt * (f ? 7 : 1.6));
      const lay = Math.min(5, below) * .36; S.lay[i] += (lay - S.lay[i]) * Math.min(1, dt * 7); S.z[i] = S.lay[i];
      let sp = 0, ta = S.a[i]; if (f) {
        ta = Math.atan2(f.v - v, f.u - u); if (fd < 1.1) ta += 1.5; sp = (6 + 26 * ex) * Math.min(1, .25 + fd / 3) * clamp(1.25 - n * .055, .12, 1); // no room, no hurry: the crowd spreads instead of vanishing into a point
        if (f.post && !f.go && fd < .8 + Math.sqrt(f.n) * .24) { sp *= .12; ta = Math.atan2(v - f.v, u - f.u) } // guards face outwards
        else if (f.on && fd > 4.2 && n < 14 && R() < dt * 5) { S.ex[i] = ex; const r = .8 + Math.sqrt(R()) * 2.8, t = R() * TAU; fly(i, f.u + Math.cos(t) * r, f.v + Math.sin(t) * r, .8 + fd * .14 + R(), 44 + R() * 18); continue }
      } else if (raid && !tired && Math.hypot(u - hole.u, v - hole.v) < 13) { ta = Math.atan2(v - hole.v, u - hole.u) + Math.sin(S.time * 5 + S.sd[i] * 40) * 1.1; sp = 11 } // the nest boils over
      else if (ex > .12 && !tired) { ta = Math.atan2(near ? near.v - v : 0, near ? near.u - u : 1); sp = 3 }
      else { const k = S.time * .35 + S.sd[i] * 50, p = Math.sin(k * 2.3 + S.sd[i] * 90), dx = hole.u - u, dy = hole.v - v, d = Math.hypot(dx, dy); if (p > -.1 || tired) { sp = tired ? 2.4 : 1.6 + S.sd[i] * 1.6; S.a[i] += (Math.sin(k * 5.1) * 2.2) * dt; ta = S.a[i]; if (tired || d > 7 + S.sd[i] * 9) ta = S.a[i] + wrap(Math.atan2(dy, dx) - S.a[i]) * .5; if (d > 24) sp = 6 } }
      if (near && nd < 8 && !tired && !(own > 2) && !raid) S.a[i] += wrap(Math.atan2(near.v - v, near.u - u) - S.a[i]) * Math.min(1, dt * (near.on ? 9 : 5)); else S.a[i] += wrap(ta - S.a[i]) * Math.min(1, dt * (4 + ex * 10));
      // round the lip of the nest, not through it, unless going home
      const home = !own && (tired || S.out > S.target); if (inHole(u, v, 1.05) && !home) { const dx = u - hole.u, dy = v - hole.v, d = Math.hypot(dx, dy) + .01; fx += dx / d * 40; fy += dy / d * 20 } else if (home && inHole(u, v, .8)) { S.st[i] = IN; continue }
      for (const h of H) { const dx = u - h.u, dy = v - h.v, d = Math.hypot(dx, dy); if (!own) { const far = h.kind == 'butcher' ? 6 : 4.6; if (d < far && h.n < h.pinN) { const k = (far - d) * 22; fx += dx / d * k; fy += dy / d * k; sp = Math.max(sp, 5) } } else if (d < 3.4 * h.s && R() < dt * 16) { const fr = Math.abs(wrap(Math.atan2(dy, dx) - h.a)) < .75; if (fr && h.n < h.pinN && R() < .12) { kill(i, u, v, 'face'); h.jaw = 1; h.bite = .14; break } S.ex[i] = ex; if (cling(i, h)) break } }
      if (S.st[i] != WALK) continue;
      S.vu[i] += (Math.cos(ta) * sp + fx - S.vu[i]) * Math.min(1, dt * 11); S.vv[i] += (Math.sin(ta) * sp + fy - S.vv[i]) * Math.min(1, dt * 11); const m = Math.hypot(S.vu[i], S.vv[i]), mx = 5 + ex * 34; if (m > mx) { S.vu[i] *= mx / m; S.vv[i] *= mx / m }
      S.u[i] = clamp(u + S.vu[i] * dt, -S.W, S.W); S.v[i] = clamp(v + S.vv[i] * dt, -S.H, S.H); S.w[i] = Math.min(1, m / 5); S.ph[i] += dt * Math.min(26, 3 * m); S.wing[i] = Math.max(ex > .7 ? .25 : 0, S.wing[i] - dt * 5); S.ex[i] = ex
    } S.out = out;
    // the nest answers the hand too: the longer it holds still, the more come out to it
    S.target = N * (S.phase == 'wait' ? .3 : raid ? .56 : .42); const f = F.find(f => f.on && !f.work && f.scent > .25 && f.sp < 16 && f.n < 40 + 85 * f.scent && Math.hypot(f.u - hole.u, f.v - hole.v) < 17); S.pour = (S.pour || 0) + (f ? 125 : out < S.target ? raid ? 160 : 50 : 0) * dt; let need = S.pour | 0; S.pour -= need;
    for (let k = 0; k < N && need > 0; k++) { S.scan = ((S.scan || 0) + 1) % N; const i = S.scan; if (S.st[i] != IN || S.tire[i] > 0) continue; need--; const a = R() * TAU; S.u[i] = hole.u + Math.cos(a) * hole.a * .6; S.v[i] = hole.v + Math.sin(a) * hole.b * .7; S.z[i] = -1.5; S.st[i] = WALK; S.own[i] = f ? f.id : 0; S.ex[i] = f ? .8 : 0; if (f) { const r = Math.sqrt(R()) * 2.2, t = R() * TAU; fly(i, f.u + Math.cos(t) * r, f.v + Math.sin(t) * r, 1.5 + R() * 3, 34 + R() * 20) } else fly(i, hole.u + Math.cos(a) * hole.a * 1.5, hole.v + Math.sin(a) * hole.b * 1.3, .2, 5) }
  }

  // bees holding a hornet: follow their place on her
  function ball(h, dt) {
    if (!h.n) return; const c = Math.cos(h.a), s = Math.sin(h.a), g = clamp((h.T - 30) / 17, 0, 1.25), round = clamp(h.n / 150, 0, 1), sh = h.sh * .16 + .02, weak = h.weak || 0, sw = 1 + .1 * weak + .26 * Math.sin(Math.PI * Math.min(1, h.hv || 0));
    for (let k = 0; k < h.sl.length; k++) { const i = h.sl[k]; if (i < 0) continue; const q = SLOTS[k], e = clamp(S.t[i] / S.T[i], 0, 1), j = S.time * 40 + S.sd[i] * 99; const x = (q[0] * (1 - round * .22) * sw - .1) * h.s + Math.sin(j) * sh, y = q[1] * (1 + round * .12) * sw * h.s + Math.sin(j * 1.31) * sh, z = q[2] * h.s * sw + .65 * h.s + Math.sin(j * .77) * sh * .7; const u = h.u + x * c - y * s, v = h.v + x * s + y * c; S.u[i] = lerp(S.u0[i], u, e); S.v[i] = lerp(S.v0[i], v, e); S.z[i] = lerp(S.z0[i], z, e) + 2.8 * e * (1 - e); if (e < 1) S.wing[i] = 1; let own = 1; if (weak > .05) { const q = Math.sin(S.time * (5 + S.sd[i] * 4) + S.sd[i] * 60); if (S.sd[i] < .45) { S.z[i] += weak * Math.max(0, q) * 1.5; S.wing[i] = Math.max(S.wing[i], weak * (.35 + .4 * Math.max(0, q))) } own = 1 - weak * (S.sd[i] < .6 ? .95 : .35) } /* they lose their grip and lift off, and the glow stays in patches */ S.hot[i] += (g * (.55 + .45 * S.sd[i]) * own - S.hot[i]) * Math.min(1, dt * 3); S.ph[i] += dt * 8 }
  }

  S.step = dt => {
    S.time += dt; hands(dt); if (S.phase == 'day') {
      S.tDay += dt; if (S.day == 1 && S.plan.length > 2 && S.tDay < 40 && S.hornets.some(h => h.id == 1 && h.st != 'dead' && h.st != 'leave')) for (const p of S.plan) p.t += dt; // the rest wait until you are through with the first
      for (let k = S.plan.length - 1; k >= 0; k--) if (S.plan[k].t - RULE.hover <= S.tDay && S.hornets.length < 10) { spawn(S.plan[k]); S.plan.splice(k, 1) }
      if (!S.plan.length && !S.hornets.length) { S.phase = 'dusk'; S.phaseT = 0; S.ev.push({ k: 'dusk', d: S.day }) } else if (S.plan.length && !S.hornets.length) S.tDay = Math.max(S.tDay, Math.min(...S.plan.map(p => p.t)) - RULE.hover - .3); // a quick finish earns a short breath, not a wait
      for (const g of S.home) { g.t += dt; if (g.t > 1.5) { g.gone = 1; S.ev.push({ k: 'home', u: hole.u, v: hole.v }) } } S.home = S.home.filter(g => !g.gone);
      if (S.grubs <= 0 || S.alive < N * .1) { S.phase = 'lost'; S.phaseT = 0; S.ev.push({ k: 'lost' }) }
    } else { S.phaseT += dt; if (S.phase == 'dusk' && S.phaseT > 4) { if (S.day >= 5) { S.phase = 'won'; S.phaseT = 0; S.ev.push({ k: 'won' }) } else { let born = Math.round(N * .13); for (let i = 0; i < N && born; i++) if (S.st[i] == GONE) { S.st[i] = IN; S.vet[i] = S.hot[i] = S.tire[i] = 0; S.alive++; born-- } nextDay() } } }
    for (const h of S.hornets) hornet(h, dt); bees(dt); for (const h of S.hornets) ball(h, dt); S.hornets = S.hornets.filter(h => { if (h.gone && h.n) burst(h, 3, 0); return !h.gone })
  };
  return S
}
if (typeof module != 'undefined') module.exports = { Sim, RULE, SLOTS, KIND, clamp, lerp, wrap, sm, rng };
