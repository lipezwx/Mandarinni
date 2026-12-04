// Lofi radio: picks a random 24/7 YouTube live station, plays it in a small floating player
// and scrolls the credits along the bottom of the window. Shared by the web and desktop apps.
// If a station is offline or blocked, it quietly moves on to another one.
const STATIONS = [
  { id: 'jfKfPfyJRdk', title: 'lofi hip hop radio, beats to relax/study to', by: 'Lofi Girl' },
  { id: '4xDzrJKXOOY', title: 'synthwave radio, beats to chill/game to', by: 'Lofi Girl' },
  { id: 'rUxyKA_-grg', title: 'lofi hip hop radio, beats to sleep/chill to', by: 'Lofi Girl' },
  { id: 'A_nRzRZQqv0', title: 'dark ambient radio, music to escape/dream to', by: 'Lofi Girl' },
  { id: '5yx6BWlEVcY', title: 'Chillhop Radio, jazzy and lofi hip hop beats', by: 'Chillhop Music' },
  { id: '7NOSDKb0HlU', title: 'lofi hip hop radio, chill beats', by: 'Chillhop Music' }
];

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
  $(slot).insertAdjacentHTML('afterbegin', `<button id="lofi" class="pill lofi-btn" title="Lofi radio (L)"><svg viewBox="0 0 16 16"><path d="M2.5 10V8a5.5 5.5 0 0 1 11 0v2"/><rect x="2" y="9.5" width="3" height="4.5" rx="1.2"/><rect x="11" y="9.5" width="3" height="4.5" rx="1.2"/></svg><span class="lbl">Lofi</span><span class="eq"><i></i><i></i><i></i></span></button>`);
  document.getElementById('root').insertAdjacentHTML('beforeend', `
    <div id="lofi-card" class="lofi-card glassy" aria-hidden="true">
      <div class="lofi-frame"><div id="lofi-player"></div></div>
      <div class="lofi-meta"><b id="lofi-title">Tuning in…</b><span><i class="vinyl" aria-hidden="true"></i><span id="lofi-by"></span></span></div>
      <div class="lofi-actions">
        <button id="lofi-next" class="chip" title="Another station">Shuffle</button>
        <button id="lofi-stop" class="chip ghosty" title="Stop">Stop</button>
      </div>
    </div>
    <div id="lofi-credits" class="credits" aria-live="polite"><div class="track"><span id="lofi-line"></span><span id="lofi-line2" aria-hidden="true"></span></div></div>`);

  let player = null, current = null, on = false, tries = 0;
  const btn = $('#lofi');

  function pick() {
    const pool = STATIONS.filter((s) => s !== current);
    return pool[Math.floor(Math.random() * pool.length)];
  }
  function credits(title, by) {
    $('#lofi-title').textContent = title;
    $('#lofi-by').textContent = by;
    const line = `♪ Now playing  ·  ${title}  ·  by ${by}  ·  live on YouTube  ·  music belongs to its artists  ·  press L to switch it off  ·  `;
    $('#lofi-line').textContent = line; $('#lofi-line2').textContent = line;
  }

  async function play(station = pick()) {
    current = station; on = true;
    document.body.classList.add('lofi', 'lofi-loading');
    btn.classList.add('on');
    credits(station.title, station.by);
    ui.emit('lofi', true);
    let YT;
    try { YT = await loadApi(); } catch { stop(); unavailable('Lofi radio needs an internet connection'); return; }
    if (!on) return;
    if (player) { player.loadVideoById(station.id); return; }
    player = new YT.Player('lofi-player', {
      videoId: station.id, width: 320, height: 180,
      host: 'https://www.youtube-nocookie.com',
      playerVars: { autoplay: 1, controls: 0, disablekb: 1, modestbranding: 1, playsinline: 1, rel: 0, ...(location.protocol.startsWith('http') ? { origin: location.origin } : {}) },
      events: {
        onReady: (e) => { e.target.setVolume(70); e.target.playVideo(); },
        onStateChange: (e) => {
          if (e.data === YT.PlayerState.PLAYING) {
            tries = 0;
            document.body.classList.remove('lofi-loading');
            const d = e.target.getVideoData?.() || {};
            if (d.title) credits(d.title, d.author || current.by);
          }
        },
        onError: () => { // offline stream, removed video or embedding blocked: try another station
          if (++tries > STATIONS.length) { stop(); unavailable('No lofi station is reachable right now'); return; }
          play(pick());
        }
      }
    });
  }
  function stop() {
    on = false;
    document.body.classList.remove('lofi', 'lofi-loading');
    btn.classList.remove('on');
    try { player?.stopVideo(); } catch {}
    ui.emit('lofi', false);
  }
  const toggle = () => (on ? stop() : play());

  btn.onclick = toggle;
  $('#lofi-next').onclick = () => play(pick());
  $('#lofi-stop').onclick = stop;
  ui.on('key', (e) => { if (e.code === 'KeyL') toggle(); });
  return { play, stop, toggle, get playing() { return on; } };
}
