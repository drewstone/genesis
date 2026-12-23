// Play each sketch in a real browser with real mouse events and save a sheet of frames.
// node play.js <chrome> <playwright-core> <out dir>
const path = require('path'), fs = require('fs'), os = require('os');
const [chrome, pw, out] = process.argv.slice(2).map(p => path.resolve(p));
const { chromium } = require(pw);
const W = 800, H = 500, sc = Math.min(W / 3.2, H / 2), px = (x, y) => [W / 2 + x * sc, H / 2 + y * sc];
const hands = {
  starlings: (s, t) => [Math.cos(t * .9) * .7, Math.sin(t * .9) * .45, true],
  sardines: (s, t, m) => { const k = s.strikes.filter(q => q.t > 0 && q.t < .28 && !m[q.x])[0]; if (k) { m[k.x] = 1; return [k.x, k.y, true] } return [0, 0, false] },
  ants: (s, t) => t % 4 < 3 ? [Math.min(.5, -.5 + (t % 4) * .7), -.6, true] : [-.5, -.6, false],
  bees: (s, t, m) => { const q = s.H.filter(q => q.st == 'walk').sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0]; if (!q) return [0, .25, true]; if (q.n < 90) { m.g = (m.g || 0) + .05; const k = Math.min(1, (m.g % 1.2) / .8); return [q.x * (.6 + .4 * k), q.y * (.6 + .4 * k), true] } return [q.x + Math.sin(t * 30) * .09, q.y, true] }
};
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cr-'));
  const b = await chromium.launchPersistentContext(dir, { executablePath: chrome, headless: false, viewport: { width: W, height: H }, args: ['--headless=new', '--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const n of Object.keys(hands)) {
    const p = await b.newPage(); await p.goto('file://' + path.join(__dirname, 'index.html') + '#' + n + '&step');
    let s = await p.evaluate(() => g.state()), down = false; const m = {};
    for (let i = 0; i < 300; i++) { // 15 s of play, hands move 20 times a second
      const [x, y, d] = hands[n](s, i * .05, m); await p.mouse.move(...px(x, y)); if (d && !down) await p.mouse.down(); if (!d && down) await p.mouse.up(); down = d;
      s = await p.evaluate(() => { tick(1 / 60); tick(1 / 60); return tick(1 / 60) });
      if (i % 25 == 20) await p.screenshot({ path: path.join(out, `${n}_${String(i).padStart(3, '0')}.png`) });
    } console.log(n, JSON.stringify(s).slice(0, 160)); await p.close()
  } await b.close(); fs.rmSync(dir, { recursive: true, force: true })
})();
