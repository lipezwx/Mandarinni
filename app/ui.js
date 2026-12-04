// Shared Mandarinni UI. Platforms pass a core adapter ({ cmd, onTick }) and extend the UI through
// the slots (#bar-left, #bar-right, #extras, #settings-extra) and events returned by mountUI.
import { createScene } from './scene.js';

const NAMES = ['Focus', 'Short break', 'Long break'];
const LABELS = ['Deep work', 'Step away for a moment', 'You earned a long one'];
const ACCENT = [['#ff9a3c', '#ff4f5e'], ['#c6e86a', '#46d6a0'], ['#ff9f7a', '#d8579f']];
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const TEMPLATE = `
<div class="glass"></div>
<div class="aurora" aria-hidden="true"><i></i><i></i></div>
<div class="giant" aria-hidden="true"><span>Mandarinni&nbsp;Mandarinni&nbsp;</span><span>Mandarinni&nbsp;Mandarinni&nbsp;</span></div>
<canvas id="gl" aria-hidden="true"></canvas>
<div class="grain" aria-hidden="true"></div>
<header class="bar">
  <div class="slot" id="bar-left"><span class="brand">Mandarinni</span></div>
  <div class="spacer"></div>
  <div class="slot" id="bar-right">
    <button id="open-settings" class="icon" title="Durations"><svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="2.2"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4"/></svg></button>
  </div>
</header>

<main id="welcome" class="view">
  <h1 id="wordmark" aria-label="Mandarinni"></h1>
  <p class="tag">One quiet hour at a time.</p>
  <button id="begin" class="cta">Start focusing <kbd>↵</kbd></button>
  <p class="hint-start">Space pauses · S skips · R resets</p>
</main>

<main id="timer" class="view hidden">
  <nav class="phases glassy">
    <span class="slider"></span>
    <button data-phase="0" class="active">Focus</button>
    <button data-phase="1">Short break</button>
    <button data-phase="2">Long break</button>
  </nav>
  <div class="stage">
    <div id="time" class="time" aria-live="off"><span class="d"></span><span class="d"></span><span class="colon">:</span><span class="d"></span><span class="d"></span></div>
    <div id="label" class="label">Ready when you are</div>
  </div>
  <div class="dock">
    <div class="dots" id="dots"><i></i><i></i><i></i><i></i></div>
    <div class="controls">
      <button id="reset" class="round glassy" title="Reset (R)"><svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4"/></svg></button>
      <button id="toggle" class="play" title="Start / pause (Space)"><svg viewBox="0 0 24 24"><path id="ico" d="M8 5v14l11-7z"/></svg></button>
      <button id="skip" class="round glassy" title="Skip (S)"><svg viewBox="0 0 24 24"><path d="M6 5l9 7-9 7zM18 5v14"/></svg></button>
    </div>
    <p id="count" class="count">0 sessions today</p>
  </div>
  <section id="extras"></section>
</main>

<aside id="settings" class="sheet glassy" aria-hidden="true">
  <h2>Durations</h2>
  <div class="fields">
    <label><input id="d0" type="number" min="1" max="180"><span>Focus</span></label>
    <label><input id="d1" type="number" min="1" max="180"><span>Short</span></label>
    <label><input id="d2" type="number" min="1" max="180"><span>Long</span></label>
  </div>
  <div id="settings-extra"></div>
  <div class="row"><button id="cancel-settings" class="ghost">Cancel</button><button id="save-settings" class="cta small">Save</button></div>
</aside>`;

