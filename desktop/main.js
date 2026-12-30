// Mandarinni desktop: Electron shell around the C++ timer core.
// Desktop-only: tray countdown, mini orb mode, always-on-top, global shortcuts,
// launch at login, settings and daily stats persisted on disk.
const { app, BrowserWindow, ipcMain, nativeTheme, Tray, Menu, nativeImage, globalShortcut, session } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

nativeTheme.themeSource = 'dark';
if (!app.requestSingleInstanceLock()) app.quit();

const FULL = { width: 420, height: 700 }, MINI = { width: 230, height: 230 };
const isWin = process.platform === 'win32', isMac = process.platform === 'darwin', isLinux = process.platform === 'linux';
let win, tray, core, poll, mini = false, last = null, lofiOn = false;

// ---------- Launch at login
// Electron's login item API does nothing on Linux, so write an XDG autostart entry there.
// Flatpak, Snap and the Microsoft Store package can't change that from inside, so the option is hidden in them.
const linuxSandbox = isLinux && !!(process.env.FLATPAK_ID || process.env.SNAP);
const canAutostart = () => !process.windowsStore && (!isLinux || (app.isPackaged && !linuxSandbox));
const autostartFile = () => path.join(process.env.XDG_CONFIG_HOME || path.join(app.getPath('home'), '.config'),
  'autostart', 'io.github.lipezwx.Mandarinni.desktop');
