// Browser test for the sentence screen and the eval page, at 360x740 (phone) and 1366x768 (laptop).
// Checks: no sideways scroll, no failed requests, no request leaves 127.0.0.1, buttons at least 44 px,
// visible focus, calm motion when asked, text contrast at least 4.5:1, clear states, and that the sentence hint
// and the eval downloads still work. Needs Chrome or Edge on this PC. If neither is found it prints SKIP and passes.
// Set SHOTS=<folder> to also save PNG screenshots there (names: <screen>-<tag>-<width>.png, tag from SHOT_TAG).
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const BROWSERS = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const exe = BROWSERS.find((p) => existsSync(p));
if (!exe || typeof WebSocket === 'undefined') { console.log('SKIP browser screens test (no Chrome/Edge, or Node without WebSocket)'); process.exit(0); }

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = normalize(join(root, p));
  if (!f.startsWith(normalize(root)) || p.startsWith('/models/') || !existsSync(f) || statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[extname(f)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;
const base = origin + '/';

const prof = mkdtempSync(join(tmpdir(), 'hc-screens-'));
const dbg = 9900 + Math.floor(Math.random() * 400);
const br = spawn(exe, ['--headless=new', `--remote-debugging-port=${dbg}`, `--user-data-dir=${prof}`, '--no-first-run', '--disable-gpu', '--disable-extensions', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
for (let i = 0; i < 60 && !ws; i++) {
  try { const l = await (await fetch(`http://127.0.0.1:${dbg}/json/list`)).json(); const pg = l.find((t) => t.type === 'page'); if (pg) ws = new WebSocket(pg.webSocketDebuggerUrl); } catch { await sleep(250); }
}
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pend = new Map(); const errors = []; const badRequests = []; const outside = []; const urls = new Map();
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id) { pend.get(d.id)?.(d); pend.delete(d.id); }
  if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
  if (d.method === 'Network.requestWillBeSent') {
    const u = d.params.request.url; urls.set(d.params.requestId, u);
    if (!u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:') && !u.startsWith('about:')) outside.push(u);
  }
  // The model folder answers 404 on purpose in this test, so that one is expected.
  if (d.method === 'Network.responseReceived' && d.params.response.status >= 400 && !d.params.response.url.includes('/models/')) badRequests.push(d.params.response.status + ' ' + d.params.response.url);
  if (d.method === 'Network.loadingFailed' && !(urls.get(d.params.requestId) ?? '').includes('/models/') && !d.params.canceled) badRequests.push('failed ' + (urls.get(d.params.requestId) ?? d.params.errorText));
};
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result.result.value; };
const wait = async (expr, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(expr)) return; await sleep(100); } throw new Error('timeout: ' + expr); };

let fail = 0;
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) { fail++; console.log('FAIL', m, '\n  got ', JSON.stringify(a), '\n  want', JSON.stringify(b)); } };
async function mouseClick(sel) {
  const r = await ev(`(() => { const b = ${sel}; b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; })()`);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: r.x, y: r.y });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: r.x, y: r.y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r.x, y: r.y, button: 'left', clickCount: 1 });
  await sleep(150);
}
async function key(k, code, vk, modifiers = 0) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk, modifiers });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk, modifiers });
  await sleep(150);
}
async function shot(screen, width) {
  if (!process.env.SHOTS) return;
  mkdirSync(process.env.SHOTS, { recursive: true });
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(process.env.SHOTS, `${screen}-${process.env.SHOT_TAG ?? 'after'}-${width}.png`), Buffer.from(r.result.data, 'base64'));
}