export function mountUI({ THREE, core, platform, getConfig, saveConfig }) {
  document.body.classList.add(platform);
  $('#root').innerHTML = TEMPLATE;
  $('#wordmark').innerHTML = [...'Mandarinni'].map((c, i) => `<span style="--i:${i}">${c}</span>`).join('');

  let scene = null;
  try { scene = createScene(THREE, $('#gl')); } catch (e) { console.warn('WebGL unavailable', e); document.body.classList.add('no-gl'); }
  const sc = (fn, ...a) => scene && scene[fn](...a);

  const listeners = {};
  const emit = (e, d) => (listeners[e] || []).forEach((f) => f(d));
  const timer = $('#timer');
  let st = null, stamp = 0, lastPhase = -1, lastStr = '', started = false;

  const digits = $$('#time .d');
  function setDigits(str) {
    [...str].forEach((ch, i) => {
      const d = digits[i];
      if (d.dataset.v === ch) return;
      const up = d.dataset.v !== undefined && ch < d.dataset.v; // counting down rolls upward
      d.dataset.v = ch;
      const old = d.lastElementChild, nb = document.createElement('b');
      nb.textContent = ch; nb.className = up ? 'in up' : 'in';
      d.appendChild(nb);
      if (old) { old.className = up ? 'out up' : 'out'; setTimeout(() => old.remove(), 600); }
    });
  }
  setDigits('2500');

  // begin(true) from the welcome button also starts the first session: one click to focus.
  function begin(start = true) {
    if (started) return; started = true;
    if (start) core.cmd('start');
    $('#welcome').classList.add('hidden'); timer.classList.remove('hidden');
    sc('setLayout', document.body.classList.contains('mini') ? 'mini' : 'timer');
    requestAnimationFrame(placeSlider);
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    emit('begin');
  }
  $('#begin').onclick = () => begin();
  $('#toggle').onclick = toggle;
  $('#reset').onclick = () => core.cmd('reset');
  $('#skip').onclick = () => core.cmd('skip');
  $$('.phases button').forEach((b) => (b.onclick = () => core.cmd('setPhase', +b.dataset.phase)));
  function toggle() { core.cmd(st && st.running ? 'pause' : 'start'); }

  addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea')) return;
    if (!started) { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); begin(); } return; }
    if (e.code === 'Space') { e.preventDefault(); toggle(); }
    else if (e.code === 'KeyR') core.cmd('reset');
    else if (e.code === 'KeyS') core.cmd('skip');
    else if (/^Digit[123]$/.test(e.code)) core.cmd('setPhase', +e.code.slice(-1) - 1);
    else if (e.code === 'Escape') closeSettings();
    emit('key', e);
  });
  // Name every icon button for screen readers (platforms add theirs right after mount).
  setTimeout(() => $$('button[title]').forEach((b) => b.setAttribute('aria-label', b.title)));
  addEventListener('pointermove', (e) => sc('pointer', (e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1));
  addEventListener('resize', placeSlider);

  function placeSlider() {
    const b = $('.phases button.active'), s = $('.slider');
    if (!b || !b.offsetWidth) return;
    s.style.width = b.offsetWidth + 'px';
    s.style.transform = `translateX(${b.offsetLeft - 4}px)`;
  }

  // Settings sheet
  const sheet = $('#settings');
  async function openSettings() {
    const cfg = await getConfig();
    cfg.durations.forEach((m, i) => ($('#d' + i).value = m));
    emit('settings-open', cfg);
    sheet.classList.add('open'); sheet.setAttribute('aria-hidden', 'false');
  }
  function closeSettings() { sheet.classList.remove('open'); sheet.setAttribute('aria-hidden', 'true'); }
  $('#open-settings').onclick = () => (sheet.classList.contains('open') ? closeSettings() : openSettings());
  $('#cancel-settings').onclick = closeSettings;
  $('#save-settings').onclick = async () => {
    const durations = [0, 1, 2].map((i) => Math.min(180, Math.max(1, Math.round(+$('#d' + i).value || 1))));
    const cfg = { durations };
    emit('settings-save', cfg);
    await saveConfig(cfg);
    closeSettings();
  };

  core.onTick((s) => {
    if (s.phase !== lastPhase) {
      lastPhase = s.phase;
      $$('.phases button').forEach((b, i) => b.classList.toggle('active', i === s.phase));
      document.documentElement.style.setProperty('--accent', ACCENT[s.phase][0]);
      document.documentElement.style.setProperty('--hot', ACCENT[s.phase][1]);
      sc('setPhase', s.phase);
      placeSlider();
    }
    if (s.changed && st) finished(s, st);
    st = s; stamp = performance.now();
    timer.classList.toggle('running', s.running);
    document.body.classList.toggle('running', s.running);
    sc('setRunning', s.running);
    $('#ico').setAttribute('d', s.running ? 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' : 'M8 5v14l11-7z');
    $('#label').textContent = s.running ? LABELS[s.phase] : s.remaining < s.total ? 'Paused' : 'Ready when you are';
    $$('#dots i').forEach((d, i) => d.classList.toggle('on', s.cycle === 0 && s.completed > 0 ? true : i < s.cycle));
    const n = s.today ?? s.completed;
    $('#count').textContent = `${n} ${n === 1 ? 'session' : 'sessions'} today`;
    emit('tick', s);
  });

  function finished(s, prev) {
    timer.classList.remove('flash'); void timer.offsetWidth; timer.classList.add('flash');
    sc('burst');
    const completedFocus = prev.phase === 0 && s.completed > prev.completed;
    emit('phase-end', { from: prev.phase, to: s.phase, completedFocus });
    if ('Notification' in window && Notification.permission === 'granted' && prev.remaining < 1500) {
      new Notification('Mandarinni', { body: s.phase === 0 ? 'Break is over. Time to focus.' : `${NAMES[s.phase]} time. Nice session.`, silent: false });
    }
  }

  (function frame() {
    if (st) {
      const left = Math.max(0, st.remaining - (st.running ? performance.now() - stamp : 0));
      sc('setProgress', 1 - left / st.total);
      const sec = Math.ceil(left / 1000);
      const str = String(Math.floor(sec / 60)).padStart(2, '0') + String(sec % 60).padStart(2, '0');
      if (str !== lastStr) {
        lastStr = str;
        setDigits(str.length > 4 ? str.slice(-4) : str);
        document.title = `${str.slice(0, -2)}:${str.slice(-2)} · Mandarinni`;
      }
    }
    requestAnimationFrame(frame);
  })();

  return {
    on(e, f) { (listeners[e] ||= []).push(f); },
    begin, toggle, placeSlider,
    setLayout: (name) => sc('setLayout', name),
    get state() { return st; },
    $, $$
  };
}
