// Expone a la interfaz solo lo imprescindible de la app de escritorio.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  googleSignIn: () => ipcRenderer.invoke('google-sign-in'),
  gmail: {
    status: () => ipcRenderer.invoke('gmail:status'),
    connect: (loginHint) => ipcRenderer.invoke('gmail:connect', loginHint),
    cancel: () => ipcRenderer.invoke('gmail:cancel'),
    disconnect: () => ipcRenderer.invoke('gmail:disconnect'),
    list: (opts) => ipcRenderer.invoke('gmail:list', opts),
    get: (id) => ipcRenderer.invoke('gmail:get', id),
  },
});
