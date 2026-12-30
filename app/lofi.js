// Music: two buttons and one shared floating player, which can be minimized. Shared by the web and desktop apps.
// - Lofi: a random 24/7 YouTube live station; if one is offline or blocked it moves on to another.
// - VGM: chill video game music mixes from the sloppyboy channel, started at a random video of its
//   uploads playlist and played on shuffle, so new uploads are included without code changes.
const STATIONS = [
  { id: 'jfKfPfyJRdk', title: 'lofi hip hop radio, beats to relax/study to', by: 'Lofi Girl' },
  { id: '4xDzrJKXOOY', title: 'synthwave radio, beats to chill/game to', by: 'Lofi Girl' },
  { id: 'rUxyKA_-grg', title: 'lofi hip hop radio, beats to sleep/chill to', by: 'Lofi Girl' },
  { id: 'A_nRzRZQqv0', title: 'dark ambient radio, music to escape/dream to', by: 'Lofi Girl' },
  { id: '5yx6BWlEVcY', title: 'Chillhop Radio, jazzy and lofi hip hop beats', by: 'Chillhop Music' },
  { id: '7NOSDKb0HlU', title: 'lofi hip hop radio, chill beats', by: 'Chillhop Music' }
];

// sloppyboy (@sloppyboyradio): channel UCHI6G9v0uWK9h4YJ36ccgGQ, uploads playlist = "UU" + the rest of the ID
const VGM = { list: 'UUHI6G9v0uWK9h4YJ36ccgGQ', by: 'sloppyboy', title: 'video game music mix', size: 25 };

import { record } from './characters.js';
import { store } from './store.js';

let apiReady;
function loadApi() {
  apiReady ||= new Promise((resolve, reject) => {
    if (window.YT && window.YT.Player) return resolve(window.YT);
    window.onYouTubeIframeAPIReady = () => resolve(window.YT);
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { apiReady = null; reject(new Error('offline')); };
    document.head.appendChild(s);
  });
  return apiReady;
}

const svg = (d, box = 24) => `<svg viewBox="0 0 ${box} ${box}" aria-hidden="true">${d}</svg>`;
const ICONS = {
  phones: svg('<path d="M2.5 10V8a5.5 5.5 0 0 1 11 0v2"/><rect x="2" y="9.5" width="3" height="4.5" rx="1.2"/><rect x="11" y="9.5" width="3" height="4.5" rx="1.2"/>', 16),
  pad: svg('<rect x="1.5" y="4.5" width="13" height="7.5" rx="3.5"/><path d="M4.5 7v2.5M3.25 8.25h2.5"/><circle cx="10.5" cy="7.6" r=".6"/><circle cx="12" cy="9" r=".6"/>', 16),
  play: svg('<path d="M8.5 5.6c0-.9 1-1.5 1.8-1l9 6.2c.7.5.7 1.5 0 2l-9 6.2c-.8.5-1.8 0-1.8-1z"/>'),
  pause: svg('<rect x="6" y="5" width="4.2" height="14" rx="1.4"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.4"/>'),
  fold: svg('<path d="M6 9.5l6 6 6-6"/>'),
  close: svg('<path d="M7 7l10 10M17 7L7 17"/>'),
  shuffle: svg('<path d="M3.5 7.5h3c1.6 0 2.8.8 3.7 2.2l3.1 4.6c.9 1.4 2.1 2.2 3.7 2.2h3.5M3.5 16.5h3c1.6 0 2.8-.8 3.7-2.2M13.3 9.7c.9-1.4 2.1-2.2 3.7-2.2h3.5M18 5l2.5 2.5L18 10M18 14l2.5 2.5L18 19"/>'),
  sound: svg('<path d="M4.5 9.5v5h3.2l4.3 3.7V5.8L7.7 9.5zM15.5 9.3a4 4 0 0 1 0 5.4M18 7a7.3 7.3 0 0 1 0 10"/>'),
  muted: svg('<path d="M4.5 9.5v5h3.2l4.3 3.7V5.8L7.7 9.5zM16 10l4.5 4.5M20.5 10L16 14.5"/>')
};

