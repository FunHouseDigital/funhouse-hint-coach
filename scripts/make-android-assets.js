// Copies the web app into android/app/src/main/assets/app, ready for the Android build.
// What goes in: app files, fonts, Thuso pictures, packs, spoken clips (if audio/ exists) and the licences.
// What stays out: the 491 MB model, its 29 MB runtime and the /eval page. Phones never use them.
// Usage: node scripts/make-android-assets.js
import { cpSync, existsSync, mkdirSync, rmSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CORE_FILES } from '../js/offline.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'android', 'app', 'src', 'main', 'assets', 'app');

rmSync(out, { recursive: true, force: true });
const files = [
  ...CORE_FILES.filter((f) => !f.endsWith('/') && !f.startsWith('eval/')),
  'LICENSE', 'LICENSE-packs', 'NOTICE', 'licenses/Fredoka-OFL.txt', 'licenses/Nunito-OFL.txt',
];
for (const f of files) {
  const dest = join(out, f);
  mkdirSync(dirname(dest), { recursive: true });
  cpSync(join(root, f), dest);
}
if (existsSync(join(root, 'audio'))) cpSync(join(root, 'audio'), join(out, 'audio'), { recursive: true });

const size = (d) => readdirSync(d, { withFileTypes: true }).reduce((s, e) => s + (e.isDirectory() ? size(join(d, e.name)) : statSync(join(d, e.name)).size), 0);
console.log(`Copied ${files.length} files to android/app/src/main/assets/app (${(size(out) / 1e6).toFixed(1)} MB)`);