// ---- checks that run inside the page ----
const NO_SIDEWAYS = `document.documentElement.scrollWidth <= window.innerWidth + 1`;
const SMALL_BUTTONS = `[...document.querySelectorAll('button')].filter((b) => b.getClientRects().length).map((b) => [b.textContent.trim().slice(0, 30), b.getBoundingClientRect()]).filter(([, q]) => q.height < 43.9 || q.width < 43.9).map(([t, q]) => t + ' ' + Math.round(q.width) + 'x' + Math.round(q.height))`;
const CONTRAST = (sels) => `(() => {
  const lum = (c) => { const v = c.map((x) => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  const rgb = (s) => (s.match(/[\\d.]+/g) ?? []).map(Number);
  const bgOf = (e) => { for (; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length >= 3 && (c.length < 4 || c[3] > .9)) return c.slice(0, 3); } return [255, 255, 255]; };
  const out = [];
  for (const s of ${JSON.stringify(sels)}) for (const e of document.querySelectorAll(s)) {
    if (!e.getClientRects().length || !e.textContent.trim()) continue;
    const fg = rgb(getComputedStyle(e).color).slice(0, 3); const bg = bgOf(e);
    const a = lum(fg), b = lum(bg); const ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    if (ratio < 4.5) out.push(s + ' "' + e.textContent.trim().slice(0, 25) + '" ' + ratio.toFixed(2));
  }
  return out;
})()`;
const FOCUS_RING = `(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2; })()`;

const PHONE = { width: 360, height: 740, mobile: true };
const LAPTOP = { width: 1366, height: 768, mobile: false };
const blobText = (clickExpr) => `(async () => { const o = URL.createObjectURL; let t; URL.createObjectURL = (b) => { b.text().then((x) => { t = x; }); return o(b); }; ${clickExpr}; await new Promise((r) => setTimeout(r, 400)); URL.createObjectURL = o; return t; })()`;

async function open(vp, url) {
  await send('Emulation.setDeviceMetricsOverride', { width: vp.width, height: vp.height, deviceScaleFactor: 1, mobile: vp.mobile });
  await send('Page.navigate', { url });
}

