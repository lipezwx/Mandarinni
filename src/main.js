const { app, BrowserWindow, ipcMain, nativeTheme } = require('electron');
const path = require('path');
const core = require('../build/Release/mandarino.node');

nativeTheme.themeSource = 'dark';
let win, poll;

function createWindow() {
  const isWin = process.platform === 'win32', isMac = process.platform === 'darwin';
  win = new BrowserWindow({
    width: 380, height: 560, resizable: false, maximizable: false, fullscreenable: false,
    frame: false, show: false, hasShadow: true, alwaysOnTop: true, title: 'Mandarino',
    // Acrylic on Windows 11, vibrancy on macOS, plain transparency on Linux.
    ...(isWin ? { backgroundMaterial: 'acrylic', backgroundColor: '#00000000' }
      : isMac ? { vibrancy: 'under-window', visualEffectState: 'active', transparent: true }
      : { transparent: true }),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true }
  });
  win.setAlwaysOnTop(true, 'floating');
  win.loadFile(path.join(__dirname, 'index.html'));
  win.once('ready-to-show', () => win.show());

  // The C++ core owns time; we only sample it and push to the UI.
  poll = setInterval(() => {
    if (win && !win.isDestroyed()) win.webContents.send('tick', core.getState());
  }, 250);
}

ipcMain.handle('cmd', (_e, name, ...args) => {
  if (name === 'pin') { const on = !win.isAlwaysOnTop(); win.setAlwaysOnTop(on, 'floating'); return on; }
  if (name === 'minimize') return win.minimize();
  if (name === 'close') return app.quit();
  if (typeof core[name] === 'function') core[name](...args);
  return null;
});

app.whenReady().then(createWindow);
app.on('window-all-closed', () => { clearInterval(poll); app.quit(); });
