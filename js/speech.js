// Reads text aloud, offline.
// 1) A pre-made clip from audio/index.json (made by scripts/make-audio.js with Amazon Polly, voice Ayanda).
// 2) Otherwise the voice built into the laptop or phone (Web Speech API), preferring South African English.
// 3) Otherwise nothing: speak() says so and the app shows a short message.
// Nothing here uses the network except fetching files from the app's own folder.

let index = null;
let player = null; // the Audio element or utterance now playing
let stopCurrent = null;

async function loadIndex() {
  if (index) return index;
  try {
    const r = await fetch(new URL('../audio/index.json', import.meta.url));
    index = r.ok ? await r.json() : {};
  } catch { index = {}; }
  return index;
}

export function stopSpeaking() {
  if (stopCurrent) { const f = stopCurrent; stopCurrent = null; f(); }
  if ('speechSynthesis' in self) speechSynthesis.cancel();
}

function pickVoice(lang) {
  if (!('speechSynthesis' in self)) return null;
  const voices = speechSynthesis.getVoices();
  const l = lang.toLowerCase();
  const exact = lang === 'en' ? voices.find((v) => v.lang.replace('_', '-').toLowerCase() === 'en-za') : null;
  return exact ?? voices.find((v) => v.lang.toLowerCase().startsWith(l)) ?? null;
}

// Resolves with how it was read: 'clip', 'voice' or 'none'. Calls onStart when sound begins.
export async function speak(text, lang = 'en', onStart = () => {}) {
  stopSpeaking();
  const clips = (await loadIndex())[lang] ?? {};
  const file = clips[text];
  if (file) {
    try {
      // The clip is read into memory first. Playing a blob works in every browser and in the Android app's
      // WebView, which cannot answer the byte-range requests a media player would otherwise send.
      const res = await fetch(new URL('../audio/' + file, import.meta.url));
      if (!res.ok) throw new Error('clip missing');
      const url = URL.createObjectURL(await res.blob());
      const a = new Audio(url);
      player = a;
      try {
        await new Promise((resolve, reject) => {
          stopCurrent = () => { a.pause(); resolve(); };
          a.onplaying = onStart;
          a.onended = resolve;
          a.onerror = () => reject(new Error('clip failed'));
          a.play().catch(reject);
        });
      } finally { URL.revokeObjectURL(url); }
      stopCurrent = null;
      return 'clip';
    } catch { /* fall through to the device voice */ }
  }
  const voice = pickVoice(lang);
  if (!voice) return 'none';
  await new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice; u.lang = voice.lang; u.rate = 0.9; // a little slower for learners
    u.onstart = onStart; u.onend = resolve; u.onerror = resolve;
    stopCurrent = () => { resolve(); };
    speechSynthesis.speak(u);
  });
  stopCurrent = null;
  return 'voice';
}
