import { loadPacks, allExercises, diagnose, stepLadder, newLadder, hintFor, doneMessage, sesothoFellBack, Session } from './coach.js';
import { parseRoute, simulate } from '../engine.js';
import { SIDES, canRunModel, IN_APK } from './config.js';
import { classify, ensureModel } from './model.js';
import { registerOffline, modelPresent } from './offline.js';
import { speak, stopSpeaking } from './speech.js';

const $ = (id) => document.getElementById(id);
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (v === true) n.setAttribute(k, '');
    else if (v !== false && v != null) n.setAttribute(k, v);
  }
  for (const k of kids.flat()) if (k != null) n.append(k);
  return n;
};
const ICONS = {
  F: '<path d="M12 20V5M5 11l7-7 7 7"/>',
  L: '<path d="M9 5L4 10l5 5"/><path d="M4 10h9a6 6 0 0 1 6 6v3"/>',
  R: '<path d="M15 5l5 5-5 5"/><path d="M20 10h-9a6 6 0 0 0-6 6v3"/>',
};
const icon = (k) => { const s = document.createElement('span'); s.className = 'ic'; s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${ICONS[k]}</svg>`; return s; };
const speakerIcon = () => { const s = document.createElement('span'); s.className = 'ic'; s.setAttribute('aria-hidden', 'true'); s.innerHTML = '<svg class="ic" viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>'; return s; };
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const session = new Session();
let packs = {};
let list = [];
let cur = null; // { packId, pack, ex }
let ladder = newLadder();
let lang = 'en';
let answer = null; // screen-specific getter/state
let shown = new Map(); // "id:level" -> session row
let lastHint = null; // { id, level, detail, row }
let cache = null; // { key, result } so More help does not rerun the model
let busy = false;

// Thuso reacts: wave (new exercise), point (hint), think (waiting), cheer (done).
function setCoach(pose) {
  const c = $('coach');
  if (!c || c.getAttribute('src').endsWith(`thuso-${pose}.svg`)) return;
  c.setAttribute('src', `img/thuso/thuso-${pose}.svg`);
  c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
}

// Read text aloud (clip or the device voice). One Listen button plays at a time.
async function readAloud(btn, text, l) {
  if (btn.getAttribute('aria-pressed') === 'true') { stopSpeaking(); return; }
  for (const b of document.querySelectorAll('button.listen')) b.setAttribute('aria-pressed', 'false');
  btn.setAttribute('aria-pressed', 'true');
  const how = await speak(text, l);
  btn.setAttribute('aria-pressed', 'false');
  if (how === 'none') $('status').textContent = l === 'st' ? 'There is no Sesotho voice on this laptop yet.' : 'This laptop has no voice installed. Ask your facilitator.';
}

// ---------- start ----------
async function init() {
  registerOffline($('cacheMsg'));
  if (IN_APK) document.querySelector('a[href="eval/"]')?.setAttribute('hidden', ''); // the eval page needs the model, which is not in the app
  try { packs = await loadPacks(); } catch (e) { $('welcome').textContent = 'Could not load the exercises: ' + e.message; return; }
  list = allExercises(packs);
  const sel = $('exSel');
  for (const [i, it] of list.entries()) {
    sel.append(el('option', { value: i }, `${it.pack.lesson}: ${it.ex.title} (${it.ex.type})`));
  }
  sel.addEventListener('change', () => openExercise(Number(sel.value)));
  $('codeForm').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!session.setLearner($('code').value)) { $('codeMsg').textContent = 'Use L and numbers, like L1.'; return; }
    $('codeMsg').textContent = 'Learner ' + session.learner;
    $('code').value = session.learner;
    $('welcome').hidden = true; $('main').hidden = false;
    sel.disabled = false; $('exportBtn').disabled = false; $('clearOneBtn').disabled = false; $('clearAllBtn').disabled = false;
    openExercise(Number(sel.value) || 0);
  });
  $('langEn').addEventListener('click', () => setLang('en'));
  $('langSt').addEventListener('click', () => setLang('st'));
  // Android and desktop Chrome offer "install" through this event. The button shows only when the browser allows it.
  let installEvt = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; $('installBtn').hidden = false; });
  addEventListener('appinstalled', () => { installEvt = null; $('installBtn').hidden = true; });
  $('installBtn').addEventListener('click', async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('installBtn').hidden = true; });
  $('hintBtn').addEventListener('click', () => requestHint(false));
  $('listenPrompt').append(speakerIcon(), 'Listen');
  $('listenPrompt').addEventListener('click', () => readAloud($('listenPrompt'), cur.ex.prompt, 'en'));
  if ('speechSynthesis' in self) speechSynthesis.getVoices(); // starts loading the device voices
  $('exportBtn').addEventListener('click', exportCsv);
  $('clearOneBtn').addEventListener('click', () => {
    if (!confirm(`Clear all notes for ${session.learner}? This cannot be undone.`)) return;
    const n = session.clearLearner(session.learner);
    afterClear(`Cleared ${n} notes for ${session.learner}.`);
  });
  $('clearAllBtn').addEventListener('click', () => {
    if (!confirm('Clear all notes for every learner? This cannot be undone.')) return;
    const n = session.clearAll();
    afterClear(`Cleared all notes (${n}).`);
  });
  $('code').focus();
}

function setLang(l) {
  lang = l;
  $('langEn').setAttribute('aria-pressed', String(l === 'en'));
  $('langSt').setAttribute('aria-pressed', String(l === 'st'));
  document.documentElement.setAttribute('lang', l === 'st' ? 'st' : 'en');
  if (lastHint) renderHint();
}

function openExercise(i) {
  cur = list[i]; session.startExercise();
  stopSpeaking(); setCoach('wave'); setSentState = null; $('status').classList.remove('err');
  ladder = newLadder(); shown = new Map(); lastHint = null; cache = null;
  $('exTitle').textContent = cur.ex.title;
  $('exPrompt').textContent = cur.ex.prompt;
  $('hintBox').replaceChildren(); $('status').textContent = '';
  $('runBtn').hidden = cur.ex.type !== 'route';
  const screen = $('screen');
  screen.replaceChildren();
  answer = ({ route: routeScreen, sort: sortScreen, predict: predictScreen, sentence: sentenceScreen })[cur.ex.type](screen, cur.ex);
  $('hintBtn').textContent = 'Get hint';
  $('hintBtn').disabled = cur.ex.type === 'route';
}

function answerChanged() {
  $('hintBox').replaceChildren(); $('status').textContent = ''; lastHint = null; cache = null;
}

// ---------- route ----------
function routeScreen(root, ex) {
  const cards = [];
  let ran = false;
  const grid = el('div', { class: 'grid', role: 'img', 'aria-label': 'Grid, columns A to D, rows 1 to 4. A1 is bottom left.' });
  const face = el('span', { class: 'face', 'aria-hidden': 'true' });
  face.innerHTML = '<svg viewBox="0 0 40 40"><circle cx="14" cy="17" r="6" fill="#fff"/><circle cx="26" cy="17" r="6" fill="#fff"/><circle cx="15.5" cy="17.5" r="3" fill="#0b3d7a"/><circle cx="27.5" cy="17.5" r="3" fill="#0b3d7a"/><path d="M13 27q7 6 14 0" fill="none" stroke="#f2b705" stroke-width="3" stroke-linecap="round"/></svg>';
  const cap = el('div', { class: 'cap' }, face, el('span', { class: 'dir', 'aria-hidden': 'true' }));
  const [sc, sr] = [ex.start.sq.charCodeAt(0) - 65, Number(ex.start.sq.slice(1)) - 1];
  for (let r = ex.grid.rows - 1; r >= 0; r--) {
    for (let c = 0; c < ex.grid.cols; c++) {
      const name = String.fromCharCode(65 + c) + (r + 1);
      grid.append(el('div', { class: 'sq' + (name === ex.target.sq ? ' target' : '') + (name === ex.start.sq ? ' start' : '') },
        name, name === ex.target.sq ? el('span', { class: 'mark' }, 'END') : name === ex.start.sq ? el('span', { class: 'mark' }, 'START') : null));
    }
  }
  grid.append(cap);
  const place = (sq, facing, off = false) => {
    const c = sq.charCodeAt(0) - 65; const r = Number(sq.slice(1)) - 1;
    cap.style.left = `calc(${c} * (var(--cell) + var(--gap)))`; cap.style.top = `calc(${ex.grid.rows - 1 - r} * (var(--cell) + var(--gap)))`;
    cap.lastChild.style.transform = `rotate(${{ N: 0, E: 90, S: 180, W: 270 }[facing]}deg)`;
    cap.classList.toggle('off', off);
  };
  place(ex.start.sq, ex.start.facing);

  const count = el('div', { class: 'count', 'aria-live': 'polite' });
  const seq = el('div', { class: 'seq', 'aria-label': 'Your cards' });
  const steps = ex.allowRepeat ? el('select', { id: 'steps', 'aria-label': 'Forward steps' }, [1, 2, 3, 4, 5].map((n) => el('option', { value: n }, 'Forward ' + n))) : null;
  const label = (c) => (c.a === 'F' ? 'Forward' + (c.n > 1 ? ' ' + c.n : '') : c.a === 'L' ? 'Turn Left' : 'Turn Right');
  const draw = (now = -1) => {
    seq.replaceChildren(...cards.map((c, i) => el('span', { class: 'chip' + (i === now ? ' now' : '') }, icon(c.a), label(c))));
    const over = ex.maxCards && cards.length > ex.maxCards;
    count.textContent = `Cards: ${cards.length}${ex.maxCards ? ' of ' + ex.maxCards : ''}`;
    count.className = 'count' + (over ? ' over' : '');
  };
  const edit = (fn) => { if (busy) return; fn(); ran = false; $('hintBtn').disabled = true; place(ex.start.sq, ex.start.facing); draw(); answerChanged(); };
  const add = (card) => edit(() => { if (cards.length < 30) cards.push(card); });
  root.append(el('div', { class: 'route' }, grid, el('div', { class: 'cards' },
    el('div', { class: 'cardrow' },
      el('button', { type: 'button', onclick: () => add({ a: 'F', n: steps ? Number(steps.value) : 1 }) }, icon('F'), 'Forward'), steps,
      el('button', { type: 'button', onclick: () => add({ a: 'L' }) }, icon('L'), 'Turn Left'),
      el('button', { type: 'button', onclick: () => add({ a: 'R' }) }, icon('R'), 'Turn Right')),
    seq, count,
    el('div', { class: 'cardrow' },
      el('button', { type: 'button', onclick: () => edit(() => cards.pop()) }, 'Remove last'),
      el('button', { type: 'button', onclick: () => edit(() => { cards.length = 0; }) }, 'Clear')))));
  draw();

  $('runBtn').onclick = async () => {
    if (busy || !cards.length) { $('status').textContent = 'Add some cards first.'; return; }
    busy = true;
    place(ex.start.sq, ex.start.facing);
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    if (reduceMotion()) {
      const s = simulate(cards, ex); place(s.sq, s.facing, s.off); draw();
    } else {
      await wait(350);
      for (let i = 0; i < cards.length; i++) {
        const s = simulate(cards.slice(0, i + 1), ex);
        draw(i); place(s.sq, s.facing, s.off);
        await wait(650);
        if (s.off) break;
      }
      draw();
    }
    const end = simulate(cards, ex);
    $('status').textContent = end.off ? 'The robot went off the grid.' : `The robot ended on ${end.sq}.`;
    busy = false; ran = true; $('hintBtn').disabled = false;
    $('hintBtn').focus();
  };
  return () => ({ ok: ran, value: parseRoute(cards.map((c) => ({ ...c }))), why: 'Press "Run my route" first.' });
}

// ---------- sort ----------
const MAT_ICONS = {
  INPUT: '<path d="M3 12h10M9 8l4 4-4 4"/><rect x="15" y="5" width="6" height="14" rx="2"/>',
  PROCESSING: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
  OUTPUT: '<rect x="3" y="5" width="6" height="14" rx="2"/><path d="M11 12h10M17 8l4 4-4 4"/>',
  STORAGE: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>',
};
const matIcon = (bin) => { const s = document.createElement('span'); s.className = 'ic'; s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${MAT_ICONS[bin] ?? ''}</svg>`; return s; };

