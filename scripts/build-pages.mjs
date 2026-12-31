import { buildCases, serialize } from './build-review.mjs';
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
  return read('demo/' + file).replaceAll('../review/', './review/').replaceAll('../report/', './report/').replaceAll('../evidence/', './evidence/');
}
emit('.nojekyll', '');
emit('index.html', forWeb('index.html'));
for (const asset of ['snapshot.js', 'demo.js', 'style.css']) emit(asset, forWeb(asset));

/* The reviewed film and chapter data travel with the source. */
if (existsSync('video/demo.mp4')) {
  for (const name of ['index.html', 'player.js', 'style.css', 'poster.png', 'demo.mp4', 'captions.en.srt']) {
    const path = 'video/' + name;
    const bytes = name === 'index.html'
      ? read(path).replaceAll('../demo/index.html', '../index.html')
      : readFileSync(path);
    emit(path, bytes);
  }
}

// Emit only the public snapshots selected by the review, without a browser fetch.
const groups = buildCases();
if (read('review/cases.js') !== serialize(groups))
  throw Error('Refresh the review with node scripts/build-review.mjs');
for (const file of ['index.html','review.css','review.js','cases.js']) {
  const path = 'review/' + file;
  emit(path, read(path).replaceAll('../demo/index.html', '../index.html'));
}
for (const name of new Set(groups.flatMap(group => group.files.map(([,path]) => path)))) {
  const path = 'evidence/' + name + '.json';
  emit(path, read(path));
}
