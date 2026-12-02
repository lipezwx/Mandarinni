const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('mandarino', {
  cmd: (name, ...args) => ipcRenderer.invoke('cmd', name, ...args),
  onTick: (fn) => ipcRenderer.on('tick', (_e, s) => fn(s))
});