// Tap a card, then tap a mat. Or drag a card onto a mat (mouse, finger or pen). Both ways give the same answer.
function sortScreen(root, ex) {
  const place = {}; // item id -> bin
  let picked = null;
  let lastDrag = 0;
  const wrap = el('div', { class: 'sortwrap' });
  const put = (id, bin) => { if (bin) place[id] = bin; else delete place[id]; picked = null; $('status').textContent = ''; answerChanged(); draw(); };
  const zoneAt = (x, y) => document.elementFromPoint(x, y)?.closest('.mat, .pool') ?? null;
  const startDrag = (e, it, btn) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const x0 = e.clientX; const y0 = e.clientY;
    let ghost = null; let over = null;
    const mark = (z) => { if (over !== z) { over?.classList.remove('over'); over = z; over?.classList.add('over'); } };
    const move = (ev) => {
      if (!ghost) {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) return;
        ghost = btn.cloneNode(true); ghost.classList.add('ghost'); ghost.removeAttribute('aria-pressed'); document.body.append(ghost); btn.classList.add('dragging');
      }
      ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px';
      mark(zoneAt(ev.clientX, ev.clientY));
    };
    const end = (ev) => {
      btn.removeEventListener('pointermove', move); btn.removeEventListener('pointerup', end); btn.removeEventListener('pointercancel', end);
      mark(null);
      if (!ghost) return;
      ghost.remove();
      lastDrag = performance.now();
      const z = ev.type === 'pointerup' ? zoneAt(ev.clientX, ev.clientY) : null;
      if (z) put(it.id, z.classList.contains('mat') ? z.dataset.bin : null); else btn.classList.remove('dragging');
    };
    btn.setPointerCapture?.(e.pointerId);
    btn.addEventListener('pointermove', move); btn.addEventListener('pointerup', end); btn.addEventListener('pointercancel', end);
  };
  const part = (it) => {
    const b = el('button', { type: 'button', class: 'part', 'aria-pressed': String(picked === it.id) }, it.label);
    b.addEventListener('click', () => { if (performance.now() - lastDrag < 400) return; picked = picked === it.id ? null : it.id; draw(); });
    b.addEventListener('pointerdown', (e) => startDrag(e, it, b));
    return b;
  };
  const draw = () => {
    const pool = el('div', { class: 'pool', 'aria-label': 'Part cards waiting' }, ex.items.filter((i) => !place[i.id]).map(part));
    const mats = el('div', { class: 'mats' }, (ex.bins ?? SIDES).map((b) => el('div', {
      class: 'mat', 'data-bin': b,
      onclick: (e) => {
        if (e.target.closest('.part')) return;
        if (!picked) { $('status').textContent = 'Tap a card first, or drag a card onto the mat.'; return; }
        put(picked, b);
      },
    },
    el('button', { type: 'button', class: 'name', 'aria-label': 'Put the chosen card on ' + b }, matIcon(b), b),
    el('div', { class: 'in' }, ex.items.filter((i) => place[i.id] === b).map(part)))));
    const back = el('button', { type: 'button', onclick: () => { if (picked) put(picked, null); } }, 'Move chosen card back');
    wrap.replaceChildren(el('p', { class: 'sorthelp small' }, 'Tap a card, then tap a mat. Or drag the card onto a mat.'), pool, mats, back);
  };
  draw();
  root.append(wrap);
  return () => ({ ok: ex.items.every((i) => place[i.id]), value: { ...place }, why: 'Put every card on a mat first.' });
}

