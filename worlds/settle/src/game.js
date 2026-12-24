/* Hands, words and the shape of a run. */
(async function () {
const $ = s => document.querySelector(s), hash = location.hash, opt = (k, d) => { const m = hash.match(new RegExp(k + '=([\\w.-]+)')); return m ? m[1] : d; };
const stepMs = +opt('step', 0), load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const D = {}; await Promise.all(Object.keys(ART).map(async k => { D[k] = await load(ART[k]); })); D.parcels = PARCELS; D.keep = !!stepMs; D.light_ = opt('light', '') === '1'; D.samples = +opt('msaa', 4);
const land = VALLEY.decode(LAND), cv = $('#c'), Z = Scene(cv, D), snd = Sound();
let S, mode = 'title', draft = null, name = '', day = 0, fade = 0, runs = 0, seed = +opt('seed', (Math.random() * 1e6) | 0), endT = 0, hint = 0, auto = null, turnedAt = -99, scale = +opt('scale', 0) || Math.min(1.5, devicePixelRatio || 1);
const TRUE = { city: [63.0, 43.6], bridge: [63.85, 48.15] };                          // the cathedral, and the bishop's bridge of 1244

function fresh() { S = VALLEY.Sim(land, { seed: seed + runs * 77, water: Z.water, rival: Math.max(5.5, 8 - wins * .8), stone: 30 }); Z.begin(S); draft = null; day = 0; endT = 0; said = {}; name = ''; Z.storm = Z.sick = 0; }
let wins = 0, said = {};

// ---------- words: one line at a time, only when it helps
const lineEl = $('#line'); let queue = [], shown = 0, holdFor = 0;
function tell(t, hold, now) { if (now) { queue = []; shown = 0; } if (queue.length > 1) return; queue.push([t, hold || 3.6]); }
const once = (k, t, hold, now) => { if (!said[k]) { said[k] = 1; tell(t, hold, now); return true; } };
function words(dt) { holdFor -= dt; if (holdFor > 0 && shown) return; if (queue.length) { const q = queue.shift(); lineEl.innerHTML = q[0]; lineEl.className = 'on'; holdFor = q[1]; shown = 1; } else if (shown) { lineEl.className = ''; shown = 0; } }
const pairName = i => { const p = VALLEY.PAIRS[i]; return `${VALLEY.GATES[p[0]].n} to ${VALLEY.GATES[p[1]].n}`; };

// a name by the rules English place names really follow: who is near, and what the ground is
function christen(x, y) {
  const near = S.villages.map(v => [Math.hypot(v.x - x, v.y - y), v.n]).concat([[Math.hypot(S.sarum.x - x, S.sarum.y - y), 'Sarum']]).sort((a, b) => a[0] - b[0])[0], c = S.cellOf(x, y), rem = land.rem[c];
  const stem = { Stratford: 'Strat', Bemerton: 'Bemer', Quidhampton: 'Quid', Netherhampton: 'Nether', 'West Harnham': 'Harn', 'East Harnham': 'Harn', Britford: 'Brit', Laverstock: 'Laver', Ford: 'Winter', Milford: 'Mil', Fisherton: 'Fisher', Fugglestone: 'Fuggle', Sarum: 'Sar' }[near[1]];
  let river = 9; for (let a = 0; a < 12; a++) for (const r of [.3, .6, .9, 1.2]) if (Z.water(x + Math.cos(a / 12 * 6.283) * r, y + Math.sin(a / 12 * 6.283) * r)) river = Math.min(river, r);
  const n = stem + (near[1] === 'Sarum' && near[0] < 2.2 ? 'bury' : rem > 22 ? 'don' : river < 1.3 ? 'bourne' : rem < 1.3 ? 'mead' : rem < 4 ? 'wick' : 'leigh'); return n;
}

// ---------- labels that belong to places
const tags = {}; function tag(id, x, y, lift, html, cls, show) { let e = tags[id]; if (!e) { e = tags[id] = document.createElement('div'); e.className = 'tag ' + (cls || ''); $('#tags').append(e); e.h = ''; } const p = Z.screen(x, y, lift), on = show && p[2] && p[0] > -.05 && p[0] < 1.05 && p[1] > .02 && p[1] < 1; e.style.opacity = on ? 1 : 0; if (on) { if (e.h !== html) { e.innerHTML = html; e.h = html; } const w = cv.clientWidth, half = e.half || 40; let px = p[0] * w; if (px < half + 8) px = half + 8; if (px > w - half - 8) px = w - half - 8; e.style.transform = `translate(${px.toFixed(1)}px,${(p[1] * cv.clientHeight).toFixed(1)}px) translate(-50%,-100%)`; if (!e.half || Math.random() < .02) e.half = e.offsetWidth / 2; } }
const num = v => Math.round(v).toLocaleString('en-GB');
function labels() {
  const play = mode === 'play' || mode === 'place', d = Z.cam.d;
  tag('wilton', S.them.x, S.them.y, 1.5, `<b>Wilton</b><i>${num(S.them.pop)}</i>`, 'town them', mode !== 'title' && mode !== 'truth');
  if (S.you) tag('you', S.you.x, S.you.y, S.you.church === 3 ? 2.9 : S.you.church === 2 ? 1.7 : 1.05, `<b>${name}</b><i>${num(S.you.pop)}</i>`, 'town you', mode !== 'truth'); else if (tags.you) tags.you.style.opacity = 0;
  tag('sarum', S.sarum.x, S.sarum.y, 1.3, 'Old Sarum', 'small', mode !== 'title' && mode !== 'truth' && S.t < 40);
  const say = S.you && draft && draft.what; S.gates.forEach((g, i) => { let hot = 0; if (say) VALLEY.PAIRS.forEach((p, k) => { if ((p[0] === i || p[1] === i) && draft.what.won[k] && !S.won[k]) hot = 1; }); tag('g' + i, clamp(g.x, 1.4, 86.6), clamp(g.y, 1.6, 65), .4, `to ${g.n}`, 'gate', play && d > 30); if (tags['g' + i]) tags['g' + i].classList.toggle('hot', !!hot); });
  S.villages.forEach((v, i) => { const k = VALLEY.PAIRS.length + i, hot = say && draft.what.won[k] && !S.won[k]; tag('v' + i, v.x, v.y, .55, v.n, 'small', play && (d < 46 || hot)); if (tags['v' + i]) tags['v' + i].classList.toggle('hot', !!hot); });
}
const stones = $('#stone'), cobbles = Array.from({ length: 20 }, () => { const e = document.createElement('i'); stones.querySelector('div').append(e); return e; });
function purse() { const on = mode === 'play'; stones.className = on ? 'on' : ''; if (!on) return; const have = S.you.stone / 3, cost = draft && draft.r ? draft.r.cost / 3 : 0; cobbles.forEach((e, i) => { const v = clamp(have - i, 0, 1); e.style.transform = `scale(${v < .15 ? 0 : .55 + .45 * v})`; e.className = v > 0 && i >= have - cost - .5 ? 'spend' : ''; }); }

// ---------- hands
const ptr = new Map(); let grab = null, pinch = null, tapAt = null, vel = [0, 0], cursor = null;
const rel = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
const reachPx = () => Z.cam.d * .5236 / cv.clientHeight;                                 // map units under one screen pixel
function snap(x, y, r) { let best = null, bd = r; const see = (qx, qy, w) => { const d = Math.hypot(qx - x, qy - y) * w; if (d < bd) { bd = d; best = [qx, qy]; } }; if (S.you) { see(S.you.x, S.you.y, .6); } const c0 = S.cellOf(x, y), n = Math.ceil(r / S.U) + 1; for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const c = c0 + i + j * S.W; if (c > 0 && c < S.N && S.road[c]) see(S.px[c], S.py[c], 1); } return best; }
function down(e) {
  snd.wake(); const p = rel(e); ptr.set(e.pointerId, p); if (ptr.size === 2) { draft = null; grab = null; const [a, b] = [...ptr.values()]; pinch = { l: Math.hypot(a[0] - b[0], (a[1] - b[1]) * cv.clientHeight / cv.clientWidth), d: Z.cam.d, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; return; }
  if (ptr.size > 2) return; tapAt = { p, t: performance.now(), moved: 0 }; const q = Z.pick(...p); if (!q) return;
  if (mode === 'play') { const s = snap(q[0], q[1], Math.max(.55, reachPx() * (e.pointerType === 'touch' ? 30 : 17))); if (s) { draft = { pts: [s], raw: q, what: null, r: null, dirty: false }; snd.pluck(0); return; } }
  grab = { q, p }; vel = [0, 0];
}
function move(e) {
  const p = rel(e); cursor = p; if (!ptr.has(e.pointerId)) return; const was = ptr.get(e.pointerId); ptr.set(e.pointerId, p); if (tapAt) tapAt.moved = Math.max(tapAt.moved, Math.hypot((p[0] - tapAt.p[0]) * cv.clientWidth, (p[1] - tapAt.p[1]) * cv.clientHeight));
  if (pinch && ptr.size === 2) { const [a, b] = [...ptr.values()], l = Math.hypot(a[0] - b[0], (a[1] - b[1]) * cv.clientHeight / cv.clientWidth), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; zoom(pinch.d * pinch.l / Math.max(.02, l), m); shove(pinch.m, m); pinch.m = m; return; }
  if (draft) { const q = Z.pick(...p); if (q) extend(q); return; }
  if (grab && tapAt && tapAt.moved > 6) shove(was, p);
}
function shove(a, b) { const A = Z.pick(...a), B = Z.pick(...b); if (!A || !B) return; const dx = A[0] - B[0], dy = A[1] - B[1]; if (Math.hypot(dx, dy) > 30) return; Z.cam.x = clamp(Z.cam.x + dx, 2, 86); Z.cam.y = clamp(Z.cam.y + dy, 4, 63); vel = [dx * 30, dy * 30]; auto = null; Z.aim(); }
function zoom(d, at) { d = clamp(d, 9, far()); const A = at && Z.pick(...at); Z.cam.d = d; tilt(); Z.aim(); const B = at && Z.pick(...at); if (A && B && Math.hypot(A[0] - B[0], A[1] - B[1]) < 30) { Z.cam.x = clamp(Z.cam.x + A[0] - B[0], 2, 86); Z.cam.y = clamp(Z.cam.y + A[1] - B[1], 4, 63); } auto = null; Z.aim(); }
const tall = () => cv.clientHeight > cv.clientWidth * 1.05, far = () => tall() ? 118 : 88, tilt = () => { Z.cam.pitch = lerp(.62, .93, ease(9, 70, Z.cam.d)); };
function extend(q) {
  const pts = draft.pts, l = pts[pts.length - 1]; q = [clamp(q[0], .8, 87.2), clamp(q[1], .8, 65.2)]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) < .22) return;
  for (let i = 0; i < pts.length - 4; i++) if (Math.hypot(pts[i][0] - q[0], pts[i][1] - q[1]) < .45) { pts.length = i + 1; draft.dirty = true; return; }   // drawing back over the line rubs it out
  pts.push(q); draft.dirty = true;
}
const round = pts => { let p = pts; for (let r = 0; r < 2; r++) p = p.flatMap((q, i) => i < p.length - 1 ? (i ? [] : [q]).concat([[q[0] * .75 + p[i + 1][0] * .25, q[1] * .75 + p[i + 1][1] * .25], [q[0] * .25 + p[i + 1][0] * .75, q[1] * .25 + p[i + 1][1] * .75]]) : [q]); return p; };
function consider() {                                                                      // what would this road do?
  if (!draft || !draft.dirty || draft.pts.length < 2) return; draft.dirty = false; const e = draft.pts[draft.pts.length - 1], s = snap(e[0], e[1], Math.max(.5, reachPx() * 14)); draft.end = s && Math.hypot(s[0] - draft.pts[0][0], s[1] - draft.pts[0][1]) > .8 ? s : null;
  const raw = draft.end ? draft.pts.concat([draft.end]) : draft.pts; draft.line = round(raw); draft.cells = S.cells(draft.line); draft.r = S.reach(draft.cells, S.you.stone); draft.what = S.what(draft.r.cells, draft.r.raise); const n = draft.what.won.reduce((k, w, i) => k + (w && !S.won[i] ? 1 : 0) - (!w && S.won[i] ? 1 : 0), 0); if (n > (draft.n || 0)) snd.pluck(n); draft.n = n;
}
function upp(e) {
  const p = ptr.get(e.pointerId); ptr.delete(e.pointerId); if (ptr.size < 2) pinch = null; if (e.type === 'pointercancel') { draft = null; return; }
  if (draft) { consider(); if (draft.r && draft.line.length > 2) { const raise = draft.r.raise, l = S.lay(S.you, draft.line); if (l) { snd.dig(); if (!l.whole) once('short', 'The stone ran out. Carry the road on when more comes in.'); if (raise) once('raised', 'Stone, raised above the river. It will hold.'); } } draft = null; return; }
  if (mode === 'place' && tapAt && tapAt.moved < 9 && p) { const q = Z.pick(...p); if (q) place(q); } grab = null;
}
function both(q) { const t = tall(), as = cv.clientWidth / cv.clientHeight, gap = Math.abs(q[0] - S.them.x), d = t ? clamp((gap + 20) / .62, 62, 112) : clamp(Math.max((gap + 26) / (.536 * as), (Math.abs(q[1] - S.them.y) + 26) / .66), 58, far()); auto = { x: (q[0] + S.them.x) / 2 + (t ? 3 : 2), y: t ? (q[1] * 2 + S.them.y) / 3 : lerp((q[1] + S.them.y) / 2, 34, .4), d, k: 1.1 }; }   // keep both towns in sight
function place(q) { if (!S.settle(q[0], q[1])) { tell(Z.water(q[0], q[1]) ? 'That is the river.' : 'Too close to Wilton. They would not have it.', 2.2, true); return; } name = christen(q[0], q[1]); mode = 'play'; snd.hammer(1); snd.pluck(3); hint = 0; S.recount(); both(q); tell(`You call it ${name}. Nobody comes. The road runs through Wilton.`, 4, true); tell('Drag from your door to a road.', 60); }
cv.addEventListener('pointerdown', e => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (_) {} down(e); }); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', upp); cv.addEventListener('pointercancel', upp); cv.addEventListener('pointerleave', () => { cursor = null; });
cv.addEventListener('wheel', e => { e.preventDefault(); if (mode !== 'title') zoom(Z.cam.d * Math.exp(clamp(e.deltaY, -120, 120) * .0022), rel(e)); }, { passive: false }); cv.addEventListener('contextmenu', e => e.preventDefault());
const keys = {}; addEventListener('keydown', e => { keys[e.key] = 1; if (e.key.startsWith('Arrow')) e.preventDefault(); }); addEventListener('keyup', e => { keys[e.key] = 0; });

