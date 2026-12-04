const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('mandarinni', {
  cmd: (name, ...args) => ipcRenderer.invoke('cmd', name, ...args),
  onTick: (fn) => ipcRenderer.on('tick', (_e, s) => fn(s)),
  onMode: (fn) => ipcRenderer.on('mode', (_e, m) => fn(m)),
  onCommand: (fn) => ipcRenderer.on('command', (_e, c) => fn(c)),
  platform: process.platform
});