export function mountLofi(ui, { slot = '#bar-right', toast = () => {}, onUnavailable } = {}) {
  const unavailable = (msg) => (onUnavailable ? onUnavailable() : toast(msg));
  const { $ } = ui, body = document.body;
  const eq = '<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>';
  $(slot).insertAdjacentHTML('afterbegin',
    `<button id="lofi" class="pill lofi-btn" title="Lofi radio (L)">${ICONS.phones}<span class="lbl">Lofi</span>${eq}</button>` +
    `<button id="vgm" class="pill lofi-btn" title="Video game music from sloppyboy (V)">${ICONS.pad}<span class="lbl">VGM</span>${eq}</button>`);
  $('#root').insertAdjacentHTML('beforeend', `
    <section id="player" class="player" aria-label="Music player">
      <div class="pl-kind"><span id="pl-kind"></span><em id="pl-live">LIVE</em></div>
      <div class="pl-disc" aria-hidden="true"><span id="pl-record">${record(ui.character)}</span></div>
      <div class="pl-screen"><div id="lofi-player"></div></div>
      <div class="pl-meta" id="pl-meta"><div class="pl-title" id="pl-title"><span></span></div><div class="pl-by"><span id="pl-by"></span><span class="pl-where" id="pl-where"></span></div></div>
      <button id="pl-play" class="pl-play"></button>
      <button id="lofi-next" class="pl-btn pl-next">${ICONS.shuffle}</button>
      <div class="pl-vol"><button id="pl-mute" class="pl-btn"></button><input id="pl-volume" type="range" min="0" max="100" step="1" aria-label="Volume"></div>
      <button id="pl-size" class="pl-btn pl-size">${ICONS.fold}</button>
      <button id="lofi-stop" class="pl-btn pl-stop">${ICONS.close}</button>
    </section>`);
  const name = (el, text) => { el.title = text; el.setAttribute('aria-label', text); };
  name($('#lofi-stop'), 'Stop the music');

  let player = null, current = null, mode = null, tries = 0, YT = null;
  const btns = { lofi: $('#lofi'), vgm: $('#vgm') };
  const rnd = (n) => Math.floor(Math.random() * n);

  function pick() {
    const pool = STATIONS.filter((s) => s !== current);
    return pool[rnd(pool.length)];
  }

  // ---------- What is playing, and by whom. A long title scrolls gently to its end and back.
  const title = $('#pl-title'), titleText = title.firstElementChild;
  function credits(text, by) {
    titleText.textContent = title.title = text;
    $('#pl-by').textContent = by; $('#pl-where').textContent = mode === 'vgm' ? ' · on YouTube' : ' · live on YouTube';
    fitTitle();
  }
  function fitTitle() {
    title.classList.remove('roll');
    const over = titleText.offsetWidth - (title.clientWidth - 12); // 12: its left padding
    if (over < 4) return;
    title.style.setProperty('--by', `${-over - 14}px`); title.style.setProperty('--time', `${(over / 22 + 5).toFixed(1)}s`);
    title.classList.add('roll');
  }
  new ResizeObserver(fitTitle).observe(title);

  function setMode(m) {
    mode = m;
    for (const k in btns) { btns[k].classList.toggle('on', k === m); btns[k].setAttribute('aria-pressed', k === m); }
    body.classList.toggle('lofi', !!m);
    body.classList.toggle('vgm', m === 'vgm');
    if (!m) return;
    $('#pl-kind').textContent = m === 'vgm' ? 'Video game music' : 'Lofi radio';
    $('#pl-live').hidden = m === 'vgm';
    name($('#lofi-next'), m === 'vgm' ? 'Another mix' : 'Another station');
  }
  function waiting() { body.classList.remove('lofi-loading'); setPaused(true); ui.emit('beat', false); }
  function setPaused(p) {
    body.classList.toggle('lofi-paused', p);
    $('#pl-play').innerHTML = p ? ICONS.play : ICONS.pause; name($('#pl-play'), p ? 'Play music' : 'Pause music');
  }

  // ---------- Two sizes. The choice is remembered; short phone screens start with the small one.
  let mini = store.get('player-mini', innerWidth < 1080 && innerHeight < 700);
  function setMini(on, remember = true) {
    mini = on; if (remember) store.set('player-mini', on);
    body.classList.toggle('pl-mini', on);
    name($('#pl-size'), on ? 'Show the full player' : 'Minimize the player'); $('#pl-size').setAttribute('aria-expanded', !on);
    if (mode) ui.refit(); // the timer and the mascot make room for the player on narrow screens
  }
  $('#pl-size').onclick = () => setMini(!mini);
  $('#pl-meta').onclick = () => mini && setMini(false);

  // ---------- Volume
  let volume = Math.min(100, Math.max(0, Number(store.get('volume', 70)))); if (Number.isNaN(volume)) volume = 70;
  let before = volume || 70;
  function setVolume(v, remember = true) {
    volume = v; if (v) before = v; if (remember) store.set('volume', v);
    const bar = $('#pl-volume'); bar.value = v; bar.style.setProperty('--v', v + '%');
    $('#pl-mute').innerHTML = v ? ICONS.sound : ICONS.muted; name($('#pl-mute'), v ? 'Mute' : 'Unmute');
    try { player?.setVolume(v); if (v) player?.unMute(); } catch {}
  }
  $('#pl-volume').oninput = (e) => setVolume(+e.target.value);
  $('#pl-mute').onclick = () => setVolume(volume ? 0 : before);

  function startVgm(p) {
    p.loadPlaylist({ list: VGM.list, listType: 'playlist', index: rnd(VGM.size) });
    setTimeout(() => { try { p.setShuffle(true); p.setLoop(true); } catch {} }, 1500);
  }

  async function play(m = 'lofi', station) {
    const was = mode;
    setMode(m); setPaused(false);
    body.classList.add('lofi-loading');
    if (m === 'lofi') { current = station || pick(); credits(current.title, current.by); }
    else credits(VGM.title, VGM.by);
    if (!was) { ui.emit('lofi', true); ui.refit(); }
    try { YT = await loadApi(); } catch { stop(); unavailable('Music needs an internet connection'); return; }
    if (mode !== m) return;
    if (player) { m === 'lofi' ? player.loadVideoById(current.id) : startVgm(player); return; }
    player = new YT.Player('lofi-player', {
      ...(m === 'lofi' ? { videoId: current.id } : {}), width: 356, height: 200,
      host: 'https://www.youtube-nocookie.com',
      playerVars: { autoplay: 1, controls: 0, disablekb: 1, modestbranding: 1, playsinline: 1, rel: 0, ...(location.protocol.startsWith('http') ? { origin: location.origin } : {}) },
      events: {
        onReady: (e) => { e.target.setVolume(volume); if (!mode) return; if (mode === 'vgm') startVgm(e.target); else e.target.playVideo(); },
        onStateChange: (e) => {
          if (!mode) return;
          if (e.data === YT.PlayerState.PLAYING) {
            tries = 0;
            body.classList.remove('lofi-loading'); setPaused(false); ui.emit('beat', true);
            const d = e.target.getVideoData?.() || {};
            if (d.title) credits(d.title, d.author || (mode === 'vgm' ? VGM.by : current.by));
          } else if (e.data === YT.PlayerState.PAUSED) waiting();
        },
        onAutoplayBlocked: () => mode && waiting(), // some browsers want one more click before sound: show the play button
        onError: () => { // offline stream, removed video or embedding blocked: move on
          if (++tries > 6) { stop(); unavailable('No music is reachable right now'); return; }
          if (mode === 'vgm') { try { player.nextVideo(); } catch { startVgm(player); } } else play('lofi', pick());
        }
      }
    });
  }
  function stop() {
    if (!mode) return;
    setMode(null);
    body.classList.remove('lofi-loading', 'lofi-paused');
    try { player?.stopVideo(); } catch {}
    ui.emit('lofi', false); ui.refit();
  }
  const toggle = (m = 'lofi') => (mode === m ? stop() : play(m));

  btns.lofi.onclick = () => toggle('lofi');
  btns.vgm.onclick = () => toggle('vgm');
  $('#pl-play').onclick = () => { try { player.getPlayerState() === YT.PlayerState.PLAYING ? player.pauseVideo() : player.playVideo(); } catch {} };
  // Shuffle: another live station for lofi, a random other mix for VGM
  $('#lofi-next').onclick = () => {
    if (mode === 'vgm' && player) { try { player.playVideoAt(rnd(player.getPlaylist()?.length || VGM.size)); } catch { player.nextVideo(); } }
    else play('lofi', pick());
  };
  $('#lofi-stop').onclick = stop;
  ui.on('key', (e) => { if (e.code === 'KeyL') toggle('lofi'); else if (e.code === 'KeyV') toggle('vgm'); });
  ui.on('character', (id) => ($('#pl-record').innerHTML = record(id)));
  setMini(mini, false); setVolume(volume, false); setPaused(false);
  return { play, stop, toggle, get playing() { return !!mode; }, get mode() { return mode; } };
}