// ---------- what just happened
Z.arrived = f => { if (f.mine) snd.coin(); }; Z.built = k => { snd.bell(k); if (k > 0) once('church' + k, ['', `${name} has a church of its own.`, 'Masons come. There will be a minster.', 'They are raising a spire you could see from Wilton.'][k], 4); };
function hear() {
  for (const e of S.events) {
    if (e.k === 'turn' && S.you && S.t > 1) { if (e.up > e.down) { turnedAt = S.t; snd.turn(e.up); if (!said.first) { said.first = 1; tell('Look at the carts. They are turning to you.', 4, true); once('second', 'Every road costs stone. Travellers bring you more.', 4); } } else if (e.down > 2) { snd.lose(); } }
    if (e.k === 'rival' && e.gain > 0) { snd.drum(); once('rival', 'Wilton is laying a road to win them back.', 4) || (e.gain > 6 && tell(`Wilton builds towards ${e.to}.`, 2.6)); } if (e.k === 'rival' && e.raise) once('rivalstone', 'Wilton is rebuilding in stone.', 3);
    if (e.k === 'flood') { snd.flood(e.peak); } if (e.k === 'swept') { snd.crash(); for (let i = 0; i < 12; i++) Z.puff(e.x + (Math.random() - .5) * .5, e.y + (Math.random() - .5) * .5, .05, .12, [.85, .88, .9], .6, 1.4, .3); if (e.who === 1) { tell('The river has taken your bridge. Draw it again.', 4, true); said.swept = 1; } else once('theirs', 'Their bridge is gone. The road is open to you.', 3.4); }
    if (e.k === 'drown') { Z.lost(Object.assign({ drown: 1, a: Math.random() * 6, v: Math.random() }, e)); once('drown', 'Low ground drowns.', 3); } if (e.k === 'leave') Z.lost(Object.assign({ a: Math.random() * 6, v: Math.random() }, e));
    if (e.k === 'dry' && said.swept) once('stone', 'Draw along a road you have made to raise it in stone.', 5); if (e.k === 'dry' && !said.swept && S.t > 40) once('stone', 'Draw along a road you have made to raise it in stone. The river cannot take stone.', 5);
    if (e.k === 'wet') tell('1315. It rains all summer, and the next, and the next.', 4.5, true); if (e.k === 'plague') { tell('1348. The pestilence comes in with the carts.', 5, true); snd.toll(); } if (e.k === 'over') finish();
    if (e.k === 'open' && e.who === 1) snd.hammer(.6);
  } S.events.length = 0;
  if (S.warn > .3 && !said['rain' + (S.nextFlood() | 0)]) { said['rain' + (S.nextFlood() | 0)] = 1; if (!said.rain) { said.rain = 1; tell('Rain on the hills. The river will rise.', 4, true); } }
  if (S.t > 6 && S.you.thirst < .9) once('dry', 'The wells are deep up here, and often dry.', 4);
}

