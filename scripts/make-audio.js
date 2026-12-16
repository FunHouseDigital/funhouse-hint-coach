// Makes spoken clips for every exercise question, hint and "well done" message, using Amazon Polly.
// Run this on a PC that has the AWS CLI set up (aws configure, or SSO). The app only needs the finished files.
//
//   node scripts/make-audio.js --dry              list what would be spoken and how many characters (no AWS needed)
//   node scripts/make-audio.js                    generate missing clips into audio/ (neural voice Ayanda)
//   node scripts/make-audio.js --generative       use the generative engine (more natural, a higher price per character)
//   node scripts/make-audio.js --region eu-west-1 use another region (the voice must be available there)
//
// Safe to repeat: clips that already exist are skipped, so you only ever pay for new or changed text.
// Output: audio/<hash>.mp3 and audio/index.json ({ voice, engine, en: { text: file }, st: { text: file } }).
// Sesotho: Amazon Polly has no Sesotho voice, so Sesotho text is not generated here. Sesotho hints are read
// by a Sesotho speaker's recordings (add them to index.json under "st") or stay silent until then.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { hintFor } from '../engine.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);

const VOICE = opt('--voice', 'Ayanda'); // South African English
const ENGINE = flag('--generative') ? 'generative' : 'neural';
const REGION = opt('--region', 'us-east-1'); // not af-south-1: that region is switched off until you opt in
const outDir = join(root, 'audio');

// ---- collect every text that can be shown to a learner ----
const packs = readdirSync(join(root, 'packs')).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(join(root, 'packs', f), 'utf8')));
const squares = []; const targets = new Set();
for (const p of packs) for (const ex of p.exercises) {
  if (ex.type !== 'route') continue;
  targets.add(ex.target.sq);
  for (let c = 0; c < ex.grid.cols; c++) for (let r = 1; r <= ex.grid.rows; r++) { const sq = String.fromCharCode(65 + c) + r; if (!squares.includes(sq)) squares.push(sq); }
}
const texts = new Set();
for (const p of packs) {
  for (const ex of p.exercises) texts.add(ex.prompt);
  if (p.done?.en) texts.add(p.done.en);
  for (const id of Object.keys(p.hints)) for (let level = 1; level <= 3; level++) {
    // Hints can name the square the robot ended on and the target, so every combination gets a clip.
    const raw = p.hints[id].en[level - 1];
    const ends = raw.includes('{end}') ? squares : [''];
    const tgts = raw.includes('{target}') ? [...targets] : [''];
    for (const end of ends) for (const target of tgts) texts.add(hintFor(p, id, level, { end, target }, 'en'));
  }
}
const list = [...texts].filter((t) => t && t.trim()).sort();
const chars = list.reduce((n, t) => n + t.length, 0);
console.log(`${list.length} texts, ${chars} characters. Voice ${VOICE}, engine ${ENGINE}, region ${REGION}.`);
if (flag('--dry')) { for (const t of list.slice(0, 8)) console.log('  ' + t); console.log('  ...'); process.exit(0); }

// ---- generate ----
const fileFor = (t) => createHash('sha1').update(`${VOICE}|${ENGINE}|${t}`).digest('hex').slice(0, 16) + '.mp3';
mkdirSync(outDir, { recursive: true });
let made = 0;
const en = {};
for (const t of list) {
  const f = fileFor(t);
  en[t] = f;
  if (existsSync(join(outDir, f))) continue;
  // execFileSync passes the text as one argument, never through a shell.
  execFileSync('aws', ['polly', 'synthesize-speech', '--region', REGION, '--engine', ENGINE, '--voice-id', VOICE,
    '--output-format', 'mp3', '--sample-rate', '24000', '--text-type', 'text', '--text', t, join(outDir, f)], { stdio: ['ignore', 'ignore', 'inherit'] });
  made++;
  if (made % 20 === 0) console.log(`  ${made} new clips...`);
}
// Keep any Sesotho clips someone added by hand.
let st = {};
const idxPath = join(outDir, 'index.json');
if (existsSync(idxPath)) { try { st = JSON.parse(readFileSync(idxPath, 'utf8')).st ?? {}; } catch { /* start fresh */ } }
writeFileSync(idxPath, JSON.stringify({ voice: VOICE, engine: ENGINE, lang: 'en-ZA', en, st }, null, 1) + '\n');
console.log(`Done. ${made} new clips, ${list.length - made} already there. Wrote audio/index.json.`);
