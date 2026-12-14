import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('permissionsMenu', {
  onState: (callback: (state: Record<string, boolean>) => void): void => {
    ipcRenderer.on('permissions:state', (_, state) => callback(state));
  },
  toggle: (key: string) => ipcRenderer.send('permissions:toggle', key),
  reset: () => ipcRenderer.send('permissions:reset'),
  close: () => ipcRenderer.send('permissions:close'),
});