// ---------- the end of a run, and what really happened
const card = $('#card');
function finish() { mode = 'end'; endT = 0; draft = null; queue = []; lineEl.className = ''; shown = 0; snd.end(S.over); if (S.over === 'won') wins++; }
function metres() { let b = 1e9; for (const q of Z.bridges || []) { const c = S.owner[q.c] === 1 && S.road[q.c] > 1; if (c) b = Math.min(b, Math.hypot(q.x - TRUE.bridge[0], q.y - TRUE.bridge[1]) * 100); } return b; }
function ending(dt) {
  const was = endT; endT += dt; const cross = t => was < t && endT >= t;
  if (cross(.4)) { const gone = S.over === 'gone'; card.innerHTML = gone ? `<h2>${S.year | 0}</h2><p>The last of them shuts the door. ${name} goes back to grass.</p>` : `<h2>1377</h2><p>The king taxes every head, so his men come to count them.</p><div class="tally"><span class="you"><b>${num(S.you.pop)}</b>${name}</span><span class="them"><b>${num(S.them.pop)}</b>Wilton</span></div><p>${S.over === 'won' ? 'The road is yours, and the valley with it.' : 'The road never quite left Wilton.'}</p>`; card.className = 'on'; }
  if (cross(6.5)) { card.className = ''; mode = 'truth'; const m = metres(); auto = tall() ? { x: 60, y: 45, d: 46, k: .7 } : { x: 60.5, y: 43.5, d: 34, k: .7 }; snd.bell(3);
    setTimeout_(1.6, () => { card.innerHTML = `<h2>Where it really went</h2><p>In 1244 a bishop put a stone bridge just here. The road from London to the west swung over it and left Wilton behind. In 1377 the king's men counted <b>3,226</b> people in Salisbury, and fewer than 730 in Wilton.</p>${m < 9000 ? `<p>Your nearest bridge stood <b>${m < 1000 ? Math.round(m / 10) * 10 + ' metres' : (m / 1000).toFixed(1) + ' kilometres'}</b> from his. His still carries people today.</p>` : `<p>His still carries people today.</p>`}<button id="again">Settle again</button>`; card.className = 'on low'; $('#again').onclick = again; }); }
}
let later = []; const setTimeout_ = (t, f) => later.push([t, f]);
function again() { card.className = ''; runs++; later = []; fresh(); mode = 'place'; home(1); tell('Put down the first house. Somewhere else, this time?', 60, true); snd.start(); }
function home(k) { const h = tall() ? { x: 40, y: 34, d: 112 } : { x: 45, y: 35.5, d: Math.min(88, 80 * Math.max(1, 1.78 / (cv.clientWidth / cv.clientHeight))) }; if (k) auto = Object.assign({ k }, h); else Object.assign(Z.cam, h); Z.cam.yaw = tall() ? -Math.PI / 2 : 0; tilt(); }
$('#begin').onclick = () => { snd.wake(); snd.start(); $('#title').className = 'off'; mode = 'place'; home(.9); tell('It is 1220. Put down the first house.', 60, true); };
const mute = $('#mute'); mute.onclick = () => { mute.textContent = snd.mute() ? 'Sound off' : 'Sound on'; };

