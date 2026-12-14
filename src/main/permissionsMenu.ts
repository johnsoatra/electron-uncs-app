import { join } from 'path';
import { BrowserWindow, ipcMain, screen } from 'electron';
import { is } from '@electron-toolkit/utils';
import { PERMISSION_KEYS, Permissions, PermissionsStore } from './permissions';

const MENU_WIDTH = 240;
const MENU_HEIGHT = 179;
const REOPEN_GUARD_MS = 300;

export function createPermissionsMenu(
  mainWindow: BrowserWindow,
  store: PermissionsStore,
): (right: number, bottom: number) => void {
  const popup = new BrowserWindow({
    parent: mainWindow,
    width: MENU_WIDTH,
    height: MENU_HEIGHT,
    show: false,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    backgroundColor: '#2b2b2b',
    webPreferences: {
      preload: join(__dirname, '../preload/menu.js'),
      sandbox: true,
    },
  });
  let hiddenAt = 0;
  const setOpen = (open: boolean): void => {
    mainWindow.webContents.send('menu:open', open);
    if (open) return;
    const cursor = screen.getCursorScreenPoint();
    const bounds = mainWindow.getContentBounds();
    const x = cursor.x - bounds.x;
    const y = cursor.y - bounds.y;
    const inside = x >= 0 && y >= 0 && x < bounds.width && y < bounds.height;
    mainWindow.webContents.sendInputEvent({ type: inside ? 'mouseMove' : 'mouseLeave', x, y });
  };
  const hide = (refocus = false): void => {
    if (popup.isDestroyed() || !popup.isVisible()) return;
    const wasFocused = popup.isFocused();
    popup.hide();
    hiddenAt = Date.now();
    setOpen(false);
    if (refocus && wasFocused) mainWindow.focus();
  };
  const pushState = (): void => popup.webContents.send('permissions:state', store.get());
  const listen = (channel: string, handler: (key: unknown) => void): void => {
    ipcMain.removeAllListeners(channel);
    ipcMain.on(channel, (event, key) => {
      if (event.sender === popup.webContents) handler(key);
    });
  };
  listen('permissions:toggle', (key) => {
    if (PERMISSION_KEYS.includes(key as keyof Permissions)) {
      store.toggle(key as keyof Permissions);
      pushState();
    }
    hide(true);
  });
  listen('permissions:reset', () => {
    store.reset();
    pushState();
    hide(true);
  });
  listen('permissions:close', () => hide(true));
  popup.on('blur', () => hide());
  mainWindow.on('move', () => hide());
  mainWindow.on('resize', () => hide());
  mainWindow.on('minimize', () => hide());
  popup.webContents.on('did-finish-load', pushState);
  popup.webContents.on('will-navigate', (event) => event.preventDefault());
  popup.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    popup.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/menu.html`);
  } else {
    popup.loadFile(join(__dirname, '../renderer/menu.html'));
  }
  return (right, bottom) => {
    if (popup.isDestroyed() || popup.webContents.isLoading()) return;
    if (Date.now() - hiddenAt < REOPEN_GUARD_MS) return;
    const { x, y } = mainWindow.getContentBounds();
    const wanted = { x: Math.round(x + right - MENU_WIDTH), y: Math.round(y + bottom) };
    const area = screen.getDisplayMatching({
      ...wanted,
      width: MENU_WIDTH,
      height: MENU_HEIGHT,
    }).workArea;
    popup.setBounds({
      x: Math.min(Math.max(wanted.x, area.x), area.x + area.width - MENU_WIDTH),
      y: Math.min(wanted.y, area.y + area.height - MENU_HEIGHT),
      width: MENU_WIDTH,
      height: MENU_HEIGHT,
    });
    popup.show();
    setOpen(true);
  };
}