try {
  await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable'); await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  for (const vp of [PHONE, LAPTOP]) {
    const tag = `${vp.width}x${vp.height}`;
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });

    // ---------- sentence screen ----------
    await open(vp, base + 'index.html');
    await wait(`document.querySelectorAll('#exSel option').length === 12`);
    await ev(`document.getElementById('code').value = 'L7'; document.getElementById('codeForm').requestSubmit(); 0`);
    await ev(`(() => { const s = document.getElementById('exSel'); s.value = [...s.options].find((o) => /The whistle rule/.test(o.textContent)).value; s.dispatchEvent(new Event('change')); })(); 0`);
    await wait(`document.getElementById('sent')`);
    eq(await ev(`document.querySelector('label[for="sent"]')?.textContent.length > 0`), true, `${tag} sentence: visible label`);
    eq(await ev(`document.getElementById('sentState')?.dataset.state`), 'waiting', `${tag} sentence: waiting state at first`);
    eq(await ev(`document.getElementById('sentState')?.textContent.length > 10`), true, `${tag} sentence: waiting state has words`);
    await shot('sentence-waiting', vp.width);
    // keyboard: the box takes focus and shows a ring
    await ev(`document.getElementById('sent').focus(); 0`);
    eq(await ev(FOCUS_RING), true, `${tag} sentence: visible focus ring on the box`);
    await send('Input.insertText', { text: 'The ref blows the whistle' });
    eq(await ev(`document.getElementById('sentState').dataset.state`), 'ready', `${tag} sentence: ready state after typing`);
    await key('Tab', 'Tab', 9);
    eq(await ev(FOCUS_RING), true, `${tag} sentence: visible focus ring after Tab (${await ev('document.activeElement.id || document.activeElement.textContent.trim()')})`);
    await mouseClick(`document.getElementById('hintBtn')`);
    await wait(`document.querySelector('#hintBox strong')?.textContent === 'Hint 1 of 3'`);
    eq(await ev(`document.getElementById('sentState').dataset.state`), 'answered', `${tag} sentence: answered state`);
    eq(await ev(`document.querySelector('#hintBox p').textContent.length > 5`), true, `${tag} sentence: the hint has text`);
    await sleep(400);
    await shot('sentence', vp.width);
    eq(await ev(NO_SIDEWAYS), true, `${tag} sentence: no sideways scroll`);
    eq(await ev(SMALL_BUTTONS), [], `${tag} sentence: every button at least 44 px`);
    eq(await ev(CONTRAST(['#sent', '#sentState', '.work label', '.prompt', '#hintBox p', '.status', '.sentnote'])), [], `${tag} sentence: text contrast at least 4.5:1`);
    eq(await ev(`(() => { const s = document.createElement('span'); s.className = 'spin'; document.body.append(s); const n = getComputedStyle(s).animationName; s.remove(); return n; })()`), 'none', `${tag} sentence: no spinner animation with reduced motion`);
    // error state: a broken classifier must show words, not a blank box
    await ev(`document.getElementById('sent').dispatchEvent(new Event('input')); 0`);
    eq(await ev(`document.getElementById('sentState').dataset.state`), 'ready', `${tag} sentence: editing goes back to ready`);
    await ev(`document.getElementById('sent').value = ''; document.getElementById('sent').dispatchEvent(new Event('input')); 0`);
    eq(await ev(`document.getElementById('sentState').dataset.state`), 'waiting', `${tag} sentence: empty goes back to waiting`);
    await mouseClick(`document.getElementById('hintBtn')`);
    eq(await ev(`document.getElementById('status').textContent`), 'Write your sentence first.', `${tag} sentence: empty box says what to do`);

    // ---------- eval page ----------
    await open(vp, base + 'eval/index.html');
    await wait(`/cases loaded/.test(document.getElementById('status').textContent)`);
    eq(await ev(`!!document.getElementById('winHelp') && /model clearly wins/i.test(document.getElementById('winHelp').textContent)`), true, `${tag} eval: plain-language "model clearly wins" note`);
    await shot('eval-start', vp.width);
    await mouseClick(`document.getElementById('runCode')`);
    await wait(`/Code checks: \\d+ of \\d+ pass/.test(document.getElementById('status').textContent)`);
    const m = /Code checks: (\d+) of (\d+) pass/.exec(await ev(`document.getElementById('status').textContent`));
    eq(m[1] === m[2] && Number(m[2]) > 40, true, `${tag} eval: all code cases pass (${m[1]} of ${m[2]})`);
    eq(await ev(`document.querySelectorAll('#cases tbody tr').length`), Number(m[2]), `${tag} eval: one table row per code case`);
    eq(await ev(`document.getElementById('dl').disabled || document.getElementById('dlTxt').disabled`), false, `${tag} eval: downloads enabled after a run`);
    const txt = await ev(blobText(`document.getElementById('dlTxt').click()`));
    eq(/Route, sort, predict \(code\): \d+ of \d+ pass/.test(txt ?? ''), true, `${tag} eval: counts text download still works`);
    const json = JSON.parse(await ev(blobText(`document.getElementById('dl').click()`)));
    eq([json.codeCases.length, json.summary.code.total], [Number(m[2]), Number(m[2])], `${tag} eval: JSON report still has every code case`);
    await sleep(300);
    await shot('eval', vp.width);
    eq(await ev(NO_SIDEWAYS), true, `${tag} eval: no sideways scroll`);
    eq(await ev(SMALL_BUTTONS), [], `${tag} eval: every button at least 44 px`);
    eq(await ev(CONTRAST(['th', 'td', '.status', 'p', 'h2', 'label', '.pass', '.fail', '.steps li'])), [], `${tag} eval: text contrast at least 4.5:1`);
    await ev(`document.getElementById('runCode').focus(); 0`); await key('Tab', 'Tab', 9);
    eq(await ev(FOCUS_RING), true, `${tag} eval: visible focus ring after Tab`);
    // error state: no model file is served here, so step 2 must fail with words and a way back
    await mouseClick(`document.getElementById('runSent')`);
    await wait(`/^Error:/.test(document.getElementById('status').textContent)`, 30000);
    eq(await ev(`document.getElementById('status').dataset.state`), 'error', `${tag} eval: error state is marked`);
    eq(await ev(`document.getElementById('runSent').disabled`), false, `${tag} eval: step 2 can be tried again after an error`);
    eq(await ev(`document.getElementById('statusHelp').textContent.length > 20`), true, `${tag} eval: error comes with plain advice`);
    await shot('eval-error', vp.width);
  }
  eq(errors, [], 'no page errors');
  eq(badRequests, [], 'no failed requests');
  eq(outside, [], 'no request leaves this computer');
} catch (e) {
  fail++; console.log('FAIL', e.message);
} finally {
  ws.close(); br.kill(); server.close();
  await sleep(500);
  try { rmSync(prof, { recursive: true, force: true }); } catch {}
}
if (fail) { console.log(fail + ' browser screens checks failed'); process.exit(1); }
console.log('browser screens checks passed (' + exe.split(/[\\/]/).pop() + ')');
