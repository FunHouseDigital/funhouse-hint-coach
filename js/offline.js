// Registers the service worker and fills the caches once, with progress.
// The model goes straight from the network into the Cache API as a stream, so it is never held in memory.
import { MODEL, canRunModel, IN_APK } from './config.js';

// Must match the names in sw.js. Bump the shell version on every release so updates arrive.
const SHELL = 'hint-coach-shell-v14';
const MODEL_CACHE = 'hint-coach-model-' + MODEL.sha256.slice(0, 8);
const base = new URL('../', import.meta.url);
export const CORE_FILES = [
  './', 'index.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'css/app.css', 'engine.js',
  'js/app.js', 'js/coach.js', 'js/config.js', 'js/model.js', 'js/offline.js', 'js/speech.js',
  'fonts/fredoka-latin-wght-normal.woff2', 'fonts/fredoka-latin-ext-wght-normal.woff2',
  'fonts/nunito-latin-wght-normal.woff2', 'fonts/nunito-latin-ext-wght-normal.woff2',
  'img/thuso/thuso-wave.svg', 'img/thuso/thuso-point.svg', 'img/thuso/thuso-think.svg', 'img/thuso/thuso-cheer.svg',
  'img/thuso/thuso-wave-dark.svg', 'img/thuso/thuso-cheer-dark.svg',
  'packs/t1-l1.json', 'packs/t2-l1.json', 'packs/t3-l1.json', 'packs/g910-t1-l1.json',
  'eval/', 'eval/index.html', 'eval/eval.js', 'eval/counts.js', 'eval/cases.json',
];
// The model runtime (about 29 MB). Only laptops that can run the helper model save it for offline use.
const RUNTIME_FILES = [
  'vendor/wllama/index.js', 'vendor/wllama/wllama.wasm',
  'vendor/wllama-compat/wllama.js', 'vendor/wllama-compat/wllama.wasm',
];
export const SHELL_FILES = [...CORE_FILES, ...RUNTIME_FILES]; // everything: used by the USB pack builder


async function putStream(cache, url, onBytes) {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(url + ': HTTP ' + res.status);
  const counter = new TransformStream({ transform(chunk, ctl) { onBytes(chunk.byteLength); ctl.enqueue(chunk); } });
  await cache.put(url, new Response(res.body.pipeThrough(counter), { status: 200, headers: res.headers }));
}

// Puts the model into the Cache API once (streamed, never held in memory). Shared by the
// offline saver and the model loader, so the file is only fetched once at a time.
let modelCaching = null;
const progressFns = new Set();
export function ensureModelCached(onGot) {
  if (onGot) progressFns.add(onGot);
  if (!modelCaching) {
    modelCaching = (async () => {
      const mc = await caches.open(MODEL_CACHE);
      const mu = new URL(MODEL.path, base).href;
      const have = await mc.match(mu);
      if (!have || Number(have.headers.get('content-length')) !== MODEL.bytes) {
        let got = 0;
        await putStream(mc, mu, (n) => { got += n; for (const f of progressFns) f(got); });
      }
      return mu;
    })();
    modelCaching.catch(() => { modelCaching = null; });
  }
  return modelCaching;
}

// The model as a Blob straight from the Cache API. Chrome backs this Blob with the file on disk,
// so the page does not hold a second full copy of the model in memory.
export async function cachedModelBlob(onGot) {
  const mu = await ensureModelCached(onGot);
  const res = await (await caches.open(MODEL_CACHE)).match(mu);
  if (!res) throw new Error('Model is not in the offline cache');
  const blob = await res.blob();
  if (blob.size !== MODEL.bytes) {
    await (await caches.open(MODEL_CACHE)).delete(mu); // a broken copy: fetch it again next time
    modelCaching = null;
    throw new Error('Model file has the wrong size: ' + blob.size);
  }
  return blob;
}

// Is the helper model really on this server (or already saved)? A hosted copy of the app, for example on GitHub Pages,
// has no 491 MB model. Then sentence answers use the keyword check instead of failing. Asks for one byte only.
let modelPresentP = null;
export function modelPresent() {
  if (!modelPresentP) {
    modelPresentP = (async () => {
      const mu = new URL(MODEL.path, base).href;
      try {
        if (await (await caches.open(MODEL_CACHE)).match(mu)) return true;
      } catch { /* no Cache API: ask the server */ }
      try {
        const ctrl = new AbortController();
        const r = await fetch(mu, { headers: { Range: 'bytes=0-0' }, cache: 'no-store', signal: ctrl.signal });
        const range = /\/(\d+)\s*$/.exec(r.headers.get('content-range') || '');
        const total = range ? Number(range[1]) : Number(r.headers.get('content-length'));
        ctrl.abort(); // never download the body
        return r.ok && total === MODEL.bytes;
      } catch { return false; }
    })();
  }
  return modelPresentP;
}

// Spoken hints are optional. If audio/index.json exists (see scripts/make-audio.js), save every clip it lists.
// No index means no audio yet, which is fine. A clip that fails to download is an error: it is reported
// and retried on the next load, so "Ready offline" is never shown with only some of the clips saved.
async function cacheAudio(shell) {
  const iu = new URL('audio/index.json', base).href;
  let r;
  try { r = await fetch(iu, { cache: 'no-store' }); } catch { return; }
  if (!r.ok) return;
  const idx = await r.clone().json();
  await shell.put(iu, r);
  const files = new Set([...Object.values(idx.en ?? {}), ...Object.values(idx.st ?? {})]);
  for (const f of files) {
    const u = new URL('audio/' + f, base).href;
    if (!(await shell.match(u))) await putStream(shell, u, () => {});
  }
}

export async function registerOffline(msgEl) {
  if (IN_APK) { if (msgEl) msgEl.textContent = 'Installed app. Works with no internet.'; return; }
  if (!('serviceWorker' in navigator) || !('caches' in self)) { if (msgEl) msgEl.textContent = 'Offline mode not supported in this browser.'; return; }
  const say = (t) => { if (msgEl) msgEl.textContent = t; };
  // When a newer version takes over, reload once so the new app shows straight away. Only while no
  // learner has started (the start screen is showing), so no in-memory notes are ever lost.
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;
    const started = document.getElementById('main') && !document.getElementById('main').hidden;
    if (started) { say('A newer version is ready. Reload the page when this learner is done.'); return; }
    reloaded = true;
    location.reload();
  });
  try {
    await navigator.serviceWorker.register(new URL('sw.js', base), { scope: base.pathname });
    // Remove shell caches from older versions (an old page may have refilled one during the update).
    for (const k of await caches.keys()) if (k.startsWith('hint-coach-shell-') && k !== SHELL) await caches.delete(k);
    const shell = await caches.open(SHELL);
    for (const f of canRunModel() ? SHELL_FILES : CORE_FILES) {
      const u = new URL(f, base).href;
      if (!(await shell.match(u))) await putStream(shell, u, () => {});
    }
    await cacheAudio(shell);
    if (!canRunModel()) { say('Ready offline. (This device uses the quick sentence check, so it does not download the helper model.)'); return; }
    if (!(await modelPresent())) { say('Ready offline. (This server has no helper model, so sentence answers use the quick keyword check.)'); return; }
    let last = 0;
    await ensureModelCached((got) => {
      if (performance.now() - last > 500) { last = performance.now(); say(`Saving for offline: helper model ${Math.round((got / MODEL.bytes) * 100)}%`); }
    });
    say('Ready offline.');
  } catch (e) {
    say('Offline saving stopped: ' + e.message + '. It will try again next time.');
  }
}
