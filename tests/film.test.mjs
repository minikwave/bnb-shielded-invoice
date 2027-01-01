import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const bytes = name => readFileSync(new URL('../' + name, import.meta.url));
const text = name => bytes(name).toString('utf8');
const page = text('video/index.html');
const script = text('video/player.js');
const transcript = text('docs/DEMO.md');

test('the player references current media and links to the three testnet examples', () => {
  const names = new Set();
  for (const [,file, version] of page.matchAll(/(?:src|href|poster)="([\w.-]+)\?v=([a-f0-9]+)"/g)) {
    names.add(file);
    assert.equal(version,createHash('sha256').update(bytes('video/' + file)).digest('hex').slice(0,10),file);
  }
  assert.deepEqual([...names].sort(),['captions.en.srt','demo.mp4','player.js','poster.png','style.css']);
  for (const id of ['straw5','openbell','testnet']) assert(page.includes('../review/index.html#' + id));
  const guest = JSON.parse(text('evidence/openbell-guest.json')).publicVerification;
  assert(page.includes(guest.evidence.at(-1).url));
  for (const row of guest.evidence) assert(text('docs/OPENBELL.md').includes(row.url));
});

test('the English transcript, SRT and mobile captions tell the same story in two minutes', () => {
  const cues = JSON.parse(script.match(/^const captions = (.+);/)[1]);
  const entries = text('video/captions.en.srt').trim().split(/\r?\n\r?\n/);
  const seconds = t => {
    const [h,m,s] = t.replace(',', '.').split(':').map(Number);
    return h*3600+m*60+s;
  };
  assert.equal(entries.length, cues.length);
  for (const [i,[start,end,line]] of cues.entries()) {
    const [id, range, ...lines] = entries[i].split(/\r?\n/);
    assert.equal(+id, i+1);
    assert.deepEqual(range.split(' --> ').map(seconds),[start,end]);
    assert(start < end && end <= (cues[i+1]?.[0] ?? 120));
    assert.equal(lines.join(' '),line);
    assert(transcript.includes(line));
  }
  assert.equal(cues[0][0],0);
  assert(cues.at(-1)[1] > 119);
  assert(cues.some(([t,,line]) => t >= 96 && t < 110 && /Only our receipt shows a fill/.test(line)));
  assert.match(cues.at(-1)[2], /timestamp alone cannot prove payment/);
  assert.match(page, /data-start="110"><span>01:50<\/span>Receipt anchor/);
  assert(page.includes(JSON.parse(text('evidence/anchor-testnet.json')).contractUrl));
  for(const [,t,stamp,title] of page.matchAll(/data-start="(\d+)"><span>([\d:]+)<\/span>([^<]+)</g)) {
    assert(cues.some(([start])=>start===Number(t)));
    assert(transcript.includes('**' + stamp + ' · ' + title + '**'));
  }
  assert.match(page, /data-start="96"><span>01:36<\/span>OpenBell guest/);
});
