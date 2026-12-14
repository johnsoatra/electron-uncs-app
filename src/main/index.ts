import { join } from 'path';
import { readFileSync, writeFileSync } from 'fs';
import { app, shell, screen, BrowserWindow, WebContentsView, ipcMain, nativeTheme } from 'electron';
import { electronApp, optimizer, is } from '@electron-toolkit/utils';
import icon from '../../resources/icon.png?asset';
import { setupPermissions } from './permissions';
import { createPermissionsMenu } from './permissionsMenu';

type WindowState = Electron.Rectangle & { maximized: boolean };

const APP_URL = 'https://uncs.info/';
const APP_DOMAINS = ['uncs.info', 'uncs.vip'];
const TITLE_BAR_COLOR = '#202020';
const CUSTOM_TITLE_BAR = process.platform === 'win32';
const TITLE_BAR_HEIGHT = CUSTOM_TITLE_BAR ? 32 : 0;

function isAppUrl(url: string): boolean {
  try {
    const { protocol, hostname } = new URL(url);
    if (['about:', 'blob:', 'data:'].includes(protocol)) return true;
    return (
      ['http:', 'https:'].includes(protocol) &&
      APP_DOMAINS.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`))
    );
  } catch {
    return false;
  }
}

function openExternally(url: string): void {
  if (/^(https?|mailto|tel):/i.test(url)) shell.openExternal(url);
}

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

function createWindow(): void {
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
    ...(CUSTOM_TITLE_BAR
      ? {
          titleBarStyle: 'hidden' as const,
          titleBarOverlay: {
            color: TITLE_BAR_COLOR,
            symbolColor: '#ffffff',
            height: TITLE_BAR_HEIGHT,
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
      sandbox: true,
    },
  });
  mainWindow.contentView.addChildView(site);
  const layout = (): void => {
    const { width, height } = mainWindow.contentView.getBounds();
    site.setBounds({ x: 0, y: TITLE_BAR_HEIGHT, width, height: height - TITLE_BAR_HEIGHT });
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
  const permissions = setupPermissions(site.webContents);
  site.webContents.loadURL(APP_URL);
  if (!CUSTOM_TITLE_BAR) return;
  const openMenu = createPermissionsMenu(mainWindow, permissions);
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
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL']);
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
  }
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.uncs.electron.app');
  nativeTheme.themeSource = 'dark';
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window);
  });
  ipcMain.on('ping', () => console.log('pong'));
  createWindow();
  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
