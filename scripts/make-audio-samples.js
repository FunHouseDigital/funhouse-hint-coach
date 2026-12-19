// Makes a few short sample clips in Ayanda (generative) and Ayanda (neural, the voice in the app today),
// plus a plain offline page to listen to them side by side. It does NOT touch audio/ or audio/index.json.
//
//   node scripts/make-audio-samples.js --dry   show the sentences, the characters and the cost (no AWS needed)
//   node scripts/make-audio-samples.js         make voice-samples/ (needs the AWS CLI signed in)
//   then open voice-samples/index.html in any browser (works offline, no server needed)
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { hintFor } from '../engine.js';
import { estimateUsd, usd } from './polly-options.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const REGION = args.includes('--region') ? args[args.indexOf('--region') + 1] : 'us-east-1';
if (!/^[a-z]{2}(-[a-z]+)+-\d$/.test(REGION)) { console.error('--region must look like us-east-1'); process.exit(2); }
const VOICE = 'Ayanda';
const VARIANTS = [{ engine: 'neural', label: 'A. Ayanda neural (the voice in the app today)' }, { engine: 'generative', label: 'B. Ayanda generative (the new voice)' }];
const outDir = join(root, 'voice-samples');
const pack = (id) => JSON.parse(readFileSync(join(root, 'packs', id + '.json'), 'utf8'));

// Real texts, built the way the app builds them (hintFor fills {end} and {target}).
function sampleSentences() {
  const t1 = pack('t1-l1'); const g9 = pack('g910-t1-l1');
  return [
    { note: 'Exercise question with a number', text: t1.exercises.find((e) => e.id === 't1-e2').prompt },
    { note: 'Hint 1 with a square name ({end} and {target})', text: hintFor(t1, 'stopped_short', 1, { end: 'B3', target: 'C3' }, 'en') },
    { note: 'Hint 2, a question', text: hintFor(t1, 'turn_missing', 2, { end: 'A3', target: 'C3' }, 'en') },
    { note: 'Hint 3 with a square name', text: hintFor(t1, 'turn_extra', 3, { end: 'B2', target: 'C3' }, 'en') },
    { note: 'Hint with numbers', text: hintFor(g9, 'forgot_down', 3, {}, 'en') },
    { note: 'Well done message', text: t1.done.en },
  ];
}

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function samplePage(items) {
  const rows = items.map((s, i) => `<section><h2>Sentence ${i + 1}: ${esc(s.note)}</h2><p class="t">${esc(s.text)}</p>
${VARIANTS.map((v) => `<p>${esc(v.label)}<br><audio controls preload="none" src="${v.engine}/sample-${i + 1}.mp3"></audio></p>`).join('\n')}</section>`).join('\n');
  return `<!doctype html><html lang="en-ZA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Hint Coach voice samples</title><style>body{font:18px/1.5 system-ui,sans-serif;max-width:46rem;margin:1rem auto;padding:0 1rem}
section{border-top:1px solid #aaa;padding:.5rem 0}.t{font-weight:bold}audio{width:100%}</style></head><body>
<h1>Hint Coach voice samples</h1><p>Listen to A and B for each sentence. Which one sounds friendlier for a child? Tell the team A or B. Sesotho and isiXhosa stay silent, because Amazon Polly has no voice for them.</p>
${rows}</body></html>\n`;
}

const items = sampleSentences();
const chars = items.reduce((n, s) => n + s.text.length, 0);
const total = chars * VARIANTS.length;
console.log(`${items.length} sentences, ${chars} characters each voice, ${total} characters in all. Voice ${VOICE}, region ${REGION}.`);
console.log(`Estimated cost: ${usd(VARIANTS.reduce((n, v) => n + estimateUsd(chars, v.engine), 0))} (neural plus generative).`);
if (total >= 3000) { console.error('Samples must stay under 3000 characters.'); process.exit(1); }
for (const [i, s] of items.entries()) console.log(`  ${i + 1}. ${s.text}`);
if (args.includes('--dry')) process.exit(0);

for (const v of VARIANTS) {
  mkdirSync(join(outDir, v.engine), { recursive: true });
  for (const [i, s] of items.entries()) {
    // execFileSync passes the text as one argument, never through a shell.
    execFileSync('aws', ['polly', 'synthesize-speech', '--region', REGION, '--engine', v.engine, '--voice-id', VOICE,
      '--output-format', 'mp3', '--sample-rate', '24000', '--text-type', 'text', '--text', s.text, join(outDir, v.engine, `sample-${i + 1}.mp3`)], { stdio: ['ignore', 'ignore', 'inherit'] });
  }
}
writeFileSync(join(outDir, 'index.html'), samplePage(items));
console.log(`Done. Open ${join(outDir, 'index.html')} in a browser.`);