// ---------- the marks your hand makes
function marks() {
  if (mode === 'place' && cursor && !tall()) { const q = Z.pick(...cursor); if (q && Math.hypot(q[0] - S.them.x, q[1] - S.them.y) > 14 && !Z.water(q[0], q[1])) Z.ring(q[0], q[1], .5, .05, [1, .92, .7], 0); }
  if (mode === 'play' && S.you && !said.first && !draft) { let b = null, bd = 99; for (let c = 0; c < S.N; c++) if (S.road[c]) { const d = Math.hypot(S.px[c] - S.you.x, S.py[c] - S.you.y); if (d < bd && d > .7) { bd = d; b = c; } } if (b !== null) { hint += 1 / 60; const k = (Z.now * .55) % 1.4, p = []; for (let i = 0; i <= 12; i++) { const t = Math.min(1, k) * i / 12; p.push([lerp(S.you.x, S.px[b], t), lerp(S.you.y, S.py[b], t)]); } Z.ribbon(p, .11, [1, .9, .6], 2); Z.ring(S.you.x, S.you.y, .62 + .08 * Math.sin(Z.now * 4), .05, [1, .92, .7], 0); } }
  if (draft && draft.line) { const w = draft.what, k = Math.max(1, Math.round(draft.line.length * draft.r.cells.length / Math.max(1, draft.cells.length))); Z.ribbon(draft.line.slice(0, Math.max(2, k)), draft.r.raise ? .17 : .13, draft.r.raise ? [.82, .86, .92] : [1, .94, .76], 0); if (k < draft.line.length - 1) Z.ribbon(draft.line.slice(k - 1), .09, [1, .8, .6], 2);
    if (w) VALLEY.PAIRS.forEach((p, i) => { const now = S.won[i], then = w.won[i]; if (now === then && !(then && Math.random() < 0)) return; const P_ = then ? w.P[0] : w.P[1], c = Z.way(P_, S.gates[p[0]].c, S.gates[p[1]].c), pts = []; for (let q = 0; q < c.length; q += 2) pts.push([S.px[c[q]], S.py[c[q]]]); let s = pts; for (let r = 0; r < 2; r++) s = s.map((q, j) => j && j < s.length - 1 ? [(s[j - 1][0] + 2 * q[0] + s[j + 1][0]) / 4, (s[j - 1][1] + 2 * q[1] + s[j + 1][1]) / 4] : q); Z.ribbon(s, (.1 + p[2] * .018) * Math.max(1, Z.cam.d / 42), then ? [1, .78, .3] : [.9, .25, .15], 1); }); }
  if (mode === 'truth') { const p = 1 + .06 * Math.sin(Z.now * 2.4); Z.ring(TRUE.bridge[0], TRUE.bridge[1], .75 * p, .07, [1, .82, .4], 0); Z.ring(TRUE.city[0], TRUE.city[1], 2.6, .06, [1, .82, .4], 0); const via = [[S.gates[0].x, S.gates[0].y], [80, 18], [73, 28], [67, 37], [64.6, 42], [63.9, 46], TRUE.bridge, [62.5, 51], [57, 55.5], [47, 60], [S.gates[3].x, S.gates[3].y]]; Z.ribbon(round(via), .22, [1, .82, .4], 1); }
}
function advice() { const w = draft && draft.what, e = $('#would'); if (!w || !draft.r) { e.className = ''; return; } let best = -1, bw = 0, n = 0, lost = -1; VALLEY.PAIRS.forEach((p, i) => { if (w.won[i] && !S.won[i]) { n++; if (p[2] > bw) { bw = p[2]; best = i; } } if (!w.won[i] && S.won[i]) lost = i; }); let vs = []; S.villages.forEach((v, i) => { const k = VALLEY.PAIRS.length + i; if (w.won[k] && !S.won[k]) vs.push(v.n); });
  let t = draft.r.raise ? 'Raise this road in stone' : best >= 0 ? `${pairName(best)}${n > 1 ? ` and ${n - 1} more road${n > 2 ? 's' : ''}` : ''} would turn to you` : lost >= 0 ? `This would hand ${pairName(lost)} to Wilton` : vs.length ? `${vs.slice(0, 2).join(' and ')} would come to you` : draft.r.whole ? 'Nobody would turn for this yet' : 'Not enough stone to finish it'; if (e.t !== t) { e.t = t; e.textContent = t; } e.className = 'on' + (best >= 0 || vs.length ? ' good' : lost >= 0 && best < 0 ? ' bad' : ''); }

