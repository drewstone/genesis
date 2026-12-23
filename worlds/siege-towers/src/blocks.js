// The plain-block version: only enough drawing to make every fact in the rules visible. No art here on purpose.
(() => {
  const G = RULES, { N, T } = G, $ = (s) => document.querySelector(s), c = $('#c'), x = c.getContext('2d');
  const ask = /seed=(\d+)/.exec(location.hash), stepped = /step/.test(location.hash);
  let seed = ask ? +ask[1] : 1 + Math.random() * 1e6 | 0, g = G.make(seed), tool = 'men', guess = G.forecast(g), W = 0, H = 0, D = 1, fx = [], note = '', noteTill = 0, clock = 0;
  const INK = '#efe6d4', KIND = [{ c: '#c79a63', s: 5, n: 'irregulars' }, { c: '#6fae7a', s: 6.5, n: 'Anatolians' }, { c: '#f3f0e8', s: 8, n: 'Janissaries' }];
  const JOBS = {
    men: ['Company', 'free', 'Your armoured company. They hold any one stretch. Move them whenever you like, even in the fight; each stretch takes them a moment to cross.'],
    earth: ['Earth', T.earth, 'Baskets of earth and barrels. Swallows the great gun\'s shot, and fills a hole. But it is a slope: easier to climb than sound wall. Each hour in a row the gun stays on one place, it takes one more load to stop it.'],
    gun: ['Small gun', T.gun, 'Lead shot, three men at a time. Hardly marks Janissary armour. On bare stone it shakes your own wall down; on earth it does not.'],
    bows: ['Crossbows', T.bows, 'On a tower, covering the stretch on each side. One man at a time, straight through armour.'],
    fire: ['Greek fire', T.fire, 'Burns everyone in the ditch, once. Tap the pot in the fight to light it.'],
    carts: ['Carts', T.carts, 'Send carts into the city. Nothing now; from the hour after next, one more hand every hour.'] };
  const bJobs = {}; for (const k in JOBS) { const b = document.createElement('button'); b.innerHTML = `${JOBS[k][0]}<small>${JOBS[k][1] === 'free' ? 'free' : JOBS[k][1] + (JOBS[k][1] > 1 ? ' hands' : ' hand')}</small>`; b.onclick = () => { if (k === 'carts') { if (G.build(g, 'carts')) changed(); $('#tip').textContent = JOBS.carts[2]; return; } tool = k; dress(); }; $('#jobs').append(b); bJobs[k] = b; }

  // ---- words
  const say = (s, secs = 4) => { note = s; noteTill = clock + secs; words(); }, list = (a) => (a.length < 2 ? a[0] : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`), men = (n) => (n === 1 ? 'one man' : `${n} men`);
  function words() {
    let s; if (g.phase === 'work') { const who = [2, 1, 0].map((k) => [KIND[k].n, g.groups.filter((q) => q.kind === k).map((q) => q.at + 1).sort()]).filter((q) => q[1].length).map(([n, at]) => `${n} at ${list(at)}`).join(', '); s = `${who[0].toUpperCase() + who.slice(1)}. The great gun is trained on ${g.aim + 1}${g.earth[g.aim] >= g.need ? ', and the earth there will stop it' : `; ${g.need === 1 ? 'one load' : `${g.need} loads`} of earth would stop it`}. You have ${g.hands === 1 ? 'one hand' : g.hands ? `${g.hands} hands` : 'no hands'} left.`; }
    else s = 'Tap a stretch to send the company there.'; if (clock < noteTill && g.phase !== 'work') s = note; $('#say').textContent = s;
    const next = G.NIGHT[g.hour + 1], names = next && [...new Set(next.map((q) => KIND[q[0]].n))]; $('#count').innerHTML = `Assault ${Math.min(g.hour + 1, G.HOURS)} of ${G.HOURS} &nbsp; <b>${g.through} of ${T.lose}</b> are inside the city${g.phase === 'work' && g.through + guess.reduce((a, n) => a + n, 0) >= T.lose ? ' &nbsp; <b>As it stands, this assault takes the city.</b>' : ''}${g.phase === 'work' && next ? ` &nbsp; After this: ${list(names)}, ${next.length} places` : ''}`;
  }
  function dress() { const work = g.phase === 'work'; for (const k in bJobs) { bJobs[k].className = k === tool ? 'on' : ''; bJobs[k].disabled = !work || (k !== 'men' && g.hands < T[k]) || (k === 'carts' && !G.can(g, 'carts')); } $('#tip').textContent = work ? JOBS[tool][2] : g.fire.some(Boolean) ? 'Tap a fire pot in the ditch to light it. Tap anywhere else to move the company.' : ''; $('#undo').disabled = !work || !g.jobs.length; $('#go').disabled = !work; words(); }
  function changed() { guess = G.forecast(g); dress(); }

  // ---- where things are
  const px = () => { const pad = Math.max(10, W * .02), w = (W - pad * 2) / N; return { pad, w, left: (i) => pad + i * w, mid: (i) => pad + (i + .5) * w, muster: H * .17, ditch: H * .3, wall: H * .62, foot: H * .77, deep: H }; };
  function size() { D = Math.min(2, devicePixelRatio || 1); const r = c.getBoundingClientRect(); W = r.width; H = r.height; c.width = W * D; c.height = H * D; }
  function text(s, X, Y, size, color, align = 'center') { x.font = `${size}px Georgia, serif`; x.textAlign = align; x.fillStyle = color; x.fillText(s, X, Y); }

  function draw() {
    const p = px(), work = g.phase === 'work', big = Math.max(12, Math.min(20, p.w * .2)), wallTop = (i) => p.foot - (p.foot - p.wall) * [.12, .5, .75, 1][g.wall[i]];
    x.setTransform(D, 0, 0, D, 0, 0); x.fillStyle = '#171b25'; x.fillRect(0, 0, W, H); x.fillStyle = '#11141c'; x.fillRect(0, p.ditch + 20, W, p.foot - p.ditch - 20); x.fillStyle = '#201c1a'; x.fillRect(0, p.foot, W, H - p.foot);
    // the great gun, and what it is trained on
    const ax = p.mid(g.aim), gx = W / 2, gy = H * .055, full = work || g.shot ? 1 : g.t / T.shotAt; x.strokeStyle = g.shot ? '#4a3128' : '#ff6b3d'; x.lineWidth = 3; x.setLineDash([9, 7]); x.beginPath(); x.moveTo(gx, gy); x.lineTo(ax, p.wall - 4); x.stroke(); x.setLineDash([]);
    if (!g.shot) { const safe = g.earth[g.aim] >= g.need; if (safe) x.strokeStyle = '#b98a52'; x.strokeRect(p.left(g.aim) + 5, p.wall - 6, p.w - 10, p.foot - p.wall + 12); for (let k = 0; k < g.need; k++) { x.fillStyle = k < g.earth[g.aim] ? '#b98a52' : '#171b25'; x.fillRect(ax - g.need * 8 + k * 16 + 1, p.wall - 62, 13, 13); x.lineWidth = 2; x.strokeRect(ax - g.need * 8 + k * 16 + 1, p.wall - 62, 13, 13); } } // the little squares: loads of earth it takes to stop this shot
    x.save(); x.translate(gx, gy); x.rotate(Math.atan2(p.wall - gy, ax - gx)); x.fillStyle = '#8b5a3c'; x.fillRect(-22, -9, 50, 18); x.fillStyle = '#ff6b3d'; if (!work && !g.shot) x.fillRect(-22, -9, 50 * full, 18); x.restore();
    for (let i = 0; i < N; i++) {
      const L = p.left(i), M = p.mid(i), top = wallTop(i); x.fillStyle = g.wall[i] ? '#7d7b78' : '#3a3836'; x.fillRect(L + 9, top, p.w - 18, p.foot - top);
      for (let k = 0; k < g.earth[i]; k++) { x.fillStyle = ['#8a6238', '#77532e', '#654526'][k]; x.beginPath(); const y = p.foot - k * (p.foot - p.wall) * .24, h = (p.foot - p.wall) * .5; x.moveTo(L + 11, y); x.lineTo(L + 20, y - h); x.lineTo(L + p.w - 20, y - h); x.lineTo(L + p.w - 11, y); x.fill(); }
      const y0 = Math.min(top, g.earth[i] ? p.foot - (p.foot - p.wall) * (.5 + .24 * (g.earth[i] - 1)) : top);
      for (let k = 0; k < g.gun[i]; k++) { const X = M + (g.gun[i] > 1 ? (k ? 1 : -1) * p.w * .17 : 0); x.fillStyle = '#1b1d22'; x.fillRect(X - 7, y0 - 17, 14, 21); x.strokeStyle = '#c9b37a'; x.lineWidth = 1.5; x.strokeRect(X - 7, y0 - 17, 14, 21); }
      if (g.fire[i]) { const Y = p.wall - 40; x.fillStyle = '#ff8a2b'; x.beginPath(); x.arc(M, Y, work ? 9 : 13, 0, 7); x.fill(); x.strokeStyle = '#ffe0a0'; x.lineWidth = 2; x.stroke(); }
      for (let k = 0; k < Math.round(g.guard[i]); k++) { x.fillStyle = '#d7b98a'; x.fillRect(M - 21 + k * 9, p.foot + 5, 6, 9); } text(i + 1, M, p.foot + 34, 15, '#a99f8c');
      const q = g.groups.find((v) => v.at === i);
      if (work && q) { const K = KIND[q.kind], per = Math.max(3, Math.floor((p.w - 14) / (K.s + 3))); x.fillStyle = K.c; for (let k = 0; k < q.n; k++) x.fillRect(M - per * (K.s + 3) / 2 + (k % per) * (K.s + 3), p.muster + (k / per | 0) * (K.s + 3), K.s, K.s); text(q.n, M, p.muster - 7, big, K.c); if (p.w > 60) text(K.n, M, p.ditch + 40, Math.min(15, p.w * .19), K.c); }
      if (work && q) { const n = guess[i]; text(n ? `${n} get in` : 'holds', M, p.foot + 58, Math.min(17, p.w * .235), n ? '#ff8f66' : '#9fd39a'); } else if (!work && g.got[i]) text(`${g.got[i]} in`, M, p.foot + 58, 16, '#ff8f66');
    }
    for (let j = 0; j <= N; j++) { const X = p.left(j); x.fillStyle = '#5d5c5b'; x.fillRect(X - 9, p.wall - 22, 18, p.foot - p.wall + 22); if (g.bows[j]) { x.strokeStyle = '#ffe2a0'; x.lineWidth = 3; x.beginPath(); x.moveTo(X - 9, p.wall - 26); x.quadraticCurveTo(X, p.wall - 41, X + 9, p.wall - 26); x.moveTo(X, p.wall - 22); x.lineTo(X, p.wall - 42); x.stroke(); } }
    if (work && tool !== 'men') { x.strokeStyle = '#ffd27a'; x.lineWidth = 2; for (let i = 0; i < N + (tool === 'bows'); i++) if (G.can(g, tool, i)) { x.beginPath(); if (tool === 'bows') x.arc(p.left(i), p.wall - 30, 13, 0, 7); else x.rect(p.left(i) + 12, p.wall + 6, p.w - 24, p.foot - p.wall - 12); x.stroke(); } } // where the chosen work can go
    const m = g.men, mx = p.mid(m.at), n = Math.ceil(m.hp / 5); for (let k = 0; k < 12; k++) { x.fillStyle = k < n ? '#9ec7ff' : '#2b3442'; x.fillRect(mx - 29 + (k % 6) * 10, p.foot + 66 + (k / 6 | 0) * 12, 8, 10); }
    if (!work) for (const f of g.foes) { if (f.hp <= 0 || f.in) continue; const K = KIND[f.kind], w = p.w - 26, X = p.left(f.at) + 13 + (f.id * 37 % 100) / 100 * w, top = wallTop(f.at), Y = f.x > 0 ? p.foot - 8 - (p.foot - 8 - p.muster) * Math.min(1, f.x / 1.4) : p.foot - 8 - (p.foot - top) * Math.min(1, f.up); x.fillStyle = K.c; x.fillRect(X - K.s / 2, Y - K.s, K.s, K.s); }
    for (const f of fx) { const a = 1 - (clock - f.t) / f.life; if (a <= 0) continue; x.globalAlpha = a; const M = p.mid(f.at); if (f.e === 'bang') { x.fillStyle = '#fff0b8'; x.fillRect(M - 14, p.wall - 42, 28, 22); } else if (f.e === 'bolt') { x.strokeStyle = '#ffe2a0'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(p.left(f.from), p.wall - 30); x.lineTo(M, p.wall - 60); x.stroke(); } else if (f.e === 'fire') { x.fillStyle = '#ff7a1f'; x.fillRect(p.left(f.at) + 9, p.ditch + 30, p.w - 18, p.wall - p.ditch - 30); } else if (f.e === 'shot') { x.fillStyle = f.soaked ? '#a9794a' : '#fff'; x.fillRect(p.left(f.at) - 8, p.wall - 30, p.w + 16, p.foot - p.wall + 34); } x.globalAlpha = 1; }
    fx = fx.filter((f) => clock - f.t < f.life);
  }

  // ---- what happened, in words
  function hear() {
    for (const e of g.events) {
      if (e.e === 'bang' || e.e === 'bolt') fx.push({ ...e, t: clock, life: .18 }); else if (e.e === 'fire') { fx.push({ ...e, t: clock, life: 1 }); say(e.hit ? `The ditch burns at ${e.at + 1}, with ${men(e.hit)} in it.` : `The ditch burns at ${e.at + 1}, with nobody in it.`); }
      else if (e.e === 'shot') { fx.push({ ...e, t: clock, life: .8 }); const took = []; if (e.gun) took.push(e.gun > 1 ? 'both guns' : 'the gun'); if (e.bows) took.push('the crossbows'); if (e.fire) took.push('the fire'); say(e.soaked ? `The earth at ${e.at + 1} swallows the ball.` : `The great gun opens the wall at ${e.at + 1}${took.length ? ` and takes ${list(took)}` : ''}.`); }
      else if (e.e === 'rest') changed();
    } g.events.length = 0; if (g.over && $('#end').style.display !== 'flex') finish();
  }
  function finish() {
    const v = G.verdict(g), h = $('#end h1'), [a, b] = $('#end').querySelectorAll('p'), w = v.worst, at = w && w.at + 1; h.textContent = g.won ? 'The sun is up, and you still have the wall.' : `The city fell in assault ${g.hour + 1} of ${G.HOURS}.`;
    const why = w && { hole: `${w.since >= 0 ? `The great gun had opened ${at} in assault ${w.since + 1}` : `The wall at ${at} was already down`}, and nobody had filled the hole.`, shot: `The great gun opened ${at} while they were climbing. There was not enough earth there to stop the ball.`, armour: `You had ${w.was.gun > 1 ? 'two guns' : 'a gun'} there. Lead shot hardly marks their armour; a crossbow goes through it.`, ramp: 'There was only a bank of earth there, and a bank is easy to climb.', bare: 'There was nothing there but five townspeople.', few: 'What you had there was not enough for that many.' }[w.why];
    a.textContent = w ? `Your worst moment was at ${at}, in assault ${w.hour + 1}: ${w.n} ${KIND[w.kind].n} got in. ${why}` : 'Nobody got in anywhere.';
    const d = v.dear; b.textContent = d ? `The great gun's best shot was at ${d.at + 1}, in assault ${d.hour + 1}. It took ${list([d.gun > 1 && 'two guns', d.gun === 1 && 'a gun', d.bows > 1 && 'crossbows on two towers', d.bows === 1 && 'the crossbows on a tower', d.fire && 'a pot of Greek fire'].filter(Boolean))}. ${d.need === 1 ? 'One more load of earth' : `${d.need} more loads of earth`} would have saved ${d.v > 2 ? 'the lot' : 'it'}.` : ''; $('#end').style.display = 'flex'; dress();
  }

  // ---- hands
  function tap(X, Y) {
    const p = px(), i = Math.max(0, Math.min(N - 1, Math.floor((X - p.pad) / p.w))), j = Math.max(0, Math.min(N, Math.round((X - p.pad) / p.w)));
    if (g.phase === 'assault') { if (g.fire[i] && Y < p.wall - 8) { G.light(g, i); hear(); dress(); } else G.send(g, i); return; }
    if (g.phase !== 'work') return; if (tool === 'men') { G.send(g, i); changed(); return; }
    const spot = tool === 'bows' ? j : i; if (G.build(g, tool, spot)) { changed(); if (tool !== 'men' && g.hands < T[tool]) { tool = 'men'; dress(); } } else $('#tip').textContent = g.hands < T[tool] ? 'Not enough hands left for that.' : tool === 'bows' ? 'That tower already has its crossbows.' : 'There is no room for more of that there.';
  }
  c.addEventListener('pointerdown', (e) => { const r = c.getBoundingClientRect(); tap(e.clientX - r.left, e.clientY - r.top); });
  $('#undo').onclick = () => { const q = g.jobs[g.jobs.length - 1]; if (q && G.undo(g, ...q)) changed(); };
  $('#go').onclick = () => { if (g.phase !== 'work') return; G.go(g); noteTill = 0; dress(); };
  $('#end button').onclick = () => { seed = seed * 7 % 999983 + 1; g = G.make(seed); tool = 'men'; $('#end').style.display = 'none'; changed(); };

  let last = 0, owed = 0; function advance(s) { clock += s; if (g.phase === 'assault') { owed += s; while (owed >= .05 && g.phase === 'assault') { owed -= .05; G.step(g, .05); } hear(); words(); } draw(); }
  function loop(t) { const s = Math.min(.1, (t - last) / 1000 || 0); last = t; advance(s); requestAnimationFrame(loop); }
  addEventListener('resize', () => { size(); draw(); }); const tell = () => parent !== window && parent.postMessage({ type: 'disco-resize', height: Math.round(Math.max(600, Math.min(860, innerWidth * 1.15))) }, '*'); tell();
  changed(); size(); if (stepped) { window.GAME = { get g() { return g; }, advance, tap, px }; addEventListener('click', draw); draw(); } else requestAnimationFrame(loop);
})();
