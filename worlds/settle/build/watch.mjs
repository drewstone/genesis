/* Watch a whole game: a hand plays it with pointer events on the page, and a picture is kept every so often.
     node watch.mjs <tools dir> <out dir> [seconds between pictures] [wide,phone] [seed] */
import { createRequire } from 'module'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url'; import fs from 'fs';
const here = path.dirname(fileURLToPath(import.meta.url)), [tools, out, every = 2.5, which = 'wide,phone', seed = 5] = process.argv.slice(2), page = pathToFileURL(path.join(here, '..', 'index.html')).href;
const { chromium } = createRequire(path.join(tools, 'x.js'))('playwright-core'); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: path.join(tools, 'chrome/chrome'), headless: true, args: ['--headless=new', '--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), t0 = Date.now(), say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a);
async function watch(kind) {
  const wide = kind === 'wide', c = await b.newContext({ viewport: wide ? { width: 640, height: 360 } : { width: 300, height: 510 }, deviceScaleFactor: 1 }), p = await c.newPage(); p.on('pageerror', e => say(kind, 'ERROR', e.message));
  await p.goto(page + `#step=33&light=1&msaa=1&scale=${wide ? .75 : 1}&seed=${seed}`); await p.waitForFunction(() => window.ready); await p.evaluate(seed => { window.HAND = { seed }; }, seed); await p.evaluate(fs.readFileSync(path.join(here, 'hand.js'), 'utf8'));
  let n = 0, tail = 0; for (; n < 400; n++) { const s = await p.evaluate(s => play(s), +every); await p.screenshot({ path: path.join(out, `${kind}-${String(n).padStart(3, '0')}.jpg`), type: 'jpeg', quality: 80 }); if (s[0] === 'truth' && ++tail > 5 / every) break; }
  fs.writeFileSync(path.join(out, kind + '.txt'), (await p.evaluate(() => H.log.concat([[+H.clock.toFixed(0), '', JSON.stringify(GAME.state())]]).map(l => l.join('  ')).join('\n'))) + '\n'); say(kind, n + 1, 'pictures');
}
try { await Promise.all(which.split(',').map(watch)); } finally { await b.close(); }
