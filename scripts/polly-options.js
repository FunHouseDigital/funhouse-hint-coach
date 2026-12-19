// Shared by make-audio.js and make-audio-samples.js: the voice and engine options, the clip file name and the cost.
// Plain functions with no AWS calls, so tests can run them.
import { createHash } from 'node:crypto';

// US dollars per 1 million characters in us-east-1 (https://aws.amazon.com/polly/pricing/, checked 2026-12-19).
// shortcut: prices are typed in by hand, check the pricing page again before a large run.
export const PRICE_PER_MILLION = { neural: 16, generative: 30 };
export const ENGINES = Object.keys(PRICE_PER_MILLION);

// Reads --engine, --generative (same as --engine generative), --voice and --region. Defaults match the clips already in audio/.
export function parseOptions(args) {
  const opt = (n, d) => {
    const i = args.indexOf(n);
    if (i < 0) return d;
    const v = args[i + 1];
    if (!v || v.startsWith('--')) throw new Error(`${n} needs a value`);
    return v;
  };
  const engine = opt('--engine', args.includes('--generative') ? 'generative' : 'neural');
  if (!ENGINES.includes(engine)) throw new Error(`--engine must be one of ${ENGINES.join(', ')}`);
  const voice = opt('--voice', 'Ayanda');
  if (!/^[A-Za-z]{2,20}$/.test(voice)) throw new Error('--voice must be a Polly voice name such as Ayanda');
  const region = opt('--region', 'us-east-1'); // not af-south-1: that region is switched off until you opt in
  if (!/^[a-z]{2}(-[a-z]+)+-\d$/.test(region)) throw new Error('--region must look like us-east-1');
  return { voice, engine, region };
}

// The name is a hash of voice, engine and text, so a new voice or engine never reuses an old clip.
// Do not change this format: it keeps the 503 clips made with Ayanda neural valid.
export const fileFor = (voice, engine, text) => createHash('sha1').update(`${voice}|${engine}|${text}`).digest('hex').slice(0, 16) + '.mp3';

export const estimateUsd = (chars, engine) => (chars * PRICE_PER_MILLION[engine]) / 1e6;
export const usd = (n) => 'USD ' + n.toFixed(2);
