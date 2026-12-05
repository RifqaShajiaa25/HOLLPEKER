/* Exposes a tiny, safe API to the web UI (contextIsolation on, no Node in the page). */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  sync: (list, payload) => ipcRenderer.send('wd:sync', list, payload),
  test: (item, payload) => ipcRenderer.send('wd:test', item, payload),
  setAutoStart: on => ipcRenderer.send('wd:autostart', on),
  http: req => ipcRenderer.invoke('wd:http', req),
  onAction: fn => {
    ipcRenderer.on('wd:action', (_e, action, item) => fn(action, item));
    ipcRenderer.on('wd:catchup', () => document.dispatchEvent(new Event('visibilitychange')));
  },
});

contextBridge.exposeInMainWorld('electronOverlay', {
  onDrop: fn => ipcRenderer.on('overlay:drop', (_e, payload) => fn(payload)),
  setInteractive: on => ipcRenderer.send('overlay:interactive', on),
  action: (a, item) => ipcRenderer.send('overlay:action', a, item),
  finished: () => ipcRenderer.send('overlay:finished'),
});
