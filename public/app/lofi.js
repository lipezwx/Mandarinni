// Music: two buttons, one shared floating player with scrolling credits. Shared by the web and desktop apps.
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

export function mountLofi(ui, { slot = '#bar-right', toast = () => {}, onUnavailable } = {}) {
  const unavailable = (msg) => (onUnavailable ? onUnavailable() : toast(msg));
  const { $ } = ui;
  const phones = '<svg viewBox="0 0 16 16"><path d="M2.5 10V8a5.5 5.5 0 0 1 11 0v2"/><rect x="2" y="9.5" width="3" height="4.5" rx="1.2"/><rect x="11" y="9.5" width="3" height="4.5" rx="1.2"/></svg>';
  const pad = '<svg viewBox="0 0 16 16"><rect x="1.5" y="4.5" width="13" height="7.5" rx="3.5"/><path d="M4.5 7v2.5M3.25 8.25h2.5"/><circle cx="10.5" cy="7.6" r=".6"/><circle cx="12" cy="9" r=".6"/></svg>';
  const eq = '<span class="eq"><i></i><i></i><i></i></span>';
  $(slot).insertAdjacentHTML('afterbegin',
    `<button id="lofi" class="pill lofi-btn" title="Lofi radio (L)">${phones}<span class="lbl">Lofi</span>${eq}</button>` +
    `<button id="vgm" class="pill lofi-btn" title="Video game music from sloppyboy (V)">${pad}<span class="lbl">VGM</span>${eq}</button>`);
  document.getElementById('root').insertAdjacentHTML('beforeend', `
    <div id="lofi-card" class="lofi-card glassy" aria-hidden="true">
      <div class="lofi-frame"><div id="lofi-player"></div></div>
      <div class="lofi-meta"><b id="lofi-title">Tuning in…</b><span><i class="vinyl" aria-hidden="true"></i><span id="lofi-by"></span></span></div>
      <div class="lofi-actions">
        <button id="lofi-next" class="chip" title="Something else">Shuffle</button>
        <button id="lofi-stop" class="chip ghosty" title="Stop">Stop</button>
      </div>
    </div>
    <div id="lofi-credits" class="credits" aria-live="polite"><div class="track"><span id="lofi-line"></span><span id="lofi-line2" aria-hidden="true"></span></div></div>`);

  let player = null, current = null, mode = null, tries = 0, YT = null;
  const btns = { lofi: $('#lofi'), vgm: $('#vgm') };
  const rnd = (n) => Math.floor(Math.random() * n);

  function pick() {
    const pool = STATIONS.filter((s) => s !== current);
    return pool[rnd(pool.length)];
  }
  function credits(title, by) {
    $('#lofi-title').textContent = title;
    $('#lofi-by').textContent = by;
    const where = mode === 'vgm' ? 'on YouTube' : 'live on YouTube';
    const key = mode === 'vgm' ? 'V' : 'L';
    const line = `♪ Now playing  ·  ${title}  ·  by ${by}  ·  ${where}  ·  music belongs to its artists  ·  press ${key} to switch it off  ·  `;
    $('#lofi-line').textContent = line; $('#lofi-line2').textContent = line;
  }
  function setMode(m) {
    mode = m;
    for (const k in btns) btns[k].classList.toggle('on', k === m);
    document.body.classList.toggle('lofi', !!m);
    document.body.classList.toggle('vgm', m === 'vgm');
  }
  function startVgm(p) {
    p.loadPlaylist({ list: VGM.list, listType: 'playlist', index: rnd(VGM.size) });
    setTimeout(() => { try { p.setShuffle(true); p.setLoop(true); } catch {} }, 1500);
  }

  async function play(m = 'lofi', station) {
    const was = mode;
    setMode(m);
    document.body.classList.add('lofi-loading');
    if (m === 'lofi') { current = station || pick(); credits(current.title, current.by); }
    else credits(VGM.title, VGM.by);
    if (!was) ui.emit('lofi', true);
    try { YT = await loadApi(); } catch { stop(); unavailable('Music needs an internet connection'); return; }
    if (mode !== m) return;
    if (player) { m === 'lofi' ? player.loadVideoById(current.id) : startVgm(player); return; }
    player = new YT.Player('lofi-player', {
      ...(m === 'lofi' ? { videoId: current.id } : {}), width: 320, height: 180,
      host: 'https://www.youtube-nocookie.com',
      playerVars: { autoplay: 1, controls: 0, disablekb: 1, modestbranding: 1, playsinline: 1, rel: 0, ...(location.protocol.startsWith('http') ? { origin: location.origin } : {}) },
      events: {
        onReady: (e) => { e.target.setVolume(70); if (mode === 'vgm') startVgm(e.target); else e.target.playVideo(); },
        onStateChange: (e) => {
          if (e.data === YT.PlayerState.PLAYING) {
            tries = 0;
            document.body.classList.remove('lofi-loading');
            const d = e.target.getVideoData?.() || {};
            if (d.title) credits(d.title, d.author || (mode === 'vgm' ? VGM.by : current.by));
          }
        },
        onError: () => { // offline stream, removed video or embedding blocked: move on
          if (++tries > 6) { stop(); unavailable('No music is reachable right now'); return; }
          if (mode === 'vgm') { try { player.nextVideo(); } catch { startVgm(player); } } else play('lofi', pick());
        }
      }
    });
  }
  function stop() {
    setMode(null);
    document.body.classList.remove('lofi-loading');
    try { player?.stopVideo(); } catch {}
    ui.emit('lofi', false);
  }
  const toggle = (m = 'lofi') => (mode === m ? stop() : play(m));

  btns.lofi.onclick = () => toggle('lofi');
  btns.vgm.onclick = () => toggle('vgm');
  // Shuffle: another live station for lofi, a random other mix for VGM
  $('#lofi-next').onclick = () => {
    if (mode === 'vgm' && player) { try { player.playVideoAt(rnd(player.getPlaylist()?.length || VGM.size)); } catch { player.nextVideo(); } }
    else play('lofi', pick());
  };
  $('#lofi-stop').onclick = stop;
  ui.on('key', (e) => { if (e.code === 'KeyL') toggle('lofi'); else if (e.code === 'KeyV') toggle('vgm'); });
  return { play, stop, toggle, get playing() { return !!mode; }, get mode() { return mode; } };
}
