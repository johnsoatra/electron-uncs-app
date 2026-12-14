import { contextBridge, ipcRenderer } from 'electron';

type UpdateState = {
  status: string;
  version: string;
  percent: number;
};

contextBridge.exposeInMainWorld('titleBar', {
  openMenu: (right: number, bottom: number) => ipcRenderer.send('open-menu', right, bottom),
  onMenuOpen: (callback: (open: boolean) => void): void => {
    ipcRenderer.on('menu:open', (_, open) => callback(open));
  },
});

contextBridge.exposeInMainWorld('updater', {
  onState: (callback: (state: UpdateState) => void): void => {
    ipcRenderer.on('update:state', (_, state) => callback(state));
  },
  install: () => ipcRenderer.send('update:install'),
});
