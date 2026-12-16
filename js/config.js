// Single place for settings. To swap the model, change MODEL (and scripts/fetch-model.js).
export const MODEL = {
  name: 'Qwen2.5-0.5B-Instruct Q4_K_M',
  path: 'models/qwen2.5-0.5b-instruct-q4_k_m.gguf', // relative to the app folder
  bytes: 491400032,
  sha256: '74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db',
  licence: 'Apache-2.0',
};
export const GEN = { max_tokens: 8, temperature: 0 }; // greedy, tiny answer, cut at first newline
export const N_CTX = 1024;
export const PACKS = ['t1-l1', 't2-l1', 't3-l1', 'g910-t1-l1'];
export const SIDES = ['INPUT', 'PROCESSING', 'OUTPUT', 'STORAGE'];

// Phones, tablets and any device with under 4 GB of memory skip the 491 MB helper model.
// There, the two sentence exercises use the keyword check and the model is never downloaded.
export function canRunModel() {
  const nav = globalThis.navigator;
  if (!nav) return true; // Node tests
  const phone = nav.userAgentData?.mobile === true || /Android|iPhone|iPad|iPod|Mobile/i.test(nav.userAgent || '');
  const mem = nav.deviceMemory; // Chrome and Edge only, capped at 8
  return !phone && (mem === undefined || mem >= 4);
}

// True inside the Android app (android/ folder). The app files are inside the APK, so there is no service worker,
// no model, no install button and no /eval page there. The Android wrapper adds "HintCoachApp/<version>" to the user agent.
export const IN_APK = typeof navigator !== 'undefined' && /HintCoachApp\//.test(navigator.userAgent || '');
