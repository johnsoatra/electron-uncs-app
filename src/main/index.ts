import { join } from 'path';
import { readFileSync, writeFileSync } from 'fs';
import { app, screen, BrowserWindow, WebContentsView, ipcMain, nativeTheme } from 'electron';
import { electronApp, optimizer } from '@electron-toolkit/utils';
import ENV from '../constants/env';
import CONFIG from '../constants/config';
import icon from '../../resources/icon.png?asset';
import { setupPermissions } from './settings/permissions/permissions';
import { setupOthers } from './settings/others';
import { setupNotifications } from './notifications';
import { setupUpdater } from './updater';
import { createPermissionsMenu } from './settings/permissions/permissionsMenu';
import { createPermissionPrompt } from './settings/permissions/permissionPrompt';
import { focusWindow, isAppUrl, loadPage, openExternally } from './utils';

type WindowState = Electron.Rectangle & { maximized: boolean };

function stateFile(): string {
  return join(app.getPath('userData'), 'window-state.json');
}

function readWindowState(): Partial<WindowState> {
  try {
    const state: WindowState = JSON.parse(readFileSync(stateFile(), 'utf8'));
    const onScreen = screen.getAllDisplays().some(({ bounds }) => {
      return (
        state.x < bounds.x + bounds.width &&
        state.x + state.width > bounds.x &&
        state.y < bounds.y + bounds.height &&
        state.y + state.height > bounds.y
      );
    });
    return onScreen ? state : {};
  } catch {
    return {};
  }
}

function createWindow(): BrowserWindow {
  const { maximized, ...bounds } = readWindowState();
  const mainWindow = new BrowserWindow({
    title: 'UNCS',
    width: 1280,
    height: 800,
    ...bounds,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#ffffff',
    autoHideMenuBar: true,
    icon,
    ...(CONFIG.CUSTOM_TITLE_BAR
      ? {
          titleBarStyle: 'hidden' as const,
          titleBarOverlay: {
            color: CONFIG.TITLE_BAR_COLOR,
            symbolColor: '#ffffff',
            height: CONFIG.TITLE_BAR_HEIGHT,
          },
        }
      : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
    },
  });
  if (maximized) mainWindow.maximize();
  mainWindow.on('close', () => {
    const state: WindowState = {
      ...mainWindow.getNormalBounds(),
      maximized: mainWindow.isMaximized(),
    };
    writeFileSync(stateFile(), JSON.stringify(state));
  });
  const site = new WebContentsView({
    webPreferences: {
      preload: join(__dirname, '../preload/site.js'),
      sandbox: true,
    },
  });
  mainWindow.contentView.addChildView(site);
  const layout = (): void => {
    const { width, height } = mainWindow.contentView.getBounds();
    site.setBounds({
      x: 0,
      y: CONFIG.TITLE_BAR_HEIGHT,
      width,
      height: height - CONFIG.TITLE_BAR_HEIGHT,
    });
  };
  layout();
  mainWindow.contentView.on('bounds-changed', layout);
  mainWindow.on('page-title-updated', (event) => event.preventDefault());
  site.webContents.setWindowOpenHandler(({ url }) => {
    if (isAppUrl(url)) site.webContents.loadURL(url);
    else openExternally(url);
    return { action: 'deny' };
  });
  const keepInApp = (event: Electron.Event & { url: string }): void => {
    if (isAppUrl(event.url)) return;
    event.preventDefault();
    openExternally(event.url);
  };
  site.webContents.on('will-navigate', keepInApp);
  site.webContents.on('will-redirect', keepInApp);
  site.webContents.debugger.attach('1.3');
  site.webContents.debugger.sendCommand('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-color-scheme', value: 'light' }],
  });
  const permissions = setupPermissions(
    site.webContents,
    createPermissionPrompt(mainWindow, site.webContents),
  );
  const others = setupOthers();
  setupNotifications(mainWindow, site.webContents, permissions, others, isAppUrl);
  site.webContents.loadURL(ENV.APP_URL);
  if (!CONFIG.CUSTOM_TITLE_BAR) return mainWindow;
  const openMenu = createPermissionsMenu(mainWindow, permissions, others);
  ipcMain.removeAllListeners('open-menu');
  ipcMain.on('open-menu', (event, right, bottom) => {
    if (
      event.sender === mainWindow.webContents &&
      Number.isFinite(right) &&
      Number.isFinite(bottom)
    ) {
      openMenu(right, bottom);
    }
  });
  setupUpdater(mainWindow);
  loadPage(mainWindow.webContents, 'index.html');
  return mainWindow;
}

const hasLock = app.requestSingleInstanceLock();
let appWindow: BrowserWindow | null = null;

if (!hasLock) app.quit();

app.on('second-instance', () => {
  if (appWindow && !appWindow.isDestroyed()) focusWindow(appWindow);
});

app.whenReady().then(() => {
  if (!hasLock) return;
  electronApp.setAppUserModelId('com.uncs.electron.app');
  nativeTheme.themeSource = 'dark';
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window);
  });
  ipcMain.on('ping', () => console.log('pong'));
  appWindow = createWindow();
  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) appWindow = createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
