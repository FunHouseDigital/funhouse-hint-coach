// Voice and engine options, clip file names, and the sample script's dry run. No AWS call is made.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { estimateUsd, fileFor, parseOptions } from '../scripts/polly-options.js';

const root = fileURLToPath(new URL('..', import.meta.url));
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

// Defaults stay exactly as before.
assert.deepEqual(parseOptions([]), { voice: 'Ayanda', engine: 'generative', region: 'us-east-1' }); n++;
assert.equal(parseOptions(['--generative']).engine, 'generative'); n++;
assert.equal(parseOptions(['--engine', 'neural']).engine, 'neural'); n++;
assert.deepEqual(parseOptions(['--engine', 'generative', '--voice', 'Ayanda']), { voice: 'Ayanda', engine: 'generative', region: 'us-east-1' }); n++;
assert.throws(() => parseOptions(['--engine', 'standard']), /--engine/); n++;
assert.throws(() => parseOptions(['--engine']), /needs a value/); n++;
assert.throws(() => parseOptions(['--voice', 'A;rm -rf']), /--voice/); n++;
assert.throws(() => parseOptions(['--region', 'x y']), /--region/); n++;

// Every clip already in audio/index.json keeps its file name for the default voice and engine.
const idx = JSON.parse(readFileSync(root + 'audio/index.json', 'utf8'));
assert.equal(idx.engine, 'generative'); assert.equal(idx.voice, 'Ayanda'); n += 2;
const sample = Object.entries(idx.en);
ok(sample.length > 100, 'index has clips');
for (const [text, file] of sample) assert.equal(fileFor('Ayanda', 'generative', text), file);
n++;

// A different engine or voice gives a different file name, so an old clip is never reused.
const t = sample[0][0];
ok(fileFor('Ayanda', 'neural', t) !== fileFor('Ayanda', 'generative', t), 'engine changes the name');
ok(fileFor('Amy', 'generative', t) !== fileFor('Ayanda', 'generative', t), 'voice changes the name');

// Cost: 34,503 characters.
assert.equal(estimateUsd(34503, 'neural').toFixed(2), '0.55');
assert.equal(estimateUsd(34503, 'generative').toFixed(2), '1.04'); n += 2;

// Sample script dry run: under 3,000 characters, touches no AWS.
const out = execFileSync('node', [root + 'scripts/make-audio-samples.js', '--dry'], { encoding: 'utf8' });
const total = Number(/(\d+) characters in all/.exec(out)?.[1]);
ok(total > 0 && total < 3000, 'sample characters under 3000');
ok(/6 sentences/.test(out) && /\{end\}|B3/.test(out), 'six sentences, one with a square name');
ok(!/\{end\}|\{target\}/.test(out), 'placeholders are filled in');

console.log(`polly-options: ${n} checks passed`);
