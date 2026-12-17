// Fails if the owner's engine, packs or eval cases differ from the pinned v0.1.2 files.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PINNED = {
  'engine.js': '8960a0d2da895a1228a88d13ea8695fb47e445018f15c66fc04114f3ce95f702',
  'eval/cases.json': '94713847981eb5d4d8ca1014653e1586200b5d2236e2c3d69ed62cceab6854e4',
  'packs/g910-t1-l1.json': 'db863ad858041f45db741f0edce9fe784bf52f683e26461bb660c7aa7e62b200',
  'packs/t1-l1.json': '538a8f2098de3bbfbe917128fabc110f36687ddd18cc87c843d3f804920b934a',
  'packs/t2-l1.json': 'aa7aca069cdf5e5f66f0cf1727a933a71de757d5292110abcba26d7c188568c9',
  'packs/t3-l1.json': 'b617d232b7c2734876229301e3bcd27f63847960ede424220ebe07cc5c850cc0',
};
const root = fileURLToPath(new URL('..', import.meta.url));
let bad = 0;
for (const [f, h] of Object.entries(PINNED)) {
  const got = createHash('sha256').update(readFileSync(root + f)).digest('hex');
  if (got !== h) { bad++; console.log('FAIL hash mismatch:', f); }
}
if (bad) process.exit(1);
console.log('pinned hashes OK (' + Object.keys(PINNED).length + ' files)');
