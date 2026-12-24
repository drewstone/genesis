/* Open the built page in Chrome and do what a script says, with a real pointer.
     node drive.mjs <tools dir> <script.mjs>[,<script.mjs>...] <out dir> [width] [height] [hash extras]
   The script exports default async ({ p, shot, pic, drag, tap, go, state, at }) => {}
   Play small (hash scale=0.2) and quick; pic() draws one frame large, without the words. */
import os from 'os';
import { createRequire } from 'module'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url'; import fs from 'fs';
const [tools, script, out, w = 1280, h = 720, extra = ''] = process.argv.slice(2), root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(path.join(tools, 'x.js'))('playwright-core'); fs.mkdirSync(out, { recursive: true }); const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'chrome-'));
const b = await chromium.launchPersistentContext(profile, { executablePath: path.join(tools, 'chrome/chrome'), headless: true, args: ['--headless=new', '--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a);
// several scripts, given with commas between, run as tabs of the one browser
const many = script.includes(',');
async function run(script) {
  const say = (...a) => log(path.basename(script, '.mjs') + ':', ...a), p = await b.newPage(); p.setDefaultTimeout(100000); p.on('pageerror', e => say('ERROR', e.message.slice(0, 1500))); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') say(m.type(), m.text().slice(0, 1500)); });
  await p.goto(pathToFileURL(path.join(root, 'index.html')).href + '#step=33&' + extra); await p.waitForFunction(() => window.ready || !/Walking/.test((document.querySelector('#wait') || {}).textContent || '')); say('ready', await p.evaluate(() => (document.querySelector('#wait') || {}).textContent || 'ok'));
  const at = (x, y) => p.evaluate(([x, y]) => { const q = GAME.Z.screen(x, y); return [q[0] * innerWidth, q[1] * innerHeight]; }, [x, y]);
  const poke = (type, q) => p.evaluate(([type, x, y]) => { document.querySelector('#c').dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, bubbles: true })); }, [type, ...q]);
  // Chrome holds back the real pointer in a tab behind another, so tabs that share a browser are sent the events directly
  const drag = many ? async (pts, hold) => { let a = await at(...pts[0]); await poke('pointerdown', a); for (let i = 1; i < pts.length; i++) { const b = await at(...pts[i]); for (let k = 1; k <= 6; k++) await poke('pointermove', [a[0] + (b[0] - a[0]) * k / 6, a[1] + (b[1] - a[1]) * k / 6]); a = b; } if (hold) await hold(); await poke('pointerup', a); } : async (pts, hold) => { let q = await at(...pts[0]); await p.mouse.move(...q); await p.mouse.down(); for (let i = 1; i < pts.length; i++) { q = await at(...pts[i]); await p.mouse.move(...q, { steps: 6 }); } if (hold) await hold(); await p.mouse.up(); };
  await (await import(pathToFileURL(path.resolve(script)).href)).default({ p, at, drag, say, tap: async (x, y) => { const q = await at(x, y); if (!many) return p.mouse.click(...q); await poke('pointerdown', q); await poke('pointerup', q); }, go: (n, all) => p.evaluate(([n, all]) => advance(n, all ? 'all' : false), [n, all]), pic: async (n, s = 1) => { fs.writeFileSync(path.join(out, n + '.jpg'), Buffer.from((await p.evaluate(s => { const was = GAME.scale; GAME.scale = s; advance(1, 'all', 1); const d = document.querySelector('#c').toDataURL('image/jpeg', .92); GAME.scale = was; return d; }, s)).split(',')[1], 'base64')); say('pic', n); }, state: () => p.evaluate(() => GAME.state()), shot: async n => { await p.screenshot({ path: path.join(out, n + '.jpg'), type: 'jpeg', quality: 86 }); say('shot', n); } });
}
try { await Promise.all(script.split(',').map(s => run(s).catch(e => { log(s, 'FAILED', e.message.slice(0, 1200)); process.exitCode = 1; }))); } finally { await b.close(); fs.rmSync(profile, { recursive: true, force: true }); }
