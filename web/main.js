// Mandarinni for the web: JS core + browser-only features
// (ambient sound, session intentions with history, fullscreen, shareable durations, offline PWA).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
import { Core } from '../app/core.js';
import { mountUI } from '../app/ui.js';
import { mountLofi } from '../app/lofi.js';

const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('mandarinni:' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('mandarinni:' + k, JSON.stringify(v)); } catch {} }
};
const today = () => new Date().toISOString().slice(0, 10);

// Durations: ?f=50&s=10&l=20 in the URL wins over saved settings, so a setup can be shared as a link.
const q = new URLSearchParams(location.search);
let durations = store.get('durations', [25, 5, 15]);
if (q.has('f')) durations = [q.get('f'), q.get('s') || durations[1], q.get('l') || durations[2]].map((n) => Math.min(180, Math.max(1, +n || 1)));

const core = new Core();
core.configure(...durations);
const history = store.get('history', {}); // { 'YYYY-MM-DD': [{ t, task }] }

const adapter = {
  cmd: async (name, ...a) => core[name]?.(...a),
  onTick(fn) {
    const push = () => { const s = core.getState(); s.today = (history[today()] || []).length; fn(s); };
    push(); setInterval(push, 250);
  }
};

const ui = mountUI({
  THREE, core: adapter, platform: 'web',
  getConfig: async () => ({ durations }),
  saveConfig: async (cfg) => {
    durations = cfg.durations; store.set('durations', durations); core.configure(...durations);
    const u = new URL(location.href); u.searchParams.set('f', durations[0]); u.searchParams.set('s', durations[1]); u.searchParams.set('l', durations[2]);
    window.history.replaceState(null, '', u);
  }
});
const { $ } = ui;

// ---------- Bar buttons
const icon = (id, title, path) => `<button id="${id}" class="icon" title="${title}"><svg viewBox="0 0 16 16">${path}</svg></button>`;
$('#bar-right').insertAdjacentHTML('afterbegin',
  icon('sound', 'Ambient sound (A)', '<path d="M2.5 6v4h2.5l3.5 3V3L5 6z"/><path class="w" d="M11 5.5a3.5 3.5 0 0 1 0 5M12.8 3.6a6 6 0 0 1 0 8.8"/>') +
  icon('share', 'Copy link with these durations', '<path d="M6.5 9.5l3-3M7 4.5l1.3-1.3a2.6 2.6 0 0 1 3.7 3.7L10.7 8M9 11.5l-1.3 1.3a2.6 2.6 0 0 1-3.7-3.7L5.3 8"/>') +
  icon('full', 'Fullscreen focus (F)', '<path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10"/>'));

$('#full').onclick = toggleFull;
function toggleFull() { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); }
document.addEventListener('fullscreenchange', () => { $('#full').classList.toggle('on', !!document.fullscreenElement); setTimeout(ui.placeSlider, 300); });

$('#share').onclick = async () => {
  const u = new URL(location.href); u.search = `?f=${durations[0]}&s=${durations[1]}&l=${durations[2]}`;
  try { await navigator.clipboard.writeText(u.href); toast('Link copied with your durations'); } catch { toast(u.href); }
};

// ---------- Ambient sound, generated live with Web Audio (no audio files)
const MODES = ['off', 'rain', 'brown', 'cafe'];
const MODE_NAME = { off: 'Sound off', rain: 'Soft rain', brown: 'Brown noise', cafe: 'Warm hum' };
let actx, gain, src, mode = 'off';
function noiseBuffer(ctx, kind) {
  const len = ctx.sampleRate * 4, buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c); let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'rain') d[i] = w * 0.35 + (Math.random() < 0.0006 ? (Math.random() - 0.5) * 3 : 0);
      else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    }
  }
  return buf;
}
function setSound(m) {
  mode = m; store.set('sound', m);
  $('#sound').classList.toggle('on', m !== 'off');
  if (src) { const old = src; gain.gain.setTargetAtTime(0, actx.currentTime, 0.3); setTimeout(() => old.stop(), 1200); src = null; }
  if (m === 'off') return;
  actx ||= new AudioContext();
  actx.resume();
  gain = actx.createGain(); gain.gain.value = 0; gain.connect(actx.destination);
  const filter = actx.createBiquadFilter();
  filter.type = m === 'rain' ? 'highpass' : 'lowpass';
  filter.frequency.value = m === 'rain' ? 700 : m === 'cafe' ? 380 : 900;
  src = actx.createBufferSource(); src.buffer = noiseBuffer(actx, m === 'rain' ? 'rain' : 'brown'); src.loop = true;
  src.connect(filter).connect(gain); src.start();
  gain.gain.setTargetAtTime(m === 'rain' ? 0.18 : 0.32, actx.currentTime, 0.6);
}
$('#sound').onclick = () => { if (document.body.classList.contains('lofi')) $('#lofi-stop').click(); setSound(MODES[(MODES.indexOf(mode) + 1) % MODES.length]); toast(MODE_NAME[mode]); };

// ---------- Intention for the current focus + today's log
$('#extras').innerHTML = `
  <div class="intent glassy">
    <input id="task" type="text" maxlength="80" placeholder="What is this session for?" autocomplete="off">
    <button id="log-btn" class="icon" title="Today's sessions"><svg viewBox="0 0 16 16"><path d="M3 4h10M3 8h10M3 12h6"/></svg></button>
  </div>
  <ol id="log" class="log glassy"></ol>`;
const task = $('#task');
task.value = store.get('task', '');
task.oninput = () => store.set('task', task.value);
task.onkeydown = (e) => { if (e.key === 'Enter') { task.blur(); adapter.cmd('start'); } };
$('#log-btn').onclick = () => { renderLog(); $('#log').classList.toggle('open'); };
function renderLog() {
  const list = history[today()] || [];
  const streak = (() => { let n = 0; const d = new Date(); for (;;) { if (!(history[d.toISOString().slice(0, 10)] || []).length) return n; n++; d.setDate(d.getDate() - 1); } })();
  $('#log').innerHTML = `<li class="head"><b>${list.length}</b> today · <b>${streak}</b>-day streak</li>` +
    (list.length ? list.slice().reverse().map((e) => `<li><time>${e.t}</time>${esc(e.task || 'Untitled focus')}</li>`).join('') : '<li class="empty">Finished sessions appear here.</li>');
}
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

ui.on('phase-end', ({ completedFocus }) => {
  if (!completedFocus) return;
  (history[today()] ||= []).push({ t: new Date().toTimeString().slice(0, 5), task: task.value.trim() });
  store.set('history', history); renderLog(); chime();
});
function chime() {
  actx ||= new AudioContext();
  [0, 0.18, 0.36].forEach((d, i) => {
    const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + d;
    o.frequency.value = [660, 880, 1320][i]; o.type = 'sine';
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 1.3);
  });
}

ui.on('key', (e) => {
  if (e.code === 'KeyF') toggleFull();
  else if (e.code === 'KeyA') $('#sound').click();
});
ui.on('begin', () => { const m = store.get('sound', 'off'); if (m !== 'off') setSound(m); });

function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast glassy'; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.classList.add('gone'), 1800); setTimeout(() => t.remove(), 2400);
}

// Lofi radio (stops the generated ambient sound so the two never overlap)
mountLofi(ui, { toast });
ui.on('lofi', (playing) => { if (playing && mode !== 'off') setSound('off'); });

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
