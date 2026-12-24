/* Open the built page in Chrome and do what a script says, with a real pointer.
     node drive.mjs <tools dir> <script.mjs> <out dir> [width] [height] [hash extras]
   The script exports default async ({ p, shot, drag, tap, go, state, at }) => {} */
import { createRequire } from 'module'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url'; import fs from 'fs';
const [tools, script, out, w = 1280, h = 720, extra = ''] = process.argv.slice(2), root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(path.join(tools, 'x.js'))('playwright-core'); fs.mkdirSync(out, { recursive: true }); const profile = fs.mkdtempSync('/tmp/chrome-');
const b = await chromium.launchPersistentContext(profile, { executablePath: path.join(tools, 'chrome/chrome'), headless: true, args: ['--headless=new', '--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
const t0 = Date.now(), say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a);
try {
  const p = b.pages()[0] || await b.newPage(); p.setDefaultTimeout(100000); p.on('pageerror', e => say('ERROR', e.message.slice(0, 1500))); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') say(m.type(), m.text().slice(0, 1500)); });
  await p.goto(pathToFileURL(path.join(root, 'index.html')).href + '#step=33&' + extra); await p.waitForFunction(() => window.ready || !/Walking/.test((document.querySelector('#wait') || {}).textContent || '')); say('ready', await p.evaluate(() => (document.querySelector('#wait') || {}).textContent || 'ok'));
  const at = (x, y) => p.evaluate(([x, y]) => { const q = GAME.Z.screen(x, y); return [q[0] * innerWidth, q[1] * innerHeight]; }, [x, y]);
  const drag = async (pts, hold) => { let q = await at(...pts[0]); await p.mouse.move(...q); await p.mouse.down(); for (let i = 1; i < pts.length; i++) { q = await at(...pts[i]); await p.mouse.move(...q, { steps: 6 }); } if (hold) await hold(); await p.mouse.up(); };
  await (await import(pathToFileURL(path.resolve(script)).href)).default({ p, at, drag, say, tap: async (x, y) => p.mouse.click(...await at(x, y)), go: (n, all) => p.evaluate(([n, all]) => advance(n, all ? 'all' : false), [n, all]), state: () => p.evaluate(() => GAME.state()), shot: async n => { await p.screenshot({ path: path.join(out, n + '.jpg'), type: 'jpeg', quality: 86 }); say('shot', n); } });
} catch (e) { say('FAILED', e.message.slice(0, 1200)); process.exitCode = 1; } finally { await b.close(); fs.rmSync(profile, { recursive: true, force: true }); }
