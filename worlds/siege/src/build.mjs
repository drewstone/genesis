// Put the page together: node worlds/siege/src/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { recordings } from '../../common/recordings.mjs';
const here = new URL('.', import.meta.url), read = (f) => readFileSync(new URL(f, here), 'utf8');
const js = recordings('siege') + ['ground.js', 'gl.js', 'sim.js', 'world.js', 'people.js', '../../common/sound.js', '../../common/siege-sound.js', 'render.js', 'main.js'].map((f) => read(f).replace(/^if \(typeof module.*$/m, '')).join('\n');
if (/<\/script/i.test(js)) throw new Error('a script file closes the script tag');
const html = read('page.html').replace('/*SCRIPT*/', () => js);
writeFileSync(new URL('../index.html', here), html);
console.log('index.html', (html.length / 1024).toFixed(0), 'KB');