// ---------- predict ----------
// The stage is drawn like the Scratch stage (x -240 to 240, y -180 to 180) so the numbers mean something.
// Your own guess is plotted as you type. The right answer is never drawn.
function predictScreen(root, ex) {
  const m = /starts? at x\s*(-?\d+),?\s*y\s*(-?\d+)/i.exec(ex.prompt ?? '');
  const start = m ? { x: Number(m[1]), y: Number(m[2]) } : null;
  const gx = [-200, -100, 0, 100, 200]; const gy = [-100, 0, 100];
  const plane = el('div');
  plane.innerHTML = `<svg class="plane" viewBox="-262 -198 524 396" role="img" aria-label="The stage. x runs from -240 to 240 and y from -180 to 180.">
    <rect x="-240" y="-180" width="480" height="360" fill="#f6fcfe"/>
    ${gx.map((v) => `<line class="${v === 0 ? 'axis' : 'gl'}" x1="${v}" y1="-180" x2="${v}" y2="180"/>`).join('')}
    ${gy.map((v) => `<line class="${v === 0 ? 'axis' : 'gl'}" x1="-240" y1="${-v}" x2="240" y2="${-v}"/>`).join('')}
    ${gx.filter((v) => v).map((v) => `<text x="${v}" y="${v === -200 ? 28 : 16}" text-anchor="middle">${v}</text>`).join('')}
    ${gy.filter((v) => v).map((v) => `<text x="-6" y="${-v + 5}" text-anchor="end">${v}</text>`).join('')}
    <rect x="-240" y="-180" width="480" height="360" fill="none" stroke="#0b3d7a" stroke-width="3" rx="6"/>
    ${start ? `<circle class="start" cx="${start.x}" cy="${-start.y}" r="11"/><text class="lbl" x="${start.x}" y="${-start.y - 18}" text-anchor="middle">start</text>` : ''}
    <g class="g" style="display:none"><circle class="guess" cx="0" cy="0" r="11"/><text class="lbl" x="0" y="-18" text-anchor="middle">you</text></g>
  </svg>`;
  const g = plane.querySelector('.g');
  const input = (id) => el('input', { id, type: 'number', inputmode: 'numeric', step: '1', oninput: changed });
  const x = input('px'); const y = input('py');
  const num = (i) => (i.value === '' ? NaN : Number(i.value));
  const note = el('p', { class: 'planehelp' });
  function changed() {
    answerChanged();
    const vx = num(x); const vy = num(y);
    const on = Number.isFinite(vx) && Number.isFinite(vy) && Math.abs(vx) <= 240 && Math.abs(vy) <= 180;
    g.style.display = on ? '' : 'none';
    if (on) { g.querySelector('circle').setAttribute('cx', vx); g.querySelector('circle').setAttribute('cy', -vy); g.querySelector('text').setAttribute('x', vx); g.querySelector('text').setAttribute('y', -vy - 18); }
    note.textContent = on ? `Your guess: x ${vx}, y ${vy}.` : 'Type x and y, or use the + and - buttons. Your guess shows on the stage.';
  }
  const field = (name, inp, startVal) => el('div', {}, el('label', { for: inp.id }, name),
    el('div', { class: 'stepper' },
      el('button', { type: 'button', 'aria-label': `${name} down by 5`, onclick: () => { inp.value = (Number.isFinite(num(inp)) ? num(inp) : startVal) - 5; changed(); } }, '\u2212'),
      inp,
      el('button', { type: 'button', 'aria-label': `${name} up by 5`, onclick: () => { inp.value = (Number.isFinite(num(inp)) ? num(inp) : startVal) + 5; changed(); } }, '+')));
  root.append(el('div', { class: 'predict' }, plane, el('div', { class: 'controls' }, el('div', { class: 'fields' }, field('x', x, start?.x ?? 0), field('y', y, start?.y ?? 0)), note)));
  changed();
  return () => {
    const vx = num(x); const vy = num(y);
    return { ok: Number.isFinite(vx) && Number.isFinite(vy), value: { x: vx, y: vy }, why: 'Type a number in both boxes.' };
  };
}

