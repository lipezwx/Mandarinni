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
<div class="rain" aria-hidden="true"></div>
<div class="vignette" aria-hidden="true"></div>
<div class="grain" aria-hidden="true"></div>
<header class="bar">
  <div class="slot" id="bar-left"><span class="brand">Mandarinni</span></div>
  <div class="spacer"></div>
  <div class="slot" id="bar-right">
    <button id="open-settings" class="icon" title="Durations"><svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="2.2"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4"/></svg></button>
  </div>
</header>

<main id="welcome" class="view">
  <svg id="hello" viewBox="0 0 1000 330" role="img" aria-label="Hello, welcome to Mandarinni">
    <defs>
      <linearGradient id="hello-grad" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#f6eee2"/><stop offset=".55" stop-color="#ffe0b8"/><stop offset="1" style="stop-color:var(--accent)"/></linearGradient>
      <mask id="hello-mask" maskUnits="userSpaceOnUse"><rect class="sweep" x="0" y="0" width="1000" height="330" fill="#fff"/></mask>
    </defs>
    <g mask="url(#hello-mask)"><text x="500" y="235" text-anchor="middle">hello</text></g>
  </svg>
  <p class="tag">Mandarinni · one quiet hour at a time</p>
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

<div id="scrim" class="scrim"></div>
<aside id="settings" class="sheet" role="dialog" aria-modal="true" aria-labelledby="set-title" aria-hidden="true">
  <div class="grab" aria-hidden="true"></div>
  <header class="sheet-head">
    <div><h2 id="set-title">Your <em>rhythm</em></h2><p id="cycle-sum" class="sum"></p></div>
    <button id="cancel-settings" class="icon close" title="Close"><svg viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8"/></svg></button>
  </header>
  <div class="presets" role="group" aria-label="Presets">
    <button class="preset" data-p="25,5,15"><b>Classic</b><span>25 · 5 · 15</span></button>
    <button class="preset" data-p="50,10,20"><b>Deep work</b><span>50 · 10 · 20</span></button>
    <button class="preset" data-p="15,3,10"><b>Sprint</b><span>15 · 3 · 10</span></button>
  </div>
  <div class="durs">
    <div class="dur" data-i="0" style="--c1:#ff9a3c;--c2:#ff4f5e"><i class="sw"></i><div class="nm"><b>Focus</b><small>Heads-down time</small></div>
      <div class="step"><button data-d="-5" aria-label="Five minutes less">−</button><output id="v0">25</output><button data-d="5" aria-label="Five minutes more">+</button></div></div>
    <div class="dur" data-i="1" style="--c1:#c6e86a;--c2:#46d6a0"><i class="sw"></i><div class="nm"><b>Short break</b><small>Stretch, sip, breathe</small></div>
      <div class="step"><button data-d="-1" aria-label="One minute less">−</button><output id="v1">5</output><button data-d="1" aria-label="One minute more">+</button></div></div>
    <div class="dur" data-i="2" style="--c1:#ff9f7a;--c2:#d8579f"><i class="sw"></i><div class="nm"><b>Long break</b><small>After every 4 focus sessions</small></div>
      <div class="step"><button data-d="-5" aria-label="Five minutes less">−</button><output id="v2">15</output><button data-d="5" aria-label="Five minutes more">+</button></div></div>
  </div>
  <div class="cycle-bar" id="cycle-bar" aria-hidden="true"></div>
  <div id="settings-extra"></div>
  <button id="save-settings" class="cta small wide">Save rhythm</button>
