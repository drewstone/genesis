// The night, played. Pointer in, rules forward, picture and sound out.
(() => {
  const $ = (q) => document.querySelector(q), canvas = $('canvas'), STEP = /step=(\d+)/.exec(location.hash); window.STEPPED = !!STEP;
  const say = (t, hold = 4) => { $('#say').textContent = t; $('#say').style.opacity = t ? 1 : 0; note = hold; }; let note = 0;
  let view; try { view = makeView(canvas); } catch (e) { console.error(e); window.FAIL = String(e); }
  if (!view) { say('This needs WebGL 2, and this browser does not have it.', 1e9); return; }
  const sound = makeSound(), { air, flash, cam } = view, wind = [2.6, -1.1]; let g, t = 0, live = false, seed = +(/seed=(\d+)/.exec(location.hash) || [])[1] || (Date.now() % 9973) + 1, fires = [], ended = 0, bells = 0, touched = false, fightAt = [0, 0], lastHour = '';
  const R = Math.random, P = { x: 0, y: 0, down: false, id: null };
  const fresh = () => { g = SIM.make(seed++); view.reset(); fires = []; ended = 0; cam.s = SIM.L * .45; cam.rise = 0; $('#end').classList.remove('on'); };
  fresh();
  const panOf = (s) => { const p = LAND.spot(s, 0), q = M4.to(cam.vp || M4.look([0, 0, 1], [0, 0, 0]), [p[0], view.ground(s, 0), p[1]]); return Math.max(-.9, Math.min(.9, q[0] * .8)); };
  const place = (s, o, up = 0) => { const p = LAND.spot(s, o); return [p[0], view.ground(s, o) + up, p[1]]; };
  const smoke = (p, n, k, sp, shade, l = 5) => { for (let i = 0; i < n; i++) air.add(p[0] + (R() - .5) * k, p[1] + R() * k * .5, p[2] + (R() - .5) * k, k * (.3 + R() * .4), (R() - .5) * sp, R() * sp * .7, (R() - .5) * sp, 0, ...shade, .3 + R() * .3, l * (.6 + R() * .8), k * .16, -.4, 1.3); };
  const DUST = [.52, .46, .38], SOOT = [.30, .29, .29];

  function hear(e) {
    const pan = e.s === undefined ? 0 : panOf(e.s);
    if (e.e === 'match') sound.match(pan);
    if (e.e === 'shot') {
      const q = g.guns.reduce((a, b) => (Math.abs(b.aim - e.s) < Math.abs(a.aim - e.s) ? b : a)), m = view.gunAt(q), a = place(e.s, -2, WALL_H * .45), d = V.norm(V.sub(a, m)), mz = V.add([m[0], m[1] + 5, m[2]], d, 9); flash.p = [mz[0], mz[1] + 3, mz[2]]; flash.to = a; flash.k = e.big ? 1 : .55; cam.shake = Math.max(cam.shake, e.big ? 2.3 : 1);
      for (let i = 0; i < (e.big ? 34 : 16); i++) { const k = R(); air.add(...V.add(mz, d, k * 16), 3 + R() * 5, d[0] * 26 * k + (R() - .5) * 9, 2 + R() * 6, d[2] * 26 * k + (R() - .5) * 9, 0, .62, .6, .57, .5, 5 + R() * 5, 1.9, -.5, 1.7); } for (let i = 0; i < 26; i++) air.add(...mz, .35 + R() * .5, d[0] * 60 * R() + (R() - .5) * 26, (R() - .2) * 20, d[2] * 60 * R() + (R() - .5) * 26, 1, 4, 1.9, .5, 1, .3 + R() * .6, 0, 20, 1.5);
      smoke(a, e.big ? 40 : 18, e.big ? 13 : 8, e.big ? 13 : 8, DUST, 6); const f = LAND.fr(e.s); for (let i = 0; i < (e.big ? 58 : 22); i++) { const u = (R() - .5) * (e.big ? 17 : 9), z = place(e.s + u, -1, R() * WALL_H), v = 8 + R() * 22, inn = R() < .62 ? -1 : .55; air.rocks.push({ p: z, v: [f.ox * v * inn + (R() - .5) * 12, 6 + R() * 19, f.oz * v * inn + (R() - .5) * 12], a: R() * 6, b: R() * 6, w: (R() - .5) * 14, z: .5 + R() * R() * 2.7 }); } if (air.rocks.length > 420) air.rocks.splice(0, air.rocks.length - 420);
      for (let i = 0; i < 2; i++) fires.push({ p: place(e.s + (R() - .5) * 15, -8 - R() * 7), l: 9 + R() * 9, k: .5 + R() * .35 }); sound.gun(panOf(q.s), e.big); sound.crash(pan, e.big);
    }
    if (e.e === 'fall' && R() < .5) sound.cry(pan, .7); if (e.e === 'break') { bells = Math.max(bells, 1); }
    if (e.e === 'in' && g.through % 12 === 1) sound.bell();
    if (e.e === 'captain') { say('Giustiniani is hit. His men are carrying him away.', 6); sound.bell(.75); }
    if (e.e === 'dawn') { say('Sunrise. The real wall fell about now. Yours is still up.', 7); }
    if (e.e === 'lost') { ended = .001; const f = view.lerpBin(g.wall, 0), hold = clock(g.hour), before = g.hour < SIM.DAWN; $('#end h1').textContent = before ? `They came over at ${hold}.` : `You held until ${hold}.`; $('#end p').textContent = before ? 'On 29 May 1453 the people on this wall held it until about sunrise, half past four by the sun.' : 'On 29 May 1453 the wall gave way at about sunrise. You kept it after that.'; }
  }
  const clock = (h) => { const m = Math.floor(h * 60 + .001); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };

  let acc = 0;
  function advance(dt) {
    t += dt; if (live && !g.over) { if (P.down) { SIM.touch(g, true, view.pick(g, P.x, P.y)); } acc += dt; while (acc >= 1 / 60) { SIM.step(g, 1 / 60); acc -= 1 / 60; } } else if (!live) { for (let i = 0; i < g.MEN; i++) g.mact[i] = 0; }
    for (const e of g.events) hear(e); g.events.length = 0;
    // The view leans after your hand, and after the trouble when your hand is off the wall.
    let w = 0, ws = 0, near = 0; for (let b = 0; b < g.NB; b++) { w += g.press[b]; ws += g.press[b] * (b + .5) * g.BIN; near = Math.max(near, g.press[b]); } if (w > 3) { fightAt[0] += (ws / w - fightAt[0]) * Math.min(1, dt); } fightAt[1] += (Math.min(1, w / 90) - fightAt[1]) * Math.min(1, dt * 2);
    const want = Math.max(95, Math.min(SIM.L - 150, P.down && live ? g.hand.s : cam.s)); cam.s += (want - cam.s) * Math.min(1, dt * (Math.abs(want - cam.s) > 45 ? .85 : .25)); cam.shake *= Math.exp(-dt * 3.4); flash.k *= Math.exp(-dt * 5.2); if (flash.k < .01) flash.k = 0;
    for (const f of fires) { f.l -= dt; if (R() < dt * 26) air.add(f.p[0] + (R() - .5) * 3, f.p[1] + 1.6 * f.k, f.p[2] + (R() - .5) * 3, (1.6 + R() * 2) * f.k * 1.3, 0, 2.2, 0, 4, 1, 1, 1, .7, .5 + R() * .4, 1); if (R() < dt * 4) air.add(f.p[0], f.p[1] + 5, f.p[2], 2.4, 0, 6, 0, 0, ...SOOT, .34, 7, 1.5, -.3, .3); if (R() < dt * 9) air.add(f.p[0], f.p[1] + 3, f.p[2], .16, (R() - .5) * 5, 6 + R() * 7, (R() - .5) * 5, 1, 4, 1.7, .4, 1, 1 + R(), 0, 1, .6); } fires = fires.filter((f) => f.l > 0);
    // Arrows from the plain, stones and bolts from the wall, dust under many feet, blows where they meet.
    if (live && !g.over) { let shots = dt * 60; for (let k = 0; k < 12; k++) { if (R() > shots * .55) continue; const i = R() * g.FOES | 0, st = g.fst[i]; if (st === SIM.MARCH) { const a = place(g.fs[i], 3 + g.fd[i], 3); if (R() < .3) air.add(a[0], a[1] - 2.6, a[2], 1.6, 0, 1, 0, 0, .36, .31, .25, .17, 2.4, 1.3, -.2, .5); if (R() < .25 && g.fd[i] < 75) { const b = place(g.fs[i] + (R() - .5) * 20, -2, WALL_H), T = 1.05, v = [(b[0] - a[0]) / T, (b[1] - a[1]) / T + 13 * T, (b[2] - a[2]) / T]; air.add(...a, .11, ...v, 3, .55, .46, .34, .8, T, 0, 26); } } else if (st === SIM.CLIMB || st === SIM.TOP) { const b = SIM.bin(g.fs[i]); if (g.here[b] > 1) { const pn = panOf(g.fs[i]); if (R() < .35) sound.steel(pn, .5 + R() * .7); if (R() < .35) { const a = place(g.fs[i], view.lerpBin(g.wall, g.fs[i]) > .75 ? 0 : -3 - g.front[b], SIM.tall(g, b) * WALL_H + 3); for (let q = 0; q < 4; q++) air.add(...a, .13, (R() - .5) * 14, R() * 9, (R() - .5) * 14, 1, 4, 2.6, 1.2, 1, .25 + R() * .2, 0, 24); } } } }
      if (P.down) for (let k = 0; k < 2; k++) { const i = R() * g.MEN | 0; if (g.mhp[i] > 0 && g.mv[i]) sound.step(panOf(g.ms[i]), .8); } }
    if (bells > 0 && (bells -= dt) <= 0) { bells = 0; sound.bell(); }
    const wv = !live ? 0 : g.t / SIM.NIGHT < .3 ? 0 : g.t / SIM.NIGHT < .62 ? 1 : 2; sound.tick(dt, { fight: live ? fightAt[1] : 0, pan: panOf(fightAt[0] || SIM.L / 2), glow: .5, wave: g.over ? -1 : wv, drum: live ? .75 : .3, dpan: 0 });
    air.step(dt, wind); if (ended) { ended += dt; cam.rise += (34 - cam.rise) * dt * .16; if (ended > 2.6) $('#end').classList.add('on'); }
    const hr = clock(g.hour); if (hr !== lastHour) $('#hour').textContent = lastHour = hr; if (note > 0 && (note -= dt) <= 0) say('');
  }
  const picture = (dt) => view.draw(g, t, dt, { fires, end: Math.min(1, ended / 3) });

  const at = (e) => { const r = canvas.getBoundingClientRect(); P.x = (e.clientX - r.left) / r.width * 2 - 1; P.y = 1 - (e.clientY - r.top) / r.height * 2; };
  canvas.addEventListener('pointerdown', (e) => { if (P.id !== null && P.down) return; at(e); P.id = e.pointerId; P.down = true; try { canvas.setPointerCapture(e.pointerId); } catch { } sound.start(); if (!live) { live = true; say(''); } });
  canvas.addEventListener('pointermove', (e) => { if (P.id === null || e.pointerId === P.id) at(e); });
  const off = (e) => { if (e.pointerId !== P.id) return; P.down = false; P.id = null; SIM.touch(g, false, g.hand.s); }; canvas.addEventListener('pointerup', off); canvas.addEventListener('pointercancel', off); canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  $('#again').addEventListener('click', () => { fresh(); live = true; }); $('#sound').addEventListener('click', () => { sound.start(); sound.mute(!sound.muted); $('#waves').style.opacity = sound.muted ? .15 : 1; });
  say('Drag along the wall. They will run to your hand.', 1e9);

  // Keep it smooth: draw fewer pixels when frames run long, more when there is room.
  let scale = Math.min(1.6, devicePixelRatio || 1); const tell = () => { try { parent.postMessage({ type: 'disco-resize', height: Math.round(Math.min(900, Math.max(420, innerWidth * (innerWidth < 700 ? 1.02 : .5625)))) }, '*'); } catch { } }; tell(); addEventListener('resize', tell);
  if (STEP) { const dt = 1 / +STEP[1]; view.size(+(/scale=([\d.]+)/.exec(location.hash) || [])[1] || 1); window.GAME = { get g() { return g; }, view, sound, P, go(n = 1, show = true) { for (let i = 0; i < n; i++) advance(dt); if (show) picture(dt); return { t: g.t, hour: clock(g.hour), through: g.through, killed: g.killed, men: g.mhp.reduce((a, x) => a + (x > 0), 0), over: g.over, cam: cam.s }; }, live() { live = true; say(''); }, touch(s) { if (s === null) { P.down = false; SIM.touch(g, false, g.hand.s); return; } const p = LAND.spot(s, -2), q = M4.to(cam.vp, [p[0], view.ground(s, -2) + WALL_H * .75, p[1]]); P.x = q[0]; P.y = q[1]; P.down = true; } }; view.size(scale = +(/scale=([\d.]+)/.exec(location.hash) || [])[1] || 1); picture(dt); return; }
  let then = performance.now(), slow = 0, fast = 0; const loop = (now) => { const ms = now - then; then = now; const dt = Math.min(.05, ms / 1000); if (ms > 21) { slow++; fast = 0; } else { fast++; slow = Math.max(0, slow - .5); } if (slow > 24 && scale > .5) { scale *= .85; slow = 0; } if (fast > 600 && scale < Math.min(1.6, devicePixelRatio || 1)) { scale *= 1.08; fast = 0; } view.size(scale); advance(dt); picture(dt); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
})();
