// Look at the game in a real browser, stepped by fixed time.
// node making/shoot.js <tools dir> <out dir> '<plan json>'
// plan: { size:[w,h], dpr, hash, shots:[[seconds, name], ...], style, day, touch, video, fps, title (seconds on the first screen), lead (seconds before the hand starts), log }
// With "video" (seconds) every frame after "from" (seconds) is kept, for a film. The hand is making/bot.js, sent as real mouse events.
const path = require('path'), fs = require('fs'), os = require('os'); const [tools, out, plan] = [path.resolve(process.argv[2]), path.resolve(process.argv[3]), JSON.parse(process.argv[4] || '{}')];
const { chromium } = require(tools + '/node_modules/playwright-core'); const P = Object.assign({ size: [960, 540], dpr: 1, hash: '', shots: [[0, 'title'], [3, 'a'], [6, 'b'], [9, 'c']], style: 'careful', fps: 30 }, plan);
(async () => {
  fs.mkdirSync(out, { recursive: true }); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cr-')), t0 = Date.now(), el = () => ((Date.now() - t0) / 1000).toFixed(1) + 's';
  const b = await chromium.launchPersistentContext(dir, { executablePath: tools + '/chrome/chrome', headless: false, viewport: { width: P.size[0], height: P.size[1] }, deviceScaleFactor: P.dpr, hasTouch: !!P.touch, isMobile: !!P.touch, args: ['--headless=new', '--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const p = await b.newPage(); p.on('console', m => console.log('page:', m.text().slice(0, 600))); let broke = 0; p.on('pageerror', e => { broke = 1; console.log('error:', e && e.message, String(e && e.stack).slice(0, 600)) });
    await p.goto('file://' + path.resolve(__dirname, '../index.html') + `#step=${P.fps}&seed=${P.seed || 5}` + (P.hash ? '&' + P.hash : '')); for (let i = 0; i < 300 && !broke && !await p.evaluate(() => !!(window.GAME && GAME.ready)); i++) await new Promise(r => setTimeout(r, 100)); console.log('ready', el()); // polled from outside: the page's own rules forbid eval
    await p.evaluate(fs.readFileSync(path.join(__dirname, 'bot.js'), 'utf8') + `;window.__hand=Hand(${JSON.stringify(P.style)},1);window.__ph=[{}];`);
    let down = false, f = 0; const snap = n => p.screenshot({ path: path.join(out, n + (P.video ? '.jpg' : '.png')), type: P.video ? 'jpeg' : 'png', quality: P.video ? 94 : undefined });
    const start = P.shots.length ? Math.max(...P.shots.map(s => s[0])) : 0, total = P.video ? P.video : start, shots = [...P.shots]; if (P.log) await p.evaluate(() => { GAME.log = []; GAME.track = [] });
    if (shots[0] && shots[0][0] == 0 && !P.video) await snap(shots.shift()[1]);
    const act = (draw, n) => p.evaluate(([draw, n, fps]) => { let r; for (let i = 0; i < n; i++) { const S = GAME.S, F = S.fingers; __ph[0].n = F[0].n; /* the hand can see its own count */ const v = { ...S, hornets: S.hornets, fingers: __ph, W: S.W, H: S.H, hole: S.hole }; r = __hand(v, 1 / fps); if (i < n - 1) { F[0].u = r.u; F[0].v = r.v; F[0].on = r.on; GAME.quick ? GAME.quick() : GAME.step(1) } } const q = GAME.screen(r.u, r.v); return { x: q[0], y: q[1], on: r.on } }, [draw, n, P.fps]);
    if (P.title) P.lead = Math.max(P.lead || 0, P.title + .1); else if (!P.wait) { await p.mouse.move(P.size[0] * .55, P.size[1] * .6); await p.mouse.down(); await p.mouse.up(); if (P.day) await p.evaluate(d => { GAME.jump(d) }, P.day) }
    const frames = Math.round(total * P.fps), lead = Math.round((P.lead || 0) * P.fps); for (f = 0; f <= frames; f++) {
      if (P.title && f == Math.round(P.title * P.fps)) { await p.mouse.move(P.size[0] * .6, P.size[1] * .6); await p.mouse.down(); await p.mouse.up() }
      if (f >= lead) { const h = await act(true, 1); await p.mouse.move(h.x, h.y); const inside = h.x > 0 && h.y > 0 && h.x < P.size[0] && h.y < P.size[1]; if (h.on && inside && !down) { await p.mouse.down(); down = true } if (!h.on && down) { await p.mouse.up(); down = false } }
      if (P.follow) await p.evaluate(d => { const h = GAME.S.hornets.find(h => h.st != 'inside'), q = h ? [h.u, h.v] : [GAME.S.hole.u, GAME.S.hole.v], t = q[0] / 32, c = [32 * Math.sin(t), q[1], 32 * Math.cos(t) - 31]; GAME.cam = { eye: [c[0] + d * .25, c[1] - d * .45, c[2] + d], look: c } }, P.follow);
      const t = f / P.fps, due = shots.length && t >= shots[0][0] - 1e-6, f0 = Math.round((P.from || 0) * P.fps), film = P.video && f >= f0; if (P.log && f == f0) await p.evaluate(() => { GAME.log = []; GAME.track = [] }); const st = await p.evaluate(d => d ? GAME.step(1) : GAME.blind(1), film || due); if (film) await snap('f' + String(f - f0).padStart(5, '0')); else if (due) { await snap(shots[0][1]); console.log(shots.shift()[1], el(), JSON.stringify(st)) } if (P.max && Date.now() - t0 > P.max * 1000) { console.log('stopped at', t.toFixed(2)); break }
    }
    if (P.log) fs.writeFileSync(path.join(out, 'log.json'), JSON.stringify(await p.evaluate(() => ({ log: GAME.log, track: GAME.track })))); console.log('done', el())
  } finally { await b.close(); fs.rmSync(dir, { recursive: true, force: true }) }
})().catch(e => { console.log(String(e).slice(0, 800)); process.exit(1) });
