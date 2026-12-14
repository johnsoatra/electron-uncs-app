import { app, BrowserWindow, ipcMain } from 'electron';
import { autoUpdater } from 'electron-updater';
import CONFIG from '../constants/config';

type UpdateState = {
  status: 'none' | 'available' | 'downloading' | 'installing';
  version: string;
  percent: number;
};

const NONE: UpdateState = { status: 'none', version: '', percent: 0 };

export function setupUpdater(window: BrowserWindow): void {
  let state: UpdateState = NONE;
  const push = (next: UpdateState): void => {
    state = next;
    if (!window.isDestroyed()) window.webContents.send('update:state', state);
  };
  const check = (): void => {
    if (state.status === 'downloading' || state.status === 'installing') return;
    autoUpdater.checkForUpdates().catch(() => undefined);
  };
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.on('update-available', (info) => {
    push({ status: 'available', version: info.version, percent: 0 });
  });
  autoUpdater.on('update-not-available', () => push(NONE));
  autoUpdater.on('download-progress', (progress) => {
    push({ ...state, status: 'downloading', percent: Math.round(progress.percent) });
  });
  autoUpdater.on('update-downloaded', () => {
    push({ ...state, status: 'installing', percent: 100 });
    autoUpdater.quitAndInstall(true, true);
  });
  autoUpdater.on('error', () => {
    if (state.status === 'downloading') push({ ...state, status: 'available', percent: 0 });
  });
  ipcMain.removeAllListeners('update:install');
  ipcMain.on('update:install', (event) => {
    if (event.sender !== window.webContents || state.status !== 'available') return;
    push({ ...state, status: 'downloading', percent: 0 });
    autoUpdater.downloadUpdate().catch(() => push({ ...state, status: 'available', percent: 0 }));
  });
  window.webContents.on('did-finish-load', () => push(state));
  if (!app.isPackaged) return;
  check();
  setInterval(check, CONFIG.UPDATE_CHECK_MS);
}
