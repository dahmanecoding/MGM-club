import { readFile, writeFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const assets = (await readdir('dist/assets')).map(name=>`/assets/${name}`);
const fonts = (await readdir('dist/fonts')).map(name=>`/fonts/${name}`);
const hash = createHash('sha256').update(await readFile('dist/index.html')).digest('hex').slice(0,12);
let sw = await readFile('public/sw.js','utf8');
sw = sw.replace("'mgm-app-v1'", `'mgm-app-${hash}'`).replace("'/reference.css'", ["'/reference.css'",...assets.map(JSON.stringify),...fonts.map(JSON.stringify)].join(', '));
await writeFile('dist/sw.js',sw);
console.log(`PWA shell: ${assets.length} assets and ${fonts.length} local fonts, cache ${hash}`);