// ---------- the clock
let last = 0, slowT = 0, frames = 0;
function step(dt, draw) {
  words(dt); for (const q of later) q[0] -= dt; later.filter(q => q[0] <= 0).forEach(q => q[1]()); later = later.filter(q => q[0] > 0);
  if (mode === 'play') { S.tick(dt); hear(); } else if (mode === 'end' || mode === 'truth') ending(dt);
  const want = mode === 'title' ? .035 + .02 * Math.sin(Z.now * .1) : mode === 'place' ? .05 : clamp((S.year - 1220) / 157, 0, 1) * .95 + .05; day += (want - day) * Math.min(1, dt * (mode === 'place' ? 1.5 : 4)); if (mode === 'truth') day += (.42 - day) * Math.min(1, dt * 1.2);
  const st = mode === 'play' ? Math.max(S.warn * .8, S.level > .05 ? 1 : 0) : 0; Z.storm += (st - Z.storm) * Math.min(1, dt * .9); const sk = mode === 'play' && S.plague > 0 ? Math.min(1, S.plague * 2.2) : 0; Z.sick += (sk - Z.sick) * Math.min(1, dt * 1.2); fade = Math.min(1, fade + dt * .7);
  const c = Z.cam, v = c.d * dt * .6; if (mode !== 'title') { if (keys.ArrowLeft || keys.a) { c.x -= v; auto = null; } if (keys.ArrowRight || keys.d) { c.x += v; auto = null; } if (keys.ArrowUp || keys.w) { c.y -= v; auto = null; } if (keys.ArrowDown || keys.s) { c.y += v; auto = null; } c.x = clamp(c.x, 2, 86); c.y = clamp(c.y, 4, 63); }
  if (!ptr.size && Math.hypot(...vel) > .05) { c.x = clamp(c.x + vel[0] * dt, 2, 86); c.y = clamp(c.y + vel[1] * dt, 4, 63); vel = vel.map(q => q * Math.exp(-dt * 6)); }
  if (auto) { const k = 1 - Math.exp(-dt * auto.k); c.x += (auto.x - c.x) * k; c.y += (auto.y - c.y) * k; c.d += (auto.d - c.d) * k; tilt(); if (Math.abs(auto.d - c.d) < .1 && Math.hypot(auto.x - c.x, auto.y - c.y) < .05) auto = null; }
  if (mode === 'title') { c.x = 50 + 3 * Math.sin(Z.now * .05); c.y = 37; }
  Z.live(dt); consider(); snd.state({ storm: Z.storm, level: S.level, people: S.you ? S.you.pop : 0, share: S.you ? S.you.income / 74 : 0, day, sick: Z.sick, mode, dt, close: ease(60, 14, c.d) });
  if (draw !== false) { fit(); Z.aim(); marks(); Z.draw(dt, day, { fade: ease(0, 1, fade), tilt: draft ? .25 : ease(20, 60, c.d) * .5 + .28 }); labels(); purse(); advice(); $('#year').textContent = mode === 'play' ? S.year | 0 : ''; $('#year').className = mode === 'play' ? 'on' : ''; }
}
function fit() { const w = Math.max(2, Math.round(cv.clientWidth * scale)), h = Math.max(2, Math.round(cv.clientHeight * scale)); const t = tall(); if (w !== cv.width || h !== cv.height) { Z.size(w, h); if (fit.t !== t) { fit.t = t; if (mode !== 'title') home(0); else { Z.cam.yaw = t ? -Math.PI / 2 : 0; } } } }
fresh(); Object.assign(Z.cam, { x: 50, y: 37, d: tall() ? 60 : 46 }); Z.cam.yaw = tall() ? -Math.PI / 2 : 0; tilt(); fit.t = tall(); Z.size(Math.round(cv.clientWidth * scale), Math.round(cv.clientHeight * scale));
if (parent !== window) try { parent.postMessage({ type: 'disco-resize', height: Math.round(clamp(innerWidth * (innerWidth < 700 ? 1.7 : .6), 480, 860)) }, '*'); } catch (_) {}
window.GAME = { get S() { return S; }, Z, get mode() { return mode; }, get name() { return name; }, get draft() { return draft; }, begin: () => $('#begin').onclick(), place: (x, y) => place([x, y]), again, snd, cam: o => { Object.assign(Z.cam, o); auto = null; if (o.pitch === undefined) tilt(); }, set day(v) { day = v; }, state: () => ({ mode, name, t: +S.t.toFixed(2), year: S.year | 0, you: S.you && S.you.pop | 0, them: S.them.pop | 0, stone: S.you && +S.you.stone.toFixed(1), share: S.you && S.you.income, level: +S.level.toFixed(2), over: S.over, folk: Z.folk().length }) };
if (stepMs) { window.advance = (n, draw) => { for (let i = 0; i < n; i++) step(stepMs / 1000, draw === 'all' || i === n - 1); return GAME.state(); }; fade = 1; step(.001); $('#wait').remove(); window.ready = true; }
else { const f = t => { const raw = (t - last) / 1000; last = t; if (raw < 1) { slowT += raw; frames++; if (frames === 50) { const fps = frames / slowT; if (fps < 42 && scale > .7) scale = Math.max(.7, scale * .82); else if (fps < 25 && D.samples > 0) D.samples = 0; frames = slowT = 0; } } step(clamp(raw, .001, .05)); requestAnimationFrame(f); }; requestAnimationFrame(t => { last = t; $('#wait').remove(); f(t); }); }
})().catch(e => { document.querySelector('#wait').textContent = e.message.includes('WebGL2') ? e.message : 'Something went wrong: ' + e.message; console.error(e); });
