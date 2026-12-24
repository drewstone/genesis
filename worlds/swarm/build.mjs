// Put everything into one file: node build.mjs
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import { Script } from 'node:vm';
import { recordings } from '../common/recordings.mjs';
const here = new URL('.', import.meta.url).pathname, b64 = f => read(here + 'assets/' + f).toString('base64');
const img = {}; for (const k of ['bark', 'bark_n', 'bark_h', 'env', 'forest']) img[k] = `data:image/webp;base64,${b64(k + '.webp')}`;
const src = ['sim', 'models', 'shaders', 'draw', '../../common/sound', 'sound', 'main'].map(f => `// ---- ${f}.js\n` + read(`${here}src/${f}.js`, 'utf8')).join('\n');
const code = `const ASSET = ${JSON.stringify(img)};\n${recordings('bees')}${src}`.replace(/<\/script/g, '<\\/script');
new Script(src); // stop here if it does not parse
const page = read(here + 'src/page.html', 'utf8').replace('/*CODE*/', () => code); write(here + 'index.html', page);
console.log('index.html', (page.length / 1048576).toFixed(2), 'MiB of 7');