function getOpenAtLogin() {
  if (!isLinux) return app.getLoginItemSettings().openAtLogin;
  return canAutostart() && fs.existsSync(autostartFile());
}
function setOpenAtLogin(on) {
  if (!isLinux) return app.setLoginItemSettings({ openAtLogin: on });
  if (!canAutostart()) return;
  try {
    if (!on) return fs.rmSync(autostartFile(), { force: true });
    const exec = (process.env.APPIMAGE || process.execPath).replace(/(["`$\\])/g, '\\$1').replace(/%/g, '%%');
    fs.mkdirSync(path.dirname(autostartFile()), { recursive: true });
    fs.writeFileSync(autostartFile(), ['[Desktop Entry]', 'Type=Application', 'Name=Mandarinni',
      `Exec="${exec}"`, 'Icon=io.github.lipezwx.Mandarinni', 'Terminal=false', 'X-GNOME-Autostart-enabled=true', ''].join('\n'));
  } catch (e) { console.warn('Could not change launch at login:', e.message); }
}

// ---------- Persistence
const file = () => path.join(app.getPath('userData'), 'mandarinni.json');
let data = { durations: [25, 5, 15], stats: {}, bounds: null };
function load() { try { data = { ...data, ...JSON.parse(fs.readFileSync(file(), 'utf8')) }; } catch {} }
function save() { try { fs.writeFileSync(file(), JSON.stringify(data, null, 2)); } catch {} }
const today = () => new Date().toISOString().slice(0, 10);

// ---------- Core: C++ addon, falling back to the JS core if it was not built
async function loadCore() {
  try { return require('../build/Release/mandarinni.node'); }
  catch (e) {
    console.warn('Native core not built, using the JS core:', e.message);
    const { Core } = await import(pathToFileURL(path.join(__dirname, '../app/core.js')).href);
    return new Core();
  }
}

function createWindow() {
  win = new BrowserWindow({
    ...FULL, ...(data.bounds || {}), minWidth: 360, minHeight: 600, resizable: true, maximizable: false, fullscreenable: false,
    frame: false, show: false, hasShadow: true, alwaysOnTop: true, title: 'Mandarinni',
    icon: path.join(__dirname, '../assets/icon-1024.png'),
    ...(isWin ? { backgroundMaterial: 'acrylic', backgroundColor: '#00000000' }
      : isMac ? { vibrancy: 'under-window', visualEffectState: 'active', transparent: true }
      : { transparent: true }),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true }
  });
  win.setAlwaysOnTop(data.onTop !== false, 'floating');
  win.loadFile(path.join(__dirname, 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.on('close', () => { if (!mini) data.bounds = win.getBounds(); save(); });

  poll = setInterval(() => {
    const s = core.getState();
    if (last && s.completed > last.completed) { data.stats[today()] = (data.stats[today()] || 0) + 1; save(); }
    last = s;
    s.today = data.stats[today()] || 0;
    if (win && !win.isDestroyed()) win.webContents.send('tick', s);
    updateTray(s);
  }, 250);
}

// ---------- Tray with live countdown
const PH = ['Focus', 'Short break', 'Long break'];
function fmt(ms) { const s = Math.ceil(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }
function createTray() {
  const img = nativeImage.createFromPath(path.join(__dirname, '../assets/tray.png')).resize({ width: 18, height: 18 });
  tray = new Tray(img);
  tray.on('click', show);
  buildMenu(false);
}
function buildMenu(running) {
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: running ? 'Pause' : 'Start', click: () => (running ? core.pause() : core.start()) },
    { label: 'Skip', click: () => core.skip() },
    { label: 'Reset', click: () => core.reset() },
    { type: 'separator' },
    { label: 'Focus', click: () => core.setPhase(0) },
    { label: 'Short break', click: () => core.setPhase(1) },
    { label: 'Long break', click: () => core.setPhase(2) },
    { type: 'separator' },
    { label: 'Lofi radio', click: () => win.webContents.send('command', 'lofi') },
    { label: 'VGM mix (sloppyboy)', click: () => win.webContents.send('command', 'vgm') },
    ...(lofiOn ? [{ label: 'Stop music', click: () => win.webContents.send('command', 'stop') }] : []),
    { label: 'Mini mode', type: 'checkbox', checked: mini, click: () => setMini(!mini) },
    { label: 'Show Mandarinni', click: show },
    { label: 'Quit', click: () => app.quit() }
  ]));
}
let trayRunning = null, trayText = '';
function updateTray(s) {
  if (!tray) return;
  const text = `${s.running ? '' : '❚❚ '}${fmt(s.remaining)}`;
  if (text !== trayText) {
    trayText = text;
    if (isMac) tray.setTitle(' ' + text, { fontType: 'monospacedDigit' });
    tray.setToolTip(`Mandarinni · ${PH[s.phase]} · ${text}`);
  }
  if (s.running !== trayRunning) { trayRunning = s.running; buildMenu(s.running); }
}
function show() { if (!win) return; win.show(); win.focus(); }

// ---------- Mini orb mode
function setMini(on) {
  mini = on;
  if (on) {
    data.bounds = win.getBounds();
    win.setMinimumSize(MINI.width, MINI.height);
    win.setBounds({ ...MINI, x: data.bounds.x + data.bounds.width - MINI.width, y: data.bounds.y });
    win.setResizable(false);
  } else {
    win.setResizable(true);
    win.setMinimumSize(360, 600);
    const b = data.bounds || FULL;
    win.setBounds({ width: b.width || FULL.width, height: b.height || FULL.height, x: b.x, y: b.y });
  }
  win.webContents.send('mode', on ? 'mini' : 'full');
  buildMenu(!!(last && last.running));
}

ipcMain.handle('cmd', (_e, name, ...args) => {
  switch (name) {
    case 'pin': { const on = !win.isAlwaysOnTop(); win.setAlwaysOnTop(on, 'floating'); return on; }
    case 'minimize': return win.minimize();
    case 'close': return app.quit();
    case 'mini': return setMini(args[0] ?? !mini);
    case 'lofiState': lofiOn = !!args[0]; buildMenu(!!(last && last.running)); return null;
    case 'getConfig': return { durations: data.durations, openAtLogin: getOpenAtLogin(), canAutostart: canAutostart(), onTop: win.isAlwaysOnTop(), history: data.stats };
    case 'saveConfig': {
      const cfg = args[0] || {};
      if (Array.isArray(cfg.durations)) { data.durations = cfg.durations; core.configure(...data.durations); }
      if (typeof cfg.openAtLogin === 'boolean') setOpenAtLogin(cfg.openAtLogin);
      if (typeof cfg.onTop === 'boolean') { data.onTop = cfg.onTop; win.setAlwaysOnTop(cfg.onTop, 'floating'); }
      save(); return true;
    }
  }
  if (['start', 'pause', 'reset', 'skip', 'setPhase'].includes(name)) core[name](...args);
  return null;
});

app.whenReady().then(async () => {
  load();
  // YouTube refuses embeds without a web referrer (file:// has none), so give its requests one.
  session.defaultSession.webRequest.onBeforeSendHeaders(
    { urls: ['*://*.youtube.com/*', '*://*.youtube-nocookie.com/*', '*://*.googlevideo.com/*', '*://*.ytimg.com/*'] },
    (d, cb) => { d.requestHeaders.Referer = 'https://mandarinni.vercel.app/'; cb({ requestHeaders: d.requestHeaders }); });
  core = await loadCore();
  core.configure(...data.durations);
  createWindow();
  createTray();
  globalShortcut.register('CommandOrControl+Alt+Space', () => (core.getState().running ? core.pause() : core.start()));
  globalShortcut.register('CommandOrControl+Alt+M', () => setMini(!mini));
  globalShortcut.register('CommandOrControl+Alt+K', () => core.skip());
  globalShortcut.register('CommandOrControl+Alt+L', () => win && win.webContents.send('command', 'lofi'));
  globalShortcut.register('CommandOrControl+Alt+V', () => win && win.webContents.send('command', 'vgm'));
});
app.on('second-instance', show);
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => { clearInterval(poll); app.quit(); });
