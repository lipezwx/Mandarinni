// Desktop renderer: shared UI + window controls, mini orb, login item, weekly stats.
import * as THREE from '../node_modules/three/build/three.module.min.js';
import { mountUI } from '../app/ui.js';
import { mountLofi } from '../app/lofi.js';
import { mountUsers } from '../app/users.js';

const api = window.mandarinni;
const ui = mountUI({
  THREE, core: api, platform: 'desktop',
  getConfig: () => api.cmd('getConfig'),
  saveConfig: (cfg) => api.cmd('saveConfig', cfg)
});
const { $ } = ui;
const icon = (id, title, path, cls = '') => `<button id="${id}" class="icon ${cls}" title="${title}"><svg viewBox="0 0 16 16">${path}</svg></button>`;

$('#bar-right').insertAdjacentHTML('beforeend',
  icon('mini', 'Mini orb (Ctrl/Cmd+Alt+M)', '<circle cx="8" cy="8" r="5"/><circle cx="8" cy="8" r="1.6"/>') +
  icon('min', 'Minimize', '<path d="M3 8h10"/>') +
  icon('close', 'Quit', '<path d="M4 4l8 8M12 4l-8 8"/>'));

$('#mini').onclick = () => api.cmd('mini', true);
$('#min').onclick = () => api.cmd('minimize');
$('#close').onclick = () => api.cmd('close');

// Mini orb: only fruit, halo and time. Double-click to expand again.
api.onMode((m) => {
  const on = m === 'mini';
  document.body.classList.toggle('mini', on);
  if (on) ui.begin(false);
  ui.setLayout(on ? 'mini' : 'timer');
  setTimeout(ui.placeSlider, 400);
});
addEventListener('dblclick', () => { if (document.body.classList.contains('mini')) api.cmd('mini', false); });
ui.on('key', (e) => { if (e.code === 'KeyM') api.cmd('mini'); });

// Music (Lofi and VGM), also reachable from the tray and Ctrl/Cmd+Alt+L / +V
const lofi = mountLofi(ui, { slot: '#bar-right' });
api.onCommand?.((c) => { if (c === 'lofi' || c === 'vgm') lofi.toggle(c); else if (c === 'stop') lofi.stop(); });
ui.on('lofi', (on) => api.cmd('lofiState', on));

// How many people are here (web and desktop together), in settings
mountUsers(ui, { url: 'https://mandarinni.vercel.app/api/users/' });

// Extra settings: launch at login + a 7-day bar chart from the stats file.
ui.on('settings-open', (cfg) => {
  const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d; });
  const vals = days.map((d) => cfg.history?.[d.toISOString().slice(0, 10)] || 0), max = Math.max(4, ...vals);
  $('#settings-extra').innerHTML = `
    <label class="switch">Keep on top<input id="ontop" type="checkbox" ${cfg.onTop !== false ? 'checked' : ''}></label>
    ${cfg.canAutostart === false ? '' : `<label class="switch">Launch at login<input id="login" type="checkbox" ${cfg.openAtLogin ? 'checked' : ''}></label>`}
    <div class="week">${vals.map((v, i) => `<div><i style="--h:${v / max}"><b>${v || ''}</b></i><span>${'SMTWTFS'[days[i].getDay()]}</span></div>`).join('')}</div>
    <p class="hint">Shortcuts from any app: Ctrl/Cmd+Alt+Space start or pause, +M mini, +K skip, +L lofi, +V VGM</p>`;
});
ui.on('settings-save', (cfg) => { cfg.openAtLogin = $('#login')?.checked; cfg.onTop = $('#ontop')?.checked; });