</aside>`;

export function mountUI({ THREE, core, platform, getConfig, saveConfig }) {
  document.body.classList.add(platform);
  $('#root').innerHTML = TEMPLATE;
  // Welcome greeting: writes "hello" in a handwritten script, then other languages, until you start.
  const HELLOS = ['hello', 'olá', 'hola', 'bonjour', 'ciao', 'hallo'];
  const helloSvg = $('#hello'), helloText = $('#hello text');
  let hi = 0, started = false;
  function writeHello() {
    if (started) return;
    helloText.textContent = HELLOS[hi++ % HELLOS.length];
    helloSvg.classList.remove('write', 'out'); void helloSvg.getBoundingClientRect();
    helloSvg.classList.add('write');
    setTimeout(() => { if (started) return; helloSvg.classList.add('out'); setTimeout(writeHello, 700); }, 3800);
  }
  (document.fonts ? document.fonts.load('250px Sacramento') : Promise.resolve()).finally(writeHello);

  let scene = null;
  try { scene = createScene(THREE, $('#gl')); } catch (e) { console.warn('WebGL unavailable', e); document.body.classList.add('no-gl'); }
  const sc = (fn, ...a) => scene && scene[fn](...a);

  const listeners = {};
  const emit = (e, d) => (listeners[e] || []).forEach((f) => f(d));
  listeners.lofi = [(on) => sc('setMusic', on)];
  const timer = $('#timer');
  let st = null, stamp = 0, lastPhase = -1, lastStr = '';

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
    if (document.body.classList.contains('sheet-open')) { if (e.code === 'Escape') closeSettings(); return; }
    if (e.code === 'Space') { e.preventDefault(); toggle(); }
    else if (e.code === 'KeyR') core.cmd('reset');
    else if (e.code === 'KeyS') core.cmd('skip');
    else if (/^Digit[123]$/.test(e.code)) core.cmd('setPhase', +e.code.slice(-1) - 1);
    else if (e.code === 'Escape') closeSettings();
    emit('key', e);
  });
  // Name every icon button for screen readers (platforms add theirs right after mount).
  setTimeout(() => $$('button[title]').forEach((b) => b.setAttribute('aria-label', b.title)));
  // Keep the mascot sitting on top of the digits whatever the window size or mode.
  const timeEl = $('#time');
  const anchor = () => { const r = timeEl.getBoundingClientRect(); if (r.height) sc('setAnchor', r.top + r.height * 0.16); };
  new ResizeObserver(anchor).observe(timeEl);
  addEventListener('resize', anchor);
  [300, 900, 1500].forEach((ms) => setTimeout(anchor, ms));
  setInterval(anchor, 1000); // one cheap measurement a second keeps it right after any transition
  timer.addEventListener('transitionend', anchor);

  // Clicking or tapping anywhere that isn't a control makes the mascot smile and squish.
  addEventListener('pointerdown', (e) => { if (!e.target.closest('button, input, a, .sheet, .lofi-card')) sc('react'); });
  addEventListener('pointermove', (e) => sc('pointer', (e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1));
  addEventListener('resize', placeSlider);

  function placeSlider() {
    const b = $('.phases button.active'), s = $('.slider');
    if (!b || !b.offsetWidth) return;
    s.style.width = b.offsetWidth + 'px';
    s.style.transform = `translateX(${b.offsetLeft - 4}px)`;
  }

  // Settings sheet: presets, steppers and a live preview of one full cycle
  const sheet = $('#settings');
  let vals = [25, 5, 15];
  const fmtH = (m) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ' ' + (m % 60) + 'm' : ''}` : `${m}m`);
  function renderDur() {
    vals.forEach((m, i) => ($('#v' + i).textContent = m));
    const total = vals[0] * 4 + vals[1] * 3 + vals[2];
    $('#cycle-sum').textContent = `One full cycle takes ${fmtH(total)}, with ${fmtH(vals[0] * 4)} of focus.`;
    const seq = [0, 1, 0, 1, 0, 1, 0, 2];
    $('#cycle-bar').innerHTML = seq.map((k) => `<i class="k${k}" style="flex:${vals[k]}"></i>`).join('');
    $$('.preset').forEach((b) => b.classList.toggle('on', b.dataset.p === vals.join(',')));
  }
  async function openSettings() {
    const cfg = await getConfig();
    vals = cfg.durations.slice(0, 3).map(Number);
    renderDur();
    emit('settings-open', cfg);
    sheet.classList.add('open'); document.body.classList.add('sheet-open'); sheet.setAttribute('aria-hidden', 'false');
    setTimeout(() => $('#save-settings').focus({ preventScroll: true }), 300);
  }
  function closeSettings() { sheet.classList.remove('open'); document.body.classList.remove('sheet-open'); sheet.setAttribute('aria-hidden', 'true'); }
  $('#open-settings').onclick = () => (sheet.classList.contains('open') ? closeSettings() : openSettings());
  $('#cancel-settings').onclick = closeSettings;
  $('#scrim').onclick = closeSettings;
  $$('.preset').forEach((b) => (b.onclick = () => { vals = b.dataset.p.split(',').map(Number); renderDur(); }));
  $$('.step button').forEach((b) => (b.onclick = () => {
    const i = +b.closest('.dur').dataset.i, d = +b.dataset.d;
    let v = vals[i] + d;
    if (Math.abs(d) === 5 && vals[i] % 5) v = d > 0 ? Math.ceil(vals[i] / 5) * 5 : Math.floor(vals[i] / 5) * 5;
    vals[i] = Math.min(180, Math.max(1, v));
    const o = $('#v' + i); o.classList.remove('bump'); void o.offsetWidth; o.classList.add('bump');
    renderDur();
  }));
  $('#save-settings').onclick = async () => {
    const cfg = { durations: vals.slice() };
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
    if (s.running && !(st && st.running)) sc('hop');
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
    emit,
    begin, toggle, placeSlider,
    setLayout: (name) => { sc('setLayout', name); setTimeout(() => { const r = $('#time').getBoundingClientRect(); if (r.height) sc('setAnchor', r.top + r.height * 0.16); }, 450); },
    get state() { return st; },
    $, $$
  };
}