// ---------- sentence ----------
// States: waiting (empty box), ready (has words), thinking (model or keyword check running), answered, error.
// The words sit next to a symbol so colour is never the only signal.
const SENT_WORDS = {
  waiting: 'Waiting for your sentence. Type it in the box.',
  ready: 'Ready. Press Get hint.',
  thinking: 'Thinking. Please wait.',
  answered: 'Answered. Read the hint, then change your sentence if you like.',
  error: 'Something went wrong. Press Get hint to try again.',
};
let setSentState = null;
function sentenceScreen(root) {
  const state = el('p', { id: 'sentState', class: 'sentstate' });
  const t = el('textarea', { id: 'sent', class: 'sent', rows: '3', 'aria-describedby': 'sentNote sentState' });
  const show = (s) => { state.dataset.state = s; state.textContent = SENT_WORDS[s]; };
  setSentState = show;
  t.addEventListener('input', () => { answerChanged(); show(t.value.trim() ? 'ready' : 'waiting'); });
  show('waiting');
  root.append(el('div', { class: 'sentbox' },
    el('label', { for: 'sent' }, 'Your sentence'),
    el('p', { id: 'sentNote', class: 'sentnote' }, 'Write it in your own words. A hint is help, not marks.'),
    t, state));
  return () => ({ ok: t.value.trim().length > 0, value: t.value.trim(), why: 'Write your sentence first.' });
}

