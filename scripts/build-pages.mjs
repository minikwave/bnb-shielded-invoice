// Run at the repository root. Only the browser assets and public examples are copied.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
const out = 'site';
if (existsSync(out)) throw new Error('Use a fresh checkout or move the existing site directory first.');
const read = file => readFileSync(file, 'utf8');
function emit(path, content) {
  const dest = join(out, path);
  mkdirSync(dirname(dest), {recursive:true});
  writeFileSync(dest, content, {flag:'wx'});
}
function forWeb(file) {
  return read('demo/' + file).replaceAll('../report/', './report/').replaceAll('../evidence/', './evidence/');
}
emit('.nojekyll', '');
emit('index.html', forWeb('index.html'));
for (const asset of ['snapshot.js', 'demo.js', 'style.css']) emit(asset, forWeb(asset));
