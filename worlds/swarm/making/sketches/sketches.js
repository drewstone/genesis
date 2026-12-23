// Four throwaway sketches. Same loop, different hands.
//   starlings: LEAD   (you pull a few birds, the turn travels bird to bird)
//   sardines:  PART   (you open a hole in the shoal where the strike will land)
//   ants:      BRIDGE (you pull ants out over a gap and they hold on to each other)
//   bees:      SMOTHER(you gather a crowd, throw it on a hornet, and rub to cook it)
// Each has init(seed), step(dt, hand), draw(ctx), state(). Units: x in [-1.6,1.6], y in [-1,1].
(function (root) {
  function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
  const TAU = Math.PI * 2, hyp = Math.hypot, clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  // uniform grid for neighbour searches
  function Grid(cell) {
    const m = new Map(); const key = (x, y) => (Math.floor(x / cell) + 500) * 1000 + Math.floor(y / cell) + 500;
    return {
      clear() { m.clear() }, add(i, x, y) { const k = key(x, y); let a = m.get(k); if (!a) m.set(k, a = []); a.push(i) },
      near(x, y, f) { const cx = Math.floor(x / cell), cy = Math.floor(y / cell); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const a = m.get((cx + i + 500) * 1000 + cy + j + 500); if (a) for (let q = 0; q < a.length; q++) f(a[q]) } }
    }
  }
  const S = {};

  // ---------- LEAD ----------
  S.starlings = function () {
    let R, b, falcon, t, lost, G = Grid(.09), alive;
    return {
      dur: 60,
      init(seed) { R = rng(seed); t = 0; lost = 0; b = []; for (let i = 0; i < 900; i++) { const a = R() * TAU, r = Math.sqrt(R()) * .35; b.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, z: R() * .5, vx: .5, vy: 0, nn: [], on: 1 }) } alive = 900; falcon = { x: -2, y: -1.2, s: 0, t: 3 } },
      step(dt, h) {
        t += dt; G.clear(); b.forEach((p, i) => p.on && G.add(i, p.x, p.y));
        b.forEach((p, i) => {
          if (!p.on) return;
          if ((i + (t * 60 | 0)) % 6 == 0) { const c = []; G.near(p.x, p.y, j => { if (j != i && c.length < 40) c.push([hyp(b[j].x - p.x, b[j].y - p.y), j]) }); c.sort((a, d) => a[0] - d[0]); p.nn = c.slice(0, 7).map(a => a[1]) }
          let ax = 0, ay = 0, cx = 0, cy = 0, sx = 0, sy = 0, n = 0;
          for (const j of p.nn) { const q = b[j]; if (!q.on) continue; const dx = q.x - p.x, dy = q.y - p.y, d = hyp(dx, dy) + 1e-4; ax += q.vx; ay += q.vy; cx += dx; cy += dy; if (d < .03) { sx -= dx / d * (.03 - d); sy -= dy / d * (.03 - d) } n++ }
          let fx = 0, fy = 0; if (n) { fx = (ax / n - p.vx) * 5 + cx / n * 7 + sx * 60; fy = (ay / n - p.vy) * 5 + cy / n * 7 + sy * 60 }
          if (h.down) { const dx = h.x - p.x, dy = h.y - p.y, d = hyp(dx, dy) + .01; if (d < .4) { fx += dx / d * 3.2; fy += dy / d * 3.2 } }
          const df = hyp(p.x - falcon.x, p.y - falcon.y); if (falcon.s == 2 && df < .22) { fx += (p.x - falcon.x) / df * 9; fy += (p.y - falcon.y) / df * 9 }
          if (Math.abs(p.x) > 1.4) fx -= Math.sign(p.x) * 3; if (Math.abs(p.y) > .8) fy -= Math.sign(p.y) * 3;
          p.vx += fx * dt; p.vy += fy * dt; const v = hyp(p.vx, p.vy), k = clamp(v, .35, .8) / (v + 1e-6); p.vx *= k; p.vy *= k; p.x += p.vx * dt; p.y += p.vy * dt
        });
        falcon.t -= dt;
        if (falcon.s == 0 && falcon.t < 0) { let best = -1, bs = 1e9; for (let i = 0; i < b.length; i += 3) if (b[i].on) { let n = 0; G.near(b[i].x, b[i].y, () => n++); if (n < bs) { bs = n; best = i } } falcon.tg = best; falcon.s = 1; falcon.t = 1.1; const a = R() * 3.14 + 3.14; falcon.x = b[best].x + Math.cos(a) * 1.1; falcon.y = b[best].y + Math.sin(a) * 1.1 }
        if (falcon.s == 1 && falcon.t < 0) { falcon.s = 2; falcon.t = .8; const p = b[falcon.tg]; const d = hyp(p.x - falcon.x, p.y - falcon.y); falcon.vx = (p.x + p.vx * .3 - falcon.x) / d * 2.6; falcon.vy = (p.y + p.vy * .3 - falcon.y) / d * 2.6 }
        if (falcon.s == 2) { falcon.x += falcon.vx * dt; falcon.y += falcon.vy * dt; let c = 0; G.near(falcon.x, falcon.y, () => c++); b.forEach(p => { if (p.on && hyp(p.x - falcon.x, p.y - falcon.y) < .045 && c < 34) { p.on = 0; lost++; alive-- } }); if (falcon.t < 0) { falcon.s = 0; falcon.t = Math.max(.5, 2.2 - t * .03) } }
      },
      state() { return { t, score: alive, lost, over: alive < 450 } },
      draw(c) { const g = c.createLinearGradient(0, -1, 0, 1); g.addColorStop(0, '#31415e'); g.addColorStop(1, '#f3a45e'); c.fillStyle = g; c.fillRect(-2, -1, 4, 2); c.strokeStyle = '#120e14'; c.lineWidth = .006; c.beginPath(); for (const p of b) if (p.on) { const f = Math.sin(t * 40 + p.z * 90) * .008; c.moveTo(p.x - .011, p.y + f); c.lineTo(p.x, p.y); c.lineTo(p.x + .011, p.y + f) } c.stroke(); if (falcon.s) { c.fillStyle = falcon.s == 1 ? '#a00' : '#000'; c.beginPath(); c.arc(falcon.x, falcon.y, .03, 0, 7); c.fill() } }
    }
  };

  // ---------- PART ----------
  S.sardines = function () {
    let R, f, t, hits, G = Grid(.08), strikes, next, holes, alive;
    return {
      dur: 60,
      init(seed) { R = rng(seed); t = 0; hits = 0; f = []; for (let i = 0; i < 1100; i++) { const a = R() * TAU, r = Math.sqrt(R()) * .5; f.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, vx: -Math.sin(a) * .4, vy: Math.cos(a) * .4, on: 1, fl: 0 }) } alive = 1100; strikes = []; next = 2.5; holes = [] },
      step(dt, h) {
        t += dt; if (h.tap) holes.push({ x: h.x, y: h.y, t: .7 }); holes.forEach(o => o.t -= dt); holes = holes.filter(o => o.t > 0);
        next -= dt; if (next < 0) { next = Math.max(.55, 2.2 - t * .035); const p = f[(R() * f.length) | 0], a = R() < .6 ? -Math.PI / 2 + (R() - .5) * .8 : R() * TAU; strikes.push({ x: p.x, y: p.y, dx: Math.cos(a), dy: Math.sin(a), t: 1.15, n: 0 }) }
        G.clear(); f.forEach((p, i) => p.on && G.add(i, p.x, p.y));
        let mx = 0, my = 0, n0 = 0; for (const p of f) if (p.on) { mx += p.x; my += p.y; n0++ } mx /= n0; my /= n0;
        f.forEach((p, i) => {
          if (!p.on) return; let ax = 0, ay = 0, sx = 0, sy = 0, n = 0; G.near(p.x, p.y, j => { if (j == i || n > 9) return; const q = f[j], dx = q.x - p.x, dy = q.y - p.y, d = hyp(dx, dy) + 1e-4; ax += q.vx; ay += q.vy; if (d < .035) { sx -= dx / d * (.035 - d); sy -= dy / d * (.035 - d) } n++ });
          let fx = sx * 90, fy = sy * 90; if (n) { fx += (ax / n - p.vx) * 4; fy += (ay / n - p.vy) * 4 } fx += (mx * .6 - p.x) * 1.6; fy += (my * .6 - p.y) * 1.6;
          p.fl *= .9; for (const o of holes) { const dx = p.x - o.x, dy = p.y - o.y, d = hyp(dx, dy) + .01; if (d < .3) { fx += dx / d * 26 * (1 - d / .3); fy += dy / d * 26 * (1 - d / .3); p.fl = 1 } }
          p.vx += fx * dt; p.vy += fy * dt; const v = hyp(p.vx, p.vy), k = clamp(v, .2, 1.3) / (v + 1e-6); p.vx *= k; p.vy *= k; p.x += p.vx * dt; p.y += p.vy * dt
        });
        for (const s of strikes) { s.t -= dt; if (s.t < 0 && !s.done) { s.done = 1; for (const p of f) if (p.on) { const dx = p.x - s.x, dy = p.y - s.y, al = dx * s.dx + dy * s.dy, off = Math.abs(dx * s.dy - dy * s.dx); if (off < .05 && Math.abs(al) < .16) { p.on = 0; alive--; s.n++ } } hits += s.n } } strikes = strikes.filter(s => s.t > -.5)
      },
      state() { return { t, score: alive, lost: hits, over: alive < 550, strikes: strikes.map(s => ({ x: s.x, y: s.y, t: s.t })) } },
      draw(c) { const g = c.createLinearGradient(0, -1, 0, 1); g.addColorStop(0, '#5fc4d8'); g.addColorStop(1, '#04202f'); c.fillStyle = g; c.fillRect(-2, -1, 4, 2); c.lineWidth = .009; for (const [lo, hi, col] of [[-9, .3, '#23485a'], [.3, 9, '#eaf7ff']]) { c.strokeStyle = col; c.beginPath(); for (const p of f) if (p.on && p.fl >= lo && p.fl < hi) { const v = hyp(p.vx, p.vy) + .01; c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx / v * .03, p.y - p.vy / v * .03) } c.stroke() } for (const s of strikes) { const k = s.t > 0 ? s.t : 0; c.strokeStyle = s.t > 0 ? 'rgba(255,255,255,.6)' : '#fff'; c.lineWidth = s.t > 0 ? .008 : .05; c.beginPath(); c.moveTo(s.x + s.dx * (1.2 * k + .2), s.y + s.dy * (1.2 * k + .2)); c.lineTo(s.x + s.dx * (1.6 * k + .25), s.y + s.dy * (1.6 * k + .25)); c.stroke() } }
    }
  };

  // ---------- BRIDGE ----------
  S.ants = function () {
    let R, a, t, food, br, rain; const L = -.45, Rr = .45; // gap edges
    const bridgeAt = y => { for (const b of br) if (b.done && Math.abs(b.y - y) < .035) return b; return null };
    return {
      dur: 60,
      init(seed) { R = rng(seed); t = 0; food = 0; a = []; br = []; for (let i = 0; i < 500; i++) a.push({ x: -1.6 + R() * 1.1, y: -.9 + R() * .3, st: 0, load: 0, k: R() }); rain = 9 },
      step(dt, h) {
        t += dt; rain -= dt;
        if (h.down && h.sx < L + .15 && !h.used) { h.used = 1; br.push({ y: h.sy, len: 0, want: 0, n: 0, done: 0 }) }
        const cur = br[br.length - 1]; if (h.down && h.used && cur && !cur.done) { cur.want = clamp((h.x - L) / (Rr - L), 0, 1); }
        for (const b of br) { const need = b.len * 60; if (!b.done && b.want > b.len && b.n >= need) b.len = Math.min(b.want, b.len + dt * .7); if (b.len >= 1) b.done = 1; b.want2 = b.done ? 60 : Math.min(60, b.want * 60 + 4) }
        if (rain < 0) { rain = Math.max(2.5, 8 - t * .08); const b = br.filter(b => b.done)[0]; if (b) { b.dead = 1 } }
        for (const p of a) {
          if (p.st == 2) { if (p.b.dead) { p.st = 3; p.vy = 0 } continue } if (p.st == 3) { p.vy = (p.vy || 0) + 2 * dt; p.y += p.vy * dt; if (p.y > 1.3) { p.x = -1.6; p.y = -.9 + R() * .3; p.st = 0; p.load = 0 } continue }
          const dir = p.load ? -1 : 1; let ty = -.75; let best = null, bd = 9; for (const b of br) { const d = Math.abs(b.y - p.y); if (d < bd && !b.dead) { bd = d; best = b } } if (best) ty = best.y;
          const sp = .32 + p.k * .1; if (p.x > L && p.x < Rr) { p.x += dir * sp * dt } else {
            const edge = dir > 0 ? L : Rr, d = (edge - p.x) * dir; p.y += clamp(ty - p.y, -1, 1) * sp * dt * 2.2;
            if (d > 0 && d < .02 + sp * dt) { if (best && best.done && Math.abs(best.y - p.y) < .04) p.x += dir * .05; else if (best && !best.done && dir > 0 && Math.abs(best.y - p.y) < .05 && best.n < best.want2) { p.st = 2; p.b = best; p.i = best.n++; } } else p.x += dir * sp * dt
          }
          if (p.x > 1.4 && !p.load) p.load = 1; if (p.x < -1.5 && p.load) { p.load = 0; food++ }
        } br = br.filter(b => !b.dead || !(b.gone = (b.gone || 0) + dt) || b.gone < .1)
      },
      state() { return { t, score: food, lost: 0, over: false, bridges: br.length, done: br.filter(b => b.done && !b.dead).length } },
      draw(c) { c.fillStyle = '#20150c'; c.fillRect(-2, -1, 4, 2); c.fillStyle = '#6b4a2b'; c.fillRect(-2, -1, 2 + L, 2); c.fillRect(Rr, -1, 2, 2); c.fillStyle = '#1b0d06'; for (const p of a) { let x = p.x, y = p.y; if (p.st == 2) { const q = p.i / 60; x = L + (Rr - L) * Math.min(q, p.b.len); y = p.b.y + Math.sin(q * 3.14) * .05 + ((p.i * 7) % 5 - 2) * .006 } c.fillStyle = p.st == 2 ? '#c96' : '#120803'; c.fillRect(x - .012, y - .004, .024, .008); if (p.load) { c.fillStyle = '#fff3cf'; c.fillRect(x, y - .014, .01, .01) } } }
    }
  };

  // ---------- SMOTHER ----------
  S.bees = function () {
    let R, b, H, t, next, killed, alive, brood, wave, G = Grid(.07), rub, last;
    const land = p => { p.st = 'walk'; p.t = 0 };
    return {
      dur: 60,
      init(seed) { R = rng(seed); t = 0; killed = 0; b = []; for (let i = 0; i < 900; i++) { const a = R() * TAU, r = Math.sqrt(R()) * .8; b.push({ x: Math.cos(a) * r * 1.4, y: Math.sin(a) * r, vx: 0, vy: 0, a: R() * TAU, st: 0, ex: 0, k: R() }) } alive = 900; brood = 100; H = []; next = 1.5; wave = 0; rub = 0; last = null },
      step(dt, h) {
        t += dt; next -= dt; if (next < 0) { wave++; next = Math.max(3.6, 9 - wave * .55); const a = R() * TAU; H.push({ x: Math.cos(a) * 2, y: Math.sin(a) * 1.3, tx: Math.cos(a) * .85, ty: Math.sin(a) * .6, a: 0, st: 'fly', T: 30, n: 0, k: 0, hold: 0 }) }
        const sp = h.down && last ? hyp(h.x - last.x, h.y - last.y) / dt : 0; last = h.down ? { x: h.x, y: h.y } : null; rub += (Math.min(sp, 4) - rub) * Math.min(1, dt * 7);
        for (const q of H) q.n = 0; for (const p of b) if (p.st == 2) p.h.n++;
        G.clear(); b.forEach((p, i) => p.st < 2 && G.add(i, p.x, p.y));
        for (const q of H) {
          if (q.st == 'dead') { q.t += dt; q.y += q.t * 2 * dt; continue }
          const hot = h.down && hyp(h.x - q.x, h.y - q.y) < .2 ? clamp(rub / 2.2, 0, 1) : 0; q.rub = hot;
          const f = q.n / 90; q.T += (hot * Math.min(1.6, f) * 9 - (q.T - 30) * (.05 + .12 / (1 + f * 2))) * dt; q.T = Math.max(30, q.T);
          if (q.T >= 46) q.hold += dt; if (q.hold > .8) { q.st = 'dead'; q.t = 0; killed++; for (const p of b) if (p.st == 2 && p.h == q) { p.st = 0; p.x = q.x + p.ox; p.y = q.y + p.oy; p.vx = p.ox * 6; p.vy = p.oy * 6; p.ex = 0 } continue }
          const pin = clamp(q.n / 60, 0, 1);
          if (q.st == 'fly') { const dx = q.tx - q.x, dy = q.ty - q.y, d = hyp(dx, dy); q.a = Math.atan2(dy, dx); q.x += dx / d * 1.1 * dt; q.y += dy / d * 1.1 * dt; if (d < .04) land(q) }
          else { const dx = -q.x, dy = -q.y, d = hyp(dx, dy); q.a = Math.atan2(dy, dx); if (d > .12) { q.x += dx / d * .13 * (1 - pin) * dt; q.y += dy / d * .13 * (1 - pin) * dt } else brood -= dt * 7 * (1 - pin) }
          q.k -= dt; if (q.k < 0 && q.st == 'walk') { q.k = .28 + pin * .5; const mx = q.x + Math.cos(q.a) * .09, my = q.y + Math.sin(q.a) * .09; let v = null; for (const p of b) if (p.st < 2 && hyp(p.x - mx, p.y - my) < .08) { v = p; break } if (!v && q.n) v = b.find(p => p.st == 2 && p.h == q); if (v) { v.st = 3; v.t = 0; alive-- } }
        }
        for (const p of b) {
          if (p.st == 3) { p.t += dt; p.y += p.t * dt; continue }
          if (p.st == 2) { const q = p.h; if (q.T > 48.5 && R() < dt * .8) { p.st = 3; p.t = 0; alive--; continue } if (R() < dt * (.30 - q.rub * .28)) { p.st = 0; p.x = q.x + p.ox * 1.4; p.y = q.y + p.oy * 1.4; p.ex = 0; p.vx = p.ox * 9; p.vy = p.oy * 9; } continue }
          let fx = 0, fy = 0; if (h.down) { const dx = h.x - p.x, dy = h.y - p.y, d = hyp(dx, dy) + .01; if (d < .42) { p.ex = Math.min(1, p.ex + dt * 5); fx += dx / d * 9 * Math.min(1, d / .1); fy += dy / d * 9 * Math.min(1, d / .1) } }
          p.ex = Math.max(0, p.ex - dt * .8); p.a += (R() - .5) * 8 * dt; fx += Math.cos(p.a) * .5; fy += Math.sin(p.a) * .5; let n = 0; G.near(p.x, p.y, j => { const q = b[j]; if (q == p || n > 8) return; const dx = p.x - q.x, dy = p.y - q.y, d = hyp(dx, dy) + 1e-4; if (d < .035) { fx += dx / d * (.035 - d) * 130; fy += dy / d * (.035 - d) * 130; n++ } });
          p.vx += (fx - p.vx * 5) * dt; p.vy += (fy - p.vy * 5) * dt; const v = hyp(p.vx, p.vy), m = .12 + p.ex * 1.3; if (v > m) { p.vx *= m / v; p.vy *= m / v } p.x = clamp(p.x + p.vx * dt, -1.55, 1.55); p.y = clamp(p.y + p.vy * dt, -.97, .97);
          if (p.ex > .4) for (const q of H) if (q.st == 'walk' && q.n < 170 && hyp(p.x - q.x, p.y - q.y) < .12) { p.st = 2; p.h = q; const a = R() * TAU, r = Math.sqrt(R()) * .11; p.ox = Math.cos(a) * r; p.oy = Math.sin(a) * r; q.n++; break }
        } H = H.filter(q => q.st != 'dead' || q.t < 1.2)
      },
      state() { return { t, score: killed, lost: 900 - alive, brood, over: brood <= 0 || alive < 250, H: H.map(q => ({ x: q.x, y: q.y, st: q.st, T: q.T, n: q.n })) } },
      draw(c) { c.fillStyle = '#4b3524'; c.fillRect(-2, -1, 4, 2); c.fillStyle = '#080402'; c.beginPath(); c.ellipse(0, 0, .16, .07, 0, 0, 7); c.fill(); const bee = (x, y, a, hot) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = hot || '#c98a2b'; c.fillRect(-.018, -.007, .03, .014); c.fillStyle = '#1a0f06'; c.fillRect(-.012, -.007, .005, .014); c.fillRect(.008, -.006, .008, .012); c.restore() }; for (const p of b) if (p.st < 2) bee(p.x, p.y, Math.atan2(p.vy, p.vx)); for (const q of H) { c.save(); c.translate(q.x, q.y); c.rotate(q.a); c.fillStyle = '#d9731a'; c.beginPath(); c.ellipse(.075, 0, .032, .036, 0, 0, 7); c.fill(); c.fillStyle = '#2a1408'; c.beginPath(); c.ellipse(.02, 0, .036, .034, 0, 0, 7); c.fill(); c.fillStyle = '#e2a02c'; c.beginPath(); c.ellipse(-.07, 0, .07, .036, 0, 0, 7); c.fill(); c.restore(); const k = clamp((q.T - 30) / 17, 0, 1); for (const p of b) if (p.st == 2 && p.h == q) bee(q.x + p.ox + (R() - .5) * .006, q.y + p.oy, p.a, `rgb(${200 + 55 * k},${138 - 60 * k + (q.T > 48 ? 150 : 0)},${43 - 20 * k + (q.T > 48 ? 150 : 0)})`) } for (const p of b) if (p.st == 3 && p.t < 1) bee(p.x, p.y, p.a, '#555'); c.fillStyle = '#fff'; c.fillRect(-1.5, -.95, brood / 100 * .6, .02) }
    }
  };
  root.SKETCHES = S;
  if (typeof module != 'undefined') module.exports = S;
})(typeof window != 'undefined' ? window : globalThis);