// ---------- hint flow ----------
async function requestHint(more) {
  if (busy) return;
  const a = answer();
  if (!a.ok) { $('status').textContent = a.why; return; }
  busy = true; setButtons(true);
  $('status').classList.remove('err');
  setSentState?.('thinking');
  try {
    const key = JSON.stringify(a.value);
    let result;
    if (cache && cache.key === key) result = cache.result;
    else {
      result = await runDiagnose(a.value);
      cache = { key, result };
    }
    const step = stepLadder(ladder, result, more);
    $('status').textContent = '';
    setSentState?.('answered');
    if (step.kind === 'done') return showDone(result);
    if (step.kind === 'ask') return showAsk(result);
    const rowKey = step.id + ':' + step.level;
    let row = shown.get(rowKey);
    if (!row) {
      row = session.add({ exercise: cur.ex.id, event: 'hint', level: step.level, diagnosis: step.id, checkedBy: result.checkedBy });
      shown.set(rowKey, row);
    }
    lastHint = { id: step.id, level: step.level, detail: result.detail, row };
    renderHint();
  } catch (e) {
    $('status').textContent = 'Something went wrong: ' + e.message;
    $('status').classList.add('err');
    setSentState?.('error');
  } finally {
    busy = false; setButtons(false);
  }
}

