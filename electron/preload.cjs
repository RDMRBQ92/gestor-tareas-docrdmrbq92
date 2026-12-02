// Expone a la interfaz solo lo imprescindible de la app de escritorio.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  googleSignIn: () => ipcRenderer.invoke('google-sign-in'),
});
