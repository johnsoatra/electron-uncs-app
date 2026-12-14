import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('permissionPrompt', {
  onShow: (callback: (host: string, keys: string[]) => void): void => {
    ipcRenderer.on('prompt:show', (_, host, keys) => callback(host, keys));
  },
  answer: (choice: 'allow' | 'block' | 'dismiss'): void => {
    ipcRenderer.send('prompt:answer', choice);
  },
});