function setButtons(off) {
  $('hintBtn').disabled = off;
  for (const b of document.querySelectorAll('#hintBox button')) b.disabled = off;
}

async function runDiagnose(value) {
  if (cur.ex.type !== 'sentence') return diagnose(cur.pack, cur.ex, value, classify);
  if (!canRunModel() || !(await modelPresent())) return diagnose(cur.pack, cur.ex, value, null); // phones, or a server with no model: keyword check
  // Sentence: first use loads the model, with progress. Thinking timer while the model answers.
  const box = $('status');
  let timer;
  setCoach('think');
  try {
    const bar = el('progress', { max: '100', value: '0', 'aria-label': 'Loading the helper model' });
    const label = el('div', {}, 'Loading the helper model (one time)');
    box.replaceChildren(label, bar);
    await ensureModel((got, total) => { bar.value = Math.round((got / total) * 100); label.textContent = `Loading the helper model (one time): ${Math.round(got / 1e6)} of ${Math.round(total / 1e6)} MB`; });
    const think = el('span');
    box.replaceChildren(el('span', { class: 'spin', 'aria-hidden': 'true' }), 'Thinking... ', think);
    const t1 = performance.now();
    timer = setInterval(() => { think.textContent = Math.floor((performance.now() - t1) / 1000) + ' s'; }, 250);
    think.textContent = '0 s';
    return await diagnose(cur.pack, cur.ex, value, classify);
  } finally { clearInterval(timer); box.textContent = ''; }
}

