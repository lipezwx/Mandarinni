// How many people use Mandarinni, at the end of settings: here now, and all time.
// To count a person once, each browser (or desktop app) makes up a random ID and sends only that: when you first
// touch the app, every two minutes while it is open, and when you close it. No name, no account, nothing about
// what you do. Browsers that ask not to be tracked are not counted, but still see the numbers.
// The counting is in api/users.mjs. If it can't be reached (offline, or not set up), the line stays hidden.
import { store } from './store.js';

const BEAT = 2 * 60 * 1000;   // tell the server we are still here this often
const REFRESH = 10 * 1000;    // new numbers this often, only while settings is open

function visitorId() {
  let id = store.get('visitor');
  if (!id) {
    const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    id = [...b].map((x, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + x.toString(16).padStart(2, '0')).join('');
    store.set('visitor', id);
    if (store.get('visitor') !== id) return null; // nothing is remembered here: we would count as someone new on every visit
  }
  return id;
}

export function mountUsers(ui, { url = '/api/users/', count = true } = {}) {
  const { $ } = ui;
  const id = count && !navigator.globalPrivacyControl && navigator.doNotTrack !== '1' ? visitorId() : null;
  let here = false, last = 0, misses = 0;
  // Sent as plain text, so the desktop app can do it from its own origin without an extra round trip. If nobody is
  // counting (not set up, or failing three times in a row), stop until the next visit. Being offline doesn't matter.
  async function send(event) {
    last = Date.now();
    try {
      const { status } = await fetch(url, { method: 'POST', body: JSON.stringify({ id, event }), keepalive: true });
      misses = status === 204 ? 0 : status === 503 ? misses + 1 : 3;
      if (misses >= 3) here = false;
    } catch {}
  }
  function arrive() { if (!id || here) return; here = true; send('hello'); }
  function leave() { if (!here) return; here = false; navigator.sendBeacon?.(url, JSON.stringify({ id, event: 'bye' })); }
  for (const e of ['pointermove', 'pointerdown', 'keydown']) addEventListener(e, arrive, { once: true, passive: true });
  setInterval(() => here && send('beat'), BEAT);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && here && Date.now() - last > BEAT) send('beat'); }); // back from sleep
  addEventListener('pagehide', leave);
  addEventListener('pageshow', (e) => e.persisted && arrive());

  // ---------- The two numbers
  $('#save-settings').insertAdjacentHTML('afterend', `<p id="users" class="users" title="Counted with a random number per browser, nothing else" hidden>
    <span><i aria-hidden="true"></i><b id="users-now"></b> online now</span><span><b id="users-all"></b> all time</span></p>`);
  const line = $('#users'), shown = { now: 0, all: 0 };
  function roll(key, to) { // count up (or down) to the new number
    const el = $('#users-' + key), from = shown[key], t0 = performance.now(), ms = Math.abs(to - from) > 1 ? 700 : 0;
    shown[key] = to;
    (function step(t) {
      if (shown[key] !== to) return;
      const u = ms ? Math.min(1, Math.max(0, (t - t0) / ms)) : 1;
      el.textContent = Math.round(from + (to - from) * (1 - (1 - u) ** 3)).toLocaleString();
      if (u < 1) requestAnimationFrame(step);
    })(t0);
  }
  async function refresh() {
    try {
      const r = await fetch(url), { now, total } = r.ok ? await r.json() : {};
      if (!Number.isFinite(now) || !Number.isFinite(total)) throw 0;
      line.hidden = false; roll('now', Math.max(now, here ? 1 : 0)); roll('all', Math.max(total, now, here ? 1 : 0));
    } catch { line.hidden = true; }
  }
  let timer;
  ui.on('settings-open', () => { refresh(); clearInterval(timer); timer = setInterval(refresh, REFRESH); });
  ui.on('settings-close', () => clearInterval(timer));
}
