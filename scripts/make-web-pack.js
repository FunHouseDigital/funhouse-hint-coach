// Builds dist/web/: the app as plain static files for any web host (GitHub Pages, funhousedigital.com, a school server).
// It has no 491 MB model. Without it, sentence answers use the quick keyword check and everything else works the same.
// To host the model too, copy models/qwen2.5-0.5b-instruct-q4_k_m.gguf into dist/web/models/ (node scripts/fetch-model.js first).
// Usage: node scripts/make-web-pack.js
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SHELL_FILES } from '../js/offline.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'dist', 'web');

rmSync(out, { recursive: true, force: true });
const files = [
  ...SHELL_FILES.filter((f) => !f.endsWith('/')),
  'sw.js', 'LICENSE', 'LICENSE-packs', 'NOTICE',
  'licenses/Fredoka-OFL.txt', 'licenses/Nunito-OFL.txt', 'licenses/Qwen2.5-0.5B-Instruct-LICENSE.txt',
];
for (const f of files) {
  const dest = join(out, f);
  mkdirSync(dirname(dest), { recursive: true });
  cpSync(join(root, f), dest);
}
if (existsSync(join(root, 'audio'))) cpSync(join(root, 'audio'), join(out, 'audio'), { recursive: true });
writeFileSync(join(out, '.nojekyll'), ''); // GitHub Pages: serve every file as it is

const size = (d) => readdirSync(d, { withFileTypes: true }).reduce((s, e) => s + (e.isDirectory() ? size(join(d, e.name)) : statSync(join(d, e.name)).size), 0);
console.log(`Built dist/web (${(size(out) / 1e6).toFixed(1)} MB, ${files.length} files plus audio)`);