function renderHint() {
  const { id, level, detail, row } = lastHint;
  const text = hintFor(cur.pack, id, level, detail, lang);
  const box = $('hintBox');
  const head = el('div', {}, el('strong', {}, `Hint ${level} of 3`));
  if (lang === 'st' && sesothoFellBack(cur.pack, id, level)) head.append(el('span', { class: 'tag' }, 'English until the Sesotho is checked'));
  // Helpful / Not helpful: recorded on this hint's session row (exercise id, level). Last tap wins.
  // Updated in place (no re-render), so the button keeps focus and the pressed look shows at once.
  const noted = el('span', { class: 'noted', role: 'status' }, notedText(row.rating));
  const rate = (v) => el('button', { type: 'button', class: 'rate', 'data-rating': v, 'aria-pressed': String(row.rating === v), onclick: () => {
    row.rating = v;
    for (const b of box.querySelectorAll('button.rate')) b.setAttribute('aria-pressed', String(b.dataset.rating === v));
    noted.textContent = notedText(v);
  } }, v === 'helpful' ? 'Helpful' : 'Not helpful');
  const spoken = lang === 'st' && !sesothoFellBack(cur.pack, id, level) ? 'st' : 'en';
  const listen = el('button', { type: 'button', class: 'listen', 'aria-pressed': 'false', onclick: () => readAloud(listen, text, spoken) }, speakerIcon(), 'Listen');
  setCoach('point');
  box.replaceChildren(head, el('p', {}, text), el('div', { class: 'row' }, listen,
    el('button', { type: 'button', class: 'primary', onclick: () => requestHint(true) }, level < 3 ? 'More help' : 'Still stuck?'),
    rate('helpful'), rate('not helpful'), noted));
  reveal();
}

function reveal() { $('hintBox').scrollIntoView({ block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' }); }

function notedText(rating) {
  return rating === 'helpful' ? 'Thanks. Noted: helpful.' : rating === 'not helpful' ? 'Thanks. Noted: not helpful.' : '';
}

function showDone(result) {
  once('done', { event: 'done', checkedBy: result.checkedBy });
  setCoach('cheer');
  const box = $('hintBox');
  box.replaceChildren(el('p', { class: 'done' }, doneMessage(cur.pack, lang)));
  if (lang === 'st' && !cur.pack.done.st) box.append(el('span', { class: 'tag' }, 'English until the Sesotho is checked'));
  reveal();
}
function showAsk(result) {
  once('ask', { event: 'ask_facilitator', diagnosis: ladder.diag, checkedBy: result.checkedBy });
  setCoach('think');
  $('hintBox').replaceChildren(el('p', { class: 'ask' }, 'Ask your facilitator.'));
  reveal();
}
function once(k, row) {
  if (shown.has(k)) return;
  shown.set(k, session.add({ exercise: cur.ex.id, ...row }));
}

// After clearing, start the exercise fresh so no old note can be changed or re-added.
function afterClear(msg) {
  openExercise(Number($('exSel').value) || 0);
  $('status').textContent = msg;
}

// ---------- export ----------
function exportCsv() {
  // Inside the Android app, blob downloads do not work. Hand the CSV to the app, which saves it and opens the share sheet.
  if (IN_APK && globalThis.HintCoachApp?.shareCsv) { globalThis.HintCoachApp.shareCsv(`hint-coach-notes-${session.learner}.csv`, session.toCsv()); return; }
  const blob = new Blob([session.toCsv()], { type: 'text/csv' });
  const a = el('a', { href: URL.createObjectURL(blob), download: `hint-coach-notes-${session.learner}.csv` });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

init();
