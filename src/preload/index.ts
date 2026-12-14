import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('titleBar', {
  openMenu: (right: number, bottom: number) => ipcRenderer.send('open-menu', right, bottom),
  onMenuOpen: (callback: (open: boolean) => void): void => {
    ipcRenderer.on('menu:open', (_, open) => callback(open));
  },
});
