import { buildCases, serialize } from './build-review.mjs';
// Run at the repository root. Only the browser assets and public examples are copied.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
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
// Keep the review renderer and its evidence in sync for returning visitors.
function versionAssets(html, contents) {
  return html.replace(/(src|href)="([\w.-]+\.(?:js|css))"/g, (_, attr, file) => {
    const version = createHash('sha256').update(contents(file)).digest('hex').slice(0,10);
    return attr + '="' + file + '?v=' + version + '"';
  });
}
emit('.nojekyll', '');
emit('index.html', versionAssets(forWeb('index.html'), forWeb));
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
const reviewFile = file => read('review/' + file).replaceAll('../demo/index.html', '../index.html');
for (const file of ['index.html','review.css','review.js','cases.js']) {
  const path = 'review/' + file;
  emit(path, file === 'index.html' ? versionAssets(reviewFile(file), reviewFile) : reviewFile(file));
}
for (const name of new Set(groups.flatMap(group => group.files.map(([,path]) => path)))) {
  const path = 'evidence/' + name + '.json';
  emit(path, read(path));
}
