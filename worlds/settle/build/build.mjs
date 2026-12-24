/* Put the code and the maps into one file: node build/build.mjs */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { recordings } from '../../common/recordings.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), at = (...p) => path.join(root, ...p), read = f => fs.readFileSync(f, 'utf8');
const uri = f => `data:image/${f.endsWith('jpg') ? 'jpeg' : 'png'};base64,${fs.readFileSync(at('data', f)).toString('base64')}`;
const art = { ground: 'ground.png', light: 'light.jpg', flow: 'flow.png', parcel: 'parcel.png', far: 'far.png' };
const code = [recordings('valley') + `const LAND=${read(at('data/land.json'))},PARCELS=${read(at('data/parcels.json'))},ART={${Object.entries(art).map(([k, f]) => `${k}:"${uri(f)}"`)}};`, ...['sim', 'gl', 'models', 'shaders', 'scene', '../../common/sound', 'sound', 'game'].map(f => read(at('src', f + '.js')))].join('\n');
new Function(code);                                                          // stop here on a slip of syntax
// and on a remark dropped into the middle of a line, which silently takes the rest of the line with it
for (const f of ['sim', 'gl', 'models', 'shaders', 'scene', 'sound', 'game']) read(at('src', f + '.js')).split('\n').forEach((l, i) => { if (/(^|\s)\/\/ .*[;{}]\s*$/.test(l)) throw new Error(`${f}.js:${i + 1}: code after a remark: ${l.slice(l.indexOf('// '), l.indexOf('// ') + 80)}`); });
if (code.includes('</script')) throw new Error('a closing script tag inside the code');
const html = read(at('src/page.html')).replace('/*CODE*/', () => code); fs.writeFileSync(at('index.html'), html);
const mb = html.length / 1048576; console.log(mb.toFixed(2), 'MiB'); if (mb > 6.9) throw new Error('over the 7 MiB a page may be');
