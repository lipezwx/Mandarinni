const $ = (s) => document.querySelector(s);
const NAMES = ['Focus', 'Short break', 'Long break'];
const LABELS = ['Deep work', 'Step away for a moment', 'You earned a long one'];
const C = 703.7; // ring circumference

$('#wordmark').innerHTML = [...'Mandarino'].map((c, i) => `<span style="animation-delay:${0.35 + i * 0.06}s">${c}</span>`).join('');

const arc = $('#arc'), time = $('#time'), timer = $('#timer');
let st = null, stamp = 0, lastPhase = 0, lastSecond = -1, raf = 0;

$('#begin').onclick = () => { $('#welcome').classList.add('hidden'); timer.classList.remove('hidden'); placeSlider(); };
$('#min').onclick = () => mandarino.cmd('minimize');
$('#close').onclick = () => mandarino.cmd('close');
$('#pin').onclick = async () => $('#pin').classList.toggle('on', await mandarino.cmd('pin'));
$('#toggle').onclick = toggle;
$('#reset').onclick = () => mandarino.cmd('reset');
$('#skip').onclick = () => mandarino.cmd('skip');
document.querySelectorAll('.phases button').forEach((b) => b.onclick = () => mandarino.cmd('setPhase', +b.dataset.phase));
addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !timer.classList.contains('hidden')) { e.preventDefault(); toggle(); }
});
function toggle() { mandarino.cmd(st && st.running ? 'pause' : 'start'); }

function placeSlider() {
  const b = document.querySelector('.phases button.active'), s = $('.slider');
  s.style.width = b.offsetWidth + 'px';
  s.style.transform = `translateX(${b.offsetLeft - 4}px)`;
}

mandarino.onTick((s) => {
  if (s.phase !== lastPhase) {
    lastPhase = s.phase;
    document.querySelectorAll('.phases button').forEach((b, i) => b.classList.toggle('active', i === s.phase));
    placeSlider();
  }
  if (s.changed) finished(s);
  st = s; stamp = performance.now();
  timer.classList.toggle('running', s.running);
  $('#ico').setAttribute('d', s.running ? 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' : 'M8 5v14l11-7z');
  $('#label').textContent = s.running ? LABELS[s.phase] : (s.remaining < s.total ? 'Paused' : 'Ready when you are');
  document.querySelectorAll('#dots i').forEach((d, i) => d.classList.toggle('on', s.cycle === 0 && s.completed > 0 ? true : i < s.cycle));
  $('#count').textContent = `${s.completed} ${s.completed === 1 ? 'session' : 'sessions'} today`;
  if (!raf) raf = requestAnimationFrame(draw);
});

function finished(s) {
  timer.classList.remove('flash'); void timer.offsetWidth; timer.classList.add('flash');
  new Notification('Mandarino', { body: s.phase === 0 ? 'Break is over. Time to focus.' : `${NAMES[s.phase]} time. Nice session.` });
}

// Smooth ring: interpolate between 250 ms samples from the C++ core.
function draw() {
  raf = 0;
  if (!st) return;
  const left = Math.max(0, st.remaining - (st.running ? performance.now() - stamp : 0));
  arc.style.strokeDashoffset = C * (1 - left / st.total);
  const sec = Math.ceil(left / 1000);
  if (sec !== lastSecond) {
    lastSecond = sec;
    time.textContent = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
    document.title = `${time.textContent} · Mandarino`;
  }
  if (st.running) raf = requestAnimationFrame(draw);
}
